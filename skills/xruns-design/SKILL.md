---
name: xruns-design
description: 按润思 xRunS Design 设计、实现或审查报告、PPT 演示文稿、数据看板、产品原型、Web、移动端、插件和 AI 界面，查询润思品牌资产、主题 Token、真实组件及 Demo。适用于指定润思视觉规范或已采用该体系的项目。单纯研究、数据分析和文字编辑无需触发。
---

# 润思 xRunS Design

以用户指定的输出形式、项目技术栈和业务权限为准。仅咨询时直接给规则或示例，仅审查时给出具体问题与证据。以下路径相对本 Skill 目录。

## 读取对应版本

运行 `python3 scripts/design.py` 获取规范目录、版本、候选状态、组件依赖和 Logo 路径。安装包自带发布时的规范快照，仓库开发时直接使用同仓 runs-design。项目指定其他版本时，用 `--root /实际路径/runs-design` 指向该版本，记录其提交。缺少资料时说明缺口，勿拿另一版本冒充。只需 Python 3.9+。

读取该目录的 AGENTS.md、README.md、DESIGN.md、interaction.md 和 tokens.json。按任务追加以下资料。

- 制作或审查 PPT、PPTX 和幻灯片时，读取本 Skill 的 [PPT 制作指南](references/ppt.md)，使用规范目录里的 site/logo.svg。字号、版式为试用建议，保留已有优秀构图。依据用户要求选择演示文稿工具，交付前逐页渲染检查。
- 桌面与独立网页报告读 patterns/web.md。后台列表、表单、工作台再读 patterns/pro.md。
- 移动端读 patterns/mobile.md，核实触控和安全区。插件读 patterns/plugin.md，嵌入区域沿用宿主，独立页按 Web 处理，样式限定在自身容器。
- AI 工作流读 ai-interaction.md，区分生成、预览、保存与发布。案例见 cases.md。报告由 AI 编写本身无需增加对话界面。

## 选择和实现

- 依据内容选择组件。下列命令返回目录链接、示例标识和有效参数来源。用 --source 限定分站，--limit 控制条数。目录缺失时可查 [在线目录](https://xrundalab.github.io/dq-toolkit/catalog/) 和 site/catalog.mjs，后者的 source 对应 site/demos/ 下的 JSX 文件。

  ```sh
  python3 scripts/design.py 统计 --source antd
  python3 scripts/design.py Table --component Table --token colorPrimary
  python3 scripts/design.py Sender --source x --component Sender
  python3 scripts/design.py button --source mobile
  ```

- 对照目标项目依赖和 Demo 源码确认 API。可用时按 USAGE.md 调用官方 antd Skill、CLI 或 X Skills 查上游用法。技术引用保留出处和许可。中文品牌用“润思”，英文用“xRunS”，需要标识时直接用 site/logo.svg。
- Web React 使用真实组件，参考 site/examples.jsx 的 themeConfig，在应用根节点使用 `<ConfigProvider theme={{ ...tokens.antdTheme, cssVar: { key: "xruns" } }}>{children}</ConfigProvider>`。tokens 来自本次锁定的 tokens.json。AI 和 Pro 按需核对目标包的实际导出。直接复制站点 ThemeProviders 曾在独立构建中遇到 ProConfigProvider 未定义，普通报告无需引入 Pro。有效值查 effective-theme.json 的 productivity，核对来源和版本。品牌色、操作色、语义状态分别取 brand、antdTheme.token、statusTags。既有非 React 工程按语义映射并说明差异。
- 报告优先保留结论、依据、口径和来源。仅对有比较价值的数据用统计、表格或图表，明确单位、样本与时间。图表兼顾标签和非颜色区分。按需提供筛选和章节导航。打印、PDF 或幻灯片要展开关键内容，避免依赖悬停和滚动。离线 HTML 需打包必要资源。保留用户原始事实和不确定性。
- 产品页面根据实际能力处理空、加载、失败、权限及恢复。示例数据明确标注。避免把演示操作写成已完成的业务动作。

## 验收

按规范 AGENTS.md 检查适用项。网页实测关键路径、窄屏和桌面布局、焦点、对比度及实际组件计算样式，核对主色和状态。静态交付逐页检查分页、裁切、图例与引用。审查时指出具体页面、规则、实测差异和修正方式。交付说明规范版本与状态、使用的组件、已测范围和遗留差异。候选标记写入交付说明，避免混入研究结论。
