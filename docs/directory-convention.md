# 目录与读取约定

[使用指南](usage.md)包含写作示例与页面对应关系。这里只展示约束入口及其关联资料。

## 示例目录

```text
my-project/
├── AGENTS.md                            # Agent 入口 → rules/index.md
└── .agent-workbench/
    ├── index.md                         # 可选：管理资料导航
    ├── rules/
    │   ├── index.md                     # 按任务选择约束
    │   ├── 工程约定.md
    │   ├── 开发与实测流程.md
    │   ├── playbook.md
    │   └── 技术栈/
    │       ├── 前端.md
    │       ├── 后端.md
    │       └── 数据与存储.md
    ├── system/
    │   ├── 架构.md
    │   └── 系统设计.md
    ├── requirements/
    │   ├── 进行中/成员权限.md
    │   ├── 已完成/2026-12-06-导出.md
    │   └── 原型/成员权限.html
    ├── maintenance/2026-12.md
    ├── notes/
    │   ├── proposed/                    # 方案稿
    │   ├── implemented/architecture/    # 已落地，按主题分类
    │   ├── rejected/                    # 已否决
    │   └── archived/                    # 封存笔记与 manifest.json
    ├── verification/                   # 验证说明
    ├── evidence/需求ID/轮次ID-摘要/     # 独立报告与附件
    └── architecture/                   # 架构版本与源码快照
```

以上仅表示工作台管理资料的相对位置，项目其余目录由项目自行安排。小项目从 `AGENTS.md` 和 `rules/index.md` 开始，其余文件随实际工作增加。默认模板生成上面的规则文件；系统说明、需求与历史由项目实际维护。

## 关联方式

`AGENTS.md → rules/index.md → 当前任务相关规则`。

规则之间用相对链接引用共用要求，链接旁说明何时需要一起读取。修改记录关联被改规则；工程决策说明要求的来由；需求和证据记录实际验证。关联资料作为按需背景读取。

## 读取范围

- **Agent 上下文**：全局偏好 → 项目 `AGENTS.md` → `rules/index.md` → 当前任务相关规则。维护背景按需查询。
- **项目文档**：读取标准规则、需求、月志、决策、系统和验证目录，以及已有的可选导航文件。月志只读取 `maintenance/YYYY-MM.md`，跳过 `extraction/` 等辅助材料。
- **图示与证据**：`architecture/`、`evidence/` 按版本和需求引用读取，不全量注入上下文。
- **外部参考**：README、契约等既有 Markdown 可在项目设置的“只读参考文档”中逐文件登记，保留原位置。
- **工作台状态**：登记表、变更快照、提案、回执和锁位于工作台数据目录，默认 `.runtime/workbench/`，不放进项目约束。

文件位置由 `src/layout.mjs` 统一定义。登记与读取不创建或搬迁项目文件；修改约束仍按具体差异审核与当前授权执行。

## 已有项目

兼容读取 `docs/maintenance/`、`docs/需求/{进行中,已完成}/`、`.agents/notes/`，以及旧 `docs/架构.md`、`docs/系统设计.md`、`docs/design.md`、`docs/playbook.md`。

新日志写入 `.agent-workbench/maintenance/`；旧需求与决策可原位继续维护。新旧文件按真实路径保留，重复需求 ID 提示冲突；如需迁移，另行核对相对链接和归档封印。
