# xRunS 企业工作台业务插件接入规范 V0.1

适用：工作台 V0.5 / Harness 0.4.0-alpha.1。只有入口是通用要求，待办贡献可选。已与伙伴星图 0.3.2 的个人待办 RPC 对接。

## 1. 可打开入口

- 原生：同一稳定 ID 注册 `main.key` 与 `sidebar.panellist.id`，提供可本地化的 label 和图标组件。工作台订阅两侧有效注册和语言变化，按交集发现，点击前复核后调用 `layout.selectPanel`。不从市场、工具名称或包清单推断安装状态。业务分类不影响可选性。
- Web：配置公开 HTTPS 地址，不带认证信息、查询串或片段。银河Mall 示例为 https://kikisunny-galaxy.labs.xrunda.com/ 。新窗口打开，不继承 opener，不传凭证。
- Agent：定义场景提示和必要上下文，用 `uiWorkspace.startSession` 追加草稿，用户确认发送。禁止在提示中携带授权秘密。
- 快捷偏好只写分组名称和有序 `app:`、`web:`、`task:` 引用。宿主 storageDomain 以登录租户和用户隔离，停用不删除引用。初始分组来自原型，管理中可调整；初始匹配只影响摆放，不决定权限。

## 2. 可选的个人待办贡献

业务插件 Client 在 `ctx.inject(['xrunsWorkbenchTodos'], ...)` 的可选生命周期中接入；不要在插件顶层强依赖工作台。将 `ctx.xrunsWorkbenchTodos.register(provider)` 返回的释放函数交给该生命周期的 `ctx.effect`。同一面板仅一个来源。贡献不创建入口。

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

## 3. 星图过渡适配

星图 0.3.2 使用 `/partner-atlas` 的 `status` 核验网页身份与授权，工作台内置一个过渡 Provider，只关联已发现的面板，不登记名称、地址或图标。待星图直接贡献时移除该适配，避免同键双注册。

同一 RPC 路径，`my-tasks` 参数严格 `{}`，成功 `{ok:true,value:{user_id,items:[{id,title,status,due_at}]}}`，状态 `open | done`；`user_id` 必须与查询前后 `status.user.id` 一致。星图 Host 自行核验 owner、租户、网页身份及授权；只能查询 personal，不接受用户 ID 或任意路径。未提供时显示缺接口，禁止借用 Agent 上下文、复制凭证或以样例补位。点击待办返回来源主面板，无详情深链假设。

「会话拟跟进」仅预填原生会话。用户发送后，Agent 通过星图工具创建待确认草稿，正式写入由真人在星图完成。草稿编号和任务编号不对应；用标题、日期和受派人交叉核对，不按标题合并记录。

[星图研发交接 #65](https://github.com/xrundaLab/dq-toolkit/pull/65#issuecomment-8272098045)
