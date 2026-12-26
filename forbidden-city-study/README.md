# 故宫数字研学游前课 · Demo V0.2（沉浸式线性研学）

**故宫小小探索家 —— 出发前，先走进紫禁城。** 面向小学生在家独立完成的游前预习：一个由系统带领孩子逐步完成的数字研学旅程。场景是主角，UI 是辅助；一次只展示当前步骤需要的信息，完成一个动作才开放下一步。

- 技术栈：Three.js（本地化 `vendor/three/`）+ 原生 HTML/CSS/JavaScript，零运行时依赖；数据为本地静态 JSON；学习进度只保存在浏览器 localStorage。
- 运行环境：Node.js 24 静态资源服务（`server.mjs`），Docker 容器端口 3000，健康检查 `GET /health`。
- 内容口径：全部取自项目资料包（站点 S01–S05、知识卡 K01–K11、题目 Q01–Q05、现场任务 T01–T05）。界面常驻“教学示意 · 非测绘复原”。
- 渐进增强：地图幕使用 SVG；3D 进入相关步骤时才加载 Three.js；WebGL 不可用时自动降级为轮廓图 + 可点热点，观察任务文案随之替换，整条路线仍可完成。
- 当前状态：**本地开发与预览验收完成，等待确认后部署线上**。

## 五幕式体验

| 幕 | 内容 | 孩子做什么 |
|---|---|---|
| 第一幕 · 进入故宫 | 全屏太和殿照片、一句故事导入、一个按钮 | 点“走进紫禁城” |
| 第二幕 · 沿中轴线行走 | 研学地图逐站揭示（午门→太和门→太和殿→中和殿→保和殿），当前站高亮，镜头跟随 | 先用三张屋顶卡猜一猜（不计分），再一站一站向北走 |
| 第三幕 · 走进太和殿 | 3D 太和殿成为主视觉，讲解按需展开 | 拖动旋转绕到殿侧；双指 / 滚轮放大看正脊——动作被识别后才开放下一步 |
| 第四幕 · 建筑细节探索 | 屋顶、屋脊神兽、斗栱、三层台基、丹陛石、殿后云龙阶石，每次只亮一个热点 | 点闪烁的热点 → 讲解卡 → 答对观察问题 → “观察完成” |
| 第五幕 · 研学挑战与出发 | 题目逐题出现；成果页揭晓屋顶卡；选两项现场任务；生成任务卡；出发提示 | 答题 → 选任务 → 打印 / 保存任务卡 → 出发 |

常驻界面只有：顶部五幕进度（点开可看目录，仅能回到已走过的步骤）、中央舞台、底部引导卡（可收起，带朗读）。课程目录、全部知识卡、完整地图、操作说明默认收起。

## 本地启动

```bash
# Node.js ≥ 24（本机用 v22.22.0 验证通过，语法兼容）
cd forbidden-city-study
npm start            # 等价于 node server.mjs，默认 0.0.0.0:3000
# 打开 http://localhost:3000

PORT=3100 HOST=127.0.0.1 npm start   # 自定义端口 / 监听地址
npm test             # node --test test/*.js（健康检查、静态资源、gzip、目录穿越防护、Dockerfile 清单）
```

Docker（本地预览）：

```bash
docker compose up --build     # http://localhost:3000
curl http://localhost:3000/health   # {"ok":true,"ready":true}
```

## Coolify 部署说明

对齐 galaxy-mall 的发布方式：从 GitHub 构建、锁定已验收提交、关闭自动部署。

1. 在现有 Coolify 中**独立创建应用**，类型选择 Dockerfile。
2. 代码源：GitHub 仓库 `xrundaLab/dq-toolkit`，分支 `main`（PR 合并后）。
3. **构建上下文**：`forbidden-city-study/`；**Dockerfile 路径**：`forbidden-city-study/Dockerfile`。
4. 容器端口 `3000`，监听 `0.0.0.0`；HTTPS 由 Coolify 前置代理终止，**根路径部署**（页面内全部使用相对路径）。
5. 建议域名：`gugong-study.labs.xrunda.com`。
6. 健康检查：`GET /health` 正常返回 `{"ok":true,"ready":true}`（Dockerfile 内置 HEALTHCHECK，间隔 30s）。
7. **关闭自动部署**，在“验收通过的提交”上手动发布；回滚即切回上一提交的镜像。
8. 无需数据库、账号系统、持久化卷与环境变量。

> 本轮**未**执行线上部署，也未修改仓库 `.github/workflows/pages.yml`（现有 Pages 发布只包含 runs-design，不受本项目影响）。

## 目录结构

```
forbidden-city-study/
├── index.html              # 旅程外壳：顶部进度 + 舞台 + 引导卡
├── css/app.css             # 共享设计系统（卡片、抽屉、题目、任务卡、打印）
├── css/journey.css         # 沉浸式旅程布局（舞台层、引导卡、英雄页、降级样式）
├── js/journey/
│   ├── main.js             # 启动
│   ├── steps.js            # 五幕步骤定义（每步一件事）
│   ├── stage.js            # 舞台管理：英雄图 / 地图 / 3D（或轮廓图）/ 挑战背景，交叉淡入淡出
│   └── journey.js          # 导演：当前步骤、任务识别、完成反馈、下一步开放、目录
├── js/components/          # 知识卡、计分题、任务卡（业务逻辑，与编排层解耦）
├── js/three/scene.js       # 太和殿 Three.js 几何建模 + 用户交互计量（旋转角 / 缩放量）
├── js/art.js               # 原创 SVG 插画（地图、屋顶三型、斗栱、走兽排图、台基、石雕、印章）
├── js/store.js             # localStorage 进度（含旅程步骤）
├── data/*.json             # 课程、站点、知识卡、题目（quiz.json 为资料包原样拷贝）
├── assets/img/             # 两张 CC 授权照片（见 CONTENT-SOURCES.md）
├── vendor/three/           # Three.js 0.188（MIT），本地化，不依赖 CDN
├── server.mjs              # 零依赖静态服务 + /health + gzip
├── Dockerfile / .dockerignore / compose.yaml
├── tools/build_taihe.py    # Blender 参数化建模脚本 → taihe.glb（未在本机验证）
├── test/server.test.js     # Node 内置测试
└── docs/screenshots/       # V0.2 验收截图（手机端五幕、桌面端、无 WebGL 降级）
```

## 验证记录（2026-12-25，V0.2）

- **自动化测试**：`node --test test/*.js` 6 项通过。
- **旅程端到端**（Headless Chromium，390×844 移动端 DPR2 触控 / 1280×800 桌面端）：从进入故宫到出发提示完整走通 24 步，无控制台错误、无页面溢出：
  - 第一幕英雄页 → 第二幕屋顶卡（不可跳过，必须选择）→ 五站逐站揭示，“当前站”高亮并随步骤上移；
  - 第三幕：3D 懒加载成功；模拟拖动后旋转任务被识别为完成；模拟滚轮后缩放任务被识别为完成；完成前“继续”按钮为禁用；
  - 第四幕：六个热点逐个出现（含殿后视角切换），点击热点打开讲解卡，答对观察问题后出现“观察完成”并进入下一处；
  - 第五幕：5 题逐题作答（5/5）、成果页揭晓屋顶卡、选两项现场任务、生成任务卡、出发页带完成印章；
  - 刷新后恢复到当前步骤；已完成步骤可从目录直接回看。
- **无 WebGL 设备**：自动进入轮廓图模式，观察任务文案替换为可完成的替代动作，热点可点，整条路线可完成。
- **引导卡遮挡**：手机端占舞台 26–35%（收起后 13–19%），桌面端 21%。
- **未验证项（如实列出）**：Docker 镜像构建（本机无 Docker）；真机 iOS / Android；“朗读”依赖系统中文语音；Blender 脚本实际运行；页面视觉效果的人工复核（截图见 `docs/screenshots/`）。

## 已完成 / 未完成

**已完成（V0.2）**
- 五幕线性旅程编排：场景为主、逐步开放、动作识别（旋转 / 缩放 / 点热点 / 答对观察题）、完成反馈、可收起引导卡、目录仅回看。
- 保留并复用 V0.1 的知识卡、计分题、任务卡、数据、3D 建模、SVG 插画与素材授权记录。
- 零依赖 Node 服务、Dockerfile、compose、测试、Blender 脚本、文档与截图。

**未完成 / 下一轮**
- 线上部署（Coolify）与域名配置：等待确认后执行。
- GLB 模型加载路径（`tools/build_taihe.py` 产出尚未接入运行时）。
- 走兽照片逐只标注覆盖层（无法实测坐标，暂以“数量示意”排图承担数数互动）。
- 真机与弱网测试、低端机帧率与首屏时间 profiling。

## 下一轮迭代建议

1. 接入 Blender 导出的 `taihe.glb`（GLTFLoader + 几何建模兜底），补屋面曲线、斗栱层次与走兽细节。
2. 资料包录音稿接入真实配音，引导卡增加“重听 / 暂停”。
3. 为 P02 照片实测坐标后加逐只标注；“未看到”统计汇总到任务卡。
4. 真机（iOS Safari / Android Chrome）与弱网测试；Three.js 按需裁剪减小体积。
5. 领队端：批量打印任务卡（仍可无账号，基于本地文件）。

## 版本

见 [CHANGELOG.md](CHANGELOG.md)。素材授权与资料来源见 [CONTENT-SOURCES.md](CONTENT-SOURCES.md)。
