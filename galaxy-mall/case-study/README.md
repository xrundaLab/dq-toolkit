# 银河 Mall 产品实践案例包｜Case Study Kit

> **案例包版本：V0.2.1（V0.4.2 新版成果与视频/网页制作稿）** · 建立日期：2026-12-23 · 基线：[Issue #19](https://github.com/xrundaLab/dq-toolkit/issues/19)
> 对应产品基线：**当前线上 V0.4.2（提交 [`7f4c03b`](https://github.com/xrundaLab/dq-toolkit/commit/7f4c03b2a574207cb7f6ab340c9cfc1aa18f78b7)，2026-12-23 20:19:22 北京时间 Coolify 发布）**；V0.4.1 `1d93d4b` 与 60 秒宣传片/历史录屏 `6f09184` 均按真实历史保留，用于新旧版本对比；PR #23 `008be7b` 已合入分支但尚未部署。文档分支基于 `codex/add-galaxy-mall`，[PR #20](https://github.com/xrundaLab/dq-toolkit/pull/20)（未合并、未部署）。

## 它是什么

以银河 Mall 为真实案例，记录一个 AI 原生产品从创意、设计、人与 Agent 协作、工程开发、部署上线，到传播推广与持续运营的完整路径。它不是产品宣传片脚本，而是**面向人和 Agent 的共享内容与证据母稿**：同事可据此理解与复刻，视频制作 Agent 与网页制作 Agent 据此消费同一套事实和素材，衍生内部分享视频、版本迭代视频、网页与 PPT。

## 一页速览

| 读者 | 先读 | 能得到什么 |
| --- | --- | --- |
| 同事 / 管理者（DQ 审核入口） | [01-story](01-story/README.md) → [05-production/shared-script-v0.2.md](05-production/shared-script-v0.2.md) → [03-assets/gaps-and-requests.md](03-assets/gaps-and-requests.md) | 为什么做、做了什么、V0.2 共用底稿与集中留存的关键事实疑问、分布式资料分工 |
| 视频 / 网页 / PPT Agent | 本页 → [04-evidence/evidence-index.md](04-evidence/evidence-index.md) → [03-assets/asset-registry.md](03-assets/asset-registry.md) → [05-production/shared-script-v0.2.md](05-production/shared-script-v0.2.md) → [05-production/voiceover-v0.2.md](05-production/voiceover-v0.2.md) / [storyboard-v0.2.md](05-production/storyboard-v0.2.md) → [06-outputs/version-matrix.md](06-outputs/version-matrix.md) | 已核实事实、证据锚点、素材来源、旁白与分镜、版本对应关系、验收口径 |
| 各资料供给 Agent | [02-workflow/cross-agent-handoff.md](02-workflow/cross-agent-handoff.md) → [03-assets/gaps-and-requests.md](03-assets/gaps-and-requests.md) | 统一交接单、分工、获取方式与必要性 |
| 复刻实践者 | [02-workflow/replication-guide.md](02-workflow/replication-guide.md) | 输入、步骤、约束、输出与验收方式 |

## 目录结构

```text
galaxy-mall/case-study/
├── README.md                  # 案例入口（本文件）
├── CHANGELOG.md               # 案例包版本记录与模板
├── 01-story/                  # 背景、产品定位、时间线、关键决策与修正
├── 02-workflow/               # 工具与 Skill 清单、人与 Agent 协作、复刻指南
├── 03-assets/                 # 素材登记清单、视觉/截图盘点、待补素材清单
├── 04-evidence/               # 证据索引、GitHub/部署证据、对话摘录占位
├── 05-production/             # 视频脚本、分镜、网页大纲（V0.2 制作区）
└── 06-outputs/                # 视频/网页/PPT 成果索引与版本对应矩阵
```

## 事实分级约定

所有陈述必须带状态，禁止把规划或推测写成既成事实：

| 标记 | 含义 | 使用要求 |
| --- | --- | --- |
| **已实现 / 已核实** | 有 GitHub 提交、PR/Issue、README、线上地址或本机文件可核对 | 附证据编号（见 [证据索引](04-evidence/evidence-index.md)） |
| **已确认规划** | 已在 Issue / 产品路线中明确列出，但尚未开发验收 | 标注来源 Issue 与规划版本，不得写成已上线 |
| **待核实** | 仅见于口述、回忆或本地未提交快照，尚缺权威来源 | 明确写清缺什么、找谁确认，确认前不进入对外宣传 |
| **待补充** | 已知存在缺口（如历史对话、录屏），尚未取得 | 登记在 [素材缺口清单](03-assets/gaps-and-requests.md) |

## Agent 消费契约

- **输入**：本 README 指定的 `01-story`～`04-evidence`；如需制作衍生内容，再读取 `05-production` 与 `06-outputs`。
- **步骤**：先读事实分级与时间线 → 按证据编号核对引用 → 从素材登记清单挑选可用素材 → 在 `05-production` 写脚本/大纲 → 交付时在 `06-outputs` 登记版本对应关系。
- **约束**：不编造历史对话、用户反馈、业务数据或截图；不把 V0.4.2 本地未提交预览当成已上线版本；不把规划写成已实现；不提交密钥、密码、真实成员表、生产数据库与临时凭证；大体积视频/录屏只登记受控位置链接，不提交 Git。
- **输出**：V0.1 已产出骨架、事实母稿、时间线、工具与协作清单、素材登记与证据索引、版本矩阵模板；V0.2 起产出视频/网页/PPT 及其索引。
- **证据**：[04-evidence/evidence-index.md](04-evidence/evidence-index.md) 为唯一证据编号入口；每条关键事实至少关联一个证据编号。
- **验收**：对照 [Issue #19 验收标准](https://github.com/xrundaLab/dq-toolkit/issues/19)——人能理解「为什么做、如何做、如何复用」；Agent 能从本 README 找到输入、步骤、约束、输出、证据与验收方式；素材可跨视频与网页复用；历史版本可追溯；不影响产品开发。

## 安全与协作边界

1. 本案例包**仅文档变更**，不修改产品代码、不触发部署、不合并分支。
2. 文档分支 `docs/galaxy-mall-case-study-v0.1` 基于产品开发分支 `codex/add-galaxy-mall` 建立，PR 目标为开发分支而非 `main`，避免与 Codex 并行开发冲突。
3. 案例包版本、产品版本、视频/网页版本独立管理；每次输出必须登记产品版本或 commit、案例版本、日期与链接（见 [版本矩阵](06-outputs/version-matrix.md)）。
4. 历史对话、录屏、真实业务数据库与成员信息由维护者在受控环境提供；本仓库只保留脱敏摘录与文件索引。

## 当前状态（V0.2.2 案例网页收尾交付）

- **V0.4.2 已核验并补齐成果素材**：生产发布回执与验收文档（E26–E27、A24）、13 张整改复验截图（A21）、从干净 `7f4c03b` 采集的 11 张实机截图（A22）与 3 段操作录屏（A23）；G05、G08 已解决，G07 部分覆盖。
- **V0.2 视频/网页制作稿已完成**：[共用内容底稿](05-production/shared-script-v0.2.md)、[旁白全稿](05-production/voiceover-v0.2.md)、[分镜初稿](05-production/storyboard-v0.2.md)、[网页制作稿](05-production/web-draft-v0.2.md) 与 [配乐与许可](05-production/music-and-licensing-v0.2.md)；成果层以 V0.4.2 为主，历史层保留 60 秒宣传片与 A14 录屏并做新旧对比（S05）。
- **版本边界**：`008be7b`（PR #23 / Issue #22）已合入分支尚未部署；#21、#13 余项、#14、#17、#18、#12 均为规划，不写成已上线。
- **资料供给为分布式**：ChatGPT（G01–G03）、Codex（G07 技术）、润思 Agent（G04）、WorkBuddy（G06/G08/G09 自身盘点）、DQ（必要补充与决策验收）；按 [跨 Agent 交接模板](02-workflow/cross-agent-handoff.md) 提交。
- **案例网页 V0.2 收尾版已交付**：[case-web-v0.2/index.html](05-production/case-web-v0.2/index.html) 完成 A22/A23/A13 回填与 G04 实操记录（E30），全部资源相对路径、支持本地预览；1440×900 与 390×844 验收通过；仅用于团队内部分享，不擅自公开发布。
- **当前缺口**：G01–G03、G06（7 秒导览源文件）、G07（Coolify 控制台脱敏截图与真实运营反馈）、G10；G04 已解决；详见 [03-assets/gaps-and-requests.md](03-assets/gaps-and-requests.md)。

## 相关链接

- [产品 README](../README.md) · [产品定位与路线](../README.md#发展路线) · [galaxy-mall Skill](../../skills/galaxy-mall/SKILL.md)
- [案例包建设任务 Issue #19](https://github.com/xrundaLab/dq-toolkit/issues/19) · [产品主 PR #5](https://github.com/xrundaLab/dq-toolkit/pull/5) · [线上体验地址](https://kikisunny-galaxy.labs.xrunda.com/#live/home/0/0)
