# 需求验收

从[需求输入](../assets/acceptance/requirement.xml)和[验证轮次输入](../assets/acceptance/run.xml)开始。XML 路径均相对项目根目录。

```sh
node <skill目录>/scripts/workbench.mjs acceptance --project <项目> --action list
node <skill目录>/scripts/workbench.mjs acceptance --project <项目> --action read --id <需求ID>
node <skill目录>/scripts/workbench.mjs acceptance --project <项目> --action verify --input <需求.xml>
node <skill目录>/scripts/workbench.mjs acceptance --project <项目> --action write --input <需求.xml>
node <skill目录>/scripts/workbench.mjs acceptance --project <项目> --action append --input <验证.xml>
```

- 一项需求一份 Markdown，位于 `.agent-workbench/requirements/进行中/` 或 `.agent-workbench/requirements/已完成/`。读写复用同一稳定 id；移动文件时保留 id。
- `write` 更新完整需求元数据及标准，`append` 追加验证。先读取 hash，填入 baseHash；新文件留空。operationId 用于相同输入重试。
- 正文的 `awb-acceptance:start/end` 管理区由工具维护，其他正文保留。旧文档可以阅读，首次 write 在末尾加入管理区。历史轮次不能修改，追加新轮次说明修正。
- status 为 pending、active、completed。每项标准有稳定 id 和 text。更新 text 或 version 后，旧结果显示待复核。
- 验证 result 填 criterionId、当轮 standard 原文、status。结果为 passed、failed、untested、blocked、na；blocked/na 填 reason。at 使用带时区 ISO 时间。证据放 evidenceList/evidence 中的 title 和 file。
- Git 项目会捕获当前代码文件内容摘要；非 Git 项目可在 run/sources/source 中提供 file，工具记录 hash。使用实际被测工作区运行命令，随后追加验证。未提供源码快照的记录会提示依据不足。
- 代码审核用 review/status、version、reviewer、summary；通过为 passed，未通过 failed，待审 pending。delivery 保存交付与后续事实，合并情况写明实际状态。
- 原型用 prototypeFile 填文件路径。关联决定用 decisions/decision/file 指向 `.agent-workbench/notes/`；看板自动计算反向关联。仅有普通正文链接时也可识别。
- `completed` 要求全部标准在当前版本通过或有理由不适用，并有当前版本的通过审核。记录按实际结果填写，缺证据会提示。
- 生成区本身保存在需求 Markdown 内。需要导出时，复制其 acceptance XML，补 file、baseHash、operationId，移除 operations 后 write。CLI 输出也包含完整 model。

Git 自动快照覆盖 1000 个以内的受支持代码／配置文件，超过范围时使用显式 sources 并提示缺口。新轮次的证据保存独立副本与内容 hash；读取时检查副本，缺失或损坏会提示核对原轮次依据。

## 完整报告与交付

- `design` 保存起草、确认、问题、规则、范围、非目标和待确认；`development/entry` 逐轮记录时间、分支、提交、变化、验证、偏离和遗留。正文仍保存完整设计，工具保留管理区之外的内容。
- `run/reportRoot` 指向项目内本轮报告目录，`reportFile` 指向其内 HTML。追加时复制目录内全部资源和显式证据，单文件上限 20 MB，每轮最多 100 MB / 1000 文件；不跟随符号链接。先用 verify 检查，成功后 append；目录应只放本轮可交付的报告资源。
- `run/cases/case` 保存 id、criterionId、title、status、role、device、reason、steps/step（操作、预期、实际）以及 evidenceList。environment、preparation 记录版本、环境、准备和数据来源。标准结果和用例结果应一致，不能以 HTML 文字代替结构化结果。
- `review/issues/issue` 保存严重度、文件行号、问题、建议和修复／复审；review 可保存 prescreen、范围与审核者。`closure` 保存文档同步、完成日期、实际合并提交、上线、版本规划、恢复与清理、外部残留。没有实际发生的事项写未记录或未执行。
- 历史报告与附件按轮留存，不能通过改原文件修正历史；追加新轮次。旧轮次未归档的证据不会自动复制成“历史快照”。HTML 只使用相对本地资源，不依赖外网、父页面或看板 API。

```sh
node <skill目录>/scripts/workbench.mjs acceptance --project <项目> --action export --id <需求ID> --run <轮次ID> --output <本地输出.tar.gz>
node <skill目录>/scripts/workbench.mjs acceptance --project <项目> --action archive --id <需求ID> --date <YYYY-MM-DD> --base-hash <读取的hash> --dry-run
node <skill目录>/scripts/workbench.mjs acceptance --project <项目> --action archive --id <需求ID> --date <YYYY-MM-DD> --base-hash <读取的hash>
```

归档保留需求 ID、逐轮记录和原型路径，补回溯信息，修复已登记文档中的 Markdown 入站链接。回执支持相同命令继续；外部编辑时停止。涉及活动约束的链接需先审核具体差异。归档不操作 Git 索引、不提交、不合并或上线；目录外未登记引用需人工核对。

## 完成条件

`write`、`verify` 与看板共用完成条件检查；未完成时仍可保存 active，返回 `completionChecks` 列出缺口。旧 completed 记录不会改原文，条件不齐时看板按进行中显示，归档也会停止。

- `verification/kind` 声明 ui、api、documentation 或 maintenance；设计确认日期用 `design/confirmedAt`（YYYY-MM-DD）。按当前用户明确实施授权如实记录，不替用户推测确认。
- 默认需要每个有效验证轮次的完整报告；UI 已执行用例需要各自引用截图。确实不适用时，在 `verification/report` 或 `screenshots` 中填 `status=na` 和 reason；API／纯文档默认不要求截图。passed 标准仍需引用实测证据，na 标准仍需原因。
- 用例 ID 稳定并关联当前标准；失败、阻塞、未执行或旧版本的用例不能被标准汇总的 passed 掩盖。补测沿用同一用例 ID 追加新轮次；废止用例也追加 na 与原因，不删除历史。
- review/issues/issue 使用 severity（high、medium、low）、id、summary、status（open／fixed／verified）。中高或未知级别问题须解决；低严重度未解决项须在真实版本规划内容中包含相同问题 ID（无 ID 时用原摘要）。相互矛盾的关闭／未解决标记不算关闭。
- 文档同步用 `closure/documents/document` 的 file、status=synced；版本规划用 `closure/planning` 的 status=recorded、file。首次写入自动捕获文件 hash，后续内容变化需重读核对再更新对应记录，不能凭文件名算完成。无文档同步／遗留项时用相应对象的 status=na、reason。
- 清理恢复用 `closure/cleanup` 的 status=done、summary；没有清理事项用 status=na、reason。外部残留继续如实记录。合并和上线与需求完成独立，不强制已经上线。

```xml
<closure>
  <documents><document><file>.agent-workbench/system/系统设计.md</file><status>synced</status></document></documents>
  <planning><status>recorded</status><file>.agent-workbench/requirements/进行中/v1-版本规划.md</file></planning>
  <cleanup><status>done</status><summary>已关闭本任务实例、恢复设置；保留测试数据，无外部残留。</summary></cleanup>
</closure>
```

检查能证明记录一致、引用文件存在且未变化，不自动判断测试是否真实执行或系统设计语义正确；这些仍由执行与审核负责。
