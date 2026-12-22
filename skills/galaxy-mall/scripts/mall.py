"""银河商业街本地草稿与受托操作客户端。"""
import argparse
import json
import os
import re
import sys
from pathlib import Path
from urllib import request, error, parse

TYPES = ["可体验", "制作中", "灵感众筹"]
CATS = ["效率工具", "创意设计", "内容创作", "趣味游戏"]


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


class NoRedirect(request.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        raise ValueError("拒绝转发凭证，请检查服务地址")


def api(path, data=None):
    root = os.environ.get("GALAXY_URL","").rstrip("/")
    url = parse.urlsplit(root)
    if not url.hostname or url.username or url.password or url.path or url.query or url.fragment or not (
        url.scheme == "https" or url.scheme == "http" and url.hostname in ("127.0.0.1","localhost")
    ):
        raise ValueError("GALAXY_URL 应为助手页显示的根地址")
    token = os.environ.get("GALAXY_TOKEN","")
    if not re.fullmatch("[0-9a-f]{64}",token):
        raise ValueError("请在本机设置 GALAXY_TOKEN")
    req = request.Request(root+"/api/"+path, data=json.dumps(data, ensure_ascii=False).encode() if data else None,
                          headers={"Authorization":"Bearer "+token, "Content-Type":"application/json"})
    with request.build_opener(NoRedirect()).open(req,timeout=15) as res:
        return json.load(res)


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
    return a


def main():
    parser = argparse.ArgumentParser()
    sub = parser.add_subparsers(dest="op",required=True)
    sub.add_parser("draft").add_argument("folder")
    sub.add_parser("rules")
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
    if a.op=="draft":
        return show(draft(a.folder))
    if a.op=="rules":
        return show(api("rules"))
    state = api("state")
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
    result["url"]=os.environ["GALAXY_URL"].rstrip("/")+"/#live/project/"+str(result["p"])
    show(result)


if __name__=="__main__":
    try:
        main()
    except error.HTTPError as e:
        sys.exit("请求失败 "+str(e.code)+" "+e.read().decode(errors="replace")[:250])
    except (ValueError, OSError, KeyError, TypeError) as e:
        sys.exit("请检查输入或网络 "+str(e))
