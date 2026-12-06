import fs from "node:fs";
import path from "node:path";
import { XMLBuilder } from "fast-xml-parser";
import { Acceptance } from "./acceptance.mjs";
import { atomic } from "./io.mjs";
export function seedAcceptance(store) {
  const marker = path.join(store.dataDir, "acceptance-demo-seeded");
  if (fs.existsSync(marker)) return;
  const project = store.registry.projects.find((p) => p.demo);
  if (!project) return;
  const service = new Acceptance(store),
    build = (model) => new XMLBuilder().build({ acceptance: model });
  const decision = store
    .catalog(project.id)
    .docs.find(
      (d) =>
        d.role === "decision" &&
        d.status === "implemented" &&
        d.file.includes("file-first"),
    );
  const file = ".agent-workbench/requirements/进行中/项目成员权限.md";
  const criteria = [
    { id: "member", text: "普通成员无法修改配置" },
    { id: "admin", text: "管理员可正常保存配置" },
    { id: "guest", text: "访客访问时提示登录" },
    { id: "session", text: "角色变更后原会话权限更新" },
  ];
  atomic(
    path.join(project.root, ".agent-workbench/verification/证据/权限请求.txt"),
    "虚构演示证据\nPOST /api/project/config\n身份 普通成员\n期望 403，实际 403\n",
  );
  atomic(
    path.join(project.root, ".agent-workbench/requirements/原型/成员权限.html"),
    '<!doctype html><html lang="zh"><meta charset="utf-8"><style>body{font-family:sans-serif;padding:32px;color:#453b36}button{padding:12px}</style><h1>项目配置</h1><p>虚构原型 · 管理员可保存，普通成员只读。</p><button disabled>保存配置</button></html>',
  );
  atomic(
    path.join(project.root, ".agent-workbench/verification/证据/权限首次请求.txt"),
    "虚构演示证据\nPOST /api/project/config\n身份 普通成员\n期望 403，实际 200\n",
  );
  atomic(
    path.join(project.root, ".agent-workbench/verification/证据/管理员保存.txt"),
    "虚构演示证据\nPOST /api/project/config\n身份 管理员\n期望 200，实际 200\n",
  );
  atomic(
    path.join(project.root, ".agent-workbench/verification/证据/配置读取.txt"),
    "虚构演示证据\n读取旧版配置\n期望读取成功，实际读取成功\n",
  );
  const reportRoot='cmd/.playwright-mcp/2026-11-26-member';
  atomic(path.join(project.root,reportRoot,'screen.svg'),'<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="600"><rect width="1000" height="600" fill="#faf7f3"/><text x="60" y="100" font-size="32">DEMO · Project settings</text><rect x="60" y="160" width="880" height="280" rx="20" fill="white" stroke="#ddd"/><text x="100" y="240" font-size="24">Member: read only</text><text x="100" y="320" font-size="24">POST /config → 403</text><text x="60" y="530" font-size="20">Illustrative screenshot · not a real application test</text></svg>');
  atomic(path.join(project.root,reportRoot,'report.js'),"document.querySelector('#toggle').onclick=()=>document.querySelector('#steps').hidden=!document.querySelector('#steps').hidden;");
  atomic(path.join(project.root,reportRoot,'report.html'),`<!doctype html><html lang="zh"><meta charset="utf-8"><style>body{font:16px system-ui;color:#302e2c;margin:0}header{background:#23364a;color:white;padding:30px}main{padding:24px}img{max-width:100%}button{padding:12px}table{width:100%;border-collapse:collapse}td,th{padding:12px;border-bottom:1px solid #ddd;text-align:left}</style><header><small>隔离演示 · 虚构验证数据</small><h1>项目成员权限 · 完整实测报告</h1><p>桌面与移动端 / 普通成员、管理员、访客</p></header><main><h2>验证过程与结论</h2><p>本示例用于演示报告留存，不代表真实业务已经通过验证。</p><button id="toggle">展开／收起步骤</button><div id="steps"><ol><li>成员登录并打开配置页面</li><li>真实点击保存，检查请求拒绝与页面提示</li><li>核对配置与审计状态未变化</li></ol></div><h2>界面证据</h2><img src="screen.svg" alt="虚构页面证据"><h2>接口与状态证据</h2><table><tr><th>请求</th><th>预期／实际</th><th>权威状态</th></tr><tr><td>POST /api/project/config</td><td>403 / 403</td><td>配置版本未变</td></tr></table></main><script src="report.js"></script></html>`);
  service.write(
    project.id,
    build({
      file,
      operationId: "demo-member",
      verification:{kind:"ui"},
      id: "member-permissions",
      title: "项目成员权限",
      description: "隔离示例。管理员维护配置，普通成员只读，访客先登录。",
      version: "8d2c6a1",
      status: "active",
      design:{draftedAt:'2026-11-25',confirmedAt:'2026-11-25',problem:'普通成员不应修改项目配置。证据及影响范围见逐轮报告。',rules:'管理员可维护配置；普通成员只读；访客登录。角色变更须即时生效。',scope:'配置页面、配置读写接口、会话权限检查。',nonGoals:'不增加租户功能。',pending:'无'},
      development:{entry:[{at:'2026-11-25',branch:'feat/member-permissions',commit:'7b1e920',summary:'权限检查首轮',tests:'发现旧会话仍可访问，待修复。'},{at:'2026-11-26',branch:'feat/member-permissions',commit:'8d2c6a1',summary:'补充权限检查',remaining:'演示仍有访客和旧会话标准待验证。'}]},
      closure:{documents:'需求、系统设计待同步核实',cleanup:'示例无外部服务',release:'未上线',planningFile:'遗留工作见需求原文'},
      prototypeFile: ".agent-workbench/requirements/原型/成员权限.html",
      criteria: { criterion: criteria },
      review: { status: "pending" },
      delivery: "剩余 2 项待验证，尚未合并。",
      ...(decision
        ? { decisions: { decision: [{ file: decision.file }] } }
        : {}),
    }),
  );
  for (const [id, at, status] of [
    ["initial", "2026-11-25T10:00:00+08:00", "failed"],
    ["retest", "2026-11-26T09:00:00+08:00", "passed"],
  ]) {
    const current = service.read(project.id, "member-permissions");
    service.write(
      project.id,
      build({
        file,
        baseHash: current.hash,
        operationId: "demo-" + id,
        runs: {
          run: [
            {
              id,
              at,
              version: "8d2c6a1",
              branch:'feat/member-permissions',environment:'隔离演示 · desktop 1400×860 / iPhone 13',preparation:'虚构账号与数据库记录，不连接真实服务',
              reportRoot,reportFile:reportRoot+'/report.html',
              cases:{case:Array.from({length:12},(_,n)=>({id:'case-'+n,criterionId:criteria[Math.min(3,Math.floor(n/3))].id,title:['成员写入拒绝','管理员保存','访客登录','角色变更'][Math.min(3,Math.floor(n/3))]+' · '+(n%3+1),role:['普通成员','管理员','访客','降级成员'][Math.min(3,Math.floor(n/3))],device:n%2?'iPhone 13':'desktop',status:n>9?'na':n===7&&status==='failed'?'failed':'passed',reason:n>9?'演示未包含多租户能力':'',steps:{step:[{text:'打开目标页面并确认身份',expected:'路由和身份正确',actual:'符合预期'},{text:'执行操作并核对请求与持久状态',expected:'与权限矩阵一致',actual:n===7&&status==='failed'?'旧会话未失效':'符合预期'}]},evidenceList:{evidence:[{file:reportRoot+'/screen.svg',title:'虚构页面证据'}]}}))},
              results: {
                result: criteria.slice(0, 2).map((c, index) => ({
                  criterionId: c.id,
                  standard: c.text,
                  status: index ? "passed" : status,
                  evidenceList: {
                    evidence: [
                      {
                        title: "虚构请求记录",
                        file: index
                          ? ".agent-workbench/verification/证据/管理员保存.txt"
                          : status === "failed"
                            ? ".agent-workbench/verification/证据/权限首次请求.txt"
                            : ".agent-workbench/verification/证据/权限请求.txt",
                      },
                    ],
                  },
                })),
              },
            },
          ],
        },
      }),
      { append: true },
    );
  }
  service.write(
    project.id,
    build({
      file: ".agent-workbench/requirements/进行中/插件版本兼容.md",
      operationId: "demo-compat",
      id: "plugin-compat",
      title: "插件版本兼容",
      description: "虚构需求，等待执行兼容验证。",
      version: "8d2c6a1",
      status: "pending",
      criteria: {
        criterion: [{ id: "versions", text: "声明的插件组合可正常加载" }],
      },
      review: { status: "pending" },
    }),
  );
  atomic(path.join(project.root,"demo-config.mjs"),"// Fictional isolated demo\nexport const configReadable = true;\n");
  service.write(
    project.id,
    build({
      file: ".agent-workbench/requirements/已完成/2026-11-24-配置迁移.md",
      operationId: "demo-migration",
      verification:{kind:'maintenance',report:{status:'na',reason:'虚构配置读取示例，证据为独立文本请求记录'}},
      design:{confirmedAt:'2026-11-24'},
      closure:{documents:{status:'na',reason:'隔离演示，不修改真实系统文档'},planning:{status:'na',reason:'演示无遗留项'},cleanup:{status:'na',reason:'未创建外部实例'}},
      id: "config-migration",
      title: "配置迁移",
      description: "虚构演示，配置读取方式已经核对。",
      version: "demo-v1",
      status: "completed",
      criteria: {
        criterion: [{ id: "config-read", text: "已有配置可正常读取" }],
      },
      runs: {
        run: [
          {
            id: "migration-check",
            sources:{source:[{file:"demo-config.mjs"}]},
            at: "2026-11-24T09:00:00+08:00",
            version: "demo-v1",
            results: {
              result: [
                {
                  criterionId: "config-read",
                  standard: "已有配置可正常读取",
                  status: "passed",
                  evidenceList: {
                    evidence: [
                      { title: "虚构读取记录", file: ".agent-workbench/verification/证据/配置读取.txt" },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
      review: {
        status: "passed",
        version: "demo-v1",
        reviewer: "演示审核者",
        summary: "虚构演示，已核对兼容读取路径。",
      },
      delivery: "示例已完成并合并。",
    }),
  );
  atomic(marker, "Acceptance fictional fixtures\n");
}
