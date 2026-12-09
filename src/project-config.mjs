// A configuration imports directory mappings, never filesystem permission.
export function parseProjectConfig(content) {
  if(typeof content!=='string'||new TextEncoder().encode(content).length>1_000_000)throw Error('项目配置不能超过 1 MB');
  let value;try{value=JSON.parse(content.replace(/^\uFEFF/,''));}catch{throw Error('项目配置不是有效的 JSON');}
  return normalizeProjectConfig(value);
}
function projectsOf(value) {
  if(!Array.isArray(value))throw Error('项目列表需要包含 projects 数组');
  const ids=new Set(),roots=new Set();
  const projects=value.map((project,index)=>{
    if(!project||typeof project.id!=='string'||! /^[\w-]{1,80}$/.test(project.id)||ids.has(project.id))throw Error(`第 ${index+1} 个项目 ID 缺失、重复或格式不正确`);
    if(typeof project.name!=='string'||!project.name.trim()||project.name.length>80)throw Error(`第 ${index+1} 个项目名称不正确`);
    if(typeof project.root!=='string'||!project.root.startsWith('/')||project.root.includes('\\')||project.root.split('/').includes('..')||roots.has(project.root))throw Error(`第 ${index+1} 个项目目录必须是唯一的绝对路径`);
    const references=project.referenceFiles??[];
    if(!Array.isArray(references)||references.length>50||references.some(file=>typeof file!=='string'||file.startsWith('/')||file.includes('\\')||file.split('/').some(part=>!part||['..','.','.git','node_modules','.runtime'].includes(part))||! /\.mdx?$/i.test(file)))throw Error(`第 ${index+1} 个项目的参考文件格式不正确`);
    ids.add(project.id);roots.add(project.root);
    return {id:project.id,name:project.name.trim(),root:project.root,referenceFiles:[...new Set(references)],...(typeof project.createdAt==='string'?{createdAt:project.createdAt}:{}),...(project.demo===true?{demo:true}:{})};
  });
  return projects;
}
export function normalizeProjectConfig(value) {
 if(!value||typeof value!=='object')throw Error('请选择有效的项目配置');
 if(!value.lists)return {projects:projectsOf(value.projects),global:null,...(typeof value.name==='string'?{name:value.name}: {})};
 if(!Array.isArray(value.lists)||!value.lists.length)throw Error('lists 必须包含至少一个项目列表');
 const ids=new Set(),projectRoots=new Map();
 const lists=value.lists.map(list=>{
  if(!list||typeof list.id!=='string'||! /^[\w-]{1,80}$/.test(list.id)||ids.has(list.id)||typeof list.name!=='string'||!list.name.trim()||list.name.length>80)throw Error('项目列表的 ID 或名称不正确');
  ids.add(list.id);const projects=projectsOf(list.projects);
  for(const project of projects){if(projectRoots.has(project.id)&&projectRoots.get(project.id)!==project.root)throw Error('同一项目 ID 不能指向不同目录');projectRoots.set(project.id,project.root);}
  return {id:list.id,name:list.name.trim(),projects};
 });
 const activeListId=value.activeListId??lists[0].id;
 if(!ids.has(activeListId))throw Error('当前项目列表不存在');
 return {version:1,activeListId,lists,projects:lists.find(list=>list.id===activeListId).projects,global:null};
}
export function asProjectLists(value) {
 const registry=normalizeProjectConfig(value);
 return registry.lists?registry:{version:1,activeListId:'default',lists:[{id:'default',name:registry.name||'默认列表',projects:registry.projects}],projects:registry.projects,global:null};
}
const signature=projects=>JSON.stringify(projects.map(p=>[p.id,p.root]).sort((a,b)=>a[0].localeCompare(b[0])));
export function mergeProjectConfig(current,incoming,name='项目列表') {
 const existing=asProjectLists(current),source=asProjectLists(incoming),lists=existing.lists.map(list=>({...list,projects:[...list.projects]}));let activeListId=existing.activeListId;
 if(!current.lists&&!existing.projects.length)lists.length=0;
 for(const candidate of source.lists){
  const matched=(current.lists&&incoming.lists?lists.find(list=>list.id===candidate.id):null)??lists.find(list=>signature(list.projects)===signature(candidate.projects));
  const title=incoming.lists?candidate.name:(incoming.name||name.replace(/\.json$/i,'')||'项目列表');
  if(matched){matched.projects=candidate.projects;if(title!=='默认列表')matched.name=title;activeListId=matched.id;}
  else{const id=!incoming.lists||lists.some(list=>list.id===candidate.id)?crypto.randomUUID():candidate.id;lists.push({id,name:title,projects:candidate.projects});activeListId=id;}
  if(candidate.id===source.activeListId)source.selected=activeListId;
 }
 return normalizeProjectConfig({lists,activeListId:source.selected??activeListId});
}
export function selectProjectList(registry,id) {return normalizeProjectConfig({...asProjectLists(registry),activeListId:id});}
export function createProjectList(registry,name) {
 const current=asProjectLists(registry),id=crypto.randomUUID();return normalizeProjectConfig({lists:[...current.lists,{id,name,projects:[]}],activeListId:id});
}

export function serializeProjectConfig(value) {
 const normalized=normalizeProjectConfig(value),global=value.global??null;
 if(normalized.lists){const {projects,...config}=normalized;return JSON.stringify({...config,global},null,2);}
 return JSON.stringify({...normalized,global},null,2);
}

// Classic scripts can be loaded relative to file://; fetching local JSON cannot.
// Keep JSON as the source and generate this data-only browser projection.
export function browserProjectConfig(value) {
 const content=serializeProjectConfig({...value,global:null});
 return '// Generated from projects.json; do not edit.\n'+
  'globalThis.__AWB_PROJECT_CONFIG__ = JSON.parse('+JSON.stringify(content)+');\n';
}
