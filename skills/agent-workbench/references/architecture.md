# 架构版本

架构用于解释实现，不会自动作为 AGENTS.md / RULES 注入。先读项目入口和源码，再整理图；生成和导入不执行被扫描项目的代码。

1. 用 `architecture --action list` 查看当前版本和待处理请求，按需 `--action read --version <ID>` 读取旧版本。
2. 从 [XML 模板](../assets/architecture/version.xml) 建立版本；有生成请求时填其 requestId。保持已有对象 ID，便于版本对比。
3. `architecture --action verify --input <版本.xml>` 校验，修复具体错误后再 `--action import --input <版本.xml>`。导入只增加候选；用户在看板核对并采用，旧版本保留。

命令沿用 Skill 的 `--project <项目ID或目录>` 和 `--data`。源码更新后生成新版本，不改历史快照；`--action status --version <ID>` 检查已引用文件是否变化。

## XML 字段

- architecture：title、description、requestId（可选）、rootGraphId、graphs / graph。
- graph：id、title、kind、direction、nodes / node、edges / edge。kind 可用 component、runtime、dependency、data、state、deployment、structure、flow、sequence；direction 为 DOWN 或 RIGHT。
- 泳道图可补 graph.lanes / lane，每条含 id、title（最多 80 字）、description（最多 200 字），按声明顺序形成责任泳道；最多 12 条。direction=RIGHT 表示横向责任带、活动从左到右，DOWN 保留纵向责任列。泳道只是职责分组，不等同独立部署进程。每个节点必须补 laneId 和整数 step（1–200，从上到下的流程步骤），同一 laneId / step / slot 仅允许一个节点；slot 为 0–9 的支路排布位置（默认 0），用于同阶段的分支，避免用全局序号拉出大片空白；step 是说明顺序，不是运行耗时。省略 lanes 时继续使用原普通节点布局。
- 横向泳道可声明 stages / stage（step、title）作阶段标题；节点 shape 可为 activity（圆角矩形）、decision（菱形）、start / end（开始／结束圆形）。活动按动词命名，开始无入边、结束无出边，判断至少两个带不同条件的出口；数据对象放入线路标签或说明，不能替代控制流活动。形状声明后要求图中存在开始和结束。
- node：id、title、description、document、snippets / snippet；可补 files / file、childGraphId。documentFile 可引用项目内文档，导入时保存其快照。
- edge：与节点共用文档和片段字段，另含 from、to、evidence（static / traced / inferred）、annotations / annotation。annotation 也有 id、title、description、document 和 snippets。
- snippet：title（可选）、file、start、end。每段独立显示，使用项目根相对路径及 1 起始的闭区间行号，最多 200 行；每个对象至少关联一段。Markdown 放 CDATA。XML 不接受 DTD、自定义实体。

图上只放标题和简短描述；详细解释放 document。引用子图不会自动跳转，由用户点击进入。每个对象都关联真实源码；只有文档依据时明确标出，不能补造实现。静态依赖、源码追踪与推断使用对应 evidence，均不替代运行验证。

正式版本在项目 `.agent-workbench/architecture/`，包含 XML 输入、图示与代码快照、当前版本指针及生成请求。路径均相对项目，不绑定本机目录；临时扫描放项目允许的临时位置。CLI 无采用命令，采用由看板确认并自动留维护记录。

已有工坊报告可用 `architecture --action legacy --file docs/workshops-architecture.html` 转成候选版本。该适配器只读取已知内嵌数据，不运行 HTML；导入时重新核对源码，旧报告基线保留在描述中。

## 序列图

`kind=sequence` 使用 nodes 声明顶部参与方，顺序就是从左到右的位置；节点可补 participantType（service/actor/database，默认 service）。edges 表示消息，需提供唯一正整数 order（1–500）和 messageKind（call/return/async，默认 call）；from=to 表示自调用。请求为实线，返回为虚线，时间自上而下。每个参与方与消息继续要求说明和真实源码片段。

可补 fragments / fragment：id、kind（loop/opt/alt/par/ref）、title、start、end，范围引用消息 order。alt/par 还需 branches / branch（title、start、end），分支范围按顺序声明并覆盖片段首尾。片段可以完整嵌套，不能交叉。par 说明并发可能性，不把绘图行序当作线程调度保证；ref 说明另有详细子交互。序列图不同时声明 lanes。显示默认按宽度与可读字号定位顶部，滚动查看后续消息；“适应画布”和原生导出仍包含全图。
