# 润思 / xRunS Design · 完整站本地预览

门户统一展示润思自有规范及锁定的 Ant Design、Ant Design X、Ant Design Mobile、ProComponents、Ant Design Pro v6。组件默认采用适用的润思主题，原版查阅入口指向官方资料。状态为 DRAFT_FOR_VALIDATION。

## 1. 构建镜像

为镜像指定同一个新工作目录。脚本检出固定 commit，应用可审查的差量补丁，并执行官方构建。仓库保留门户、构建脚本、补丁与验收索引。五套静态镜像由各自工具链在本地生成。

| 镜像 | 工具链 |
|---|---|
| Ant、X、Pro v6 | Node 22.22.0 + Utoo 1.1.14，ut 需在 PATH |
| ProComponents | Node 22.22.0 + pnpm 12.10.1 |
| Mobile | Node 16.20.2 + pnpm 7.33.7 |

在 runs-design 目录执行以下命令。每行执行前使用上表对应的 Node/包管理器版本。

```sh
python3 upstream/build.py antd --workspace /tmp/xruns-mirrors
python3 upstream/build.py x --workspace /tmp/xruns-mirrors
python3 upstream/build.py pro-patterns --workspace /tmp/xruns-mirrors
python3 upstream/build.py pro-components --workspace /tmp/xruns-mirrors
python3 upstream/build.py mobile --workspace /tmp/xruns-mirrors
```

Ant、X 的源码提交和 Utoo 已固定。上游源码未提交安装锁，首次安装解析结果可能随公共包仓库变化。ProComponents 与 Mobile 使用冻结的上游锁文件。Ant 可匿名构建，贡献者增强数据不可用时界面不发送该请求。构建目录和本地资料未提交到 GitHub；预留磁盘空间供并行安装和编译。

## 2. 组装与运行

以下使用 Node 22.12+、Python 3.9+。首次运行可先在独立虚拟环境安装 mistune。

```sh
python3 -m pip install mistune==3.1.4
npm ci
npm run build
npm run check
python3 portal/prepare.py --mirrors /tmp/xruns-mirrors/mirrors
/tmp/xruns-mirrors/sources/ant-design-pro/node_modules/.bin/tsx \
  portal/serve-phase-c.mts preview /tmp/xruns-mirrors/sources/ant-design-pro 18743
```

Pro v6 的浏览器请求使用本机官方 Mock 和固定聊天示例。服务只监听 127.0.0.1。已验收的静态镜像也可以直接挂入 --mirrors 目录，要求五个子目录分别名为 antd、x、pro-components、mobile、pro-patterns。API Mock 仍需 Pro 源码及安装后的依赖。构建 Markdown 辅助页可单独使用 python3 build_site.py，生成 docs/markdown.html；互动版由 npm run build 产生。

同域预览服务为分区文档页加载润思 Logo 和导航样式。独立 Demo 继续使用各镜像的组件主题。上游博客从主导航和可见目录移除，已有文章地址保留，并标注官方出处。

| 本地入口 | 地址 |
|---|---|
| 门户 | [首页](http://127.0.0.1:18743/) |
| 全站索引 | [目录与 Demo](http://127.0.0.1:18743/catalog/) |
| 润思自有规范 | [润思规范](http://127.0.0.1:18743/design/) |
| Markdown 转换 | [静态页](http://127.0.0.1:18743/markdown.html) |

## 3. 复验

启动服务后，可运行 node portal/check-phase-d.mjs 和 node portal/check-highlight-chat.mjs。使用 npm run test:browser 可跑润思自身组件回归。请先准备 Playwright Chromium，或将 RUNS_DESIGN_CHROME 指向本机 Chrome。RUNS_PREVIEW_ORIGIN 可覆盖默认地址。全量 HTTP 与锚点审计使用 node acceptance/audit-routes.mjs preview/assets/catalog.json /tmp/xruns-routes.csv。

[完整站验收报告](acceptance/阶段%20D%20完整站本地验收.md) · [特殊 Demo 源码清单](acceptance/特殊%20Demo%20源码筛查.csv) · [全量本地路由](acceptance/全量本地路由.csv) · [官方链接检查](acceptance/官方文档链接检查.csv)

上游来源固定提交见 upstream/mirrors.json。已核验的上游 LICENSE 原文见 [upstream/licenses](upstream/licenses)，组装时复制到 preview/assets/upstream-licenses。外部字体、图像与商标的使用范围仍以各来源为准。

## GitHub Pages 项目站

PR 构建使用五个独立任务生成镜像，组装静态站并在 Chromium 中从 `/dq-toolkit/` 打开首页、搜索结果和组件深链。成功后可在 Actions 下载 `github-pages` 产物。手动运行只构建。改动进入 main 后，通过同一轮验收的产物才会发布。

本地可复用已组装的 preview。下列命令在 runs-design 目录执行，导出目录须为新目录。

```sh
python3 portal/export-pages.py preview /tmp/xruns-pages/dq-toolkit
# 使用已启动的本机 Pro Mock 生成静态数据，参数为该服务对应的 Pro 源码目录。
python3 portal/export-demo-data.py /tmp/xruns-mirrors/sources/ant-design-pro /tmp/xruns-pages/dq-toolkit/pro-patterns --port 18743
python3 -m http.server 18746 --bind 127.0.0.1 --directory /tmp/xruns-pages
```

打开 http://127.0.0.1:18746/dq-toolkit/ 。Pro 查询表格、工作台等使用固定示例响应。分页和筛选依赖服务端时只显示初始样例。登录、写入、验证码、按省份查询城市和流式聊天需要本地 Mock 或业务服务。外部地图和媒体仍依赖其原始站点。
