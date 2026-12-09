import fs from 'node:fs';import {Workbench} from '../src/store.mjs';
const plan=JSON.parse(fs.readFileSync('.runtime/workbench/history-migration-20261206/plan.json')),store=new Workbench('.runtime/workbench'),records=[];
for(const item of plan.projects.filter(p=>p.moved||p.decisions||p.catalogFeatures)){
 const project=store.registry.projects.find(p=>p.name===item.name);
 records.push({project:item.name,...store.record(project.id,{title:'归整历史演进与验收资料',background:'用户要求查找 docs 和其他目录中的既有演进，迁入工作台标准目录并清理旧位置。',result:`迁移 ${item.moved} 份范围、架构或验收文档，合并 ${item.decisions} 条原历史决定，索引 ${item.catalogFeatures} 组既有标准与 ${item.reports} 份报告。旧来源已清理，相对引用同步修复；约束要求未改，仅更新链接。`,verification:'先隔离预演，再核对迁移计划与实际内容，未发现指向已删除文档的 Markdown 链接；原始 TestWithProof 报告、截图、trace 和人工审核状态保留。这是资料迁移校验，没有重跑历史业务测试。',next:'后续正式需求与新实测按 Skill 留档；历史未记录的完成和审核状态保持未记录。',category:'process',relatedFiles:['.agent-workbench/structure.md'],operationId:'history-migration-20261206'})});
}
fs.writeFileSync('.runtime/workbench/history-migration-20261206/records.json',JSON.stringify(records,null,2));console.log(JSON.stringify(records.map(r=>({project:r.project,file:r.file,replayed:r.replayed})),null,2));
