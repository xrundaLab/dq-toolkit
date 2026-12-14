# RunS Design · Agent 使用规范 v0.3

适用设计、HTML 原型和前端开发任务。候选规范未冻结前，结果标记 DRAFT_FOR_VALIDATION。

## 1. 输入
读取本包 README、DESIGN.md、tokens.json、interaction.md；AI 功能增加 ai-interaction.md；按场景选择 patterns/ 下文件。读取具体 PRD、参考截图及现有实现约束。可访问时读取 https://ant.design/design.md 与 https://x.ant.design/docs/spec/introduce-cn/；查实际组件版本文档。无法读取时列明，不伪称已验证。

## 2. 工作规则
先确认页面归属、目标、信息结构、关键状态和业务权限，再选择成熟组件；只在有影响的关键约束缺失时澄清。品牌差异消费 tokens.json，其余视觉参数继承实际组件版本或对应语义映射，场景例外明确记录。原型使用假数据并显式标记，不连接生产写入。不得自行换库、改宿主、追加业务权限、虚构执行状态或确认操作已发生。未经授权不提交仓库变更。

## 3. 输出与验收
交付可检查的页面/原型、适用规范版本、差异说明、未覆盖状态及实现假设。设计与研发共同确认以下条目（不适用项注明理由）：
- [ ] 品牌资产、色彩及主交互色使用正确；主题未污染宿主。
- [ ] 页面类型、字号、间距、圆角与场景规范相符；主次操作明确。
- [ ] 实际组件及平台版本已核对；没有未经要求的组件库迁移。
- [ ] 常规、空、加载、失败、无权限状态有对应反馈；失败保留必要输入。
- [ ] 状态不只用颜色；对比度、焦点、触控目标及窄屏/缩放已检查。
- [ ] AI 入口说明能力；任务范围、版本和对象清楚。
- [ ] 执行状态真实；取消、重试、部分失败符合实际能力。
- [ ] AI 成果可预览、应用；生成与保存/投稿/发布独立；无越权操作。
- [ ] 高影响操作确认；用户拒绝及异常恢复可走通。
- [ ] 交付标记原型/生产状态；已知缺口及假设如实列出。

## 4. 可复制任务前缀
> 本任务遵循 RunS Design v0.3。先读取 DESIGN.md、tokens.json、interaction.md、适用 patterns；涉及 AI 功能时读取 ai-interaction.md。继承 Ant Design/Ant Design X，优先复用现有项目组件；仅按规范做品牌与场景适配。不自行扩展业务流程或权限。交付时对照 AGENTS.md 验收，并列出偏差、未验证项及需要确认的决定。

## 5. 变更回流
记录：项目/页面、规范版本、问题、截图或复现、影响范围、解决方案、是否通用、批准状态。重复发生且有跨项目价值时提议更新通用规范；否则留在产品文档。冻结及发布由团队决定，不由 Agent 自行宣布。

## 6. 跨仓库接入
业务仓库根目录的 AGENTS.md 应声明已授权的本地路径或 [RunS Design 仓库入口](https://github.com/xrundaLab/dq-toolkit/tree/main/runs-design)，并锁定 tag 或 commit。跨仓库引用需要具备读权限并实际读取。访问受限时说明缺口并使用经授权的同版本本地副本。先读取核心文件，再按任务读取场景文件；不必扫描全部目录或以网页截图替代源文档。参见 USAGE.md。

## 7. 获取实际参数与示例

- 以 tokens.json 获取 VIS、Productivity 输入覆盖和五组语义标签。在 effective-theme.json 下选择 `ant` 或 `productivity`，再查 `global.antd`、`global["@ant-design/x"]`、`components` 或 `proProvider`。每项含数值与来源；变更生成结果须重新构建。
- 从 [site/catalog.mjs](site/catalog.mjs) 查规则、Token 和上游链接，按 `source` 与 `component` 读取 `site/demos/`；站内链接 `#example-<id>` 可定位同一条示例。
- 查 [官方 CLI](https://ant.design/docs/react/cli-cn/) 支持的 `antd info Button`、`antd token Button`、`antd demo Select basic`、`antd design.md --lang zh`。使用 [Ant CLI Skill](https://github.com/ant-design/ant-design-cli/tree/main/skills/antd) 与 [X Skills](https://x.ant.design/x-skills/skills-cn)，先读 Skill 及目标项目的实际锁定版本。
- 修改规范后使用 `npm run build && npm run check`，运行浏览器验收 `npm run test:browser`；变更已有规则时在 CHANGELOG.md 记录来源、原因和适用边界。具体命令见 [USAGE.md](USAGE.md)。
