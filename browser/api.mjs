import fs from './fs.mjs';
import path from 'path-browserify';
import {Workbench} from '../src/store.mjs';
import {Architecture,parseArchitectureXML} from '../src/architecture.mjs';
import {Acceptance} from '../src/acceptance.mjs';
import {systemState} from '../src/evolution.mjs';
import {composeDefault,detectTemplateContext} from '../src/template-composer.mjs';
import {projectLayout} from '../src/layout.mjs';
import {skillResources,skillEntry} from '../src/skill-integration.mjs';
import {bundleAsset} from '../src/evidence.mjs';
import {markdownLinks} from '../src/maintenance.mjs';
export function createAPI(workspace){
 const store=new Workbench('/data'),architecture=new Architecture(store),acceptance=new Acceptance(store);
 const api=async(route,input,method='GET')=>{
  if(route==='/api/state')await workspace.refreshAccess();
  if(route==='/api/projects/inspect'||route==='/api/projects'&&method==='POST')await workspace.connectProject(input.root);
  const execute=async()=>{
   store.load();const url=new URL(route,'https://file-board.invalid'),pathname=url.pathname;const selected=pathname.match(/^\/api\/projects\/([\w-]+)/)?.[1];if(selected&&selected!=='inspect')workspace.lastProjectId=selected;
   if(pathname==='/api/session')return {nonce:'files',demo:false,dataDir:'.runtime/workbench/',root:'已授权工作台目录',version:'0.1.0',layout:projectLayout,fileMode:true};
   if(pathname==='/api/state')return {warnings:workspace.warning?[{message:workspace.warning}]:[],configOnly:false,lists:store.projectLists().lists.map(list=>({id:list.id,name:list.name,count:list.projects.length})),activeListId:store.projectLists().activeListId,projects:store.registry.projects.map(p=>({...p,directoryAuthorized:workspace.mounts.has(p.root),readingReady:workspace.mounts.has(p.root)||workspace.snapshots.has(p.id),snapshotAt:workspace.snapshots.get(p.id)?.at})),global:null,proposals:store.proposals().map(({content,baseContent,request,files,...p})=>({...p,...(files?{affectedFiles:files.map(i=>i.file)}:{})}))};
   if(pathname==='/api/skill'){
    const file=url.searchParams.get('file')??'skills/agent-workbench/SKILL.md';if(!skillResources.some(f=>'skills/agent-workbench/'+f===file))throw Error('Skill 资源未开放');return {file,path:file,content:fs.readFileSync('/program/'+file,'utf8')};
   }
   if(pathname==='/api/skill/integrations')return {directory:'.agent-workbench/skills/agent-workbench',source:'随看板打包的 Skill',projects:store.registry.projects.map(p=>{let entryLinked=false;try{entryLinked=markdownLinks(store.document(p.id,'AGENTS.md').content??'','AGENTS.md').includes(skillEntry);}catch{}return {...p,status:'unverified',entryLinked,problems:[entryLinked?'入口已引用；符号链接来源请运行 CLI skills 核验':'尚未核验 AGENTS 引用及 Skill 来源']};})};
   if(pathname==='/api/projects/inspect'){await workspace.loadProject({root:input.root,referenceFiles:[]});return store.inspect(input);}
   if(pathname==='/api/projects'&&method==='POST'){await workspace.loadProject({root:input.root,referenceFiles:input.referenceFiles??[]});return store.register(input);}
   if(pathname==='/api/templates')return method==='GET'?store.templates():store.saveTemplate(input);
   const compose=pathname.match(/^\/api\/templates\/([\w-]+)\/compose$/);if(compose){const template=store.templates().find(t=>t.id===compose[1]);if(!template)throw Error('模板不存在');return template.id==='default'?composeDefault(input.selection):{files:template.files,selection:{}};}
   if(pathname==='/api/constraints/preview')return store.previewConstraintSet(input);
   if(pathname==='/api/constraints')return store.saveConstraintSet(input);
   if(pathname==='/api/changes')return store.writeChange(input);
   const retry=pathname.match(/^\/api\/changes\/([\w-]+)\/retry$/);if(retry)return store.writeChange(store.proposal(retry[1]).request);
   const projectMatch=pathname.match(/^\/api\/projects\/([^/]+)(?:\/(document|journal|maintenance|context|search|constraints|template-context|evolution))?$/);
   if(projectMatch){const [,id,operation]=projectMatch;
    if(!workspace.mounts.has(store.project(id).root)&&!workspace.snapshots.has(id))throw Error('尚无项目阅读数据，请选择项目目录。');
    if(operation==='template-context')return detectTemplateContext(store.project(id).root);
    if(operation==='evolution'){const result=systemState(store,id,acceptance);result.revision='文件模式 · Git 版本未核验';return result;}
    if(!operation){if(method==='PATCH')return store.configure(id,input);if(method==='DELETE'){store.remove(id);return {ok:true};}return store.catalog(id);}
    if(operation==='document')return store.document(id,url.searchParams.get('file'));
    if(operation==='constraints')return store.constraintSet(id);
    if(operation==='journal')return method==='GET'?store.journal(id):store.record(id,input);
    if(operation==='maintenance')return store.maintenance(id);
    if(operation==='context')return store.context(id,url.searchParams.get('query')??'');
    if(operation==='search')return store.search(id,url.searchParams.get('q')??'',url.searchParams.get('kind')??'all');
   }
   const a=pathname.match(/^\/api\/projects\/([^/]+)\/architecture(?:\/(status|source|import|adopt|request|compare))?$/);
   if(a){const [,id,op]=a;const model=architecture.read(id,url.searchParams.get('version')).model;
    for(const file of Object.keys(model?.snapshot?.files??{}))await workspace.loadFile(store.project(id).root,file);
    if(!op)return architecture.read(id,url.searchParams.get('version'));
    if(op==='status')return architecture.status(id,url.searchParams.get('version'));
    if(op==='source')return architecture.liveSource(id,url.searchParams.get('version'),url.searchParams.get('file'));
    if(op==='compare')return architecture.compare(id,url.searchParams.get('left'),url.searchParams.get('right'));
    if(op==='request'){const inventory=await workspace.inventory(store.project(id).root),original=architecture.inventory;architecture.inventory=()=>inventory;try{return architecture.request(id,input);}finally{architecture.inventory=original;}}
    if(op==='adopt')return architecture.adopt(id,input);
    if(op==='import'){const parsed=parseArchitectureXML(input.xml);for(const graph of parsed.graphs)for(const item of [...graph.nodes,...graph.edges,...graph.edges.flatMap(edge=>edge.annotations??[])])for(const file of [...(item.files??[]),...(item.snippets??[]).map(s=>s.file),...(item.documentFile?[item.documentFile]:[])])await workspace.loadFile(store.project(id).root,file);const inventory=await workspace.inventory(store.project(id).root),original=architecture.inventory;architecture.inventory=()=>inventory;try{return await architecture.import(id,input.xml);}finally{architecture.inventory=original;}}
   }
   const ac=pathname.match(/^\/api\/projects\/([^/]+)\/acceptance(?:\/(evidence|export))?$/);if(ac){const [,id,op]=ac,key=url.searchParams.get('id');if(op==='evidence')return acceptance.evidence(id,key,url.searchParams.get('file'));if(op==='export')return evidenceArchive(store,acceptance,id,key,url.searchParams.get('run'));return key?acceptance.read(id,key):acceptance.list(id);}
   const proposal=pathname.match(/^\/api\/proposals\/([\w-]+)(?:\/(apply|reject|revise|rebase))?$/);if(proposal){const [,id,op]=proposal;if(!op)return store.diff(id);if(op==='apply')return store.apply(id,input);if(op==='reject')return store.reject(id,input.reason);if(op==='revise')return store.revise(id,input);if(op==='rebase')return store.rebase(id,input);}
   throw Error('文件看板尚未支持此操作：'+route);
  };
  if(method==='GET'||route.endsWith('/preview')||route.endsWith('/inspect')||route.endsWith('/compose'))return execute();
  await workspace.ensureData();await workspace.reload();store.load();
  const proposalId=route.match(/^\/api\/proposals\/([\w-]+)/)?.[1];
  const projectId=route==='/api/projects'?null:input.projectId||route.match(/^\/api\/projects\/([\w-]+)/)?.[1]||(proposalId?store.proposal(proposalId).projectId:workspace.lastProjectId);
  if(projectId&&projectId!=='inspect')await workspace.openProject(projectId);
  return workspace.transaction(execute);
 };
 const nativeFetch=window.fetch.bind(window);let queue=Promise.resolve();
 window.fetch=(resource,options={})=>{if(typeof resource!=='string'||!resource.startsWith('/api/'))return nativeFetch(resource,options);
  const run=async()=>{try{const result=await api(resource,options.body?JSON.parse(options.body):{},options.method??'GET');return result instanceof Response?result:new Response(JSON.stringify(result),{headers:{'Content-Type':'application/json'}});}catch(error){return new Response(JSON.stringify({error:error.message,cancelled:error.name==='AbortError'}),{status:error.status??400,headers:{'Content-Type':'application/json'}});}};
  const result=queue.then(run,run);queue=result.catch(()=>{});return result;};
 return {store,architecture,acceptance,api};
}
async function evidenceArchive(store,acceptance,id,key,runId){
 const detail=acceptance.read(id,key),run=detail.model.runs.run.find(r=>r.id===runId);if(!run?.bundle?.files?.asset)throw Error('此轮没有证据快照');
 const blocks=[];for(const asset of run.bundle.files.asset){const file=asset.file,data=bundleAsset(store,store.project(id),run,file).data;const header=new Uint8Array(512),view=new TextEncoder();const field=(start,length,value)=>header.set(view.encode(value).slice(0,length),start);if(view.encode(file).length>100)throw Error('证据路径过长');field(0,100,file);field(100,8,'0000644\0');field(108,8,'0000000\0');field(116,8,'0000000\0');field(124,12,data.length.toString(8).padStart(11,'0')+'\0');field(136,12,'00000000000\0');field(148,8,'        ');field(156,1,'0');field(257,6,'ustar\0');field(263,2,'00');field(148,8,header.reduce((sum,n)=>sum+n,0).toString(8).padStart(6,'0')+'\0 ');blocks.push(header,data,new Uint8Array((512-data.length%512)%512));}blocks.push(new Uint8Array(1024));const stream=new Blob(blocks).stream().pipeThrough(new CompressionStream('gzip'));return new Response(stream,{headers:{'Content-Type':'application/gzip'}});
}
