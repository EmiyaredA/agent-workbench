import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './helpers.mjs';
import {skillIntegrations,skillDirectory,skillEntry,skillResources} from '../src/skill-integration.mjs';

test('Skill checks require the designated source and a real AGENTS link, and remain read-only',t=>{
  const f=fixture(t), root=path.join(f.root,'workbench'), source=path.join(root,'skills/agent-workbench');
  for(const file of [...skillResources,'scripts/workbench.mjs','agents/openai.yaml']){
    fs.mkdirSync(path.dirname(path.join(source,file)),{recursive:true});fs.writeFileSync(path.join(source,file),'source');
  }
  const check=()=>skillIntegrations(f.store,root).projects[0];
  assert.equal(check().status,'missing');assert.equal(fs.existsSync(path.join(f.projectRoot,'.agent-workbench')),false);
  f.write('AGENTS.md',`\`[Skill](${skillEntry})\``);
  const target=path.join(f.projectRoot,skillDirectory);fs.mkdirSync(path.dirname(target),{recursive:true});fs.symlinkSync(source,target,'dir');
  assert.equal(check().entryLinked,false);assert.equal(check().linked,true);
  f.write('AGENTS.md',`Read [Skill](${skillEntry}).`);
  assert.equal(check().status,'connected');
  fs.unlinkSync(target);fs.symlinkSync(path.join(f.root,'absent'),target,'dir');
  assert.equal(check().status,'missing');assert.equal(check().linked,false);
  fs.unlinkSync(target);fs.mkdirSync(target);fs.writeFileSync(path.join(target,'SKILL.md'),'unrelated skill');
  assert.equal(check().status,'missing');assert.match(check().problems.join(),/不是当前工作台/);
  fs.rmSync(target,{recursive:true});fs.symlinkSync(source,target,'dir');
  fs.unlinkSync(path.join(source,'scripts/workbench.mjs'));
  assert.equal(check().complete,false);assert.equal(check().status,'missing');
});
