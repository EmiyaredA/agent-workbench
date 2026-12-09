---
name: agent-workbench
description: 使用本机工作台读取项目约束、更新约束并留档、记录重要修改和维护工程决策。
---

# Agent Workbench

通过 CLI 维护已登记项目，在看板阅读和审核；遵循项目 AGENTS.md。

## 接入

看板用 Chrome／Edge 直接打开 `board.html`，自动加载已配置项目的列表、正文与历史；默认保存目录为当前仓库 `.runtime/workbench/`，底部可跳转。写入时才确认目录访问，无需服务；CLI 写入会更新阅读数据，手工改文档后用 `npm run sync:config` 刷新。CLI 需要 Node.js 24+；数据目录与看板一致，默认 `.runtime/workbench/`。复制安装 Skill 时设置 `AGENT_WORKBENCH_ROOT` 指向工作台仓库。

本机项目统一通过 `.agent-workbench/skills/agent-workbench/` 链接本仓库的完整 Skill 目录，根 `AGENTS.md` 引用其中的 `SKILL.md`。`skills` 命令核验路径、来源与入口引用；文件看板不将无法解析的符号链接来源报告为已接入。移动工作台仓库后需更新链接。

```sh
node <skill目录>/scripts/workbench.mjs projects
node <skill目录>/scripts/workbench.mjs skills
node <skill目录>/scripts/workbench.mjs <命令> --project <项目ID或目录> [参数]
```

## 目录与关联

读取顺序：`AGENTS.md → rules/index.md → 任务相关规则`。根 `AGENTS.md` 做入口，以下路径均位于 `.agent-workbench/`，不规定项目其他目录。

目录示例、文件写法与页面对应关系见[约束目录说明](references/constraint-directory.md)。

| 路径 | 内容与看板入口 |
| --- | --- |
| `rules/` | 有效约束 → 约束 |
| `maintenance/YYYY-MM.md` | 修改事实 → 演进时间线与原始维护日志 |
| `notes/` | 工程取舍 → 维护时间线、避坑智库 |
| `requirements/{进行中,已完成}/` | 需求与逐轮实测 → 需求与交付 |
| `system/` | 当前实现说明 → 系统现状 |
| `verification/`、`evidence/` | 验证说明与附件 → 沿需求或文档引用读取 |
| `architecture/` | 图示版本与源码快照 → 架构 |

规则用相对链接引用共用要求，并说明何时一起读取。修改记录关联规则，决定说明来由，需求关联决定与证据；历史资料不自动成为约束。变更快照、提案与回执在工作台数据目录，从“变更记录”追溯。

| 读取命令 | 用途 |
| --- | --- |
| `context` | 入口、规则索引、模块列表 |
| `read --file <项目相对路径>` | 选定正文及 hash |
| `journal --query <关键词>` | 修改记录 |
| `maintenance --query <关键词>` | 工程决定及关联迭代 |


## 约束模板

- `AGENTS.md` 保留项目简述与索引链接；`rules/index.md` 按“何时读取 → 文件”编排；规则正文一份一个主题，写适用范围、项目有效要求及相关链接。
- 看板“约束 → 整体编辑”可按技术配置生成默认模板，调整正文、查看整套差异后保存，也可另存个人模板。
- CLI 先 `read`，填写[直接修改模板](assets/constraints/change.xml)或[提案模板](assets/constraints/propose.xml)。`content` 为完整新正文，用 CDATA 保留 Markdown；`baseHash` 使用读取值，新文件留空。
- 按授权与项目要求执行 `change --input <XML>` 或 `propose --input <XML>`；提案由用户在看板审核具体差异。不得先覆盖文件再补记录。
- 原文变化时重读；同一请求重试保留原输入和 `operationId`，新修改用新标识。新增、移动或删减规则时同步修复引用。

## 留档与关联

| 工作 | 命令与参考 |
| --- | --- |
| 重要修改 | `record --input <XML>`：[维护记录输入模板](assets/maintenance/record.xml)与[维护记录写作与更新](references/maintenance-records.md) |
| 工程决定 | 按[决策写作与流转](references/decision-notes.md)写[笔记](assets/notes/proposed.md)，运行 `notes --action verify`；[归档](references/note-operations.md)先核对计划 |
| 需求与实测 | `acceptance` 查询／更新／追加，按[验收流程与模板](references/acceptance.md)记录真实结果 |
| 架构图 | `architecture` 校验／导入[版本 XML](assets/architecture/version.xml)，按[架构参考](references/architecture.md)整理源码；候选在看板核对后采用 |

约束保存已自动留档，同一修改不重复 `record`。记录事实与验证，不把方案当实现；命令报错先处理，不能报告成功。CLI 返回 JSON，没有约束批准命令。
