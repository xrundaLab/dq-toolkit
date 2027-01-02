# Partner Atlas Skill · V0.1.0

面向 WorkBuddy 的最小 Skill 源码。包含 `SKILL.md`、标准库 Python API 客户端和 macOS Keychain adapter；没有第三方运行依赖。授权需用户在伙伴星图网页明确批准。Skill 查询与建草稿时不显示、记录或写文件保存 access token。

## 安装到 WorkBuddy

在 WorkBuddy 自定义 Skill 安装入口导入本目录 `skills/partner-atlas/`（保留整个目录，尤其是 `scripts/`）；若入口要求 ZIP，可从仓库根目录运行：

```sh
python3 -m zipfile -c partner-atlas-skill-v0.1.0.zip skills/partner-atlas
```

把生成的 ZIP 导入 WorkBuddy。Python 3.10+、macOS Swift 工具链和 Keychain 可用性是当前连接 adapter 的运行条件。

## 本地验证

1. 在另一个终端启动本地服务：

   ```sh
   cd partner-atlas && npm start
   ```

2. 打开 `http://127.0.0.1:3030`，用虚构账号 A 登录。
3. 在 WorkBuddy 加载此 Skill，要求运行：

   ```sh
   python3 scripts/atlas.py connection-check --harness WorkBuddy --need atlas.read --need atlas.draft.create
   python3 scripts/atlas.py connect --harness WorkBuddy
   ```

4. 在打开的本机页面核对 WorkBuddy、登录人和 `atlas.read` / `atlas.draft.create` 后批准。确认 Skill 回读 connection 元数据，不输出凭证。
5. 运行一次 `customers --q 示例` 查询；从虚构对话生成 `partner-atlas.draft.v1`，用 `umask 077` 写入仅当前用户可读的临时 JSON 文件后用 `draft --file` 提交，验证后删除该临时文件。用原 request key 重试，应得到同一 draft ID。
6. Agent 对该草稿的确认请求必须返回 403。登录网页，从“待确认草稿”重开，解决或移除歧义、保存并人工确认。分别验证 A/B 私密备注、团队跟进和个人/团队任务视图。
7. 如要验证服务端撤权，运行 `revoke --harness WorkBuddy`；随后 `connection-check` 和读取应为 401。`disconnect` 只清本机 Keychain 项，不可代替此步骤。

步骤 4–7 是 WorkBuddy 实机验收，需记录实际通过/失败/未测。`partner-atlas/test/workflow.test.cjs` 的本地 HTTP 自动化测试不替代真实宿主浏览器和 Keychain 验收。所有示例均为虚构数据；验收后放弃测试草稿并撤销凭证。
