import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {Workbench} from '../src/store.mjs';
import {Architecture,architectureXML,parseArchitectureXML} from '../src/architecture.mjs';
import {validateSequence,layoutSequence} from '../src/architecture-sequence.mjs';

const graph=()=>({id:'sequence',title:'请求执行',kind:'sequence',direction:'DOWN',nodes:[{id:'ui',title:'界面'},{id:'service',title:'服务'}],edges:[
  {id:'call',title:'提交含中文参数的任务',from:'ui',to:'service',order:1,messageKind:'call'},
  {id:'self',title:'持久化执行意图，保证重启不重复执行付费请求',from:'service',to:'service',order:2,messageKind:'call'},
  {id:'reply',title:'任务 ID',from:'service',to:'ui',order:3,messageKind:'return'},
  {id:'poll',title:'查询状态',from:'ui',to:'service',order:4,messageKind:'call'},
  {id:'status',title:'任务状态',from:'service',to:'ui',order:5,messageKind:'return'}],fragments:[{id:'loop',kind:'loop',title:'任务未结束',start:4,end:5,branches:[]}]});
const fail=m=>new Error(m);

test('sequence orders messages, draws self calls and wraps labels within a complete frame',()=>{
 const g=graph();g.edges.reverse();validateSequence(g,fail);const l=layoutSequence(g);
 assert.deepEqual(l.messages.map(m=>m.order),[1,2,3,4,5]);assert.equal(l.messages[1].self,true);
 assert.ok(l.messages[1].lines.length>1);assert.ok(l.messages[1].labelX+200<l.width);
 assert.ok(l.nodes.every(n=>n.y===24));assert.ok(l.messages.every((m,i)=>!i||m.points[0].y>l.messages[i-1].points.at(-1).y));
 const f=l.fragments[0];assert.ok(f.y<l.messages[3].points[0].y);assert.ok(f.y+f.height>l.messages[4].points.at(-1).y);
 assert.ok(l.footerY>l.messages.at(-1).points.at(-1).y);
});

test('sequence rejects duplicate ordering, unknown endpoints and malformed or crossing control fragments',()=>{
 const changes=[g=>g.edges[0].order=2,g=>g.edges[0].from='missing',g=>g.edges[0].messageKind='wrong',g=>g.nodes[0].participantType='wrong',g=>g.lanes=[{id:'bad'}],g=>g.fragments[0].end=99,g=>g.fragments[0].kind='alt',g=>g.fragments.push({id:'cross',kind:'opt',title:'bad',start:3,end:4}),g=>g.fragments[0].branches=[{title:'bad',start:4,end:5}]];
 for(const change of changes){const g=graph();change(g);assert.throws(()=>validateSequence(g,fail));}
});

test('nested alternatives and parallel branches retain independent ranges',()=>{
 const g=graph();g.fragments.push({id:'parallel',kind:'par',title:'可并发',start:1,end:5,branches:[{title:'受理',start:1,end:3},{title:'后台',start:4,end:5}]});
 validateSequence(g,fail);const l=layoutSequence(g),outer=l.fragments.find(f=>f.id==='parallel'),inner=l.fragments.find(f=>f.id==='loop');
 assert.equal(inner.depth,1);assert.ok(inner.y>outer.y);assert.ok(inner.y+inner.height<outer.y+outer.height);
 const broken=structuredClone(g);broken.fragments[1].branches[1].start=3;assert.throws(()=>validateSequence(broken,fail));
});

test('native sequence XML saves evidenced candidates, compares fragments and leaves ordinary graphs unchanged',async t=>{
 const root=fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(),'awb-sequence-')));t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
 const project=path.join(root,'project');fs.mkdirSync(project);fs.writeFileSync(path.join(project,'entry.js'),'export const value=1;\n');
 const store=new Workbench(path.join(root,'state')),p=store.register({root:project,name:'序列验收'}),service=new Architecture(store),g=graph();
 const evidence={document:'实际源码依据',snippets:[{file:'entry.js',start:1,end:1}]};
 g.nodes=g.nodes.map(n=>({...evidence,...n}));g.edges=g.edges.map(e=>({...evidence,...e,evidence:'traced'}));
 const input={title:'调用序列',rootGraphId:g.id,graphs:[g]};
 const parsed=parseArchitectureXML(architectureXML(input));assert.equal(parsed.graphs[0].edges[2].messageKind,'return');assert.equal(parsed.graphs[0].fragments[0].start,4);
 const one=await service.import(p.id,architectureXML(input));assert.equal(service.read(p.id,one.id).model.graphs[0].layout.messages.length,5);assert.equal(service.list(p.id).current,'');
 g.fragments[0].title='新轮询条件';const two=await service.import(p.id,architectureXML(input));assert.ok(service.compare(p.id,one.id,two.id).changes.some(c=>c.kind==='图'));
 g.kind='component';g.fragments=[];const plain=await service.prepare(p.id,architectureXML(input));assert.equal(plain.graphs[0].layout.messages,undefined);
});
