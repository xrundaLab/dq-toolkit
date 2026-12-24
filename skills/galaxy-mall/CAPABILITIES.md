# GalaxyMall Skill 能力清单（V0.5 开发版）

| 能力 | 入口 | 当前状态 |
| --- | --- | --- |
| 规则、项目、影院、素材和广告读取 | `rules`, `list`, `show`, `cinema`, `cinema-show`, `media-list`, `ads` | 已有，须验证对应 scope |
| 多模块、多动作、本人全部/指定对象授权 | `GET /api/permissions`, `POST /api/grant`, `POST /api/revoke` | 服务端和授权页已实现；回归通过，待真实 Agent 人工验收 |
| 个人素材上传 | `media-upload` / `POST /api/media/upload` | 新多权限 scope 可连续上传；旧凭证兼容 |
| 影院视频/图文/网页、封面、1–5 个来源链接 | `cinema-save` / `POST /api/action` `cinemaSave` | 服务端和表单已接入，自动化回归通过 |
| 线上影院草稿预览与登录返回 | `#live/cinema/{id}` 和编辑页 | 已有登录/归属校验、草稿编辑；待真实 Agent 人工验收 |
| 项目线上草稿与预览发布 | `project-draft-save`, `project-draft-publish`, `/api/project-drafts` | 已实现服务端 API 和编辑路由；待真实 Agent 人工验收 |
| 多具名相关链接 | cinema `links` / project showcase pages | 服务端限制和影院表单已接入；待真实页面验收 |
| 用户反馈、多图和管理员处理 | feedback API/页面 | 第三批 #25；本次第一次人工验收后再开发 |
| 广告、银河币、账本、支持 | 现有服务端/命令 | 现有能力；新增权限需完整回归 |

## 当前限制

内容事实必须来自实际资料。Skill 不生成图像或视频服务；使用宿主已有能力。不能访问来源或生成素材时如实说明。产品发布版本仍属于 V0.5 系列，最终版本号待实现和验收后确定。
