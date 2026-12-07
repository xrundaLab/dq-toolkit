# 接入与发布

## 权威源与展示
规范维护在 [dq-toolkit 的 runs-design 目录](https://github.com/xrundaLab/dq-toolkit/tree/main/runs-design)。Markdown 与 tokens.json 是规范源；`docs/index.html` 是派生的单文件站点快照，保留版本号。HTML 不依赖网络请求、CDN 或其他本地文件；可直接打开，也可复制完整源码至润思 HTML 页面。是否允许完整文档标签、内联 JS/CSS 与交互需在润思宿主实际验证；不要将私有信息发布到公开站点。

## Agent 接入
业务仓库的根 AGENTS.md 中写入：

```text
设计任务遵循 RunS Design，规范来源为https://github.com/xrundaLab/dq-toolkit/tree/main/runs-design；锁定已确认的 tag 或 commit，优先本地 checkout。
先读 README.md、DESIGN.md、tokens.json、interaction.md、AGENTS.md；涉及 AI 功能再读 ai-interaction.md，按产品形态读 patterns/web.md、patterns/plugin.md 或 patterns/mobile.md。
继承项目实际组件版本；不可擅自更换组件库、覆盖宿主或改动业务权限。交付注明规范版本、偏差和未验证项。
无法访问规范时先说明缺口，使用经授权的同版本本地副本。
```

初期可在本机相邻目录 clone 规范仓库；也可随项目保存一份固定版本的规范快照。云端 Agent 需要具备仓库读权限或上传快照。不要只提供可视化网站 URL 作为唯一 Agent 输入。Codex 自动读取的是工作目录路径中的 AGENTS.md，不会自动跨仓库读取；业务仓库需显式指向共享规范。

## 更新发布
1. 修改 Markdown / JSON，记录原因及验证状态，经团队评审。
2. 在规范目录执行 `python3 -m pip install mistune==3.1.4`（仅生成工具依赖），再执行 `python3 build_site.py` 重新生成 HTML。
3. 检查页面与源码一致，验证后提交 PR。团队确认版本后再创建 tag 或 release。
4. 获准发布后，将完整 HTML 源码复制到润思并验证宿主兼容性。当前线上规范站待发布。
5. 业务仓库按需升级固定版本。
