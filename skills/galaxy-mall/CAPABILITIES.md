# GalaxyMall Skill 能力清单（0.6.1 候选：保留 #50，增加 #53）

| 能力 | 入口 | 当前状态 |
| --- | --- | --- |
| 规则、项目、影院、素材和广告读取 | `rules`, `list`, `show`, `cinema`, `cinema-show`, `media-list`, `ads` | 已有，须验证对应 scope |
| 项目集市筛选分类 | `/api/rules` 的 `projectFilters` 与可选 `facet` 字段 | 已有十个筛选方向；可在上架/编辑时指定独立筛选方向，不替代四种历史项目实际分类值 |
| 公开街区与分享对象只读查询 | `public-market`、`public-read cinema|project|shop ID` / `GET /api/public/market`, `GET /api/public/{type}/{id}` | 只返回已发布影院、公开项目和公开店铺所需字段；命令不发送 GALAXY_TOKEN，私有草稿与非公开对象由服务端拒绝 |
| 本人相关应用机会 | `opportunities` / `GET /api/opportunities` | 项目查询 scope 内读取本人收到或推荐的机会；不能处理他人的机会 |
| HTTPS 一键授权与安全复用 | `connect --harness`、`connection-check --need MODULE.ACTION`、`disconnect`；服务端短时用户码、客户端证明、浏览器账号确认、一次性交换 | WorkBuddy 一键授权、自动内容生产、跨会话复用、撤销和重新连接端到端验收通过；DSH/Codex 真实宿主尚未实测且已接受为非阻塞限制；OS 凭据适配可用性按宿主环境核实 |
| 多模块、多动作、本人全部/指定对象授权 | `GET /api/permissions`, `POST /api/grant`, `POST /api/revoke` | 服务端和授权页已实现；回归通过，待真实 Agent 人工验收 |
| 个人素材上传 | `media-upload` / `POST /api/media/upload` | 新多权限 scope 可连续上传；旧凭证兼容 |
| 影院视频/图文/网页、封面、1–5 个来源链接与可见范围 | `cinema-save` / `POST /api/action` `cinemaSave` | 新内容默认团队共享；显式 `visibility: public` 才公开，匿名读取与媒体由服务端按权限校验 |
| 内容质量 SOP（封面、配图、来源、草稿回读、视觉检查与发布验证） | 主 SKILL.md、影院/项目工作流；现有 cover/images/body/recommendation/links/external 与 showcase | 现有 API 字段支持；默认质量是 Agent 规范而非服务端强制条件；图片制作及实际浏览依赖宿主，缺能力明确标记待验；#45 真实 Agent 验收待 WorkBuddy |
| 线上影院草稿预览与登录返回 | `#live/cinema/{id}` 和编辑页 | 已有登录/归属校验、草稿编辑；待真实 Agent 人工验收 |
| 项目线上草稿与预览发布 | `project-draft-save`, `project-draft-publish`, `/api/project-drafts` | 已实现服务端 API 和编辑路由；待真实 Agent 人工验收 |
| 多具名相关链接 | cinema `links` / project showcase pages | 服务端限制和影院表单已接入；待真实页面验收 |
| 统一本人草稿箱 | `drafts`, `draft-show`, `draft-delete`, `/api/drafts` | 项目/影院草稿汇总、读取、删除；删除不移除素材；自动化已验证 |
| 用户反馈、多图和管理员处理 | `feedback-list`, `feedback-submit`, feedback API/页面 | #25 本地已实现；本人查询、Agent 提交/查询、管理员处理、附件隔离和备注分权；GUI 有数据状态待检查 |
| 广告、银河币、账本、支持 | 现有服务端/命令 | 现有能力；新增权限需完整回归 |

## 当前限制

V0.6.1 候选基于正式 V0.6.0，保留 Issue #50 已验收的一键授权；Issue #53 的团队共享/公开控制及权限回归待 WorkBuddy 独立业务验收。Codex 定向测试 8/8、全量自动化回归 42/42、静态资源 31/31 通过。当前未合并、未部署。

内容事实必须来自实际资料。Skill 不生成图像或视频服务；使用宿主已有能力。Issue #50 的 WorkBuddy 端到端授权与内容生产验收通过；DSH/Codex 真实宿主体验尚未验收，不代表其宿主已通过。生产发布后的业务冒烟由 WorkBuddy 负责。全站 UI 巡检与 xRunS Design 规范融合 #31 保留在下一阶段。
