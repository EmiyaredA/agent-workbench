import fs from 'node:fs';
import path from 'node:path';
import {Workbench,atomic} from '../src/store.mjs';
import {relocateJournalRelations,historyHash} from '../src/history-migration.mjs';
const base='.runtime/workbench/history-migration-20261206',plan=JSON.parse(fs.readFileSync(base+'/plan.json')),moves=new Map(plan.moves.map(m=>[m.from,m.to])),store=new Workbench('.runtime/workbench'),changes=[];
for(const project of store.registry.projects){
 const directory=path.join(project.root,'.agent-workbench/maintenance');if(!fs.existsSync(directory))continue;
 for(const name of fs.readdirSync(directory).filter(name=>/^\d{4}-\d{2}\.md$/.test(name))){
  const file=path.join(directory,name),before=fs.readFileSync(file,'utf8'),after=relocateJournalRelations(before,project.root,moves);
  if(before===after)continue;
  // Separate receipt preserves the original migration backup and later factual appends.
  atomic(path.join(base,'relation-originals',historyHash(file)+'.md'),before);
  atomic(file,after);changes.push({file,beforeHash:historyHash(before),afterHash:historyHash(after)});
 }
}
if(changes.length)atomic(base+'/relation-repairs.json',JSON.stringify(changes,null,2));
console.log(JSON.stringify(changes,null,2));
