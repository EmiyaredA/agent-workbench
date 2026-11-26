## 采用参考 API 契约时

- 服务的 `desc/api.api` 是 HTTP 接口入口；多服务共享契约规则只保留一份，其他服务写特例与相对链接。接口契约描述协议，现行业务规则仍归系统设计。
- 契约先行：改 `.api` → 服务目录执行 `make api` → 实现 logic；`routes.go`、`internal/types/`、`desc/api.json` 不手改。新接口未实现时明确返回 `bizerr.NotImplemented`（501000），不返回空 200。
- 参考错误体为 `{code, message, ref_code}`：`ref_code` 是六位 HTTP 状态码×1000＋序号，`code` 对应消息 ID 首段；`Accept-Language` 的 `en*` 返回英文，其余中文。缺省参数错误 400000，能定位字段时为 FieldInvalid（400001），不暴露规则或内部细节。
- 使用 `validate:"reason,max=N"` 的原因字段先去首尾空白，落库同样去空白；全空返回“请填写原因”；文字长度按字符而非字节计，超过上限返回统一“字段太长”。枚举 `oneof` 与 domain 的 `String()` 一致，字段行尾中文注释列全含义，分页显式 default/max。
- 主 `.api` 只放 import、server、service、doc、handler、路由；领域 `.api` 只放请求／响应类型。跨领域共享类型由用方 import 所属领域文件，不复制；管理员专用字段不进入用户 DTO。
- 管理端 prefix `/api/admin`、group `admin/<领域>`，其他 prefix `/api`；同领域中间件相同追加到已有块，不同链拆块但保持 group。管理员路由同时挂身份和管理员校验，未知身份或角色拒绝访问。手工 health 等路由块不顺手调整。
- `SuperMiddleware` 不是模板自带能力；确有超管角色才实现并挂载，否则只用管理员中间件。新增中间件先在服务 `internal/middleware/` 建实际共享实现的类型别名，再生成，避免留下自动生成的放行空壳。
- 参考签名方案的新 `/api` 路由默认验签；仅 multipart、第三方回调、健康检查等明确列出原因的路由豁免。回调按提供方方案验签；签名失败、过期、nonce 重放统一同一 403，细分原因仅进服务日志，签名不充当授权。
- 请求体默认上限 1 MB，仅 multipart 分组放宽；手写 multipart、支付回调 handler 再用 `http.MaxBytesReader` 限制，超限返回 413／本地化 PayloadTooLarge（413000）。手写例外限于 multipart、文件下载、原始回调、流式转发；其他 handler 仅解析、校验、调用 logic 和写响应。
- 挂幂等中间件的接口要求 UUID v4 `Idempotency-Key`，在 `@doc` 声明。同用户同键返回首次结果，不再执行；同键不同体 409，缺键 400；日志仅记前八位。金额写操作必须声明幂等范围。
- `make api` 使用项目 tpls 生成并按实际 Makefile 清理多余入口／配置；已有 handler、logic、middleware 可能跳过，改模板后需明确重建受影响产物。参考生成器的 map 提示结合退出码与产物判断，不凭提示文字认定失败。
- 删除接口先检索路径、函数、页面、组件、契约、测试和运维调用方，对外接口删除先获得授权；再删契约及独占类型，生成并核对 diff，再删孤立 handler／logic／测试与无人调用的方法，同步前端 API、词条和文档。不保留两套废弃说明；删接口不等于删表，删表另走迁移。
- 删除后运行格式检查、构建、vet、受影响 Go 测试；前端改动补类型检查。每组相关接口变更清楚记录原因，只提交本任务文件，遵循当前会话授权。
