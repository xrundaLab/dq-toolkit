# 命令、API 与恢复

## 读取

先执行 connection-check，按任务传入 --need module.action；已有有效凭证直接复用，缺 scope 一次性告知（指定范围仍须核验具体对象）。若旧式凭证仅用于原有精确操作，保持兼容，不要求无关任务升权。如果没有可用凭证，先友好提醒用户登录银河Mall并到“银河助手”页签发覆盖本次工作流的凭证，通过本机安全配置交给 Agent。不要要求密码或让用户把凭证发在聊天里。没有授权时仍可继续分析用户已提供的资料，但需暂停 Mall 线上读写，并清楚说明尚未创建线上草稿。

```sh
python3 scripts/mall.py rules
python3 scripts/mall.py media-list
python3 scripts/mall.py cinema
python3 scripts/mall.py cinema-show 内容UUID
python3 scripts/mall.py public-read cinema 内容UUID
python3 scripts/mall.py public-read project 项目ID
python3 scripts/mall.py public-read shop 店铺主创ID
python3 scripts/mall.py public-market
python3 scripts/mall.py opportunities
```

`rules` 和素材限制须实时读取。`rules` 返回 `projectFilters` 十个搜索筛选方向及适用提示；项目草稿/上架可选传 `facet`（方向 ID），它与历史项目实际分类 `c` 分开保存，省略时由平台按资料自动匹配。`opportunities` 通过 `GET /api/opportunities` 查询凭证范围内、与本人有关的应用机会，需要项目查询权限；服务端按本人全部或指定项目范围过滤。`cinema-draft` 生成分析用本地 JSON；它不是线上保存，不应把该 JSON 交给用户自行导入作为完成结果。

## 多权限上传与影院保存

```sh
python3 scripts/mall.py media-upload ./cover.png --key "$(python3 -c 'import uuid; print(uuid.uuid4())')" --commit
python3 scripts/mall.py cinema-save --file ./cinema.json --key "$(python3 -c 'import uuid; print(uuid.uuid4())')" --commit
```

`cinema.json` 示例（素材 ID 必须来自真实上传或素材库）：

```json
{
  "status":"draft",
  "visibility":"team",
  "type":"web",
  "title":"项目推荐",
  "summary":"基于已核实资料的简介",
  "cover":"上传返回的图片ID",
  "url":"https://example.org/真实网页",
  "body":"原创补充介绍，区别来源事实与个人解读",
  "recommendation":"适合谁使用及推荐理由",
  "images":[],
  "links":[{"name":"产品官网","url":"https://example.org/","type":"官网"}],
  "external":{"name":"来源项目","url":"https://example.org/source","reason":"推荐理由","rights":true}
}
```

示例为占位结构，不可直接提交：替换为已核实的真实来源/URL/素材 ID；external.rights 仅在实际确认所用第三方素材权利时设 true，author/license 仅在核实时填写。图文将 type 改为 article，移除 url/file，写实质 body，images 放来自素材库的 2–4 个不同配图 ID（默认 SOP，不是 API 最低条件）。视频将 type 改为 video，移除 url，file 使用真实 MP4 ID。三类均默认独立 cover。

发布或编辑现有影院内容时提供 `id`、`rev`、`status` 和原 `visibility`。可见范围取 `team`（默认）或 `public`；Agent 只有在用户明确要求互联网游客可访问时才选择 `public`。用户说“发布”或“分享”时默认仍是团队共享。发布还须用户明确发布意图和主 SOP 的质量验收完成（或明确同意已披露的非安全性例外）；仅有 scope 不表示发布意图。CLI 预览不会提交，`--commit` 后服务端仍重新校验权限和业务规则。成功返回 ID、revision 和稳定内容 URL。

## 项目命令

`draft` 会帮助整理离线候选字段；`project-draft-save FILE --key UUID --commit` 在服务端创建线上项目草稿，返回稳定的登录态编辑/预览 URL。修改时带 `--id ID --rev REV`。页面保存会递增 revision。默认不发布。只有用户明确要求发布、有效 `projects.publish` 且 SOP 发布门槛满足时才运行 `project-draft-publish ID --rev REV --key UUID --commit`。成功返回正式项目 ID 和项目详情地址。

## 银河草稿箱和用户反馈

`drafts` 查询当前用户在 scope 范围内的待发布项目和影院草稿；`draft-show project ID` 或 `draft-show cinema ID` 读取详情并返回编辑/预览地址。`draft-delete TYPE ID --key UUID --commit` 仅删除本人草稿记录，不删除引用素材。Agent 必须拥有对应模块读取/编辑 scope；服务端仍核验对象归属和状态。

Agent 反馈需要 `feedback.submit` scope；查询本人反馈需要 `feedback.read`。若附图片，凭证还需 `media.upload`。反馈图片最多 5 张，每张不超过服务端图片上限，支持 PNG/JPEG/WebP。提交示例：

```sh
python3 scripts/mall.py feedback-submit 问题反馈 "项目草稿预览的长段落无法阅读" \
  --page '#live/project-draft/草稿ID' --object-type project-draft --object-id 草稿ID \
  --image ./screenshot.png --commit
python3 scripts/mall.py feedback-list
```

不要在反馈里放凭证、密码或私人信息。普通 Agent 只能提交和读取自己的反馈；管理员处理接口和内部备注不开放给普通 Agent。用户可见处理说明与内部备注严格分开。

每次项目或影院线上草稿成功创建/更新后，立即在本次回复中给出真实可点击的 Markdown 链接，例如 `[打开项目草稿预览](https://mall.example/#live/project-draft/真实ID)`。不要等用户再问预览地址；链接需要登录，登录后回到同一草稿。不能从 ID 猜 URL，使用服务端返回地址。

## 回读与实际展示检查

建稿/编辑后用 `draft-show project ID` 或 `draft-show cinema ID` 回读字段、状态、revision、主展位、封面、正文/介绍、配图、来源、具名链接与推荐理由；按实际类型核对。可浏览宿主打开真实预览，检查页面实际显示（含卡片和主展位），必要时安全截图并修复。无浏览能力标「视觉待验」；有关键缺项未获用户明确同意时保持草稿。发布后用 `public-read cinema ID` 或 `public-read project ID` 匿名回读公开数据，并在可浏览宿主核查免登录页面和媒体。只返回真实服务端链接，明确实际验证范围，不把回读等同视觉验收。若发布验证异常先报告真实状态，不重复发布。

## 失败与恢复

- 401：登录会话/凭证失效或已撤销。友好提醒用户登录银河Mall，在“银河助手”页检查或重新签发凭证，并通过本机安全配置提供给 Agent；不索取密码或聊天转发凭证。停止写入；恢复后先读取草稿，不能自动重复创建。
- 403：权限或对象范围不足。保留输入和已上传素材 ID，说明缺少哪个 scope；不得请求用户重复上传既有素材。
- 409：相同 key 参数变化、内容 revision 冲突、素材仍被引用或业务状态变化。用原 key 查回执；若 revision 冲突，读取当前对象后合并用户修改，再用新 key 保存。
- 413/415：媒体过大或格式不支持。按 `/api/media` 限额转换/压缩后创建新请求号。
- 网络超时：用完全相同参数、凭证和原 key 重试。先查对象和媒体列表，确认是否已有回执。
- 缺图像能力、许可不明、素材上传失败：先用已授权既有素材或合法原创替代，保留已上传 ID，完成可用线上草稿并列缺项；禁止伪造素材 ID 或未经同意低质量发布。项目草稿必填字段不可编造。
- 保存后预览异常：保留 ID，重新 GET 内容与 revision；不能创建第二份草稿掩盖失败。

`public-market` 和 `public-read` 仅匿名 GET 游客可浏览的公开街区信息及已发布影院、公开项目和已开店铺的公开字段；不发送 GALAXY_TOKEN。服务端对草稿、下架或无效对象返回拒绝。分享页按标准 `#live/cinema/UUID`、`#live/project/ID`、`#live/shop/OWNER_ID` 路由定位，不含 token 或查询参数。项目应用机会是主创与推荐人的私有跟进记录，不在公开响应中；当前没有公开机会发布字段。草稿 URL 仍要求登录并核验对象归属，分享链接不改变 Agent scope。
