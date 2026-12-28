# Issue #50 连接授权验收记录

## 协议与本地验证

- [x] 正式基线 `7ffe12c73810f9cb0e6a21eb5e712debe78cfc1f` 已核实为 `origin/main` 当前提交；从该 SHA 建立独立分支 `codex/issue-50-universal-auth`，候选分支未改写。
- [x] HTTPS 短时设备请求、256 位客户端证明、独立 8 字符用户码、登录后用户确认、账号/宿主/服务端 scope 绑定、一次性交换、失败限流、过期、拒绝及取消状态已实现。
- [x] 服务端复用 `normalizeGrant`、token/owner/scope、额度、期限、撤销、审计机制；默认仅内容建稿权限。
- [x] macOS Keychain 合成凭证读写回读与删除清理通过；Windows Credential Manager 代码路径已实现但本机未实测；Linux 仅在 `secret-tool` 可用时使用 Secret Service。
- [x] `node --check`（server、UI 与定向 HTTP 回归用例）通过；授权页 inline JavaScript 单独语法检查通过；Python 3.12 compile、connection-check 单测 2/2 与 CLI help 通过；合成 Keychain 往返/清理通过；安装 ZIP 11/11 源文件一致（排除字节码缓存）；30 项静态资源 pin 无差异。
- [x] 安装包 SHA-256：`fd08176f3832ef9b87b92d04afc1bfc3f01448601a45fa33e09d8045c9ff999a`；`app.js` SHA-256：`d2f225f918d68deace0bc426007473bc288adb89268260f78c75c08107c80c47`。

## 宿主独立验收

| 宿主 | 当前证据 | 状态 |
| --- | --- | --- |
| WorkBuddy | 本机应用可读取，已在既有会话；尚未启动干净新会话、加载此 Skill、发起真实授权或验证跨会话 Keychain 复用 | 待产品负责人确认授权后实测 |
| DSH | 本机应用可读取，已在既有会话；原生私有 YAML 不当作系统安全存储，本轮未连接其凭据服务接口 | 待验证原生凭据适配与真实新会话 |
| Codex | 本轮执行环境可读写 macOS Keychain；尚未在 Codex Agent 新会话内发起连接及跨会话读取 | 待宿主侧实测 |

## 未完成的本机回归

当前机器 Node.js 为 20.11.1，而应用要求 Node.js 24；本机无 Docker/Podman、未发现 Node 24。已新增 `test/device-auth.js` 覆盖错误证明、等待、账号/服务/scope 绑定、拒绝、撤销、过期和重放；SQLite 服务端 HTTP 集成回归在本机未能运行，不能记为通过。Python 当前默认版本为 3.9.6，已改用已安装的 Python 3.12 做 Skill 检查。代码未部署生产。
