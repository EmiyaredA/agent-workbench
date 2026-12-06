import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { chromium } from 'playwright';
import { createApp } from '../src/server.mjs';

const output=path.resolve(process.env.AWB_QA_DIR ?? '.local/guide-ui-acceptance');
fs.mkdirSync(output,{recursive:true});
const temp=fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(),'awb-guide-ui-')));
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
  await page.goto(base);await page.getByRole('button',{name:'使用文档',exact:true}).click();
  await page.getByRole('heading',{name:'使用与维护指南',exact:true}).waitFor();
  assert.equal(store.registry.projects.length,0);checks.push('guide available before project registration');
  for(let i=0;i<12;i++){
    const root=path.join(temp,'project-'+i);fs.mkdirSync(root);fs.writeFileSync(path.join(root,'AGENTS.md'),'# Entry');
    if(i===1){fs.mkdirSync(path.join(root,'.agent-workbench/maintenance'),{recursive:true});fs.writeFileSync(path.join(root,'.agent-workbench/maintenance/2026-12.md'),'# Journal\n\n## 2026-12-06 · Preserved iteration\n\n- **结果**：Actual recorded work.\n');}
    store.register({root,name:i===0?'fpl-workspace':i===1?'visual-workshop':'example-project-'+i});
  }
  await page.reload();await page.getByRole('heading',{name:'使用与维护指南',exact:true}).waitFor();
  const sidebar=page.locator('.sidebar [data-action=help]'),bounds=await sidebar.boundingBox();
  assert.ok(bounds.y>=0&&bounds.y+bounds.height<=900,'guide stays visible below a long project list');
  await page.screenshot({path:path.join(output,'guide-desktop.png'),animations:'disabled'});
  await page.locator('.help-topics').getByRole('button',{name:'目录结构',exact:true}).click();
  await page.getByRole('heading',{name:'目录与读取约定',exact:true}).waitFor();
  assert.ok((await page.locator('.help-content').innerText()).includes('my-project/'));
  await page.locator('.help-page').getByRole('button',{name:'Markdown',exact:true}).click();
  await page.locator('.help-content>pre').waitFor();assert.match(await page.locator('.help-content>pre').innerText(),/requirements/);
  await page.locator('.help-page').getByRole('button',{name:'预览',exact:true}).click();
  await page.getByRole('heading',{name:'示例目录',exact:true}).scrollIntoViewIfNeeded();
  await page.screenshot({path:path.join(output,'directory-desktop.png'),animations:'disabled'});
  await page.reload();await page.getByRole('heading',{name:'目录与读取约定',exact:true}).waitFor();
  await page.goBack();await page.getByRole('heading',{name:'使用与维护指南',exact:true}).waitFor();
  await page.locator('.help-content').getByRole('link',{name:'维护记录模板',exact:true}).click();
  await page.locator('#dialog[open]').waitFor();assert.match(await page.locator('#dialog').innerText(),/<record>/);
  await page.locator('#dialog [data-action=close]').click();checks.push('desktop guide, directory tree, raw/preview, reload, history and Skill template links');
  await page.setViewportSize({width:390,height:844});
  await page.locator('.mobile-project .dropdown-trigger').click();
  await page.locator('.mobile-project').getByRole('option',{name:'使用文档',exact:true}).click();
  await page.locator('.help-topics').getByRole('button',{name:'目录结构',exact:true}).click();
  await page.getByRole('heading',{name:'目录与读取约定',exact:true}).waitFor();
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'page does not overflow on mobile');
  await page.screenshot({path:path.join(output,'guide-mobile.png'),animations:'disabled'});
  await page.locator('.mobile-project .dropdown-trigger').click();
  await page.locator('.mobile-project').getByRole('option',{name:'visual-workshop',exact:true}).click();
  await page.locator('.reader h1').getByText('Entry',{exact:true}).waitFor();checks.push('mobile guide menu, readable code blocks and return to project');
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
