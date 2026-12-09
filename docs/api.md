# 本机接口与 CLI

服务默认 `http://127.0.0.1:4173`，仅本机使用。接口返回 JSON，错误为 `{ "error": "可读说明" }`。400 表示输入无效，404 表示未登记或不存在，409 表示版本／状态冲突，423 表示另一项写入尚未完成。

所有写请求要求当前 UI 的同源 `Origin` 与 `X-Workbench-Nonce`。页面从 `GET /api/session` 获取会话 nonce；服务重启后需刷新。批准入口用于看板交互，Skill 和 CLI 不提供批准命令。

| 请求 | 行为 |
| --- | --- |
| `GET /api/skill` | 默认读取仓库 Skill；`file` 仅接受该 Skill 主文、维护／决策参考及其输入模板的固定白名单路径，返回原文与绝对路径；只读，不接受任意文件路径 |
| `GET /api/session` | 本机 UI 会话、数据目录与运行模式 |
| `GET /api/state` | 已登记项目、全局来源、提案摘要、恢复提示；只读 |
| `POST /api/projects/inspect` | 输入 `root`，检查已存在目录与已发现的来源，不登记、不写项目 |
| `POST /api/projects` | 登记 `root`、`name`；可指定只读参考 `referenceFiles`；约束与维护目录固定 |
| `GET /api/projects/:id` | 项目来源、文档索引与扫描提示 |
| `PATCH /api/projects/:id` | 只更新 `name`、`referenceFiles`，不改原文档 |
| `DELETE /api/projects/:id` | 解除登记，不删除文件；待审或冲突提案须先处理 |
| `POST /api/global` | `file` 为已有 Markdown 绝对路径；空值解除映射 |
| `POST /api/changes` | 直接修改并记录已登记约束；必填 projectId、file、title、reason、source、content、baseHash、category、operationId；不经过提案批准 |
| `POST /api/changes/:id/retry` | 重试原直接修改意图，核对内容与来源；已完成只返回原记录 |
| `GET /api/projects/:id/document?file=…` | 读取已发现文档或登记入口，返回内容、存在状态和 hash |
| `GET /api/skill/integrations` | 只读检查各登记项目固定位置的 Skill 来源、完整性与 AGENTS 引用；不安装或改写文件 |
| `GET /api/projects/:id/context?query=…` | rules 为全局／项目正文，indexes 为模块根索引正文，modules 为文件索引；不返回候选 |
| `GET /api/projects/:id/search?q=…&kind=…` | 当前项目检索；kind 为 all/document/proposal/journal，最多30条，带来源与截断提示 |
| `GET /api/projects/:id/maintenance` | 仅项目：只读解析决策摘要、迭代和明确引用；返回 `notes`、`entries`、`warnings`，不写索引或变更状态 |
| `GET /api/projects/:id/journal` | 读取固定 .agent-workbench/maintenance/ 下的日志；global 兼容读取既有变更留档，不提供维护页面 |
| `POST /api/projects/:id/journal` | 仅项目：追加事实记录，不能指定任意落盘目标 |
| `POST /api/proposals` | 创建候选，不改目标文件 |
| `GET /api/proposals/:id` | 候选、基线、当前原文及真实差异 |
| `POST /api/proposals/:id/revise` | 输入 `content`、`contentHash`，可补 `reason`、`category`（旧提案缺标签时须补齐）；编辑后需重新审核 |
| `POST /api/proposals/:id/apply` | 输入已查看的 `baseHash`、`contentHash`；旧提案缺标签时须显式提供 category；核对目标映射与当前原文后写入 |
| `POST /api/proposals/:id/reject` | 必填 `reason`，不改目标文件 |
| `POST /api/proposals/:id/rebase` | 以当前原文新建待审版本，保留旧提案关联；没有剩余差异时关闭旧候选 |

项目约束入口固定为 `AGENTS.md`，模块目录为 `.agent-workbench/rules/`，维护目录为 `.agent-workbench/maintenance/`。注册表只保存项目身份和只读参考来源，目录由统一约定派生；`ruleFiles`、`ruleRoots`、`journalDir` 不再作为登记或更新参数，提交这些参数返回400。

项目 ID 来自登记结果或 CLI `projects`；全局来源的 ID 为 `global`。提案状态为 pending、applied、rejected、conflict、superseded；工程笔记的 implemented 等生命周期独立呈现。差异查询中的 `applicationPending` 表示批准写入曾中断：此时候选冻结，可重试补齐记录，不能编辑、拒绝或重提。

全局来源已从侧栏与手机菜单移除，旧 API 和历史记录保留；maintenance 查询及 journal 的独立记录写入对 global 返回400。约束修改仍通过原有变更流程留档，既有全局历史文件不删除。

`referenceFiles` 是可选的只读 Markdown 相对路径数组，最多50项，可在项目目录设置中维护。用于打开索引引用的既有契约和背景文档，不扫描其所在目录，不加入 `context` 的活动规则或模块，也不能作为 change／propose 的目标。它不能与约束来源重叠，仍受项目边界、符号链接和单文件大小限制。

候选必需：`projectId`、目标相对路径 `file`、`title`、`reason`、`source` 、必填标签 `category` 和完整新文本 `content`。可补 `alternatives`、`tradeoffs`。候选正文最多500 KB（按 UTF-8 字节），不会因保存而生效。

维护记录必需 `title`、`background`、`result`、`category`，可补 `verification`、`next`、`topic`、`alternatives`、`tradeoffs`。写入 `.agent-workbench/maintenance/` 下的当月 Markdown；`journalFile` 等未知输入不能改变目标位置。

只读 CLI 不需要启动服务；与看板共用数据目录。写入共用存储层的跨进程互斥，约束写入中断后由服务启动恢复；GET 与 CLI 读取不触发恢复。锁与回执不是对其他同用户文件程序的系统沙箱。

## 决策笔记 CLI（无新增 HTTP 写接口）

约束直接修改的 CLI 为 `change --project <项目ID或global> --input <XML文件>`。它要求刚读取的 baseHash 与稳定 operationId（1–64位），与直接修改 HTTP 接口使用同一存储方法。状态为 recording／recorded；失败冲突仍为 conflict。记录与原提案复用 proposals 文件和 diff 查询，但带 mode:direct，日志使用“直接修改并记录”，不能称为“已审核”。GET /api/state 不返回请求正文和版本正文，详情按 ID 单独读取。完整请求原样重试返回同一记录；同 operationId 不同输入拒绝。此前的提案批准入口保持原行为。

CLI 的 change／propose／record 支持 XML 输入：根标签为命令名，字段为直接子标签，content 等正文可用 CDATA，decisionFiles／relatedFiles 内以 file 子标签表示列表。空 baseHash 表示新文件的 null；已有文件须填写 read 返回的 hash。仅接受对应命令的已知字段，不接受重复字段、属性、DTD 或外部实体；解析失败不执行写入。原 JSON 输入保持兼容，HTTP 请求与 CLI 输出仍为 JSON。归档 apply 继续读取 archive 自动生成的计划 JSON。

`notes --project <ID或目录> --action verify|archive|apply` 与 Skill wrapper 共用已登记项目解析，不接受 global；可指定相同的 `--data`。

- `verify [--base-ref <提交>]`：只读校验路径、状态、章节、相对 Markdown 链接、归档封印及 Git 历史清单。返回 `{ok,notes,errors,warnings}`，校验失败退出码1。无 Git 明确降级为当前磁盘哈希核对。
- `archive --file <项目相对路径> [--successor <项目相对路径>]`：只读生成 JSON 计划，包含 `version/projectId/root/file/target/successor/date/changes/inbound/warnings`；changes 为完整 before／after 文本，未创建或删除用 null 表达。仅支持 implemented，接管者也必须为另一篇 implemented。不覆盖目标或重置封印。
- `apply --input <计划JSON>`：重新核对精确计划后执行归档，不是约束批准。拒绝写入已登记规则。返回 `{ok,operationId,replayed,inbound}`；原文或计划变化即失败。中断意图与完成回执保存在数据目录 `note-archives/`，需用同一计划和数据目录显式重试，不由 GET 或服务启动顺带恢复。外部修改不覆盖，完整回执重放不再次写文件。

写作与状态流转仍由 Agent 文件操作完成；校验不证明取舍的语义真实性。归档后仍需修复旧入站链接、再次 verify 并 record 事实。实现和使用见 [决策流程](../skills/agent-workbench/references/decision-notes.md) 与 [归档参考](../skills/agent-workbench/references/note-operations.md)。

## 维护记录与交接

`maintenance --project <ID或目录> [--query <关键词>]` 与 HTTP 查询共用解析，返回摘要及来源，完整决策正文用 `read` 展开。`notes` 包括 `file/title/status/category/date/summary/sections/alternatives/rejectionReason/links/inbound/entryKeys`；`entries` 保留原文并补 `key/date/category/background/result/verification/next/links`。章节摘要最长360字，完整原文不受摘要截断影响。日期未标注时不推测；笔记日期表示首次提出，不表示实施时间。

旧日志保持只读兼容；新日志追加的标签为必填，其他关联仍可选：

- `category`（必填标签）：architecture、feature、bug-fix、simplification、process、testing；空值或未知值拒绝。
- `decisionFiles`、`relatedFiles`：最多各30个已发现的 Markdown 项目相对路径；前者必须为决策笔记。
- `operationId`：1–80位字母、数字、下划线或连字符；一次真实操作使用一个稳定值。

示例：

```json
{"title":"完成目录树交互","background":"便于查找约束","result":"文件按真实目录展示","verification":"隔离浏览器完成展开与折叠检查","next":"观察文件增多后的体验","category":"feature","decisionFiles":[".agent-workbench/notes/implemented/feature/2026-11-24-directory-tree.md"],"relatedFiles":["AGENTS.md"],"operationId":"directory-tree-session-1"}
```

返回 `{file,key,replayed}`。同项目、相同标识与相同内容重试返回原记录；同标识不同内容返回409。标识与内容摘要随日志保留，跨进程与跨月文件可核对；调用方不提供标识时仍每次产生新记录。扫描不完整时阻止带标识的写入，避免误判不存在。

新日志保留可直接阅读的相对 Markdown 链接，类别和重试信息放在版本化注释中。读取旧日志无需迁移；不按相似标题或同名文件推测关联。决策替代字段 `superseded_by` 使用项目相对路径，目标须为已发现的另一篇决策；无效或缺失时给出提示。归档目录或 `Archived: YYYY-MM-DD` 标记独立于 `Status: implemented` 识别；看板不创建或校验归档封存清单。

避坑卡片使用 `alternatives: [{title,reason}]`，从原文备选章节的列表、三级标题或段落中逐条解析，保留作者写明的名称与理由；`rejectionReason` 来自明确的 Status 否决说明。标题与理由分别保留最多160／1600字的展示内容（无独立标题时取80字摘要）；完整原文仍可通过文档接口读取。没有说明的原因不自动补写，也不按“有备选”推定方案已采纳。此为只读派生字段，不改写原笔记或引入第二份内容。

## 整套项目约束

- `GET /api/projects/:id/constraints`：整套文件 `files[{file,content,hash}]` 与 `baseHash`，只读。global 使用独立文件，不支持此接口。
- `GET /api/templates`：默认模板及个人快照，不包含维护历史或 Skill 资源。默认模板增加 `configuration.groups[{id,label,icon,fields}]`、字段默认值 `configuration.defaults` 和默认 `selection`；另有只读写作参考 `resources[{name,content}]`，不参与 compose 输出或项目保存。字段 `options[{value,label,requires}]` 的 requires 为条件数组 `{field,values}`，values 为逗号分隔允许值，所有条件须满足；旧个人模板没有 configuration。`POST /api/templates` 输入 `name`、可选 `description`、`files[{file,content}]`，只保存模板副本。
- `GET /api/projects/:id/template-context`：只读返回 `detected`、`evidence[{file,fields}]` 和 `warnings`。只检查已知、普通、限长的相对清单／入口文件；跳过符号链接，不执行项目代码，不读取运行凭据。不确定或矛盾的技术不返回识别值，全局不支持。
- `POST /api/templates/:id/compose`：输入 `{selection}`，默认模板要求完整已知字段且依赖兼容；返回 `{selection,files[{file,content}]}`，只生成正文，不写项目或维护记录。无效配置 400，未知模板 404。默认组合输出 AGENTS、index、工程约定、开发与实测流程、playbook 和技术栈下的前端、后端、数据与存储共八份文件；不适用的技术模块省略，索引使用相对链接。架构与系统设计不自动生成。个人快照返回原文件与空 selection。仍需看板 nonce 与同源请求；最终保存走原有差异确认接口。
- `POST /api/constraints/preview`：输入 projectId、读取时的 baseHash、整套 files 和可选 reason；返回所有变化文件的精确 `fileChanges` 与 `contentHash`，不保存候选或写入项目。
- `POST /api/constraints`：在同一输入上增加 `reviewHash`（预览返回的 contentHash）和稳定 `operationId`。再次核对整套版本与差异后保存，返回 applied 的多文件记录。相同标识与原请求可重试；不同内容拒绝。修改按 process 类别统一留档。

files 为完整目标集合，省略已有模块表示移除；必须保留根 AGENTS.md 与 `.agent-workbench/rules/index.md`，其余文件限于固定模块目录。最多 100 文件、正文总计 500 KB。个人模板最多 100 份，目录由文件路径派生。

多文件记录包含各文件基线、候选和 hash，详情统一展示；`GET /api/state` 仅返回 `affectedFiles`，不重复携带正文。写入回执用于逐文件恢复与日志去重，外部编辑不覆盖。部分写入与冲突在记录中保留，须按具体文件核对；不将多个文件声明为文件系统原子事务。

不再提供文件／目录用途元数据或单独的 Agent 文档视图，`document` 与 CLI `read` 返回磁盘正文。旧个人模板加载时只取文件路径与正文；整套编辑剥离索引中旧的 `awb:structure` 生成区段，保留其余正文，清理须随具体差异确认后写入。保存不会生成注释表或恢复已删除的注释区段。

Skill 资源白名单提供维护记录指引及 `assets/maintenance/record.xml`、`assets/constraints/change.xml`、`assets/constraints/propose.xml`（均相对 `skills/agent-workbench/`），通过现有 `GET /api/skill?file=…` 返回原文。XML 模板供复制填写，查询本身不写入项目；记录仍使用原有 journal／CLI record 接口。


## 运行时内容校验

新增日志在落盘前检查单行标题（不超过500字）、记录标识、字段与元数据的解析一致性，以及旧日志追加后仍能独立解析。实际关联的决策须通过格式与活跃链接检查；引用归档须匹配磁盘封印。无效输入返回400并保留原文，重复完成请求不重复写入。约束直接修改、批准和整套保存也在改正式文件前预检对应维护记录。

`maintenance.notes[].validation` 返回 `{scope:'format',ok,errors}`，格式错误同步列入 `warnings`。看板标为“格式待修”并排除架构基线，其余视图保留原文。此为结构校验，不证明业务实现、自然语言约束或 verification 字段中的事实；完整封印历史校验继续使用 notes verify 与正确的 base-ref。

## 需求验收

- `GET /api/projects/:id/acceptance` 返回 items 和 warnings，条目包含原文 file/hash、结构 model、当前 criteria 状态、passed 和关联 decisions。
- `GET /api/projects/:id/acceptance?id=<稳定ID或文件>` 返回一个需求。重复 ID 或目标缺失返回 404。
- `GET /api/projects/:id/acceptance/evidence?id=<需求ID>&file=<项目相对路径>` 只读取该需求引用的证据或原型。最大 5 MB，路径遵守项目边界，HTML 在 sandbox CSP 下展示。

写入通过 CLI `acceptance --action verify/write/append --input <XML>` 完成。verify 验证完整写入但不改项目文件；write 更新需求管理区，append 追加轮次。baseHash 与当前原文不一致返回冲突，相同 operationId 和相同输入重试幂等。格式见 Skill 验收参考。

## 项目演进（2026-11-26）

入口合并验收和维护记录，需求与交付、系统现状、决策与经验分别阅读原文件和关联来源。`GET /api/projects/:id/evolution` 提供当前系统文档与版本；`GET /api/projects/:id/acceptance/report/:requirement/:run/<项目相对文件路径>` 只读取该轮已留存清单内资源；`GET /api/projects/:id/acceptance/export?id=<需求ID>&run=<轮次ID>` 下载完整 gzip tar 包。HTML 允许沙箱内本地交互，不能访问看板接口或外网。原 evidence 查询仍兼容，新页面使用绑定轮次的资源地址。

证据副本在 `.agent-workbench/evidence/<需求ID>/<轮次ID>-<摘要>/`，属于验证产物，不加入有效约束或 Agent 默认上下文。旧数据读取不自动迁移；缺失历史附件不会被当前文件替代。CLI 的 XML、报告和归档操作见仓库 Skill 的 acceptance 参考。

### 完成条件检查

acceptance 列表／详情返回 `completionChecks: [{id,title,reason,runId?,file?}]`。结构化 completed 记录存在阻断项时原 model/status 保留、effectiveStatus 为 active。CLI verify/write 同样返回检查清单；请求 completed 且存在阻断项时拒绝写入。新增 XML `verification/kind`（ui/api/documentation/maintenance）、report/screenshots 的不适用说明；closure 支持同步文档、规划与清理对象。同步文件／规划首次写入捕获 hash，文件后续变动会显示复核缺口。旧数据只读兼容，不自动填写确认、实测或交付事实。


## CLI 项目列表

`node src/cli.mjs lists` 返回命名列表及当前 `activeListId`，`lists --select <ID>` 切换当前列表。`projects` 与新项目登记针对当前列表；历史记录仍按项目 ID 共用。磁盘格式见[文件看板的项目列表](file-board.md#项目列表)。
