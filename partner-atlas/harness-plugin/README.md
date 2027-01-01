# 伙伴星图 Mini · xRunS Harness 原生插件

这是 Harness 组合包，供运行中的 xRunS Harness 安装。它贡献一个原生会话入口、十个原生 Agent 业务工具和两种会话尾部业务卡片。宿主继续管理导航、Agent 会话、模型、工具调度和取消；插件只调用星图业务 API。

## 安装

1. 在星图 Mini 本地或测试服务中启动 Node 24 服务。默认地址为 `http://127.0.0.1:3030`，使用独立 SQLite 和虚构数据。
2. 在 Harness 插件页选择「添加插件」，输入此包的绝对目录，或输入以 `file:` 开头的本机 `.tgz` 路径。Host 会先检查包清单再安装。
3. 在插件详情中启用 `@xruns/harness-partner-atlas`，确认其 `xruns-partner-atlas` 组件启用。
4. 打开普通 Harness 会话，使用宿主侧栏中的「伙伴星图」原生页面入口。页面直接承载现有星图网页。
5. 首次使用，点「开始授权」，在新窗口登录星图并本人批准 `atlas.read`、`atlas.draft.create`；回到插件面板点「检查授权」。
6. 在原生会话中可查询伙伴、商机、项目和本人/团队任务，或创建私有跟进草稿。正式跟进和任务只由真人在星图网页确认。
7. 停用或卸载前，在插件面板先「撤销连接」。卸载不会替用户撤销星图服务端的已授权凭证。

在仓库根目录可生成 Host 支持的包：

```sh
npm pack ./partner-atlas/harness-plugin --pack-destination ./partner-atlas/dist
```

用 Harness 安装生成的 `.tgz` 时，选择 `file:/absolute/path/xruns-harness-partner-atlas-<version>.tgz`。开发者可以从包目录路径安装，以便本地验证；分发时使用 `.tgz`。

## 安全边界

- 首次授权在星图网页由真人登录和批准，不能由 Agent 完成；Agent 工具集中没有确认操作。
- 授权申请标签为 `DSH`，仅申请 `atlas.read` 与 `atlas.draft.create`。星图按批准账号、scope 和每次实时业务权限检查过滤数据。
- 插件从 Harness `xrunsIdentity` 取得当前 Agent/Client 对应的已认证 `userId` 与 `tenantId`。网页表单不能声明这两个值；插件拒绝没有有效 Harness owner 的工具或 Client 请求。
- DSH access token 保存在 Harness `ctx.credentials` 的插件专属持久记录，并按 Harness 用户与租户隔离。token 不进入模型结果、浏览器 iframe、普通配置或日志。
- Agent API 只发 `Authorization: Bearer`，不共享星图 Cookie、账号密码、Host cookie 或模型配置。
- API 地址默认为 loopback；公网地址必须 HTTPS。模型不能改变服务端地址。
- 草稿只返回 pending ID 和真人确认链接，确认 API 不注册成 Agent 工具。

Harness 原生工具采用 `ctx.tools.register(defineTool(...))`；应用入口采用 `sidebar.panellist`，页面由 `main` slot 承载。主体业务页面仍由 `partner-atlas/server.mjs` 提供。

## 原生会话业务卡片

- `atlas_my_tasks` 成功回执会在该轮回答下方生成个人待办卡片。卡片刷新时通过 `/partner-atlas` 的 `my-tasks` RPC 重新读取当前账号真实任务，并提供打开星图入口。
- `atlas_create_followup_draft` 成功回执会生成草稿卡片。卡片通过 `draft-status` RPC 重新读取当前授权用户的草稿状态；待确认时提供打开 `/app/draft/{id}` 的入口，确认或放弃后显示实时状态。
- 卡片只从插件事件解析成功工具结果与真实业务 ID，不读取模型自然语言内容。历史会话卡片在挂载、窗口恢复焦点、Host 身份代际变化和每 30 秒复核连接与业务状态；授权失效或撤销时不显示缓存业务明细。
- Agent 仍只有读取和创建私有待确认草稿的权限。正式写入只能由真人在星图页面确认。
