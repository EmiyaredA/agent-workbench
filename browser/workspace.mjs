import fs,{volume} from './fs.mjs';
import path from 'path-browserify';
import {createHash} from './crypto.mjs';
import {programFiles} from 'awb:program';
import {parseProjectConfig,mergeProjectConfig,selectProjectList,createProjectList,normalizeProjectConfig,serializeProjectConfig,browserProjectConfig} from '../src/project-config.mjs';
export const digest=value=>value===null?null:createHash('sha256').update(value).digest('hex');
const bytes=value=>typeof value==='string'?new TextEncoder().encode(value):value;
const same=(a,b)=>digest(a)===digest(b);
const missing=error=>error.name==='NotFoundError';
export class Workspace {
 constructor(){this.snapshots=new Map();this.config=null;this.mounts=new Map();this.savedMounts=new Map();this.warning='';this.baseline=new Map();this.listeners=[];this.data=null;this.projects=[];}
 async database(operation){const db=await new Promise((resolve,reject)=>{const request=indexedDB.open('agent-workbench-files',1);request.onupgradeneeded=()=>request.result.createObjectStore('handles');request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);});try{return await operation(db);}finally{db.close();}}
 async savedConfig(){return this.database(db=>new Promise((resolve,reject)=>{const request=db.transaction('handles').objectStore('handles').get('projectConfig');request.onsuccess=()=>resolve(request.result??null);request.onerror=()=>reject(request.error);}));}
 async saveConfig(config){return this.database(db=>new Promise((resolve,reject)=>{const tx=db.transaction('handles','readwrite');tx.objectStore('handles').put(config,'projectConfig');tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);}));}
 async updateConfig(transform,name=this.config?.name??'projects.json'){
  if(this.busy)throw Error('正在保存或读取，请稍后重试');
  let registry;
  if(this.data)registry=await this.transaction(async()=>{const current=fs.existsSync('/data/projects.json')?JSON.parse(fs.readFileSync('/data/projects.json','utf8')):{projects:[],global:null};const next={...transform(current),global:current.global??null};fs.writeFileSync('/data/projects.json',serializeProjectConfig(next));fs.writeFileSync('/data/projects.js',browserProjectConfig(next));return next;});
  else{const current=this.config?.registry??{projects:[],global:null};registry=transform(current);}
  const previous=this.config;this.config={name,registry,pending:!this.data};try{await this.reload();}catch(error){this.config=previous;throw error;}
  try{await this.saveConfig(this.config);}catch{this.warning='配置已加载，但浏览器未能缓存，下次需要重新选择配置文件。';}
  return {projects:this.projects.length,lists:registry.lists?.length??1};
 }
 async openFixedConfig(content){
  if(this.data)return;
  let registry=parseProjectConfig(content);
  const cached=this.config?.registry;
  if(registry.lists&&cached?.lists&&JSON.stringify(registry.lists)===JSON.stringify(cached.lists)&&registry.lists.some(list=>list.id===cached.activeListId))registry=selectProjectList(registry,cached.activeListId);
  const previous=this.config;this.config={name:'.runtime/workbench/projects.json',registry,pending:false};
  try{await this.reload();}catch(error){this.config=previous;throw error;}
  try{await this.saveConfig(this.config);}catch{this.warning='项目列表已读取，但浏览器无法缓存。';}
 }
 async loadConfig(content,name='projects.json'){const incoming=parseProjectConfig(content);return this.updateConfig(current=>mergeProjectConfig(current,incoming,name),name);}
 async selectList(id){return this.updateConfig(current=>selectProjectList(current,id));}
 async createList(name){return this.updateConfig(current=>createProjectList(current,name));}
 async renameList(id,name){return this.updateConfig(current=>{const config=selectProjectList(current,current.activeListId??'default');const item=config.lists.find(list=>list.id===id);if(!item)throw Error('项目列表不存在');item.name=name;return normalizeProjectConfig(config);});}
 async savedHandles(){return this.database(db=>new Promise((resolve,reject)=>{const request=db.transaction('handles').objectStore('handles').get('mounts');request.onsuccess=()=>resolve(request.result??[]);request.onerror=()=>reject(request.error);}));}
 async saveHandles(entries){return this.database(db=>new Promise((resolve,reject)=>{const tx=db.transaction('handles','readwrite');tx.objectStore('handles').put(entries,'mounts');tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);}));}
 async remember(){for(const entry of this.mounts)this.savedMounts.set(...entry);try{await this.saveHandles([...this.savedMounts]);this.warning='';}catch{this.warning='浏览器未能记住目录访问，下次写入时需再次确认；登记数据仍保留。';}}
 async restore(){this.mounts.clear();this.savedMounts.clear();try{const entries=await this.savedHandles();for(const entry of entries){if(!Array.isArray(entry)||entry.length!==2||typeof entry[0]!=='string')continue;const [root,handle]=entry;this.savedMounts.set(root,handle);try{if(await handle.queryPermission({mode:'readwrite'})==='granted')this.mounts.set(root,handle);}catch{/* One unavailable handle must not prevent other handles restoring. */}}}catch{this.warning='无法读取已保存的访问确认；写入时会再次确认。';}this.data=this.mounts.get('/data')??null;try{const saved=await this.savedConfig();if(saved)this.config={name:String(saved.name??'projects.json'),registry:parseProjectConfig(JSON.stringify(saved.registry)),pending:!!saved.pending};}catch{this.warning='已缓存的项目配置不可用，请重新加载配置。';}try{if(this.data&&this.config?.pending)await this.connectData(this.data,{dataDirectory:true});else await this.reload();}catch(error){if(!['NotAllowedError','SecurityError','NotFoundError'].includes(error.name))throw error;this.mounts.delete('/data');this.data=null;this.warning='默认保存位置的访问确认已失效；阅读不受影响，写入时会再次确认。';await this.reload();}}
 async choose(options={}){if(!window.showDirectoryPicker)throw Error('请用支持目录授权的 Chrome 或 Edge 打开此文件。');return window.showDirectoryPicker({mode:'readwrite',...options});}
 async refreshAccess(){
  if(this.busy)return;
  let changed=false;
  for(const [root,handle]of this.mounts){
   let granted=false;try{granted=await handle.queryPermission({mode:'readwrite'})==='granted';}catch{}
   if(!granted){this.mounts.delete(root);if(root==='/data')this.data=null;changed=true;}
  }
  if(changed)await this.reload();
 }
 async ensureData(){
  await this.refreshAccess();if(this.data)return;
  const selected=this.config?.registry.activeListId;await this.connectData();
  if(selected&&selected!==this.config?.registry.activeListId&&this.config?.registry.lists?.some(list=>list.id===selected))await this.selectList(selected);
 }
 async openProject(id){
  const project=this.projects.find(project=>project.id===id);if(!project)throw Error('项目登记已变化，请刷新后重新打开');
  if(!this.mounts.has(project.root))await this.connectProject(project.root);
 }
 async acceptSnapshot(value){
  const project=[...this.projects,...(this.config?.registry.lists??[]).flatMap(list=>list.projects)].find(project=>project.id===value?.id);
  if(!project||value.root!==project.root||value.version!==1||!value.files||!value.state)throw Error('项目阅读数据与登记不一致');
  let size=0;for(const [file,content]of Object.entries(value.files)){if(typeof content!=='string'||file.startsWith('/')||file.split('/').some(part=>!part||part==='..')||file.startsWith('.agent-workbench/.runtime/')||file.startsWith('.agent-workbench/skills/'))throw Error('项目阅读数据路径不正确');size+=content.length;}
  if(size>150_000_000)throw Error('项目阅读数据过大');
  for(const file of Object.keys(value.state))if(!/^(projects\.json|(?:proposals|receipts|templates|note-archives|requirement-archives|browser-transactions)\/[\w-]+\.json)$/.test(file))throw Error('项目记录路径不正确');
  this.snapshots.set(project.id,value);await this.reload();
 }
 async authorized(root){const handle=this.savedMounts.get(root);if(!handle||typeof handle.requestPermission!=='function')return null;try{if(await handle.requestPermission({mode:'readwrite'})==='granted')return handle;}catch{this.savedMounts.delete(root);this.mounts.delete(root);return null;}throw Error('未获得目录读写授权，原登记数据保留');}
 async connectData(selected,{replace=false,dataDirectory=false}={}){if(this.busy)throw Error('正在保存或读取，请稍后重试');let data=selected?null:!replace?await this.authorized('/data'):null;
 if(!data){const parent=selected??await this.choose({id:'agent-workbench-cache'});if(this.busy)throw Error('正在保存或读取，请稍后重试');data=(dataDirectory||!selected)?parent:await(await parent.getDirectoryHandle('.runtime',{create:true})).getDirectoryHandle('workbench',{create:true});}
 const previous=this.data,previousConfig=this.config,imported=this.config?.pending?this.config:null;this.mounts.set('/data',data);this.data=data;try{await this.reload();if(imported)await this.updateConfig(current=>mergeProjectConfig(current,imported.registry,imported.name));await this.remember();}catch(error){this.data=previous;this.config=previousConfig;if(previous)this.mounts.set('/data',previous);else this.mounts.delete('/data');await this.reload();throw error;}}
 async connectProject(root,selected){if(this.busy)throw Error('正在保存或读取，请稍后重试');const handle=selected??await this.authorized(root)??await this.choose();if(this.busy)throw Error('正在保存或读取，请稍后重试');if(handle.name!==path.basename(root))throw Error('所选目录名称与项目路径不一致');const previous=this.mounts.get(root);this.mounts.set(root,handle);try{await this.reload();await this.remember();}catch(error){if(previous)this.mounts.set(root,previous);else this.mounts.delete(root);throw error;}}
 resolve(file){const root=[...this.mounts.keys()].sort((a,b)=>b.length-a.length).find(root=>file===root||file.startsWith(root+'/'));if(!root)throw Error('请先授权目录：'+file);return {handle:this.mounts.get(root),parts:file.slice(root.length).split('/').filter(Boolean)};}
 async parent(file,create=false){const {handle,parts}=this.resolve(file);let parent=handle;for(const part of parts.slice(0,-1))parent=await parent.getDirectoryHandle(part,{create});return {parent,name:parts.at(-1)};}
 async readDisk(file){try{const {parent,name}=await this.parent(file);return new Uint8Array(await (await (await parent.getFileHandle(name)).getFile()).arrayBuffer());}catch(error){if(missing(error))return null;throw error;}}
 async writeDisk(file,content){const {parent,name}=await this.parent(file,true);if(content===null){try{await parent.removeEntry(name);}catch(error){if(!missing(error))throw error;}return;}const handle=await parent.getFileHandle(name,{create:true});const writer=await handle.createWritable();try{await writer.write(content);await writer.close();}catch(error){await writer.abort().catch(()=>{});throw error;}}
 put(file,content){fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,content);this.baseline.set(file,new Uint8Array(bytes(content)));}
 async scan(handle,root,{depth=0,maxDepth=12,state={files:0,size:0},filter=()=>true}={}){fs.mkdirSync(root,{recursive:true});if(depth>maxDepth)throw Error('目录超过读取深度限制：'+root);for await(const [name,child] of handle.entries()){
 if(!filter(name,child,depth))continue;const target=path.join(root,name);
 if(child.kind==='directory'){await this.scan(child,target,{depth:depth+1,maxDepth,state,filter});continue;}
 const file=await child.getFile();if(file.size>16_000_000)throw Error('文件过大，未完整读取：'+target);if(++state.files>15000||(state.size+=file.size)>200_000_000)throw Error('读取达到上限，请缩小授权目录');this.put(target,new Uint8Array(await file.arrayBuffer()));}}
 async loadFile(root,relative){try{const content=await this.readDisk(path.join(root,relative));if(content!==null)this.put(path.join(root,relative),content);}catch(error){if(!missing(error))throw error;}}
 async reload(internal=false){if(!internal&&this.busy)throw Error('正在保存或读取，请稍后重试');if(!internal)this.busy=true;const previous=Object.fromEntries(Object.keys(volume.toJSON()).map(file=>[file,fs.statSync(file).isFile()?new Uint8Array(fs.readFileSync(file)):null])),previousBaseline=this.baseline,previousProjects=this.projects;try{volume.reset();this.baseline=new Map();for(const [file,text]of Object.entries(programFiles))this.put(file,text);fs.mkdirSync('/data',{recursive:true});
 if(!this.data&&!this.config){this.projects=[];return;}
 if(this.data)await this.scan(this.data,'/data',{maxDepth:4,filter:(name,child)=>child.kind==='directory'?['proposals','receipts','templates','note-archives','browser-transactions'].includes(name):/\.json$|\.md$|^projects\.js$|^\.write-lock$/.test(name)});
 if(!this.data)this.put('/data/projects.json',JSON.stringify(this.config.registry));
 const registry=fs.existsSync('/data/projects.json')?parseProjectConfig(fs.readFileSync('/data/projects.json','utf8')):{projects:[],global:null};this.projects=registry.projects;
 for(const project of this.projects){
  const snapshot=this.snapshots.get(project.id),live=this.mounts.has(project.root);
  if(snapshot&&!live)for(const [file,content]of Object.entries(snapshot.files))this.put(path.join(project.root,file),Uint8Array.from(atob(content),c=>c.charCodeAt(0)));
  if(snapshot&&!this.data)for(const [file,content]of Object.entries(snapshot.state))if(file!=='projects.json')this.put(path.join('/data',file),content);
  if(live)await this.loadProject(project);
 }

 if(this.data)this.config={name:this.config?.name??'projects.json',registry,pending:false};
 }catch(error){volume.reset();for(const [file,content]of Object.entries(previous)){if(content===null)fs.mkdirSync(file,{recursive:true});else{fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,content);}}this.baseline=previousBaseline;this.projects=previousProjects;throw error;}finally{if(!internal)this.busy=false;}
 }
 async loadProject(project){const handle=this.mounts.get(project.root);if(!handle)throw Error('请先连接项目目录');fs.mkdirSync(project.root,{recursive:true});
  for(const file of ['AGENTS.md','README.md','package.json','go.mod','pyproject.toml','web/package.json','frontend/package.json',...(project.referenceFiles??[])])await this.loadFile(project.root,file);
  for(const folder of ['.agent-workbench','docs/maintenance','docs/需求','.agents/notes']){
   let child=handle;try{for(const part of folder.split('/'))child=await child.getDirectoryHandle(part);}catch(error){if(missing(error))continue;throw error;}
   await this.scan(child,path.join(project.root,folder),{filter:(name,entry,depth)=>!(folder==='.agent-workbench'&&depth===0&&name==='skills')&&!name.startsWith('.')});
  }
 }
 async inventory(root){const handle=this.mounts.get(root);if(!handle)throw Error('请先授权项目目录');const files=[],excluded=new Set(['.git','node_modules','.runtime','.local','.venv','venv','dist','build','coverage','__pycache__','.next','.agent-workbench','.testwithproof','.aws','.ssh']);let visits=0,limited=false;
 const walk=async(directory,prefix='',depth=0)=>{if(depth>12){limited=true;return;}for await(const [name,child]of directory.entries()){if(++visits>30000||files.length>=12000){limited=true;return;}if(excluded.has(name)||name.startsWith('.env'))continue;const file=prefix+name;if(child.kind==='directory')await walk(child,file+'/',depth+1);else if(/\.(?:[cm]?[jt]sx?|py|go|rs|java|kt|c|cc|cpp|h|cs|rb|php|swift|sh|sql|vue|svelte|css|html|toml|ya?ml|json|md|xml)$/i.test(name)&&(await child.getFile()).size<=512000)files.push(file);}};
 await walk(handle);return {files:files.sort(),limited};}
 changes(){const after=volume.toJSON(),files=new Set([...Object.keys(after),...this.baseline.keys()]);return [...files].filter(file=>!file.startsWith('/program/')).flatMap(file=>{const stat=fs.existsSync(file)?fs.statSync(file):null;if(stat?.isDirectory())return [];const before=this.baseline.get(file)??null,content=stat?new Uint8Array(fs.readFileSync(file)):null;return same(before,content)?[]:[{file,beforeHash:digest(before),afterHash:digest(content),content:content===null?null:Array.from(content)}];});}
 async pending(){if(!this.data)return [];let folder;try{folder=await this.data.getDirectoryHandle('browser-transactions');}catch(error){if(missing(error))return [];throw error;}const pending=[];for await(const [name,entry]of folder.entries())if(entry.kind==='file'&&name.endsWith('.json')){const item=JSON.parse(await (await entry.getFile()).text());if(!item.complete)pending.push(item);}return pending;}
 async apply(intent){if(await this.readDisk('/data/.write-lock')!==null)throw Error('Agent／CLI 正在写入，请稍后恢复本次保存');
 for(const change of intent.changes){const actual=digest(await this.readDisk(change.file));if(actual!==change.beforeHash&&actual!==change.afterHash)throw Error('文件已被其他程序修改，停止保存：'+change.file);}
 // Complete receipts and proposal states are persisted last. The durable intent
 // keeps all before hashes and new bytes for explicit recovery after interruption.
 const ordered=[...intent.changes].sort((a,b)=>Number(a.file.startsWith('/data/'))-Number(b.file.startsWith('/data/')));
 for(const change of ordered){const actual=digest(await this.readDisk(change.file));if(actual===change.afterHash)continue;if(actual!==change.beforeHash)throw Error('保存期间文件发生变化：'+change.file);await this.writeDisk(change.file,change.content===null?null:new Uint8Array(change.content));}
 intent.complete=true;await this.writeDisk('/data/browser-transactions/'+intent.id+'.json',JSON.stringify(intent));}
 async commit(){if(!this.data)throw Error('请先确认默认保存目录的写入权限');const changes=this.changes();if(!changes.length)return;for(const change of changes){this.resolve(change.file);if(digest(await this.readDisk(change.file))!==change.beforeHash)throw Error('文件已变化，请刷新后重新核对差异：'+change.file);}
 const intent={version:1,id:crypto.randomUUID(),createdAt:new Date().toISOString(),complete:false,changes};await this.writeDisk('/data/browser-transactions/'+intent.id+'.json',JSON.stringify(intent));await this.apply(intent);}
 async updateReadingData(){
  if(!this.data)return;
  for(const project of this.projects)if(this.mounts.has(project.root))try{
   const files={},state={'projects.json':JSON.stringify({projects:[project],global:null})};
   for(const [file,value]of Object.entries(volume.toJSON()))if(file.startsWith(project.root+'/')&&value!==null){const relative=file.slice(project.root.length+1);if(relative.startsWith('.agent-workbench/skills/')||relative.startsWith('.agent-workbench/.runtime/'))continue;const data=new Uint8Array(fs.readFileSync(file));let binary='';for(let i=0;i<data.length;i+=8192)binary+=String.fromCharCode(...data.subarray(i,i+8192));files[relative]=btoa(binary);}
   const proposalIDs=[];if(fs.existsSync('/data/proposals'))for(const name of fs.readdirSync('/data/proposals'))if(name.endsWith('.json')){const text=fs.readFileSync('/data/proposals/'+name,'utf8');if(JSON.parse(text).projectId===project.id){state['proposals/'+name]=text;proposalIDs.push(name);}}
   for(const name of proposalIDs)if(fs.existsSync('/data/receipts/'+name))state['receipts/'+name]=fs.readFileSync('/data/receipts/'+name,'utf8');
   if(fs.existsSync('/data/templates'))for(const name of fs.readdirSync('/data/templates'))if(name.endsWith('.json'))state['templates/'+name]=fs.readFileSync('/data/templates/'+name,'utf8');
   const value={version:1,id:project.id,root:project.root,at:new Date().toISOString(),files,state,warnings:[]};await this.writeDisk('/data/board-data/'+project.id+'.js','globalThis.__AWB_PROJECT_DATA__ = '+JSON.stringify(value)+';');this.snapshots.set(project.id,value);
  }catch(error){this.warning='修改已保存，阅读数据更新失败：'+error.message;}
 }
 async recover(){if(this.busy)throw Error('正在保存或读取，请稍后重试');this.busy=true;try{for(const intent of await this.pending())await this.apply(intent);await this.reload(true);await this.updateReadingData();}finally{this.busy=false;}}
 async transaction(operation){const run=async()=>{if(this.busy)throw Error('正在保存或读取，请稍后重试');if((await this.pending()).length)throw Error('有未完成保存，请先点击“恢复保存”');this.busy=true;try{await this.reload(true);const result=await operation();await this.commit();await this.updateReadingData();this.config={name:this.config?.name??'projects.json',registry:parseProjectConfig(fs.readFileSync('/data/projects.json','utf8')),pending:!this.data&&!!this.config?.pending};this.projects=this.config.registry.projects;try{await this.saveConfig(this.config);}catch{this.warning='登记已保存到仓库，浏览器缓存更新失败。';}return result;}catch(error){const changed=this.changes();if(error.status===409&&changed.length&&changed.every(c=>c.file.startsWith('/data/proposals/')&&c.content&&JSON.parse(new TextDecoder().decode(new Uint8Array(c.content))).status==='conflict'))await this.commit();await this.reload(true);throw error;}finally{this.busy=false;}};return navigator.locks?navigator.locks.request('agent-workbench-files',run):Promise.reject(Error('此浏览器不支持文件写入协调，请使用 Chrome／Edge'));}
}
