# RunS Design v0.3 · 润思产品设计体系

完整站本地开发与预览见 [PREVIEW.md](PREVIEW.md)。原版本背景与适用范围见下文。

2026-12-08 | 候选规范（DRAFT_FOR_VALIDATION） | 面向产品、设计、研发及 AI Agent

## 1. 定位
统一润思数字产品的设计语言与人机协作体验。覆盖 Web、Mobile、Plugin、Learning、Site；不要求相同布局、视觉密度或组件库。AI 交互属于跨端核心规范，不是独立终端。家友编辑部是首个业务型验证项目，家友情报图文生成是建议的 AI 验证项目。

RunS Design 以成熟设计体系为底座，维护润思必要的品牌适配、业务扩展和经验证的差异。各产品可继续使用现有技术框架与组件库。

## 2. 继承关系
- **[VIS]** 品牌识别参考：三项品牌 HEX、正式 Logo 与授权规则；完整版中的 UI、字体、圆角与动效建议不作为产品强制规范。
- **[ANT]** 通用组件、交互与默认主题以 [Ant Design](https://ant.design/) 和 [design.md](https://ant.design/design.md) 为底座。
- **[X]** AI 设计参考 [Ant Design X RICH](https://x.ant.design/docs/spec/introduce-cn/) 与 [组件总览](https://x.ant.design/components/overview/)；结合 [Microsoft HAX](https://www.microsoft.com/en-us/haxtoolkit/ai-guidelines/) 校验用户控制与恢复。
- **[RUNS]** 本包新增的品牌适配、创作协作约定均为候选规则，不宣称属于原 VIS 或上游标准。

适用顺序：业务权限、安全和平台强制要求 > VIS 品牌底线 > 已确认的宿主/产品适配 > RunS 通用规范 > 对应版本上游默认。冲突时明确记录，不自行覆盖现有产品；业务需求不构成越权理由。

## 3. 快速开始

### 团队同事

- **产品经理**：先用通用交互规则写清主流程、权限和异常状态，再选场景规范制作 HTML 原型。AI 功能补充任务确认、执行反馈与成果应用流程。
- **设计师**：从视觉基础、主题参数和宿主约束开始。走查时对照通用交互和场景规范，检查主次操作、空态、失败态与可访问性。
- **研发**：核对业务仓库依赖版本，优先选已有组件，再按主题参数局部适配。记录产品例外及实际验证结果。
- **非技术同事**：下载[单文件规范站](docs/index.html)，用浏览器打开后按章节浏览或搜索。

| 文件 | 用途 |
|---|---|
| [DESIGN.md](DESIGN.md) | 核心视觉语言与品牌适配 |
| [tokens.json](tokens.json) | VIS、Productivity 覆盖与语义标签 |
| [interaction.md](interaction.md) | 通用交互与反馈 |
| [ai-interaction.md](ai-interaction.md) | 跨端 AI 交互和 RICH 范式 |
| [AGENTS.md](AGENTS.md) | Agent 工作约定和交付自检 |
| [Web](patterns/web.md) · [Mobile](patterns/mobile.md) · [Plugin](patterns/plugin.md) | 场景适配及宿主边界 |
| [effective-theme.json](effective-theme.json) | 生成的 Ant Default / Productivity 有效主题及来源 |
| [site/catalog.mjs](site/catalog.mjs) | 示例清单、使用规则、Token 与上游链接 |
| [USAGE.md](USAGE.md) · [CHANGELOG.md](CHANGELOG.md) | 接入、变更与生成脚本 |

### AI Agent

1. 优先读取本 README、[DESIGN.md](DESIGN.md)、[tokens.json](tokens.json)、[interaction.md](interaction.md) 和 [AGENTS.md](AGENTS.md)，同时读取实际业务需求、产品上下文及对应组件版本。查最终值时读 effective-theme.json；按 site/catalog.mjs 定位示例源码。
2. 涉及 AI 时追加 [ai-interaction.md](ai-interaction.md)。按需选读 [Web](patterns/web.md)、[Mobile](patterns/mobile.md) 或 [Plugin](patterns/plugin.md)，无需扫描整个仓库。Learning 和 Site 暂用通用规则与现有产品约束，分别保留课程视觉与网站品牌表达空间。
3. 正式任务固定已确认版本或 Git commit。跨仓库链接需要读权限和实际读取。访问受限时说明缺口，并使用经授权、版本明确的本地副本。
4. 按 AGENTS.md 自检，交付时注明规范版本或 commit、规范偏差及未验证事项。

### 可复制的接入指令

**ChatGPT 或其他 AI 生成 HTML 产品原型**

```text
按我的业务需求生成可离线预览的单文件 HTML 原型。规范入口 https://github.com/xrundaLab/dq-toolkit/tree/main/runs-design 。使用我指定的 commit 或确认版本，先实际读取 README.md 的 AI Agent 快速开始所列文件，再按页面类型选读场景规范。使用明确标记的假数据，覆盖关键流程与异常状态。无法访问时说明并使用经授权的本地副本。对照 AGENTS.md 自检，报告版本、偏差和未验证事项。
```

**Codex 开发现有产品 UI**

```text
在当前产品仓库实现所述 UI。设计规范 https://github.com/xrundaLab/dq-toolkit/tree/main/runs-design 。按任务指定 commit 或确认版本读取 README.md 及其 Agent 基础和场景文件。检查业务仓库约定、依赖版本与现有组件，复用当前框架、组件和宿主约定。无法访问时说明并使用经授权的本地副本。按 AGENTS.md 自检并记录版本、偏差和未验证项。
```

**写入业务仓库 AGENTS.md**

```text
设计任务遵循 RunS Design https://github.com/xrundaLab/dq-toolkit/tree/main/runs-design 。本项目采用 <填写已确认 tag 或 commit>。任务开始时实际读取该版本 README.md 及 Agent 阅读清单，按业务场景追加文件。无访问权限时说明缺口，并采用经授权的同版本本地副本。按 RunS Design AGENTS.md 自检，交付注明版本、偏差和未验证事项。
```

## 4. 验证与治理
- A 家友编辑部：验证稿件列表、详情、投稿确认（宿主）、审核/退回/重新提交；使用独立业务原型，不在本包维护第二份原型。
- B 家友情报图文生成（建议）：验证输入、批量任务、部分失败、预览、单页重试、人工质检与成果应用。
- 两场景记录实际页面、偏差、原因、修订建议；仅重复且可复用的问题进入通用规范。业务专属规则留在 PRD。
- 通过实际项目验证并经团队确认后考虑冻结 v0.3；后续采用版本号、变更记录和明确适用项目。主题差异参数只在 tokens.json 维护。站点 HTML 是源文件的派生快照，更新后重新生成；不得单独修改站点规则。
- 暂不建设自研组件库、完整 Figma 库、复杂站点平台、自动化检查平台或强制迁移旧项目。

## 5. 上游参考与核验

核验日期 **2026-12-07**。以下为 v0.2 核验记录。v0.3 展示工程的精确依赖、选型与上游依据见 [references.md](references.md)；业务项目继续依各自版本核对。

| 参考 | 用途与继承方式 | 核验结果 |
|---|---|---|
| Ant Design [官网](https://ant.design/) · [设计规范](https://ant.design/docs/spec/introduce-cn/) · [GitHub](https://github.com/ant-design/ant-design) | 通用视觉、交互、组件底座 | 内容可读，官网显示 6.7.3 |
| Ant Design [For Agents](https://ant.design/docs/react/for-agents-cn/) · [design.md](https://ant.design/design.md) · [design.md 使用指南](https://ant.design/docs/react/design-md-cn/) · [CLI](https://ant.design/docs/react/cli-cn/) | Agent 读取上游视觉语言和组件信息 | For Agents 经官网导航可读。原始 design.md 已直读，文件标记 alpha。官网使用指南提供 CLI 获取方式 |
| Ant Design [主题定制](https://ant.design/docs/react/customize-theme-cn/) · [v5 主题定制](https://5x.ant.design/docs/react/customize-theme-cn/) · [组件](https://ant.design/components/overview-cn/) · [图标](https://ant.design/components/icon-cn/) | 按项目版本选组件、参数和图标 | 主站内容可读，主题与组件页显示 6.7.3，图标页抓取显示 6.7.2。v5 入口为前序参考 |
| Ant Design X [官网](https://x.ant.design/) · [RICH](https://x.ant.design/docs/spec/introduce-cn/) · [组件](https://x.ant.design/components/overview/) · [GitHub](https://github.com/ant-design/x) | AI 原生交互底座 | 内容可读，官网显示 2.10.0 |
| [Ant Design Mobile](https://mobile.ant.design/) · [官方仓库](https://github.com/ant-design/ant-design-mobile) | 移动 Web 组件参考 | 官网抓取无正文，官方仓库内容可读，版本未锁定 |
| Apple [Human Interface Guidelines](https://developer.apple.com/design/human-interface-guidelines/) · [官方 Markdown](https://developer.apple.com/design/human-interface-guidelines.md) | iOS 平台习惯与交互参考 | 官方 Markdown 可读，版本未标明 |
| [Material Design](https://m3.material.io/) · [Android 官方实现说明](https://developer.android.com/develop/ui/compose/designsystems/material3) | Android 平台习惯、主题和组件参考 | 官网抓取需 JavaScript，官方实现说明可读，参考代际为 Material 3 |
| Microsoft [HAX Toolkit](https://www.microsoft.com/en-us/haxtoolkit/) · [人机交互指南](https://www.microsoft.com/en-us/haxtoolkit/ai-guidelines/) | 校验 AI 用户控制、反馈与恢复 | 内容可读，版本未标明 |
| [RunS VIS 总 Issue](https://github.com/xrundaLab/.github-private/issues/1) · [品牌指南评论](https://github.com/xrundaLab/.github-private/issues/1#issuecomment-4448654314) | 品牌色、Logo 与授权依据 | 总 Issue 已用授权账号确认可读。品牌约束沿用候选包的前序核验记录 |
| [润思官方品牌使用指南](https://xruns.cn/about/VI.html) · [VIS 完整版](https://github.com/user-attachments/files/27749525/RunS_VIS_.1.md) · [品牌使用指南附件](https://github.com/user-attachments/files/27749324/RunS.md) | 品牌出处及审批追溯 | 官网可访问。两个附件链接匿名请求均返回 404，可从授权 Issue 追溯。文件版本与资产审批状态待确认 |
| [银河 AI 学 Figma](https://www.figma.com/design/HP0PfG2Ypuicc9p5EwNhth?node-id=205-1166) | 产品视觉参考 | 授权读取确认目标为返回图标实例，含两个向量层。全局视觉规则和版本待确认 |

候选包记录两份 VIS 资料的青绿 HEX 一致，品牌指南的 RGB 红通道误写为 211。候选基准沿用 `#D4FB79`（212, 251, 121）。各产品实际框架和组件版本、宿主弹窗、原生 App 样式、生产任务接口及主题配置仍待验证。

## 6. 可视化规范站

下载 [docs/index.html](docs/index.html) 用浏览器离线打开。站点保留章节导航和搜索，并用 Ant Design、Ant Design X、ProComponents 的实际运行例展示单一润思主题。示例数据均为模拟。交互需 JavaScript。脚本受限时，使用 [docs/static.html](docs/static.html) 浏览真实组件预渲染画面、完整正文、双主题参数和示例源码。

在 `runs-design/` 下用 Node.js ≥22.12 执行 `npm ci`、`npm run build`、`npm run check`。构建同样产出 `dist/index.html` 及单独的 JS/CSS，详见 [USAGE.md](USAGE.md)。

## 7. 维护与贡献

通过 GitHub Issue 提出问题、适用场景和验证证据，通过 PR 评审规范变更。记录上游来源、修改理由、影响范围和验证状态，并在 [CHANGELOG.md](CHANGELOG.md) 与 Git commit 中留痕。个别产品的例外记录在业务文档，可复用的差异经过实际项目验证后由团队确认纳入并冻结。更新源文件后重新生成 HTML，业务项目按需升级锁定版本。
