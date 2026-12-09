# 文件看板

默认入口为 `board.html`：双击打开，Chrome／Edge 通过目录授权读取与写入，不启动 HTTP 服务。参考本机 write-notes-like-deepseek 的目录授权与单文件内嵌设计（检出 `8f3b404cf9fd8102f96561f390219877abf094a8`），未复制其看板源码。

## 结构

```text
board.html                 内嵌程序、样式、模板、依赖与许可证
browser/workspace.mjs      目录句柄、读取快照、落盘与恢复
browser/api.mjs            现有页面操作到本地核心的适配
src/store.mjs              原有约束、提案、版本与日志校验
src/cli.mjs                Agent 使用，无需服务
src/server.mjs             可选 HTTP 适配
```

浏览器通过 memfs 在内存中运行现有核心；fs、path、SHA-256 使用浏览器适配。界面与核心规则共用，避免另写一套约束审核逻辑。esbuild 只在生成 HTML 时使用。

## 项目列表

打开看板即自动读取固定相对目录 `.runtime/workbench/` 中的清单和 `board-data/<项目ID>.js` 阅读数据。已配置项目直接阅读正文与历史，无配置选择器或目录关联前置；多个列表在侧栏切换。底部“打开保存目录”链接指向当前看板旁的该固定目录。

`.runtime/workbench/projects.json` 与 CLI 共用，包含多个列表，每个列表有独立 `projects` 数组：

```json
{
  "version": 1,
  "activeListId": "work",
  "lists": [
    {"id": "work", "name": "工作项目", "projects": [
      {"id": "app", "name": "应用", "root": "/absolute/path/to/app", "referenceFiles": []}
    ]},
    {"id": "personal", "name": "个人项目", "projects": []}
  ],
  "global": null
}
```

`lists` 命令查看所有列表，`lists --select <列表ID>` 切换；`projects` 查看当前列表。登记加入当前列表，同一项目可出现在多个列表并共用历史。首次打开即可阅读生成数据；登记、编辑和审核写入时才按需确认目录访问。取消授权不报错，配置无效时保留当前列表。

浏览器的 `file://` 页面不能直接 fetch 本地 JSON，因此固定加载同目录下自动生成的 `projects.js` 只读投影。`projects.json` 仍是唯一编辑来源；登记、CLI 列表修改、页面保存、构建看板及 `npm start` 均同步投影。手工修改 JSON 后运行 `npm run sync:config`，再刷新看板。投影也位于被 Git 忽略的运行缓存中，不打包个人路径。每个项目另有独立阅读数据，包含已登记管理资料与该项目历史，不扫描整个源代码仓库，不跟随越界符号链接。构建、npm start、sync:config 和 CLI 写入更新读取数据；浏览器保存与恢复成功后也更新。读取数据标注生成时间，原始 Markdown 与历史记录仍是事实来源。

## 授权与保存

- 默认保存位置固定为当前仓库 `.runtime/workbench/`，底部链接可直接打开，不再让用户配置或关联工作台仓库。只读生成数据无需授权；实际保存时按浏览器要求确认缓存和目标项目目录访问。缓存选择框使用固定 picker ID 记住最近位置；浏览器未授权时不能由网页替用户预先授予文件写权限。登记列表保存在 Git 忽略的 `.runtime/workbench/projects.json`，与 CLI 共用；浏览器 IndexedDB 保存目录句柄和项目列表缓存；仓库缓存可用时，以磁盘配置为准。打开看板自动恢复有效授权，需确认的授权复用缓存句柄，不必重选路径。失效句柄互不影响，缓存失败明确提示。底部提供保存目录跳转、刷新与恢复保存，无额外顶栏或关联目录按钮。
- HTML 不包含个人项目正文；独立读取数据存放在忽略目录，分发包不包含个人缓存。只读取已登记资料、指定参考及相关证据，不扫描整个个人目录；读取有数量、大小、深度上限。
- 预览与保存仍核对正文 hash。实际保存前重读磁盘，任何差异均停止；页面内多个操作使用 Web Locks 协调。
- 写入前在工作台数据目录 `browser-transactions/` 保存操作意图、原 hash 和新内容，再写项目与历史，最后标记完成。CLI 检测到未完成操作会停止写入。
- 中断后点击“恢复保存”：已完成的文件跳过，未写入的继续；出现第三份内容则停止并提示文件，保留操作记录供核对。恢复不是覆盖外部修改。

文件模式没有操作系统级多文件原子事务；关闭页面或磁盘错误可能留下部分写入，因此保留恢复记录，只有全部落盘后才报告成功。浏览器内存中的处理不等于已经保存。

## 读取与边界

“刷新文件”重读已授权目录；不会将内存草稿自动覆盖到磁盘。Markdown、变更、维护、需求与架构使用现有数据格式。报告资源转换为本地 Blob，脚本仍在隔离 iframe 中运行，禁止网络访问。

浏览器不执行本机 Git，不读取进程状态，也不解析操作系统符号链接。Git 状态与 Skill 来源明确标为未核验；Skill 来源通过 `node skills/agent-workbench/scripts/workbench.mjs skills` 检查。Node CLI 的原有 Git 校验仍保留。

`npm run build:board` 生成文件；`npm start` 打开文件。`npm run serve` 保留开发调试服务。构建产物忽略 Git，分发包包含 HTML 及依赖许可。
