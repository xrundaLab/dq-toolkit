# xRunS 企业工作台业务插件接入规范 V0.1

适用：工作台 V0.5 / Harness 0.4.0-alpha.1。只有入口是通用要求，待办贡献可选。已与伙伴星图 0.3.2 的个人待办 RPC 对接。

## 1. 可打开入口

- 原生：同一稳定 ID 注册 `main.key` 与 `sidebar.panellist.id`，提供可本地化的 label 和图标组件。工作台订阅两侧有效注册和语言变化，按交集发现，点击前复核后调用 `layout.selectPanel`。不从市场、工具名称或包清单推断安装状态。业务分类不影响可选性。
- Web：配置公开 HTTPS 地址，不带认证信息、查询串或片段。银河Mall 示例为 https://kikisunny-galaxy.labs.xrunda.com/ 。新窗口打开，不继承 opener，不传凭证。
- Agent：定义场景提示和必要上下文，用 `uiWorkspace.startSession` 追加草稿，用户确认发送。禁止在提示中携带授权秘密。
- 快捷偏好只写分组名称和有序 `app:`、`web:`、`task:` 引用。宿主 storageDomain 以登录租户和用户隔离，停用不删除引用。初始分组来自原型，管理中可调整；初始匹配只影响摆放，不决定权限。

## 2. 可选的个人待办贡献

以下是可选注册方式示意，不是星图本轮实测的注册方式。业务插件 Client 在 `ctx.inject(['xrunsWorkbenchTodos'], ...)` 的可选生命周期中接入；不要在插件顶层强依赖工作台。将 `ctx.xrunsWorkbenchTodos.register(provider)` 返回的释放函数交给该生命周期的 `ctx.effect`。同一面板仅一个来源。贡献不创建入口。

```js
const provider = {
  panelId: PANEL,
  async read(signal) {
    // 由业务插件自己的 Host 核验身份与授权，服务端过滤后仅返回展示字段。
    const items = await readMyTasks(signal)
    return {state: 'ready', items} // [{id, text, area:'work'|'learning', due, done}]
  },
  subscribe(invalidate) { return onGrantOrAccountChanged(invalidate) } // 可选，返回退订函数
}
```

`ready` 空数组才表示无数据。其他状态返回空 items：`connect` 未连接或过期，`identity` 需核对账号，`denied` 缺权限，`error` 服务异常，`upgrade` 旧版缺接口。工作台只在登录有效且来源面板存在时读取；面板消失、连接代次变化、登录 scope 改变、页面隐藏或卸载时清理，丢弃旧请求。无推送时按 15 秒间隔复查，单次超时 12 秒，不保证外部撤权瞬时同步；支持手工刷新。任务不持久化、不提供写接口。

## 3. 首个真实业务插件案例：伙伴星图 0.3.2

**应用发现。** 星图将 `xruns-partner-atlas-main` 同时注册为侧栏 ID 和主面板键。工作台从两侧交集发现入口，复用 `sidebar.panel.icon` 与原生导航。工作台内置的过渡 Provider 只关联这个面板，不重复登记名称、地址或图标。能打开应用不代表已授权读取待办。

**待办与权限。** 在 `/partner-atlas` 上按 `status → my-tasks → status` 读取。`my-tasks` 参数严格 `{}`，成功返回 `{ok:true,value:{user_id,items:[{id,title,status,due_at}]}}`；`user_id` 必须与查询前后的 `status.user.id` 一致。星图 Host 核验 owner、租户、网页身份和授权，服务端限定本人范围。工作台不持有凭证，只将标题、截止日、`open | done` 映射到「应用」来源；校验失败不保留旧结果。

**原生会话交接。** 「会话拟跟进」通过 `uiWorkspace.startSession` 追加场景和用户输入，不自动发送。用户核对发送后，Agent 核验连接、匹配伙伴，用 `atlas_create_followup_draft` 生成待确认草稿。真人在星图确认后，正式任务才进入个人待办。草稿和任务独立编号，按标题、截止日及受派人交叉核对，不按标题合并记录。

**状态回流。** 「去应用处理」打开星图主页 →「我的待办 → 查看全部」→ 按标题找到任务 →「提交处理结果」。返回工作台后重新读取来源状态，可手动刷新，切到「已完成」核对。工作台不代为提交。DQ 已验证从工作台发起到正式任务回流，并单独验证完成状态同步；使用虚构测试业务数据。详见[验收记录](v05.md)。

[星图研发交接 #65](https://github.com/xrundaLab/dq-toolkit/pull/65#issuecomment-8272098045)

## 4. 外部 Web 入口案例：银河Mall

「团队协作」中的[银河Mall](https://kikisunny-galaxy.labs.xrunda.com/)使用第 1 节的 HTTPS 外链方式，网站自行处理登录和业务操作。已核对链接目标和匿名请求 HTTP 200；未验证 Desktop 实际唤起外部浏览器。此例不涉及原生插件、待办贡献或跨站授权。
