# V2.1.13 本地静态检查

基线：实际 V2.1.12-complete ZIP。以下为本次程序断言，不代表润思平台实测。

- PASS：TASK_PROMPT.md 与 V2.1.12-complete 字节一致
- PASS：BASE_TASK_PROMPT_LOCKED.md 与 V2.1.12-complete 字节一致
- PASS：references/editorial.md 与 V2.1.12-complete 字节一致
- PASS：底稿锁定副本一致
- PASS：底稿 SHA256 与已知锁定值一致
- PASS：SKILL.md 当前版本正确
- PASS：README.md 当前版本正确
- PASS：REQUIREMENTS.md 当前版本正确
- PASS：VALIDATION.md 当前版本正确
- PASS：references/render.md 当前版本正确
- PASS：references/design-planning.md 当前版本正确
- PASS：references/visual-quality.md 当前版本正确
- PASS：references/runs-workflow.md 当前版本正确
- PASS：固定根 CSS 原文完整
- PASS：固定默认元素 margin 清零
- PASS：动态公共 CSS 围栏与样板结构保留
- PASS：固定根样式不重复写入动态公共 CSS
- PASS：四周80px安全区与隐藏溢出反例
- PASS：原位大字不重复且不设配额
- PASS：自动提交证据分级与全量切换章节未改
- PASS：原60项业务用例逐行保留
- PASS：66项用例连续唯一
- PASS：所有原始参考文件存在
- PASS：两个固定 meta 不变

未调用润思、未生成页面或新图。T01–T66 为平台待测用例。
