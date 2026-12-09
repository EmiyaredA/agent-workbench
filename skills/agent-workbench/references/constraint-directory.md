# 约束目录说明

根 `AGENTS.md` 是 Agent 入口，约束正文集中在 `.agent-workbench/rules/`。以下仅为约束目录示例，文件名按项目需要调整。

```text
项目/
├── AGENTS.md
└── .agent-workbench/
    ├── rules/
    │   ├── index.md       # 何时读取哪些规则
    │   ├── project.md     # 项目共用要求
    │   └── frontend.md    # 特定任务的要求，按需拆分
    └── skills/agent-workbench/  # 链接工作台仓库中的完整 Skill
```

## 文件怎么写

根 `AGENTS.md`：项目简述与索引入口。

```md
# 项目名称
一句话说明项目用途。
按任务读取[约束索引](.agent-workbench/rules/index.md)。
执行任务前读取 [Agent Workbench Skill](.agent-workbench/skills/agent-workbench/SKILL.md)。
```

`rules/index.md`：写清读取条件。

```md
# 约束索引
| 何时读取 | 文档 |
| --- | --- |
| 所有开发任务 | [项目约定](project.md) |
| 修改页面与交互 | [前端约束](frontend.md) |
```

`rules/frontend.md`：一份文件一个主题，填写项目已经确认的要求。

```md
# 前端约束
适用范围：页面与交互修改。

## 执行要求
- 在此填写具体、可检查的项目要求。

## 关联
同时遵循[项目约定](project.md)。
```

链接相对于**当前文件**：同目录用 `project.md`，上级目录用 `../`。共用要求只维护一份；移动规则时同步修改索引和引用。

## 工作台怎么呈现

| 文件／资料 | 工作台入口 |
| --- | --- |
| 根 `AGENTS.md`、`rules/` 下的 Markdown | **约束**文件树：选择文件阅读，点击链接打开关联文档 |
| 约束修改前后版本、提案与理由 | **变更记录** |
| `.agent-workbench/maintenance/YYYY-MM.md` 中的修改事实 | **项目演进 → 维护记录 → 原始维护日志** |

目录和正文可在“约束 → 整体编辑”中调整，查看整套差异后保存。历史日志、决定和验证材料用于说明来由与证据，通过链接关联，不自动成为约束；项目其他目录不在本说明的编排范围内。
