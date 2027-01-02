# 伙伴星图 Mini · Partner Atlas

独立运行的小团队客户跟进与协作工具。V0.1 首轮实现客户、联系人、标签、商机、跟进来源、协作者角色、个人/团队工作台和组织共享摘要。业务服务、session、SQLite 文件和备份都与银河 Mall 分开。

## 本地启动

需要 Node.js 24 或更高版本（使用内置 `node:sqlite`），不需要安装 npm 依赖。服务默认只绑定 `127.0.0.1`：

```sh
cd partner-atlas
npm test
npm start
```

打开 <http://127.0.0.1:3030>。默认数据文件为 `partner-atlas/data/partner-atlas.sqlite`，可用 `ATLAS_DB=/absolute/path/file.sqlite` 指定。数据目录已加入 git ignore。

### 虚构验收账号

| 账号 | 角色 | 密码 |
| --- | --- | --- |
| a | Alex，客户负责人 | `atlas-demo-2026` |
| b | Bailey，协作者 | `atlas-demo-2026` |
| c | Casey，同组织无关成员 | `atlas-demo-2026` |

首次非 production 启动时自动创建三账号，且本地 `a` 账号为开发管理员。production 不创建 Demo 用户；首次建号使用 Coolify secrets 中的 `ATLAS_BOOTSTRAP_LOGIN` 和至少 10 位 `ATLAS_BOOTSTRAP_PASSWORD`，该账号自动成为管理员并必须首次改密。管理员可在设置页创建普通成员，初始密码为该成员的登录邮箱，成员首次登录必须改密；改密后的密码至少 10 位；不提供公开注册。只用于本地演示的密码不能部署到真实服务。

容器部署适配、单个内部试用环境、备份恢复、账号初始化和服务地址配置见 [V0.4.6 内部试用执行清单](docs/v0.4.6-internal-trial.md)。Coolify 从此目录读取 [Dockerfile](Dockerfile)；容器内仅监听应用网络，公网流量由 Coolify HTTPS 反向代理转发。

## 独立验收步骤

1. 用 A 登录，新建虚构客户“北岸样例社”，添加联系人“林样例”、标签“试点”和下一步“安排需求访谈”。新建商机“试点询价”，确认阶段仍是“询价”。
2. 在客户页将账号 B 作为 `editor` 协作者加入。B 登出后登录，打开该客户。
3. A 粘贴虚构跟进“需要交互原型”，设为客户团队可见，来源“虚构会谈纪要”，指派任务给 B（演示账号 B 的 ID 为 2），确认写入。重复确认应返回相同跟进/任务 ID；自动化测试也会用相同 key 和不同 payload 检查幂等冲突。
4. B 在个人工作台提交结果。A 在团队工作台和客户时间线看见同一任务 ID 及结果。
5. A 再保存私有跟进“虚构内部预算草案”。B 不得在详情中看见。A 发布组织摘要“北岸样例社正在评估交互试点”；C 可以在“组织摘要”里看见摘要，但客户列表、详情、任务和受限计数不显示该客户。
6. A 撤销 B 的协作权限。用 B 原浏览器会话再次请求客户详情与任务写入，应分别得到 404。B 对无关工作区身份仍可保持登录。
7. 停止服务后复制 SQLite 文件做本机备份；可通过设置 `ATLAS_DB` 指向备份副本进行恢复检查。自动化测试覆盖重启持久化和副本恢复。

## V0.2 研发与验收交接

最新实现范围、回归覆盖、运行保障及 WorkBuddy 复验边界见 [V0.2 MVP 收口交接](docs/v0.2-mvp-closeout.md)。Agent API 字段与错误语义见 [Agent API V1 contract](docs/agent-api-v1.md)。

## V0.3 xRunS Harness 原生插件

原生组合包源码、安装步骤、Host 身份授权、业务 API、Agent 工具定义、脱敏样例及验证边界见 [Harness 原生插件接入说明](docs/harness-plugin-v0.3.md)。可安装包目录为 `harness-plugin/`；Host 侧保留其原生导航和模型/Agent 会话，星图网页继续由本业务服务提供。

## Agent 草稿接口

- `GET /api/atlas/v1/permissions` 列出只有 `atlas.read`、`atlas.draft.create` 两个 `own` scope。`POST /api/atlas/v1/device/request` 发起授权；浏览器登录后打开返回的 `verification_uri` 并批准，WorkBuddy 用 `device/poll` 交换一次性凭证，再经 `device/activate` 激活。token 只以 hash 存 SQLite；客户端凭证放本机 Keychain。
- `GET /api/atlas/v1/connection` 只回身份、scope、宿主与过期时间。`POST /api/atlas/v1/revoke` 撤销当前 Agent 凭证，后续请求返回 401；该路由不需要业务 scope。
- Agent 查询走 `/api/atlas/v1/customers`、`/customers/:id` 和 `/tasks?view=personal|team`。服务端按已授权 actor 的 owner/member 关系过滤搜索、总数、详情和任务；私密备注只返回给作者。
- `POST /api/atlas/v1/drafts` 接受 `partner-atlas.draft.v1`，从凭证推导 owner，Agent 创建的草稿只有 owner 可见；同 actor/operation/request_key 同参数返回原 `draft_id`，改参数返回 409。`GET /api/atlas/v1/drafts/:id` 仅可读取本人草稿。
- 网页会话可用 `GET /api/drafts?status=pending_confirmation` 列表、`GET/PATCH/DELETE /api/drafts/:id` 重新打开、修订或放弃。正式确认 `POST /api/drafts/:id/confirm` 只接受网页登录会话，Agent token 返回 403；确认事务分别写 team followup、私密备注 `N-…`、来源与可选任务。重复 request key 返回同一批 ID，冲突为 409。

WorkBuddy Skill 源码和真实宿主验收步骤见 [skills/partner-atlas/README.md](../skills/partner-atlas/README.md)。宿主安装、真实浏览器批准和 Keychain 读取仍须独立验收。

## 最小运行保障

- Cookie 为 HttpOnly、SameSite=None、Secure，以支持 Harness 嵌入视图；浏览器写请求校验同源 Origin。Agent Bearer 独立鉴权，不读取网页 Cookie。
- 远端试用必须在 TLS 反向代理后运行，配置 `NODE_ENV=production`、`ATLAS_PUBLIC_URL=https://...` 和持久卷中的 `ATLAS_DB=/data/partner-atlas.sqlite`。本机默认绑定 loopback；容器使用 `ATLAS_HOST=0.0.0.0`，且端口只接入 Coolify 私网代理。
- 用户在网页可修改密码，至少 10 位；改密撤销同账号的其他会话。账号初始创建由环境变量完成。关键授权/撤权、密码及协作者更改写入 `security_audit`，业务事件保留 actor 和时间。
- 备份使用 SQLite 在线快照并运行完整性检查：先停止服务，然后 `node backup.mjs /secure/backup/partner-atlas-YYYYMMDD.sqlite`。恢复时先停止服务，把备份复制到 `ATLAS_DB` 指向的位置，再启动并登录回读。备份盘加密与留存由部署运维配置。
- Agent API 详见 [agent-api-v1.md](docs/agent-api-v1.md)。

## 测试范围和限制

`npm test` 用虚构账号、临时 SQLite 文件和真实 HTTP 请求验证客户创建、角色权限、待确认草稿、原子幂等写入、询价不自动升级、两种工作台共用任务 ID、私有备注、组织摘要隔离、撤权后旧会话、重启和备份恢复。

首轮是回环地址本地原型。当前实现为本地 MVP，未完成公网 TLS 反代配置或真实账号运营；WorkBuddy 原生 Host/Keychain 未在此环境实测。不要将本地 Demo 数据或固定演示密码暴露到网络。
