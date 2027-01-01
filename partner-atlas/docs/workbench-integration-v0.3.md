# 伙伴星图 Mini × 企业 Agent 工作台接入说明（V0.3）

状态：供企业 Agent 工作台真实联调使用；业务范围冻结。本文依据星图提交 `b2211b6`。

## 1. 应用入口与承载方式

- 正式 Harness 应用入口：左侧应用导航「伙伴星图」，插件包 `@xruns/harness-partner-atlas`，本轮插件版本 `0.3.1`。
- Harness 打开插件后由 `main` slot 承载星图网页；默认入口为星图服务的 `/app/home`。Harness 继续提供导航、会话、模型和 Agent 调度。工作台不需要嵌套或另建这些宿主界面。
- 本机联调默认业务地址：`http://127.0.0.1:3030`。远端部署地址必须使用 HTTPS。不要在 iframe 地址或工具参数中加入星图网页登录 Cookie。

## 2. Agent 连接与权限

星图服务 API 根路径为 `{ATLAS_BASE_URL}/api/atlas/v1`。调用使用：

```http
Authorization: Bearer <由星图授权流程签发的访问令牌>
Content-Type: application/json
```

工作台不得索取或转交用户密码、网页登录 Cookie，也不得将 Harness 登录身份直接当作星图业务身份。由用户在当前星图网页登录账号下完成授权，授权页显示授权对象。服务端核对实际网页登录 actor、授权账号、scope、token 撤销/过期及每次请求时的实时业务权限。授权范围为 `atlas.read` 与 `atlas.draft.create`，range `own`；Agent 不能正式确认草稿或直接写入正式跟进/任务。

如果工作台原生插件复用 Harness 授权，应将 token 放在宿主受保护的凭证存储中并绑定宿主主体；不得放入会话文本、模型上下文、日志或浏览器 URL。网页账号与授权账号不一致时停止调用并要求重新连接。工具接口不依赖网页 Cookie。

## 3. API 及业务定位

| 用途 | 请求 | 关键返回/行为 |
|---|---|---|
| 服务身份及可见工作区 | `GET /workspace` | 星图账号、待确认草稿入口及调用者任务摘要 |
| 搜索伙伴 | `GET /customers?q={关键词}` | 有权查看的伙伴及稳定 `id` |
| 伙伴详情 | `GET /customers/{id}` | 伙伴、已授权关联信息、Timeline；服务端过滤私密联系人/备注 |
| 搜索商机 | `GET /opportunities?q={关键词}` | 商机稳定 `id` 和商务阶段 |
| 商机详情 | `GET /opportunities/{id}` | 商机状态、合同/开票/回款摘要及关联信息 |
| 搜索项目 | `GET /projects?q={关键词}` | 项目稳定 `id` 和状态 |
| 项目详情 | `GET /projects/{id}` | 项目、来源商机与有权查看的关联资料 |
| 本人待办 | `GET /tasks?view=personal` | 当前账号受派任务；每条含真实 `id`、关联对象、`status`、`due_at`，完成后含 `result` |
| 可见团队任务（需授权） | `GET /tasks?view=team` | 当前用户有权查看的团队任务和执行结果 |
| 创建跟进草稿 | `POST /drafts` | 只创建私有待确认草稿，返回草稿 `id`、`revision`、状态、确认 URL 和 `formal_written:false` |

用业务名称查询时，先使用相应 search 工具取得稳定 ID；再用 detail 接口读取该 ID。若对象不在授权范围内，服务端按不可见对象处理，不应通过其他账号或扩大范围重试。

## 4. 草稿创建、真人确认与实际任务回查

工作台调用 `POST /drafts` 后，将响应中的 `confirmation_url` 作为星图页面链接展示给用户；同时显示 `draft id` 和 `pending_confirmation`。同一业务账号也可从星图经营概览的待确认草稿入口找到它。用户在星图结构化表单中核对伙伴、正文、受派人、截止日期和关联对象，保存后由真人执行「确认写入」。工作台不得模拟点击、调用网页确认接口或将草稿状态描述为正式任务。

真人确认响应包含实际生成的业务标识，包括适用的 `customer_id`、`followup_id`、`source_id`、`private_note_id` 与 `task_id`。若创建的是协作任务，以 `task_id` 为正式任务 ID；再按授权查询 `GET /tasks?view=personal`（或有权时 `team`），用 ID 匹配任务并展示当前 `status`、`due_at` 和 `result`。任务执行人提交结果后，再次查询同一列表回读状态与结果；不要根据先前会话内容推断任务完成。

确认日期以真人在结构化确认表单中最终保存的日期为准。来源原文供追溯，可能与最终确认字段不同；不得用来源文本覆盖最终业务字段。

## 5. 原生工具清单

Harness 插件注册的工具为：

- `atlas_connection_status`：连接账号、scope 和到期状态。
- `atlas_search_partners`、`atlas_partner_detail`：伙伴搜索与详情定位。
- `atlas_search_opportunities`、`atlas_opportunity_detail`：商机定位与详情。
- `atlas_search_projects`、`atlas_project_detail`：项目定位与详情。
- `atlas_my_tasks`：本人待办及状态/结果回查。
- `atlas_team_tasks`：当前账号有权查看的团队任务回查。
- `atlas_create_followup_draft`：创建待确认草稿；没有真人确认工具。

## 5.1 工作台 V0.5 原生业务待办 RPC

工作台个人待办 Provider 通过 Harness 原生 RPC 调用，不读取 Agent 会话上下文，也不要求工作台持有星图内部凭证：

```text
path: /partner-atlas
operation: my-tasks
payload: {}
```

参数必须是空对象。`user_id`、`view`、`team`、路径等任何附加参数均不接受。插件由 Host peer 解析当前 Harness owner/tenant，再按当前 iframe 星图身份和已有授权凭证检查连接；星图服务端仍执行 `atlas.read` scope、撤权/过期和实时业务可见范围校验。RPC 固定请求 `GET /tasks?view=personal`，不会请求团队范围。

成功响应只含工作台待办展示所需字段：

```json
{
  "ok": true,
  "value": {
    "user_id": 9,
    "items": [
      { "id": 3, "title": "核对虚构需求", "status": "open", "due_at": "2027-01-09" }
    ]
  }
}
```

`user_id` 取自经服务端 Bearer `/connection` 核验的授权账号，并与本次 `status.user.id` 相同。任务状态限定 `open | done`；`due_at` 可为 null。错误响应使用 `{ok:false,error:{code,message}}`，至少区分 `not_authorized` / `host_identity_unavailable`、`not_connected`、`authorization_expired_or_revoked`、`web_identity_mismatch`（也包括网页未登录/身份未同步）、`permission_denied` 和 `service_unavailable`。凭证、客户私密字段及工作台传入用户 ID 均不会进入成功返回。

本轮只增加只读 RPC，没有更改原生 Agent 工具或授权 scope。自动化覆盖成功结果字段、只查询 personal、Bearer 请求不带 Cookie、额外参数拒绝、身份不一致及撤权后拒绝。

建议工作台将搜索结果 ID 和名称并列呈现。草稿工具的成功响应仅代表 draft 已保存，不代表 followup 或 task 已正式写入。

## 6. 错误处理

| HTTP | 语义 | 工作台处理 |
|---|---|---|
| 400 | 参数或结构错误、无效受派人/字段 | 提示修正输入，不重复盲重试 |
| 401 | 凭证缺失、过期或撤权 | 停止调用，提示重新授权 |
| 403 | scope 不足或尝试真人专属写入 | 展示权限不足，不尝试旁路 |
| 404 | 对象不存在或对当前用户不可见 | 统一提示不可访问，不泄露对象存在性 |
| 409 | 草稿版本/幂等冲突或授权身份不一致 | 草稿冲突时回读并由真人处理；身份不一致时重新连接 |

草稿重试使用相同稳定 `request_key` 和相同 payload；相同请求返回同一草稿，payload 不同返回 `409`。真人确认幂等键由星图页面负责。凭证撤权后旧 token 即时失效。

## 7. 脱敏联调配置与样例

本机测试配置由管理员在受控环境设置，不写入仓库或会话：

```text
ATLAS_BASE_URL=http://127.0.0.1:3030
ATLAS_API_BASE_URL=${ATLAS_BASE_URL}/api/atlas/v1
ATLAS_ACCESS_TOKEN=<在星图真人授权后由受控凭证流程保存>
```

示例请求仅用虚构数据：

```http
GET /api/atlas/v1/tasks?view=personal
Authorization: Bearer <受控凭证>
```

成功响应示意：

```json
{
  "items": [
    {
      "id": 3,
      "customer_id": 1,
      "customer_name": "虚构伙伴阿尔法",
      "title": "核对虚构需求",
      "status": "open",
      "due_at": "2027-01-09",
      "result": null
    }
  ]
}
```

不得把示例 token、真实客户字段、私密联系人信息、private note 或完整授权请求凭证写入联调日志。API 细节见 [Agent API V1 契约](./agent-api-v1.md)，Harness 原生安装与授权说明见 [Harness 插件接入说明](./harness-plugin-v0.3.md)。

## 8. 当前验证状态与边界

伙伴星图插件在本机真实 Harness 安装并启用，正式侧栏入口和 `main` 页面承载已实测；Harness 原生 Agent 已实测伙伴查询、草稿创建、真人网页确认以及任务 ID/状态回查。日期修复复验的工具回执包含 task ID `3`、due date `2027-01-09`、status `open`。该次宿主模型自然语言总结失败属于遗留体验问题，与业务工具回执分开记录，不改变回执结果。

企业 Agent 工作台与星图之间尚未完成真实跨插件联调。工作台实际凭证托管、安全策略、模型编排和 UI 展示需在其环境联调核验；不能以本机 Harness 结果代替。伙伴星图业务范围在下一阶段联动前冻结。
