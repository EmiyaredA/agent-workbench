import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {chromium} from 'playwright';
import {createApp} from '../src/server.mjs';
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'awb-decisions-ui-'));
const {server,store}=createApp({demo:true,dataDir:path.join(temp,'demo')});server.listen(0,'127.0.0.1');await once(server,'listening');
const base=`http://127.0.0.1:${server.address().port}`,project=store.registry.projects[0];
const browser=await chromium.launch({headless:true,executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'}),page=await browser.newPage({viewport:{width:1512,height:982}}),errors=[];
page.on('pageerror',e=>errors.push(e.message));
try{
 await page.goto(`${base}/#project=${project.id}&view=journal`);await page.locator('.maintenance-timeline').waitFor();
 assert.deepEqual(await page.locator('.maintenance-tabs button').allTextContents(),['演进时间线','避坑智库']);
 assert.equal(await page.getByRole('button',{name:'演进时间线',exact:true}).count(),1);
 const data=store.maintenance(project.id),notes=data.notes,recordCount=notes.length+data.entries.length;
 assert.equal(await page.locator('.maintenance-timeline .iteration-row').count(),recordCount);
 await page.locator('.maintenance-timeline [data-kind=note]').first().click();await page.locator('.maintenance-detail h1').waitFor();
 const url=page.url();await page.reload();await page.locator('.maintenance-detail h1').waitFor();assert.equal(page.url(),url);
 assert.equal(await page.locator('.maintenance-detail').getAttribute('aria-modal'),null);
 await page.keyboard.press('Escape');await page.locator('.maintenance-detail').waitFor({state:'hidden'});
 await page.locator('[data-action=maintenance-view][data-view=pitfalls]').click();await page.locator('.pitfalls-panel').waitFor();assert.ok(await page.locator('.pitfall-card').count()>0);
 await page.locator('.pitfall-card').first().click();await page.locator('.maintenance-detail').waitFor();await page.keyboard.press('Escape');
 await page.locator('[data-action=maintenance-view][data-view=list]').click();await page.locator('.maintenance-timeline').waitFor();
 await page.locator('#maintenance-query').fill('文件作为唯一正式来源');await page.locator('#maintenance-query').press('Enter');await page.waitForFunction(()=>document.querySelectorAll('.maintenance-timeline .iteration-row').length===2);
 assert.equal(await page.locator('.maintenance-timeline [data-kind=entry]').filter({hasText:'四个标签统一读取决策笔记'}).count(),1);
 await page.locator('[data-action=maintenance-reset]').click();await page.waitForFunction(n=>document.querySelectorAll('.maintenance-timeline .iteration-row').length===n,recordCount);
 for(const width of [320,390,1100,1512]){await page.setViewportSize({width,height:982});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,JSON.stringify(await page.evaluate(()=>({width:innerWidth,overflow:[...document.querySelectorAll('body *')].filter(node=>node.getBoundingClientRect().right>innerWidth+1&&getComputedStyle(node).position!=='fixed').slice(0,12).map(node=>({tag:node.tagName,class:node.className,right:node.getBoundingClientRect().right}))}))));}
 await page.setViewportSize({width:390,height:982});
 await page.locator('.maintenance-timeline [data-kind=note]').first().click();await page.locator('.maintenance-detail[aria-modal=true]').waitFor();await page.locator('.maintenance-detail').focus();await page.keyboard.press('Tab');assert.equal(await page.evaluate(()=>!!document.activeElement.closest('.maintenance-detail')),true);
 assert.deepEqual(errors,[]);console.log('Decision UI passed: two views, complete collection, detail/reload, filtering/reset, pitfalls, inert backdrop, focus containment and narrow layouts.');
}finally{await browser.close();await new Promise(resolve=>server.close(resolve));fs.rmSync(temp,{recursive:true,force:true});}
