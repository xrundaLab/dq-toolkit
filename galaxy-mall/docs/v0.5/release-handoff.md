# 银河Mall 发布与 WorkBuddy 交接记录

## V0.6.1 · 正式发布与部署待办

### 验收与交付

- WorkBuddy 独立验收通过：影院图文/网页/视频可见范围、桌面与手机布局、团队链接登录回跳、媒体 HTTP 安全、真实 Agent 流程和 #50 一键授权定向复验均通过。真实 HTTP 权限回归 52/52；Codex Node 24 全量回归 42/42，静态资源 pin 31/31；无 P0/P1 或越权泄露。
- P2-01 为非阻断项：公开对象明确引用的素材可能对游客可读；本版不新增素材级权限或反向冲突拦截。不要在公开对象中使用客户敏感素材。后续素材级权限另行评估。
- PR #55 使用 merge commit 合并，合并提交 `77c78bf9972d6cd7813fb0c2ed969fb9f770d3a2`。正式 Tag / Release：`galaxy-mall-v0.6.1`， [GitHub Release](https://github.com/xrundaLab/dq-toolkit/releases/tag/galaxy-mall-v0.6.1)。Skill ZIP 40,173 字节，SHA-256 `bc0a6d869ea87a5346858e2dbc497a12c2db1e65a4cd25564e17ac265678153d`；WorkBuddy 核对 11/11 文件逐字节一致。

### 生产部署边界

- 历史无 `visibility` 的已发布影院内容仍按兼容规则公开；生产部署前需内容主人复核并手动将客户/内部内容改为团队共享。不要自动批量改写。
- 部署按 V0.6.0 同一 Coolify 资源和配对 SQLite/媒体备份流程执行，部署时继续挂载原 `/data`，不得导入开发库。当前运行环境没有 Coolify API/CLI、Docker 远端 context 或生产 SSH 入口；需在有授权的部署环境中完成生产备份、锁定 merge commit、部署和健康核验。
- 生产版本、备份校验、部署时间和 WorkBuddy 生产冒烟结果待执行后填写。发布不代表已部署。

---

## V0.6.0 · 正式发布与部署交接

### 发布边界

- Issue #50 验收结论已由产品负责人确认接受。WorkBuddy 独立端到端验收通过；HTTP 安全回归 35/35、Chrome 17/17、失败注入 2/2。
- DSH/Codex 真实宿主尚未实测。产品明确接受该限制且不阻塞本次发布；版本说明和 Skill 能力清单如实记录。
- 生产业务冒烟由 WorkBuddy 执行。Codex 负责合并、正式 Tag/Release、配对备份、迁移兼容核验、Coolify 部署及技术健康检查。
- 合并策略沿用 PR #44：merge commit，不 squash、不 rebase，不删除开发分支。

### 版本与交付件

- 应用与 Skill 版本：V0.6.0；生产 Skill 默认连接 `https://kikisunny-galaxy.labs.xrunda.com`。普通用户无需手工设置 `GALAXY_URL` 或 `GALAXY_TOKEN`；首次连接由 Skill 引导浏览器确认并存入宿主安全凭据存储。
- 正式 Tag：`galaxy-mall-v0.6.0`；PR #51：<https://github.com/xrundaLab/dq-toolkit/pull/51>。
- 生产 Skill 下载：<https://kikisunny-galaxy.labs.xrunda.com/galaxy-mall.zip>。
- Skill ZIP：38,741 字节；SHA-256 `56a6f1e2ade81886eeb5a8d77d1247676b2a031beeef89d87ea67da7e58f9aa6`（11 个 Skill 文件逐字节一致）。部署后必须下载线上包并与此值比对。

### SQLite 与授权兼容

- 服务启动通过 `CREATE TABLE IF NOT EXISTS` 增加 `device_auth` 与过期索引；对既有 `token` 表不执行重建或清空，已有有效授权保留在原 `/data` 持久卷。
- 部署前用生产 `backup.js` 对 SQLite 做一致性备份并复制全部媒体文件到 `/data` 以外的受控位置。既有备份工具会在备份副本中清除 bearer token；原生产数据库和线上有效授权不受影响。记录数据库完整性、账号/项目/影院/媒体/账本基线，以及媒体引用和文件长度。
- Node 24 旧库兼容回归通过：旧 `media`、`project_draft` schema 启动后创建 `device_auth`、索引和可幂等字段迁移；原账号、有效 token 行和项目数据不变。部署时继续挂载原 `/data`，不得导入开发数据。

### 部署与回滚

- Coolify 资源沿用 `dq-toolkit:codex/add-galaxy-mall`，应用目录 `/galaxy-mall`、Dockerfile、Node 24、`DATA_DIR=/data`。部署前核对并记录资源、当前镜像提交、环境配置版本、自动部署状态和持久卷；锁定 V0.6.0 合并提交部署。
- 保留当前运行镜像与原 `/data`。如新版本健康检查或迁移异常，回退到上一镜像并继续挂载原卷。仅在原数据卷不可用且备份已核验时，才将 SQLite 与对应 `media/` 成对恢复到新目录。

### 定向技术检查

- 发布前 Node 24 `npm test`：41/41 通过；Python 3.12 Skill 编译与连接检查 2/2 通过。
- 部署后核对容器健康、`/health` `ok/ready` 与 `X-Galaxy-Version`、SQLite `integrity_check`、既有记录数量、授权表/索引存在及线上 Skill ZIP SHA-256。
- 用 HEAD/GET 检查根路径与 `/favicon.ico`；再核实 `/api/public/market` 返回 200。
- WorkBuddy 负责真实生产业务冒烟；DSH/Codex 宿主未测限制已接受，不在部署后声明为通过。

### 发布状态（2026-12-29）

- PR #51 已正式合并，merge commit `809ede6f25bbe48d4b5e9ac283d6696757fff8aa`；Tag `galaxy-mall-v0.6.0` 与 Release 已创建。
- Release 附件 `galaxy-mall.zip` 下载核验通过：38,741 字节，SHA-256 `56a6f1e2ade81886eeb5a8d77d1247676b2a031beeef89d87ea67da7e58f9aa6`。
- 当前生产 `/health` 仍返回 HTTP 200、`ok=true, ready=true`；生产 Skill 包报告 `0.5.3-rc.1`，尚未更新到 V0.6.0。
- 当前执行环境无 Coolify 连接器/API、Coolify CLI、Docker 客户端/远端 context 或生产 SSH 目标。故尚未执行生产 SQLite/媒体配对备份，也未触发 Coolify 部署；不能将生产发布标记为完成。
- 部署待续：先提供当前 Codex 会话可用的受权 Coolify 控制入口（或既有部署主机的受权终端连接），再按本节备份与回滚流程执行，部署后做本节定向技术检查。
- WorkBuddy 负责部署后的生产业务冒烟；DSH/Codex 真实宿主尚未实测，此限制由产品接受且不阻塞 V0.6.0。

## V0.5.2 · 2026-12-26 · 发布候选（待合并、待部署）

### 发布边界

- 独立验收基准：`codex/add-galaxy-mall` @ `9aacd986142abae65a9f48b627da9ad51f04728e`（WorkBuddy《银河Mall V0.5.2 最终发布候选验收报告》，2026-12-25：可以发布，P0/P1/P2 = 0）。
- 本版在验收基准之上仅追加 V0.5.2 版本号、发布说明、Skill 包重建与静态资源 pin 同步；不修改业务功能、不改变数据库结构。新增提交需经 WorkBuddy 定向复验后方可请求合并批准。
- 合并目标：`main`（[PR #44](https://github.com/xrundaLab/dq-toolkit/pull/44)），merge commit，不 squash、不 rebase，保留原始提交历史；合并后不删除任何分支。
- 生产当前仍为 V0.5.1（`f85f040`），本记录不代表已部署。

### 版本与交付件

- 应用版本：V0.5.2（`galaxy-mall/package.json`；游客态 `web/app.js` 的 `version` 同步为 `0.5.2`）。
- 交付内容：游客模式与公开分享（PR #35，Issue #33）、居民身份证与创作者资料 UI（PR #36，Issue #30）、发布前阻断项修复（PR #38）、创作者资料持久化（PR #39，Issue #37）。详见 [版本记录](../../CHANGELOG.md)。
- Skill：`web/galaxy-mall.zip` 由 `python3 scripts/build-cinema-assets.py` 从 `skills/galaxy-mall/` 源码重建，9 个文件与源码逐字节一致，不含凭证。SHA-256 `05b7f4bb78e9fa465a7c1aafafea4684edbcf1d517c97541b6f4e7b64119054e`（25,885 字节）。生产下载包须在部署后比对该值。
- 升级方式：删除旧 `galaxy-mall` Skill 目录后重新解压安装；服务 URL 与凭证保存在本机安全配置，不写入 Skill 目录。

### 升版前核对与测试（2026-12-26）

- 静态资源 pin：`assets-loader.js` 30 项与 `web/` 实际文件 SHA-256/字节数全部一致；本次仅 `app.js`（`fd95191b84ed369ed1de23f1b923768497f0186de4495d0c55d70b95b32e6808`，142,657 字节）与 `galaxy-mall.zip` 两项更新，其余 28 项不变；`ui.css` 仍为 `1b809918a48db7fd5411438c68a54a9bab29246f7782475d96c4d3ac349fbaab`（74,964 字节）。
- 自动化测试：Node v22.22.0 执行 `node --test test/*.js`，33 项通过、0 失败（含 Dockerfile 本地模块依赖清单、pin 一致性、身份证编辑分支回归）。
- 验收基准 `9aacd98` 的独立验收结果继续有效：90 项冒烟 90/90、API 权限与安全 133/133、迁移与持久化 36/36；本次改动不触及业务代码路径。
- 合并预演：`main`（`f85f040`）← `codex/add-galaxy-mall` 无冲突；`main` 相对公共祖先无文件差异。

### 部署目标与配置变更

- **Coolify 当前部署源为分支 `codex/add-galaxy-mall`**（V0.5.1 镜像由 `f85f040` 构建）。V0.5.2 部署前须将部署目标改为 `main` 合并后的正式提交 SHA，并关闭自动部署；应用目录 `/galaxy-mall`，使用 `Dockerfile`（`node:24-bookworm-slim`，`DATA_DIR=/data`）。
- 环境变量与 V0.5.1 一致：`ADMIN_EMAIL`、`ADMIN_NAME`、`APP_ORIGIN`；`HOST`/`PORT`/`DATA_DIR` 由镜像预设。部署前核实，不在本次新增或修改。

### 备份与回滚

- 部署前：记录当前镜像与 `/data` 挂载；在容器内运行 `node backup.js` 生成 SQLite 一致性备份与配对 `media/`，复制到 `/data` 以外的受控位置，校验 `integrity_check`、媒体引用数与字节；记录账号、项目、媒体、账本条数作为部署后比对基线。
- 迁移：V0.5.2 首次启动仅对 `world` 内 `people[]` 惰性补齐 `bio / creatorPublic / links / creatorUpdatedAt` 四个字段（`rev +1`），无表结构变更；重启幂等。
- 回滚：出现 P0/P1 或迁移异常时，将 Coolify 部署提交恢复为 `f85f040`（V0.5.1）并继续挂载原 `/data`——V0.5.1 可直接读取迁移后的数据，**无需回滚数据库**。仅当新版本已产生必须撤销的业务写入时，才用部署前备份整体恢复 `mall.sqlite` + `media/`，并人工补录回退窗口内的数据。

### 部署后技术检查（Codex）

只检查容器运行状态、`/health` 的 `ok/ready`、SQLite `integrity_check`、线上 `galaxy-mall.zip` 状态码/长度/哈希与上述值一致，以及游客公开接口 `/api/public/market` 返回 200。不代替 WorkBuddy 执行业务页面与真实 Agent 场景。

### WorkBuddy 生产业务冒烟清单

1. 游客（未登录）：商业街地图、公开店铺、公开项目详情、影院文章详情、银河商报、广告价格、银河助手说明；分享链接直达公开对象；私密对象直达被拒。
2. 游客触发点赞/反馈/支持时出现登录提示，登录后回到原页面。
3. 登录 / 退出 / 修改密码；管理员与普通居民账号。
4. 居民身份证：本人编辑简介与主页链接，保存后刷新与重登仍在；游客预览与其他居民视角仅见公开内容；账户操作仅本人可见。
5. 项目详情 → 体验 → 反馈 → 支持项目：扣款与账本一致，重复提交幂等。
6. 钱包、支持记录、资金流水；既有项目、店铺、媒体可读。
7. 从助手页下载 Skill ZIP，核对 SHA-256 与上文一致。

### 发布状态（部署后填写）

- 生产版本 / 部署时间 / 线上地址：待部署。
- 镜像 / Git 提交 / Tag / GitHub Release：待合并后创建 Tag `galaxy-mall-v0.5.2`。
- 生产备份与恢复检查：待执行。
- 业务验收：待 WorkBuddy 独立验证。

---

## V0.5.1 · 2026-12-24 · 已部署（历史记录）

### 发布边界

- 产品负责人已确认 P0/P1 人工产品验收通过。当前发布冻结，不增加功能。
- P2 全站视觉巡检不阻塞本版；F10 店主名片 #30、F13/F14 全站巡检与 xRunS Design 融合 #31 转入下一阶段。
- Codex 负责自动化回归、数据兼容验证、生产配对备份及回滚准备、部署和技术健康检查。
- WorkBuddy 负责部署后生产业务页面、真实 Agent 场景和截图验收。Codex 不执行生产逐页操作或真实 Agent 业务测试。
- 最终状态必须写成“技术部署完成，生产业务冒烟待 WorkBuddy 验证”，直到 WorkBuddy 独立回报。

### 版本与交付件

- 应用版本：V0.5.1（`galaxy-mall/package.json`）。服务端 `/api/state` 返回相同包版本。
- Git 分支：`codex/add-galaxy-mall`。
- PR：[#5](https://github.com/xrundaLab/dq-toolkit/pull/5)（合并）；发布镜像修复 PR：[#32](https://github.com/xrundaLab/dq-toolkit/pull/32)（合并）。
- Release：[`galaxy-mall-v0.5.1`](https://github.com/xrundaLab/dq-toolkit/releases/tag/galaxy-mall-v0.5.1)。最终部署提交为 `f85f04013b638b45b4d3fb968ba7d1056431a2c1`。
- Skill 下载入口：线上助手页；文件为 `galaxy-mall.zip`。最终版本 SHA-256 与升级方式部署后补记。
- Skill 更新建议：停用旧版前先备份个人配置；删除旧 `galaxy-mall` Skill 目录，再从助手页下载并解压完整包，避免旧 CLI 与新文档混用。服务 URL 和凭证放在本机安全配置，不写入 Skill 目录或文档。

### 发布前技术检查

- 自动化测试：Node v22.22.0 + `--experimental-sqlite` 执行 `node --test test/*.js`，16 项通过、0 失败（2026-12-24；包含 Dockerfile 本地模块依赖清单回归测试）。
- 生产构建和容器启动检查：Docker 未安装在本地开发机；由 Coolify 从发布分支构建并检查容器启动。
- 旧 SQLite 迁移及历史数据完整性：以兼容测试和部署前后生产只读核对为依据；不将本地 `dev-data/` 带入生产。
- 生产备份必须来自生产 `/data`：SQLite 一致性快照与 `media/` 文件按 ID 配对，存放在 `/data` 之外的受控位置，记录时间、大小、校验和与恢复验证情况。不得把备份或配置秘密提交 Git。

### 部署后技术检查（Codex）

只检查容器运行状态、`/health` 的 `ok/ready`、迁移/SQLite `integrity_check` 结果、服务报告的版本号，以及线上 Skill ZIP 状态码/长度/哈希是否与发布包一致。不得在此阶段代替 WorkBuddy 执行业务页面、账号登录、草稿写入、反馈写入或真实 Agent 场景。

### WorkBuddy 生产业务冒烟清单

在专用测试账号下运行，不使用个人账号，不做银河币消费或其他真实经济交易。需要写入时使用带 `WB-V051-TEST` 标识的数据，并按应用支持的正常删除/归档机制清理。

1. 登录、商业街与个人导航。
2. 项目集市十项筛选、项目详情与筛选结果变化。
3. 银河影院视频、图文（多图切换）和网页详情；具名链接、来源说明及作者区。
4. 我的店铺和应用机会入口、无机会与有机会状态。
5. 银河助手授权树、凭证权限/撤销和最终 Skill ZIP 下载安装。
6. 创建项目/影院草稿、预览回跳、草稿编辑保存；按测试范围决定是否发布。
7. 用户反馈提交、本人状态查看；管理员可见处理说明与内部备注隔离。
8. 既有项目、店铺、账号、银河币账本及媒体可读可访问。

真实 Agent 项目上架、外部 GitHub 推荐、报告/网页分享、一次授权连续上传建稿编辑查询和反馈能力，由 WorkBuddy 使用隔离 Agent 配置实测并记录具体结果。勿复用本机开发凭证或本地测试账号。

### 测试账号获取

生产验收账号须由银河Mall管理员通过既有账号管理流程新建或提供临时专用账号，并通过团队现有安全渠道单独交付初始凭证；本文件、GitHub、Skill ZIP、截图和反馈中不写入密码或访问令牌。本地 `dev-data/` 里的测试账号只存在于隔离开发实例，不能登录生产，也不能随发布迁移。

### 备份和回滚

发布前保留当前运行镜像/提交与完整运行配置版本，记录 Coolify 资源和 `/data` 挂载。先用应用内 `backup.js` 对生产数据库做 SQLite 一致性备份并复制所有引用媒体文件；复制到持久卷以外的受控存储后校验 SQLite 完整性、数据库及媒体文件数量/字节。备份尚未执行隔离恢复演练，部署前后均保留原卷和配对备份，不用开发数据覆盖。备份实际主机路径不写入公开仓库。

回滚优先将 Coolify 镜像/部署提交恢复到上一已知版本并继续挂载原 `/data`，确保新旧代码兼容已执行迁移。只有原数据卷不可用且确认备份可恢复时，才在停服后将匹配时间点的数据库和 `media/` 成对恢复到新目录；先隔离保留故障现场，禁止只替换数据库或媒体一侧。实际备份位置与校验数据在部署后记录，不把路径或凭据写进公开仓库。

### 发布状态（部署后填写）

- 生产版本 / 部署时间 / 线上地址：V0.5.1，2026-12-24 12:26 UTC 完成第二次部署；https://kikisunny-galaxy.labs.xrunda.com。
- 镜像 / Git 提交 / Tag / GitHub Release：镜像 `1yiz2afxrycx5d6gyrkynqa2:f85f04013b638b45b4d3fb968ba7d1056431a2c1`；Tag `galaxy-mall-v0.5.1`；[GitHub Release](https://github.com/xrundaLab/dq-toolkit/releases/tag/galaxy-mall-v0.5.1)。
- 生产备份与恢复检查：部署前生产 SQLite/媒体配对备份完成，SQLite 完整性与媒体引用配对核对通过；未做隔离恢复演练。
- 容器 / 健康 / 迁移 / 版本 / Skill 包技术检查：容器 `Running (healthy)`；`/health` 返回 HTTP 200、`ok=true, ready=true`；只读 `PRAGMA integrity_check` 为 `ok`；应用版本 `0.5.1`；关键表（账号、影院、审计、反馈、素材、项目草稿、项目草稿历史等）存在。线上包下载 HTTP 200，24,549 字节，SHA-256 与发布 ZIP 一致。
- Skill 下载地址 / SHA-256：<https://kikisunny-galaxy.labs.xrunda.com/galaxy-mall.zip>；`3efb2ce77922413736cc4731da973cec40ab35659b62783f43583151690b3270`。
- 业务验收：待 WorkBuddy 独立验证，当前不得表述为通过。
- 遗留：P2 全站视觉巡检、F10 #30、F13/F14 #31。

### 执行记录

- 生产目标核对：当前线上由 Coolify `dq-toolkit:codex/add-galaxy-mall` 资源提供（不是已停止的旧 `galaxy-mall` 资源）；代码源为 `xrundaLab/dq-toolkit`、分支 `codex/add-galaxy-mall`、应用目录 `/galaxy-mall`，持久化 `/data`。线上域名为 `https://kikisunny-galaxy.labs.xrunda.com`。
- 部署前生产只读快照（2026-12-24 UTC）：`/health` 返回 HTTP 200 且 `ok=true, ready=true`；当前容器健康，生产 SQLite `integrity_check=ok`。当时核对到 10 个账号、17 个项目、29 条媒体记录及对应 29 个媒体文件，文件字节匹配。该计数用于部署后比对，不包含凭证或内容明文。
- 生产配对备份（2026-12-24 12:08:26 UTC）：通过应用 `backup.js` 生成 SQLite 一致性备份及媒体文件，另复制到 `/data` 持久卷以外的受控主机存储；大小约 99 MB。已核对 SQLite `integrity_check=ok`、29 条媒体引用/29 个文件且字节匹配。未执行隔离恢复演练；不可表述为恢复演练通过。
- 生产业务冒烟明确由 WorkBuddy 负责；Codex 部署后只做容器运行状态、服务健康、迁移/SQLite 完整性、版本号及 Skill 包可用性检查。
- Skill CLI：`python3 skills/galaxy-mall/scripts/mall.py --help` 可运行；发布包中的 `mall.py` 顶部包含 `import uuid`，同时包含 `draft-delete` 和 `feedback-submit` 命令。
- 当前 Skill ZIP：9 个文件，SHA-256 `3efb2ce77922413736cc4731da973cec40ab35659b62783f43583151690b3270`。生产下载包须在部署后比对该值。
- 首次 Coolify 部署镜像漏拷贝 `permissions.js`，容器未通过健康检查并自动回滚，旧版本仍在线且生产数据未被该失败容器迁移。修复已通过 PR #32 合并并重新构建，最终容器健康检查通过。修复后完整自动化回归 16/16 通过。
- 发布后技术核对：当前服务报告 0.5.1；SQLite `integrity_check=ok`；反馈表、影院相关表、项目草稿/历史表均可见；影院记录 4、反馈记录 0、项目草稿 0、媒体记录 29。账户表为 10；该容器 schema 使用 `world` 表承载项目数据，因此以部署前核对的 17 个项目作为历史基线，未对业务页面做读写验证。生产健康端点 HTTP 200；线上 ZIP 哈希与发布包完全一致。
- 最终状态：**技术部署完成，生产业务冒烟待 WorkBuddy 验证**。WorkBuddy 应按本文件“生产业务冒烟清单”执行，并回报实际结果；不得把技术健康检查当作业务验收通过。
