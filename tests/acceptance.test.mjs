import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { Workbench } from "../src/store.mjs";
import { Acceptance } from "../src/acceptance.mjs";
import { XMLBuilder } from "fast-xml-parser";
const xml = (m) => new XMLBuilder().build({ acceptance: m });
function fixture() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "awb-acceptance-"));
  const root = path.join(tmp, "project");
  fs.mkdirSync(root);
  const store = new Workbench(path.join(tmp, "data"));
  const p = store.register({ root });
  return { tmp, root, store, id: p.id, service: new Acceptance(store) };
}
const file = ".agent-workbench/requirements/进行中/test.md";
const model = {
  id: "test",
  title: "权限",
  version: "v1",
  status: "active",
  criteria: { criterion: [{ id: "a", text: "只读" }] },
  review: { status: "pending" },
};
const completeFields={
  verification:{kind:'documentation',report:{status:'na',reason:'此用例核对文档与文件行为，无页面实测'}},
  design:{confirmedAt:'2026-11-26'},
  closure:{documents:{status:'na',reason:'不改变系统设计'},planning:{status:'na',reason:'无遗留项'},cleanup:{status:'na',reason:'未启动外部服务或修改设置'}},
};
test("acceptance XML writes preserve prose, retry safely and detect conflicts", () => {
  const f = fixture();
  try {
    const initial = xml({
      ...model,
      file,
      baseHash: "",
      operationId: "create",
    });
    f.service.write(f.id, initial);
    assert.equal(f.service.write(f.id, initial).replayed, true);
    let item = f.service.read(f.id, "test");
    assert.equal(item.criteria[0].status, "untested");
    fs.appendFileSync(path.join(f.root, file), "\n用户补充\n");
    assert.throws(
      () =>
        f.service.write(
          f.id,
          xml({ ...model, file, baseHash: item.hash, operationId: "conflict" }),
        ),
      /已变化/,
    );
    item = f.service.read(f.id, "test");
    f.service.write(
      f.id,
      xml({ ...model, file, baseHash: item.hash, operationId: "update" }),
    );
    assert.ok(f.service.read(f.id, "test").content.endsWith("用户补充\n"));
  } finally {
    fs.rmSync(f.tmp, { recursive: true, force: true });
  }
});
test("acceptance preserves failures, detects standard and source changes and validates evidence boundary", () => {
  const f = fixture();
  try {
    f.service.write(f.id, xml({ ...model, file, operationId: "create" }));
    fs.writeFileSync(path.join(f.root, "code.js"), "const a=1;");
    const run = {
      id: "round1",
      at: "2026-11-26T08:00:00Z",
      version: "v1",
      sources: { source: [{ file: "code.js" }] },
      results: {
        result: [{ criterionId: "a", standard: "只读", status: "failed" }],
      },
    };
    let item = f.service.read(f.id, "test");
    f.service.write(
      f.id,
      xml({
        file,
        baseHash: item.hash,
        operationId: "r1",
        runs: { run: [run] },
      }),
      { append: true },
    );
    item = f.service.read(f.id, "test");
    assert.equal(item.criteria[0].status, "failed");
    run.id = "round2";
    run.at = "2026-11-26T09:00:00Z";
    run.results.result[0].status = "passed";
    f.service.write(
      f.id,
      xml({
        file,
        baseHash: item.hash,
        operationId: "r2",
        runs: { run: [run] },
      }),
      { append: true },
    );
    item = f.service.read(f.id, "test");
    assert.equal(item.criteria[0].status, "passed");
    assert.equal(item.model.runs.run.length, 2);
    assert.ok(item.warnings.length);
    fs.writeFileSync(path.join(f.root, "code.js"), "const a=2;");
    assert.equal(f.service.read(f.id, "test").criteria[0].status, "stale");
    assert.throws(
      () => f.service.evidence(f.id, "test", "../../secret"),
      /未被/,
    );
    assert.throws(
      () =>
        f.service.write(
          f.id,
          xml({
            ...model,
            status: "completed",
            file,
            baseHash: item.hash,
            operationId: "complete",
          }),
        ),
      /审核/,
    );
  } finally {
    fs.rmSync(f.tmp, { recursive: true, force: true });
  }
});
test("legacy requirement, malformed XML and dry run", () => {
  const f = fixture();
  try {
    fs.mkdirSync(path.dirname(path.join(f.root, file)), { recursive: true });
    fs.writeFileSync(
      path.join(f.root, file),
      "# 旧需求\n\n## 五、验收标准\n\n- [ ] 只读\n",
    );
    const item = f.service.list(f.id).items[0];
    assert.equal(item.legacy, true);
    assert.equal(item.criteria.length, 1);
    f.service.write(
      f.id,
      xml({ ...model, file, baseHash: item.hash, operationId: "convert" }),
      { dryRun: true },
    );
    assert.equal(f.service.read(f.id, file).legacy, true);
    assert.throws(
      () => f.service.write(f.id, "<!DOCTYPE a><acceptance/>"),
      /XML/,
    );
  } finally {
    fs.rmSync(f.tmp, { recursive: true, force: true });
  }
});

test("completion uses latest verification while preserving older source snapshots", () => {
  const f = fixture();
  try {
    f.service.write(f.id, xml({ ...model, file, operationId: "create" }));
    fs.writeFileSync(path.join(f.root, "code.js"), "old");
    fs.writeFileSync(path.join(f.root,"test.log"),"权限用例结果：通过");
    const append = (id) => {
      const item = f.service.read(f.id, "test");
      return f.service.write(
        f.id,
        xml({
          file,
          baseHash: item.hash,
          operationId: id,
          runs: {
            run: [
              {
                id,
                at:
                  id === "first"
                    ? "2026-11-25T08:00:00Z"
                    : "2026-11-26T08:00:00Z",
                version: "v1",
                sources: { source: [{ file: "code.js" }] },
                results: {
                  result: [
                    { criterionId: "a", standard: "只读", status: "passed",evidenceList:{evidence:[{title:"实测输出",file:"test.log"}]} },
                  ],
                },
              },
            ],
          },
        }),
        { append: true },
      );
    };
    append("first");
    fs.writeFileSync(path.join(f.root, "code.js"), "new");
    append("second");
    const item = f.service.read(f.id, "test");
    f.service.write(
      f.id,
      xml({
        ...model,
        ...completeFields,
        status: "completed",
        review: {
          status: "passed",
          version: "v1",
          reviewer: "reviewer",
          summary: "已审查实际变更",
        },
        file,
        baseHash: item.hash,
        operationId: "complete",
      }),
    );
    assert.equal(f.service.read(f.id, "test").effectiveStatus, "completed");
    fs.writeFileSync(path.join(f.root, "code.js"), "later");
    assert.equal(f.service.read(f.id, "test").effectiveStatus, "active");
  } finally {
    fs.rmSync(f.tmp, { recursive: true, force: true });
  }
});

test('report bundles preserve relative resources and historic bytes; dry run does not copy',()=>{
 const f=fixture();try{
  const dir=path.join(f.root,'reports/r1');fs.mkdirSync(dir,{recursive:true});
  fs.writeFileSync(path.join(dir,'index.html'),'<img src="screen.png"><script src="app.js"></script>');
  fs.writeFileSync(path.join(dir,'screen.png'),'original image');fs.writeFileSync(path.join(dir,'app.js'),'console.log(1)');
  const input=xml({...model,file,operationId:'bundle',runs:{run:[{id:'r1',at:'2026-11-26T00:00:00Z',version:'v1',reportRoot:'reports/r1',reportFile:'reports/r1/index.html',results:{result:[{criterionId:'a',standard:'只读',status:'passed',evidenceList:{evidence:[{title:'截图',file:'reports/r1/screen.png'}]}}]}}]}});
  f.service.write(f.id,input,{dryRun:true});assert.equal(fs.existsSync(path.join(f.root,'.agent-workbench/evidence')),false);
  f.service.write(f.id,input);assert.equal(f.service.read(f.id,'test').model.runs.run[0].bundle.files.asset.length,3);
  fs.writeFileSync(path.join(dir,'screen.png'),'new image');assert.equal(f.service.resource(f.id,'test','r1','reports/r1/screen.png').data.toString(),'original image');
  assert.throws(()=>f.service.resource(f.id,'test','r1','../secret'),/路径/);
  const bytes=f.service.export(f.id,'test','r1');assert.equal(bytes[0],31);
  const run=f.service.read(f.id,'test').model.runs.run[0];fs.writeFileSync(path.join(f.root,run.bundle.root,'reports/r1/screen.png'),'tampered');
  assert.match(f.service.read(f.id,'test').warnings.join(' '),/损坏/);assert.throws(()=>f.service.resource(f.id,'test','r1','reports/r1/screen.png'),/损坏/);
 }finally{fs.rmSync(f.tmp,{recursive:true,force:true});}
});

test('completed requirement archive repairs backlinks, preserves identity and retries',async()=>{
 const {archiveRequirement}=await import('../src/requirement-archive.mjs');const f=fixture();try{
 f.service.write(f.id,xml({...model,...completeFields,file,operationId:'create',status:'completed',review:{status:'passed',version:'v1',reviewer:'reviewer',summary:'通过'},runs:{run:[{id:'r',version:'v1',at:'2026-11-26T00:00:00Z',results:{result:[{criterionId:'a',standard:'只读',status:'na',reason:'文档归档测试'}]}}]}}));
 const other='.agent-workbench/requirements/进行中/related.md';fs.writeFileSync(path.join(f.root,other),'# 关联\n\n[需求](test.md)');const item=f.service.read(f.id,'test');
 const preview=archiveRequirement(f.service,f.id,'test','2026-11-26',item.hash,true);assert.equal(fs.existsSync(path.join(f.root,preview.target)),false);
 archiveRequirement(f.service,f.id,'test','2026-11-26',item.hash);assert.equal(f.service.read(f.id,'test').file,preview.target);assert.match(fs.readFileSync(path.join(f.root,other),'utf8'),/已完成\/2026-11-26-test.md/);
 archiveRequirement(f.service,f.id,'test','2026-11-26',item.hash);assert.equal(f.service.read(f.id,'test').model.id,'test');
 }finally{fs.rmSync(f.tmp,{recursive:true,force:true});}
});

test('legacy completed marker is retained without inventing passed tests',()=>{
 const f=fixture();try{fs.mkdirSync(path.dirname(path.join(f.root,file)),{recursive:true});fs.writeFileSync(path.join(f.root,file),'# 原需求\n\n状态：已完成\n\n## 五、验收标准\n\n- [x] 只读\n');const item=f.service.read(f.id,file);assert.equal(item.effectiveStatus,'completed');assert.equal(item.criteria[0].status,'untested');assert.equal(item.model.review,undefined);}finally{fs.rmSync(f.tmp,{recursive:true,force:true});}
});
