# 命令、API 与恢复

## 读取

```sh
python3 scripts/mall.py rules
python3 scripts/mall.py media-list
python3 scripts/mall.py cinema
python3 scripts/mall.py cinema-show 内容UUID
```

`rules` 和素材限制须实时读取。`cinema-draft` 生成分析用本地 JSON；它不是线上保存，不应把该 JSON 交给用户自行导入作为完成结果。

## 多权限上传与影院保存

```sh
python3 scripts/mall.py media-upload ./cover.png --key "$(python3 -c 'import uuid; print(uuid.uuid4())')" --commit
python3 scripts/mall.py cinema-save --file ./cinema.json --key "$(python3 -c 'import uuid; print(uuid.uuid4())')" --commit
```

`cinema.json` 示例（素材 ID 必须来自真实上传或素材库）：

```json
{
  "status":"draft",
  "type":"web",
  "title":"项目推荐",
  "summary":"基于已核实资料的简介",
  "cover":"上传返回的图片ID",
  "url":"https://example.org/真实网页",
  "links":[{"name":"产品官网","url":"https://example.org/","type":"官网"}],
  "external":{"name":"来源项目","url":"https://example.org/source","reason":"推荐理由","rights":true}
}
```

发布或编辑现有影院内容时提供 `id`、`rev` 和 `status`。谨慎操作需要凭证包含对应 scope；CLI 预览不会提交，`--commit` 后服务端仍重新校验权限和业务规则。成功返回 ID、revision 和稳定内容 URL。

## 项目命令

`draft` 会帮助整理离线候选字段；`project-draft-save FILE --key UUID --commit` 在服务端创建线上项目草稿，返回稳定的登录态编辑/预览 URL。修改时带 `--id ID --rev REV`。页面保存会递增 revision。默认不发布。只有明确授予 `projects.publish` 才运行 `project-draft-publish ID --rev REV --key UUID --commit`。成功返回正式项目 ID 和项目详情地址。

## 失败与恢复

- 401：登录会话/凭证失效或已撤销。停止写入，让用户从助手页签发新凭证；先读取草稿，不能自动重复创建。
- 403：权限或对象范围不足。保留输入和已上传素材 ID，说明缺少哪个 scope；不得请求用户重复上传既有素材。
- 409：相同 key 参数变化、内容 revision 冲突、素材仍被引用或业务状态变化。用原 key 查回执；若 revision 冲突，读取当前对象后合并用户修改，再用新 key 保存。
- 413/415：媒体过大或格式不支持。按 `/api/media` 限额转换/压缩后创建新请求号。
- 网络超时：用完全相同参数、凭证和原 key 重试。先查对象和媒体列表，确认是否已有回执。
- 保存后预览异常：保留 ID，重新 GET 内容与 revision；不能创建第二份草稿掩盖失败。

授权令牌不写入日志或预览 URL。URL 只定位草稿；匿名分享不支持。打开 URL 要求登录并核验所有者，登录后回到原内容。
