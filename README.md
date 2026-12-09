<div align="center">
  <img src="web/assets/kurisu-avatar.png" width="80" height="80" alt="Agent Workbench 的 Q 版红莉栖标识">
  <h1>Agent Workbench</h1>
  <p><strong>把项目约束、修改来由和维护记录，留在下一位 Agent 找得到的地方。</strong></p>
  <p>本机运行 · Markdown 存储 · 多项目管理 · CLI / Skill 接入</p>
  <p>
    <a href="#快速开始">快速开始</a> ·
    <a href="#功能一览">功能一览</a> ·
    <a href="docs/images/README.md">界面图集</a> ·
    <a href="skills/agent-workbench/SKILL.md">Skill 接入</a> ·
    <a href="#参考与致谢">参考与致谢</a>
  </p>
</div>

![维护记录看板：左侧切换项目，顶部切换约束、变更与维护记录，正文展示架构基线和主题分类](docs/images/decisions.jpg)

<p align="center"><sub>v0.1 实际运行界面 · 暖白与栗红主题 · 截图来自隔离演示项目，点击图片可查看大图</sub></p>

多个项目、多个 Agent、许多次会话之后，依然能找到三件事：**现在遵循什么、上次改了什么、当初为什么这样决定。**

工作台登记已有项目，按目录阅读约束，保存修改前后版本，并将实际迭代与维护记录关联起来。正式正文保存在项目 Markdown 中，便于交接和版本管理。

## 快速开始

用 **Chrome／Edge 直接打开 `board.html`**，无需启动服务或占用端口。首次使用：

1. 打开后自动读取 `.runtime/workbench/` 的项目列表与本地阅读数据；已配置项目直接显示正文和历史，不需要先关联目录。
2. 保存位置默认就是当前看板所在仓库的 `.runtime/workbench/`，与 CLI 共用；底部“打开保存目录”图标直接跳转到该目录。
3. 新增项目、编辑或审核写入时才按浏览器提示确认目录访问；有效权限自动恢复。只阅读已生成数据时不弹选择框。

从源码生成看板需要 Node.js 24+：

```sh
npm ci --ignore-scripts
npm run build:board
```

之后双击 `board.html` 即可；`npm start` 也只会打开该文件。程序、样式、模板和依赖已内嵌，打开时不下载资源。个人项目正文不内嵌 HTML，生成的阅读数据单独保存在被 Git 忽略的 `.runtime/workbench/board-data/`，不进入分发包。

Skill／CLI 独立运行，同样无需服务。检测项目 Skill 接入：

```sh
node skills/agent-workbench/scripts/workbench.mjs skills
```

页面标明本地阅读数据的生成时间，写入前重读已授权目录；浏览器无法解析符号链接或执行 Git，不将它们标成已核验。保存失败时点击“恢复保存”，处理未完成操作后再继续编辑。详细边界见[文件看板设计](docs/file-board.md)。

<details>
<summary>离线分发与可选 HTTP 方式</summary>

`npm run build` 生成分发包，解压后直接打开其中 `board.html`；Node 仅用于 CLI。当前分发包由本地构建产生，尚未发布远端下载版本。

HTTP 入口保留用于开发调试：`npm run serve`；隔离演示仍可用 `npm run demo -- --port 4174`。它们才会启动本机服务，数据与文件模式共用同一格式，默认正式数据为 `.runtime/workbench/`。不要在文件看板恢复未完成保存前运行其他写入。

</details>

## 功能一览

| 你想做什么 | 从哪里开始 | 可以得到什么 |
| --- | --- | --- |
| 整体维护项目约束 | **约束** → 整体编辑 | 同页调整目录与正文，当前文件预览、整套差异保存和模板复用 |
| 找到当前任务的约束 | **约束** → 文件树 | 项目入口、按需模块、预览／Markdown 切换与关联记录 |
| 追溯一次约束修改 | **变更记录** → 时间线／清单 | 修改前后版本、类别、理由、来源与同页详情 |
| 审核 Agent 提交的修改方案 | **变更记录** → 待审提案 | 精确差异审核、拒绝原因、原文冲突提示与重新提案 |
| 核对需求完成情况 | **项目演进 → 需求与交付** | 需求设计、逐轮报告、证据、审核及交付 |
| 理解现状与历史取舍 | **项目演进** → 系统现状／维护记录 | 正式系统文档、演进时间线、避坑智库 |
| 阅读代码架构与数据流 | **架构** | 目录联动图示、节点／关系文档、独立代码片段、子图与版本对比 |
| 回看实际发生的迭代 | **项目演进** → 维护记录 → 关联来源 | 背景、结果、验证、后续，以及决策／文件链接 |
| 给 Code Agent 交接 | **Skill 接入** / CLI | 按需读取约束、查询维护背景、记录修改、校验与归档决策 |

### 01 · 约束按目录展开，正文安静阅读

约束页按文件阅读，左侧目录展示真实文件结构。“整体编辑”分为 **模板配置** 和 **目录与内容** 两个 Tab，共用同一份草稿。配置技术栈后，在三栏编辑区选择文件、编辑正文并预览当前文件；改名、移动和移除从文件的更多菜单进入，新增或调整位置时才显示临时表单。查看整套差异后统一保存，留下一条维护记录。

“默认模板”自动包含工程约定、开发与实测流程、playbook，并按前后端语言／框架、数据库、缓存及文件存储生成对应技术规则。架构、系统设计作为只读写作参考，已有项目文档保留。同名文件和手工修改须明确处理，配置切换和查看差异不会丢失草稿。也可保存为个人模板；模板不复制维护历史。参考约束的保留、适配和缺失依赖见[来源对照](docs/research/template-adaptation.md)。

![整套项目约束编辑：左侧文件目录，中间编辑正文，右侧预览当前文件](docs/images/constraint-set-editor.png)

项目入口与模块遵循真实文件树，按需展开。正文支持 **预览 / Markdown** 切换；文件路径、相关变更和维护背景集中在右侧栏。

![约束阅读：项目文件树、模块索引、文档显示方式与右侧信息栏](docs/images/rules.jpg)

### 02 · 每次修改，都有前后版本和来由

内容由 Agent / CLI 维护：获授权的直接修改通过 CLI `change` 留档，需要讨论时提交待审提案。看板支持整套项目约束编辑与差异确认；已有单文件变更和提案仍由 Agent / CLI 提交，日志随保存留档。审核绑定原文与候选的具体版本，原文变化时停止写入。写入前检查日志解析结构与关联决策；格式错误的决策在维护记录页提示，不能当作已核验事实。格式通过仍需核对内容与实际验证，详见[校验边界](docs/research/write-validation.md)。详情展示差异、理由与来源，修改或审核写入后同步追加维护日志。

![提案差异审核：同页抽屉并排显示原文与建议内容，保留理由、来源和版本信息](docs/images/review.jpg)

<details>
<summary>查看变更记录时间线</summary>

![变更记录：按月排列修改记录，支持状态筛选、关键词搜索和清单切换](docs/images/changes.jpg)

时间线和清单共用同一批记录。每次新修改或提案必须选择类别，历史无标签的记录显示“未标注”。

</details>

### 03 · 看见决定，也看见放弃的路

项目演进的**维护记录**提供演进时间线、避坑智库，共用月份、类别、状态、关键词与排序。**系统现状**单独读取正式系统文档，月度修改事实与决定一起出现在演进时间线，也可从“原始维护日志”阅读完整月份。下图保留旧版本视觉记录，当前入口以项目演进为准。

<table>
  <tr>
    <td width="50%"><a href="docs/images/decisions.jpg"><img src="docs/images/decisions.jpg" alt="架构基线：当前决定、引用权重与主题分类"></a></td>
    <td width="50%"><a href="docs/images/pitfalls.jpg"><img src="docs/images/pitfalls.jpg" alt="避坑智库：放弃的备选方案、权衡依据与对应决定"></a></td>
  </tr>
  <tr>
    <td><strong>架构基线</strong> · 找到当前决定和领域主题</td>
    <td><strong>避坑智库</strong> · 了解备选与否决理由</td>
  </tr>
</table>

<details>
<summary>查看决策详情与手机布局</summary>

![决策详情：在同一个抽屉阅读问题、采用方案、备选、代价与关联迭代](docs/images/decision-detail.jpg)

<p align="center"><img src="docs/images/mobile.jpg" width="280" alt="手机上的维护看板：项目切换、四视图导航、筛选与决策卡片"></p>

看板只读展示维护记录；正文、状态与归档由 Agent / CLI 维护。方案稿、被否决、归档与已落地内容分别标注，历史决定不会自动成为有效约束。

</details>

### 04 · 在已有 Code Agent 中继续工作

使用仓库内 [Agent Workbench Skill](skills/agent-workbench/SKILL.md)，无需先全局安装：

本机项目在 `.agent-workbench/skills/agent-workbench/` 链接完整 Skill 目录，并在根 `AGENTS.md` 中引用 `SKILL.md`。工作台“Skill 接入”逐项目检查指定路径是否指向当前工作台 Skill、文件是否完整以及入口是否引用；链接随工作台目录移动而调整。

```sh
node skills/agent-workbench/scripts/workbench.mjs lists
node skills/agent-workbench/scripts/workbench.mjs projects
node skills/agent-workbench/scripts/workbench.mjs context --project /absolute/path/to/project
node skills/agent-workbench/scripts/workbench.mjs read --project PROJECT_ID --file .agent-workbench/rules/frontend.md
node skills/agent-workbench/scripts/workbench.mjs journal --project PROJECT_ID --query 关键词
```

`context` 提供项目入口、模块根索引与模块文件列表；正文按任务需要再 `read`。CLI 还支持直接修改留档、维护记录、提案及决策校验／归档，没有提案批准命令。[维护记录流程](skills/agent-workbench/references/maintenance-records.md)与[记录输入模板](skills/agent-workbench/assets/maintenance/record.xml)属于 Skill；实际日志仍保存在项目中。复制安装 Skill 时，用 `AGENT_WORKBENCH_ROOT` 指向本仓库。

<details>
<summary>查看 Skill 接入页面</summary>

![Skill 接入：在工作台内阅读 Skill、复制原文与路径，并打开决策参考和模板](docs/images/skill.jpg)

</details>

### 05 · 架构图与代码一起阅读

项目的 **架构** 页用三栏展示代码目录、交互图示和说明文档。节点只显示标题与简短描述，点击节点、连线或说明标签，右侧展开文档和关联代码；每段代码独立成块，按列表排列，可复制或定位当前源码。含子图的节点通过“进入子图”展开，返回时恢复父图选择和视野。

**生成新版本** 创建可复制的 Agent 任务，由现有 Agent / Skill 阅读源码生成 XML，再校验并导入候选。看板没有内置模型调用。用户可对比版本、采用候选、保留历史及导出 SVG／离线 HTML；采用自动追加维护记录。已引用源码变化会提示，历史片段仍显示版本快照。格式与引用检查不等于运行验证。

正式数据保存在项目 `.agent-workbench/architecture/`，不进入 RULES 或默认 Agent 上下文。首次打开空项目不创建文件。详见 Skill 的[架构版本](skills/agent-workbench/references/architecture.md)。

## 文件就是交接入口

```text
你的项目/
├── AGENTS.md                     # Agent 入口，链接规则索引
└── .agent-workbench/
    ├── rules/index.md            # 有效约束索引与按需模块
    ├── system/                   # 系统现状与实现说明
    ├── requirements/             # 进行中／已完成的需求与逐轮验收
    ├── maintenance/YYYY-MM.md    # 实际修改、验证与后续
    ├── notes/                   # 方案／已落地／否决／归档的取舍
    ├── verification/            # 验证说明与来源
    ├── evidence/                # 每轮独立报告与附件
    └── architecture/            # 架构版本与源码快照
```

工作台管理资料统一放在 `.agent-workbench/`，根 `AGENTS.md` 保留 Agent 发现入口；目录按需产生，登记和查询不自动创建。既有契约、README 或背景资料可通过 `referenceFiles` 逐文件登记为只读参考；它们不加入有效约束或自动上下文。目录与关联方式见 [Skill](skills/agent-workbench/SKILL.md#目录与关联)。

## 开发与验证

文件看板复用现有 Workbench 校验与写入逻辑，通过浏览器目录授权落盘；CLI 使用 Node.js，HTTP 是可选适配。无需数据库或专属模型服务。

```sh
npm ci --ignore-scripts
npm run check
npm test
npm run build
npm run test:package
npm run test:ui
npm run test:files
```

开发时先安装完整依赖（包含 Playwright）；HTTP 入口首次启动自动准备的仅为运行依赖。浏览器验收使用临时目录与独立浏览器配置。`build` 输出单文件看板，以及内置依赖、源码、Skill 和许可的 `dist/` 分发包；浏览器构建使用 esbuild。`test:package` 在独立临时目录解压分发包，禁用 npm 入口后验证离线启动和资源读取。

| 文档 | 内容 |
| --- | --- |
| [Agent Workbench Skill](skills/agent-workbench/SKILL.md) | 目录、约束模板、读取与留档流程 |
| [约束目录说明](skills/agent-workbench/references/constraint-directory.md) | 入口、规则索引、正文示例与页面对应关系 |
| [界面图集](docs/images/README.md) | 8 张实际截图、功能入口与重新截图方法 |
| [HTTP 接口](docs/api.md) | 请求字段、版本核对与重试约定 |
| [整体设计](docs/design.md) / [源码审查](docs/research/source-review.md) | 当前边界、设计来由与上游复用依据 |
| [视觉验收](design-qa.md) / [维护记录](docs/maintenance/2026-11.md) | 验收证据与重要修改记录 |
| [历史交互设计稿](docs/ui/interaction-previews/README.md) | 17 张早期静态设计稿与功能对照 |

<details>
<summary>当前边界</summary>

- 看板未提供工程笔记编辑／归档按钮；Skill / CLI 已提供决策流程与归档写入。
- 外部工具直接编辑约束时，没有最后已审快照或自动送审；`context` 读取磁盘现状。已有候选在批准前再次核对版本。
- 未实现聊天历史导入、跨设备同步、常驻观察 Agent 或后台自动提炼；当前不接 CloudCLI。提炼由加载 Skill 的宿主 Agent 按需执行，尚未评估真实对话准确率。
- 文件查看受单文件 1 MB 与扫描上限约束，不完整时提示。Markdown 原始 HTML 以文本呈现，图片显示为链接，不自动加载外部资源。
- 本机写入流程不构成对同一用户其他文件工具的系统级隔离。普通维护不强制产出新规则；约束变化遵守用户授权和项目约定。

</details>

## 参考与致谢

特别感谢 **[czm15053 / write-notes-like-deepseek](https://github.com/czm15053/write-notes-like-deepseek)**。本项目参考了它将工程决定、备选方案、收益代价与验证留在仓库中的方法，以及决策笔记生命周期和看板四视图的组织方式。这些思路帮助工作台把“现在的约束”与“当初的取舍”联系起来。

同样感谢 **[Tiger-zzZ / mini-trellis](https://github.com/Tiger-zzZ/mini-trellis)**。本项目参考了它记录实际修改、验证与后续的维护日志方法，以及按需读取文档和追溯来源关系的思路；代码中实际使用 `mini-trellis-core 0.4.2` 的文档替代关系解析与查询辅助能力。具体复用范围见 [mini-trellis 源码审查与取用边界](docs/research/mini-trellis.md)。

也感谢 [Compound Engineering](https://github.com/EveryInc/compound-engineering-plugin)、[ECC](https://github.com/affaan-m/ECC) 的文档实践启发。

决策工具与页面由本项目独立实现；具体取用版本和边界见 [决策流程来源](docs/research/note-sources.md) 与 [NOTICE](NOTICE)。

本项目使用 **AGPL-3.0**，保留依赖的许可与归属。见 [LICENSE](LICENSE)。

## 项目演进

项目顶部的「项目演进」包含需求与交付、系统现状、维护记录。需求详情分需求设计、实测报告、审核与交付；与决定、系统文档和架构图关联阅读。旧验收与维护链接继续可用。需求和多轮结果共存于 `.agent-workbench/requirements/进行中/` 或 `.agent-workbench/requirements/已完成/` 的 Markdown。Agent 使用 `acceptance` CLI 与 XML 输入维护，原文其他区段保留。迁入的旧需求直接展示原文和历史报告索引，不补造逐轮结果或完成状态；没有独立需求的项目可转到维护记录和系统现状。详细用法见 [验收流程](skills/agent-workbench/references/acceptance.md)。

逐轮 HTML 报告支持隔离的本地脚本交互，连同相对图片、样式和附件保存到项目 `.agent-workbench/evidence/<需求ID>/<轮次ID>-<摘要>/`。每轮独立，原文件后续修改不改变留存内容；缺失或损坏会显示提示。可在实测报告页下载完整 `.tar.gz` 证据包，解压后离线打开原 HTML。旧轮次没有快照时不补造历史证据。

系统现状读取现有架构、系统设计、playbook 和已登记参考文档，显示工作区与 Git 版本，不将已采纳决定推断为已实现事实。维护记录保留演进时间线和避坑智库，历史日志从“原始维护日志”及关联来源阅读。

需求详情的“完成条件”展示当前缺口；CLI 与看板共用检查，详细用例失败、未闭环审核问题、缺少适用证据、交付记录不齐时不能新增 completed 记录。已保存的旧 completed 保留原始状态和正文，条件不齐时显示进行中。文档同步／规划校验实际引用文件与内容 hash；报告、截图不适用时注明原因，实际执行真实性仍由执行与审核核实。
