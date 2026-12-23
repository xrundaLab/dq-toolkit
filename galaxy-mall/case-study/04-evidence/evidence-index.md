# 证据索引｜Evidence Index

V0.1 建立 E01–E20 共 20 条一手可核验证据；V0.1.1 盘点 WorkBuddy 自身历史视频制作会话后新增 E21–E25；V0.2.1 核验 V0.4.2 验收与生产发布后新增 E26–E29。历史对话与润思实操仍列一手待补（见 [对话摘录占位](conversation-excerpts.md) 与 [缺口清单](../03-assets/gaps-and-requests.md)）。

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
| E21 | WorkBuddy 60 秒宣传片制作会话记录与原始提示词 | 会话日志 | `/Users/dq/.workbuddy/projects/Users-dq-WorkBuddy-2026-12-22-17-21-34/300d6461-c915-4904-9011-dd7ab0edecc2.jsonl` | 一手可核验 | 2026-12-22 17:21 ～ 12-23 09:32 | 视频制作原始任务提示词、真实交互、交付说明与诚实性要求 |
| E22 | 60 秒宣传片成片与规格实测 | 成片 / ffprobe | `/Users/dq/WorkBuddy/2026-12-22-17-21-34/galaxy-mall-promo/out/galaxy-mall-promo.mp4`；`README.md`、`SPEC.md`、`STORYBOARD.md` | 一手可核验 | 采集自 `codex/add-galaxy-mall` @ `6f09184` | 60.000 s、1920×1080、30 fps、H.264+AAC 48 kHz 立体声；五幕 18 镜头 |
| E23 | 宣传片素材清单与许可 | 文档 / 素材 | `galaxy-mall-promo/ASSETS.md`、`audio_request.json`、`assets/sfx/CREDITS.md` | 一手可核验 | 同上 | 20 段真实录屏、12 句 Edge 晓晓旁白、MusicGen BGM（CC-BY-NC 4.0）、Pixabay 音效、Noto Sans SC OFL 1.1 |
| E24 | 宣传片制作失败与修正记录 | 文档 / 日志 | `galaxy-mall-promo/README.md`「制作中遇到的问题与取舍」、`.hf-check.log`、`.hf-render.log` | 一手可核验 | 同上 | Skill 安装路径、字体本地化、MusicGen/torch oneDNN、旁白音色替换、Chrome 沙箱绕行 |
| E25 | 宣传片逐帧复核与验收结果 | 文档 / 抽帧 | `galaxy-mall-promo/REVIEW.md`、`review-frames/`、`captures/review/` | 一手可核验 | 同上 | `lint` 0 error；-15.7 LUFS / -1.0 dBFS；16 QA 帧通过；修复后完整 `check` 因沙箱 broker 故障未复跑 |
| E26 | V0.4.2 生产发布回执与 PR #5 发布段 | 文档 / PR | 本机 `output/银河Mall V0.4.2 生产发布回执.md`；https://github.com/xrundaLab/dq-toolkit/pull/5 | 一手可核验 | 2026-12-23 20:19:22（北京时间） | 生产锁定 `7f4c03b`、Coolify 滚动切换、`/data` 复用与切换前备份、7 项自动化与健康检查、版本/登录/项目/钱包/历史订单/Skill 冒烟均通过 |
| E27 | V0.4.2 本地验收与最终整改复验 | 文档 / 截图 | 本机 `output/银河Mall V0.4.2 本地验收.md`、`银河Mall V0.4.2 最终整改复验.md`、`output/playwright/整改/*.png` | 一手可核验 | 2026-12-23 16:03 / 17:48 | #16 宣传资料、#13 广告首批、#11 商报；8 项整改、5 项定向测试；旧库升级、支付幂等、备份恢复；A08 与 A21 逐图对应关系 |
| E28 | V0.4.2 提交链与分支后续改动 | Git 历史 | `7f4c03b`（Release V0.4.2）→ `4d4f9ce` / `008be7b`（PR #23，Issue #22） | 一手可核验 | 2026-12-23 20:14 ～ 20:34 | 生产锁定 `7f4c03b`；PR #23「集市总资产 / 空屏欢迎入驻」已合入分支但 Issue #22 仍 open、尚未部署，不得写成已上线 |
| E29 | V0.4.2 干净版本实机采集与录屏 | 采集工程 | `/Users/dq/WorkBuddy/spaces/2026_12_23_15-58-14/v042-capture/`（`tools/seed.mjs`、`tools/capture.mjs`、`shots/`、`clips/`） | 一手可核验 | 2026-12-23 20:44 | 从 `7f4c03b` 导出干净源码 + 独立临时演示数据，经真实 HTTP API 与 Playwright 采集 A22 11 张截图、A23 3 段录屏；未触碰生产数据与产品代码 |
| E30 | 案例网页 V0.2 收尾交付与双 Skill 实操验收 | 网页 / 文档 | [case-web-v0.2/](../05-production/case-web-v0.2/README.md)（`index.html`、`ASSET-INDEX.md`、`G04-双Skill实操记录.md`、`serve.py`） | 一手可核验 | 2026-12-23 21:40 | 基于润思初版 HTML 回填 A22 三处截图（16:10 / 390×844）、A23 三段录屏、A13 60 秒宣传片（保留 CC-BY-NC 提示，仅内部分享）与 G04 占位卡；全部资源本地化为相对路径；1440×900 与 390×844 浏览器验收 0 错误 / 0 失败 |

## 一手待补证据（登记占位，不编号入事实表）

| 占位 | 内容 | 状态 | 对应缺口 / 提供者 |
| --- | --- | --- | --- |
| P-C01 | 《设计游戏化商店原型》对话摘录 | 待补充 | G01 / ChatGPT |
| P-C02 | 《识别视频Skill》对话摘录 | 待补充 | G02 / ChatGPT |
| P-C03 | 分享策划对话摘录 | 待补充 | G03 / ChatGPT |
| P-C04 | 润思双 Skill 协作制作网页实操记录 | **已补充**（[G04 实操记录](../05-production/case-web-v0.2/G04-双Skill实操记录.md)；依据双 Skill 实操说明文件、最终网页与浏览器实测，不编造原始会话） | G04 / 润思 Agent |
| P-C05 | 60 秒宣传片制作原始提示词与真实反馈 | **已核实并摘录**（见 [对话摘录](conversation-excerpts.md)、[视频制作核验](workbuddy-video-production.md)） | H01 / WorkBuddy |
| P-O01 | 部署/验收/运营操作截图与录屏 | **已部分覆盖**（E26/E27 生产回执与验收文档、A21/A22/A23 复验及实机画面；Coolify 控制台脱敏截图仍待补） | G07 / Codex、DQ |
