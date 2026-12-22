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

## xRunS Project Showcase · 项目宣传页生成

从 GitHub 仓库或本地项目理解真实产品能力，提炼定位与卖点，生成响应式 HTML 产品宣传页，并通过浏览器验收。支持产品发布型、产品体验型、创意展示型和技术项目型。

- [Skill 使用规则](skills/xruns-project-showcase/SKILL.md)
- [工作流程](skills/xruns-project-showcase/references/workflow.md)
- [页面策划与内容结构](skills/xruns-project-showcase/references/content-design.md)
- [质量门禁](skills/xruns-project-showcase/references/quality-gates.md)

当前为 v0.1 初始候选，先用银河 Mall 项目验证。Skill 负责项目理解、营销策划和 HTML 交付；需要润思视觉规范时再调用 xruns-design，不强制绑定。暂未制作 ZIP 安装包或 Release。
