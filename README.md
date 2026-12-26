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

**V0.5.0（团队内测）**已记录银河影院视频/图文/网页内容流、素材引用、受托操作和影院优先展映。当前 V0.5 后续迭代进入需求与技术设计阶段，重点是跨步骤 Agent 授权、项目/影院线上草稿与编辑预览、统一个人素材库、用户反馈闭环、Skill 工作流及表单体验。该后续范围尚未实现或验收。

- [产品定位、已实现能力、技术架构、部署与版本路线](galaxy-mall/README.md)
- [V0.5 后续迭代基线](galaxy-mall/docs/v0.5/README.md)
- [galaxy-mall Skill 源码](skills/galaxy-mall/SKILL.md) · [当前下载包](galaxy-mall/web/galaxy-mall.zip)

安装 Skill 时保留完整目录并检查包版本。现行 Skill 仍要求本地草稿及若干单次精确委托；跨步骤授权和线上草稿工作流是本轮计划，不能按已实现能力承诺。产品版本和部署状态以 CHANGELOG、验收记录及已批准发布提交为准。

## 故宫数字研学 · 前课 Demo

**故宫小小探索家——出发前，先走进紫禁城。** 面向小学生的故宫研学前课 H5 Demo（V0.2）：五幕式线性研学旅程——进入故宫、沿中轴线行走、走进太和殿（Three.js 数字空间）、建筑细节探索、研学挑战与出发。场景是主角，完成一个动作才开放下一步；无 WebGL 时自动降级。原生 HTML/CSS/JS + 本地化 Three.js，零运行时依赖；Node.js 24 静态服务，容器端口 3000，`GET /health` 健康检查，学习进度只保存在本机。

- [项目说明、本地启动与 Coolify 部署](forbidden-city-study/README.md) · [资料来源与素材授权](forbidden-city-study/CONTENT-SOURCES.md) · [更新记录](forbidden-city-study/CHANGELOG.md)

当前为开发分支上的可演示版本，已完成本地自动化验证（手机端 / 桌面端 / 无 WebGL 降级）；线上部署待确认后以 `forbidden-city-study/` 为构建上下文发布，不修改仓库现有 Pages 发布配置。
