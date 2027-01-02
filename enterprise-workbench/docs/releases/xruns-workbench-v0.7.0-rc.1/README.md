# xRunS 企业 Agent 工作台 V0.7.0-rc.1｜发布归档

- **状态**：MVP 已验收。WorkBuddy 完成独立实机验收，DQ 完成真人体验并确认通过（2027-01-02）。
- **版本**：工作台插件 `@local/xruns-workbench-panel` `0.7.0-rc.1`；配套伙伴星图 `0.4.4-rc.1`（本版未修改）。宿主 `xRuns Harness 0.4.0-alpha.1.20261228.1` 未修改。
- **版本标签**：`xruns-workbench-v0.7.0-rc.1`（指向包含本目录的最终验收提交）。
- **研发分支**：`experiment/workbench-v07-session-insights`；现有 [Draft PR #78](https://github.com/xrundaLab/dq-toolkit/pull/78) 保持 Draft，未合并 main、未部署。
- **可安装体验包**：[xruns-workbench-v0.7.0-rc.1-panel.zip](https://github.com/xrundaLab/dq-toolkit/releases/download/xruns-workbench-v0.7.0-rc.1/xruns-workbench-v0.7.0-rc.1-panel.zip)（36,901 字节）
- **体验包 SHA-256**：`975b783ac2d86d1a2ad9f926e91c5a26bd115d29c86984fd0170f106c5283b62`

## 提交与验证脉络

| 阶段 | 提交 | 说明 |
|---|---|---|
| 第一阶段取样 | `b0a98c4` | 被动历史读取实验，不作为安装对象 |
| V0.7.0-rc.1 初版 | `4af8f22` | 智能建议 MVP，WorkBuddy 独立验收对象 |
| 最终最小整改 | `451e435` | 错误分类与安全诊断字段；分析输出预算 3,500 → 32,000 |
| 真实验证记录 | `4de5b5e` | 脱敏后的定向真实验证记录（公开版） |
| 发布归档 | 标签 `xruns-workbench-v0.7.0-rc.1` 指向的提交 | 本目录与文档索引；不改功能与运行版本 |

## 文档

| 文档 | 内容 |
|---|---|
| [INSTALL.md](INSTALL.md) | 体验包内容、校验值、安装/重建/验证、回滚与数据保护 |
| [ACCEPTANCE.md](ACCEPTANCE.md) | WorkBuddy 独立实机验收摘要、最终模型调用整改、真实验证与 DQ 真人验收结论（公开脱敏版） |
| [HANDOFF.md](HANDOFF.md) | 技术交接：调用路径、错误分类与安全字段、测试、源码/产物一致性核对 |
| [LIMITATIONS.md](LIMITATIONS.md) | 已知限制、未验证场景与后续迭代事项（不属本期已完成能力） |
| [v07.md](../../v07.md) | V0.7 研发记录与范围说明 |

## 一致性结论

从最终验收源码标签的干净导出重新构建 `client.js`、`shared/date.mjs`、`shared/sample.mjs`，SHA-256 与打包进体验包的文件、以及本机已验收安装路径的文件完全一致；体验包内 13 个文件逐字节相同。详见 [HANDOFF.md](HANDOFF.md) 与 [INSTALL.md](INSTALL.md)。

## 数据与证据边界

本目录只包含脱敏后的结论、命令、提交和校验值。原始 WorkBuddy 报告、真实建议标题与业务对象、反馈内容、积分读数、会话标识、账号信息和含真实业务内容的截图均留在 DQ 本机，未提交到 GitHub。归档与验证没有修改本机已验收插件或其用户数据，也未重新安装插件、重启宿主。
