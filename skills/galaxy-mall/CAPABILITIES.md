# 银河Mall Skill 能力覆盖 · V0.4.2

| 模块 | 操作 | Skill / API |
| --- | --- | --- |
| 规则与街区 | 读规则、搜项目、查项目与可支持额度 | `rules`、`list`、`show` |
| 项目 | 离线草稿、受托上架和发版 | `draft`、`publish`、`publish-confirmed` |
| 宣传资料 | 列素材、上传、删除、维护网页与引用及顺序 | `media-list`、`media-upload`、`media-remove`、`showcase` |
| 广告 | 查价格和排期、查本人订单、预览、投放、取消未开始的订单 | `ads`、`ad-preview`、`ad-place`、`ad-cancel` |
| 商报 | 读新品、榜单、采纳的推广语、商报广告和可见机会 | `news` |
| 体验和经营 | 支持、真人反馈、机器评测 | `support`、`feedback` |
| 运营 | 管理员授予全平台只读流水 | `ledger` |
| 后续覆盖 | 开店、资料与装修维护、推广语提交与采纳、机会推荐与跟进、合伙人、本人账单、广告统计 | 现有网页入口或后续开发 |
| 人工操作 | 账号管理、密码修改、签发或撤销授权 | 网页按原有角色权限 |
| 后续产品版本 | 开屏、浮窗、街道霓虹、银河影院、星际买手、增资与分红 | 当前暂无入口 |

## 投放预览参数

```json
{
  "p": 12,
  "rev": 3,
  "type": 2,
  "creative": {"kind": "copy", "text": "从一页会议记录提取行动项。"},
  "target": {"kind": "project"},
  "useBudget": false
}
```

版位 ID 先通过 `ads` 查询。素材 `kind` 可为 `page`、`image`、`video` 或 `copy`，分别使用 `url`、`id` 或 `text`。跳转目标支持 `project`、`shop`、`page`。选择 `page` 时，`url` 必须是项目已配置的网页。预览返回金额（分）、可用余额（分）、排期（毫秒）、素材、跳转、现场路由及网页核对链接 `reviewUrl`。网页重新核价和排期，需人批准后签发委托。广场旺铺在规则中返回当前定价，`orderable: false` 表示暂停新购。

确认后从网页签发精确授权，将变量设置在助手实际运行环境，然后执行预览与提交。下例的编号仅用于演示，真实操作使用独立 UUID。

```bash
python3 scripts/mall.py ad-place --key 8def3fc3-c20d-4055-9cf1-f0cc8e084374
python3 scripts/mall.py ad-place --key 8def3fc3-c20d-4055-9cf1-f0cc8e084374 --commit
python3 scripts/mall.py ads
```
