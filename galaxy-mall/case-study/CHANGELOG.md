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

## V0.2.2（案例网页收尾交付：A13 / A22 / A23 回填 + G04 解决）｜2026-12-23

- **基线产品版本 / commit**：展示版本冻结为 V0.4.2 / `7f4c03b`（2026-12-23 20:19:22 发布）；历史素材 `6f09184`
- **基线文档分支 / PR**：`docs/galaxy-mall-case-study-v0.1` / [PR #20](https://github.com/xrundaLab/dq-toolkit/pull/20)
- **本版目标**：在润思初版视觉设计上完成 G04、A22/A23、A13 三处收尾回填与浏览器验收，形成可本地预览的完整交付包
- **新增 / 更新**：
  - `05-production/case-web-v0.2/index.html`：沿用润思初版视觉与八章结构；第一章三处占位替换为 A22 `01-map-overview.png` / `05-gazette.png` / `11-market-mobile.png`（16:10 与 390×844）并接入 A23 三段录屏链接；第六章接入 A13 60 秒 `<video>` 并保留 CC-BY-NC 4.0 提示与内部分享边界；G04 占位卡回填为双 Skill 实操摘要；字体/图片/图标/Skill 包全部本地化为相对路径；修复移动端表格容器溢出与视频容器裁切
  - `05-production/case-web-v0.2/ASSET-INDEX.md`：A13/A22/A23 及随包资源索引、许可与浏览器验收结果
  - `05-production/case-web-v0.2/G04-双Skill实操记录.md`：调用顺序、两段提示词来源、产物与 1440/390 验收记录
  - `05-production/case-web-v0.2/README.md`、`serve.py`：装配与本地预览说明（支持 HTTP Range 拖动视频进度）
  - `03-assets/gaps-and-requests.md`、`02-workflow/cross-agent-handoff.md`、`04-evidence/evidence-index.md`、`06-outputs/version-matrix.md`、`05-production/README.md`、`README.md`：G04 / H04 / P-C04 标为已解决，新增 E30 与 V0.2.2 映射
- **证据与素材变化**：新增 E30；A13、A22、A23 与 A02/A05 本地相对路径接入；大体积媒体按约定不提交 Git
- **待补充 / 已知缺口**：G01、G02、G03、G06（7 秒导览源文件）、G07（Coolify 脱敏截图与运营反馈）、G09 部分、G10–G12；见 [缺口清单](03-assets/gaps-and-requests.md)
- **对应衍生输出**：案例网页 V0.2 收尾版（仅团队内部分享，不擅自公开发布）

## V0.2.1-r1（正式制作启动：视频 V0.1 初版 + 润思执行输入）｜2026-12-23

- **基线产品版本 / commit**：**展示版本冻结为 V0.4.2 / `7f4c03b`**（2026-12-23 20:19:22 发布）；历史素材 `6f09184`；不追踪后续产品更新
- **本版目标**：按已通过大纲直接产出可观看的内部分享视频初版与可直接交润思双 Skill 执行的输入材料，不扩大案例包文档范围、不新增管理流程
- **新增 / 更新**：
  - 视频工程 `galaxy-mall-share-v0.1/`（本机受控路径，不入 Git）：7 章合成 + 40 个镜头 + 28 句 Edge 晓晓旁白 + 原创可商用氛围配乐，覆盖七个核心点位；新旧对比分屏（S05）；G01/G02/G04/G07 独立可替换占位段落
  - `05-production/web-draft-v0.2.md`：附「可直接交给润思双 Skill 的执行输入」（`xruns-design` 与 `xruns-project-showcase` 提示词、本机素材路径表、`@PLACEHOLDER:Gxx` 约定）
  - `05-production/music-and-licensing-v0.2.md`：登记实际采用的原创程序化配乐及其可商用边界
  - `06-outputs/version-matrix.md`：补录展示版本冻结与视频 V0.1 初版映射
- **证据与素材变化**：无新证据编号；沿用 E01–E29、A01–A06、A13–A19、A21–A24
- **待补充 / 已知缺口**：G01/G02/G04/G06/G07/G10 保持占位，不阻塞观看与网页实施
- **对应衍生输出**：内部分享视频 V0.1 初版（11:30 / 1920×1080 / 30 fps）；同源网页 V0.2 待润思 Agent 执行

## V0.2.1（V0.4.2 新版成果与制作稿补齐）｜2026-12-23

- **基线产品版本 / commit**：**当前线上 V0.4.2 / `7f4c03b`**（2026-12-23 20:19:22 Coolify 发布，E26）；历史素材 `6f09184`；分支后续 `008be7b`（PR #23 / Issue #22）尚未部署；文档分支 PR #20
- **本版目标**：核验 V0.4.2 验收与发布事实，补采新版截图与录屏，将视频与网页制作稿成果层切换至新版，历史过程与 60 秒宣传片保持不动
- **新增 / 更新**：
  - `05-production/web-draft-v0.2.md`：同源八章网页制作稿，V0.4.2 成果层、A22/A21/A23 适配、润思双 Skill 分工与 `[待补：G04]` 占位
  - `05-production/shared-script-v0.2.md`、`voiceover-v0.2.md`、`storyboard-v0.2.md`、`asset-requirement-matrix.md`：成果层由 `[待补：V-NEW]` 切换至 V0.4.2；S05 新旧对比分屏填实（左 `6f09184` / 右 `7f4c03b`）；N03/N04/N15/N17 与对应屏幕文字更新
  - `01-story/timeline.md`、`README.md`、`decisions.md`：补录 V0.4.2 验收与发布、D10、F10–F11；`03-assets/asset-registry.md` 与 `gaps-and-requests.md` 登记 A21–A24 与缺口状态；`04-evidence/evidence-index.md` 新增 E26–E29；`06-outputs/version-matrix.md` 补录 V0.4.2 与 V0.2.1
- **证据与素材变化**：E26–E29；A21–A24；A13/A14 历史素材保留
- **待补充 / 已知缺口**：G01–G04、G06（7 秒导览源文件）、G07（Coolify 控制台脱敏截图与真实运营反馈）、G10；详见 [缺口清单](03-assets/gaps-and-requests.md)
- **对应衍生输出**：V0.2 内部分享视频与同源案例网页制作稿（已完成，成品待渲染/实施）

## V0.2（内容制作稿）｜2026-12-23

- **基线产品版本 / commit**：已核实基线线上 V0.4.1 / `1d93d4b`；**成果展示优先采用今日实际验收的新版本（`[待补：V-NEW]`）**；历史素材采集基线 `6f09184`；文档分支 `docs/galaxy-mall-case-study-v0.1`（PR #20）
- **本版目标**：策划通过后直接产出 V0.2 共用内容底稿、旁白全稿、分镜初稿与配乐许可，覆盖七个分享重点，不等待全部历史资料到齐
- **新增**：
  - `05-production/shared-script-v0.2.md`：七章同源母稿（成果 / 创意 / 设计 / 开发 / 部署 / 传播与案例包 / 复用），含版本分层与新版验收后局部替换方式
  - `05-production/voiceover-v0.2.md`：N01–N28 约 11.5 分钟旁白全稿、时间码与屏幕文字
  - `05-production/storyboard-v0.2.md`：S01–S32 分镜初稿，逐镜标注素材编号、版本、替代方案与 `[待补：V-NEW]` / `[待补：Gxx]` 占位
  - `05-production/music-and-licensing-v0.2.md`：可商用配乐选型口径，明确不沿用 A17 CC-BY-NC 4.0 曲目
- **更新**：`05-production/README.md`、`outline-v0.2.md`、`asset-requirement-matrix.md`（策划状态改为已通过）；`06-outputs/version-matrix.md` 登记 V0.2 内容稿与新版预留位
- **证据与素材变化**：无新增证据编号；复用 A01–A06、A13–A19 与 E01–E25；`[待补：V-NEW]` 待新版验收后统一补充截图与录屏
- **待补充 / 已知缺口**：G01、G02、G04、G07 原始资料与 `[待补：V-NEW]` 新版界面；详见 [缺口清单](03-assets/gaps-and-requests.md)
- **对应衍生输出**：V0.2 内部分享视频（旁白与分镜初稿已完成，成品待渲染）+ 同源案例网页（内容与素材适配口径已确定）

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
