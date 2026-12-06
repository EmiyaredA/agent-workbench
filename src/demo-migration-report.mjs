import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {XMLBuilder} from 'fast-xml-parser';
import {Acceptance} from './acceptance.mjs';
import {atomic} from './io.mjs';

// A real check of a deliberately small, isolated fixture, not a production migration.
const readConfig = text => JSON.parse(text);
export function seedMigrationReport(store) {
 const project=store.registry.projects.find(p=>p.demo&&p.name==='agent-workbench');
 if(!project||!fs.realpathSync(project.root).startsWith(fs.realpathSync(store.dataDir)+path.sep))return;
 const service=new Acceptance(store),item=service.list(project.id).items.find(i=>i.model.id==='config-migration');
 if(!item||(item.model.runs?.run??[]).some(r=>r.id==='config-report-v2'))return;
 const dir='docs/实测/配置迁移-v2',write=(file,data)=>atomic(store.safe(store.project(project.id),dir+'/'+file,false),data);
 const fixture='{"schema":1,"theme":"light"}';
 const specs=[
  ['legacy','旧版配置可读取','读取 schema=1 的 JSON 配置','得到 schema=1、theme=light',()=>assert.deepEqual(readConfig(fixture),{schema:1,theme:'light'})],
  ['repeat','重复读取一致','连续读取同一份配置','两次结果相同，输入保持不变',()=>{assert.deepEqual(readConfig(fixture),readConfig(fixture));assert.equal(fixture,'{"schema":1,"theme":"light"}');}],
  ['invalid','损坏配置明确报错','读取不完整 JSON','抛出 SyntaxError，不返回伪造默认配置',()=>assert.throws(()=>readConfig('{'),SyntaxError)],
 ];
 const cases=specs.map(([id,title,step,expected,check])=>{let status='passed',actual=expected;try{check();}catch(e){status='failed';actual=e.message;}write(id+'.txt',`${title}\n操作：${step}\n预期：${expected}\n实际：${actual}\n结果：${status}\n`);return{id,criterionId:item.model.criteria.criterion[0].id,title,status,role:'本地验证',device:'Node.js',steps:{step:[{text:step,expected,actual}]},evidenceList:{evidence:[{title:'执行记录',file:dir+'/'+id+'.txt'}]}};});
 write('fixture.json',fixture);write('compat.mjs',`// Isolated configuration-reading fixture\nexport const readConfig = ${readConfig.toString()};\n`);
 const passed=cases.filter(c=>c.status==='passed').length;
 const escape=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;');
 write('report.html',`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>配置迁移 · 兼容读取报告</title><style>body{margin:0;color:#36302d;font:14px/1.75 system-ui;background:white}header,main{padding:24px 30px}header{background:#faf7f4;border-bottom:1px solid #e8ded7}h1{font-size:25px;margin:6px 0}h2{font-size:18px;margin:24px 0 10px}a{color:#a2443a}nav{display:flex;gap:18px}.result{padding:12px;background:#edf5ed;border-left:3px solid #588354}table{border-collapse:collapse;width:100%;font-size:13px}td,th{border:1px solid #e8ded7;padding:10px;text-align:left}th{background:#f8f5f2}pre{padding:16px;background:#f7f5f2;white-space:pre-wrap}.note{color:#827267;font-size:12px}</style><header><small>配置迁移 / 兼容读取 / 独立证据轮次</small><h1>配置兼容读取实测报告</h1><p>运行环境：Node.js ${process.version} · 本地隔离样例</p><nav><a href="#cases">完整用例</a><a href="#evidence">执行证据</a><a href="#scope">验证范围</a></nav></header><main><div class="result">${passed} / ${cases.length} 项检查通过</div><p class="note">本次实际执行了报告内附的最小配置读取样例。它验证 JSON 配置读取行为，不代表真实配置迁移系统已通过测试；原历史轮次保持不变。</p><h2 id="cases">操作、预期与实际结果</h2><table><tr><th>用例</th><th>操作</th><th>预期</th><th>实际</th><th>结果</th></tr>${cases.map(c=>`<tr><td>${c.title}</td><td>${c.steps.step[0].text}</td><td>${c.steps.step[0].expected}</td><td>${escape(c.steps.step[0].actual)}</td><td>${c.status==='passed'?'通过':'失败'}</td></tr>`).join('')}</table><h2 id="evidence">输入与执行证据</h2><pre>${escape(fixture)}</pre><p><a href="fixture.json">原始输入</a> · <a href="compat.mjs">被测样例源码</a></p><ul>${cases.map(c=>`<li><a href="${c.id}.txt">${c.title}：完整执行记录</a></li>`).join('')}</ul><h2 id="scope">范围与未验证项</h2><ul><li>只读解析，不写共享配置或启动服务。</li><li>这是无 UI 的程序检查，截图不适用；保留输入、源码和逐项输出作为证据。</li><li>没有覆盖数据库迁移、跨版本升级、事务回滚或真实业务接口。</li><li>以前的纯文本轮次继续留存，不将本报告冒充为历史报告。</li></ul></main></html>`);
 const run={id:'config-report-v2',title:'配置兼容读取 · 完整报告',at:new Date().toISOString(),version:item.model.version,reportRoot:dir,reportFile:dir+'/report.html',sources:{source:[{file:dir+'/compat.mjs'}]},cases:{case:cases},results:{result:item.model.criteria.criterion.map(c=>({criterionId:c.id,standard:c.text,status:passed===cases.length?'passed':'failed',evidenceList:{evidence:cases.flatMap(c=>c.evidenceList.evidence)}}))}};
 service.write(project.id,new XMLBuilder().build({acceptance:{file:item.file,baseHash:item.hash,operationId:'config-report-v2',runs:{run:[run]}}}),{append:true});
}
