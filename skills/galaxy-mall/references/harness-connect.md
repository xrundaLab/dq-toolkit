# 首次连接与凭证复用（Issue #50）

## 任务开始

生产服务默认地址为 `https://kikisunny-galaxy.labs.xrunda.com`。普通用户无需配置 `GALAXY_URL` 或 `GALAXY_TOKEN`；Skill 自动检查并使用宿主安全存储，缺少授权时发起浏览器确认。`GALAXY_URL` 仅供经批准的测试环境覆盖。

1. 每次线上任务先运行 `python3 scripts/mall.py connection-check --harness WorkBuddy`，按实际宿主填写 `DSH`、`Codex` 或 `Other`，按需附加 `--need MODULE.ACTION`。也可设置非秘密标签 `GALAXY_HARNESS`。
2. 有效凭证会从当前服务地址对应的安全存储读取并检查；不要读取、打印或转发凭证。
3. 缺少连接、凭证失效或范围不足时，运行 `python3 scripts/mall.py connect --harness DSH|Codex|WorkBuddy|Other`。默认请求内容创作建稿预设，不含发布、资金、删除或管理员能力。可用重复的 `--scope MODULE.ACTION` 自定义权限，并以 `--expiry-hours` 和 `--max-coins` 设期限或额度。
4. CLI 创建五分钟 HTTPS 授权请求、生成独立客户端证明并打开浏览器。客户端证明只保存在 CLI 进程内，通过 TLS 请求体用于轮询；短时用户码只定位待确认请求，不是交换凭证。浏览器显示当前账号、目标服务环境、宿主、scope、额度与凭证有效期。用户确认后，客户端证明通过一次性交换取得服务端委托凭证。
5. Skill 将委托凭证写入系统安全存储、回读比对并执行连接检查。只有全部成功才报告完成；失败则取消或等待请求过期，并从安全存储中移除未验证的凭证。不会把长期凭证交给网页。

## 安全存储与宿主边界

- macOS：Security.framework Keychain，按银河Mall 服务地址和宿主分项保存。
- Windows：Credential Manager，按银河Mall 服务地址和宿主分项保存。
- Linux：检测到 `secret-tool` 时使用 Secret Service；否则拒绝持久化，不写普通配置文件。
- DSH、WorkBuddy、Codex 走同一 HTTPS 授权协议；宿主选择只标记请求来源，不扩大权限。它们能否启动本地 Skill、访问上述 OS 存储以及跨会话复用，必须按各自真实宿主和权限策略实测后单独标注。宿主原生安全凭据接口应通过适配器接入；私有 YAML 或进程环境继承不算安全持久化验收。
- 受管/云端宿主不可访问系统安全存储时，不降级为明文文件或共享环境变量；只可使用该宿主已验证的受保护存储，或明确提示当前无法完成持久连接。不得绕过网络、进程或浏览器审批。

## 管理和兼容

WorkBuddy 已通过 Issue #50 独立端到端验收。DSH 与 Codex 真实宿主尚未实测，产品已接受此非阻塞限制；请勿将共享 Skill 适配层检查表述为宿主实测通过。

- `python3 scripts/mall.py disconnect` 删除本机此服务的连接；服务端授权仍可在银河助手页按宿主、scope、有效期查看和撤销。撤销后现有会话及新会话均被服务端拒绝。
- 过期、撤销、换账号或换环境后重新连接。服务端凭证绑定授权账号，并按 scope、额度、期限、撤销和审计校验；本机安全条目按服务地址和宿主隔离。已有 scope 不足时先报告缺少的权限；新连接必须由用户重新确认完整所需范围与额度，不能静默扩权或只申请一张会替换旧授权的残缺凭证。
- `GALAXY_URL` 可用于经批准的非默认环境。`GALAXY_TOKEN` 只为旧版手工配置保留兼容，不得在新手流程索取或写入仓库、命令参数、URL、日志、页面或聊天。
- 浏览器授权页在未登录时提供正常账号登录，并在登录后回到同一短时授权请求。取消、错账号、超时、限流和重放不会授予可用连接。
