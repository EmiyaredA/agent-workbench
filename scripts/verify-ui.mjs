import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { chromium } from 'playwright';
import { createApp } from '../src/server.mjs';
import { atomic } from '../src/store.mjs';

const output = path.resolve(process.env.AWB_QA_DIR ?? '.local/ui-acceptance');
fs.mkdirSync(output,{recursive:true});
const temporary = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(),'awb-ui-')));
const projectRoot = path.join(temporary,'project'); fs.mkdirSync(projectRoot);
const original = '# 项目约束\n\n本文件保存项目的长期偏好与工作边界。\n\n## 工作方式\n\n- 修改前确认目标文件。\n- 规则变更需先审核。\n- 按需读取模块文档。\n\n## 按任务读取\n\n- [前端约束](.agent-workbench/rules/frontend.md)\n- [公开契约参考](docs/api.md)\n';
atomic(path.join(projectRoot,'AGENTS.md'),original);
atomic(path.join(projectRoot,'docs/api.md'),'# 公开契约参考\n\n既有契约只读打开，保持文档职责。\n');
atomic(path.join(projectRoot,'.agent-workbench/rules/frontend.md'),'# 前端约束\n\n- 页面以文档内容为主。\n- 使用系统字体，支持离线阅读。\n');
atomic(path.join(projectRoot,'.agent-workbench/notes/implemented/architecture/2026-11-24-file-first.md'),'# Agent Note: 文件作为正式来源\n\nStatus: implemented\n\n## Problem\n\n更换 Agent 后仍需理解过去的决定。\n\n## Decision\n\n正式约束保存在项目 Markdown 中。\n\n## Alternatives considered\n\n独立数据库方便检索，但增加迁移成本。\n\n## Consequences\n\n文件便于交接；首版不提供语义知识图谱。\n\n## 关联文档\n\n[项目 AGENTS.md](../../../../AGENTS.md)\n');
atomic(path.join(projectRoot,'.agent-workbench/notes/rejected/architecture/2026-11-23-observer.md'),'# Agent Note: 常驻观察服务\n\nStatus: rejected — 首版无需额外推理\n\n## Problem\n\n需要提出新约束。\n\n## Proposal\n\n常驻观察工具事件。\n\n## Alternatives considered\n\n当前 Agent 按需提出候选。\n\n## Risks\n\n增加运行负担。\n');
const globalFile = path.join(temporary,'global.md'); atomic(globalFile,'# 全局偏好\n\n- 使用中文简洁沟通。\n');
const {server,store} = createApp({dataDir:path.join(temporary,'state')});
server.listen(0,'127.0.0.1'); await once(server,'listening');
const base = `http://127.0.0.1:${server.address().port}`;
const executablePath = process.env.AWB_CHROME ?? (!process.env.CI ? ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome','/usr/bin/google-chrome'].find(file => fs.existsSync(file)) : undefined);
let browser; let page;
const checks = []; const errors = []; const external = []; const screenshots = [];
const capture = async name => {
  await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(180);
  const file = name+'.png'; await page.screenshot({path:path.join(output,file),fullPage:false,animations:'disabled'}); screenshots.push(file);
};
const visible = async locator => locator.waitFor({state:'visible',timeout:15000});
const check = name => { checks.push(name); console.log('PASS',name); };
const dialog = () => page.locator('#dialog');
const fill = (name,value) => dialog().locator(`[name="${name}"]`).fill(value);
const submit = () => dialog().locator('button[type=submit]').click();
const close = async () => { await dialog().locator('[data-action=close]').first().click(); await dialog().waitFor({state:'hidden'}); };
const closeChange = async () => { if (await page.locator('.change-detail').count()) { await page.locator('.change-detail [data-action=change-close]').click(); await page.locator('.change-detail').waitFor({state:'hidden'}); } };
const openTab = async view => {
  await closeChange();
  if(await page.locator('.skill-page').count()){
    const source=new URLSearchParams(new URL(page.url()).hash.slice(1)).get('project');
    if(source==='global') await page.goto(base+'/#project=global&view=rules&proposalFilter=all&changeQuery=&proposal=&file=');
    else await page.locator(`.projects [data-id="${source}"]`).click();
  }
  if(view==='journal'){await page.locator('.tabs [data-view=acceptance]').click();await page.locator('.evolution-nav [data-view=journal]').first().click();}
  else await page.locator(`.tabs [data-view=${view}]`).click();
  await page.waitForTimeout(150);
};
const waitFormClosed = async () => dialog().waitFor({state:'hidden',timeout:15000});
const noAuthoring = async () => assert.equal(await page.locator('[data-action=new-change],[data-action=new-proposal],[data-action=edit-proposal],[data-action=add-journal]').count(),0);


try {
  browser = await chromium.launch({headless:true,...(executablePath ? {executablePath}:{})});
  const context = await browser.newContext({viewport:{width:1440,height:1024},deviceScaleFactor:1});
  await context.grantPermissions(['clipboard-read','clipboard-write']);
  page = await context.newPage();
  page.on('pageerror',error => errors.push(error.message));
  page.on('console',message => { if (message.type() === 'error' && !/server responded with a status of (400|409)/.test(message.text())) errors.push(message.text()); });
  page.on('request',request => { if (!request.url().startsWith(base) && !request.url().startsWith('data:')) external.push(request.url()); });
  await page.goto(base); await visible(page.getByRole('heading',{name:'从一个项目开始'}));
  await capture('00-empty-workspace'); check('normal startup is a real empty workspace');

  await page.locator('[data-action=register]').first().click(); await fill('name','agent-workbench'); await fill('root',path.join(temporary,'absent'));
  await submit(); await visible(dialog().locator('.form-error'));
  assert.equal(await dialog().locator('[name=name]').inputValue(),'agent-workbench');
  await capture('17-directory-error'); check('registration errors preserve entered values');
  await fill('root',projectRoot); await dialog().locator('[data-action=inspect-project]').click();
  await page.waitForFunction(() => document.querySelector('#inspect-message')?.textContent.includes('可读取'));
  await capture('01-register-project'); await submit(); await waitFormClosed();
  await visible(page.locator('.workspace'));
  await visible(page.locator('.reader h1')); check('register existing project without changing its files');
  assert.equal(fs.readFileSync(path.join(projectRoot,'AGENTS.md'),'utf8'),original);
  const projectId = store.registry.projects[0].id;
  assert.equal(await page.locator('.tabs [data-view=overview]').count(),0);
  await page.evaluate(id => { location.hash = new URLSearchParams({project:id,view:'overview'}).toString(); },projectId);
  await visible(page.locator('.tabs [data-view=rules].active'));
  await visible(page.locator('.reader h1').getByText('项目约束',{exact:true}));
  assert.equal(await page.getByRole('heading',{name:'项目总览',exact:true}).count(),0);


  assert.equal(await page.locator('[data-action=global]').count(),0);store.setGlobal(globalFile);
  await page.locator('.header [data-action=settings]').click(); await capture('02-configure-sources');
  assert.equal(await dialog().locator('[name=ruleFiles],[name=ruleRoots],[name=journalDir]').count(),0); await fill('referenceFiles','docs/api.md'); await submit(); await waitFormClosed();
  assert.equal(store.project(projectId).journalDir,'.agent-workbench/maintenance'); check('global entry is absent; configure references with fixed project directories');

  assert.deepEqual(store.project(projectId).referenceFiles,['docs/api.md']);
  assert.equal(await page.locator('.file-button[data-file="docs/api.md"]').count(),0);
  await page.locator('.reader a[href="docs/api.md"]').click();
  await visible(dialog().getByRole('heading',{name:'公开契约参考',exact:true}));
  assert.equal(await dialog().locator('[data-action=new-change]').count(),0);
  await capture('reference-document'); await close();
  check('explicit reference mapping opens linked documents without adding rule targets');


  assert.equal(await page.locator('[data-action=scope][data-scope=global]').count(),0);
  await page.goto(base+'/#project=global&view=rules&proposalFilter=all&changeQuery=&proposal=&file='); await visible(page.locator('.reader').getByText('使用中文简洁沟通。'));
  assert.equal(await page.locator('.header h1').textContent(),'全局偏好');
  assert.equal(await page.locator('.projects .project-button.active').count(),0);
  assert.equal(await page.locator('[data-action=scope]').count(),0);
  assert.deepEqual(await page.locator('.tabs [data-action=tab]').allTextContents(),['全局约束','变更记录']);
  assert.equal(await page.locator('[data-action=tab][data-view=journal]').count(),0);
  assert.equal(await page.locator('.inspector').getByText('相关维护',{exact:true}).count(),0);
  await page.locator('[data-action=search]').click();await visible(dialog().getByRole('heading',{name:'搜索全局偏好',exact:true}));
  assert.equal(await page.locator('[data-action=search-kind][data-kind=journal]').count(),0);await close();
  await capture('global-preferences');
  await page.locator(`.projects [data-id="${projectId}"]`).click(); await visible(page.locator('.file-button[data-file="AGENTS.md"]'));
  assert.equal(await page.locator('[data-action=scope]').count(),0);
  assert.equal(await page.locator('.inspector .meta .pill').textContent(),'项目');
  await visible(page.locator('.file-button[data-file=".agent-workbench/rules/frontend.md"]'));
  const directory = page.locator('details[data-directory=".agent-workbench"]');
  await directory.locator(':scope > summary').click();
  await page.locator('.file-button[data-file=".agent-workbench/rules/frontend.md"]').waitFor({state:'hidden'});
  assert.deepEqual(await page.locator('.doc-toolbar [role=group][aria-label="文档显示方式"] button').allTextContents(),['预览','Markdown']);
  assert.equal(await page.locator('.display-mode [data-mode=read]').getAttribute('aria-pressed'),'true');
  await page.locator('.doc-toolbar [data-action=read-mode][data-mode=raw]').click(); await visible(page.locator('.reader > pre'));
  assert.equal(await page.locator('.display-mode [data-mode=raw]').getAttribute('aria-pressed'),'true');
  assert.equal(await page.locator('.display-mode [data-mode=read]').getAttribute('aria-pressed'),'false');
  assert.equal(await directory.evaluate(node => node.open),false);
  await page.locator('.doc-toolbar [data-action=read-mode][data-mode=read]').click(); await visible(page.locator('.reader h1'));
  await directory.locator(':scope > summary').focus(); await page.keyboard.press('Enter');
  await visible(page.locator('.file-button[data-file=".agent-workbench/rules/frontend.md"]'));
  await page.locator('.file-button[data-file=".agent-workbench/rules/frontend.md"]').click(); await visible(page.locator('.reader h1').getByText('前端约束'));
  await capture('03-read-module-rules'); await page.locator('[data-action=read-mode][data-mode=raw]').click();
  await visible(page.locator('.reader pre')); assert.ok((await page.locator('.reader pre').textContent()).includes('# 前端约束'));
  await page.locator('[data-action=read-mode][data-mode=read]').click(); await visible(page.locator('.reader h1'));
  check('directory tree folding, persistence, keyboard, legacy global route and raw/read modes');
  await page.locator('.file-button[data-file="AGENTS.md"]').click(); await visible(page.locator('.reader h1'));
  await page.evaluate(id => { location.hash = new URLSearchParams({project:id,view:'rules',scope:'global'}).toString(); },projectId);
  await visible(page.locator('.reader h1').getByText('项目约束',{exact:true})); assert.equal(await page.locator('[data-action=scope]').count(),0); await visible(page.locator('.file-button[data-file=".agent-workbench/rules/frontend.md"]'));

  await noAuthoring();
  assert.deepEqual(await page.locator('.doc-toolbar button').allTextContents(),['预览','Markdown','整体编辑']);
  const p = store.propose({projectId,file:'AGENTS.md',title:'保留用户已有修改',reason:'避免覆盖尚未提交的工作。',source:'Agent fixture',category:'process',content:original.replace('- 修改前确认目标文件。','- 保留用户已有修改。\n- 遇到冲突先展示差异。')});
  await openTab('proposals'); await page.locator(`.proposal-card[data-id="${p.id}"]`).click();
  await visible(page.getByRole('heading',{name:'保留用户已有修改',exact:true}));
  await noAuthoring(); assert.equal(fs.readFileSync(path.join(projectRoot,'AGENTS.md'),'utf8'),original);
  check('board reads Agent proposals without document authoring controls');
  store.revise(p.id,{contentHash:p.contentHash,content:p.content+'\n- 仅修改本次任务涉及的文件。\n',reason:p.reason});
  await page.reload(); await visible(page.getByRole('heading',{name:'保留用户已有修改',exact:true}));
  assert.equal(store.proposal(p.id).revision,2); await capture('07-review-diff'); check('Agent-revised proposal exposes current diff without an editor');

  await openTab('rules'); await visible(page.locator('.reader h1')); await page.waitForFunction(() => !document.querySelector('#toast')?.classList.contains('show')); await capture('main');
  assert.equal(await page.locator('.reader .related-log').count(),0); assert.equal(await page.locator('.inspector .related-log').count(),2); await capture('document-sidebar');
  await page.keyboard.press('/'); await page.locator('#search-query').fill('保留'); await visible(page.locator('#search-results button').first()); await capture('04-search');
  await page.locator('[data-action=search-kind][data-kind=proposal]').click(); await visible(page.locator('#search-results button').first());
  await page.locator('#search-results button').first().click(); await waitFormClosed(); await visible(page.getByRole('heading',{name:'保留用户已有修改',exact:true})); check('search documents and candidates with source navigation');

  const rejected = store.propose({projectId,file:'.agent-workbench/rules/frontend.md',title:'待拒绝的示例',reason:'Only a demo',source:'Fixture',category:'process',content:'# 不需要的新规则'});
  await page.reload(); await visible(page.locator(`.proposal-card[data-id="${rejected.id}"]`)); await closeChange(); await page.locator(`.proposal-card[data-id="${rejected.id}"]`).click();
  await visible(page.getByRole('heading',{name:'待拒绝的示例',exact:true})); await page.locator('[data-action=reject-proposal]').click(); await fill('reason','仅适用于本次任务，不形成长期约束。');
  await capture('10-reject'); await submit(); await waitFormClosed(); await visible(page.getByRole('heading',{name:'待拒绝的示例',exact:true}));
  assert.equal(store.proposal(rejected.id).status,'rejected'); assert.ok(fs.readFileSync(path.join(projectRoot,'.agent-workbench/rules/frontend.md'),'utf8').includes('前端约束')); check('reject candidate and retain reason without file changes');
  await closeChange(); await page.locator('[data-action=proposal-filter][data-filter=pending]').click(); await page.locator(`.proposal-card[data-id="${p.id}"]`).click(); await visible(page.getByRole('heading',{name:'保留用户已有修改',exact:true}));
  await page.locator('[data-action=approve-proposal]').click(); await capture('08-approve'); await submit(); await waitFormClosed(); await visible(page.locator('.notice.success')); await visible(page.locator('.reader h1'));
  assert.equal(store.proposal(p.id).status,'applied'); assert.equal(store.journal(projectId).length,1); await capture('09-applied'); check('approve exact diff and persist updated file plus one maintenance entry');

  const conflict = store.propose({projectId,file:'AGENTS.md',title:'冲突验收提案',reason:'Example',source:'Fixture',category:'process',content:store.document(projectId,'AGENTS.md').content+'\n- 候选补充。\n'});
  fs.appendFileSync(path.join(projectRoot,'AGENTS.md'),'\n- 用户后续编辑。\n');
  await openTab('proposals'); await visible(page.locator(`.proposal-card[data-id="${conflict.id}"]`)); await page.locator(`.proposal-card[data-id="${conflict.id}"]`).click();
  await visible(page.locator('.notice.warning')); await capture('11-conflict'); assert.equal(await page.locator('[data-action=approve-proposal]').count(),0);
  await page.locator('[data-action=rebase-proposal]').click(); await submit(); await waitFormClosed(); await visible(page.getByRole('heading',{name:'冲突验收提案',exact:true}));
  const rebased = store.proposals().find(item => item.id !== conflict.id && item.title === conflict.title); assert.equal(rebased.status,'pending'); assert.equal(store.proposal(conflict.id).status,'superseded');
  assert.ok(fs.readFileSync(path.join(projectRoot,'AGENTS.md'),'utf8').includes('用户后续编辑')); check('conflict blocks write; rebase remains pending and preserves external edits');
  await page.locator('[data-action=reject-proposal]').click(); await fill('reason','冲突验收完成，不应用候选。'); await submit(); await waitFormClosed();

  const journalRecord=store.record(projectId,{title:'浏览器验收记录',category:'testing',background:'验证看板阅读',result:'记录保存在标准维护目录',verification:'隔离浏览器检查',next:'后续按真实项目维护',topic:'AGENTS.md',operationId:'board-journal-fixture'});
  await openTab('journal'); await visible(page.getByRole('heading',{name:'维护路径',exact:true})); await noAuthoring();
  assert.equal(await page.locator('[data-action=maintenance-open][data-kind=history]').count(),0);
  await page.goto(base+`/#project=${projectId}&view=journal&maintenanceSelection=${encodeURIComponent('entry:'+journalRecord.key)}`);
  await visible(page.locator('.maintenance-detail h1').getByText('浏览器验收记录',{exact:true}));
  await noAuthoring(); await capture('13-read-journal-entry');
  await page.locator('[data-action=maintenance-close]').click(); await page.locator('.maintenance-detail').waitFor({state:'hidden'});
  assert.equal(store.journal(projectId).length,2); await page.locator('#month-filter .dropdown-trigger').click(); await visible(page.locator('#month-filter [role=listbox]'));
  assert.equal(await page.locator('select').count(),0); await capture('custom-month-dropdown');
  await page.keyboard.press('Escape'); assert.equal(await page.locator('#month-filter .dropdown-trigger').getAttribute('aria-expanded'),'false');
  await page.locator('#month-filter .dropdown-trigger').click(); await page.locator('.header h1').click(); assert.equal(await page.locator('#month-filter .dropdown-trigger').getAttribute('aria-expanded'),'false');
  await page.locator('#month-filter .dropdown-trigger').press('ArrowDown'); await page.keyboard.press('End'); await page.keyboard.press('Enter'); await page.locator('[data-action=maintenance-reset]').click(); check('read Agent maintenance entries and journal history without a record form');
  await page.locator('[data-action=maintenance-view][data-view=list]').click();
  await page.locator('#maintenance-status .dropdown-trigger').click(); await page.locator('#maintenance-status [data-value=rejected]').click();
  await visible(page.getByRole('button',{name:'常驻观察服务',exact:true}));
  await page.locator('#maintenance-status .dropdown-trigger').click(); await page.locator('#maintenance-status [data-value=implemented]').click();
  await visible(page.getByRole('button',{name:'文件作为正式来源',exact:true})); await page.getByRole('button',{name:'文件作为正式来源',exact:true}).click();
  await visible(page.locator('.maintenance-detail h1').getByText('文件作为正式来源',{exact:true})); await capture('14-decision-detail');
  await page.locator('.maintenance-detail [data-action=document][data-file="AGENTS.md"]').click(); await visible(page.locator('.maintenance-detail').getByRole('heading',{name:'项目约束',exact:true})); assert.equal(await page.locator('#dialog[open]').count(),0); await page.locator('[data-action=maintenance-close]').click(); check('decision filters, in-page drawer and relative Markdown links');

  await page.locator('[data-action=connect]').click(); await visible(page.locator('.skill-content h1').getByText('Agent Workbench',{exact:true})); await capture('15-skill-connection');
  await page.getByRole('button',{name:'复制原文',exact:true}).click(); assert.equal(await page.evaluate(() => navigator.clipboard.readText()),fs.readFileSync('skills/agent-workbench/SKILL.md','utf8'));
  await page.locator('[data-action=skill-mode][data-mode=raw]').click(); await visible(page.locator('.skill-content > pre')); assert.equal(await page.locator('.skill-content > pre').textContent(),fs.readFileSync('skills/agent-workbench/SKILL.md','utf8'));
  await page.locator('[data-action=skill-mode][data-mode=read]').click(); await visible(page.locator('.skill-content h1')); check('Skill Markdown reading, exact raw view and copy');
  await page.locator('.skill-content').getByRole('link',{name:'决策写作与流转',exact:true}).click();
  await visible(page.locator('#dialog h1').getByText('决策写作与状态流转',{exact:true}));
  await page.locator('#dialog').getByRole('link',{name:'已落地',exact:true}).click();
  await visible(page.locator('#dialog h2').getByText('Consequences',{exact:true}));
  await capture('skill-decision-template');
  await close();
  check('Skill decision reference and nested template open without project document access');
  await page.locator('.skill-content').getByRole('link',{name:'维护记录写作与更新',exact:true}).click();
  await visible(page.locator('#dialog h1').getByText('维护记录写作与更新',{exact:true}));await capture('skill-maintenance-guide');
  await page.locator('#dialog').getByRole('link',{name:'维护记录输入模板',exact:true}).click();
  await visible(page.locator('#dialog .skill-source'));const maintenanceTemplate=fs.readFileSync('skills/agent-workbench/assets/maintenance/record.xml','utf8');
  assert.equal(await page.locator('#dialog .skill-source').textContent(),maintenanceTemplate);
  await page.locator('#dialog').getByRole('button',{name:'复制原文',exact:true}).click();assert.equal(await page.evaluate(()=>navigator.clipboard.readText()),maintenanceTemplate);
  await capture('skill-maintenance-template');await close();
  check('Skill maintenance guide opens its XML template and copies exact input without writing project files');

  await openTab('proposals'); await page.locator('[data-action=proposal-filter][data-filter=pending]').click(); await visible(page.getByRole('heading',{name:'暂无待审提案',exact:true})); await noAuthoring(); await capture('16-empty-proposals'); check('empty queue has no authoring shortcuts');
  await page.goto(base+'/#project=global&view=rules&proposalFilter=all&changeQuery=&proposal=&file='); await visible(page.locator('.reader h1'));
  const beforeGlobal=fs.readFileSync(globalFile,'utf8');
  await noAuthoring();
  const globalChange=store.writeChange({projectId:'global',file:path.basename(globalFile),title:'补充全局迭代留档习惯',reason:'每次修改保留来由，后续可追溯',source:'Agent fixture',category:'process',content:beforeGlobal+'\n- 重要修改记录实际结果。\n',baseHash:store.document('global',path.basename(globalFile)).hash,operationId:'board-global-fixture'});
  await openTab('proposals'); await noAuthoring();
  await page.locator(`.change-card[data-id="${globalChange.id}"]`).click();
  await visible(page.locator('.change-detail').getByRole('heading',{name:'补充全局迭代留档习惯',exact:true}));
  assert.equal(globalChange.status,'recorded'); assert.equal(globalChange.baseContent,beforeGlobal); assert.equal(store.journal('global').length,1);
  assert.equal(globalChange.category,'process'); assert.throws(()=>store.maintenance('global'),/维护记录仅用于项目/);
  await visible(page.locator('.change-detail .proposal-meta').getByText('流程',{exact:true}));
  assert.equal(await page.locator('.change-detail [data-action=approve-proposal]').count(),0);
  const verifyChangeBadges=async()=>{
    const boxes=await page.locator(`.change-card[data-id="${globalChange.id}"] .change-card-badges .pill`).evaluateAll(nodes=>nodes.map(node=>{const r=node.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top};}));
    assert.equal(boxes.length,2); assert.ok(Math.abs(boxes[0].top-boxes[1].top)<1,'change badges are not aligned');
    assert.ok(boxes[1].left-boxes[0].right>=4 && boxes[1].left-boxes[0].right<=8,'change badges are spread apart');
  };
  await capture('global-iteration-detail'); await closeChange(); await verifyChangeBadges();
  await visible(page.locator('.change-stream.list'));
  await visible(page.locator('[data-action=change-view][data-view=list].active'));
  const viewGroup=page.getByRole('group',{name:'变更记录视图',exact:true});
  assert.equal(await viewGroup.locator('[aria-pressed=true]').count(),1);
  assert.equal(await viewGroup.locator('button .ph').count(),2);
  const viewColors=await viewGroup.locator('button').evaluateAll(nodes=>nodes.map(node=>getComputedStyle(node).backgroundColor));
  assert.notEqual(viewColors[0],viewColors[1],'selected view must be visually distinct');
  await capture('global-iteration-default-list');
  await page.locator('[data-action=change-view][data-view=timeline]').focus();
  await page.keyboard.press('Enter');
  await visible(page.locator('.change-stream.timeline .month-heading'));
  assert.equal(await page.locator('[data-action=change-view][data-view=timeline]').getAttribute('aria-pressed'),'true');
  assert.equal(await page.evaluate(()=>document.activeElement?.dataset.view),'timeline');
  await capture('global-iteration-timeline');
  await visible(page.locator('.change-timeline-entry .change-timeline-date'));
  assert.equal(await page.locator('.change-timeline-node').count(),await page.locator('.change-card').count());
  const rail=await page.locator('.change-stream.timeline').evaluate(node=>getComputedStyle(node,'::before').backgroundColor);
  assert.notEqual(rail,'rgba(0, 0, 0, 0)','timeline axis must be visible');
  for (const width of [390,320]) {
    await page.setViewportSize({width,height:844});
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,`timeline overflows at ${width}`);
    const date=await page.locator('.change-timeline-date').boundingBox();
    const card=await page.locator('.change-card').first().boundingBox();
    assert.ok(date.y<card.y,'mobile timeline date must precede its card');
    await capture(`change-timeline-${width}`);
  }
  await page.setViewportSize({width:1440,height:1024});
  await page.locator('[data-action=proposal-filter][data-filter=all]').click();
  await page.locator('#change-query').fill('补充全局'); await page.locator('#change-query').press('Enter');
  await visible(page.locator(`.change-card[data-id="${globalChange.id}"]`)); await page.locator('[data-action=change-view][data-view=list]').click();
  assert.equal(await page.locator(`.change-card[data-id="${globalChange.id}"] time`).textContent(),new Date(globalChange.createdAt).toLocaleDateString('en-CA',{timeZone:'Asia/Shanghai'}));
  assert.equal(await page.locator('#change-query').inputValue(),'补充全局');
  await page.locator(`.change-card[data-id="${globalChange.id}"]`).click(); await visible(page.locator('.change-detail'));
  await page.keyboard.press('Escape'); await page.locator('.change-detail').waitFor({state:'hidden'});
  await page.goBack(); await visible(page.locator('.change-detail')); await closeChange();
  await page.setViewportSize({width:390,height:844}); await verifyChangeBadges(); await capture('change-badges-mobile'); await page.locator(`.change-card[data-id="${globalChange.id}"]`).click(); await visible(page.locator('.change-detail'));
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false); await capture('global-iteration-mobile'); await closeChange();
  await page.setViewportSize({width:1440,height:1024});
  await page.locator(`.projects [data-id="${projectId}"]`).click(); await visible(page.locator('.reader h1'));
  await openTab('proposals'); await visible(page.locator('.change-stream.list'));
  await openTab('rules'); await visible(page.locator('.reader h1'));
  check('direct global iterations retain before/after history, searchable views, drawer navigation and mobile layout');

  atomic(path.join(projectRoot,'.agent-workbench/rules/untrusted.md'),'# Untrusted\n\n<img src="https://example.invalid/x" onerror="window.__injected=true"><a href="javascript:window.__injected=true">Bad</a><div id="app" data-action="approve-proposal">fake</div>');
  await openTab('rules'); await visible(page.locator('.file-button[data-file=".agent-workbench/rules/untrusted.md"]')); await page.locator('.file-button[data-file=".agent-workbench/rules/untrusted.md"]').click(); await visible(page.locator('.reader h1').getByText('Untrusted'));
  assert.equal(await page.locator('.markdown img,.markdown [data-action],.markdown [id]').count(),0); assert.equal(await page.evaluate(() => window.__injected),undefined); check('untrusted Markdown is sanitized and cannot invoke UI actions');
  await page.locator('.file-button[data-file="AGENTS.md"]').click(); await visible(page.locator('.reader h1').getByText('项目约束',{exact:true}));
  await page.setViewportSize({width:390,height:844}); await visible(page.locator('.mobile-project')); await visible(page.locator('.reader h1').getByText('项目约束',{exact:true})); await capture('mobile'); await page.locator('.inspector').scrollIntoViewIfNeeded(); await capture('document-sidebar-mobile'); await page.locator('.brand').scrollIntoViewIfNeeded(); assert.equal(await page.locator('.sidebar').count(),1);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth+1),'mobile viewport overflows');
  const switcherBounds = await page.locator('.mobile-project').boundingBox(); const brandBounds = await page.locator('.brand').boundingBox(); assert.ok(switcherBounds.y < brandBounds.y+brandBounds.height,'project dropdown moved below the mobile header');
  await page.locator('.mobile-project .dropdown-trigger').click(); await visible(page.locator('.mobile-project [role=listbox]')); await capture('custom-project-dropdown'); await page.locator('.mobile-project [role=option][data-value=__connect]').click(); await visible(page.locator('.skill-content h1').getByText('Agent Workbench',{exact:true})); check('mobile layout and access to secondary navigation');
  assert.deepEqual(external,[],'unexpected external network requests'); assert.deepEqual(errors,[],'browser console/runtime errors');
  check('no unexpected console errors or external asset requests');
  fs.writeFileSync(path.join(output,'report.json'),JSON.stringify({passed:true,viewport:{width:1440,height:1024},checks,screenshots,consoleErrors:errors,externalRequests:external},null,2)+'\n');
  console.log(`UI acceptance passed: ${checks.length} checks; ${screenshots.length} screenshots in ${output}`);
} catch(error) {
  if (page) await page.screenshot({path:path.join(output,'failure.png'),fullPage:true}).catch(() => {});
  fs.writeFileSync(path.join(output,'report.json'),JSON.stringify({passed:false,error:error.message,checks,screenshots,consoleErrors:errors,externalRequests:external},null,2)+'\n');
  throw error;
} finally {
  await browser?.close(); server.closeAllConnections(); await new Promise(resolve => server.close(resolve)); fs.rmSync(temporary,{recursive:true,force:true});
}
