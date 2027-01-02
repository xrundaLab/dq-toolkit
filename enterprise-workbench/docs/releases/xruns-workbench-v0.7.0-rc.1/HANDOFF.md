# 技术交接｜V0.7.0-rc.1 智能建议与分析错误处理

## 1. 交付边界

- 交付对象：Harness 插件 `@local/xruns-workbench-panel` `0.7.0-rc.1`（`panel` 目录）。`insight-probe` 是研发早期临时只读实验，已移除且不随包分发，其本机绑定文件被忽略且不入库。
- 宿主：xRuns Harness Desktop `0.4.0-alpha.1.20261228.1`（内部运行时包 `0.4.0-alpha.1`）。未修改宿主或润思认证/适配器包。
- 本期未改模型适配器、锚点机制、独立 API Key、网关或代理、业务插件（星图 `0.4.4-rc.1`）、数据库结构、UI/视觉、V0.8 或 V0.7.1 内容。
- 本机已验收插件状态与用户持久化数据在归档轮次保持原样；归档未安装、未重载、未重启。

## 2. 调用路径（只读核查结论）

- 入口：`panel/suggestions.mjs → Suggestions.perform('run')` 先 `collect()` 被动取样，再调用宿主 RPC `/xwb-insights`。
- Host：`panel/insight-host.mjs → mountInsights` 校验 owner/会话/工作区/模型变化，读取 `ctx.agents.get(anchor.id).model.current()`，转交 `panel/insight-model.mjs → analyze()`。
- 模型调用：`ctx.llm.stream(opts)`，参数 `{sessionId, provider, model, signal, tools: [], system: 只读工作分析指令, messages: 单条 user JSON 摘录, maxTokens: ANALYSIS_MAX_TOKENS}`；一次 one-shot。provider/model 沿用当前锚点会话选择（实机为 `runsi-dev/deepseek/deepseek-flash` 或 `runsi-dev/zhipu/glm-5.4`）。会话锚点用于身份与模型归属绑定，是工作台设计选择，不是宿主对 UI 的硬性前置要求；本期未调整。
- 适配器：宿主 `dsh-llm` 的 `LlmRuntime.stream` 经 `llm/stream` waterfall 调润思 `RunsiAdapter.stream`。适配器把 HTTP 非 2xx、流内 `event:error`、流不完整等转为 `LlmError`；`adapterStream` 规范化为终结 `finish` chunk（`reason.kind: 'error' | 'aborted'`，带 `failure`）。正常结束为 `stop`，达到输出上限为 `max-tokens`，工具调用为 `tool-calls`。
- 普通原生会话走 `agent-loop`，有系统/工具循环并将 `request/header`、`assistant/attempt`、`assistant/message`、`usage` 等写入会话日志；工作台 RPC 的直连模型调用不经过该循环，因此不写入这些会话日志，只把最终结果写入建议存储。这是既有架构，本期未改。

## 3. 本次最小整改（`451e435`）

仅改 `panel/insight-model.mjs`、`panel/insight-host.mjs`、`panel/suggestions.mjs` 及 `panel/insights.test.mjs`，未改存储 schema 或其它模块。

### 3.1 错误分类与安全诊断

| 情形 | RPC `error.code` | UI 提示要点 |
|---|---|---|
| 无锚点路由/模型未配置 | `model` | 模型未配置：先打开一个有可用模型的普通会话再返回工作台（措辞已与真实故障区分） |
| 模型服务/宿主适配器返回错误 | `model_error` | 模型服务异常，原建议已保留；可附错误码/服务错误码/HTTP 状态/请求 ID |
| 达到输出上限 `max-tokens` | `model_truncated` | 响应达到输出上限被截断，原建议已保留；终结原因 `max-tokens` |
| `aborted` 或 `failure.code === 'ABORTED'` | `cancelled` | 请求已取消或权限已变化，原建议已保留 |
| `EMPTY_RESPONSE` 或 `stop` 但无文本 | `model_empty` | 返回了空响应，原建议已保留 |
| 宿主 abort 原因为 `TimeoutError` | `timeout` | 请求超时，原建议已保留 |
| 非 JSON、工具调用、超出文本上限或结果格式不符 | `format` | 返回结果格式不符，原建议已保留 |
| 依据无法核实 | `evidence` | 保持原有提示，不覆盖旧建议 |

`analyze` 的模型失败组装为 `Error(code)` 并附 `details`；`insight-host` 将安全 `details` 透传到 RPC 响应并在 `ctx.logger.warn` 输出单行脱敏 JSON（`[xruns-workbench] insight model call failed {...}`），不写业务存储。`failureText` 为各错误码提供中英提示，并按白名单附加诊断字段。

### 3.2 `safeFailure(failure, reason, message)` 白名单

- `code`：仅大写字母开头、`[A-Z0-9_]{1,48}`（上限约 48 字符）的宿主错误分类。
- `providerCode`：仅从润思适配器固定格式 `润思推理失败（<code>，HTTP <n>）` 中提取的小写业务错误码，长度受控。
- `reason`：仅 `[a-z][a-z-]{0,31}` 的终结原因（如 `error`、`max-tokens`、`aborted`、`stop`）。
- `status`：100–599 的整数 HTTP 状态。
- `requestId` / `traceId`：仅匹配 `[\w.:-]{1,128}`；`requestId` 还允许从润思适配器固定的 `请求 ID：<id>` 附注中提取。不复制原始错误正文。
- 不记录凭证、令牌、完整历史会话、会话正文、用户输入或供应商原始错误消息；日志只含 `kind`、`stage`、`provider`、`model` 与上述白名单字段，无会话 ID、无建议/反馈正文。

### 3.3 输出预算

- `ANALYSIS_MAX_TOKENS = 32000`（导出常量，原为字面量 3,500）。它是工作台单次分析请求的 `maxTokens` 上限；宿主 `dsh-llm` 仍会依模型上下文窗口夹取（`fitOutputCap`），润思适配器也会按窗口剩余量夹取；模型目录/适配器可使用更低值。只提高工作台分析的输出预算，未改模型、锚点或任何其它请求参数。

### 3.4 失败时数据保留

- `analyze` 抛出模型错误后 `insight-host` 直接返回失败响应，不执行 `table.put`；原有 `record`（最新一批建议、反馈、版本、`checked` 计数、时间）保持不变。仅内存提示错误。已成功的「已完成/忽略」抑制仍只在成功分析后生效；在旧记录上再次成功分析时按现有规则过滤已完成/忽略项。

## 4. 测试与真实验证

- 定向自动化（Node v24.22.3）：`node --test panel/insights.test.mjs panel/check.mjs panel/contributions.test.mjs panel/native-tasks.test.mjs insight-probe/sample.test.mjs` → **31 项通过、0 失败**。其中新增 5 项：分类与标识白名单、`safeFailure` 丢弃非法标识/忽略伪造供应商原文、失败保留旧建议与反馈且成功后抑制已完成项、各错误码提示唯一性与安全诊断拼接、分析输出预算常量。
- 既有 26 项（含原 6 项 insights）保持通过；测试不调用真实模型、不写真实业务数据，全部为合成替身。
- 官方无重启重载：`plugin_manager` `set_plugin(include:xruns-workbench-panel, enabled:true)` 返回 `application: applied`、`changed:false`、无警告、无 `restartReason`；宿主操作日志 `~/Library/Application Support/xRuns Harness/plugin-operations/operations.jsonl` 于 04:07:54Z / 04:11:28Z / 04:22:27Z 记录了 3 次生效。
- 真实调用（人工在桌面点击，共 2 次）：一次带准确类型 `max-tokens` 的失败且数据未变；放宽预算后一次成功，界面 `12:25:07 · 分析 10 个会话` 与本地存储记录一致，4 条待核实建议，已完成事项未重现，`progress` 反馈仍在。详见 [ACCEPTANCE.md](ACCEPTANCE.md)。

## 5. 源码—产物—体验包一致性核对（归档时执行）

1. `git archive <最终验收源码提交> enterprise-workbench/panel enterprise-workbench/insight-probe/sample.mjs enterprise-workbench/date.mjs | tar -x -C "$TMP"`，只在临时目录操作，不使用本机已构建文件作为输入。
2. 用宿主随带 Node v24.22.3 执行 `"$TMP/enterprise-workbench/panel/build.mjs"`，生成 `client.js`、`shared/date.mjs`、`shared/sample.mjs`。
3. 逐文件 `diff`：干净导出重建后的 `panel` 与工作树 `panel` 源文件无差异；三个生成物与本机已验收安装路径（profile 的 `link:` 符号链接目标）的 SHA-256 一致：`client.js e11fa8ed…`、`shared/date.mjs ff5f56b7…`、`shared/sample.mjs d3fa706b…`。
4. 按 `package.json` 的 `files` 将干净重建后的 `panel/` 组装 ZIP；解包后 13 个文件逐个与本机已验收路径 SHA-256 比对全部 `OK`。ZIP 36,901 字节，SHA-256 `975b783ac2d86d1a2ad9f926e91c5a26bd115d29c86984fd0170f106c5283b62`。
5. 归档与 Release 只上传该 ZIP 和公开脱敏文档；未上传本机工作树中被忽略的研发临时物、用户数据或截图。

## 6. 版本与回滚索引

- 源码标签：`xruns-workbench-v0.7.0-rc.1`（最终验收提交，含归档目录）。工作台包版本仍为 `0.7.0-rc.1`，未因归档升级包版本或运行时插件。
- 提交：`b0a98c4` 实验取样 → `4af8f22` V0.7 RC1 MVP → `451e435` 最终修复 → `4de5b5e` 脱敏真实验证记录 → 标签提交（归档文档）。
- 远端研发分支：`experiment/workbench-v07-session-insights`；Draft PR #78 保持 Draft、Open、未合并；无生产部署。
- 回退/重建命令与数据保护见 [INSTALL.md](INSTALL.md)，限制与后续见 [LIMITATIONS.md](LIMITATIONS.md)。
