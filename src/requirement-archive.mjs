import fs from 'node:fs';
import { requirementRoot, decisionRoot } from './layout.mjs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {body} from './acceptance.mjs';
import {atomic,exclusive} from './io.mjs';
const hash=s=>createHash('sha256').update(s).digest('hex');
export function archiveRequirement(service,id,key,date,baseHash,dryRun=false){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||Number.isNaN(Date.parse(date)))throw Error('归档日期须为 YYYY-MM-DD');
 const store=service.store,project=service.project(id);
 return exclusive(store.dataDir,()=>{
 const receiptFile=path.join(store.dataDir,'requirement-archives',hash(id+'|'+key)+'.json');
 let intent=fs.existsSync(receiptFile)?JSON.parse(fs.readFileSync(receiptFile,'utf8')):null;
 if(!intent){
  const item=service.read(id,key);
  if(item.legacy)throw Error('旧需求请先补齐结构化验证与审核记录再归档');
  if(item.effectiveStatus!=='completed')throw Error('仅可归档当前版本已完成的需求');
  if(item.hash!==baseHash)throw Error('需求已变化，请重读后归档');
  if(requirementRoot(item.file)?.endsWith('/已完成'))return {file:item.file,replayed:true};
  const target=path.posix.dirname(requirementRoot(item.file))+'/已完成/'+date+'-'+path.posix.basename(item.file);
  if(fs.existsSync(service.target(id,target)))throw Error('归档目标已存在');
  const changes=[];
  for(const doc of store.catalog(id).docs){
   if(doc.file===item.file)continue;
   const before=store.text(store.safe(project,doc.file,false));
   const after=before.replace(/\]\(([^\s)]+)\)/g,(match,url)=>{
    const [link,anchor]=url.split('#');if(path.posix.normalize(path.posix.join(path.posix.dirname(doc.file),link))!==item.file)return match;
    return ']('+path.posix.relative(path.posix.dirname(doc.file),target)+(anchor?'#'+anchor:'')+')';
   });
   if(after!==before){if(decisionRoot(doc.file) && doc.file.startsWith(decisionRoot(doc.file)+'/archived/'))throw Error('已封印历史笔记引用保持原样，请记录替代关系：'+doc.file);if(store.isRule(project,doc.file))throw Error('归档涉及活动约束中的链接，请先审核该约束差异：'+doc.file);changes.push({file:doc.file,before:hash(before),after});}
  }
  const model=structuredClone(item.model);model.closure={...model.closure,completedAt:date};
  const retro=`> **回溯信息（归档）**\n> - 状态：已完成（${date}）；合并：${model.closure.mergeCommit??'未记录'}；上线：${model.closure.release??'未记录'}\n> - 确认：${model.design?.confirmedAt??'未记录'}\n> - 完成：${date}\n> - 被测代码版本：${model.version}\n> - 设计与实现的差异：${model.closure.deviation??'未记录'}\n> - 后续：${model.closure.planningFile??'见交付与后续'}\n\n`;
  const content=item.content.replace(/<!-- awb-acceptance:start -->[\s\S]*?<!-- awb-acceptance:end -->/,()=>body(model)).replace(/^状态[：:].*$/m,'状态：已完成（'+date+'）').replace(/^(# .+\n)/,line=>line+'\n'+retro);
  intent={source:item.file,target,sourceHash:item.hash,content,changes};
  if(!dryRun)atomic(receiptFile,JSON.stringify(intent));
 }
 if(dryRun)return {dryRun:true,source:intent.source,target:intent.target,links:intent.changes.map(c=>c.file)};
 const source=service.target(id,intent.source),target=service.target(id,intent.target);
 if(fs.existsSync(target)){if(hash(fs.readFileSync(target))!==hash(intent.content))throw Error('归档目标存在外部修改');}
 else{if(!fs.existsSync(source)||hash(fs.readFileSync(source))!==intent.sourceHash)throw Error('归档源存在外部修改');atomic(target,intent.content);}
 for(const c of intent.changes){const actual=store.text(store.safe(project,c.file,false));if(hash(actual)!==c.before&&actual!==c.after)throw Error('关联文档已变化：'+c.file);if(actual!==c.after)atomic(store.safe(project,c.file,false),c.after);}
 if(fs.existsSync(source)){if(hash(fs.readFileSync(source))!==intent.sourceHash)throw Error('归档源已变化，请人工核对');fs.unlinkSync(source);}
 return {file:intent.target,links:intent.changes.map(c=>c.file),ok:true};
 });
}
