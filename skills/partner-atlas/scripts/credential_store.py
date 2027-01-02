"""Small macOS Keychain adapter for the Partner Atlas WorkBuddy Skill."""
import platform
import shutil
import subprocess
import tempfile
from pathlib import Path


def available():
    return platform.system() == "Darwin" and bool(shutil.which("swift"))


def _run(operation, target, secret=""):
    source = r'''import Foundation
import Security
let target = CommandLine.arguments[2]
let service = "PartnerAtlas.Skill." + target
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
    with tempfile.TemporaryDirectory(prefix="partner-atlas-keychain-") as temp:
        path = Path(temp) / "store.swift"
        path.write_text(source, encoding="utf-8")
        result = subprocess.run(["swift", str(path), operation, target], input=secret.encode() if secret else None,
                                stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, check=True, timeout=30)
        return result.stdout.decode()


def store(target, secret):
    if not available():
        raise RuntimeError("此最小 Skill 需要 macOS Keychain 与 Swift；未保存凭证")
    _run("set", target, secret)


def load(target):
    if not available():
        raise RuntimeError("此最小 Skill 需要 macOS Keychain 与 Swift")
    return _run("get", target)


def delete(target):
    if not available():
        raise RuntimeError("此最小 Skill 需要 macOS Keychain 与 Swift")
    _run("delete", target)
