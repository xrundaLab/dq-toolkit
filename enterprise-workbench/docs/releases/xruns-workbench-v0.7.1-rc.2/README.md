# xRunS 企业 Agent 工作台 V0.7.1｜最终验收归档

2027-01-02，DQ 完成第二轮真人体验，确认 `@local/xruns-workbench-panel` **0.7.1-rc.2 验收通过**。本次发布为 GitHub Pre-release，用于验收留档及本地体验，未合并、未部署。

- [历史基线 dd6e241](https://github.com/xrundaLab/dq-toolkit/releases/tag/xruns-workbench-v0.7.0-rc.1) → 首版 `98b4b41` → [最终功能基线 8639880](https://github.com/xrundaLab/dq-toolkit/commit/86398807a02dae09b461fd2405a17f7434247cd8)。标签 `xruns-workbench-v0.7.1-rc.2` 包含其后的纯归档文档提交，功能源码与验收版一致。
- 分支 `feature/workbench-v0.7.1-ux`；[验收清单 #79](https://github.com/xrundaLab/dq-toolkit/issues/79)；[PR #80](https://github.com/xrundaLab/dq-toolkit/pull/80) 保持 Draft。
- [预发布与安装包](https://github.com/xrundaLab/dq-toolkit/releases/tag/xruns-workbench-v0.7.1-rc.2) · [安装、校验与回滚](INSTALL.md)

## 验收范围

个人工作台默认进入「任务」；团队保留管理视图。全部、任务、应用、自建四种筛选保留来源区分，仅自建展开新增表单。未完成总数按原生、应用、自建分项展示，可见智能建议单独统计。建议支持折叠、继续工作和既有反馈。双工作台使用五场景快捷卡片和一体式任务输入框；团队示例排行按同类数值比例显示。

首轮 12 项、第二轮 8 项定向检查通过（两轮有重合）。最终结论来自 DQ 真人确认。归档只核对源码、产物与发布附件，不重新执行功能测试或调用模型。未修改宿主、伙伴星图、模型接入或智能识别策略。

## 已知限制与后续方向

- 暂不建设独立工作台业务数据库。团队日报、指标和排行仍是示例，真实数据接入留待后续。
- 自建待办仅在当前登录及插件生命周期内有效；长期持久化、跨设备同步、智能事项聚合留待后续。
- 本期不研发个人柔性工作台。底部输入框仅优化视觉，未复用宿主原生会话输入组件；仍交接原生草稿，由用户确认发送。
