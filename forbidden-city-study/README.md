# 故宫数字研学游前课 · Demo V0.1

**故宫小小探索家 —— 出发前，先走进紫禁城。** 面向小学生的故宫研学前课 H5 Demo：看研学地图、走进太和殿数字空间、探索建筑知识、完成研学挑战、生成现场探索任务卡。本目录是 dq-toolkit 中的独立项目，与 `galaxy-mall/` 平级，不修改其他项目。

- 技术栈：Three.js（本地化，`vendor/three/`）+ 原生 HTML/CSS/JavaScript，零运行时依赖；数据为本地静态 JSON；学习进度只保存在浏览器 localStorage。
- 运行环境：Node.js 24 静态资源服务（`server.mjs`），Docker 容器端口 3000，健康检查 `GET /health`。
- 内容口径：全部取自项目资料包（站点 S01–S05、知识卡 K01–K11、题目 Q01–Q05、现场任务 T01–T05）。界面常驻“教学示意 · 非测绘复原”。
- 当前状态：**本地开发与预览验收完成，等待确认后部署线上**。详见文末“已完成 / 未完成”。

## 体验流程（6 个页面）

| 页面 | 路由 | 内容 |
|---|---|---|
| 1 研学首页 | `#/home` | 故宫主题视觉（太和殿照片）、课程简介、适龄（小学阶段）、15 分钟、开始探索 |
| 2 故宫研学地图 | `#/map` | 午门→太和门→太和殿→中和殿→保和殿，北向上教学示意图；点选站点看介绍；标记逐站北移；“先猜一猜”三张屋顶卡 |
| 3 太和殿数字空间 | `#/hall` | Three.js 几何建模：三台、檐柱、斗栱、上下两道檐、正脊、檐角走兽；拖动旋转 / 双指缩放；正面·斜上方·俯视预设；6 个热点；“看殿后”云龙阶石子视角；WebGL 不可用时自动降级为轮廓图 + 文字热点 |
| 4 建筑知识探索 | `#/explore` | 屋脊神兽 / 台基与丹陛石 / 屋顶与斗拱 / 开间与柱 / 三殿对照，11 张知识卡（原创插画、朗读、可见线索、不计分观察问题） |
| 5 研学挑战 | `#/quiz` | Q01–Q05：选择后立即反馈，首错提示、再错或答对给解析，可跳过；结果页回看知识点、选两项现场任务；可重新体验 |
| 6 现场探索任务卡 | `#/card` | 学习成果、5 项现场观察细节（标出所选 2 项，可勾“看到 / 未看到”）、开放式思考问题、研学完成印章；支持打印与保存图片 |

地图站点与挑战题相互打通：S02 可答 Q01，太和殿场景内可答 Q02–Q04，殿后可答 Q05，进度互通。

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
# 或
docker build -t forbidden-city-study . && docker run --rm -p 3000:3000 forbidden-city-study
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
8. 无需数据库、账号系统、持久化卷与环境变量；`/data` 不需要挂载。

> 本轮**未**执行线上部署，也未修改仓库 `.github/workflows/pages.yml`（现有 Pages 发布只包含 runs-design，不受本项目影响）。

## 目录结构

```
forbidden-city-study/
├── index.html              # 单页应用外壳（hash 路由）
├── css/app.css             # 设计系统与移动端优先布局、打印样式
├── js/app.js               # 路由、顶部栏、底部导航
├── js/pages/*.js           # home / map / hall / explore / quiz / card
├── js/components/          # 知识卡、计分题组件
├── js/three/scene.js       # 太和殿 Three.js 几何建模（进入页面时懒加载）
├── js/art.js               # 原创 SVG 插画（地图、屋顶三型、斗栱、走兽排图、台基、石雕、印章）
├── js/store.js             # localStorage 进度
├── data/*.json             # 课程、站点、知识卡、题目（quiz.json 为资料包原样拷贝）
├── assets/img/             # 两张 CC 授权照片（见 CONTENT-SOURCES.md）
├── vendor/three/           # Three.js 0.188（MIT），本地化，不依赖 CDN
├── server.mjs              # 零依赖静态服务 + /health + gzip
├── Dockerfile / .dockerignore / compose.yaml
├── tools/build_taihe.py    # Blender 参数化建模脚本 → taihe.glb（未在本机验证）
├── test/server.test.js     # Node 内置测试
└── docs/screenshots/       # 验收截图（手机端 / 桌面端 / 降级模式）
```

## 验证记录（2026-12-25）

- **自动化测试**：Node v22.22.0 执行 `node --test test/*.js`，6 项通过、0 失败。
- **浏览器端到端验证**：Headless Chromium（Playwright 驱动）在 390×844（移动端，DPR 2，触控）与 1280×800（桌面端）下走通完整闭环，无控制台错误、无横向溢出：
  - 首页渲染、地图 5 站 + 殿后标记、屋顶卡自动弹出并可记录选择；
  - 逐站点击 S01→S05，地图“已到达”标记持续上移；回看 S01/S02 不丢失进度与已答题目；
  - 太和殿 3D 场景加载成功（WebGL 渲染，截图像素分析含屋面金、宫墙红、汉白玉等预期色），6 个热点可见并可打开讲解卡；殿后视角 2 个热点；
  - 知识卡：走兽逐个点亮计数到“十个”，观察问答点错提示、点对反馈；
  - 挑战：首错提示→再答对给解析；5 题全部完成，得分 5/5；选择两项现场任务；任务卡生成并标出所选两项；“看到 / 未看到”标记保存；
  - 任务卡“保存图片”导出 PNG（约 710 KB）；打印样式下导航与按钮隐藏、任务卡可见；
  - 关闭 WebGL 时自动进入轮廓图模式，热点与文字按钮仍可点击。
- **未验证项（如实列出）**：Docker 镜像构建（本机无 Docker，Dockerfile 已做静态清单测试）；真机 iOS / Android 浏览器；“朗读”依赖系统中文语音（无语音环境时按钮自动隐藏）；Blender 脚本实际运行；页面视觉效果的人工复核（截图见 `docs/screenshots/`）。

## 已完成 / 未完成

**已完成**
- 六个页面与完整体验闭环（地图 → 3D → 知识 → 挑战 → 任务卡），所有按钮均有真实行为。
- Three.js 太和殿几何建模、相机预设、热点投影与殿后子视角；WebGL 降级方案。
- 零依赖 Node 静态服务（`0.0.0.0:3000`、`/health`、gzip、目录穿越防护、SPA 回退）。
- Dockerfile、.dockerignore、compose.yaml、Node 测试、Blender 建模脚本、资料来源与素材授权记录。
- 手机端与桌面端基本验证、截图归档。

**未完成 / 下一轮**
- 线上部署（Coolify）与域名 `gugong-study.labs.xrunda.com` 配置：等待确认后执行。
- GLB 模型加载路径：运行时当前使用 Three.js 几何建模；`tools/build_taihe.py` 生成的 `taihe.glb` 尚未接入加载器（下一轮接入 GLTFLoader 并做加载失败回退）。
- 走兽照片（P02）逐只标注覆盖层：因无法实测坐标，V0.1 以原创“数量示意”排图承担数数互动，照片整体展示。
- 真机测试与性能 profiling（低端机帧率、首屏时间）；Docker 镜像实际构建验证。

## 下一轮迭代建议

1. 接入 Blender 导出的 `taihe.glb`（GLTFLoader + 几何建模兜底），补走兽、斗栱细节与屋面曲线。
2. 资料包中的录音稿接入真实配音（或保留系统语音），增加字幕与暂停/重听控制。
3. 为 P02 照片实测坐标后加逐只标注覆盖层；补充“未看到”统计到任务卡。
4. 真机（iOS Safari / Android Chrome）与弱网测试，Three.js 按需裁剪（仅引入用到的模块）以减小体积。
5. 领队端：打印版任务卡批量生成、班级名单（仍可无账号，基于本地文件）。

## 版本

见 [CHANGELOG.md](CHANGELOG.md)。素材授权与资料来源见 [CONTENT-SOURCES.md](CONTENT-SOURCES.md)。
