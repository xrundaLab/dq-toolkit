---
name: partner-atlas
description: 在伙伴星图中按最小权限查询本人可访问的客户和任务，将对话整理为 partner-atlas.draft.v1 私有待确认草稿；不直接确认正式业务记录。
---

# 伙伴星图 Skill（WorkBuddy 最小验证版）

V0.1.0。目标宿主是 WorkBuddy；服务端使用本地伙伴星图 Mini。只使用本 Skill 的 `scripts/atlas.py` 和 macOS Keychain 凭据存储。不要读取、输出、粘贴到聊天或写入文件 Agent access token。

## 边界

- Agent 可以申请 `atlas.read` 和 `atlas.draft.create` 两项 `own` scope。服务端每次请求仅验证 Bearer 凭证、scope、客户 owner/有效 membership 和草稿 owner；不需要网页 Cookie。撤权后后续请求即时返回 401。
- Agent 只能按授权查询本人可访问客户/任务，并创建**归登录用户所有的私有待确认草稿**。Agent 不得确认正式记录、创建客户/跟进/任务或更改成员权限。
- 正式跟进和来源、独立私密备注及可选任务只在伙伴星图网页中由用户确认后写入。私密备注放在 `private_note`，不拼入团队跟进。
- 对询价保持 `inquiry`；不推断“已报价”。客户重名、人员或日期歧义放进 `needs_confirmation`；不静默绑定。用户打开网页草稿，阅读每个 needs_confirmation 原始内容，选择伙伴/有效协作者/明确日期或填写对应澄清后保存再确认；服务器拒绝无有效解析的标记清除。
- 每次草稿提交使用 UUID `request_key`。超时后原 key、原 JSON 重试；相同 key 同参数读取原结果，改参数返回 409。新 key 是另一份草稿，网页确认前检查可能重复。
- `disconnect` 仅删除本机凭据；撤权需运行 `revoke`，确认服务端返回后才算撤权。

## 连接

用户先在本机启动 `partner-atlas` 服务，并登录 `http://127.0.0.1:3030` 的网页账号。首次使用：

```sh
python3 scripts/atlas.py connection-check --harness WorkBuddy --need atlas.read --need atlas.draft.create
python3 scripts/atlas.py connect --harness WorkBuddy
python3 scripts/atlas.py connection-check --harness WorkBuddy --need atlas.read --need atlas.draft.create
```

`connect` 创建设备授权请求，打开服务端返回的确认页；用户核对宿主与两个 scope 后点击允许。Skill poll 一次性凭证、激活、检查连接并写入 macOS Keychain。拒绝、超时或 scope 不足时停止写入，不请求密码或 token。仅当用户明确要断开当前授权时使用：

```sh
python3 scripts/atlas.py revoke --harness WorkBuddy
```

`disconnect --harness WorkBuddy` 只清本机条目，不代替服务端撤权。服务地址可由 `PARTNER_ATLAS_URL` 设置；仅允许 HTTPS 或 localhost/127.0.0.1 HTTP。

内部试用需把 `PARTNER_ATLAS_URL` 设置为 DQ 确认的 HTTPS 星图根地址，并把 `PARTNER_ATLAS_HARNESS` 设置为实际宿主名称。不得在仓库或 Skill 文件中写入真实服务凭证、账号密码或授权 token。

## 查询

先执行 `connection-check --need atlas.read`。随后按需使用：

```sh
python3 scripts/atlas.py customers --q 示例
python3 scripts/atlas.py customer 1
python3 scripts/atlas.py opportunities --q 示例
python3 scripts/atlas.py opportunity 1
python3 scripts/atlas.py projects --q 示例
python3 scripts/atlas.py project 1
python3 scripts/atlas.py workspace
python3 scripts/atlas.py tasks --view personal
python3 scripts/atlas.py tasks --view team
```

返回 401 时先检查或重新连接；403 表示授权范围不足；404 表示对象不存在或当前身份无权查看。不要根据隐藏的详情、计数或错误差异猜测未授权客户。

## 创建草稿

把对话材料整理成 `partner-atlas.draft.v1` JSON。保留团队跟进与私密备注的分离：

```json
{
  "schema": "partner-atlas.draft.v1",
  "request_key": "7f2c9f1e-3a44-4d0b-9a21-000000000001",
  "customer": {"name": "示例客户甲", "stage": "inquiry", "stage_source": "material"},
  "followup": {"body": "询问首页动效价格，请小林周五前评估两种方案，我再报价。", "visibility": "team", "source": {"kind": "conversation", "label": "WorkBuddy 对话"}},
  "private_note": {"body": "内部备注只给我看", "visibility": "private"},
  "todo": {"title": "评估首页动效两种方案", "assignee_hint": "小林", "assignee_status": "ambiguous", "due_hint": "周五前", "due_at": null, "due_status": "ambiguous"},
  "needs_confirmation": [
    {"field": "customer.name", "reason": "possible_duplicate", "candidates": ["C-001 示例客户甲"]},
    {"field": "todo.assignee", "reason": "display_name_ambiguous", "candidates": ["B 小林", "B2 小林"]},
    {"field": "todo.due_at", "reason": "relative_date", "raw": "周五前"},
    {"field": "customer.stage", "reason": "inquiry_not_quoted"}
  ]
}
```

`owner_id` 由服务端从授权凭证推导，不由模型填入。`customer.id`、`todo.assignee_id` 只有在本次授权查询返回且用户语境唯一明确时才填；网页可用候选客户的 `C-001` 形式 ID 绑定记录。相对日期保留 `due_hint` 并让 `due_at` 为 null。保存到本地临时文件后提交：

```sh
python3 scripts/atlas.py draft --file /path/to/fictional-draft.json
```

创建成功后报告 draft ID 和待确认状态，指引用户在网页“待确认草稿”列表中重新打开、补全歧义、保存并人工确认。不要调用确认接口或声称已创建正式客户、跟进或任务。

## 验收建议

使用 README 中的虚构 A/B/C 账号和 Issue #60 的虚构材料。检查连接复用、权限查询、同 key 重试、私密备注隔离、Agent confirm 403、网页确认回执、服务端 revoke 后旧 token 401。记录真实宿主结果；本地 API 自动化测试不替代 WorkBuddy 实机验证。
