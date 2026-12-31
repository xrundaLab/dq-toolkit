# xRunS 企业 Agent 工作台 · 独立 Web Demo V0.1

V0.5.1 交互基线，Node.js 24+、内置 SQLite，无运行时 npm 依赖。仅限本地测试，不用于生产。请勿输入真实个人或业务信息。

```sh
cd enterprise-workbench
npm test
npm start
```

浏览器打开 http://127.0.0.1:3040 ，任选登录页的虚构身份，使用页面提示的本机演示口令。默认仅绑定回环地址。端口可用 PORT 调整；可设 WB_DB 指定新的独立测试数据库。默认数据保存在本地 data/，不提交。示例口令及测试夹具不可用于外部服务。

数据库首次初始化时绑定模拟/星图模式、文字模型启用状态、星图规范化 origin 和各测试身份的稳定源用户 ID，不绑定令牌。仅续期令牌可沿用原库，外部模式重启后需重新登录。绑定不符或旧库已有记录但缺少绑定时拒绝启动，不清空原库；可指定未使用过的路径，例如 `WB_DB=./data/review-v2.sqlite npm start`。同一 origin 下更换后端实例或组织无法自动识别，也必须手动更换库。

- 本地可用：会话、收藏、个人待办、来源与状态筛选、工作和学习分类。
- 模拟：星图示例、日报、排行、资源；普通对话未配置模型时只显示系统提示。
- 可选外部接入：仅限获批测试环境。启用任一外部服务需通过服务端环境提供不同的 WB_PASSWORD_DQ 与 WB_PASSWORD_COLLEAGUE（各至少 12 位、非默认）；切换组织、来源或绑定必须换新 WB_DB。禁止将真实配置写入 Git 或浏览器。
- 星图：ATLAS_URL 为 HTTPS 或本机 HTTP origin，ATLAS_TOKEN_DQ / ATLAS_USER_DQ 和 ATLAS_TOKEN_COLLEAGUE / ATLAS_USER_COLLEAGUE 分别对应本人授权的凭证和稳定源 ID。未授权不回退模拟；正式确认只在源应用进行。
- 文字模型：MODEL_URL 为完整 chat completions 地址，另需 MODEL_KEY、MODEL_NAME。仅发送当前文字问题及近期模型问答；业务工具仍走规则，不是模型调度。

[首轮交付报告、完整复测步骤与截图](docs/工程验收.md) · 真实实例授权、模型调度和独立体验验收未完成。
