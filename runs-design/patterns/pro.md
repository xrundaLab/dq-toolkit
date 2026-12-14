# Pro 业务页面模式

[Ant Design Pro v6 发布](https://github.com/ant-design/ant-design-pro/issues/11734)将 Cheatsheet 纳入 Welcome 页，并用 Markdown 驱动。本候选沿用本地文档、源文件与同页示例相互链接的方式。示例用同一局部 CSS Variable 主题演示 Ant、X 与 Pro 的继承关系。

- 搜索列表适合「定位稿件 → 查看状态及送审版本 → 打开详情」；筛选放在列表上方、保持查询状态。首批复合组件使用真实 ProTable，含本地搜索与清空。
- 详情与审核历史共享稿件标识；用 Descriptions、Tabs 交付摘要和记录。审核仍以实际服务授权、稿件版本和 PRD 为准。
- 表单流程以必填校验、保留输入、提交失败恢复为基线。复杂长编辑留在独立页面，短确认用现有宿主弹窗。
- 展示工程采用独立构建，现有业务产品按各自框架、组件版本和技术约束接入。
