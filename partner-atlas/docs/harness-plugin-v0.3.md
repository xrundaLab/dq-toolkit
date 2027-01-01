# V0.3 Harness 原生插件接入说明

## 目标和真实扩展依据

插件保留在 `partner-atlas/` 业务服务边界内，不改 `xruns-harness` 宿主源码。实现遵循当前 Harness 分支 `xruns-harness` 的插件契约：组合包 `package.json` 的 `dsh.bundle.patch`、`apply(ctx)`、Cordis 生命周期、`ctx.tools.register(defineTool(...))`、Client bundle 以及 `main` / `sidebar.panellist` slots。伙伴星图使用宿主左侧导航打开业务主面板。

首先核对了真实业务插件仓库 [xruns-harness-plugins](https://github.com/xrundaLab/xruns-harness-plugins)：润思模板来自 `packages/creator`，侧栏入口通过 `sidebar.panellist` 注册并在 `main` slot 承载页面；企业会话助手来自 `packages/knowledge`，通过 `main` 和 `sidebar.panellist` 承载原生面板，并为交互授权单独使用 input dock。它们的包 README 也要求声明 DSH 兼容范围、依赖登录插件身份服务，并区分业务数据服务与 Harness 工作区/会话。伙伴星图照此使用 `main` + 侧栏导航，授权使用自己的 Client RPC 端点与星图设备流，不读取其 DOM、样式或组件。

另对照这台机器正在运行且 Host operation log 已标记 `applied` 的 `xruns-workbench-native` V0.3 原生插件，复用的只有已验证的 Harness `connection.rpc` 与 owner Peer 校验边界；没有复制其虚构业务数据、Agent Loop 或模型适配器。DSH grant 存进 Host `ctx.credentials` 插件私有记录，按认证用户与租户隔离。

上游扩展依据：

- [第一个 Harness 插件](https://github.com/xrundaLab/xruns-harness/blob/xruns-harness/docs/user/develop/basic/index.zh.md)
- [原生工具注册](https://github.com/xrundaLab/xruns-harness/blob/xruns-harness/docs/user/develop/basic/tool.zh.md)
- [UI 插件实践](https://github.com/xrundaLab/xruns-harness/blob/xruns-harness/packages/preset/agent-preset/skills/dsh-doc/references/ui-plugin.md)
- [插件包安装机制](https://github.com/xrundaLab/xruns-harness/blob/xruns-harness/docs/user/develop/basic/publish.zh.md)
- [Host 凭据记录](https://github.com/xrundaLab/xruns-harness/blob/xruns-harness/packages/credentials/credentials/README.zh.md)
- [Host 授权 flow 契约](https://github.com/xrundaLab/xruns-harness/blob/xruns-harness/packages/credentials/authorization/README.zh.md)
- [润思模板插件包](https://github.com/xrundaLab/xruns-harness-plugins/tree/214706498a392dfe37925bb7d9fef408b3c9001e/packages/creator)
- [企业会话助手插件包](https://github.com/xrundaLab/xruns-harness-plugins/tree/214706498a392dfe37925bb7d9fef408b3c9001e/packages/knowledge)

## 安装、启用、打开和卸载

插件包目录为 `partner-atlas/harness-plugin/`。先运行星图 Node 24 服务；未配置时地址是 `http://127.0.0.1:3030`。需要切换服务时，安装前编辑 `cordis.patch.yml` 中的 `baseUrl`：本地只接受回环 HTTP；非本机服务要求 HTTPS。

真实 Host 安装步骤：

1. 在 Harness 的「插件」页点「添加插件」，输入本目录的绝对路径，或输入包管理器生成的 `.tgz` 绝对 `file:` 路径。
2. 核对 Host 读出的组合包标识及版本，再安装。
3. 在插件详情启用组合包和 `xruns-partner-atlas` 插件行。
4. 开普通原生会话，左侧侧栏出现「伙伴星图」。点击后，Harness 的 `main` slot 承载星图业务页面根路由（登录后进入 `/app/home`）；导航、会话和模型仍由 Harness 管理。
5. 插件先读取嵌入星图页面的当前登录账号，并以该账号作为授权目标。授权页同时显示当前网页登录账号、授权对象和 scope；两者相同时由本人批准。身份不符时服务端拒绝审批。授权完成后原生 Agent 工具可用。
6. 验证查询、草稿写入以及网页真人确认后任务 ID 和状态回查。
7. 先在星图入口撤权，再在 Harness 插件页停用或卸载。插件卸载不会替用户调用星图服务端撤权。

`npm pack ./partner-atlas/harness-plugin --pack-destination ./partner-atlas/dist` 生成可交给插件管理器安装的 `.tgz`。包源和 Harness 插件管理器是正式安装路径；本地 Node 测试或独立网页只能验证业务 adapter，不能称作原生 Host 验收。

## 授权和身份隔离

Harness Client `connection.rpc` 的 peer 必须是 Host 认证 owner。插件从 `ctx.xrunsIdentity.resolveSession(undefined, peer)` 得到 Client 当前主体；模型工具调用通过 `ctx.xrunsIdentity.sessionForModel(agent.session.id)` 解析当前 Agent 的主体。两条路径都即时检查 `sessionIsActive`。请求中没有 browser-supplied `userId`、租户或 session 参数。没有这项宿主认证上下文时，授权和业务读取均拒绝。

网页登录身份由星图 iframe 在认证成功、退出及同源其他标签页账号变更时同步给 Host；Host 校验消息来源为配置的星图源和实际 iframe。此身份只作为授权目标提示，服务端还会核对该 ID 是否为有效账号，并在审批时以 HttpOnly Cookie 对应的实际登录 actor 做精确匹配。不能靠前端传值批准另一个账号。连接后的每次 Agent 工具调用都会比较 Host 当前用户的 DSH 凭证与最近报告的星图网页登录身份；不一致或网页未登录时阻止业务读取和草稿创建，并在面板引导重新连接。

Client 面板发起星图设备授权，申请 harness `DSH`、`atlas.read` 和 `atlas.draft.create`，有效期一天。服务端契约使用结构化 scope：`{"module":"atlas","actions":["read"],"range":"own"}` 与 `{"module":"atlas","actions":["draft.create"],"range":"own"}`。device code 和 proof 仅在 Host 进程内存与被授权的 Host Client 之间暂存；前端打开星图返回的完整审批 URL。访问 token 只在授权页本人批准并由 Host 换取后写入 `ctx.credentials`。存储 key 由插件名及 Harness 用户、租户的 SHA-256 片段组成，不同主体拿到不同记录。

每次 Agent 业务操作都从 Host credential store 取 token，向星图服务发送 Bearer，并由星图服务按批准的星图账号、scope、实时 owner/协作者关系过滤。插件从不向请求加网页 Cookie。撤权调用 `/revoke` 并删除 Host 凭据。插件停用/卸载前请先撤权。

## 原生会话业务卡片（V0.4）

客户端注册 `ctx.uiConversation.events.register` 事件定义，从成功的 `atlas_my_tasks` 和 `atlas_create_followup_draft` 工具回执中提取结构化业务对象，并由 `conversation.chat.turnTail` slot 在该轮回答下方承载卡片。卡片不解析或复述模型自然语言。任务列表来自 Agent 工具真实结果；草稿卡片使用服务端创建返回的真实 draft ID、pending 状态和星图入口。

历史会话卡片在挂载、Host 窗口恢复焦点、连接身份 generation 改变及每 30 秒重新核验：个人待办卡片走 `/partner-atlas` `my-tasks`；草稿卡片走 `/partner-atlas` `draft-status`，后者仅接受 `{draft_id}`，通过现有 `atlas.read` token 读取当前授权人自己的 `GET /drafts/:id`，回传实际状态及最小摘要。授权撤销、账号切换、对象不可见或服务不可用时，卡片清除缓存业务值并提示重新打开星图检查连接。待确认草稿跳转到星图真人确认页；卡片自身不提供确认写入能力。

本轮只新增 `draft-status` Host RPC 作为历史草稿卡片的实时校验入口，不新增权限 scope 或 Agent 写入工具。`my-tasks` 沿用 V0.5 既有实现。

## 原生业务工具

| Harness 工具 | 星图业务接口 | 权限/结果 |
|---|---|---|
| `atlas_connection_status` | `GET /connection` | 只返回连接状态、授权账号、scope 和失效时间，不返回 token |
| `atlas_search_partners` | `GET /customers?q=` | 伙伴搜索，服务端隐私过滤 |
| `atlas_partner_detail` | `GET /customers/:id` | 可见伙伴、关联业务及 Timeline |
| `atlas_search_opportunities` | `GET /opportunities?q=` | 商机列表 |
| `atlas_opportunity_detail` | `GET /opportunities/:id` | 商机及商务状态 |
| `atlas_search_projects` | `GET /projects?q=` | 项目列表 |
| `atlas_project_detail` | `GET /projects/:id` | 项目、来源商机及 Timeline |
| `atlas_my_tasks` | `GET /tasks?view=personal` | 本人待办；重复查询回读完成状态和结果 |
| `atlas_team_tasks` | `GET /tasks?view=team` | 当前用户有权查看的团队任务 |
| `atlas_create_followup_draft` | `POST /drafts` | 创建私有待确认草稿，返回 draft ID、确认 URL 和 `formal_written=false` |

没有 `atlas_confirm_*` 工具。Agent 草稿中的人员歧义、相对日期、重名等 marker 与原始内容沿用 API 协议；网页登录者在结构化编辑页澄清、保存和确认。真人确认后，Agent 通过 `atlas_my_tasks` 或 `atlas_team_tasks` 读取实际任务 ID、状态和结果。

## 星图 Agent API 契约

基础地址由管理员设置，例如 `http://127.0.0.1:3030/api/atlas/v1`。数据接口均只使用 `Authorization: Bearer <access_token>`，不需 Cookie。

授权生命周期：

1. `POST /device/request`：body 为 `{"harness":"DSH","scopes":[{"module":"atlas","actions":["read"],"range":"own"},{"module":"atlas","actions":["draft.create"],"range":"own"}],"activate":true,"credential_ttl_ms":86400000}`。响应返回 device_code、client_proof 和 `verification_uri`；前两者只由 Host 保存在内存。
2. Host 同时传入 `expected_user_id` 作为授权对象。本人登录星图并批准 `verification_uri`；页面显示当前账号、授权对象、Harness 与 scope。两账号不符时服务端拒绝，返回 `409 authorization_identity_mismatch`。
3. Host `POST /device/poll` 用 device_code/client_proof 兑换一次 Bearer。
4. Host `POST /device/activate` 激活；随后 `GET /connection` 回读已授权用户、scope 和到期时间。
5. `POST /revoke` 使旧 token 即时失效；Host 删除自身 credential record。

| 错误 | 含义 | Host 处理 |
|---|---|---|
| 400 | 请求格式、schema 或参数错误 | 返回可读错误，修正参数后重试 |
| 401 | token 缺失、过期或已撤销 | 停止读取，要求重新授权 |
| 403 | 缺 scope 或 Agent 试图真人专属确认 | 显示权限边界，不重试绕过 |
| 404 | 对象不存在或当前不可见 | 不推断受限对象存在 |
| 409 | 草稿 request key/revision 冲突，或授权对象与实际网页登录账号不符 | 草稿冲突回读后由真人处理；授权不符时切到目标账号重新发起 |

## 网页身份与草稿发现

- DSH 凭证 key 由 Harness `userId` 和 `tenantId` 稳定派生。同一 Harness 身份的新会话读取同一 `ctx.credentials` 记录，不需要再次授权；换 Harness 身份则没有该凭证。
- 星图 iframe 报告当前业务账号后，Host 面板显示 Agent 授权账号与网页账号；切换或退出账号时重核连接。Agent 工具在服务端 token 校验之外，还会在 Host 内拦截身份不一致。
- `atlas_create_followup_draft` 返回服务端草稿 ID、pending 状态和可打开 URL。草稿 owner 是设备授权时由星图服务端批准的账号。
- 工具参数支持 `visibility=private`；这种草稿会将正文写入 `private_note`，不会把个人内容误放进正式跟进字段。单独私密备注可通过 `private_note` 参数提交。Agent 仍不能执行确认。
- 星图网页 `/api/drafts?status=pending_confirmation` 只返回当前网页登录者自己的草稿；经营概览显示待确认数量和草稿打开入口。主页面恢复焦点时重新读取列表。相同业务身份可打开并通过结构化编辑页修改、保存、真人确认或放弃。

### 脱敏草稿样例

```json
{
  "schema": "partner-atlas.draft.v1",
  "request_key": "dsh-demo-session-tool-01",
  "customer": { "name": "虚构样例伙伴", "stage": "inquiry" },
  "followup": { "body": "准备虚构产品演示", "visibility": "team", "source": { "kind": "conversation", "label": "Harness 会话" } },
  "private_note": null,
  "todo": { "title": "准备演示", "assignee_hint": "小林", "due_hint": "下周五", "due_at": null },
  "needs_confirmation": [
    { "field": "todo.assignee", "reason": "display_name_ambiguous", "raw": "小林" },
    { "field": "todo.due_at", "reason": "relative_date", "raw": "下周五" }
  ]
}
```

该请求只创建 owner 私有 pending 草稿。客户端不传 `assignee_id`、宿主身份或 Cookie；可把搜索结果中的伙伴/商机 ID 放入草稿作为建议关联，星图网页确认时仍由真人校验并选择真实授权范围内的业务记录和协作者。

## 回查和运行状态

- 连接：面板刷新通过 `GET /connection` 检查；不会显示或返回 Bearer。
- Agent 任务：`GET /tasks?view=personal|team`。完成后的状态以再次查询返回的 status/result 为准。
- 草稿：`POST /drafts` 返回 `id`、`revision`、`status=pending_confirmation`、确认 URL。正式写入以网页确认结果为准；重复 request key 复用原 draft ID。
- 服务端撤权：`POST /revoke` 后旧 token 的所有 Agent 请求应为 401；新的 Host 身份使用不同的 Host 凭据记录。
- 为支持跨站 iframe 内的真人网页登录，业务 session cookie 使用 `HttpOnly; SameSite=None; Secure`。所有状态变更仍要求同源 `Origin`，跨来源及缺失 Origin 的写请求拒绝；Cookie 仅服务网页交互，不会进入 Harness Client RPC 或 Agent API 请求。

## 当前验证边界

适配层自动化只模拟 Harness context，不是 Harness 实机证据。必须单独记录真实 Host 包安装、Enable、侧栏 main panel、原生工具调用、授权、人工确认、状态回查、撤权及 uninstall。未测内容不能以 Web Demo 代替。
