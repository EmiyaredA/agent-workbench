import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {XMLBuilder} from 'fast-xml-parser';
import {Workbench} from '../src/store.mjs';
import {Acceptance,body} from '../src/acceptance.mjs';
import {archiveRequirement} from '../src/requirement-archive.mjs';
const xml=m=>new XMLBuilder().build({acceptance:m});
function fixture(t){
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'awb-completion-'));t.after(()=>fs.rmSync(tmp,{recursive:true,force:true}));
 const root=path.join(tmp,'project');fs.mkdirSync(root);const store=new Workbench(path.join(tmp,'data')),p=store.register({root}),service=new Acceptance(store);
 const write=(file,text)=>{fs.mkdirSync(path.dirname(path.join(root,file)),{recursive:true});fs.writeFileSync(path.join(root,file),text);};
 write('code.js','export const permission="read";');write('report/index.html','<!doctype html><h1>实测</h1><img src="screen.svg">');write('report/screen.svg','<svg xmlns="http://www.w3.org/2000/svg"/>');write('report/request.txt','POST /config expected 403 actual 403; persisted version unchanged');
 const model={file:'.agent-workbench/requirements/进行中/权限.md',operationId:'create',id:'permissions',title:'权限',version:'v1',status:'completed',verification:{kind:'ui'},design:{confirmedAt:'2026-11-26'},criteria:{criterion:[{id:'read',text:'成员只读'}]},runs:{run:[{id:'r1',at:'2026-11-26T08:00:00Z',version:'v1',reportRoot:'report',reportFile:'report/index.html',sources:{source:[{file:'code.js'}]},results:{result:[{criterionId:'read',standard:'成员只读',status:'passed',evidenceList:{evidence:[{title:'请求',file:'report/request.txt'}]}}]},cases:{case:[{id:'member-write',criterionId:'read',title:'成员不能写',device:'desktop',status:'passed',evidenceList:{evidence:[{title:'界面',file:'report/screen.svg'}]}}]}}]},review:{status:'passed',version:'v1',reviewer:'reviewer',summary:'已核对完整 diff'},closure:{documents:{status:'na',reason:'不变更现行系统规则'},planning:{status:'na',reason:'无遗留'},cleanup:{status:'done',summary:'已关闭本次测试实例并恢复设置，无外部残留'}}};
 return {root,store,id:p.id,service,model,write};
}
test('failed cases, open high findings and missing applicable evidence cannot complete or create artifacts',t=>{
 const f=fixture(t);
 for(const alter of [m=>m.runs.run[0].cases.case[0].status='failed',m=>m.review.issues={issue:[{severity:'high',summary:'越权',resolution:'open'}]},m=>delete m.runs.run[0].reportFile,m=>m.runs.run[0].cases.case[0].evidenceList={evidence:[]},m=>delete m.closure,m=>delete m.design,m=>m.runs.run[0].reportFile='report/screen.svg',m=>m.review.issues={issue:[{severity:'high',summary:'矛盾状态',status:'fixed',resolution:'open'}]},m=>m.design.confirmedAt='未确认']){
  const m=structuredClone(f.model);alter(m);assert.throws(()=>f.service.write(f.id,xml(m)),/完成条件|reportFile/);assert.equal(fs.existsSync(path.join(f.root,m.file)),false);assert.equal(fs.existsSync(path.join(f.root,'.agent-workbench/evidence')),false);
 }
 f.service.write(f.id,xml(f.model));assert.equal(f.service.read(f.id,'permissions').effectiveStatus,'completed');
});
test('case references and duplicate IDs fail even for active records',t=>{
 const f=fixture(t);const m=structuredClone(f.model);m.status='active';m.runs.run[0].cases.case[0].criterionId='invented';assert.throws(()=>f.service.write(f.id,xml(m)),/关联当前/);
 m.runs.run[0].cases.case[0].criterionId='read';m.runs.run[0].cases.case.push({...m.runs.run[0].cases.case[0]});assert.throws(()=>f.service.write(f.id,xml(m)),/重复/);
});
test('old failed case stays open until explicitly retested; unrelated passes do not clear it',t=>{
 const f=fixture(t);let m=structuredClone(f.model);m.status='active';m.runs.run[0].cases.case[0].status='failed';f.service.write(f.id,xml(m));
 let item=f.service.read(f.id,'permissions');m=structuredClone(f.model);m.baseHash=item.hash;m.operationId='second';m.runs.run[0].id='r2';m.runs.run[0].at='2026-11-26T09:00:00Z';delete m.runs.run[0].cases;assert.throws(()=>f.service.write(f.id,xml(m)),/详细用例未通过/);
 m.runs.run[0].cases=structuredClone(f.model.runs.run[0].cases);f.service.write(f.id,xml(m));item=f.service.read(f.id,'permissions');assert.equal(item.model.runs.run.length,2);assert.equal(item.model.runs.run[0].cases.case[0].status,'failed');assert.equal(item.effectiveStatus,'completed');
});
test('non UI and documented waivers are allowed; absent NA reasons are rejected',t=>{
 const f=fixture(t);const m=structuredClone(f.model);m.verification={kind:'api',report:{status:'na',reason:'小范围接口复测，完整请求结果独立留存'}};delete m.runs.run[0].cases;delete m.runs.run[0].reportFile;delete m.runs.run[0].reportRoot;
 const bad=structuredClone(m);delete bad.verification.report.reason;assert.throws(()=>f.service.write(f.id,xml(bad)),/不适用原因/);
 f.service.write(f.id,xml(m));assert.equal(f.service.read(f.id,'permissions').effectiveStatus,'completed');
});
test('documents and planning snapshots are checked; low findings require a real planning file',t=>{
 const f=fixture(t);const m=structuredClone(f.model);f.write('.agent-workbench/system/系统设计.md','# 现行规则\n成员只读');f.write('.agent-workbench/requirements/进行中/v1-版本规划.md','# 规划\n- UI-LOW-1：提示过长');
 m.review.issues={issue:[{id:'UI-LOW-1',severity:'low',summary:'提示过长',status:'open'}]};assert.throws(()=>f.service.write(f.id,xml(m)),/低严重度/);
 m.closure.documents={document:[{file:'.agent-workbench/system/系统设计.md',status:'synced'}]};m.closure.planning={status:'recorded',file:'.agent-workbench/requirements/进行中/v1-版本规划.md'};
 f.write(m.closure.planning.file,'# 不含该问题的规划');assert.throws(()=>f.service.write(f.id,xml(m)),/低严重度/);f.write(m.closure.planning.file,'# 规划\n- UI-LOW-1：提示过长');
 f.service.write(f.id,xml(m));let item=f.service.read(f.id,'permissions');assert.equal(item.effectiveStatus,'completed');assert.match(item.model.closure.documents.document[0].hash,/^[a-f0-9]{64}$/);
 f.write('.agent-workbench/system/系统设计.md','# 外部修改');item=f.service.read(f.id,'permissions');assert.equal(item.effectiveStatus,'active');assert.ok(item.completionChecks.some(c=>c.id.startsWith('document:')));assert.throws(()=>archiveRequirement(f.service,f.id,'permissions','2026-11-26',item.hash),/已完成/);
});
test('external completed claims and damaged historical evidence remain readable but not complete',t=>{
 const f=fixture(t);let m=structuredClone(f.model);m.status='active';f.service.write(f.id,xml(m));m=f.service.read(f.id,'permissions').model;m.status='completed';m.runs.run[0].cases.case[0].status='failed';f.write(f.model.file,'# 旧数据\n\n'+body(m));let item=f.service.read(f.id,'permissions');assert.equal(item.model.status,'completed');assert.equal(item.effectiveStatus,'active');assert.ok(item.completionChecks.some(c=>c.id==='case:member-write'));
 fs.unlinkSync(path.join(f.root,f.model.file));f.service.write(f.id,xml(f.model));item=f.service.read(f.id,'permissions');fs.unlinkSync(path.join(f.root,item.model.runs.run[0].bundle.root,'report/screen.svg'));item=f.service.read(f.id,'permissions');assert.equal(item.effectiveStatus,'active');assert.ok(item.completionChecks.some(c=>c.id.startsWith('asset:')));
});
