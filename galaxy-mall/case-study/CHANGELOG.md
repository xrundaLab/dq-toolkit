# 案例包版本记录｜Changelog

案例包版本独立于产品版本、视频版本与网页版本。每次更新须同时说明对应的产品版本或 commit、关联输出物及日期。

## 记录模板

```markdown
## Vx.y｜YYYY-MM-DD

- **基线产品版本 / commit**：V0.4.x / <短哈希或完整哈希>
- **基线文档分支 / PR**：<分支名> / <PR 链接>
- **本版目标**：<一句话>
- **新增 / 更新**：
  - <文件路径>：<变更摘要>
- **证据与素材变化**：<新增证据编号、素材编号；或说明无变化>
- **待补充 / 已知缺口**：<链接到 gaps-and-requests.md 或写明无>
- **对应衍生输出**：<视频/网页/PPT 名称与版本，若无写「无」>
```

## V0.1.1｜2026-12-23

- **基线产品版本 / commit**：线上 V0.4.1 / `1d93d4b`；宣传片采集基线 `6f09184`；文档分支 `docs/galaxy-mall-case-study-v0.1`（PR #20，与 `codex/add-galaxy-mall` @ `94fa4d3` 兼容，CLEAN）
- **本版目标**：落实分布式资料供给机制；盘点 WorkBuddy 自身视频制作历史；完善 V0.2 内容策划并提交 DQ 审核
- **新增 / 更新**：
  - `03-assets/gaps-and-requests.md`：为 G01–G12 增加建议提供者、获取方式、必要性与当前状态；G06/G08/G09 标注「已部分覆盖」
  - `02-workflow/cross-agent-handoff.md`：统一跨 Agent 交接模板与当前交接台账 H01–H05
  - `04-evidence/workbuddy-video-production.md`：核验 60 秒宣传片会话、成片规格、原始提示词、许可、失败与修正及验收结果
  - `03-assets/asset-registry.md`：新增 A13–A20（60 秒成片、20 段录屏、工程文档、审阅与 QA 帧、音频/字体/日志、7 秒导览占位）
  - `04-evidence/evidence-index.md`、`conversation-excerpts.md`：新增 E21–E25 与已核实摘录 P-C05
  - `05-production/outline-v0.2.md`、`asset-requirement-matrix.md`：完善视频与网页共用内容大纲、三层素材分级与逐章节需求表
  - `01-story/timeline.md`、`decisions.md`、`06-outputs/version-matrix.md`：补录宣传片节点、D09 与 F05–F09、宣传片版本映射
- **证据与素材变化**：新增 E21–E25、A13–A20；确认本机无其他成片宣传视频/录屏/PPTX/PDF
- **待补充 / 已知缺口**：H02 ChatGPT 对话、H03 Codex 工程/版本对应、H04 润思实操；G01–G05、G07、G10–G12 见 [缺口清单](03-assets/gaps-and-requests.md)
- **对应衍生输出**：补录 60 秒产品宣传片（A13，`6f09184`）；V0.2 内部分享视频与网页**待 DQ 审核大纲后制作**

## V0.1｜2026-12-23

- **基线产品版本 / commit**：线上 V0.4.1 / `1d93d4bcab12a7dbf8f23ae680763419d050e676`；文档分支基于 `codex/add-galaxy-mall` 的 `94fa4d33008386b1183048e77499de006ef93ea4`
- **基线文档分支 / PR**：`docs/galaxy-mall-case-study-v0.1`（PR 见 Issue #19 反馈）
- **本版目标**：按 Issue #19 建立案例包骨架、事实底稿、素材与证据索引，形成可继续协作的 V0.1 基础建设成果
- **新增 / 更新**：
  - `README.md`：案例入口、事实分级、Agent 消费契约、安全边界与验收口径
  - `01-story/`：背景、产品定位、已核实时间线、关键决策与状态区分
  - `02-workflow/`：工具与 Skill 清单、人与 Agent 协作方式、复刻指南草案
  - `03-assets/`：素材登记清单、本地视觉/截图盘点、待补充素材清单
  - `04-evidence/`：证据索引、GitHub/部署证据、对话摘录占位模板
  - `05-production/`：V0.2 内部分享视频与网页共用大纲草案（规划，未制作）
  - `06-outputs/`：成果索引与版本对应矩阵模板
  - 产品 README 增加一行案例包入口链接（本版唯一目录外改动）
- **证据与素材变化**：建立 E01–E20 证据编号；登记 A01–A09 类素材及本地 10 张 V0.4.2 预览截图索引；确认工作区内无成片宣传视频/录屏文件
- **待补充 / 已知缺口**：ChatGPT 历史对话、操作录屏、宣传视频源文件、润思双 Skill 协作与部署实操记录，见 [gaps-and-requests.md](03-assets/gaps-and-requests.md)
- **对应衍生输出**：无（按 Issue #19 第一步先搭骨架与事实底稿，V0.2 再制作视频与网页）
