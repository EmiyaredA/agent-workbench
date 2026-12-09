import {syncBoardData} from '../src/board-data.mjs';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {Workbench,atomic} from '../src/store.mjs';
import {Acceptance} from '../src/acceptance.mjs';
import {architectureXML} from '../src/architecture.mjs';
import {XMLBuilder} from 'fast-xml-parser';
const temp=fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(),'awb-file-board-'))),data=path.join(temp,'.runtime/workbench'),projectRoot=path.join(temp,'project');
const independentRoot=path.join(temp,'different-location','independent');fs.mkdirSync(independentRoot,{recursive:true});atomic(path.join(independentRoot,'AGENTS.md'),'# 独立项目\n');
fs.mkdirSync(projectRoot);atomic(path.join(projectRoot,'AGENTS.md'),'# 文件项目\n\n- 原有要求。\n');atomic(path.join(projectRoot,'.agent-workbench/rules/index.md'),'# 规则索引\n');
const store=new Workbench(data),project=store.register({root:projectRoot,name:'文件项目'});
const grouped=store.importProjectConfig({projects:[{id:'other-project',name:'另一项目',root:independentRoot}]},'其他项目');const otherListId=grouped.activeListId,firstListId=grouped.lists.find(list=>list.projects.some(p=>p.id===project.id)).id;store.selectProjectList(firstListId);
const proposal=store.propose({projectId:project.id,file:'AGENTS.md',title:'离线审批',category:'process',reason:'验证文件看板',source:'Test',content:'# 文件项目\n\n- 审核通过的新要求。\n'});
atomic(path.join(projectRoot,'reports/r1/index.html'),'<h1>本地实测报告</h1><link rel="stylesheet" href="theme.css"><script src="result.js"></script>');
atomic(path.join(projectRoot,'reports/r1/theme.css'),'h1{color:rgb(1, 2, 3)}');atomic(path.join(projectRoot,'reports/r1/result.js'),'document.body.dataset.proof="loaded"');
new Acceptance(store).write(project.id,new XMLBuilder().build({acceptance:{id:'file-proof',file:'.agent-workbench/requirements/进行中/file-proof.md',title:'文件验收',version:'v1',status:'active',operationId:'file-report',criteria:{criterion:[{id:'a',text:'报告可读'}]},review:{status:'pending'},runs:{run:[{id:'r1',version:'v1',at:'2026-12-06T00:00:00Z',reportRoot:'reports/r1',reportFile:'reports/r1/index.html',results:{result:[{criterionId:'a',standard:'报告可读',status:'passed'}]}}]}}}));
atomic(path.join(projectRoot,'.agent-workbench/requirements/进行中/legacy-migration.md'),'# 历史迁移资料\n\n## 原有验证\n\n原运行 source-run-2026，人工审核 pending。\n');
syncBoardData(data);
const fixtureBoard=path.join(temp,'fixture-board.html');fs.copyFileSync(path.resolve('board.html'),fixtureBoard);
const output=path.resolve('.local/file-board-acceptance');fs.mkdirSync(output,{recursive:true});
let browser,failWrite=false;const errors=[],requests=[],checks=[];
try{
 browser=await chromium.launch({headless:true,executablePath:process.env.AWB_CHROME??'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--no-sandbox']});const page=await browser.newPage({viewport:{width:1440,height:1000}});
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});page.on('request',r=>{if(/^(https?:)/.test(r.url()))requests.push(r.url());});
 await page.exposeBinding('testDisk',async(_,op,file,value)=>{assert.ok(file===temp||file.startsWith(temp+'/'));try{
  if(op==='entries')return fs.readdirSync(file,{withFileTypes:true}).map(e=>[e.name,e.isDirectory()?'directory':'file']);
  if(op==='directory'){if(value)fs.mkdirSync(file,{recursive:true});assert.ok(fs.statSync(file).isDirectory());return;}
  if(op==='file'){if(value&&!fs.existsSync(file)){fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,'');}assert.ok(fs.statSync(file).isFile());return;}
  if(op==='read')return Array.from(fs.readFileSync(file));
  if(op==='write'){if(failWrite&&file.includes('/maintenance/'))throw Error('injected interruption');fs.writeFileSync(file,new Uint8Array(value));return;}
  if(op==='remove'){fs.rmSync(file);return;}
 }catch(error){if(error.code==='ENOENT')return {missing:true};throw error;}});
 await page.addInitScript(()=>{
  const call=async(op,file,value)=>{const result=await window.testDisk(op,file,value);if(result?.missing)throw new DOMException('missing','NotFoundError');return result;};
  class Handle{constructor(file,kind='directory'){this.file=file;this.name=file.split('/').at(-1);this.kind=kind;}async queryPermission(){return 'granted';}async requestPermission(){return 'granted';}async *entries(){for(const [name,kind]of await call('entries',this.file))yield[name,new Handle(this.file+'/'+name,kind)];}async getDirectoryHandle(name,{create=false}={}){await call('directory',this.file+'/'+name,create);return new Handle(this.file+'/'+name);}async getFileHandle(name,{create=false}={}){await call('file',this.file+'/'+name,create);return new Handle(this.file+'/'+name,'file');}async getFile(){const data=new Uint8Array(await call('read',this.file));return new File([data],this.name);}async createWritable(){let content;return {write:async value=>{content=typeof value==='string'?new TextEncoder().encode(value):value;},close:async()=>call('write',this.file,Array.from(content)),abort:async()=>{}};}async removeEntry(name){await call('remove',this.file+'/'+name);}}
  window.TestDirectory=Handle;
 });
 let filePickers=0;page.on('filechooser',()=>filePickers++);
 await page.goto('file://'+fixtureBoard);await page.locator('.reader h1').getByText('文件项目',{exact:true}).waitFor();
 assert.equal(await page.locator('[data-action=file-config],[data-action=file-workspace],[data-action=authorize-project]').count(),0);assert.equal(await page.getByRole('button',{name:'加载项目配置',exact:true}).count(),0);assert.equal(await page.getByRole('button',{name:'授权保存目录',exact:true}).count(),0);assert.equal(await page.locator('.projects .project-button').count(),1);assert.equal(await page.locator('[data-action=open-project]').count(),0);assert.equal(await page.evaluate(()=>window.AWB_FILES.workspace.mounts.size),0);assert.equal(await page.getByRole('link',{name:'打开保存目录',exact:true}).getAttribute('href'),'file://'+path.join(temp,'.runtime/workbench')+'/');checks.push('configured projects and their documents open automatically; default relative cache has a direct directory link');
 const selectList=async id=>{await page.locator('#project-list .dropdown-trigger').click();await page.locator('#project-list [data-value="'+id+'"]').click();await page.waitForFunction(id=>document.querySelector('#project-list [data-value="'+id+'"]')?.getAttribute('aria-selected')==='true',id);};
 await selectList(otherListId);await page.waitForFunction(()=>window.AWB_FILES.workspace.projects[0]?.id==='other-project');await page.locator('.reader h1').getByText('独立项目',{exact:true}).waitFor();assert.equal(await page.locator('[data-action=open-project]').count(),0);await selectList(firstListId);
 atomic(path.join(data,'projects.js'),'globalThis.__AWB_PROJECT_CONFIG__ = {projects: null};');await page.locator('.sidebar-bottom [data-action=file-refresh]').click();await page.locator('#toast').getByText('项目列表需要包含 projects 数组',{exact:true}).waitFor();assert.equal(await page.locator('.projects .project-button').count(),1);store.saveRegistry();
 await page.reload();await page.locator('.projects .project-button').getByText('文件项目',{exact:true}).waitFor();assert.equal((await page.evaluate(()=>window.AWB_FILES.workspace.config.registry.lists)).length,2);assert.equal(filePickers,0);checks.push('named lists switch and restore; an invalid relative config preserves the previous list');
 const grant=async roots=>page.evaluate(roots=>{window.permissionChoices=[];window.AWB_FILES.workspace.choose=async()=>{const root=roots.shift();if(!root)throw Error('unexpected directory request');window.permissionChoices.push(root);return new window.TestDirectory(root);};},roots);
 // Documents and history are readable before any directory picker or cache grant.
 await page.locator('.tabs [data-view=proposals]').click();await page.locator(`.change-card[data-id="${proposal.id}"]`).waitFor();await page.locator('.tabs [data-view=rules]').click();await page.locator('.reader h1').getByText('文件项目',{exact:true}).waitFor();assert.equal(await page.evaluate(()=>window.AWB_FILES.workspace.data),null);checks.push('existing proposal history is readable without selecting the workbench or project directory');
 await page.locator('.sidebar [data-action=register]').click();await page.locator('#dialog [name=root]').fill(independentRoot);await page.locator('#dialog [name=name]').fill('独立项目');await page.evaluate(()=>{window.AWB_FILES.workspace.choose=async()=>{throw new DOMException('cancelled','AbortError');};});await page.locator('#dialog button[type=submit]').click();assert.equal(await page.locator('#dialog [name=root]').inputValue(),independentRoot);assert.equal(await page.getByText('cancelled',{exact:true}).count(),0);
 await grant([data,independentRoot]);await page.locator('#dialog button[type=submit]').click();await page.locator('.reader h1').getByText('独立项目',{exact:true}).waitFor();assert.deepEqual(await page.evaluate(()=>window.permissionChoices),[data,independentRoot]);store.load();assert.equal(store.registry.projects.length,2);checks.push('registration uses the fixed cache and selected project, preserves cancelled input, and adds no association screen');
 await page.locator(`.projects [data-id="${project.id}"]`).click();await page.locator('.reader h1').getByText('文件项目',{exact:true}).waitFor();assert.equal(await page.locator('[data-action=open-project]').count(),0);
 await selectList(otherListId);await page.getByRole('button',{name:'重命名项目列表',exact:true}).click();await page.locator('#dialog [name=name]').fill('其他项目');await page.locator('#dialog button[type=submit]').click();await page.getByRole('button',{name:'项目列表：其他项目 · 1',exact:true}).waitFor();
 await page.getByRole('button',{name:'新建项目列表',exact:true}).click();await page.locator('#dialog [name=name]').fill('空列表');await page.locator('#dialog button[type=submit]').click();await page.getByRole('button',{name:'项目列表：空列表 · 0',exact:true}).waitFor();await selectList(firstListId);store.load();assert.equal(store.registry.lists.length,3);
 await page.locator(`.projects [data-id="${project.id}"]`).click();await page.locator('.reader h1').getByText('文件项目',{exact:true}).waitFor();await grant([projectRoot]);

 await page.locator('.tabs [data-view=proposals]').click();await page.locator(`.change-card[data-id="${proposal.id}"]`).click();await page.getByRole('button',{name:'批准并写入',exact:true}).click();await page.locator('#dialog button[type=submit]').click();
 await page.locator('.reader').getByText('审核通过的新要求。',{exact:true}).waitFor();assert.match(fs.readFileSync(path.join(projectRoot,'AGENTS.md'),'utf8'),/审核通过/);assert.equal(store.proposal(proposal.id).status,'applied');assert.equal(store.journal(project.id).length,1);assert.deepEqual(await page.evaluate(()=>window.permissionChoices),[projectRoot]);checks.push('approval writes real Markdown, history, receipt and one journal entry through directory handles');
 await page.getByRole('button',{name:'约束',exact:true}).click();await page.getByRole('button',{name:'整体编辑',exact:true}).click();
 const d=page.locator('#dialog');await d.getByRole('tab',{name:/^目录与内容/}).click();await d.locator('[data-set-file]').filter({hasText:/^AGENTS\.md$/}).click();await d.getByRole('textbox',{name:'约束正文',exact:true}).fill('# 文件项目\n\n- 页面编辑并留档。\n');await d.getByRole('button',{name:'查看整套差异',exact:true}).click();await d.locator('.set-overlay').getByRole('button',{name:'确认保存整套约束',exact:true}).click();await d.waitFor({state:'hidden'});assert.match(fs.readFileSync(path.join(projectRoot,'AGENTS.md'),'utf8'),/页面编辑并留档/);assert.equal(store.journal(project.id).length,2);checks.push('existing whole-set editor saves exact reviewed content in file mode');
 // A native edit after preview must still conflict at approval time.
 const conflict=store.propose({projectId:project.id,file:'AGENTS.md',title:'过期方案',category:'process',reason:'test',source:'test',content:'# 过期正文'});atomic(path.join(projectRoot,'AGENTS.md'),'# 外部新正文\n');
 const result=await page.evaluate(async id=>{const r=await fetch('/api/proposals/'+id+'/apply',{method:'POST',body:JSON.stringify({baseHash:window.testVersion.baseHash,contentHash:window.testVersion.contentHash})});return {status:r.status,data:await r.json()};},await page.evaluate(p=>{window.testVersion=p;return p.id;},conflict));
 assert.equal(result.status,409);assert.equal(store.proposal(conflict.id).status,'conflict');assert.equal(fs.readFileSync(path.join(projectRoot,'AGENTS.md'),'utf8'),'# 外部新正文\n');checks.push('external edits block stale approval without overwriting disk');
 // Interrupt a save after the rule write, before the journal write.
 failWrite=true;
 const failure=await page.evaluate(async id=>{try{const a=window.AWB_FILES;await a.workspace.reload();const doc=a.store.document(id,'AGENTS.md');await a.api('/api/changes',{projectId:id,file:'AGENTS.md',title:'可恢复保存',reason:'test',source:'test',category:'process',operationId:'file-recovery',baseHash:doc.hash,content:'# 恢复后的正文\n'},'POST');return '';}catch(e){return e.message;}},project.id);
 assert.match(failure,/injected interruption/);assert.ok(fs.readdirSync(path.join(data,'browser-transactions')).some(name=>!JSON.parse(fs.readFileSync(path.join(data,'browser-transactions',name))).complete));
 assert.throws(()=>store.record(project.id,{title:'must wait'}),/未完成保存/);failWrite=false;
 await page.locator('.sidebar-bottom').getByRole('button',{name:'恢复保存',exact:true}).click();await page.locator('#toast').getByText('保存已恢复',{exact:true}).waitFor();assert.equal(fs.readFileSync(path.join(projectRoot,'AGENTS.md'),'utf8'),'# 恢复后的正文\n');assert.equal(store.journal(project.id).length,3);checks.push('interrupted multi-file save blocks CLI and recovers without duplicate journals');
 const xml=architectureXML({title:'文件架构',rootGraphId:'root',graphs:[{id:'root',title:'总览',direction:'DOWN',nodes:[{id:'entry',title:'入口',document:'入口说明',files:['AGENTS.md'],snippets:[{file:'AGENTS.md',start:1,end:1,title:'入口'}]}],edges:[]}]});
 const version=await page.evaluate(async({id,xml})=>window.AWB_FILES.api('/api/projects/'+id+'/architecture/import',{xml},'POST'),{id:project.id,xml});
 await page.evaluate(async({id,versionId})=>window.AWB_FILES.api('/api/projects/'+id+'/architecture/adopt',{versionId,expectedCurrent:''},'POST'),{id:project.id,versionId:version.id});
 assert.equal(JSON.parse(fs.readFileSync(path.join(projectRoot,'.agent-workbench/architecture/current.json'))).versionId,version.id);
 await page.locator('.tabs [data-view=architecture]').click();await page.locator('.architecture-viewport svg').waitFor();checks.push('architecture layout, import, adoption and SVG rendering work without a server');
 await page.locator('.tabs [data-view=acceptance]').click();await page.getByRole('button',{name:'实测报告',exact:true}).click();
 await page.frameLocator('iframe.evolution-report').getByRole('heading',{name:'本地实测报告',exact:true}).waitFor();
 await page.waitForFunction(()=>!!document.querySelector('iframe.evolution-report'));
 await page.frameLocator('iframe.evolution-report').locator('body[data-proof=loaded]').waitFor();
 assert.equal(await page.frameLocator('iframe.evolution-report').locator('h1').evaluate(el=>getComputedStyle(el).color),'rgb(1, 2, 3)');
 const archive=await page.evaluate(async id=>Array.from(new Uint8Array(await (await fetch('/api/projects/'+id+'/acceptance/export?id=file-proof&run=r1')).arrayBuffer())),project.id);assert.deepEqual(archive.slice(0,2),[31,139]);checks.push('isolated local HTML reports load relative scripts/styles and export gzip evidence');
 await page.locator('.tabs [data-view=rules]').click();
 await page.reload();await page.locator('.projects .project-button').getByText('独立项目',{exact:true}).waitFor();assert.equal((await page.evaluate(()=>window.AWB_FILES.workspace.projects)).length,2);await page.locator('.reader h1').getByText('恢复后的正文',{exact:true}).waitFor();assert.equal(await page.locator('.file-bar').count(),0);assert.equal(await page.locator('.file-controls:visible').count(),1);await page.screenshot({path:path.join(output,'desktop.png')});await page.setViewportSize({width:390,height:844});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.equal(await page.locator('.file-bar').count(),0);assert.equal(await page.locator('.file-controls:visible').count(),1);await page.screenshot({path:path.join(output,'mobile.png')});assert.equal((await page.evaluate(()=>window.AWB_FILES.store.registry.projects)).length,2);checks.push('saved disk state survives reload and mobile layout');
 await page.setViewportSize({width:1440,height:1000});await page.locator('.tabs [data-view=acceptance]').click();await page.locator('.evolution-nav').waitFor();
 for(const width of [1440,1280,1152,1101,1100,1024,900,800,714,701,700,600,390,320]){
  await page.setViewportSize({width,height:900});
  const layout=await page.evaluate(()=>{
   const header=document.querySelector('.header'),items=[...header.querySelectorAll('.header-top>h1,.header-top>.tabs,.header-top>.header-context,.header-top>.header-search,.header-top>[data-action=settings]')].filter(el=>el.getClientRects().length),overlaps=[];
   const groups=[items,...['.requirement-heading','.report-toolbar','.report-actions'].map(selector=>[...(document.querySelector(selector)?.children??[])]),[...document.querySelectorAll('.report-toolbar,.report-summary,.report-views')]];
   for(const group of groups)for(let i=0;i<group.length;i++)for(let j=i+1;j<group.length;j++){const a=group[i].getBoundingClientRect(),b=group[j].getBoundingClientRect();if(Math.min(a.right,b.right)-Math.max(a.left,b.left)>1&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1)overlaps.push([group[i].className,group[j].className]);}
   return {overlaps,overflow:document.documentElement.scrollWidth>innerWidth,clipped:[...header.querySelectorAll('.tab,.evolution-nav>.btn')].filter(el=>el.scrollWidth>el.clientWidth+1).map(el=>el.textContent)};
  });assert.deepEqual(layout,{overlaps:[],overflow:false,clipped:[]},'header at '+width);
  if([1101,714,390].includes(width))await page.screenshot({path:path.join(output,'header-'+width+'.png')});
 }
 checks.push('project evolution navigation and report actions stay separate and unclipped at 14 widths from 320 to 1440 pixels');
 await page.setViewportSize({width:1101,height:900});await page.locator('.requirement-row').filter({hasText:'历史迁移资料'}).click();await page.locator('.requirement-body').getByText('原运行 source-run-2026，人工审核 pending。',{exact:true}).waitFor();assert.equal(await page.locator('.requirement-tabs').count(),0);assert.equal(await page.getByText('0/0 项标准通过',{exact:true}).count(),0);checks.push('migrated legacy requirements show original history without invented structured runs or completion');
 await page.locator('.evolution-nav [data-view=journal]').click();await page.locator('.maintenance-timeline [data-kind=entry]').first().waitFor();await page.locator('.maintenance-timeline [data-kind=entry]').first().click();await page.locator('.maintenance-detail').waitFor();checks.push('monthly facts are visible and openable on the evolution timeline even without decision notes');
 assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);fs.writeFileSync(path.join(output,'report.json'),JSON.stringify({checks,errors,requests},null,2));console.log(JSON.stringify({checks,errors,requests,output},null,2));
}catch(error){console.error(JSON.stringify({errors,requests}));if(browser){const page=browser.contexts()[0]?.pages()[0];console.error((await page?.locator('body').innerText())?.slice(-2500));await page?.screenshot({path:path.join(output,'failure.png')});}throw error;}finally{await browser?.close();fs.rmSync(temp,{recursive:true,force:true});}
