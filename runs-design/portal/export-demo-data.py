"""Capture fixed read-only example responses from the local Pro demo server."""
import argparse
import json
import re
from pathlib import Path
from urllib.request import urlopen

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('pro_source', type=Path)
parser.add_argument('site', type=Path)
parser.add_argument('--port', type=int, required=True)
args = parser.parse_args()
files = list((args.pro_source/'mock').glob('*.ts')) + list((args.pro_source/'src/pages').rglob('_mock.ts'))
routes = set()
for file in files:
    routes.update(re.findall(r"""^\s*['"](?:GET\s+)?(/api/[\w/-]+)['"]\s*:""", file.read_text(), re.M))
for route in sorted(routes):
    if re.fullmatch(r'/api/\d+', route) or route.endswith('/captcha'):
        continue
    with urlopen(f'http://127.0.0.1:{args.port}/pro-patterns{route}', timeout=20) as response:
        data = json.load(response)
    dest = args.site / route.lstrip('/')
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_text(json.dumps(data, ensure_ascii=False))
    print(route)
