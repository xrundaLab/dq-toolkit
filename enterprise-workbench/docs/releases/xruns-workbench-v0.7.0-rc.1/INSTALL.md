# 安装、重建与回滚说明｜V0.7.0-rc.1

本页为 V0.7.0-rc.1 的归档安装说明。归档轮次只生成并核对体验包，没有在本机重新安装或重启宿主，本机已验收插件与用户数据保持不变。

## 1. 体验包

- 文件：`xruns-workbench-v0.7.0-rc.1-panel.zip`，36,901 字节。
- SHA-256：`975b783ac2d86d1a2ad9f926e91c5a26bd115d29c86984fd0170f106c5283b62`。
- 来源：从最终验收提交的干净源码导出，按该提交内置的 `panel/build.mjs` 在隔离临时目录重建后组装；不是从本机工作区直接压缩，也不包含用户数据。
- 内容：`panel/` 下 13 个可安装文件——`package.json`、`index.js`、`client.js`、`insight-host.mjs`、`insight-model.mjs`、`preferences.mjs`、`icon.svg`、`cordis.patch.yml`、`README.md`、`locale/zh.json`、`locale/en.json`、`shared/date.mjs`、`shared/sample.mjs`。
- 不包含：`insight-probe` 实验插件及其本机绑定、`panel` 的研发/测试脚本、根目录 Web 演示（`server.mjs`/`public`）、任何用户数据或密钥。安装对象是 `panel`，不是 `insight-probe`。

## 2. 已验证环境

| 组件 | 版本 |
|---|---|
| xRuns Harness Desktop | `0.4.0-alpha.1.20261228.1` |
| 工作台 | `@local/xruns-workbench-panel` `0.7.0-rc.1` |
| 伙伴星图（可选配套，用于「重新核对星图」） | `@xruns/harness-partner-atlas` `0.4.4-rc.1` |

工作台使用宿主既有插件接口（`agents`、`llm`、`tools`、`storageDomain`、`connection`、`xrunsIdentity` 等）。以上是唯一完成实机验收的环境；其它宿主版本、操作系统或独立 Web 原型不在本包承诺范围内。运行时不需要另行安装 npm 依赖；仅从源码重建时需要 Node.js 24（本次使用 v24.22.3 与宿主自带 Node）。

## 3. 从体验包安装

1. 下载并校验：

   ```sh
   curl -LO https://github.com/xrundaLab/dq-toolkit/releases/download/xruns-workbench-v0.7.0-rc.1/xruns-workbench-v0.7.0-rc.1-panel.zip
   shasum -a 256 xruns-workbench-v0.7.0-rc.1-panel.zip
   # 期望 975b783ac2d86d1a2ad9f926e91c5a26bd115d29c86984fd0170f106c5283b62（Linux 用 sha256sum）
   ```

2. 解压到本机稳定目录，例如：

   ```sh
   mkdir -p "$HOME/xruns-workbench-v0.7.0-rc.1"
   unzip xruns-workbench-v0.7.0-rc.1-panel.zip -d "$HOME/xruns-workbench-v0.7.0-rc.1"
   # 将得到 "$HOME/xruns-workbench-v0.7.0-rc.1/panel/package.json" 等文件
   ```

3. 在 Harness 官方插件管理器中添加**本地插件目录**，选择解压后的 `panel` 目录（包含 `package.json` 的那一层）。不要安装 `insight-probe`，也不要同时加载两个工作台。
4. 确认插件列表显示 `@local/xruns-workbench-panel` 版本 `0.7.0-rc.1`、已启用且运行中；进入工作台「我的待办 → 任务 → 待完成 → 全部分类」查看「智能建议」卡。若配套星图已启用并获授权，可在需要时使用「重新核对星图」，该操作不额外调用模型。
5. 若从同名旧包切换或重载：先保存重要信息并备份本机数据；**重载会清空本次登录内的临时自建待办**。已持久化的智能建议与用户反馈存放于宿主本地 `storages/xruns_workbench_insights.json`，本版不修改其结构。建议在切换前将该文件与本人快捷入口偏好一并备份，不要提交到仓库。

安装本包不需要、也不应额外配置独立模型 API Key、网关或代理；模型调用沿用宿主当前账号、当前所选模型和统一服务。首次使用前请在一个有可用模型的普通会话中打开工作台；智能识别可能消耗模型额度，不会自动触发。

## 4. 从源码重建（可复现路径）

```sh
git clone https://github.com/xrundaLab/dq-toolkit.git
cd dq-toolkit
git checkout xruns-workbench-v0.7.0-rc.1
node enterprise-workbench/panel/build.mjs
```

`build.mjs` 只依赖 Node 内置模块，会生成（此前被 `.gitignore` 忽略的）`enterprise-workbench/panel/client.js` 与 `enterprise-workbench/panel/shared/{date,sample}.mjs`。随后按第 3 节第 3 步在插件管理器添加 `enterprise-workbench/panel` 即可。验收记录中的定向测试命令（如需重跑）为：

```sh
cd enterprise-workbench
node --test panel/insights.test.mjs panel/check.mjs panel/contributions.test.mjs panel/native-tasks.test.mjs insight-probe/sample.test.mjs
```

归档轮次没有重新执行全量测试；修复轮次实测 31 项通过、0 失败。上述测试不调用真实模型、不访问真实业务数据。

### 构建产物与校验值

| 文件 | 角色 | SHA-256 |
|---|---|---|
| `panel/client.js` | 由 `panel.js` 与 `*.mjs` 等现场生成 | `e11fa8edc1af3d08adf75e8c5baa57185bd3eb4ef0ba4bb6b9ac113ee1bf6b0a` |
| `panel/shared/date.mjs` | 由 `date.mjs` 复制 | `ff5f56b7d23023a93da87f57912dcf27b9dc6fffc9d5da59a60798e4ca5179bf` |
| `panel/shared/sample.mjs` | 由 `insight-probe/sample.mjs` 复制 | `d3fa706b505d6308fa1f6bba07381498629e42a986fb82ff4a93f2eb848fec7c` |
| `panel/insight-model.mjs` | 本次修改的源码 | `f3bdfb124c05cf9e98ae9d1dac91f76e7d55c301c586f30030d0ab2a8e33ca50` |
| `panel/insight-host.mjs` | 本次修改的源码 | `10ee62e5777fe47118fa8a4481d2084864aceaa9605ec2b280489b98fa5f6dd0` |
| `panel/suggestions.mjs` | 本次修改的源码 | `cd8660c8e1b11a7ec016cef03c37624770bcaf6adb40be7af29eb51f36f8bd71` |
| `panel/insights.test.mjs` | 新增定向测试的源码 | `95186270e876204b5c1fa78d9ec08bab4dbcd9e38cb2fb20de4d984218eda2ed` |

从标签干净导出重建的上述 3 个生成物与体验包内文件、以及本机已验收安装路径的文件 SHA-256 完全一致；其余 10 个文件为源码/资源原样复制，也与本机安装路径一致。核对方法与原始输出摘要见 [HANDOFF.md](HANDOFF.md)。

## 5. 回滚

- **回滚到修复前 V0.7.0-rc.1 基线**：使用提交 `4af8f22` 的干净工作树重建 `panel` 后，用插件管理器切换回该目录。该基线保留旧的行为（报错文案不区分类型、分析输出预算 3,500），只用于对比/回退，不建议作为长期版本；本版未改变智能建议的本地存储结构（域 `xruns_workbench_insights` version 1）。
- **回滚到上一阶段 V0.6**：使用 `ec86cac`（或 `94393f2`）所在工作树构建的旧版 `panel`；不要同时加载两个工作台。V0.6 不包含智能建议。
- **源码级回滚/复现**：`451e435`（功能修复）、`4de5b5e`（脱敏验证记录）与标签 `xruns-workbench-v0.7.0-rc.1`（含归档文档）都在 `experiment/workbench-v07-session-insights` 历史中；Draft PR #78 未合并、未部署，不存在生产回滚动作。
- **数据保护**：切换/降级前备份 `xruns_workbench_insights.json` 与快捷入口偏好；本次归档未对真实回滚流程做重装实测，也未删除或改写任何现有用户数据。
