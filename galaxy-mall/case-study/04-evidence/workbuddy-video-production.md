# WorkBuddy 视频制作历史核验｜60 秒产品宣传片

本文件记录 WorkBuddy 对**自身历史视频制作会话与输出目录**的盘点结果（交接单 H01，证据 E21–E25）。此片为 2026-12-22 至 12-23 制作的 **60 秒产品宣传片**，与 Issue #19 规划的 **V0.2 内部分享视频（8–12 分钟）** 是两部不同作品，不可混称。

## 一、来源与版本对应（已核实）

| 项 | 核验结果 |
| --- | --- |
| 会话 ID | `300d6461-c915-4904-9011-dd7ab0edecc2`（标题：「使用HeyGen HyperFrames制作银河 Mall 宣传片」） |
| 会话时间 | 2026-12-22 17:21 ～ 2026-12-23 09:32（北京时间） |
| 会话工作目录 | `/Users/dq/WorkBuddy/2026-12-22-17-21-34` |
| 会话记录 | `/Users/dq/.workbuddy/projects/Users-dq-WorkBuddy-2026-12-22-17-21-34/300d6461-c915-4904-9011-dd7ab0edecc2.jsonl`（5.5 MB） |
| 采集源码版本 | `/Users/dq/WorkBuddy/2026-12-22-17-21-34/galaxy-mall-src`，`codex/add-galaxy-mall` @ **`6f09184`**（V0.4.0 源码归档 + 线上恢复包差异；**早于 V0.4.1 部署提交 `1d93d4b`**） |
| 演示数据 | 独立临时数据目录 `galaxy-mall-tmp-data/`，经真实 HTTP API 建立 9 位居民 / 8 家店 / 10 件作品；**未使用或修改真实业务数据** |
| 工程目录 | `/Users/dq/WorkBuddy/2026-12-22-17-21-34/galaxy-mall-promo/`（约 200 MB，含 `assets` 105 MB、`captures` 32 MB、`out` 41 MB、`node_modules` 19 MB） |

## 二、成片规格与交付物（已核实，E22 / A13）

- 成片：`galaxy-mall-promo/out/galaxy-mall-promo.mp4`
- `ffprobe` 实测：**60.000 s、1920×1080、30 fps、H.264 + AAC 48 kHz 立体声、42,707,369 B（40.7 MB）**
- 片名：《银河 Mall｜让每一个好工具，都有自己的商业街》
- 结构：五幕 18 镜头（银河启程 0–8 s / 开店经营 8–20 s / 作品流通 20–35 s / 商业生态 35–48 s / 品牌收束 48–60 s）
- 旁白：12 句共 44.975 s，微软 Edge `zh-CN-XiaoxiaoNeural`（晓晓）合成语音；字幕 12 组同步
- 工程文档：`README.md`、`SPEC.md`、`STORYBOARD.md`、`ASSETS.md`、`REVIEW.md`、`index.html`、`compositions/`、`tools/`、`audio_request.json`、`meta.json`、`hyperframes.json`、`.hf-check.log`、`.hf-render.log`

## 三、真实原始任务提示词（脱敏摘录，E21 / P-C05）

2026-12-22 17:21 用户原始提示词要点（原文存于会话日志，未改写）：

> 「# 任务：使用 HeyGen HyperFrames 为银河 Mall 制作产品宣传片……当前版本：V0.4 内测版……先检查 WorkBuddy 是否支持 Agent Skills、Node.js 是否 ≥22.19、FFmpeg 是否已安装……不要假设安装成功，不要安装来源不明的第三方视频插件……完整阅读项目 README、页面代码、游戏逻辑、规则和资源文件……启动项目时使用独立的临时数据目录，不要使用或修改我的真实业务数据……片名：《银河 Mall｜让每一个好工具，都有自己的商业街》……不要把游戏币等同于真实货币或真实收益……优先通过真实项目页面录制操作过程，再叠加 HyperFrames 动画……中文旁白自然、有产品发布片质感，不要使用夸张营销腔……配乐选择有授权的电子氛围音乐……不要虚构产品已经具备的功能……建立独立视频工程目录 `galaxy-mall-promo/`，不要混入原始产品源码……遇到无法安装、无法启动或无法渲染的问题，先报告具体原因，不要用伪造的完成状态代替交付。」

后续真实交互提示词：「如果生成音乐有困难 再尝试一次失败就放弃配乐先」（18:26，预算与容错约束）、「这个音色普通话很有问题 怎么办」（12-23 09:28，触发旁白音色替换）。

## 四、工具、素材与许可（已核实，E23 / A14–A19）

| 类别 | 实际使用 | 许可 / 边界 |
| --- | --- | --- |
| 视频框架 | HyperFrames `0.10.60`，Node.js `24.24.0`；`npx hyperframes@0.10.60 check / snapshot / render` | 本机渲染需 `HYPERFRAMES_CHROME_SANDBOX=0`（Chrome 沙箱初始化失败，属本机环境问题） |
| 录屏 | Playwright `1.66.1`（`channel: 'chrome'`），1920×1080/30fps，`recordVideo` + ffmpeg 转 H.264；光标覆盖层注入不改动产品代码 | 20 段 `assets/footage/*.mp4`；`s06b-demo-tab.mp4` 录到占位 Demo 页，**未剪入成片** |
| 旁白 | 第一版 Kokoro-82M `zf_xiaobei`（普通话发音有问题，已弃用）；第二版 `edge-tts` 7.4.2 `zh-CN-XiaoxiaoNeural` | 合成语音，非真人录音；合成需联网，成片播放不依赖网络 |
| 配乐 | `tools/make_bgm.py` 本地 MusicGen `facebook/musicgen-small`，100 BPM 氛围电子，30 s 种子交叉淡化至 60 s | **CC-BY-NC 4.0，仅限非商业用途**；对外商用需替换授权曲库 |
| 音效 | WorkBuddy `media-use` 内置 5 个 Pixabay 音效（whoosh×2、pop、riser、impact-bass-1） | Pixabay Content License，可商用/改编/随片再分发，无需署名；明细见 `assets/sfx/CREDITS.md` |
| 字体 | `NotoSansSC-VF.ttf`（17.7 MB，Noto Sans SC 可变字体）+ `OFL.txt` | SIL Open Font License 1.1 |
| 运行时库 | `assets/vendor/gsap.min.js`（GSAP 3.15.0，本地化） | 保证离线渲染可复现 |
| 图像 | `assets/map/street-map.webp` = 产品 `web/5.webp`（1672×941）副本 | 产品自身素材 |

## 五、真实失败、修正与验收（已核实，E24 / E25）

制作过程保留了大量可复用的「失败与修正」证据：

1. **HyperFrames Skill 安装**：`npx skills add heygen-com/hyperframes` 不支持 WorkBuddy 目标，改为装到 `~/.agents/skills/` 再镜像到 `~/.workbuddy/skills/`；WorkBuddy 启动时固定技能目录，新增技能需重启才能用 `/hyperframes`，本次直接读取技能文件调用 `scripts/plugin-cli.mjs`。
2. **`localize-fonts` 不是 CLI 命令**：改为手动下载 Noto Sans SC 可变字体并在场景内 `@font-face` 声明。
3. **配乐生成**：media-use 音频引擎 detached spawn 导致父命令返回后模型进程被杀，改为 `tools/make_bgm.py` 前台一次跑完；`torch 2.16` 在 `torch.no_grad()` 下 EnCodec LSTM 报 `could not create a primitive`，在脚本开头关闭 oneDNN 解决。
4. **字幕遮挡（error `text_occluded`，2 处）**：场景宿主缺层叠上下文，给 5 个场景宿主加 `z-index:1`、字幕宿主加 `z-index:2`，16 个 QA 帧目视确认修复。
5. **文字可读时长（craft `line_unread`，2 处）**：标注卡 1.90 s → 2.60 s；收尾声明精简为「银河币为游戏内积分，无现金价值」并提前出现、停留 3.2 s。
6. **旁白音色替换**：Kokoro `zf_xiaobei` 普通话发音问题 → 整体换微软晓晓，并自动同步 `index.html` 音频时长与 `captions.html` 字幕时间窗（总长 43.456 s → 44.975 s）。
7. **诚实性处理**：占位 Demo 页录屏未剪入成片；「本地演示街区数据」声明条常驻 3.7–53.8 s，作为对「不要装饰性角标」的有意例外——诚实性披露优先。
8. **验收结果**：`hyperframes lint` 0 error / 2 warning；成片积分响度 **-15.7 LUFS**、真峰值 **-1.0 dBFS**（达标）；16 个 QA 帧全部目视通过，中文字体与 12 组字幕无乱码、无遮挡；修复后的完整 `hyperframes check` 因本机沙箱 broker 间歇性故障**未能复跑**（REVIEW.md 待改进项 4）。

## 六、对 V0.2 内部分享视频的价值与边界

- **可直接复用**：20 段真实操作录屏（开店、上架、反馈、支持、推广采纳、银行、榜单、合伙、广告、助手、装修、任务）、23 张审阅截图与 16 张 QA 帧、分镜与内容自检方法、诚实性边界规范、失败与修正记录。
- **需按 V0.4.1 复核**：本片采集自 `6f09184`（V0.4.1 部署前）。若 V0.2 要展示「当前线上已上线能力」，须由 Codex 确认 `6f09184` → `1d93d4b` 之间 UI 与规则差异，或按 V0.4.1 重新录制关键镜头。
- **不可直接沿用**：配乐为 CC-BY-NC 4.0，仅限非商业；片尾「团队内测中 · V0.4」与 60 秒宣传片定位需为 8–12 分钟教学型内部分享视频重写旁白与结构。
