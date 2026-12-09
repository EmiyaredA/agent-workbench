import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {Workbench} from '../src/store.mjs';
import {historyHash,relocateMarkdown,relocateJournalRelations,legacyDecisionEntries} from '../src/history-migration.mjs';
import {journalBlocks} from '../src/maintenance.mjs';
import {atomic} from '../src/io.mjs';
const directory=path.resolve('.runtime/workbench/history-migration-20261206'),planFile=path.join(directory,'plan.json'),apply=process.argv.includes('--apply');
if(apply){
 const plan=JSON.parse(fs.readFileSync(planFile,'utf8'));let changed=0;
 for(const input of plan.inputs??[]){const actual=fs.existsSync(input.file)?historyHash(fs.readFileSync(input.file)):null;if(actual!==input.hash){const item=plan.changes.find(c=>c.file===input.file);if(!item||actual!==(item.after===null?null:historyHash(item.after)))throw Error('迁移依据已变化，未写入：'+input.file);}}
 for(const item of plan.changes){const old=fs.existsSync(item.file)?fs.readFileSync(item.file,'utf8'):null;if(old===item.after)continue;if((old===null?null:historyHash(old))!==item.beforeHash)throw Error('原文件已变化，停止迁移：'+item.file);if(old!==null){const backup=path.join(directory,'originals',historyHash(item.file)+'.md');if(!fs.existsSync(backup))atomic(backup,old);}if(item.after===null)fs.unlinkSync(item.file);else atomic(item.file,item.after);changed++;atomic(path.join(directory,'progress.json'),JSON.stringify({last:item.file,changed,at:new Date().toISOString()}));}
 atomic(path.join(directory,'complete.json'),JSON.stringify({changes:plan.changes.length,at:new Date().toISOString(),projects:plan.projects},null,2));console.log(JSON.stringify({changed,projects:plan.projects,backup:directory},null,2));process.exit(0);
}
const store=new Workbench('.runtime/workbench'),projects=store.registry.projects,moves=new Map(),pending=new Map(),stats=new Map(projects.map(p=>[p.root,{name:p.name,moved:0,decisions:0,catalogFeatures:0,reports:0}]));
const inputs=new Map();const original=file=>{const text=fs.existsSync(file)?fs.readFileSync(file,'utf8'):null;inputs.set(file,text===null?null:historyHash(text));return text;};
const set=(file,text)=>{const old=pending.get(file);if(old&&old.after!==text)old.after=text;else if(!old)pending.set(file,{file,beforeHash:original(file)===null?null:historyHash(original(file)),after:text});};
const get=file=>pending.has(file)?pending.get(file).after:original(file);
function move(p,source,target){const from=path.join(p.root,source),to=path.join(p.root,target);if(!fs.existsSync(from))return;if(fs.existsSync(to))throw Error('迁入位置已有文件：'+to);moves.set(from,to);stats.get(p.root).moved++;}
for(const p of projects){
 for(const file of ['migration.md','go-source-audit.md','go-remaining-migration.md','go-assets-import-plan.md','desktop-migration.md','video-native-migration-2026-12-06.md'])move(p,'docs/'+file,'.agent-workbench/requirements/进行中/'+file);
 for(const file of ['architecture.md','go-architecture.md','ownership.md','component-layout.md'])move(p,'docs/'+file,'.agent-workbench/system/'+file);
 if(p.name==='fpl-website')move(p,'docs/project.md','.agent-workbench/system/project.md');
 for(const file of ['acceptance.md','public-history-acceptance-2026-12-06.md','public-history-go.md','card-cleanup-go.md','card-deletion-go.md'])move(p,'docs/'+file,'.agent-workbench/verification/'+file);
 const base=path.join(p.root,'docs/migrations/go');if(fs.existsSync(base))for(const name of fs.readdirSync(base).filter(name=>name.endsWith('.md'))){const verification=/acceptance|quarantine|public-history-followup/.test(name);move(p,'docs/migrations/go/'+name,'.agent-workbench/'+(verification?'verification/go/':'requirements/进行中/go/')+name);}
}
for(const p of projects){const from=path.join(p.root,'docs/decisions.md');if(fs.existsSync(from))moves.set(from,path.join(p.root,'.agent-workbench/verification/legacy-decisions.md'));}
for(const [from,to]of moves){
 if(from.endsWith('/docs/decisions.md'))continue;const content=original(from);set(to,relocateMarkdown(content,from,to,moves));set(from,null);}
for(const p of projects){
 const source=path.join(p.root,'docs/decisions.md');if(!fs.existsSync(source))continue;
 const content=original(source),entries=legacyDecisionEntries(content,'docs/decisions.md');if(!entries.length)continue;
 let stub=(content.match(/^#\s+.+/m)?.[0]??'# 历史决定')+'\n';
 for(const entry of entries){const target=path.join(p.root,'.agent-workbench/maintenance/'+entry.month+'.md');const body=relocateMarkdown(entry.raw,source,target,moves);const first=body.indexOf('\n');const migrated=body.slice(0,first)+'\n\n<!-- awb:'+entry.key+' -->\n\n<!-- awb-record:'+JSON.stringify({version:1,category:'architecture',legacySource:'docs/decisions.md',legacyHeading:entry.title})+' -->\n\n'+body.slice(first+1).replace(/^\s*\n/,'');const before=get(target)??'# 项目维护日志\n';if(!before.includes('<!-- awb:'+entry.key+' -->'))set(target,before.trimEnd()+'\n\n'+migrated.trim()+'\n');stub+='\n## '+entry.title+'\n\n[查看历史记录]('+path.relative(path.dirname(source),target).split(path.sep).join('/')+')\n';stats.get(p.root).decisions++;}
 set(moves.get(source),relocateMarkdown(stub,source,moves.get(source),moves));set(source,null);
}
const safe=value=>String(value??'').replace(/[|\n\r]/g,' ');
for(const p of projects){
 const catalog=path.join(p.root,'.testwithproof/catalog.yaml');if(!fs.existsSync(catalog))continue;
 const parsed=spawnSync('/usr/bin/ruby',['-ryaml','-rjson','-e','puts JSON.generate(YAML.safe_load(File.read(ARGV[0]), aliases: true))',catalog],{encoding:'utf8'});if(parsed.status!==0)throw Error(parsed.stderr);const features=JSON.parse(parsed.stdout).features??[];
 const reports=[],exports=path.join(p.root,'.testwithproof/exports');if(fs.existsSync(exports))for(const id of fs.readdirSync(exports).sort()){const file=path.join(exports,id,'report.json');if(fs.existsSync(file)){const raw=original(file),report=JSON.parse(raw);reports.push({id,file,raw,report});}}
 for(const feature of features){if(!/^[\w.-]+$/.test(feature.id))throw Error('无效历史功能 ID');const dest=path.join(p.root,'.agent-workbench/requirements/进行中/testwithproof-'+feature.id+'.md');if(fs.existsSync(dest))throw Error('历史需求目标已存在：'+dest);
 let body='# '+feature.title+'\n\n<!-- awb-history-import:'+JSON.stringify({source:'.testwithproof/catalog.yaml',featureId:feature.id,sourceHash:historyHash(original(catalog))})+' -->\n\n原始验收标准和历史报告索引。未重新执行测试，也未补造完成或人工审核状态。\n\n## 验收标准\n\n'+(feature.criteria??[]).map(c=>'- '+safe(c.title)+'：'+safe(c.expected)).join('\n')+'\n\n## 原有运行记录\n\n| 原运行 ID | 执行状态（原报告） | 人工审核（原报告） | 记录 |\n| --- | --- | --- | --- |\n';
 const ids=new Set((feature.criteria??[]).map(c=>c.id));
 for(const r of reports){const criteria=(r.report.criteria??[]).filter(c=>ids.has(c.id));if(!criteria.length)continue;const target=path.join(p.root,'.agent-workbench/verification/imported/'+r.id+'.md');const run=r.report.run??{},results=run.results??[];let detail='# 历史实测：'+r.id+'\n\n原始来源：`'+path.relative(p.root,r.file)+'`\n\n原报告 SHA256：`'+historyHash(r.raw)+'`\n\n完整 HTML：`'+path.relative(p.root,path.join(path.dirname(r.file),'index.html'))+'`\n\n此文为已有报告的索引，不是本次新执行结果；原截图、trace 和报告文件保留原位。\n\n原始运行状态：'+safe(run.status??'未记录')+'；原始时间：'+safe(run.createdAt??'未记录')+'。\n\n## 原报告验收项\n\n| 标准 ID | 执行 | 证据 | 人审 | 完成标记 |\n| --- | --- | --- | --- | --- |\n'+(r.report.criteria??[]).map(c=>'| '+[c.id,c.execution,c.evidence,c.review,String(c.complete)].map(safe).join(' | ')+' |').join('\n')+'\n\n## 原报告测试结果\n\n| 测试 | 结果 |\n| --- | --- |\n'+results.map(v=>'| '+safe(v.title??v.explicitId??v.id)+' | '+safe(v.status)+' |').join('\n')+'\n';
 const existing=get(target);if(existing&&existing!==detail)throw Error('历史报告索引冲突：'+target);set(target,detail);stats.get(p.root).reports++;
 body+='| '+r.id+' | '+[...new Set(criteria.map(c=>c.execution??'未记录'))].join(' / ')+' | '+[...new Set(criteria.map(c=>c.review??'未记录'))].join(' / ')+' | [查看原报告索引]('+path.relative(path.dirname(dest),target).split(path.sep).join('/')+') |\n';
 }
 set(dest,body);stats.get(p.root).catalogFeatures++;
 }
}
// Repair link destinations while preserving the wording of rules and AGENTS.
for(const p of projects){const candidates=[path.join(p.root,'README.md'),path.join(p.root,'AGENTS.md')];const walk=dir=>{if(!fs.existsSync(dir))return;for(const e of fs.readdirSync(dir,{withFileTypes:true})){if(e.isSymbolicLink()||e.name.startsWith('.')||['skills','extraction','archived'].includes(e.name)||path.join(dir,e.name)===path.join(p.root,'.agent-workbench/architecture'))continue;const file=path.join(dir,e.name);if(e.isDirectory())walk(file);else if(/\.mdx?$/.test(file))candidates.push(file);}};walk(path.join(p.root,'docs'));walk(path.join(p.root,'.agent-workbench'));
 for(const file of candidates){const text=get(file);if(text===null)continue;const after=relocateJournalRelations(relocateMarkdown(text,file,file,moves),p.root,moves);if(after!==text)set(file,after);}
}
const registryFile=store.registryFile,registry=JSON.parse(original(registryFile));
const update=project=>{project.referenceFiles=(project.referenceFiles??[]).flatMap(file=>{const target=moves.get(path.join(project.root,file));if(!target)return[file];const relative=path.relative(project.root,target).split(path.sep).join('/');return /^\.agent-workbench\/(requirements|maintenance|verification)\//.test(relative)?[]:[relative];});};
if(registry.lists)for(const list of registry.lists)for(const project of list.projects)update(project);else for(const project of registry.projects)update(project);
set(registryFile,JSON.stringify(registry,null,2));
for(const [file,item]of pending)if(item.after!==null&&/\.agent-workbench\/maintenance\/\d{4}-\d{2}\.md$/.test(file)){const blocks=journalBlocks({file},item.after);const keys=blocks.map(b=>b.key);if(new Set(keys).size!==keys.length)throw Error('迁移后日志标识重复：'+file);}
const checker=path.join(projects[0].root,'scripts/workspace.py');if(fs.existsSync(checker)){let text=original(checker);for(const [from,to]of moves)if(from.startsWith(projects[0].root+'/docs/'))text=text.replaceAll('"'+path.relative(projects[0].root,from).split(path.sep).join('/')+'"','"'+path.relative(projects[0].root,to).split(path.sep).join('/')+'"');if(text!==original(checker))set(checker,text);}
const changes=[...pending.values()].filter(item=>original(item.file)!==item.after);fs.mkdirSync(directory,{recursive:true});atomic(planFile,JSON.stringify({version:1,at:new Date().toISOString(),projects:[...stats.values()],inputs:[...inputs].map(([file,hash])=>({file,hash})),moves:[...moves].map(([from,to])=>({from,to})),changes},null,2));console.log(JSON.stringify({plan:planFile,files:changes.length,projects:[...stats.values()]},null,2));
