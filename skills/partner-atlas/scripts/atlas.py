#!/usr/bin/env python3
"""Partner Atlas WorkBuddy client. Credentials are never accepted in argv."""
import argparse
import json
import os
import platform
import sys
import time
import uuid
import webbrowser
from pathlib import Path
from urllib import error, parse, request

from credential_store import available, delete, load, store

API = "/api/atlas/v1"
SCOPES = {"atlas.read": "read", "atlas.draft.create": "draft.create"}


def service_root(value=None):
    root = (value or os.environ.get("PARTNER_ATLAS_URL") or "http://127.0.0.1:3030").rstrip("/")
    parts = parse.urlsplit(root)
    if (not parts.hostname or parts.username or parts.password or parts.path or parts.query or parts.fragment
            or not (parts.scheme == "https" or parts.scheme == "http" and parts.hostname in ("127.0.0.1", "localhost", "::1"))):
        raise ValueError("PARTNER_ATLAS_URL 必须是 HTTPS 根地址或 localhost/127.0.0.1 HTTP 根地址")
    return root


def credential_target(root, harness):
    return root + "/" + harness


def send(root, method, path, body=None, token=None):
    headers = {"Accept": "application/json"}
    data = None
    if body is not None:
        headers["Content-Type"] = "application/json"
        data = json.dumps(body, ensure_ascii=False).encode()
    if token:
        headers["Authorization"] = "Bearer " + token
    req = request.Request(root + path, data=data, headers=headers, method=method)
    try:
        with request.build_opener().open(req, timeout=20) as response:
            return json.load(response)
    except error.HTTPError as exc:
        try:
            details = json.load(exc)
            message = details.get("error", "request failed")
        except Exception:
            message = "request failed"
        raise ValueError(f"伙伴星图返回 HTTP {exc.code}: {message}") from None
    except (error.URLError, TimeoutError):
        raise ValueError("无法连接伙伴星图本地服务；请先启动服务并检查 PARTNER_ATLAS_URL") from None


def stored(root, harness):
    raw = load(credential_target(root, harness))
    if not raw:
        return None
    try:
        credential = json.loads(raw)
    except json.JSONDecodeError:
        return None
    return credential if isinstance(credential, dict) and credential.get("access_token") else None


def require_connection(root, harness, required):
    credential = stored(root, harness)
    if not credential:
        raise ValueError("尚无本机连接；运行 connect --harness " + harness)
    connection = send(root, "GET", API + "/connection", token=credential["access_token"])
    available_scopes = {s["module"] + "." + action for s in connection.get("scopes", []) for action in s.get("actions", [])}
    missing = sorted(set(required) - available_scopes)
    if missing:
        raise ValueError("现有授权缺少 " + ", ".join(missing) + "；请用 connect 重新授权")
    return credential


def connect(root, harness):
    if not available():
        raise ValueError("WorkBuddy Skill 当前只支持 macOS Keychain；凭证未写入")
    scopes = [{"module": "atlas", "actions": ["read", "draft.create"], "range": "own"}]
    device = send(root, "POST", API + "/device/request", {"harness": harness, "activate": True,
                 "scopes": scopes, "credential_ttl_ms": 1800000})
    if not webbrowser.open(device["verification_uri"]):
        raise ValueError("无法自动打开本机授权页；请从伙伴星图网页重新发起连接")
    print("授权页已打开。请核对宿主和 scope 并批准；凭证不会显示在终端。")
    deadline = time.monotonic() + int(device.get("expires_in", 600))
    exchanged = None
    while time.monotonic() < deadline:
        result = send(root, "POST", API + "/device/poll", {"device_code": device["device_code"], "client_proof": device["client_proof"]})
        if result.get("status") == "pending":
            time.sleep(max(1, min(int(result.get("interval", device.get("interval", 2))), 5)))
            continue
        exchanged = result
        break
    if not exchanged:
        raise ValueError("授权等待超时；重新运行 connect 发起新的设备请求")
    token = exchanged["access_token"]
    try:
        send(root, "POST", API + "/device/activate", {}, token=token)
        connection = send(root, "GET", API + "/connection", token=token)
        credential = {"access_token": token, "expires_at": connection["expires_at"], "scopes": connection["scopes"]}
        store(credential_target(root, harness), json.dumps(credential))
        print("授权连接已验证并保存到 macOS Keychain：" + connection["user"]["display_name"])
    except Exception:
        try:
            send(root, "POST", API + "/revoke", {}, token=token)
        except Exception:
            pass
        raise


def load_draft(path):
    payload = json.loads(Path(path).read_text(encoding="utf-8"))
    if payload.get("schema") != "partner-atlas.draft.v1":
        raise ValueError("草稿 schema 必须为 partner-atlas.draft.v1")
    payload.setdefault("request_key", str(uuid.uuid4()))
    if payload.get("private_note"):
        payload["private_note"]["visibility"] = "private"
    return payload


def main():
    parser = argparse.ArgumentParser(description="伙伴星图 WorkBuddy Skill")
    parser.add_argument("--url", default=None, help="HTTPS or local service root")
    subs = parser.add_subparsers(dest="op", required=True)
    for name in ("connect", "connection-check", "disconnect", "revoke", "workspace", "customers", "customer", "opportunities", "opportunity", "projects", "project", "tasks", "draft"):
        sub = subs.add_parser(name)
        sub.add_argument("--harness", default=os.environ.get("PARTNER_ATLAS_HARNESS", "WorkBuddy"))
    check = next(a for a in parser._subparsers._group_actions[0].choices.values() if a.prog.endswith("connection-check"))
    check.add_argument("--need", action="append", choices=sorted(SCOPES), default=[])
    customers = next(a for a in parser._subparsers._group_actions[0].choices.values() if a.prog.endswith("customers"))
    customers.add_argument("--q", default="")
    customer = next(a for a in parser._subparsers._group_actions[0].choices.values() if a.prog.endswith("customer"))
    customer.add_argument("id")
    for resource in ("opportunity", "project"):
        parser._subparsers._group_actions[0].choices[resource].add_argument("id")
    for resource in ("opportunities", "projects"):
        parser._subparsers._group_actions[0].choices[resource].add_argument("--q", default="")
    tasks = next(a for a in parser._subparsers._group_actions[0].choices.values() if a.prog.endswith("tasks"))
    tasks.add_argument("--view", choices=["personal", "team"], default="personal")
    draft = next(a for a in parser._subparsers._group_actions[0].choices.values() if a.prog.endswith("draft"))
    draft.add_argument("--file", required=True)
    args = parser.parse_args()
    root = service_root(args.url)
    try:
        if args.op == "connect":
            connect(root, args.harness)
            return
        if args.op == "disconnect":
            delete(credential_target(root, args.harness))
            print("本机 Keychain 条目已删除；服务端凭证仍有效，需另行使用 revoke 撤权。")
            return
        if args.op == "revoke":
            credential = require_connection(root, args.harness, [])
            send(root, "POST", API + "/revoke", {}, token=credential["access_token"])
            delete(credential_target(root, args.harness))
            print("服务端已撤销此凭证，本机 Keychain 条目已删除。")
            return
        if args.op == "connection-check":
            credential = require_connection(root, args.harness, args.need)
            connection = send(root, "GET", API + "/connection", token=credential["access_token"])
            print(json.dumps({"connected": True, "harness": args.harness, "expires_at": connection["expires_at"],
                              "scopes": connection["scopes"], "user": connection["user"]["display_name"]}, ensure_ascii=False))
            return
        if args.op == "workspace":
            credential = require_connection(root, args.harness, ["atlas.read"])
            output = send(root, "GET", API + "/workspace", token=credential["access_token"])
        elif args.op == "customers":
            credential = require_connection(root, args.harness, ["atlas.read"])
            query = parse.urlencode({"q": args.q})
            output = send(root, "GET", API + "/customers?" + query, token=credential["access_token"])
        elif args.op == "customer":
            credential = require_connection(root, args.harness, ["atlas.read"])
            output = send(root, "GET", API + "/customers/" + parse.quote(args.id, safe=""), token=credential["access_token"])
        elif args.op in ("opportunities", "projects"):
            credential = require_connection(root, args.harness, ["atlas.read"])
            query = parse.urlencode({"q": args.q})
            output = send(root, "GET", API + "/" + args.op + "?" + query, token=credential["access_token"])
        elif args.op in ("opportunity", "project"):
            credential = require_connection(root, args.harness, ["atlas.read"])
            output = send(root, "GET", API + "/" + args.op + "s/" + parse.quote(args.id, safe=""), token=credential["access_token"])
        elif args.op == "tasks":
            credential = require_connection(root, args.harness, ["atlas.read"])
            output = send(root, "GET", API + "/tasks?view=" + args.view, token=credential["access_token"])
        elif args.op == "draft":
            credential = require_connection(root, args.harness, ["atlas.draft.create"])
            output = send(root, "POST", API + "/drafts", load_draft(args.file), token=credential["access_token"])
        else:
            raise ValueError("unknown operation")
        print(json.dumps(output, ensure_ascii=False, indent=2))
    except (ValueError, OSError, json.JSONDecodeError) as exc:
        print(str(exc), file=sys.stderr)
        sys.exit(2)


if __name__ == "__main__":
    main()
