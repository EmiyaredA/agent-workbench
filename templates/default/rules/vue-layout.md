## 采用参考 Vue 控制台布局时

- 参考组合为 Vue 3.5、TypeScript strict、Vite、Tailwind 4、Pinia、vue-router、vue-i18n、axios 和 lucide-vue-next；这是参考项目事实，不是替换现有依赖的要求。只复用实际安装的能力，不另引 UI 组件体系。
- 参考项目用 pnpm 并保留锁文件。前端改动验证 typecheck、lint（包含项目已有字体检查）、Vitest 和 build；现有项目使用不同工具时沿用真实命令，不生成空脚本凑检查。
- 开发服务代理目标以实际后端端口和 `VITE_DEV_PROXY_TARGET` 为准；参考值为前端 3000／后端 8888，不认定端口必然空闲。Go embed 的 dist 必须先通过服务 `make web` 或项目明确的前端构建入口生成，dist 不提交（可保留 .gitkeep）。
- 领域 API 与 DTO 放 `src/api/<领域>.ts`，只用唯一 client；枚举、locale、theme 集中在 config；i18n 中文为键来源，英文结构一致；Pinia 分离 auth、toast、theme；纯格式化、金额和清洗函数沿用已有 lib。
- 新页面先补领域 API 类型与函数，再补中英文词条、视图和路由 `meta.titleKey`；管理员页声明 admin 条件，菜单同步访问条件。失败走已有 toast，展示用统一金额、时间与枚举工具，最终跑完整前端检查。
- 参考壳包含 health、邮箱验证码、登录退出、个人信息及管理员 settings 接口；这些是接入前待核对的既有契约，不假定新项目已提供。参考角色值为普通用户 10、管理员 100，已有项目不因此改角色取值。
- 参考 settings 页是按单键保存的占位实现；真实服务若提供 GroupView，应按分组的 label、hint、默认值、secret_hint 和整组保存接入。密字段只显示 configured，不回传明文；不能把模板占位当作已完成业务界面。
