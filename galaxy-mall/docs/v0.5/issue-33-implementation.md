# Issue #33 · 分享链接与游客只读实现记录

## 核对基线

- 本地开发分支 `codex/add-galaxy-mall` 已包含影院图文字段修复 `7202bd3` 和详情排版 `37d671a`；本任务在独立 `codex/issue-33-share` 工作树实现，未改动原工作树的未提交文件。
- 根目录无 `AGENTS.md`；已读取 `runs-design/AGENTS.md`、银河Mall README、V0.5 发布交接和本地验收记录。发布交接确认 V0.5.1 于 2026-12-24 部署，当前任务不得部署。
- 页面稳定路由已经是 `#live/cinema/UUID`、`#live/project/ID`、`#live/shop/OWNER_ID`。
- 登录前端会先请求 `/api/state`；原服务端在会话校验后才提供对象 API 和 `/media/`，所以未登录者无法靠现有前端路由读取任何对象。只放开前端路由会造成误判，服务端必须独立筛选公开对象和素材。
- 影院公开状态严格为 `status === 'published'`；草稿、`withdrawn`、`blocked` 不公开。影院播放/打开详情通过 `cinemaView` 按登录 UID 去重计数；游客没有 UID，因此游客分享浏览不计入现有浏览数，也不增加匿名追踪。
- 项目发布后存入 `world.projects`，草稿单独存入 `project_draft`，后者按 owner 读取。现有已存项目对登录成员公开，没有单独的私有项目字段；未发布草稿不在公开项目表中。项目没有独立下架状态字段。
- 店铺以 `people[].shop` 是否存在表示开店和公开经营页。公开分享只返回店铺名、招牌语、铺位/标识和该店主或已确认合伙人参与的公开项目；不返回邮箱、个人昵称、头像、装修、余额、账本、团队关系或 #30 尚未配置的名片资料。
- 原 `/api/state` 含账号、经营和用户相关数据，不作为游客接口复用。所有现有写接口仍要求会话或合法 Agent 凭证；Agent 的草稿查询和写入继续走现有 scope/owner 检查。

## 最小实现

- 新增匿名只读 `GET /api/public/{cinema|project|shop}/{id}`，只序列化对象展示必需字段；任何非公开对象返回 404。带 Agent Bearer 的该路由仍需匹配对应 `read` scope 和对象范围，店铺不扩张 Agent scope。
- 增加匿名只读 `GET /api/public/market`，仅返回已开店铺定位字段、已发布项目展示字段和已发布影院索引；未登录根入口及 `#live/home/...` 展示地图和公开内容，受限动作仍引导登录。Skill CLI 对应 `public-market`。
- 游客只能读取被已发布影院或公开项目引用的媒体；未引用素材、反馈附件和私有草稿素材均拒绝。分享 URL 沿用稳定 hash 路由，不生成 token 或敏感 query。
- 游客沿用影院、项目、店铺、集市和地图的现有页面布局，不在只读页面加登录横幅，也不把影院点赞按钮改成“登录后点赞”。点赞、反馈、支持等控件按原样显示，用户触发操作时再弹出登录提示；表单提交同样在前端拦截。
- 银河商报、银河广告公司版位与标价、地图和公开店铺均可匿名浏览；广告公司只显示公开版位信息，不返回个人余额或订单。进入广告页本身不提示登录，选择广告版位并发起投放才提示登录。
- 公开市场接口不返回支持金额、反馈和推广语明细等非必要字段。游客浏览使用相同的对象详情结构，但隐藏登录态经营统计；有效对象链接仍沿用标准 hash 路由。
- 游客不写 `cinema_view`，保持原有登录 UID 统计口径；已登录访问和播放的统计实现不变。

## 验收状态

由 `test/public-share.js` 覆盖匿名公开读、草稿/下架拒绝、非所有者公开只读、私有草稿归属拒绝、媒体引用边界、写入需登录、Agent selected scope、游客不计浏览、公开字段边界、影院点赞按钮保持原样及广告价格公开。最终执行 `/opt/homebrew/opt/node@22/bin/node --test test/*.js`：17 项通过、0 项失败；Node 语法检查、Skill Python 源码编译检查及 `git diff --check` 通过。`scripts/build-cinema-assets.py` 已刷新静态资源校验和。

桌面与窄屏浏览器截图未完成：当前 CUA 浏览器连接连续返回 `Transport closed`，本地仓库环境也没有 Playwright/Chromium 可执行文件。不得将响应式 CSS 检视当作浏览器验收；合并或部署前仍需在可用浏览器对公开地图、影院、项目和店铺链接做桌面/窄屏视觉确认，包括复制反馈、刷新、失效链接与媒体显示。

## 本地预览数据

已将 WorkBuddy 本地隔离验收库做 SQLite 一致性备份并复制媒体到 `/private/tmp/galaxy-mall-real-local-preview/data`，原库未写入。预览副本清除了复制来的会话、额外账号和认证审计，登录凭证替换为副本专用账号。入口为 `http://127.0.0.1:45734/#live/home/0/0`，副本账号 `share-preview-local@example.test`，密码 `preview-real-local-45734`。已确认公开市场 API 返回店铺「大淇的奇物铺」、三个 RunS Design/银河Mall 项目及 6 条已发布影院内容。
