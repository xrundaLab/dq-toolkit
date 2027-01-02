# 伙伴星图 Mini · xRunS Harness 原生插件

这是 Harness 组合包，提供侧栏入口、11 个业务工具和两类原生会话尾卡。宿主继续管理导航、会话、模型和工具调度。

## 会话尾卡

在完成的轮次中，`atlas_my_tasks` 显示当前本人未完成的待办（最多列出五条）；`atlas_create_followup_draft` 和 `atlas_read_followup_draft` 显示草稿及查看入口。打开页面不会提交确认。重新打开历史会话时按当前授权读取，不使用旧回执中的业务正文或跳转地址。若热加载后网页身份待核验，先打开侧栏伙伴星图再返回重试。

事件定义的 `kind`、`buildLocationData` 的 `key` 和尾卡读取键必须一致。普通轮次返回 `null`，不能发布空卡。用 `node --test test/*.test.mjs` 检查投影及授权；仍需在真实宿主验证界面。

## 安装

1. 在星图 Mini 本地或测试服务中启动 Node 24 服务。默认地址为 `http://127.0.0.1:3030`，使用独立 SQLite 和虚构数据。
2. 在 Harness 插件页选择「添加插件」，输入此包的绝对目录，或输入以 `file:` 开头的本机 `.tgz` 路径。Host 会先检查包清单再安装。
3. 在插件详情中启用 `@xruns/harness-partner-atlas`，确认其 `xruns-partner-atlas` 组件启用。
4. 打开普通 Harness 会话，使用宿主侧栏中的「伙伴星图」原生页面入口。页面直接承载现有星图网页。
5. 首次使用，点「开始授权」，在新窗口登录星图并本人批准 `atlas.read`、`atlas.draft.create`；回到插件面板点「检查授权」。
6. 在原生会话中可查询伙伴、商机、项目和本人/团队任务，或创建私有跟进草稿。正式跟进和任务只由真人在星图网页确认。
7. 停用或卸载前，在插件面板先「撤销连接」。卸载不会替用户撤销星图服务端的已授权凭证。

### 业务服务与插件版本同步

插件 `.tgz` 只包含 Harness 侧栏、授权界面和原生会话卡；伙伴星图网页与业务 API 由 `partner-atlas/server.mjs` 提供。每个候选版需成对使用相同版本号：更新业务代码后重启本机服务，再安装同版本插件包。设置页会显示业务服务版本，页面 `<meta name="partner-atlas-version">`、服务 `/api/version` 和插件包 `package.json` 应一致。若版本不一致，先按该候选包附带的服务代码更新并重启，再安装插件，避免旧进程继续返回旧 API 字段。

内网试用插件默认连接 `https://kikisunny-atlas.labs.xrunda.com`；研发本机可在插件配置中覆盖为 `http://127.0.0.1:3030`。`baseUrl` 应是星图根地址，不含 `/app` 或 API 路径。插件只保存连接地址，不包含账号密码或授权令牌。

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
- API 地址默认为团队内网试用 HTTPS 根地址；本机研发可由安装者覆盖为 loopback。非 loopback 地址必须 HTTPS。模型不能改变服务端地址。
- 创建草稿返回待确认编号和真人确认链接。读取草稿只返回编号、状态、伙伴名称和任务标题；确认 API 不注册成 Agent 工具。

Harness 原生工具采用 `ctx.tools.register(defineTool(...))`；应用入口采用 `sidebar.panellist`，页面由 `main` slot 承载。主体业务页面仍由 `partner-atlas/server.mjs` 提供。
