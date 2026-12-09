import test from 'node:test';
import assert from 'node:assert/strict';
import {relocateMarkdown,relocateJournalRelations,legacyDecisionEntries} from '../src/history-migration.mjs';
import {journalBlocks} from '../src/maintenance.mjs';
test('document relocation repairs relative links, images and definitions while preserving examples and spacing',()=>{
 const moves=new Map([['/project/docs/design.md','/project/.agent-workbench/system/design.md']]);
 const input='# 计划\n\n[架构](design.md#界限)\n\n![图](image.png)\n\n`[示例](design.md)`\n\n```md\n[示例](design.md)\n```\n\n[索引][ref]\n\n[ref]: design.md "原文"\n';
 const result=relocateMarkdown(input,'/project/docs/plan.md','/project/.agent-workbench/requirements/进行中/plan.md',moves);
 assert.ok(result.includes('[架构](../../system/design.md#界限)'));assert.ok(result.includes('![图](../../../docs/image.png)'));assert.ok(result.includes('`[示例](design.md)`'));assert.ok(result.includes('```md\n[示例](design.md)\n```'));assert.ok(result.includes('[ref]: ../../system/design.md "原文"'));assert.equal(result.split('\n\n').length,input.split('\n\n').length);
});
test('journal relations follow migrated paths while original source and operation digest remain unchanged',()=>{
 const metadata={version:1,relatedFiles:['docs/decisions.md','docs/missing-before-migration.md'],decisionFiles:[],legacySource:'docs/decisions.md',digest:'original',operationId:'original-operation'};
 const input='原记载 docs/decisions.md\n<!-- awb-record:'+JSON.stringify(metadata)+' -->';
 const moves=new Map([['/project/docs/decisions.md','/project/.agent-workbench/verification/legacy-decisions.md']]);
 const after=relocateJournalRelations(input,'/project',moves);
 assert.equal(after,'原记载 docs/decisions.md\n<!-- awb-record:'+JSON.stringify({...metadata,relatedFiles:['.agent-workbench/verification/legacy-decisions.md','docs/missing-before-migration.md']})+' -->');
 assert.equal(relocateJournalRelations(after,'/project',moves),after);
});
test('legacy decision sections keep original dates and bodies without inventing a lifecycle',()=>{
 const content='# 历史\n\n## 2026-11-23：采用文件\n\n### Verification\n\n正在迁移。\n\n```md\n## 假标题\n```\n\n## 未标日期\n\n原文内容。\n';
 const entries=legacyDecisionEntries(content,'docs/decisions.md');assert.equal(entries.length,2);assert.equal(entries[0].month,'2026-11');assert.ok(entries[0].raw.includes('正在迁移。'));assert.ok(entries[0].raw.includes('## 假标题'));assert.equal(journalBlocks({file:'2026-11.md'},entries[1].raw)[0].date,'');assert.deepEqual(legacyDecisionEntries(content,'docs/decisions.md').map(e=>e.key),entries.map(e=>e.key));
});
