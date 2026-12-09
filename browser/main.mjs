import {Workspace} from './workspace.mjs';
import {createAPI} from './api.mjs';
import {resourceLinks} from './resources.mjs';
const workspace=new Workspace();
await workspace.restore();
const service=createAPI(workspace);
async function relativeData(file,key){
 return new Promise(resolve=>{delete globalThis[key];const script=document.createElement('script'),url=new URL('./.runtime/workbench/'+file,window.location.href);url.searchParams.set('v',Date.now());script.onload=()=>{const value=globalThis[key];delete globalThis[key];script.remove();resolve(value??null);};script.onerror=()=>{script.remove();resolve(null);};script.src=url.href;document.head.append(script);});
}
async function reloadConfig(){
 if(workspace.data)await workspace.reload();
 else{const value=await relativeData('projects.js','__AWB_PROJECT_CONFIG__');if(value!==null)await workspace.openFixedConfig(JSON.stringify(value));}
 const projects=[...new Map([...workspace.projects,...(workspace.config?.registry.lists??[]).flatMap(list=>list.projects)].map(project=>[project.id,project])).values()];
 for(const project of projects)if(!workspace.mounts.has(project.root)){const value=await relativeData('board-data/'+encodeURIComponent(project.id)+'.js','__AWB_PROJECT_DATA__');if(value)await workspace.acceptSnapshot(value);}
 return true;
}
try{await reloadConfig();}catch(error){workspace.warning='项目配置读取失败：'+error.message;}
window.AWB_FILES={workspace,...service,reloadConfig,resourceURL:resourceLinks(service.store,service.acceptance)};
await import('../web/app.js');


document.addEventListener('click',async event=>{
 const link=event.target.closest('a[href^="/api/"]');if(!link)return;
 event.preventDefault();try{const response=await fetch(link.getAttribute('href'));if(!response.ok)throw Error((await response.json()).error);const url=URL.createObjectURL(await response.blob()),download=document.createElement('a');download.href=url;download.download=link.download||'evidence.tar.gz';download.click();setTimeout(()=>URL.revokeObjectURL(url),60000);}catch(error){window.AWB_FILES.notify?.(error.message,true);}
},true);
