import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {parseProjectConfig,mergeProjectConfig,selectProjectList,serializeProjectConfig,browserProjectConfig} from '../src/project-config.mjs';
import {fixture} from './helpers.mjs';
const a={id:'a',name:'A',root:'/project/a'},b={id:'b',name:'B',root:'/project/b'};
test('old configs merge into named independent lists and round trip without duplicating the active project array',()=>{
 const original=parseProjectConfig(JSON.stringify({projects:[a]}));let config=mergeProjectConfig(original,{projects:[b]},'第二组.json');assert.equal(config.lists.length,2);assert.equal(config.projects[0].id,'b');
 config=mergeProjectConfig(config,{projects:[a]},'第一组.json');assert.equal(config.lists.length,2);assert.equal(config.projects[0].id,'a');
 const serialized=serializeProjectConfig(config);assert.equal(Object.hasOwn(JSON.parse(serialized),'projects'),false);assert.deepEqual(parseProjectConfig(serialized),config);
 const selected=selectProjectList(config,config.lists.find(list=>list.projects[0].id==='b').id);assert.equal(selected.projects[0].id,'b');assert.throws(()=>selectProjectList(config,'missing'),/不存在/);
});
test('config validation rejects malformed, duplicate and escaping mappings without accepting code',()=>{
 for(const value of ['not JSON',JSON.stringify({projects:[a,a]}),JSON.stringify({projects:[{...a,root:'../escape'}]}),JSON.stringify({projects:[{...a,referenceFiles:['../x.md']}]}),JSON.stringify({lists:[{id:'one',name:'One',projects:[a]},{id:'two',name:'Two',projects:[{...a,root:'/other'}]}]})])assert.throws(()=>parseProjectConfig(value));
 assert.throws(()=>parseProjectConfig(' '.repeat(1_000_001)),/1 MB/);
});
test('native registrations and history survive switching, naming and adding groups',t=>{
 const f=fixture(t);f.write('AGENTS.md','# Original');const original=f.project.id;
 let config=f.store.importProjectConfig({projects:[{id:'external',name:'External',root:'/external'}]},'Other.json');assert.equal(config.lists.length,2);
 const first=config.lists.find(list=>list.projects.some(p=>p.id===original));f.store.selectProjectList(first.id);f.store.renameProjectList(first.id,'工作列表');
 const empty=f.store.createProjectList('新列表');assert.equal(empty.projects.length,0);const added=f.store.register({root:f.projectRoot});assert.equal(added.id,original);
 f.store.load();assert.equal(f.store.registry.lists.length,3);assert.equal(f.store.project('external').root,'/external');assert.equal(JSON.parse(fs.readFileSync(f.store.registryFile)).lists.length,3);
});

test('reloading a saved list updates its membership by stable list ID',()=>{
 const config=mergeProjectConfig({projects:[]},{projects:[a]},'One.json');const id=config.activeListId;
 const updated=mergeProjectConfig(config,{lists:[{id,name:'调整后',projects:[a,b]}],activeListId:id});assert.equal(updated.lists.length,1);assert.equal(updated.lists[0].name,'调整后');assert.equal(updated.projects.length,2);
});

test('native registry saves generate the data-only browser projection including every list',t=>{
 const f=fixture(t);f.store.createProjectList('另一个列表');const file=f.store.registryFile.replace(/projects\.json$/,'projects.js');const script=fs.readFileSync(file,'utf8');
 const context={};new Function('globalThis',script)(context);assert.equal(context.__AWB_PROJECT_CONFIG__.lists.length,2);assert.equal(context.__AWB_PROJECT_CONFIG__.projects,undefined);
 const unsafeName={projects:[{...a,name:'";globalThis.injected=true;//'}]};const target={};new Function('globalThis',browserProjectConfig(unsafeName))(target);assert.equal(target.injected,undefined);assert.equal(target.__AWB_PROJECT_CONFIG__.projects[0].name,unsafeName.projects[0].name);
});
