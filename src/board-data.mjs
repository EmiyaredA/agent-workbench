import fs from 'node:fs';
import path from 'node:path';
import {Workbench} from './store.mjs';
import {atomic} from './io.mjs';

export function projectSeed(store,project){
 const local=store,state={};
 state['projects.json']=JSON.stringify({projects:[project],global:null});
 for(const p of local.proposals().filter(p=>p.projectId===project.id)){
  state['proposals/'+p.id+'.json']=JSON.stringify(p);
  const receipt=path.join(local.dataDir,'receipts',p.id+'.json');if(fs.existsSync(receipt))state['receipts/'+p.id+'.json']=fs.readFileSync(receipt,'utf8');
 }
 for(const folder of ['templates','note-archives','requirement-archives','browser-transactions']){const dir=path.join(local.dataDir,folder);if(fs.existsSync(dir))for(const file of fs.readdirSync(dir).filter(file=>file.endsWith('.json'))){const text=fs.readFileSync(path.join(dir,file),'utf8'),value=JSON.parse(text);if(folder==='templates'||value.projectId===project.id)state[folder+'/'+file]=text;}}
 return state;
}
export function syncBoardData(dataDir){
 const store=new Workbench(dataDir),projects=[...new Map([...store.registry.projects,...(store.registry.lists??[]).flatMap(list=>list.projects)].map(project=>[project.id,project])).values()],result=[];
 for(const project of projects){
  const files={},warnings=[];let size=0;
  const add=relative=>{const file=path.join(project.root,relative);if(!fs.existsSync(file))return;const stat=fs.lstatSync(file);if(!stat.isFile()||stat.isSymbolicLink())return;if(!fs.realpathSync(file).startsWith(fs.realpathSync(project.root)+path.sep))throw Error('阅读文件超出项目边界');if(Object.keys(files).length>=15000)throw Error('阅读文件数量超过上限');if(stat.size>16_000_000||size+stat.size>100_000_000)throw Error('阅读数据超过大小上限：'+file);size+=stat.size;files[relative]=fs.readFileSync(file).toString('base64');};
  const walk=(relative,depth=0)=>{const file=path.join(project.root,relative);if(!fs.existsSync(file))return;const stat=fs.lstatSync(file);if(stat.isSymbolicLink())return;if(!stat.isDirectory()){add(relative);return;}if(depth>12)throw Error('阅读数据超过目录深度上限');for(const name of fs.readdirSync(file)){if(name.startsWith('.')||name==='skills')continue;walk(relative+'/'+name,depth+1);}};
  try{
   for(const file of ['AGENTS.md','README.md','package.json','go.mod','pyproject.toml','web/package.json','frontend/package.json',...(project.referenceFiles??[])])add(file);
   for(const folder of ['.agent-workbench','docs/maintenance','docs/需求','.agents/notes'])walk(folder);
   const state=projectSeed(store,project),at=new Date().toISOString();
   const payload={version:1,id:project.id,root:project.root,at,files,state,warnings};
   atomic(path.join(dataDir,'board-data',project.id+'.js'),'// Generated local reading data.\nglobalThis.__AWB_PROJECT_DATA__ = '+JSON.stringify(payload)+';\n');result.push({id:project.id,name:project.name,files:Object.keys(files).length,bytes:size,at});
  }catch(error){result.push({id:project.id,name:project.name,error:error.message});}
 }
 return result;
}
