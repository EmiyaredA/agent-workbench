import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { XMLBuilder } from 'fast-xml-parser';
import { fixture } from './helpers.mjs';
import { Acceptance } from '../src/acceptance.mjs';
import { systemState } from '../src/evolution.mjs';
import { verifyNotes, planArchive, applyArchive } from '../src/notes.mjs';
import { archiveRequirement } from '../src/requirement-archive.mjs';

const xml=model=>new XMLBuilder().build({acceptance:model});
const requirement={id:'example',title:'Example',version:'v1',status:'active',criteria:{criterion:[{id:'a',text:'Read actual data'}]}};
const note='# Agent Note: File storage\n\nStatus: implemented\n\n## Problem\n\nKeep a handoff.\n\n## Decision\n\nUse files.\n\n## Alternatives considered\n\nA database adds operations.\n\n## Consequences\n\nInspect versions.\n';

test('unified sources keep rules, facts, requirements and evidence in distinct reading scopes',t=>{
  const f=fixture(t);
  const files={
    'AGENTS.md':'# Entry',
    '.agent-workbench/rules/index.md':'# Rules\n\n[Development](development.md)',
    '.agent-workbench/rules/development.md':'# Development',
    '.agent-workbench/structure.md':'# Structure',
    '.agent-workbench/index.md':'# Management index',
    '.agent-workbench/system/模块.md':'# Current module',
    '.agent-workbench/verification/upload.md':'# Upload verification',
    '.agent-workbench/verification/架构验收.md':'# Historical architecture verification',
    '.agent-workbench/maintenance/2026-12.md':'# Journal\n\n## 2026-12-06 · Actual change\n\nDone.',
    '.agent-workbench/maintenance/extraction/source.md':'# Extraction, not a monthly log',
    '.agent-workbench/evidence/example/round/report.md':'# Evidence, not default context',
    '.agent-workbench/architecture/versions/snapshot.md':'# Versioned artifact',
    'docs/unregistered.md':'# Unregistered',
  };
  for(const [file,content] of Object.entries(files))f.write(file,content);
  const decision='.agent-workbench/notes/implemented/architecture/2026-12-06-files.md';f.write(decision,note);
  const service=new Acceptance(f.store),file='.agent-workbench/requirements/进行中/example.md';
  service.write(f.project.id,xml({...requirement,file,operationId:'initial',decisions:{decision:[{file:decision}]}}));
  const catalog=f.store.catalog(f.project.id),byFile=new Map(catalog.docs.map(doc=>[doc.file,doc.role]));
  assert.equal(byFile.get(file),'requirement');assert.equal(byFile.get(decision),'decision');
  for(const file of ['.agent-workbench/system/模块.md','.agent-workbench/verification/upload.md','.agent-workbench/structure.md','.agent-workbench/index.md'])assert.equal(byFile.get(file),'document');
  for(const file of ['.agent-workbench/maintenance/extraction/source.md','.agent-workbench/evidence/example/round/report.md','.agent-workbench/architecture/versions/snapshot.md','docs/unregistered.md'])assert.equal(byFile.has(file),false,file);
  assert.equal(f.store.journal(f.project.id).length,1);
  const context=f.store.context(f.project.id);assert.equal(context.rules.length,1);assert.equal(context.modules.length,2);
  assert.ok(!JSON.stringify(context).includes('Upload verification'));
  const system=systemState(f.store,f.project.id,service);assert.ok(system.docs.some(d=>d.file==='.agent-workbench/system/模块.md'));
  assert.ok(!system.docs.some(d=>d.file==='.agent-workbench/verification/upload.md'));
  assert.ok(!system.docs.some(d=>d.file==='.agent-workbench/verification/架构验收.md'));
  assert.throws(()=>f.proposal({file:'.agent-workbench/verification/upload.md'}),/约束入口或模块/);
  assert.throws(()=>service.target(f.project.id,'.agent-workbench/requirements/进行中.md'),/需求文件须在/);
});

test('legacy journals, decisions, requirements and system docs remain readable without moving or rewriting files',t=>{
  const f=fixture(t),legacyNote='.agents/notes/implemented/architecture/2026-12-06-legacy.md';
  f.write(legacyNote,note);f.write('docs/maintenance/2026-11.md','# Journal\n\n## 2026-11-25 · Old change\n\nPreserved.');
  f.write('docs/系统设计.md','# Historical system path');
  const file='docs/需求/进行中/legacy.md';f.write(file,'# Legacy requirement\n\nOriginal prose.');
  const service=new Acceptance(f.store),before=fs.readFileSync(path.join(f.projectRoot,file),'utf8');
  assert.equal(service.list(f.project.id).items.length,1);assert.equal(service.list(f.project.id).items[0].legacy,true);
  assert.equal(f.store.maintenance(f.project.id).notes[0].file,legacyNote);assert.equal(f.store.journal(f.project.id).length,1);
  assert.ok(systemState(f.store,f.project.id,service).docs.some(d=>d.file==='docs/系统设计.md'));
  assert.equal(fs.readFileSync(path.join(f.projectRoot,file),'utf8'),before);assert.equal(fs.existsSync(path.join(f.projectRoot,'.agent-workbench')),false);
  const old=service.read(f.project.id,file);
  service.write(f.project.id,xml({...requirement,file,baseHash:old.hash,operationId:'legacy-update',decisions:{decision:[{file:legacyNote}]}}));
  assert.match(service.read(f.project.id,'example').content,/Original prose/);
  assert.equal(verifyNotes(f.store,f.project.id).ok,true);
});

test('record retries find legacy operation ids while new facts append only to the unified journal',t=>{
  const f=fixture(t),input={title:'Fact',category:'testing',background:'Actual work',result:'Verified',operationId:'same-fact'};
  const first=f.store.record(f.project.id,input);assert.match(first.file,/^\.agent-workbench\/maintenance\//);
  const legacy=first.file.replace('.agent-workbench/maintenance','docs/maintenance');
  fs.mkdirSync(path.dirname(path.join(f.projectRoot,legacy)),{recursive:true});fs.renameSync(path.join(f.projectRoot,first.file),path.join(f.projectRoot,legacy));
  const bytes=fs.readFileSync(path.join(f.projectRoot,legacy),'utf8');
  const retry=f.store.record(f.project.id,input);assert.equal(retry.replayed,true);assert.equal(retry.file,legacy);
  assert.equal(fs.existsSync(path.join(f.projectRoot,first.file)),false);
  const second=f.store.record(f.project.id,{...input,title:'New fact',operationId:'next-fact'});assert.equal(second.file,first.file);
  assert.equal(fs.readFileSync(path.join(f.projectRoot,legacy),'utf8'),bytes);assert.equal(f.store.journal(f.project.id).length,2);
});

test('mixed decision roots preserve separate archive manifests and frozen contents',t=>{
  const f=fixture(t);
  for(const root of ['.agents/notes','.agent-workbench/notes']){
    const file=root+'/implemented/architecture/2026-12-06-files.md';f.write(file,note);
    const plan=planArchive(f.store,f.project.id,{file,date:'2026-12-06'});applyArchive(f.store,f.project.id,plan);
    assert.equal(plan.target,root+'/archived/architecture/2026-12-06-files.md');
    assert.ok(fs.existsSync(path.join(f.projectRoot,root,'archived/manifest.json')));
  }
  assert.equal(verifyNotes(f.store,f.project.id).ok,true);
  f.write('.agents/notes/archived/architecture/2026-12-06-files.md',note);
  assert.equal(verifyNotes(f.store,f.project.id).ok,false);
});

test('duplicate requirement ids across old and new layouts are explicit conflicts',t=>{
  const f=fixture(t),service=new Acceptance(f.store),file='.agent-workbench/requirements/进行中/example.md';
  service.write(f.project.id,xml({...requirement,file,operationId:'initial'}));
  f.write('docs/需求/进行中/duplicate.md',fs.readFileSync(path.join(f.projectRoot,file),'utf8'));
  const result=service.list(f.project.id);assert.equal(result.items.length,2);assert.equal(result.warnings.filter(w=>w.message==='需求 id 重复').length,2);
  assert.throws(()=>service.read(f.project.id,'example'),/标识重复/);
});

test('requirement archive keeps its original directory family in either layout',t=>{
  const f=fixture(t),service=new Acceptance(f.store);f.write('source.mjs','export const value=1;');f.write('.agent-workbench/verification/proof.md','# Actual result');
  for(const [i,root] of ['docs/需求','.agent-workbench/requirements'].entries()){
    const file=root+'/进行中/archive.md',id='archive-'+i;
    service.write(f.project.id,xml({...requirement,id,file,operationId:'create-'+i,status:'completed',
      verification:{kind:'documentation',report:{status:'na',reason:'Text verification'}},design:{confirmedAt:'2026-12-06'},
      review:{status:'passed',version:'v1',reviewer:'Fixture',summary:'Verified actual scope'},
      closure:{documents:{status:'na',reason:'No change'},planning:{status:'na',reason:'No remaining work'},cleanup:{status:'na',reason:'No temporary services'}},
      runs:{run:[{id:'check',at:'2026-12-06T10:00:00+08:00',version:'v1',sources:{source:[{file:'source.mjs'}]},results:{result:[{criterionId:'a',standard:requirement.criteria.criterion[0].text,status:'passed',evidenceList:{evidence:[{title:'Proof',file:'.agent-workbench/verification/proof.md'}]}}]}}]},
    }));
    const item=service.read(f.project.id,id),result=archiveRequirement(service,f.project.id,id,'2026-12-06',item.hash);
    assert.equal(result.file,root+'/已完成/2026-12-06-archive.md');assert.equal(service.read(f.project.id,id).file,result.file);
  }
});
