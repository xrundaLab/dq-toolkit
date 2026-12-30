"""Protected per-user credential store adapters. No credential is accepted in argv."""
import ctypes
import os
import platform
import subprocess
import tempfile
from pathlib import Path


def _mac(op, target, secret=""):
    source = r'''import Foundation
import Security
let target = CommandLine.arguments[2]
let service = "GalaxyMall.Skill." + target
let account = NSUserName()
let query: [String: Any] = [kSecClass as String: kSecClassGenericPassword, kSecAttrService as String: service, kSecAttrAccount as String: account]
if CommandLine.arguments[1] == "get" {
 var q = query; q[kSecReturnData as String] = true; q[kSecMatchLimit as String] = kSecMatchLimitOne
 var item: CFTypeRef?; let s = SecItemCopyMatching(q as CFDictionary, &item)
 if s == errSecSuccess, let data = item as? Data { FileHandle.standardOutput.write(data) } else if s != errSecItemNotFound { exit(3) }
} else if CommandLine.arguments[1] == "delete" { SecItemDelete(query as CFDictionary) }
else {
 let data = FileHandle.standardInput.readDataToEndOfFile()
 var attrs = query; attrs[kSecValueData as String] = data; attrs[kSecAttrAccessible as String] = kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly
 let s = SecItemAdd(attrs as CFDictionary, nil)
 if s == errSecDuplicateItem { let update = [kSecValueData as String: data]; if SecItemUpdate(query as CFDictionary, update as CFDictionary) != errSecSuccess { exit(4) } }
 else if s != errSecSuccess { exit(5) }
}'''
    with tempfile.TemporaryDirectory(prefix="gm-credential-") as d:
        path = Path(d) / "store.swift"
        path.write_text(source)
        return subprocess.run(["swift", str(path), op, target], input=secret.encode() if secret else None,
                              stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, check=True, timeout=30).stdout.decode()


def _windows(op, target, secret=""):
    class CREDENTIALW(ctypes.Structure):
        _fields_ = [("Flags", ctypes.c_uint32), ("Type", ctypes.c_uint32), ("TargetName", ctypes.c_wchar_p),
                    ("Comment", ctypes.c_wchar_p), ("LastWritten", ctypes.c_uint64), ("CredentialBlobSize", ctypes.c_uint32),
                    ("CredentialBlob", ctypes.POINTER(ctypes.c_ubyte)), ("Persist", ctypes.c_uint32),
                    ("AttributeCount", ctypes.c_uint32), ("Attributes", ctypes.c_void_p), ("TargetAlias", ctypes.c_wchar_p), ("UserName", ctypes.c_wchar_p)]
    api = ctypes.WinDLL("Advapi32.dll", use_last_error=True)
    api.CredReadW.argtypes = [ctypes.c_wchar_p, ctypes.c_uint32, ctypes.c_uint32, ctypes.POINTER(ctypes.POINTER(CREDENTIALW))]
    api.CredReadW.restype = ctypes.c_int
    api.CredWriteW.argtypes = [ctypes.POINTER(CREDENTIALW), ctypes.c_uint32]
    api.CredWriteW.restype = ctypes.c_int
    api.CredDeleteW.argtypes = [ctypes.c_wchar_p, ctypes.c_uint32, ctypes.c_uint32]
    api.CredDeleteW.restype = ctypes.c_int
    api.CredFree.argtypes = [ctypes.c_void_p]
    key = "GalaxyMall.Skill/" + target
    if op == "get":
        ptr = ctypes.POINTER(CREDENTIALW)()
        if not api.CredReadW(key, 1, 0, ctypes.byref(ptr)):
            if ctypes.get_last_error() == 1168: return ""
            raise OSError(ctypes.get_last_error(), "Credential Manager read failed")
        try: return ctypes.string_at(ptr.contents.CredentialBlob, ptr.contents.CredentialBlobSize).decode()
        finally: api.CredFree(ptr)
    if op == "delete":
        api.CredDeleteW(key, 1, 0); return ""
    blob = secret.encode(); buf = (ctypes.c_ubyte * len(blob)).from_buffer_copy(blob)
    cred = CREDENTIALW(0, 1, key, "Galaxy Mall Skill credential", 0, len(blob), buf, 2, 0, None, None, "Galaxy Mall")
    if not api.CredWriteW(ctypes.byref(cred), 0): raise OSError(ctypes.get_last_error(), "Credential Manager write failed")
    return ""


def available():
    return platform.system() in ("Darwin", "Windows") or (platform.system() == "Linux" and bool(__import__('shutil').which('secret-tool')))


def store(service, secret):
    system = platform.system()
    if system == "Darwin": return _mac("set", service, secret)
    if system == "Windows": return _windows("set", service, secret)
    if system == "Linux":
        subprocess.run(["secret-tool", "store", "--label=Galaxy Mall Skill credential", "service", "galaxy-mall", "target", service], input=secret.encode(), stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=True, timeout=15)
        return
    raise RuntimeError("当前宿主没有可验证的系统安全凭据存储；只支持会话内连接")


def load(service):
    system = platform.system()
    if system == "Darwin": return _mac("get", service)
    if system == "Windows": return _windows("get", service)
    if system == "Linux":
        p = subprocess.run(["secret-tool", "lookup", "service", "galaxy-mall", "target", service],
                           stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=15)
        if p.returncode == 1 and not p.stdout and not p.stderr:
            return ""
        p.check_returncode()
        return p.stdout.decode().strip()
    return ""


def delete(service):
    system = platform.system()
    if system == "Darwin": return _mac("delete", service)
    if system == "Windows": return _windows("delete", service)
    if system == "Linux": return subprocess.run(["secret-tool", "clear", "service", "galaxy-mall", "target", service], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=False, timeout=15)
