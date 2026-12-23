# 02-workflow｜工具、协作与复刻路径

本目录回答「用什么做、谁来做、怎么复刻」。

- [工具与 Skill 清单](tools-and-skills.md)：核验后的实际名称、用途、版本与状态
- [人与 Agent 协作方式](human-agent-collaboration.md)：角色分工、授权流程、证据与回执
- [复刻指南（草案）](replication-guide.md)：输入、步骤、约束、输出与验收方式
- [跨 Agent 资料交接模板](cross-agent-handoff.md)：分布式资料供给的统一交接单与当前台账 H01–H05

## 协作全景（已核实部分，E05 / E10 / E19）

```text
人的意图与验收
   │  创意、产品原则、授权、体验验收、部署确认
   ▼
Agent 协作层
   ├─ 产品设计与研发 Agent（Codex）：源码、测试、PR 归档
   ├─ galaxy-mall Skill：离线草稿 / 规则查询 / 受托经营
   ├─ xruns-project-showcase Skill：项目理解、事实清单、宣传页 HTML
   └─ xruns-design Skill：可选设计规范、主题 Token、组件与视觉验收
   │
   ▼
共享业务底座：银河 Mall 服务端 + SQLite + Skill 规则
   │
   ▼
传播与运营：Coolify 已验收提交 → 内测 → 反馈/推广语/机会 → 案例包与衍生内容
```

> 图中「产品设计对话、分享策划对话、视频制作 Agent 与润思网页制作 Agent」的具体交互记录**待补充**，见 [缺口清单](../03-assets/gaps-and-requests.md)。
