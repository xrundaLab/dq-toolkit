# 证据索引｜Evidence Index

V0.1 建立 E01–E20 共 20 条一手可核验证据；历史对话、实操录屏与部署截图另列一手待补（见 [对话摘录占位](conversation-excerpts.md) 与 [缺口清单](../03-assets/gaps-and-requests.md)）。

| 编号 | 证据名称 | 类型 | 位置 / 链接 | 级别 | 对应版本或日期 | 支撑的事实 |
| --- | --- | --- | --- | --- | --- | --- |
| E01 | 仓库提交历史与主干演进 | Git 历史 | `https://github.com/xrundaLab/dq-toolkit/commits/main/`；PR #1/#2/#3 | 一手可核验 | 2026-11-27 ～ 2026-12-18 | 工具箱与 RunS Design 背景积累 |
| E02 | 润思 Skill 文档 | 源码文档 | `skills/xruns-design/SKILL.md`（main）；`skills/xruns-project-showcase/SKILL.md`（`codex/project-showcase-v0.1`） | 一手可核验 | `xruns-design-v0.3.0-rc.1` / Showcase v0.1 | 实际 Skill 名称、分工与协作规则 |
| E03 | Release 与 Pages 工作流 | Release / CI | `releases/tag/xruns-design-v0.3.0-rc.1`、`jiayou-social-cards-v2.1.13`、`jiayou-morning-brief-v1.0.0`；`.github/workflows/pages.yml` | 一手可核验 | 2026-11-27 / 12-18 | 版本记录与规范站构建发布机制 |
| E04 | Issue #15 / PR #15（Draft） | Issue / PR | https://github.com/xrundaLab/dq-toolkit/issues/15 · https://github.com/xrundaLab/dq-toolkit/pull/15 | 一手可核验 | 2026-12-22 | `xruns-project-showcase` v0.1 为草案，未用银河 Mall 端到端实测 |
| E05 | 产品 README（愿景、能力、原则、Agent 操作、路线） | 文档 | `galaxy-mall/README.md`（`codex/add-galaxy-mall` 的 `94fa4d3`） | 一手可核验 | 2026-12-23 | 产品定位、已上线能力、六项原则、经济规则、Agent 边界与发展路线 |
| E06 | 产品开发分支提交链 | Git 历史 | `faf25df`、`6f09184`、`1d93d4b`、`7a85a1e`、`081ead0`、`94fa4d3` | 一手可核验 | 2026-12-22 ～ 12-23 | 源码归档、线上差异归档、第一轮验收、文档路线更新 |
| E07 | Issue #11–#18 产品 backlog | Issue | https://github.com/xrundaLab/dq-toolkit/issues/11 ～ /18 | 一手可核验 | 2026-12-23 | V0.4.2–V0.4.4 与后续规划，均已确认规划但未上线 |
| E08 | Issue #5 正文「V0.4.1 生产发布」 | Issue | https://github.com/xrundaLab/dq-toolkit/issues/5 | 一手可核验 | 2026-12-23 | 部署提交、时间、Coolify 设置、`/data` 复用与冒烟核对 |
| E09 | PR #5 正文（归档、第一轮验收、生产发布） | PR | https://github.com/xrundaLab/dq-toolkit/pull/5 | 一手可核验 | 2026-12-22 ～ 12-23 | #6–#10 验收范围、测试通过项、生产发布与边界 |
| E10 | `galaxy-mall` Skill 主文档 | 源码文档 | `skills/galaxy-mall/SKILL.md` | 一手可核验 | 2026-12-23 | 离线草稿、受托经营、临时凭证、请求号防重与回执 |
| E11 | V0.4 线上源码归档说明 | 文档 / 源码 | `galaxy-mall/LIVE-ARCHIVE.md`、`galaxy-mall/assets-loader.js`、`galaxy-mall/scripts/build-static-bundle.py` | 一手可核验 | 2026-12-22 | 线上恢复包差异、SHA-256 校验、静态资源包生成 |
| E12 | 第一轮素材清单与处理说明 | 文档 | 本机 `V0.4-第一轮/galaxy-mall/design-assets/素材清单.md`；仓库 `galaxy-mall/design-assets/第一轮处理说明.md` | 一手可核验（本地文件 + 仓库） | 2026-12-22 | 15 张素材用途、裁切稿局限、广告屏 16:9 安全区校正 |
| E13 | Issue #11 银河商报 | Issue | https://github.com/xrundaLab/dq-toolkit/issues/11 | 一手可核验 | 2026-12-23 | 报纸版式与五栏规划 |
| E14 | Issue #12 个人增资与店主分红 | Issue | https://github.com/xrundaLab/dq-toolkit/issues/12 | 一手可核验 | 2026-12-23 | 跨账转账规划与验收条件 |
| E15 | Issue #13 广告投放、商业街大屏与宣传页 | Issue | https://github.com/xrundaLab/dq-toolkit/issues/13 | 一手可核验 | 2026-12-23 | 多类广告位与订单直达规划 |
| E16 | Issue #14 推广玩法与 Agent 验收 | Issue | https://github.com/xrundaLab/dq-toolkit/issues/14 | 一手可核验 | 2026-12-23 | 霓虹推广语、点击统计与临时授权验收 |
| E17 | Issue #16 项目多媒体介绍与可复用宣传素材 | Issue | https://github.com/xrundaLab/dq-toolkit/issues/16 | 一手可核验 | 2026-12-23 | 0–5 网页、0–3 MP4、0–9 图片与复用规则规划 |
| E18 | Issue #17 银河影院 + Issue #18 星际买手 | Issue | https://github.com/xrundaLab/dq-toolkit/issues/17 · /18 | 一手可核验 | 2026-12-23 | 内容流与好物发现/引进/转化规划 |
| E19 | Issue #19 案例包建设任务（建设基线） | Issue | https://github.com/xrundaLab/dq-toolkit/issues/19 | 一手可核验 | 2026-12-23 15:54 | 目录、内容/版本原则、任务清单、验收与协作分工 |
| E20 | 线上体验地址与页面首图 | 线上服务 | https://kikisunny-galaxy.labs.xrunda.com/#live/home/0/0 ；`galaxy-mall/README.md` 首图 `web/5.webp` | 一手可核验 | V0.4.1（2026-12-23） | 团队内测入口与像素商业街主视觉 |

## 一手待补证据（登记占位，不编号入事实表）

| 占位 | 内容 | 状态 | 对应缺口 |
| --- | --- | --- | --- |
| P-C01 | 《设计游戏化商店原型》对话摘录 | 待补充 | G01 |
| P-C02 | 《识别视频Skill》对话摘录 | 待补充 | G02 |
| P-C03 | 分享策划对话摘录 | 待补充 | G03 |
| P-C04 | 润思双 Skill 协作制作网页实操记录 | 待补充 | G04 |
| P-O01 | 部署/验收/运营操作截图与录屏 | 待补充 | G05、G07、G08 |
