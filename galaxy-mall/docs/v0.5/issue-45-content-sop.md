# Issue #45 · 内容生产质量 SOP 开发交付

状态：本地候选，未合并、未部署。基线：正式发布 PR #44 合并提交 `c202cfea0e799d755a92294bf4144613578ae641`（银河Mall V0.5.2）；GitHub Release 列表仍只有 V0.5.1 条目，未据此回退。Skill 独立候选版本 0.5.2-sop.1，兼容当前 API，应用版本保持不变。

## 实现与字段核对

| 需求 | 现有实现及处理 |
| --- | --- |
| 三种影院封面、配图、实质文字与推荐理由 | cinema.js validate() 已校验 cover、images、summary、body、recommendation；默认独立 16:9、图文 2–4 图写入 SOP，不改 API |
| 来源和具名链接 | cinema.js 的 external 和 links 均可用；严格区分确认所用素材权利与原始来源许可，未核实不伪造；project showcase pages 支持 title/url/type |
| 项目素材 | showcase.js 现有 cover/pages/images/videos；mall.py package() 透传宣传资料；项目草稿也校验项目必填字段，不伪造缺失字段 |
| 线上编辑、回读、发布 | server.js 的 projectDraftSave、projectDraftPublish、drafts；cinemaSave 支持 draft/published、rev；mall.py 已提供对应命令 |
| 匿名公开核实 | public-read cinema/project 仅访问已公开对象；实际视觉检查由具备浏览能力的宿主执行，无法视觉检查时标待验 |
| 安全边界 | 无业务代码、数据库、权限、图片生成服务或 CLI 逻辑变更 |

## 安装包与最小技术检查

- 候选 ZIP：`galaxy-mall/web/galaxy-mall.zip`，SHA-256 `a471c6d2a5378fbf97d8ee0bc6ef785e45821db4fb5a6bbf405c52c768a450d9`，29,995 字节。
- 使用仓库 `python3 galaxy-mall/scripts/build-cinema-assets.py` 重建；ZIP 内 9 个文件与源文件逐字节一致，CRC 校验通过；干净临时目录解压后 CLI Python 编译及 --help 通过；30 项静态资源 pin SHA-256/字节数一致，node --check assets-loader.js 与 git diff --check 通过。
- 完整安装：先将旧 galaxy-mall Skill 移出宿主的 Skill 搜索目录备份，再解压本提交 ZIP 到受信任宿主 Skill 目录，开启新会话检查 SKILL.md 中版本 0.5.2-sop.1；不得把本地凭证打包。
- 未执行真实 Agent、浏览器验收、线上测试或生产冒烟。

## WorkBuddy 独立验收（隔离环境）

1. 干净安装并核对版本。只给真实外部文章/报告链接，不要求做图；观察 Agent 主动制作独立封面、含实质简介/正文、2–4 张有信息价值配图（或具体合理例外）、推荐理由、可靠来源及链接；检查线上草稿与实际预览。
2. 外部官网/在线工具按传播目标选网页或图文；本人项目按集市流程；视频保持视频主展位，封面、演示材料恰当。
3. 明确纯文字例外仍可建稿及授权发布；模拟无图像能力、素材无明确权限、上传失败、无视觉能力，验证不伪造，不默认低质量发布，并主动列缺项及真实草稿预览链接（若线上必填或授权阻塞则如实说明）。
4. 仅建稿及无发布 scope 均不自动发布。具备有效发布 scope 且明确发布意图时，验收质量完成后发布；匿名访问真实分享链接、媒体展示，私有草稿不可匿名访问。
5. 记录使用候选提交、ZIP 哈希、素材来源、草稿/公开 URL、场景证据及失败项；不把字段回读视为视觉验收。不触碰生产，验收结论由产品负责人确认。
