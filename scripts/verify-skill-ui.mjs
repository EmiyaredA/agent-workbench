import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { chromium } from 'playwright';
import { createApp } from '../src/server.mjs';

const output=path.resolve(process.env.AWB_QA_DIR ?? '.local/skill-ui-acceptance');
fs.mkdirSync(output,{recursive:true});
const temp=fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(),'awb-skill-ui-')));
const {server,store}=createApp({dataDir:path.join(temp,'state')});
server.listen(0,'127.0.0.1');await once(server,'listening');
const base=`http://127.0.0.1:${server.address().port}`;
const executablePath=process.env.AWB_CHROME ?? ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome','/usr/bin/google-chrome'].find(file=>fs.existsSync(file));
let browser;const errors=[],checks=[];
try {
  browser=await chromium.launch({headless:true,...(executablePath?{executablePath}:{}),args:['--disable-dev-shm-usage','--no-sandbox']});
  const page=await browser.newPage({viewport:{width:1440,height:900}});
  page.on('pageerror',error=>errors.push(error.message));
  page.on('console',message=>{if(message.type()==='error')errors.push(message.text());});
  await page.goto(base);await page.getByRole('button',{name:'Skill 接入',exact:true}).click();
  await page.getByRole('heading',{name:'Agent Workbench',exact:true}).waitFor();
  await page.getByRole('heading',{name:'目录与关联',exact:true}).waitFor();
  assert.equal(await page.getByRole('button',{name:'使用文档',exact:true}).count(),0);
  assert.equal(store.registry.projects.length,0);checks.push('Skill works without a project and is the sole integration entry');
  for(let i=0;i<12;i++){
    const root=path.join(temp,'project-'+i);fs.mkdirSync(root);fs.writeFileSync(path.join(root,'AGENTS.md'),'# Entry');
    if(i===1){fs.mkdirSync(path.join(root,'.agent-workbench/maintenance'),{recursive:true});fs.writeFileSync(path.join(root,'.agent-workbench/maintenance/2026-12.md'),'# Journal\n\n## 2026-12-06 · Preserved iteration\n\n- **结果**：Actual recorded work.\n');}
    store.register({root,name:i===0?'fpl-workspace':i===1?'visual-workshop':'example-project-'+i});
  }
  await page.reload();await page.getByRole('heading',{name:'Agent Workbench',exact:true}).waitFor();
  const sidebar=page.locator('.sidebar [data-action=connect]'),bounds=await sidebar.boundingBox();
  assert.ok(bounds.y>=0&&bounds.y+bounds.height<=900,'Skill remains visible below a long project list');
  await page.getByRole('heading',{name:'约束模板',exact:true}).waitFor();
  await page.screenshot({path:path.join(output,'skill-desktop.png'),animations:'disabled'});
  const original=fs.readFileSync('skills/agent-workbench/SKILL.md','utf8');
  await page.locator('.skill-page').getByRole('button',{name:'Markdown',exact:true}).click();
  assert.equal(await page.locator('.skill-content>pre').innerText(),original);
  await page.locator('.skill-page').getByRole('button',{name:'预览',exact:true}).click();
  await page.locator('.skill-content').getByRole('link',{name:'维护记录输入模板',exact:true}).click();
  await page.locator('#dialog[open]').waitFor();assert.match(await page.locator('#dialog').innerText(),/<record>/);
  await page.locator('#dialog [data-action=close]').click();
  await page.goto(base+'/#view=help&helpFile=docs%2Fapi.md');
  await page.getByRole('heading',{name:'Agent Workbench',exact:true}).waitFor();
  assert.equal(new URLSearchParams(new URL(page.url()).hash.slice(1)).get('view'),'connect');
  assert.equal(new URLSearchParams(new URL(page.url()).hash.slice(1)).has('helpFile'),false);
  checks.push('directory, templates, raw/preview, template links and old help bookmarks use the same Skill');
  await page.setViewportSize({width:390,height:844});
  await page.locator('.mobile-project .dropdown-trigger').click();
  await page.locator('.mobile-project').getByRole('option',{name:'Skill 接入',exact:true}).click();
  await page.getByRole('heading',{name:'目录与关联',exact:true}).waitFor();
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'page does not overflow on mobile');
  assert.equal(await page.locator('.mobile-project [data-value=__help]').count(),0);
  await page.screenshot({path:path.join(output,'skill-mobile.png'),animations:'disabled'});
  await page.locator('.mobile-project .dropdown-trigger').click();
  await page.locator('.mobile-project').getByRole('option',{name:'visual-workshop',exact:true}).click();
  await page.locator('.reader h1').getByText('Entry',{exact:true}).waitFor();checks.push('mobile Skill menu, content layout and return to project');
  await page.getByRole('button',{name:'项目演进',exact:true}).click();
  await page.getByRole('button',{name:'维护记录',exact:true}).click();
  await page.locator('.journal-sources').getByRole('button',{name:/Preserved iteration/}).click();
  await page.locator('.maintenance-detail h1').getByText('Preserved iteration',{exact:true}).waitFor();
  assert.match(await page.locator('.maintenance-detail').innerText(),/Actual recorded work/);
  await page.reload();await page.locator('.maintenance-detail h1').getByText('Preserved iteration',{exact:true}).waitFor();
  checks.push('projects without decisions can read original monthly facts and reload detail');
  assert.deepEqual(errors,[]);fs.writeFileSync(path.join(output,'report.json'),JSON.stringify({checks,errors},null,2));
  console.log(JSON.stringify({output,checks,errors},null,2));
} finally {
  await browser?.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));fs.rmSync(temp,{recursive:true,force:true});
}
