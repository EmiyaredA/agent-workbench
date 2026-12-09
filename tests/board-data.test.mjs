import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './helpers.mjs';
import {syncBoardData} from '../src/board-data.mjs';
test('reading data exports only registered documents and this project history; regeneration reflects native changes',t=>{
 const f=fixture(t);f.write('AGENTS.md','# 自动读取');f.write('.agent-workbench/rules/index.md','# 规则');f.write('private-secret.txt','never export');f.write('.agent-workbench/skills/private/secret.md','never export');const p=f.proposal();
 const read=()=>{const context={};vm.runInNewContext(fs.readFileSync(path.join(f.data,'board-data',f.project.id+'.js'),'utf8'),context);return context.__AWB_PROJECT_DATA__;};
 assert.equal(syncBoardData(f.data)[0].error,undefined);const value=read();assert.equal(Buffer.from(value.files['AGENTS.md'],'base64').toString(),'# 自动读取');assert.equal(value.files['private-secret.txt'],undefined);assert.equal(value.files['.agent-workbench/skills/private/secret.md'],undefined);assert.equal(JSON.parse(value.state['proposals/'+p.id+'.json']).id,p.id);
 f.write('AGENTS.md','# 已更新');syncBoardData(f.data);assert.equal(Buffer.from(read().files['AGENTS.md'],'base64').toString(),'# 已更新');
});
