"""Resolve a local design source and query its generated theme and catalog."""
import argparse
import json
from pathlib import Path

skill = Path(__file__).resolve().parents[1]
snapshot = skill / 'references/runs-design'
default = snapshot if snapshot.is_dir() else skill.parents[1] / 'runs-design'
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('query', nargs='?')
parser.add_argument('--root', type=Path, default=default)
parser.add_argument('--source', choices=['antd', 'x', 'mobile', 'pro-components', 'pro-patterns', 'runs'])
parser.add_argument('--limit', type=int, default=8)
parser.add_argument('--token')
parser.add_argument('--component')
args = parser.parse_args()
root = args.root.resolve()


def read(path):
    try:
        return json.loads(path.read_text(encoding='utf-8'))
    except (OSError, ValueError) as error:
        parser.error(str(error))


tokens = read(root / 'tokens.json')
theme = read(root / 'effective-theme.json')
result = dict(root=str(root), version=tokens['version'], status=tokens['status'],
              versions=theme['versions'], logo=str(root / 'site/logo.svg'))
metadata = root / 'snapshot.json'
if metadata.exists():
    result['snapshot'] = read(metadata)
if args.component or args.token:
    if args.source not in (None, 'antd', 'x'):
        parser.error('Only antd and X have component snapshots. Check the target platform separately.')
    library = '@ant-design/x' if args.source == 'x' else 'antd'
    effective = theme['productivity']
    if args.component:
        components = effective['components'][library]
        if args.component not in components:
            parser.error(f'No snapshot for {library} {args.component}')
        result['componentTokens'] = components[args.component]
    if args.token:
        values = result.get('componentTokens', {})
        entry = values.get(args.token, effective['global'][library].get(args.token))
        if entry is None:
            parser.error(f'Unknown token {args.token} in {library}')
        result['token'] = {args.token: entry}
        result.pop('componentTokens', None)
if args.query:
    if args.limit < 1:
        parser.error('--limit must be positive')
    catalog = root / 'preview/assets/catalog.json'
    if not catalog.exists():
        parser.error('Missing portal index. Use the packaged skill or build the portal per PREVIEW.md.')
    query = args.query.casefold()
    matches = []
    for row in read(catalog):
        if args.source and row['source'] != args.source:
            continue
        terms = [row['title'], row['trace'], row['href']]
        if row['source'] == 'runs':
            terms.append('润思自有规范 xRunS')
        if query in ' '.join(terms).casefold():
            matches.append(row)
    matches.sort(key=lambda row: (query not in row['title'].casefold(),
                                  row['kind'] != 'component', '/en-US/' in row['href'],
                                  row['locale'] != '中文' and '/zh/' not in row['href']))
    result['count'] = len(matches)
    result['matches'] = []
    for row in matches[:args.limit]:
        href = row['href'].removeprefix('/dq-toolkit/')
        url = 'https://xrundalab.github.io/dq-toolkit/' + href.lstrip('/')
        result['matches'].append(dict(row, href=url))
print(json.dumps(result, ensure_ascii=False, indent=2))
