# 接入与发布

## 权威源与展示
规范维护在 [dq-toolkit 的 runs-design 目录](https://github.com/xrundaLab/dq-toolkit/tree/main/runs-design)。Markdown、tokens.json 与示例源码是规范源；`docs/index.html` 是派生的单文件站点快照，保留版本号。HTML 不依赖网络请求、CDN 或其他本地文件；可直接打开，也可复制完整源码至润思 HTML 页面。是否允许完整文档标签、内联 JS/CSS 与交互需在润思宿主实际验证；不要将私有信息发布到公开站点。

## Agent 接入
业务仓库的根 AGENTS.md 中写入：

```text
设计任务遵循 RunS Design，规范来源为https://github.com/xrundaLab/dq-toolkit/tree/main/runs-design；锁定已确认的 tag 或 commit，优先本地 checkout。
先读 README.md、DESIGN.md、tokens.json、interaction.md、AGENTS.md；涉及 AI 功能再读 ai-interaction.md，按产品形态读 patterns/web.md、patterns/plugin.md 或 patterns/mobile.md。
继承项目实际组件版本；不可擅自更换组件库、覆盖宿主或改动业务权限。交付注明规范版本、偏差和未验证项。
无法访问规范时先说明缺口，使用经授权的同版本本地副本。
```

初期可在本机相邻目录 clone 规范仓库；也可随项目保存一份固定版本的规范快照。云端 Agent 需要具备仓库读权限或上传快照。不要只提供可视化网站 URL 作为唯一 Agent 输入。Codex 自动读取的是工作目录路径中的 AGENTS.md，不会自动跨仓库读取；业务仓库需显式指向共享规范。

## 构建与检查

在 `runs-design/` 使用 Node.js 22.12 或更新版本。

```sh
npm ci
npm run build
npm run check
npx playwright install chromium
npm run test:browser
```

可用 `RUNS_DESIGN_CHROME` 指定本机 Chrome 可执行文件。测试覆盖本地文件离线运行、1600/390px 下的布局、主题切换、组件流程和静态无脚本模式。修改规范后同步检查 [checks/coverage.json](checks/coverage.json) 的历史规则与场景范围。GitHub 提交前使用 `git diff --check` 和 `git diff --name-only` 检查范围，然后走 PR 评审。团队确认版本后再创建 tag 或 release。

运行 `npx --yes --package=@ant-design/cli@6.7.3 antd info Button` 可查询上游 API。将 `info Button` 改为 `token Button`、`demo Select basic` 或 `design.md --lang zh` 可查 Token、示例源码与设计语言。CLI 结果用于理解上游；本仓库的最终有效参数取自随工程锁定的实际算法与组件。

## 发布产物与兼容性

| 产物 | 使用方式 | 能力 |
|---|---|---|
| [docs/index.html](docs/index.html) | 本地打开或导入完整 HTML | 真实交互、主题切换、搜索、完整规范、示例源码 |
| dist/index.html / site.js / site.css | 将整个 dist 目录作为静态站点提供 | 同一交互站拆分资源，以适配静态托管和外部脚本策略 |
| [docs/static.html](docs/static.html) | 本地打开或在脚本受限宿主试导入 | Productivity 真实组件初始画面、可见状态、完整规则和源码、双主题参数表；使用章节锚点，无实时搜索/换肤/演示操作 |

离线页面加载不需要 CDN，参考链接需要联网。完整单文件依赖内联脚本、内联样式及 Ant/X/Pro 动态注入的样式标签。若 CSP 禁止脚本，静态正文和预渲染内容仍在；可直接改用静态版。若 CSP 也禁止内联 CSS、style 属性，或导入器重写 DOM，则需实测视觉和交互是否保留。拆分站点仍包含预渲染样式标签和运行时样式注入。润思实际的 CSP、净化规则、可导入体积、完整文档标签、键盘及弹层行为均待验证。首次走查使用获准的测试页面。

## 快照范围

生成器通过锁定版本的 Ant 与 X 实际主题算法产生全局结果，通过各自样式模块注册的 Token 工厂生成组件级结果。Pro 默认从真实 Provider 读取有效 Token；ProTable 的表格、表单基础参数可在 Ant 组件组查找。快照记录全局与组件的命名 Token，CSS 选择器内临时计算值由上游样式实现控制。内部工厂入口随依赖锁定，升级后需重新核对覆盖和实际呈现。可视化对比表与 JSON 均由同一生成流程读取。

当前依赖审计记录 3 项低级别结果，涉及 Ant Design X 及其传递依赖 KaTeX、Mermaid。样例未启用公式或图表渲染。上游升级时复核依赖、组件 API 与快照。
