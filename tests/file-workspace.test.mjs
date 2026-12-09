import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import test from 'node:test';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {build} from 'esbuild';
const outputRoot=path.resolve('.local');fs.mkdirSync(outputRoot,{recursive:true});
const bundleDirectory=fs.mkdtempSync(path.join(outputRoot,'workspace-test-'));
const bundle=path.join(bundleDirectory,'workspace.mjs');
await build({entryPoints:['browser/workspace.mjs'],bundle:true,platform:'node',packages:'external',format:'esm',outfile:bundle,plugins:[{name:'test-program',setup(b){b.onResolve({filter:/^awb:program$/},()=>({path:'program',namespace:'test'}));b.onLoad({filter:/.*/,namespace:'test'},()=>({contents:'export const programFiles={};'}));}}]});
const {Workspace}=await import(pathToFileURL(bundle));
process.on('exit',()=>fs.rmSync(bundleDirectory,{recursive:true,force:true}));
class Directory {
 constructor(file,permission='granted'){this.file=file;this.name=path.basename(file);this.permission=permission;this.requests=0;}
 async queryPermission(){return this.permission;}
 async requestPermission(){this.requests++;this.permission='granted';return 'granted';}
 async getDirectoryHandle(name,{create=false}={}){const file=path.join(this.file,name);if(create)fs.mkdirSync(file,{recursive:true});if(!fs.existsSync(file))throw new DOMException('missing','NotFoundError');return new Directory(file);}
 async getFileHandle(name,{create=false}={}){const file=path.join(this.file,name);if(create&&!fs.existsSync(file))fs.writeFileSync(file,'');if(!fs.existsSync(file))throw new DOMException('missing','NotFoundError');return {kind:'file',async getFile(){const value=fs.readFileSync(file);return new File([value],name);},async createWritable(){let content;return {write:async value=>{content=value;},close:async()=>fs.writeFileSync(file,content),abort:async()=>{}};}};}
 async removeEntry(name){fs.rmSync(path.join(this.file,name));}
 async *entries(){for(const entry of fs.readdirSync(this.file,{withFileTypes:true}))yield[entry.name,entry.isDirectory()?Object.assign(new Directory(path.join(this.file,entry.name)),{kind:'directory'}):await this.getFileHandle(entry.name)];}
}
function fixture(t){const root=fs.mkdtempSync(path.join(os.tmpdir(),'awb-grants-'));t.after(()=>fs.rmSync(root,{recursive:true,force:true}));const repository=path.join(root,'workbench'),data=path.join(repository,'.runtime/workbench'),project=path.join(root,'project'),other=path.join(root,'independent');fs.mkdirSync(data,{recursive:true});fs.mkdirSync(project);fs.mkdirSync(other);fs.writeFileSync(path.join(project,'AGENTS.md'),'# Original');fs.writeFileSync(path.join(data,'projects.json'),JSON.stringify({projects:[{id:'project',name:'project',root:project,referenceFiles:[]},{id:'other',name:'other',root:other,referenceFiles:[]}],global:null}));let saved=[],config=null;const workspace=()=>{const w=new Workspace();w.savedConfig=async()=>structuredClone(config);w.saveConfig=async value=>{config=structuredClone(value);};w.savedHandles=async()=>saved;w.saveHandles=async entries=>{saved=entries;};w.choose=async()=>{throw Error('unexpected directory picker');};return w;};return {repository,data,project,other,workspace,setSaved:entries=>{saved=entries;}};}

test('repository cache is shared and a repository named workbench still uses .runtime/workbench',async t=>{
 const f=fixture(t),w=f.workspace();await w.connectData(new Directory(f.repository));assert.equal(w.data.file,f.data);assert.equal(w.projects.length,2);await w.connectProject(f.project,new Directory(f.project));
 const restored=f.workspace();await restored.restore();assert.equal(restored.data.file,f.data);assert.ok(restored.mounts.has(f.project));assert.equal(restored.mounts.has(f.other),false);assert.equal(restored.projects.length,2);
 const registry=JSON.parse(fs.readFileSync(path.join(f.data,'projects.json')));registry.projects.push({id:'cli',name:'cli',root:path.join(path.dirname(f.project),'cli'),referenceFiles:[]});fs.writeFileSync(path.join(f.data,'projects.json'),JSON.stringify(registry));await restored.reload();assert.equal(restored.projects.length,3);assert.equal(registry.projects[0].id,'project');
});
test('valid handles restore independently and prompt handles resume without choosing directories again',async t=>{
 const f=fixture(t),data=new Directory(f.data),project=new Directory(f.project,'prompt');f.setSaved([['/data',data],['/invalid',{queryPermission(){throw Error('invalid');}}],[f.project,project]]);
 const w=f.workspace();await w.restore();assert.ok(w.data);assert.equal(w.mounts.has(f.project),false);assert.equal(project.requests,0);await w.connectProject(f.project);assert.equal(project.requests,1);assert.ok(w.mounts.has(f.project));
 const w2=f.workspace();await w2.restore();assert.ok(w2.mounts.has(f.project));assert.equal(project.requests,1);
 data.permission='prompt';const w3=f.workspace();await w3.restore();assert.equal(w3.data,null);assert.ok(w3.savedMounts.has('/data'));await w3.connectData();assert.equal(w3.data,data);assert.equal(data.requests,1);assert.equal(w3.projects.length,2);
});
test('failed handle persistence reports a warning without discarding repository registration',async t=>{
 const f=fixture(t),w=f.workspace();w.saveHandles=async()=>{throw Error('quota');};await w.connectData(new Directory(f.repository));assert.equal(w.projects.length,2);assert.match(w.warning,/未能记住目录访问/);assert.equal(JSON.parse(fs.readFileSync(path.join(f.data,'projects.json'))).projects.length,2);
});


test('an expired cached handle can be replaced without affecting other project permissions',async t=>{
 const f=fixture(t);f.setSaved([['/data',new Directory(f.data)],[f.project,{queryPermission(){throw Error('expired');},requestPermission(){throw new DOMException('expired','NotFoundError');}}]]);
 const w=f.workspace();await w.restore();let choices=0;w.choose=async()=>{choices++;return new Directory(f.project);};await w.connectProject(f.project);assert.equal(choices,1);assert.ok(w.mounts.has(f.project));assert.ok(w.data);assert.equal(w.mounts.has(f.other),false);
});


test('loading multiple configs caches named lists without invoking any directory picker',async t=>{
 const f=fixture(t),w=f.workspace(),original=fs.readFileSync(path.join(f.data,'projects.json'),'utf8');
 await w.loadConfig(original,'FPL.json');await w.loadConfig(JSON.stringify({projects:[{id:'second',name:'第二项目',root:f.other}]}),'Other.json');
 assert.equal(w.config.registry.lists.length,2);assert.equal(w.projects[0].id,'second');assert.equal(w.data,null);assert.equal(w.mounts.size,0);assert.equal(fs.readFileSync(path.join(f.data,'projects.json'),'utf8'),original);
 const first=w.config.registry.lists[0];await w.renameList(first.id,'工作项目');await w.selectList(first.id);
 const restored=f.workspace();await restored.restore();assert.equal(restored.config.registry.lists.length,2);assert.equal(restored.config.registry.lists[0].name,'工作项目');assert.equal(restored.projects.length,2);
 const before=structuredClone(restored.config);await assert.rejects(()=>restored.loadConfig('invalid'),/JSON/);assert.deepEqual(restored.config,before);
});
test('binding imported lists persists them for CLI; reconnecting a native mirror preserves newer CLI edits',async t=>{
 Object.defineProperty(navigator,'locks',{configurable:true,value:{request:async(_,run)=>run()}});
 const f=fixture(t),w=f.workspace();await w.loadConfig(JSON.stringify({projects:[{id:'extra',name:'Extra',root:'/extra'}]}),'Extra.json');
 await w.connectData(new Directory(f.repository));let disk=JSON.parse(fs.readFileSync(path.join(f.data,'projects.json')));assert.equal(disk.lists.length,2);assert.equal(disk.lists.find(list=>list.id===disk.activeListId).projects[0].id,'extra');assert.equal(Object.hasOwn(disk,'projects'),false);
 const primary=disk.lists.find(list=>list.projects.length===2);await w.selectList(primary.id);disk=JSON.parse(fs.readFileSync(path.join(f.data,'projects.json')));assert.equal(disk.activeListId,primary.id);
 disk.lists.find(list=>list.id===primary.id).projects.push({id:'cli',name:'CLI追加',root:'/cli'});fs.writeFileSync(path.join(f.data,'projects.json'),JSON.stringify(disk));
 const restored=f.workspace();await restored.restore();assert.equal(restored.projects.length,3);await restored.connectData(new Directory(f.repository));assert.equal(restored.projects.length,3);assert.equal(JSON.parse(fs.readFileSync(path.join(f.data,'projects.json'))).lists.length,2);
});

test('an imported list binds to an empty cache and pending imports survive restored authorization',async t=>{
 Object.defineProperty(navigator,'locks',{configurable:true,value:{request:async(_,run)=>run()}});
 const f=fixture(t),w=f.workspace();fs.rmSync(path.join(f.data,'projects.json'));
 await w.loadConfig(JSON.stringify({projects:[{id:'imported',name:'导入项目',root:f.project}]}),'Import.json');f.setSaved([['/data',new Directory(f.data)]]);
 const restored=f.workspace();await restored.restore();assert.equal(restored.projects[0].id,'imported');assert.equal(restored.config.pending,false);assert.equal(JSON.parse(fs.readFileSync(path.join(f.data,'projects.json'))).lists.length,1);
});

test('fixed config replaces a stale cache, preserves list selection and needs no directory permission',async t=>{
 const f=fixture(t),w=f.workspace();const config={lists:[{id:'one',name:'One',projects:[{id:'first',name:'First',root:f.project}]},{id:'two',name:'Two',projects:[]}]};
 await w.openFixedConfig(JSON.stringify(config));await w.selectList('two');await w.openFixedConfig(JSON.stringify(config));assert.equal(w.config.registry.activeListId,'two');assert.equal(w.config.pending,false);assert.equal(w.mounts.size,0);
 await w.openFixedConfig(JSON.stringify({...config,lists:[{...config.lists[0],name:'CLI已更新'},config.lists[1]]}));assert.equal(w.config.registry.lists[0].name,'CLI已更新');assert.equal(w.config.registry.activeListId,'one');
 const previous=structuredClone(w.config);await assert.rejects(()=>w.openFixedConfig('{"projects":null}'));assert.deepEqual(w.config,previous);
});

test('opening a project requests only that project and never the program repository',async t=>{
 const f=fixture(t),w=f.workspace();await w.openFixedConfig(fs.readFileSync(path.join(f.data,'projects.json'),'utf8'));
 w.choose=async()=>{throw new DOMException('cancelled','AbortError');};await assert.rejects(()=>w.openProject('project'),{name:'AbortError'});assert.equal(w.data,null);assert.equal(w.projects.length,2);
 let picks=0;w.choose=async()=>{picks++;return new Directory(f.project);};await w.openProject('project');assert.equal(picks,1);assert.ok(w.mounts.has(f.project));assert.equal(w.data,null);await w.openProject('project');assert.equal(picks,1);
});
test('generated reading data supplies documents and history without directory handles',async t=>{
 const f=fixture(t),w=f.workspace();await w.openFixedConfig(fs.readFileSync(path.join(f.data,'projects.json'),'utf8'));
 const value={version:1,id:'project',root:f.project,at:'2026-12-06T00:00:00Z',files:{'AGENTS.md':Buffer.from('# 自动读取').toString('base64')},state:{'projects.json':'{}','proposals/p.json':JSON.stringify({id:'p',projectId:'project',title:'历史'})}};
 await w.acceptSnapshot(value);assert.equal(w.mounts.size,0);assert.equal(w.data,null);assert.equal(w.snapshots.get('project').files['AGENTS.md'],value.files['AGENTS.md']);
 await assert.rejects(()=>w.acceptSnapshot({...value,root:'/wrong'}),/不一致/);await assert.rejects(()=>w.acceptSnapshot({...value,files:{'../escape':'YQ=='}}),/路径/);
});
