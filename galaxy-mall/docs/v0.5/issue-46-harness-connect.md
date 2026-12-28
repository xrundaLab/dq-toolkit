# Issue #46 · Harness 连接与授权复用 MVP

基线：#45 本地提交 e5eb7c23aa96deb3e721c47b58b4de30a7a2574f（源于 V0.5.2 正式发布）；本阶段独立提交，尚未合并或部署。

## 最小实现

- 助手页新增推荐内容创作预设：项目和影院 read/create/edit、素材 read/upload，点击应用后可自由修改；不自动勾选 publish、资金或删除权限，不自动签发，不改变范围/金额/期限。选择宿主（DSH/Codex/WorkBuddy/Other）作为可选固定枚举标签；旧凭证无标签仍兼容，标签不构成身份绑定。
- CLI connection-check 复用既有 GET /api/state 验证服务器接受凭证，返回根地址、到期时间、宿主标签和 scope/range，缺项以非零退出；不输出原始 state、对象 ID、token；selected 不冒认为 own，创建需 own。未改变授权判定、资源归属、额度、有效期、撤销、幂等或存储结构。纯写旧凭证的原命令行为不变。
- 已签发的有效凭证在所属宿主安全配置中复用；服务端仍逐次验证，业务授权不能绕过宿主本身的工具审批。旧版 Skill 仍可使用旧 API，新的候选 Skill 版本 0.5.2-connect.1 包含 #45 全部内容。
- 使用现有 grantData JSON 与审计 detail 增加可选宿主标签，不做数据库迁移；不在平台/客户端增加秘密存储或明文文件。

## 实际能力核实与待确认

| 宿主 | 已查到事实 | 本轮策略 |
| --- | --- | --- |
| Codex | [官方环境变量](https://learn.chatgpt.com/docs/config-file/environment-variables)、[shell environment policy](https://learn.chatgpt.com/docs/config-file/config-advanced) 明确适用于本地启动环境与派生命令过滤 | 可信本机秘密存储/启动环境注入，执行 connection-check 核对；GUI 与云端执行继承能力待实机验证，不写明文 config |
| WorkBuddy | [官方助理指南](https://www.workbuddy.cn/docs/workbuddy/Feishu-Guide) 说明桌面可使用本地 Shell/凭证权限；[连接器](https://wb.tencentbuddy.com/docs/workbuddy/From-Beginner-to-Expert-Guide/Function-Description/Connector) 支持自定义；[ADP 专项](https://cloud.tencent.com.cn/document/product/1759/142310) 的本机网页及系统安全存储针对 ADP，不能推断为任意应用共享配置。当前机器存在 WorkBuddy 应用目录 | 优先实际受保护配置/执行环境，不声称 Mall 原生连接已实现；跨会话复用由 WorkBuddy 独立验证 |
| DSH | 当前机器有 DSH 本地运行目录；未核实通用秘密配置的官方接口或实际持久传递能力。未读取秘密配置 | 仅提供标准环境变量注入与只读验证，宿主安全储存能力由实机确认 |

如果无通用秘密存储，可在用户受保护进程环境重新注入原有效凭证；若不能安全注入，则暂时离线分析。无需开发 OAuth。若产品要求真正的一键连接，建议另开 Issue 评估短时单次配对：用户在已登录网页确认最小权限、宿主受保护通道领取、挑战绑定/短期过期/单次消费/撤销审计和失败处理，不进入 URL/chat/log。粗估平台配对及安全测试 2–4 人天，每个宿主适配 1–3 人天（须先确认实际 API，可能更高），尚未批准和实现。

## 检查与交接

- ZIP：galaxy-mall/web/galaxy-mall.zip；SHA-256 76630e424a57668c88d4b41b2d48f11568792c92ff80b5b051103a05b8c85b3f（33,597 字节）。10 个文件须与源码逐字节一致，静态 pin 30 项。
- Node 22.22.0 权限单元 4/4、Python connection-status 单元 2/2；检查普通预设、跨 owner、非法标签、撤销、无发布/资金/删除权限、selected 范围和输出脱敏。必要 JS 语法/CLI 编译及 ZIP 干净解包、差异检查。
- HTTP 权限定向回归已尝试（多人 HTTP、公开分享），当前沙箱禁止本地端口监听，均在服务启动时 EPERM，业务断言没运行。不能算 HTTP 安全通过；请在非生产允许监听环境执行：在 galaxy-mall 目录运行 `node --test --test-name-pattern='多人 HTTP|Issue #33 public share' test/mall.js test/public-share.js`。新增 HTTP 断言覆盖同一凭证复用、宿主分别撤销及不输出 token；既有断言覆盖权限、资金、幂等、游客等。真实浏览器/Agent 冒烟未运行。
- WorkBuddy/产品负责人：在隔离环境使用最新 ZIP 验证首次签发后连续上传两张素材、创建与修改项目和影院草稿；开启后续会话验证复用（是否持久取决于宿主），分别签发/撤销两张宿主凭证；确认发布仅在明确意图和 scope 时执行，过期和撤销拒绝、对象/资金权限不扩大、游客无法签发，检查过程不共享真实 token。重复核对 #45 内容质量场景。
