# xRunS 企业 Agent 工作台 0.7.1-rc.2｜安装与回滚

从 [GitHub Pre-release](https://github.com/xrundaLab/dq-toolkit/releases/tag/xruns-workbench-v0.7.1-rc.2) 下载 `xruns-workbench-v0.7.1-rc.2-panel.zip` 和 `SHA256SUMS` 到同一新目录。不要选 GitHub 自动生成的 Source code 压缩包。

## 校验与安装

体验包 38,356 字节，SHA-256：`e6f38f0ba2d12ccf36fc9c3e9489634642244ea4378a8b7d23fcb947a4f8e70e`。在下载目录执行：

```sh
shasum -a 256 -c SHA256SUMS
```

仅在校验显示 OK 后解压至独立、长期保留的目录：

```sh
unzip xruns-workbench-v0.7.1-rc.2-panel.zip -d xruns-workbench-v0.7.1-rc.2
```

1. 本机已验收版本无需重装。切换前保存未提交输入与临时自建待办，备份本人工作台建议、反馈及快捷偏好。重载或卸载会丢失临时待办；不要清理宿主存储。
2. 在 xRuns Harness Desktop 插件管理器添加本地目录，选择解压后的 `panel`（含 `package.json`）。如果已有同名包，先保留原目录，再用管理器移除旧包注册后添加新目录，不并行加载。无需单独配置模型或安装实验插件。
3. 核对 `@local/xruns-workbench-panel` 为 `0.7.1-rc.2` 且已启用，从左栏「工作台 → 个人 → 任务」进入。无需点击智能识别。

**包内说明更正：**为与验收目录完全一致，包内 README 保留旧标题及旧入口描述。实际版本以包清单为准；通用待办区已移除「会话拟跟进」等专属操作，业务待办通过「去应用处理」返回来源应用。

## 回滚至 V0.7

保留当前安装目录。按上述备份步骤保存临时内容后，通过插件管理器移除当前工作台注册，再添加原验收目录，或使用 [V0.7.0-rc.1 归档体验包](https://github.com/xrundaLab/dq-toolkit/releases/tag/xruns-workbench-v0.7.0-rc.1) 解压后的 `panel`。确认版本 `0.7.0-rc.1` 已启用。历史基线 `dd6e241`，旧包 SHA-256：`975b783ac2d86d1a2ad9f926e91c5a26bd115d29c86984fd0170f106c5283b62`。本次未实际重装或回滚。

## 一致性记录

从 `86398807a02dae09b461fd2405a17f7434247cd8` 干净导出，在隔离目录使用 Node.js 22.24.0 执行 `node enterprise-workbench/panel/build.mjs`。按安装白名单封装 13 个文件，读回 ZIP 后与本机已验收安装目录逐文件字节比对，13/13 一致。`client.js` SHA-256：`59c0bdb15d3a05e411454bfd6b8d807f153c21fb57425d0e4f80af11a4a3db70`。不打包宿主配置、用户存储、真实业务记录、会话、反馈或凭证。
