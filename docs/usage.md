# 使用与维护指南

安装与启动见 [GitHub README](https://github.com/EmiyaredA/agent-workbench#快速开始)。本页说明目录、模板和页面对应关系。

## 目录编排

根 `AGENTS.md` 做入口，约束及关联资料集中在 `.agent-workbench/`，按需创建。这里只说明这部分的编排。

```text
项目/
├── AGENTS.md                         # 项目简述、规则索引
└── .agent-workbench/
    ├── rules/index.md                # 按任务选择约束
    ├── rules/工程约定.md             # 具体执行要求
    ├── rules/技术栈/前端.md           # 按模块细分
    ├── system/                       # 当前架构、系统设计
    ├── requirements/进行中/          # 需求、开发与逐轮实测
    ├── requirements/已完成/          # 已完成需求
    ├── maintenance/YYYY-MM.md        # 每次重要修改的事实
    ├── notes/                        # 工程决策与备选取舍
    ├── verification/                 # 验证说明
    ├── evidence/                     # 报告与附件
    └── architecture/                 # 架构图版本、源码快照
```

`rules/` 写当前要遵循的要求；其他目录写现状、历史和证据。完整层级见[目录结构](directory-convention.md)。

## 模板怎么写

**入口 `AGENTS.md`：项目做什么、从哪里读规则。**

```md
# 项目说明

本项目维护本机文档工作台。
按任务读取[约束索引](.agent-workbench/rules/index.md)。
```

**索引 `rules/index.md`：写清何时读哪份文件。**

```md
# 约束索引

| 何时读取 | 文档 |
| --- | --- |
| 修改前端页面 | [前端约束](技术栈/前端.md) |
| 修改接口或存储 | [工程约定](工程约定.md) |
```

**规则正文：一份文件一个主题，写适用范围和可执行要求。**

```md
# 前端约束

适用：修改页面、表单与编辑交互。

- <填写本项目已有且有效的前端要求>

## 关联约束

调整接口交互时，同时读取[工程约定](../工程约定.md)。
```

每条关联说明“何时需要一起读”，共用要求只保留一份正文。规则里填写项目已有要求，模板示例不自动成为新约束。

在 **约束 → 整体编辑 → 模板配置** 选择默认模板与技术栈，再到 **目录与内容** 调整正文，查看整套差异后保存。默认模板包含工程约定、开发与实测流程、playbook，以及适用的前端、后端、数据与存储规则；也可保存为个人模板复用。

其他资料按下表填写，由 Agent 按 [Skill](../skills/agent-workbench/SKILL.md)维护：

| 资料 | 写什么 | 模板 |
| --- | --- | --- |
| 维护日志 | 背景、实际结果、验证、后续 | [维护记录模板](../skills/agent-workbench/assets/maintenance/record.xml) |
| 需求与验收 | 设计、验收标准、逐轮结果、审核、交付 | [需求](../skills/agent-workbench/assets/acceptance/requirement.xml) · [实测轮次](../skills/agent-workbench/assets/acceptance/run.xml) |
| 工程决策 | 问题、采用方案、备选、收益与代价 | [方案稿](../skills/agent-workbench/assets/notes/proposed.md) · [已落地](../skills/agent-workbench/assets/notes/implemented.md) |
| 系统说明 | 当前模块、接口、数据与实现边界 | [架构参考](../templates/default/guides/architecture.md) · [系统设计参考](../templates/default/guides/system-design.md) |

模板里的示例和占位内容应替换为项目事实，验证结果按实际执行填写。

## 工作台怎么呈现

| 页面 | 读取的资料 | 看到什么 |
| --- | --- | --- |
| 约束 | `AGENTS.md`、`rules/` | 文件树、正文、整体编辑与差异确认 |
| 变更记录 | 工作台留存的约束变更与提案 | 修改前后版本、理由、来源、审核状态 |
| 项目演进 → 需求与交付 | `requirements/`、关联的 `evidence/` | 设计、逐轮报告、失败复测、审核与交付 |
| 项目演进 → 系统现状 | `system/`、已登记参考文档 | 当前系统说明与代码版本 |
| 项目演进 → 维护记录 | `notes/`、`maintenance/` | 决策时间线、避坑取舍、原始维护日志 |
| 架构 | `architecture/` | 图示、文档与代码联动，版本比较与采用 |

登记项目只建立目录映射。Agent 实际写入记录后，页面才有内容；旧 `docs/maintenance/`、`docs/需求/`、`.agents/notes/` 仍可读取，详见[兼容说明](directory-convention.md#已有项目)。
