# DSH 原生会话尾卡接入要点

适用范围：DSH `0.4.0-alpha.1` 已完成轮次的业务结果展示。参考[润思课件客户端](https://github.com/xrundaLab/xruns-harness-plugins/tree/HEAD/packages/creator/src/client)和[星图已验收实现](https://github.com/xrundaLab/dq-toolkit/blob/74c7dbc8bde640204e71fbcc9b3a666f5be5c196/partner-atlas/harness-plugin/client.js)。升级 SDK 时重新核对在运行宿主中的槽位、事件与工具参数定义。

## 最小接入路径

1. 保留应用原有 `main`、`sidebar.panellist` 注册。通过 `ctx.inject(['uiConversation'], scope => …)` 单独接入会话能力，在同一生命周期内注册事件和尾卡。用宿主 React，不替换会话视图，不操作宿主 DOM。
2. 用 `scope.uiConversation.events.register` 注册业务专属 `kind`。以 `turn/start` 建立轮次状态，在本轮内按 `tool/call` 的工具名白名单和 `callId` 配对 `tool/result` 的 `message.source.callId`。只处理 `surfaceOp === 'append'` 的成功结果。忽略无关、失败、缺字段和无法解析的回执；不从模型文字推断业务操作。
3. `buildLocationData` 只在 `turn` 范围发布非空引用，稳定引用复用 `previous`。用同一个常量作为定义 `kind`、数据 `key`、`turn.data.get` 读取键。注意返回对象的 `kind` 是位置类型 `'turn'`，不是业务名。
4. 用 `scope.slots.inject` 和 `scope.slots.register` 向 `conversation.chat.turnTail` 添加独立 `id`，不占用其他组件的键。没有内容返回 `null`。尾卡在轮次完成后出现，不应把工具成功或槽位已注册当作实机渲染通过。
5. 投影只保留类型及必要 ID，重复引用去重。通过 Host RPC 按当前 owner、租户、授权及网页身份读取最小业务摘要。身份变化时隐藏旧数据，忽略迟到响应，卸载时取消请求与订阅。跳转只用受信应用路由及已验证 ID；确认只在业务页面由本人完成。

## 两种故障要分开诊断

| 现象 | 已定位原因与处理 |
|---|---|
| 普通会话消息和回复一起消失 | 实验版定义 `partner-atlas-business-card` 却发布 `partner-atlas-cards`，且空轮也发布。宿主组装器在渲染前检查 `data.key !== context.kind` 并抛错，已用安装版原始校验方法复现。统一键，空轮不发布；仅在 React 层捕获错误无法修复。 |
| 消息正常，重启用后卡片读取 409 | 持久授权仍在，Host 内存中的网页身份尚未重建。先核对 `connected` 和 `identity_state`。若为 `web_identity_unavailable`，打开来源面板，校验消息来源窗口及 origin，完成网页身份同步再返回。未登录和账号不一致须分别处理；不能从旧回执恢复身份或放宽权限。 |

接入验证顺序：先检查普通会话与空轮，再看真实工具回执、卡片和来源跳转，最后检查历史回放、停用/重启用及其他插件联动。使用实际 SDK 的 `defineTool` 检查参数兼容性；本版 DSL 不接受 `minimum`，正整数仍需执行时校验。详见[验收记录](./v0.3-harness-acceptance.md#原生动态-ui-专项验收)。
