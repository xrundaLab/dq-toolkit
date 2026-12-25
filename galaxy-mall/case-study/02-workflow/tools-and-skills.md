# 工具与 Skill 清单｜Tools & Skills

名称均在仓库源码、Issue 或提交中核验；未核验的按「待补充」处理，不使用别名冒充实际名称。

## 一、本仓库 Skill（已核实名称）

| 实际名称 | 路径 | 状态 | 在银河 Mall 案例中的角色 | 证据 |
| --- | --- | --- | --- | --- |
| `galaxy-mall` | `skills/galaxy-mall/SKILL.md`；`CAPABILITIES.md` | **已实现**（V0.4.2 随产品分支迭代） | 离线整理项目生成中文上架 JSON 与三条推广语草稿；查询规则与作品；受托上架/更新、支持、反馈、管理员只读流水；V0.4.2 新增宣传素材管理、商报与版位查询、广告预览 `reviewUrl`、精确单次受托投放与取消；支持 `GALAXY_URL` / `GALAXY_TOKEN` 最小权限凭证与请求号防重 | E05、E10、E26、E27 |
| `xruns-design` | `skills/xruns-design/SKILL.md` | **已实现**（`xruns-design-v0.3.0-rc.1`，候选版） | 润思设计规范、主题 Token、组件与 Demo 查询；覆盖 Web/移动端/插件/报告/PPT；与 `xruns-project-showcase` 可选协作 | E02、E03 |
| `xruns-project-showcase` | `skills/xruns-project-showcase/SKILL.md` | **Draft / 已确认规划**（PR #15 未合并，尚未用银河 Mall 端到端实测） | 从 GitHub 仓库/本地项目与文档提炼事实清单与卖点，生成响应式 HTML 宣传页并做浏览器验收；规定与 `xruns-design` 的分工 | E02、E04 |
| `jiayou-morning-brief` | `skills/jiayou-morning-brief/SKILL.md` | 已实现（v1.0.0） | 仓库背景资产，与银河 Mall 无直接关系 | E03 |
| `jiayou-social-cards` | `skills/jiayou-social-cards/SKILL.md` | 已实现（v2.1.13） | 仓库背景资产，与银河 Mall 无直接关系 | E03 |

## 二、润思两个 Skill 协作制作网页（已核实规则，实操待补）

Issue #19 要求核验「润思两个 Skill 协作制作网页的步骤」。**已核实的官方分工**来自 `xruns-project-showcase/SKILL.md` 的「xRunS Design 协作」章节（E02）：

1. `xruns-project-showcase` 负责项目理解、营销策略、页面信息架构和 HTML 交付；`xruns-design` 负责可选的设计规范、主题 Token、组件及视觉验收；两者分工，不复制或硬编码另一 Skill 的全部规则。
2. 用户**明确指定** `xruns-design` 时：`xruns-project-showcase` 调用/读取已安装的 `xruns-design` Skill；按页面类型读取对应 Web 规范和主题配置；将客户品牌配置与通用组件分离；在交付说明中注明规范版本和适配差异。
3. 页面真实性与视觉门禁：不得把未实现、Mock 或规划能力包装成已上线；不伪造截图、评价与数据；优先复用项目真实 Logo/截图/地图；浏览器验收桌面与窄屏、关键交互、控制台与 404。
4. `xruns-design` 的使用入口：运行 `python3 scripts/design.py` 获取规范目录、版本、候选状态、组件依赖与 Logo 路径，再按任务读取 `AGENTS.md`、`README.md`、`DESIGN.md`、`interaction.md`、`tokens.json` 及对应 patterns。

**状态区分**：上述为 Skill 文档中已核实的协作规则；Issue #15 明确说明 `xruns-project-showcase` v0.1「尚未用银河 Mall 完成端到端实测」。实际为银河 Mall 制作网页的对话、提示词、调用顺序与验收记录**待核实 / 待补充**。

## 三、工程、部署与案例制作工具

| 工具 / 环境 | 版本或形态 | 用途 | 状态 |
| --- | --- | --- | --- |
| Git / GitHub CLI (`gh`) | Git 2.50.1 / gh 2.94.0 | 仓库操作、Issue/PR 读取与提交；本机 HTTPS 可用，SSH 22 端口不通 | 已核实（本机环境） |
| Node.js | 24 | 银河 Mall 服务端与测试（`npm run dev`、`npm test`） | 已核实（E05） |
| Python | 3.10+ | `galaxy-mall` Skill 与 `xruns-design` 脚本、静态资源包生成 | 已核实（E05、E02、E11） |
| SQLite | 应用内单实例，`/data` 持久卷 | 账号、会话、授权、回执、账本与 world 状态；`node backup.js` 生成一致性快照 | 已核实（E05） |
| Docker / `Dockerfile` / `compose.yaml` | 容器 3000 端口 | 仓库源码构建；`Dockerfile.live` 为线上恢复包参考 | 已核实（E05、E06） |
| Coolify | 团队内部部署平台 | 从 GitHub 构建并部署已验收提交 `1d93d4b`（V0.4.1）与 `7f4c03b`（V0.4.2）；关闭自动部署；`/health` 就绪检查 | 已核实（E09、E26） |
| GitHub Pages | `.github/workflows/pages.yml` | 构建发布 xRunS Design 规范站 `https://xrundalab.github.io/dq-toolkit/`（仅 `runs-design/**` 触发） | 已核实（E03） |
| Playwright / 浏览器自动化 | `1.66.1` | 60 秒宣传片 20 段真实录屏（A14）；V0.4.2 首轮验收截图 10 张（A08）与整改复验 13 张（A21）；从干净 `7f4c03b` 采集的 11 张实机截图（A22）与 3 段录屏（A23） | 已核实（A08、A14、A21–A23、E23、E27、E29） |
| HyperFrames | `0.10.60`（HeyGen 开源） | 60 秒宣传片工程与渲染（`npx hyperframes@0.10.60 check / snapshot / render`）；本机需 `HYPERFRAMES_CHROME_SANDBOX=0` | 已核实（E22、E24） |
| edge-tts / MusicGen / GSAP | `edge-tts` 7.4.2 晓晓；`facebook/musicgen-small`；GSAP 3.15.0 | 宣传片 12 句旁白、60 s 配乐（CC-BY-NC 4.0，非商业）、本地化动画库 | 已核实（E23、A17–A18） |
| ChatGPT 历史对话 | 未取得 | 早期原型设计与视频 Skill 识别过程 | **待补充**（由维护者提供） |
| 视频制作 Agent / 录屏工具 | 未取得 | 内部分享视频与迭代视频制作 | **待补充** |

## 四、关键提示词与输入输出（待补）

Issue #19 要求保留关键提示词、输入输出与验收标准。当前只有产品 README 与 Skill 文档中的**示例任务语句**可核验（E05、E10）：

- 「使用 `$galaxy-mall` 整理当前项目，先预览上架 JSON 和三条推广语」
- 「整理当前项目，生成银河Mall 上架 JSON，给我三条面向不同受众的推荐语，先预览。」
- 「从我这周可以支持的作品里找出三个效率工具，展示支持条件。」
- 「给指定作品支持 5 银河币，使用我的消费余额。」
- 「把我体验时遇到的导出失败现象反馈给主创。」

真实历史对话中的原始提示词、模型选择与修改过程**待补充**，不得用以上示例冒充历史记录。示例 JSON 输入/输出见 `galaxy-mall/example.json` 与本机 `银河Mall_上架预览.json`、`银河Mall_第一轮上架验收.json`（A09）。
