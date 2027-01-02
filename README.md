# DQ 工具箱

DQ 维护的 Skill、插件和小工具，供团队查阅、安装和追踪版本。

## 家友情报·公众号文章

将《家友日报》Markdown 整理成《家友情报》公众号文章草稿，默认在润思生成并保存一页可编辑草稿。需要公众号排版 HTML 时，在任务中明确指定。

- [Skill 源码](skills/jiayou-morning-brief/SKILL.md)
- [内容规则](skills/jiayou-morning-brief/references/editorial-layout.md)
- [v1.0.0 安装包](https://github.com/xrundaLab/dq-toolkit/releases/tag/jiayou-morning-brief-v1.0.0)

安装时保留整个 `jiayou-morning-brief` 目录。版本按工具独立标记，分发用的 ZIP 附在对应的 GitHub Release。

## 家友情报·图文

使用上游已获取的日报数据生成家友情报图文卡片与发布文案。默认在当前润思任务生成并交付预览，也支持草稿和首卡样式对比。

- [Skill 源码](skills/jiayou-social-cards/SKILL.md)
- [v2.1.13 安装包](https://github.com/xrundaLab/dq-toolkit/releases/tag/jiayou-social-cards-v2.1.13)

## RunS Design · 润思产品设计体系

面向产品、设计、研发和 AI Agent 的共享设计规范，覆盖 Web、手机 App、插件、教学产品和网站。当前为 v0.3 候选版，团队可按场景查阅规范或离线浏览 HTML 站点。

设计规范可供现有和未来的 Skill 按任务引用。Skill 继续维护各自的工作流程与安装包。

- [RunS Design 使用入口](./runs-design/README.md)

### xruns-design 设计 Skill

[设计规范站](https://xrundalab.github.io/dq-toolkit/) · [Skill 使用规则](skills/xruns-design/SKILL.md) · [PPT 制作指南](skills/xruns-design/references/ppt.md) · [品牌与视觉基础](runs-design/DESIGN.md)

在 Codex 中可输入「使用 $xruns-design，把这份 Markdown 底稿制作成可编辑的 PPTX，保留原始数据、引用和已有的优秀构图」。PPT 字号与版式为试用建议，欢迎在 PR 中按页说明使用场景、问题和修改建议。

源码模式保留同仓的 runs-design 目录。若要离线查询完整目录，先按 [预览说明](runs-design/PREVIEW.md) 组装门户，再从仓库根目录运行 `python3 skills/xruns-design/scripts/package.py xruns-design.zip`。将包内的 xruns-design 目录解压到 Codex 个人技能目录即可使用。完整交互示例通过规范站查看。

## 银河Mall · 银河商业街

**让创意开张，让价值发生。**

团队 Vibe Coding 商业化实验室与人机协同经营平台。像素商业街连接店铺与项目集市、银河影院、银河商报和内部经营实践。Agent 通过 galaxy-mall Skill 以用户身份受托操作；用户与 Agent 共用规则、权限和业务数据。

**V0.6.0（正式发布）**包含 HTTPS 一键授权、浏览器确认、一次性安全凭证交换与 Skill 安全连接。WorkBuddy 已完成独立端到端验收；DSH/Codex 真实宿主尚未实测，该限制已由产品接受且不阻塞发布。生产业务冒烟由 WorkBuddy 负责。

- [产品定位、已实现能力、技术架构、部署与版本路线](galaxy-mall/README.md)
- [V0.5 后续迭代基线](galaxy-mall/docs/v0.5/README.md)
- [galaxy-mall Skill 源码](skills/galaxy-mall/SKILL.md) · [V0.6.2 候选下载包](galaxy-mall/web/galaxy-mall.zip)

普通用户安装后可直接使用正式银河Mall服务：Skill 默认服务地址为生产站点，首次任务自动连接并打开浏览器授权；凭证存入宿主适配的安全存储，后续会话自动复用，无需手动配置 GALAXY_URL 或 GALAXY_TOKEN。完整替换旧 Skill 目录并在新会话加载。

## 伙伴星图 Mini · Partner Atlas

面向小团队的客户跟进、协作权限与个人/团队工作台。本地 V0.1 候选版含独立 Node/SQLite 服务、结构化待确认草稿、Agent 两 scope 设备授权和网页人工确认。

- [项目说明与独立验收](partner-atlas/README.md)
- [WorkBuddy Skill 源码与安装步骤](skills/partner-atlas/README.md)

服务与数据独立于银河 Mall，不接入其生产账号或数据库。
