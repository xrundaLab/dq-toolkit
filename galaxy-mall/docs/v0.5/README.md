# 银河Mall V0.5 后续迭代基线

状态：V0.5.2 已合并至 main（[PR #44](https://github.com/xrundaLab/dq-toolkit/pull/44) → `c202cfe`），待部署。V0.5.2 已通过 WorkBuddy 独立验收（无 P0/P1/P2），在 V0.5.1 之上交付游客模式与公开分享 [#33](https://github.com/xrundaLab/dq-toolkit/issues/33)、居民身份证与创作者资料 [#30](https://github.com/xrundaLab/dq-toolkit/issues/30) 及其持久化 [#37](https://github.com/xrundaLab/dq-toolkit/issues/37)；P2 全站视觉巡检 #31 不阻塞本次发布，生产业务页面及真实 Agent 业务冒烟由 WorkBuddy 独立执行。技术部署完成不等于生产业务验收通过。测试、备份、迁移与 WorkBuddy 交接状态见 [发布交接记录](release-handoff.md)。

## 目标与范围

银河Mall 是团队 Vibe Coding 商业化实验室与人机协同经营平台。商业街承担项目与店铺发现；店铺是成员经营入口并管理个人应用机会；项目集市展示可试用项目并提供十项查找筛选；银河影院传播视频、图文和网页；银河商报汇总公共项目、推荐语和广告信息。银河币是内部虚拟经营计量，不具备现金价值；支持、广告、分账与周结沿用服务端现行规则。

本轮让 Agent 在一次充分授权下连续完成资料分析、素材上传或复用、线上草稿创建与修改，并返回真实、可编辑的预览地址；建立文字和多图反馈闭环。同步优化授权、统一素材库、表单及预览。保留像素风格，不增加其他游戏玩法或业务模块。

包含：多权限授权树及服务端范围校验；项目与影院线上草稿；来源识别和通用内容生产 Skill；跨业务个人素材库；轻量反馈；1–5 个相关链接、实时字数、字段说明、卡片截断与详情完整展示。

不包含：收藏、评论、直播、票务、同步观影、内容付费、复杂推荐、复杂工单、独立服务、无关地图改造、生产部署。广告账本与经济规则不重做。

## 完成状态

- 已实现（仓库记录）：V0.5.0 已记录影院独立视频/图文/网页、封面字段、可选项目关联、草稿/发布状态、素材引用、影院 API 与受托命令；V0.4.2 已有媒体表、文件持久化、素材引用、SQLite 事务与请求回执。
- 已实现（本地开发版、自动化覆盖）：多 scope 授权、授权树、本人/指定范围、期限与撤销、金额上限、审计；项目/影院线上草稿 API、CLI、登录态预览编辑；统一媒体存储入口；影院封面、具名链接与字数提示；模块化 Skill。
- 已实现并自动化验证：#25 轻量反馈 API/页面和 Agent 提交/查询；F09 本人项目/影院草稿箱及删除保留素材；F01–F08、F11–F12 对应授权、影院字段/详情、Skill、项目表单与预览；P1 #27–#29 应用机会入口、十项筛选 facets 和统一影院详情。当前完整测试 15/15 通过。
- 产品负责人已确认 P0/P1 人工验收通过。生产业务页面和真实 Agent 冒烟由 WorkBuddy 独立执行；Codex 发布任务不进行生产逐页面操作或截图巡检。
- Skill ZIP 已从仓库 Skill 重新构建，安装/CLI smoke test 由测试套件覆盖；本轮包哈希写在 [实施与验收计划](implementation-and-acceptance.md)。
- 计划后续：[F10 店主名片 #30](https://github.com/xrundaLab/dq-toolkit/issues/30)、[F13–F14 全站 UI 巡检与 xRunS Design 规范融合 #31](https://github.com/xrundaLab/dq-toolkit/issues/31)；不阻塞本阶段功能交付。
- 未来规划：独立 Agent 经营、复杂推荐/工单、影院独立产品和其他新玩法。

## 核心决策

1. 默认创建草稿交给用户审核。用户明确授权发布后，Agent 可自主发布；谨慎风险不是禁止操作。授权范围可为本人全部项目、本人全部影院内容或指定对象；“全部本人内容”范围允许创建尚无对象 ID 的新草稿。
2. 只有越权、管理员权限变更、不可逆批量删除等真正高危动作需要强制保护，普通用户授权不能绕过。
3. 一个工作流授权可覆盖上传、建稿、修改、查询及经明确授予的发布；谨慎动作在授权、权限及额度允许时不逐次确认。每个业务请求仍要有幂等回执、服务端校验和审计。
4. 外部项目和报告不自动认作委托人原创。来源、许可与事实需可追溯；缺失的非必填信息留空，禁止编造。
5. 复用 Node.js、SQLite、媒体目录、现有登录和部署模式；保护旧项目、媒体、引用和账本。未经用户确认不部署生产。

6. 草稿预览默认要求登录并校验归属；登录完成后回到原草稿，不另签凭证。已发布公开对象的游客分享能力另见 [Issue #33 实现记录](issue-33-implementation.md)。
7. 授权支持本人全部项目、本人全部影院内容或指定对象；谨慎动作在明确授权且符合权限/额度时自主执行；仅真正高危操作硬性保护。
8. 反馈图片复用存储但标记用途并独立访问控制，不进一般素材选择器；用户可见说明与内部备注分开。已在 #25 实施。
9. 保持 V0.5 版本系列，完成实现与验收后再定发布号。

## 文档

- [代码核查、授权及技术/交互方案](technical-and-interaction.md)
- [内容生产、素材和反馈工作流](workflows-and-feedback.md)
- [实施顺序、兼容和验收](implementation-and-acceptance.md)
- [本地验收环境与测试记录](local-acceptance.md)
- [F01–F14 人工体验记录及整改清单](manual-experience-and-remediation.md)

## 任务跟踪

草稿预览默认要求登录及归属校验；登录后直接返回原草稿，不再签发凭证。已发布公开内容允许游客只读浏览，草稿继续受登录和归属校验保护，详见 [Issue #33 实现记录](issue-33-implementation.md)。反馈图片沿用现有合理数量/大小/格式限制并在界面明示；使用统一媒体存储，但标记 feedback 用途并独立访问控制，不进入常规素材选择器。处理说明分为用户可见说明与管理员内部备注。正式版本为 V0.5.1。

Milestone：[银河Mall V0.5 后续迭代：Agent工作流与反馈 #4](https://github.com/xrundaLab/dq-toolkit/milestone/4)。既有 [#14](https://github.com/xrundaLab/dq-toolkit/issues/14)、[#16](https://github.com/xrundaLab/dq-toolkit/issues/16)、[#17](https://github.com/xrundaLab/dq-toolkit/issues/17) 复用并纳入；新增 [#24](https://github.com/xrundaLab/dq-toolkit/issues/24)、[#25](https://github.com/xrundaLab/dq-toolkit/issues/25)、[#26](https://github.com/xrundaLab/dq-toolkit/issues/26)、[#27 应用机会](https://github.com/xrundaLab/dq-toolkit/issues/27)、[#28 项目筛选分类](https://github.com/xrundaLab/dq-toolkit/issues/28)、[#29 影院详情](https://github.com/xrundaLab/dq-toolkit/issues/29)。
