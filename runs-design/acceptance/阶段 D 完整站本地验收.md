# 润思 / xRunS Design 阶段 D 本地验收

2026-12-11 · 本地候选

[统一门户](http://127.0.0.1:18743/) · [完整目录](http://127.0.0.1:18743/catalog/) · [润思规范](http://127.0.0.1:18743/design/) · [Markdown 转换页](http://127.0.0.1:18743/markdown.html)

## 检查结果

| 验收项 | 证据与结论 |
|---|---|
| 品牌 Logo | 门户、目录、润思自有规范与 Markdown 输出使用用户提供的 SVG。门户 HTTP 读回与原件逐字节一致，自有规范使用原图的内嵌版本，保留比例。镜像内原站名称和来源信息继续保留。 |
| 完整目录和 Demo | Ant、X、ProComponents、Mobile、Pro v6 共 3,799 个镜像 HTML 文件保持原官方构建路径。加润思自有规范后的目录有 7,290 条记录。对全部记录去重，3,800 个本地 HTTP 地址及 2,334 个锚点全部通过。页面内 Demo 和独立 Demo 可能指向同一演示，统计为索引记录。 |
| 默认润思主题 | Chromium 复验 11 个页面，包括 Layout、Grid、Space、独立布局、X Sender、Mobile Button、ProComponents QueryFilter 与 ProTable、Pro v6 查询表格及基础表单。实际样式均读到 #7040d8。固定配色、局部主题教学和上游截图保留其原语义。 |
| 搜索和品牌 | Chromium 验证 390px/1440px、Logo 图像可见、中文「布局」、栅格跳转、无结果反馈和 X 独立 Demo 搜索。 |
| 官方链接 | 188 个 Ant/X 组件级地址和 5 个官方参考入口均获得 HTTP 200。浏览器核对栅格页面实际链接与官方中文文档一致。HTTP 可达范围独立于官方页面未来改版。 |
| Markdown | build_site.py 保留在隔离源码，重新执行并读回带 Logo 的 docs/markdown.html。互动站入口未改变。 |

覆盖检查对账所有页面和锚点；浏览器交互以代表 Demo 和特殊条件用例为范围。

## 已知限制和运行条件

| 项目 | 观察与限制 |
|---|---|
| [Ant Table Ajax](http://127.0.0.1:18743/antd/~demos/table-demo-ajax/) 与 [List 无限加载](http://127.0.0.1:18743/antd/~demos/list-demo-infinite-load/) | 两个独立示例均正常打开；阻断外网的浏览器实测 MockAPI 数据请求被拦截，远程数据功能无法完整运行。 |
| Ant Mentions、Select、Upload 的远端用例 | 源码定位到 GitHub API 或第三方样例服务。查看界面可离线进行，远端搜索、图片处理或上传成功依赖对应服务。验收未向第三方发送文件。 |
| X SDK 历史消息 | `x-chat/async-defaultMessages`、`x-conversations/async-defaultMessages`、`x-conversations/session-key` 三个示例页面均返回 200，官方远程历史消息在本次构建阶段超时。 |
| X Folder 与部分 SDK 样例 | 有外部服务、示例域名或凭据前提。源码索引区分真实和候选运行条件，未模拟成功调用。 |
| X 通知、语音、剪贴板、媒体 | 依赖实际浏览器权限或资源；离线覆盖不等于用户授权和设备行为均通过。Mobile ImageViewer 的外部媒体也受此限制。 |
| [Pro v6 监控页](http://127.0.0.1:18743/pro-patterns/dashboard/monitor/) | 页面返回 200。禁外网复验中，地图数据请求被拦截并出现运行异常，记录为未通过的交互用例。主流程查询表格、基础表单通过。 |
| [X HTML 高亮](http://127.0.0.1:18743/x/~demos/code-highlighter-demo-basic/) | 在隔离 X 源码中将 HTML 解析到 Prism 的 markup 语法。构建不再报告缺失 html 模块。修订前后 449 个 HTML 路径和 438 个页面内 Demo ID 完全一致，Chromium 复验确认 HTML 渲染为 62 个高亮片段。 |

[特殊 Demo 源码筛查清单](特殊%20Demo%20源码筛查.csv)覆盖 2,127 个唯一文件引用 Demo 的条件扫描，共识别 37 个需要网络、媒体、文件或权限判断的候选源码。候选有可能只含静态说明或本地模拟，未将候选直接计为失败。浏览器日志记录明确复现的条件。

[Pro 本地聊天](http://127.0.0.1:18743/pro-patterns/chatbot/)已实测输入发送，经本机 Mock 流展示固定回答。

## 文件与范围

- 全量本地路由.csv 保存所有 HTTP 和锚点结果。
- 官方文档链接检查.csv 保存所有官方入口的 HTTP 与最终地址。
- logs 保存浏览器主题检查、特殊 Demo 复现、X 构建与全量对账。
- X HTML 高亮修复.patch 保存隔离补丁。原上游版本、目录和其他示例保持不变。
- 本轮使用独立本地副本，main 与 PR #2 未写入，未合并、未部署。
