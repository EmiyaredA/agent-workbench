import fs from 'node:fs';
import { systemFiles, projectLayout } from './layout.mjs';
import {spawnSync} from 'node:child_process';
export function systemState(store,id,acceptance){
 const project=store.project(id),files=new Set([...systemFiles,...(project.referenceFiles??[])]);
 for(const d of store.catalog(id).docs)if(d.file.startsWith(projectLayout.systemDir+'/'))files.add(d.file);
 const docs=[];for(const file of files)try{const target=store.safe(project,file,false);if(fs.statSync(target).isFile())docs.push({file,content:store.text(target)});}catch{}
 const git=spawnSync('git',['rev-parse','--short','HEAD'],{cwd:project.root,encoding:'utf8'});
 const top=spawnSync('git',['rev-parse','--show-toplevel'],{cwd:project.root,encoding:'utf8'});
 const own=top.status===0&&fs.realpathSync(top.stdout.trim())===fs.realpathSync(project.root);
 const dirty=spawnSync('git',['status','--porcelain'],{cwd:project.root,encoding:'utf8'});
 return {docs,notes:store.maintenance(id).notes.map(n=>({file:n.file,title:n.title,status:n.status})),revision:own&&git.status===0?git.stdout.trim():project.demo?'演示目录 · 无独立 Git 仓库':'无独立 Git 版本',dirty:own&&dirty.status===0&&!!dirty.stdout,requirements:acceptance.list(id).items.map(i=>({id:i.model.id,title:i.model.title,closure:i.model.closure??{},file:i.file}))};
}
