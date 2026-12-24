import base64
import hashlib
import json
from pathlib import Path

root = Path(__file__).resolve().parents[1]
loader = (root / 'assets-loader.js').read_text(encoding='utf8')
pins = json.loads(next(line[len('const pins='):] for line in loader.splitlines() if line.startswith('const pins=')))
parts = []
for name, digest, size in pins:
    data = (root / 'web' / name).read_bytes()
    if len(data) != size or hashlib.sha256(data).hexdigest() != digest:
        raise SystemExit('资源校验失败：' + name)
    parts.append(base64.b64encode(data).decode('ascii'))
print('.'.join(parts), end='')
