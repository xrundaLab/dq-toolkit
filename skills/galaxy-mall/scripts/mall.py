"""银河商业街本地草稿与受托操作客户端。"""
import argparse
import hashlib
import json
import os
import re
import sys
import time
import webbrowser
import uuid
from pathlib import Path
from urllib import request, error, parse

TYPES = ["可体验", "制作中", "灵感众筹"]
CATS = ["效率工具", "创意设计", "内容创作", "趣味游戏"]
CONTENT_PRESET = ["projects.read", "projects.create", "projects.edit", "cinema.read",
                  "cinema.create", "cinema.edit", "media.read", "media.upload"]
HOSTS = {"dsh": "DSH", "codex": "Codex", "workbuddy": "WorkBuddy", "other": "Other"}
DEFAULT_SERVICE = "https://kikisunny-galaxy.labs.xrunda.com"


def service_root():
    return os.environ.get("GALAXY_URL", DEFAULT_SERVICE).rstrip("/")


def harness_label():
    configured = os.environ.get("GALAXY_HARNESS", "").lower()
    if configured:
        return HOSTS.get(configured, "Other")
    if os.environ.get("CODEX_THREAD_ID"):
        return "Codex"
    return "Other"


def credential_target():
    target = service_root() + "#" + harness_label()
    account = os.environ.get("GALAXY_ACCOUNT_ID", "")
    return target + ("#" + account if account else "")


def show(data):
    print(json.dumps(data, indent=2, ensure_ascii=False))


def draft(root):
    folder = Path(root).resolve(strict=True)
    if not folder.is_dir():
        raise ValueError("请指定项目目录")
    def read(name):
        path = folder / name
        if path.is_symlink() or not path.is_file() or path.stat().st_size > 512000:
            return ""
        return path.read_text(encoding="utf-8-sig", errors="replace")
    pkg = json.loads(read("package.json") or "{}")
    lines = [s.strip() for s in read("README.md").splitlines() if s.strip()]
    title = next((s[2:].strip() for s in lines if s.startswith("# ")), None)
    intro = next((s for s in lines if not s.startswith(("#", "!", "<", "[", "`", "-", "|"))), "")
    return {"格式版本":"1.0", "项目编号":None, "项目名称":(title or pkg.get("name") or folder.name)[:26],
            "当前版本":str(pkg.get("version","0.1"))[:16], "项目分类":"效率工具", "项目阶段":"制作中",
            "目标用户":"", "核心能力":[intro[:240]] if intro else [], "一句话广告词":"",
            "Demo地址":"", "仓库地址":"", "开发工具":[], "使用模型":[], "开发耗时分钟":None, "更新说明":""}


def draft_input(source=None, info=None, demo=None):
    def web_url(value):
        url = parse.urlsplit(value)
        return url.scheme in ('http', 'https') and url.hostname and not url.username and not url.password

    if source and not web_url(source):
        doc = draft(source)
        readme = Path(source) / 'README.md'
        content = readme.read_text(encoding='utf-8-sig') if readme.is_file() and not readme.is_symlink() and readme.stat().st_size <= 512000 else ''
    else:
        doc = draft_empty()
        content = info or ''
        title = next((line.strip().lstrip('#').strip() for line in content.splitlines() if line.strip()), '')
        doc['项目名称'] = (title or (parse.urlsplit(source).hostname if source else '') or '待命名项目')[:26]
        if source:
            doc['项目资料链接'] = source
        if info:
            doc['核心能力'] = [info.strip()[:240]]
    labeled = re.search(r'(?im)^\s*(?:[-*]\s*)?(?:Demo(?:\s*地址)?|体验地址)\s*[:：]\s*<?(https?://[^\s<>]+)', content)
    linked = re.search(r'(?i)\[(?:在线体验|Demo(?:\s*地址)?|体验地址)\]\((https?://[^\s)]+)\)', content)
    url = demo or (labeled.group(1).rstrip('。，；') if labeled else linked.group(1) if linked else '')
    if url:
        if not web_url(url):
            raise ValueError('Demo 地址必须是有效的 HTTP 或 HTTPS 链接')
        doc.update({'Demo地址': url, '项目阶段': '可体验'})
    return doc


def draft_empty():
    return {'格式版本': '1.0', '项目编号': None, '项目名称': '', '当前版本': '0.1',
            '项目分类': '效率工具', '项目阶段': '制作中', '目标用户': '',
            '核心能力': [], '一句话广告词': '', 'Demo地址': '', '仓库地址': '',
            '开发工具': [], '使用模型': [], '更新说明': ''}


class NoRedirect(request.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        raise ValueError("拒绝转发凭证，请检查服务地址")


class ConnectionUnavailable(ValueError):
    pass


class MallHTTPError(ValueError):
    def __init__(self, status, detail):
        self.status = status
        super().__init__(f"银河Mall 请求失败（HTTP {status}）。{detail}")


def connection_info(credential=None):
    try:
        return api("connection", credential=credential)
    except MallHTTPError as exc:
        if exc.status != 404:
            raise
    state = api("state", credential=credential)
    state["user"] = {k: state.get("self", {}).get(k) for k in ("id", "name")}
    return state


def api(path, data=None, binary=None, *, credential=None):
    root = service_root()
    if not root:
        raise ValueError("请核对银河Mall服务地址，再通过 Skill 发起连接。")
    url = parse.urlsplit(root)
    if not url.hostname or url.username or url.password or url.path or url.query or url.fragment or not (
        url.scheme == "https" or url.scheme == "http" and url.hostname in ("127.0.0.1","localhost")
    ):
        raise ValueError("GALAXY_URL 应为助手页显示的根地址")
    legacy = "" if os.environ.get("GALAXY_ACCOUNT_ID") else os.environ.get("GALAXY_TOKEN", "")
    token = credential or (legacy if url.scheme == "http" else "")
    if not token:
        try:
            from credential_store import load
            token = load(credential_target())
        except Exception:
            token = ""
        token = token or legacy
    if not re.fullmatch("[0-9a-f]{64}",token):
        raise ConnectionUnavailable("当前没有安全连接。首次连接请运行 galaxy-mall connect，浏览器确认后 Skill 会自动安全保存并复用。不要复制凭证到聊天或环境变量。")
    req = request.Request(root+"/api/"+path, data=binary if binary is not None else json.dumps(data, ensure_ascii=False).encode() if data is not None else None,
                          headers={"Authorization":"Bearer "+token, "Content-Type":"application/octet-stream" if binary is not None else "application/json"})
    try:
        with request.build_opener(NoRedirect()).open(req,timeout=120 if binary is not None else 15) as res:
            return json.load(res)
    except error.HTTPError as exc:
        try:
            detail=json.load(exc).get("error","")
        except Exception:
            detail=""
        if exc.code == 401:
            raise ConnectionUnavailable("当前登录会话或 Agent 凭证无效、过期或已撤销。请通过 Skill 重新连接。") from None
        if exc.code == 403:
            suffix=(" 服务端说明："+detail) if detail else ""
            raise ValueError("服务端拒绝了当前操作。先根据服务端说明区分授权动作不足、对象范围不符或业务状态不允许；未过期且权限范围足够时继续使用同一凭证，不要逐操作重新签发。确认缺少必要权限后，由 Skill 发起补充授权。"+suffix) from None
        raise MallHTTPError(exc.code, detail) from None



def connection_status(state, needs, objects=None):
    """Report only connection metadata; never the raw state or bearer."""
    grant = state.get("grant")
    if not isinstance(grant, dict):
        raise ValueError("未识别为 Agent 工作流凭证")
    identity = {"user": state.get("user"), "service": state.get("service") or service_root(),
                "spent": state.get("spent"), "maxCoins": grant.get("maxCoins")}
    version = grant.get("version")
    if version != 1:
        return {**identity, "connected": True, "legacy": True, "expires": state.get("expires"),
                "message": "旧式凭证仅供原操作使用；连续建稿须多权限凭证。", "missing": needs}
    scopes = grant.get("scopes", [])
    available = {}
    selected = {}
    for scope in scopes:
        for action in scope["actions"]:
            name = scope["module"] + "." + action
            available.setdefault(name, set()).add(scope["range"])
            selected.setdefault(name, set()).update(str(value) for value in scope.get("ids", []))
    objects = objects or {}
    missing = [name for name in needs if name not in available or "own" not in available[name] and (
        name.endswith(".create") or name.split(".")[0] in objects and objects[name.split(".")[0]] not in selected[name]
    )]
    restricted = [name for name in needs if name in available and
                  "own" not in available[name] and name not in missing]
    return {**identity, "connected": True, "legacy": False, "expires": state.get("expires"),
            "harness": grant.get("harness"), "scopes": {
                name: sorted(ranges) for name, ranges in sorted(available.items())},
            "missing": missing, "restricted": restricted,
            "message": "指定对象权限仍由服务端逐请求校验，不等于全部对象授权。"}

def public_api(path):
    root = service_root()
    if not root:
        raise ValueError("请设置 GALAXY_URL；公开内容只读查询不需要登录凭证")
    url = parse.urlsplit(root)
    if not url.hostname or url.username or url.password or url.path or url.query or url.fragment or not (
        url.scheme == "https" or url.scheme == "http" and url.hostname in ("127.0.0.1","localhost")
    ):
        raise ValueError("GALAXY_URL 应为助手页显示的根地址")
    req = request.Request(root+"/api/"+path, headers={"Accept":"application/json"})
    try:
        with request.build_opener(NoRedirect()).open(req,timeout=15) as res:
            return json.load(res)
    except error.HTTPError as exc:
        try:
            detail=json.load(exc).get("error","")
        except Exception:
            detail=""
        raise ValueError("公开内容查询失败（HTTP "+str(exc.code)+"). "+detail) from None


def public_post(url, data, credential=None):
    headers = {"Content-Type": "application/json", "Accept": "application/json"}
    if credential:
        headers["Authorization"] = "Bearer " + credential
    req=request.Request(url,data=json.dumps(data,ensure_ascii=False).encode(),headers=headers,method="POST")
    try:
        with request.build_opener(NoRedirect()).open(req,timeout=15) as res: return json.load(res)
    except error.HTTPError as exc:
        try: detail=json.load(exc).get("error","")
        except Exception: detail=""
        if exc.code==202: return {"status":"authorization_pending"}
        raise MallHTTPError(exc.code, detail) from None


def cancel_device(root, request_data):
    try:
        public_post(root+"/api/device/cancel",{
            "device_code":request_data["device_code"],
            "client_proof":request_data["client_proof"]
        })
        return True
    except Exception:
        return False


def connect_device(names, hours, max_coins):
    root = service_root()
    url = parse.urlsplit(root)
    if not url.hostname or url.username or url.password or url.path or url.query or url.fragment or url.scheme != "https":
        raise ValueError("安全连接需要银河Mall的 HTTPS 服务根地址")
    from credential_store import available, delete, load, store
    if not available():
        raise ValueError("当前宿主缺少可验证的系统安全凭据存储，无法完成自动连接。")
    target = credential_target()
    try:
        saved_before = load(target)
    except Exception:
        raise ValueError("无法读取系统安全凭据存储。请检查当前宿主的凭据访问能力。") from None
    account = os.environ.get("GALAXY_ACCOUNT_ID")
    if account and (not account.isdecimal() or int(account) < 1):
        raise ValueError("银河居民账号必须为有效的数字 ID")
    prior = saved_before or (None if account else os.environ.get("GALAXY_TOKEN"))
    scopes = {}
    for name in names:
        if not re.fullmatch(r"[a-z]+\.[a-z]+", name):
            raise ValueError("申请权限应为 module.action")
        module, action = name.split(".")
        scopes.setdefault(module, []).append(action)
    if not 1 / 60 <= hours <= 720:
        raise ValueError("授权有效期须为 1 分钟至 30 天")
    payload = {"harness": harness_label(), "activate": True,
               "scopes": [{"module": module, "actions": actions, "range": "own"} for module, actions in scopes.items()],
               "credential_ttl_ms": round(hours * 3600000)}
    if account:
        payload["account_id"] = int(account)
    if max_coins is not None:
        payload["max_coins"] = max_coins
    req = public_post(root + "/api/device/request", payload, prior)
    verification = parse.urlsplit(req["verification_uri"])
    if verification.scheme != url.scheme or verification.netloc != url.netloc or verification.path != "/authorize":
        raise ValueError("授权地址与目标环境不符")
    print("请在浏览器确认此次授权：" + req["verification_uri"], file=sys.stderr, flush=True)
    try:
        webbrowser.open(req["verification_uri"], new=2)
    except Exception:
        pass
    proof = {key: req[key] for key in ("device_code", "client_proof")}
    deadline = time.monotonic() + req["expires_in"]
    candidate = None
    write_attempted = False
    activation_uncertain = False
    try:
        while time.monotonic() < deadline:
            result = public_post(root + "/api/device/poll", proof)
            if result.get("status") == "authorization_pending":
                time.sleep(req["interval"])
                continue
            candidate = result["access_token"]
            if result.get("service") != root or (account and str((result.get("user") or {}).get("id")) != account):
                raise ValueError("交换结果的环境或认证居民不符")
            if not re.fullmatch("[0-9a-f]{64}", candidate):
                raise ValueError("服务端未返回有效连接")
            if load(target) != saved_before:
                raise ValueError("当前宿主已完成另一次连接，请重新检查授权")
            write_attempted = True
            store(target, candidate)
            saved = load(target)
            if saved != candidate:
                raise ValueError("系统安全凭据回读失败")
            if result.get("activation_required"):
                for attempt in range(2):
                    try:
                        return public_post(root + "/api/device/activate", proof, saved)
                    except MallHTTPError:
                        activation_uncertain = False
                        raise
                    except OSError:
                        activation_uncertain = True
                        if attempt == 1:
                            try:
                                return connection_info(saved)
                            except ConnectionUnavailable:
                                activation_uncertain = False
                                raise
            return connection_info(saved)
        raise ValueError("授权请求已超时，请从助手重新发起连接")
    except (Exception, KeyboardInterrupt):
        if not activation_uncertain:
            cancel_device(root, req)
            if write_attempted and load(target) == candidate:
                if saved_before:
                    store(target, saved_before)
                else:
                    delete(target)
        else:
            print("未收到可靠激活回执。新凭证已安全保存，请重新检查连接状态。", file=sys.stderr)
        raise


def package(doc):
    def string(key):
        v = doc.get(key)
        return "、".join(v) if isinstance(v,list) else str(v if v is not None else "")
    a = {k:string(label) for k,label in zip(
        ("name","version","aud","tag","tools","model","duration","repo","url","change","promise"),
        ("项目名称","当前版本","目标用户","一句话广告词","开发工具","使用模型","开发耗时分钟","仓库地址","Demo地址","更新说明","交付承诺"))}
    a.update(desc=(string("核心能力")+"\n"+string("README")).strip(),
             s=TYPES.index(doc["项目阶段"]), c=CATS.index(doc["项目分类"]), target=doc.get("众筹目标"))
    if not all(a[k] for k in ["name","version","aud","tag","desc"]) or a["s"]==0 and not a["url"]:
        raise ValueError("请先完善项目名称、版本、受众、广告词、能力和必要链接")
    if "宣传资料" in doc:
        a["showcase"] = doc["宣传资料"]
    elif doc.get("项目资料链接"):
        a["showcase"] = {"pages":[{"title":"项目介绍","url":doc["项目资料链接"]}],"images":[],"videos":[]}
    return a


def local_file(path):
    file = Path(path)
    if file.is_symlink() or not file.is_file() or file.stat().st_size > 50 * 1024 * 1024:
        raise ValueError("请选择 50 MB 以内的本地文件")
    with file.open("rb") as handle:
        content = handle.read(50 * 1024 * 1024 + 1)
    if not content or len(content) > 50 * 1024 * 1024:
        raise ValueError("文件为空或超过上限")
    return content


def exact_action(args, state):
    grant = state["grant"]
    command = {"media-upload":"upload", "media-remove":"mediaDelete", "showcase":"showcase",
               "ad-place":"ad", "ad-cancel":"cancel", "publish-confirmed":"publish",
               "cinema-save":"cinemaSave", "cinema-withdraw":"cinemaWithdraw",
               "cinema-like":"cinemaLike", "cinema-promote":"cinemaPromote",
               "cinema-cancel":"cinemaCancel"}[args.op]
    payload = grant.get("exact")
    if grant.get("version") == 1:
        if args.op == "media-upload":
            if not any(s["module"] == "media" and "upload" in s["actions"] for s in grant["scopes"]):
                raise ValueError("凭证未授权素材上传")
            content = local_file(args.file)
            if not args.commit:
                return show({"文件":args.file,"大小":len(content),"尚未提交":True})
            query = parse.urlencode(dict(kind=media_kind(args.file), title=Path(args.file).name[:60], key=args.key))
            return show(api("media/upload?"+query, binary=content))
        if args.op == "cinema-save":
            if not any(s["module"] == "cinema" and ("create" in s["actions"] or "edit" in s["actions"] or "publish" in s["actions"]) for s in grant["scopes"]):
                raise ValueError("凭证未授权影院内容写入")
            if not args.file:
                raise ValueError("线上影院建稿需要 --file 指向内容 JSON")
            payload = json.loads(Path(args.file).read_text(encoding="utf-8-sig"))
            payload = {**payload, "op":"cinemaSave", "key":args.key}
            if not args.commit:
                return show({"预览":payload,"预览地址":"登录后打开对应线上草稿","尚未提交":True})
            result = api("action", payload)
            result["previewUrl"] = service_root() + "/" + result["previewUrl"]
            return show(result)
    if grant.get("op") != command or not payload:
        raise ValueError("需要网页对应操作生成的单次精确委托")
    if not re.fullmatch(r"[a-zA-Z0-9_-]{12,90}", args.key):
        raise ValueError("请提供有效的唯一请求号")
    content = None
    if command == "upload":
        content = local_file(args.file)
        if len(content) != payload["bytes"] or hashlib.sha256(content).hexdigest() != payload["sha"]:
            raise ValueError("本地文件与授权不一致")
    if not args.commit:
        return show({"预览":payload,"请求号":args.key,"尚未提交":True})
    if command == "upload":
        query = parse.urlencode(dict(kind=payload["kind"], title=payload["title"], key=args.key))
        return show(api("media/upload?"+query, binary=content))
    result = api("action", {**payload, "key":args.key})
    if result.get("route"):
        result["url"] = service_root() + "/" + result["route"]
    if result.get("url", "").startswith("#live/"):
        result["url"] = service_root() + "/" + result["url"]
    return show(result)


def media_kind(path):
    suffix = Path(path).suffix.lower()
    if suffix in (".png", ".jpg", ".jpeg", ".webp"):
        return "image"
    if suffix == ".mp4":
        return "video"
    if suffix in (".html", ".htm"):
        return "html"
    raise ValueError("仅支持 PNG/JPEG/WebP、MP4 或 HTML")


def main():
    parser = argparse.ArgumentParser()
    sub = parser.add_subparsers(dest="op",required=True)
    draft_parser = sub.add_parser("draft")
    draft_parser.add_argument("source", nargs="?")
    draft_parser.add_argument("--text")
    draft_parser.add_argument("--demo")
    ledger = sub.add_parser("ledger")
    ledger.add_argument("--before", type=int)
    sub.add_parser("rules")
    connect = sub.add_parser("connect", help="打开浏览器确认并安全保存当前账号的银河Mall授权")
    connect.add_argument("--harness", choices=["DSH", "Codex", "WorkBuddy", "Other"], default=harness_label())
    connect.add_argument("--scope", action="append", default=[], metavar="MODULE.ACTION", help="自定义授权；默认仅内容创作建稿权限")
    connect.add_argument("--expiry-hours", type=float, default=168, help="旧版服务的建议有效期（小时），新版由居民确认")
    connect.add_argument("--max-coins", type=int, help="旧版服务的建议额度，新版由居民确认")
    disconnect = sub.add_parser("disconnect", help="从本机系统凭据存储删除此服务连接")
    disconnect.add_argument("--harness", choices=["DSH", "Codex", "WorkBuddy", "Other"], default=harness_label())
    connection = sub.add_parser("connection-check", help="检查已保存授权，按需发起一次连接，不输出凭证或业务数据")
    connection.add_argument("--harness", choices=["DSH", "Codex", "WorkBuddy", "Other"], default=harness_label())
    connection.add_argument("--need", action="append", default=[], metavar="MODULE.ACTION")
    connection.add_argument("--object", action="append", default=[], metavar="PROJECTS_OR_CINEMA=ID",
                            help="将指定对象与所需权限一起检查")
    public = sub.add_parser("public-read", help="匿名只读查询明确公开的已发布影院、项目或店铺")
    public.add_argument("type", choices=["cinema","project","shop"])
    public.add_argument("id")
    sub.add_parser("public-market", help="匿名只读查询公开街区、已开店铺和已发布内容")
    sub.add_parser("media-list")
    sub.add_parser("ads")
    sub.add_parser("news")
    sub.add_parser("opportunities", help="查询授权范围内与本人有关的应用机会")
    sub.add_parser("cinema").add_argument("query", nargs="?", default="")
    sub.add_parser("cinema-show").add_argument("id")
    sub.add_parser("cinema-orders")
    cd = sub.add_parser("cinema-draft")
    cd.add_argument("--type", choices=["video", "article", "web"], required=True)
    cd.add_argument("--title", required=True)
    cd.add_argument("--summary", default="")
    cd.add_argument("--file-id")
    cd.add_argument("--project", type=int)
    cd.add_argument("--body", default="")
    sub.add_parser("drafts")
    ds = sub.add_parser("draft-show")
    ds.add_argument("type", choices=["project","cinema"])
    ds.add_argument("id")
    dd = sub.add_parser("draft-delete")
    dd.add_argument("type", choices=["project","cinema"])
    dd.add_argument("id")
    dd.add_argument("--key", required=True)
    dd.add_argument("--commit", action="store_true")
    sub.add_parser("feedback-list")
    fs = sub.add_parser("feedback-submit")
    fs.add_argument("category", choices=["问题反馈","体验优化","功能建议"])
    fs.add_argument("text")
    fs.add_argument("--image", action="append", default=[])
    fs.add_argument("--page", default="")
    fs.add_argument("--object-type", default="")
    fs.add_argument("--object-id", default="")
    fs.add_argument("--commit", action="store_true")
    cd.add_argument("--url", default="")
    pds = sub.add_parser("project-draft-save")
    pds.add_argument("file", help="项目 JSON（中文模板或 API 字段格式）")
    pds.add_argument("--id")
    pds.add_argument("--rev", type=int)
    pds.add_argument("--key", required=True)
    pds.add_argument("--commit", action="store_true")
    pdp = sub.add_parser("project-draft-publish")
    pdp.add_argument("id")
    pdp.add_argument("--rev", type=int, required=True)
    pdp.add_argument("--key", required=True)
    pdp.add_argument("--commit", action="store_true")
    sub.add_parser("cinema-preview").add_argument("file")
    preview = sub.add_parser("ad-preview")
    preview.add_argument("file", help="投放参数 JSON")
    for op in ("media-upload","media-remove","showcase","ad-place","ad-cancel","publish-confirmed",
               "cinema-save","cinema-withdraw","cinema-like","cinema-promote","cinema-cancel"):
        cmd = sub.add_parser(op)
        cmd.add_argument("--key", required=True)
        cmd.add_argument("--commit", action="store_true")
        if op == "media-upload":
            cmd.add_argument("file")
        if op == "cinema-save":
            cmd.add_argument("--file", help="线上影院内容 JSON")
    sub.add_parser("list").add_argument("query",nargs="?",default="")
    sub.add_parser("show").add_argument("id",type=int)
    for op in ("publish","support","feedback"):
        cmd = sub.add_parser(op)
        cmd.add_argument("--commit",action="store_true")
        cmd.add_argument("--key",required=True)
        if op=="publish":
            cmd.add_argument("file")
        else:
            cmd.add_argument("id",type=int)
        if op=="support":
            cmd.add_argument("amount",type=int)
        if op=="feedback":
            cmd.add_argument("text")
            cmd.add_argument("--machine",action="store_true")
    a = parser.parse_args()
    if a.op in ("connect", "disconnect", "connection-check"):
        os.environ["GALAXY_HARNESS"] = a.harness
        if a.op == "disconnect":
            from credential_store import delete
            delete(credential_target())
            print("已从本机安全凭据存储删除此服务连接")
            return
        if a.op == "connect":
            result = connect_device(a.scope or CONTENT_PRESET, a.expiry_hours, a.max_coins)
            show(connection_status(result, a.scope))
            return
        if any(not re.fullmatch(r"[a-z]+\.[a-z]+", need) for need in a.need):
            raise ValueError("--need 应为 module.action，例如 projects.create")
        objects = {}
        for target in a.object:
            module, separator, object_id = target.partition("=")
            if not separator or module not in ("projects", "cinema") or not object_id:
                raise ValueError("--object 应为 projects=ID 或 cinema=ID")
            objects[module] = object_id
        try:
            result = connection_status(connection_info(), a.need, objects)
        except ConnectionUnavailable:
            result = None
        if result and os.environ.get("GALAXY_ACCOUNT_ID"):
            if str((result.get("user") or {}).get("id")) != os.environ["GALAXY_ACCOUNT_ID"]:
                raise ValueError("当前认证居民与任务指定账号不符，请检查助手账号配置。")
        if result is None or result["missing"]:
            if result:
                print("当前认证居民缺少权限：" + "、".join(result["missing"]), file=sys.stderr, flush=True)
            requested = result["missing"] if result else list(dict.fromkeys(CONTENT_PRESET + a.need))
            result = connection_status(connect_device(requested, 168, None), a.need, objects)
        show(result)
        if result["missing"]:
            sys.exit(2)
        return
    if a.op == "public-read":
        if a.type == "cinema" and not re.fullmatch(r"[a-f0-9-]{36}",a.id):
            raise ValueError("影院内容 ID 格式无效")
        if a.type != "cinema" and not a.id.isdigit():
            raise ValueError("项目或店铺 ID 必须为数字")
        return show(public_api("public/"+a.type+"/"+parse.quote(a.id,safe="")))
    if a.op == "public-market":
        return show(public_api("public/market"))
    if a.op == "cinema-draft":
        doc = dict(op="cinemaSave", type=a.type, title=a.title, summary=a.summary,
                   project=a.project, status="draft")
        if a.type == "article":
            doc.update(body=a.body, images=[])
        elif a.type == "video":
            doc["file"] = a.file_id
        else:
            doc.update(file=a.file_id, url=a.url)
        return show(doc)
    if a.op in ("cinema", "cinema-show"):
        rows = api("cinema")["items"]
        if a.op == "cinema-show":
            item = next((c for c in rows if c["id"] == a.id), None)
            if not item:
                raise ValueError("内容不存在或无权查看")
            return show(item)
        return show([c for c in rows if a.query.lower() in
                     (c["title"] + " " + c.get("summary", "")).lower()])
    if a.op == "cinema-orders":
        return show(api("cinema")["orders"])
    if a.op == "drafts":
        return show(api("drafts")["items"])
    if a.op == "draft-show":
        if a.type == "project":
            item=api("project-drafts/"+a.id)
            item["previewUrl"]=item["url"]
            return show(item)
        item=next((x for x in api("cinema")["items"] if x["id"]==a.id),None)
        if not item:
            raise ValueError("影院草稿不存在或不在当前授权范围")
        item["previewUrl"]=service_root()+"/#live/cinema/"+a.id
        item["editUrl"]=service_root()+"/#live/cinema-edit/"+a.id
        return show(item)
    if a.op == "draft-delete":
        body={"type":a.type,"id":a.id,"key":str(uuid.uuid4()) if not a.key else a.key}
        if not a.commit:
            return show({"预览":body,"尚未提交":True,"说明":"只删除草稿记录，不删除引用素材。"})
        return show(api("drafts/delete",body))
    if a.op == "feedback-list":
        return show(api("feedback")["items"])
    if a.op == "feedback-submit":
        if len(a.image)>5:
            raise ValueError("最多上传 5 张反馈图片")
        if not a.commit:
            for path in a.image:
                local_file(path)
                if Path(path).suffix.lower() not in (".png",".jpg",".jpeg",".webp"):
                    raise ValueError("反馈图片仅支持 PNG/JPEG/WebP")
            return show({"预览":{"category":a.category,"text":a.text,"images":[str(Path(p).name) for p in a.image],"page":a.page,"objectType":a.object_type,"objectId":a.object_id},"尚未提交":True})
        attachments=[]
        for path in a.image:
            content=local_file(path)
            if Path(path).suffix.lower() not in (".png",".jpg",".jpeg",".webp"):
                raise ValueError("反馈图片仅支持 PNG/JPEG/WebP")
            query=parse.urlencode(dict(kind="image",purpose="feedback",title=Path(path).name[:60],key=str(uuid.uuid4())))
            attachments.append(api("media/upload?"+query,binary=content)["id"])
        body={"category":a.category,"text":a.text,"attachments":attachments,"page":a.page,"objectType":a.object_type,"objectId":a.object_id,"key":str(uuid.uuid4())}
        return show(api("feedback",body))
    if a.op == "cinema-preview":
        return show(api("cinema/preview", json.loads(Path(a.file).read_text(encoding="utf-8-sig"))))
    if a.op=="draft":
        if not (a.source or a.text or a.demo):
            parser.error("请提供项目目录、链接或 --text 介绍")
        return show(draft_input(a.source, a.text, a.demo))
    if a.op == "ledger":
        return show(api("ledger" + ("?before=" + str(a.before) if a.before is not None else "")))
    if a.op=="rules":
        return show(api("rules"))
    if a.op in ("media-list","ads","news","opportunities"):
        return show(api({"media-list":"media","ads":"ads","news":"news","opportunities":"opportunities"}[a.op]))
    if a.op == "ad-preview":
        return show(api("ads/preview", json.loads(Path(a.file).read_text(encoding="utf-8-sig"))))
    state = api("state")
    if a.op == "project-draft-save":
        grant = state.get("grant", {})
        wanted = "edit" if a.id else "create"
        if grant.get("version") != 1 or not any(s["module"] == "projects" and wanted in s["actions"] for s in grant.get("scopes", [])):
            raise ValueError("需要 projects."+wanted+" 多权限凭证")
        doc = json.loads(Path(a.file).read_text(encoding="utf-8-sig"))
        data = package(doc) if "项目名称" in doc else doc
        body = {"op":"projectDraftSave","data":data,"key":a.key}
        if a.id:
            body.update(id=a.id,rev=a.rev)
        if not a.commit:
            return show({"预览":body,"尚未提交":True})
        return show(api("action",body))
    if a.op == "project-draft-publish":
        grant = state.get("grant", {})
        if grant.get("version") != 1 or not any(s["module"] == "projects" and "publish" in s["actions"] for s in grant.get("scopes", [])):
            raise ValueError("需要 projects.publish 多权限凭证")
        body = {"op":"projectDraftPublish","id":a.id,"rev":a.rev,"key":a.key}
        if not a.commit:
            return show({"预览":body,"尚未提交":True})
        return show(api("action",body))
    if a.op in ("media-upload","media-remove","showcase","ad-place","ad-cancel","publish-confirmed",
                "cinema-save","cinema-withdraw","cinema-like","cinema-promote","cinema-cancel"):
        return exact_action(a, state)
    people = {u["id"]:u for u in state["people"]}
    def item(p):
        u=people[p["owner"]]
        return dict(id=p["id"], name=p["name"], shop=u["shop"]["name"], author=u["name"],
                    stage=TYPES[p["s"]], version=p["version"], rev=p["rev"])
    if a.op=="list":
        return show([item(p) for p in state["projects"] if a.query.lower() in str(item(p)).lower()])
    if a.op=="publish":
        doc=json.loads(Path(a.file).read_text(encoding="utf-8-sig"))
        a.id=doc.get("项目编号")
    p=next((p for p in state["projects"] if p["id"]==a.id),None)
    if a.id is not None and not p:
        raise ValueError("未找到指定项目")
    if a.op=="show":
        return show(dict(info=item(p), project=p, balance=state["self"]["coins"], grant=state["grant"]))
    g=state["grant"]
    if g["op"]!=a.op or g["p"]!=a.id or (a.op=="support" and g["v"]!=a.amount):
        raise ValueError("与授权的操作、目标或金额不符")
    body=dict(op=a.op, p=a.id, key=a.key)
    if p:
        body["rev"]=g["rev"]
    if a.op=="publish":
        body.update(package(doc))
    if a.op=="feedback":
        body.update(text=a.text,machine=a.machine)
    if a.op=="support":
        body.update(v=a.amount,stage=g["stage"])
        if not state["used"] and a.amount not in p["terms"]["options"]:
            raise ValueError(p["terms"]["reason"] or "超出额度")
    if not a.commit:
        return show({"预览":body, "目标":item(p) if p else "新建", "尚未提交":True})
    result=api("action",body)
    result["url"]=service_root()+"/#live/project/"+str(result["p"])
    show(result)


if __name__=="__main__":
    try:
        main()
    except error.HTTPError as e:
        sys.exit("请求失败 "+str(e.code)+" "+e.read().decode(errors="replace")[:250])
    except (ValueError, OSError, KeyError, TypeError, RuntimeError) as e:
        sys.exit("请检查输入或网络 "+str(e))
