import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Workbench } from '../src/store.mjs';
import { Architecture, architectureXML, parseArchitectureXML } from '../src/architecture.mjs';
import { validateSwimlanes, layoutSwimlane } from '../src/architecture-swimlane.mjs';

const fail=message=>new Error(message);
function graph() {
  return {id:'flow',title:'泳道流程',kind:'flow',direction:'DOWN',lanes:[{id:'ui',title:'界面',description:'用户编辑'},{id:'business',title:'业务',description:'源事务'},{id:'core',title:'Core',description:'执行'}],nodes:[
    {id:'input',title:'输入',laneId:'ui',step:1},{id:'validate',title:'校验',laneId:'business',step:2},
    {id:'execute',title:'执行',laneId:'core',step:3},{id:'publish',title:'发布',laneId:'business',step:4},
    {id:'preview',title:'预览',laneId:'ui',step:5}],edges:[
    {id:'submit',from:'input',to:'validate',title:'请求与版本'},
    {id:'run',from:'validate',to:'execute',title:'冻结计划'},
    {id:'result',from:'execute',to:'publish',title:'结果字节'},
    {id:'view',from:'publish',to:'preview',title:'资源身份'},
    {id:'retry',from:'publish',to:'validate',title:'回执核对'},
    {id:'self',from:'execute',to:'execute',title:'状态查询'}]};
}

test('swimlane layout keeps owner columns and process ordering while routing outside unrelated nodes',()=>{
  const g=graph();validateSwimlanes(g,fail);const layout=layoutSwimlane(g);
  assert.equal(layout.lanes.length,3);
  for (const n of layout.nodes) {
    const lane=layout.lanes.find(l=>l.id===n.laneId);
    assert.ok(n.x>lane.x && n.x+n.width<lane.x+lane.width);
    assert.ok(n.y>=lane.y+lane.headerHeight && n.y+n.height<=lane.y+lane.height);
  }
  for (const e of layout.edges) {
    const ref=g.edges.find(r=>r.id===e.id),section=e.sections[0];
    const points=[section.startPoint,...section.bendPoints,section.endPoint];
    for (let i=1;i<points.length;i++) {
      const a=points[i-1],b=points[i];assert.ok(a.x===b.x || a.y===b.y);
      for (const n of layout.nodes.filter(n=>n.id!==ref.from && n.id!==ref.to)) {
        const hit=a.x===b.x ? a.x>n.x && a.x<n.x+n.width && Math.max(a.y,b.y)>n.y && Math.min(a.y,b.y)<n.y+n.height : a.y>n.y && a.y<n.y+n.height && Math.max(a.x,b.x)>n.x && Math.min(a.x,b.x)<n.x+n.width;
        assert.equal(hit,false,`${e.id} crossed ${n.id}`);
      }
    }
    assert.ok(e.labels[0].y>=0 && e.labels[0].x>=0);
  }
  const inputs=layout.nodes.filter(n=>n.laneId==='ui');assert.equal(inputs[0].x,inputs[1].x);assert.ok(inputs[0].y<inputs[1].y);
});

test('swimlane input rejects ambiguous cells, missing owners, duplicate lanes and invalid step budgets',()=>{
  for (const mutate of [g=>g.lanes.push(g.lanes[0]),g=>g.nodes[0].laneId='missing',g=>g.nodes[0].step=0,g=>g.nodes[0].step=201,g=>g.nodes[0].step=1.5,g=>g.nodes[0].step=undefined,g=>g.direction='UP',g=>g.lanes=[],g=>g.nodes.push({...g.nodes[0],id:'duplicate-cell'})]) {
    const g=graph();mutate(g);assert.throws(()=>validateSwimlanes(g,fail));
  }
  validateSwimlanes({nodes:[{id:'legacy'}]},fail);
});

test('native XML imports swimlanes, preserves legacy graphs and compares responsibility changes',async t=>{
  const root=fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(),'awb-lanes-')));t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  const project=path.join(root,'project');fs.mkdirSync(project);fs.writeFileSync(path.join(project,'entry.js'),'export const value=1;\n');
  const store=new Workbench(path.join(root,'state')),p=store.register({root:project,name:'泳道验收'}),service=new Architecture(store);
  const g=graph(),evidence={document:'源码依据',snippets:[{file:'entry.js',start:1,end:1}]};
  g.nodes=g.nodes.map(n=>({...evidence,...n}));g.edges=g.edges.map(e=>({...evidence,...e,evidence:'traced'}));
  const model={title:'泳道候选',rootGraphId:g.id,graphs:[g]};
  const parsed=parseArchitectureXML(architectureXML(model));assert.equal(parsed.graphs[0].nodes[0].step,1);assert.equal(parsed.graphs[0].lanes[0].id,'ui');
  const first=await service.import(p.id,architectureXML(model));const saved=service.read(p.id,first.id).model;
  assert.equal(saved.graphs[0].layout.lanes.length,3);assert.equal(saved.graphs[0].nodes[0].snippets[0].code,'export const value=1;');
  g.lanes[0].title='使用者与界面';const next=await service.import(p.id,architectureXML(model));
  assert.ok(service.compare(p.id,first.id,next.id).changes.some(c=>c.kind==='图'));
  assert.equal(service.list(p.id).current,'');
  const legacy=structuredClone(model);delete legacy.graphs[0].lanes;
  for (const n of legacy.graphs[0].nodes) {delete n.laneId;delete n.step;}
  legacy.graphs[0].direction='RIGHT';const plain=await service.prepare(p.id,architectureXML(legacy));assert.equal(plain.graphs[0].layout.lanes,undefined);
});

test('horizontal activity flow keeps responsibility bands, event shapes and branch slots',()=>{
  const g=graph();g.direction='RIGHT';g.nodes[0].shape='start';g.nodes.at(-1).shape='end';
  g.edges=g.edges.filter(e=>e.id!=='self');g.stages=[{step:1,title:'开始'},{step:2,title:'校验'}];
  g.nodes.push({id:'fix',title:'修正输入',laneId:'ui',step:2,slot:1,shape:'activity'});
  g.nodes[1].shape='decision';g.edges.push({id:'invalid',from:'validate',to:'fix',title:'不通过'});
  validateSwimlanes(g,fail);const result=layoutSwimlane(g);
  assert.equal(result.orientation,'RIGHT');assert.equal(result.lanes[0].headerWidth,128);
  const input=result.nodes.find(n=>n.id==='input'),preview=result.nodes.find(n=>n.id==='preview');
  assert.ok(input.x<preview.x);assert.equal(input.y,preview.y);
  assert.equal(result.nodes.find(n=>n.id==='validate').shape,'decision');
  for(const mutate of [v=>v.nodes.at(-1).shape='unknown',v=>v.edges.push({id:'bad',from:'preview',to:'input',title:'bad'}),v=>v.nodes[0].shape='activity',v=>v.nodes.at(-1).slot=-1]){
    const broken=structuredClone(g);mutate(broken);assert.throws(()=>validateSwimlanes(broken,fail));
  }
});
