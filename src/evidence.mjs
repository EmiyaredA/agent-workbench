import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { atomic } from './io.mjs';
const hash = data => createHash('sha256').update(data).digest('hex');
const fail = message => { throw Object.assign(Error(message),{status:400}); };
export const mime = file => ({png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',webp:'image/webp',svg:'image/svg+xml',html:'text/html; charset=utf-8',css:'text/css',js:'text/javascript',mjs:'text/javascript',woff2:'font/woff2',mp4:'video/mp4',json:'text/plain',txt:'text/plain',md:'text/plain'})[file.split('.').pop()] || 'application/octet-stream';
export function captureRun(store, project, requirementId, run, dryRun) {
  const files = new Map(); let size=0;
  const collect = file => {
    if(files.has(file))return;
    const target=store.safe(project,file,false), stat=fs.lstatSync(target);
    if(stat.isSymbolicLink())fail('证据不允许符号链接');
    if(!stat.isFile() || stat.size>20_000_000)fail('单项证据须为 20 MB 内文件');
    const data=fs.readFileSync(target); size+=data.length;
    if(size>100_000_000 || files.size>=1000)fail('每轮证据包上限 100 MB / 1000 文件');
    files.set(file,{data,hash:hash(data)});
  };
  if(run.reportRoot) {
    if(!run.reportFile?.startsWith(run.reportRoot+'/'))fail('reportFile 必须位于 reportRoot 内');
    const walk=dir=>{for(const name of fs.readdirSync(store.safe(project,dir,false))) {const file=dir+'/'+name;const stat=fs.lstatSync(store.safe(project,file,false));if(stat.isSymbolicLink())fail('报告目录不允许符号链接');if(stat.isDirectory())walk(file);else collect(file);}};
    walk(run.reportRoot);
  }
  if(run.reportFile)collect(run.reportFile);
  for(const result of run.results?.result??[])for(const e of result.evidenceList?.evidence??[])collect(e.file);
  for(const c of run.cases?.case??[])for(const e of c.evidenceList?.evidence??[])collect(e.file);
  const entries=[...files].sort(([a],[b])=>a.localeCompare(b)).map(([file,v])=>({file,hash:v.hash,size:v.data.length}));
  const fingerprint=hash(JSON.stringify(entries));
  run.bundle={root:`.agent-workbench/evidence/${requirementId}/${run.id}-${fingerprint.slice(0,16)}`,files:{asset:entries}};
  const persist=()=>{for(const [file,value] of files){const target=store.safe(project,run.bundle.root+'/'+file,false);if(fs.existsSync(target)){if(hash(fs.readFileSync(target))!==value.hash)fail('已有证据包损坏，停止写入');}else atomic(target,value.data);}};
  if(!dryRun)persist();
  return persist;
}
export function bundleAsset(store,project,run,file) {
  const asset=(run.bundle?.files?.asset??[]).find(a=>a.file===file);
  if(!asset)fail('资源不在该轮证据清单中');
  const target=store.safe(project,run.bundle.root+'/'+file,false);
  let data;try{data=fs.readFileSync(target);}catch{fail('历史证据缺失：'+file);}
  if(hash(data)!==asset.hash)fail('历史证据损坏：'+file);
  return {data,type:mime(file)};
}
export function exportRun(store,project,run) {
  if(!run.bundle)fail('旧轮次尚未留存证据包');
  const temp=fs.mkdtempSync(path.join(os.tmpdir(),'awb-export-'));
  try{
    for(const a of run.bundle.files.asset){const {data}=bundleAsset(store,project,run,a.file);const target=path.join(temp,a.file);fs.mkdirSync(path.dirname(target),{recursive:true});fs.writeFileSync(target,data);}
    fs.writeFileSync(path.join(temp,'evidence-manifest.xml'),`<?xml version="1.0"?><manifest run="${run.id}">${run.bundle.files.asset.map(a=>`<asset hash="${a.hash}" size="${a.size}"><![CDATA[${a.file.replaceAll(']]>',']]]]><![CDATA[>')}]]></asset>`).join('')}</manifest>`);
    const archive=spawnSync('tar',['-czf','-','-C',temp,'.'],{maxBuffer:110_000_000});if(archive.status!==0)fail('导出证据包失败');return archive.stdout;
  }finally{fs.rmSync(temp,{recursive:true,force:true});}
}
