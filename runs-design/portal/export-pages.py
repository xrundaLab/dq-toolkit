"""Materialize a prepared xRunS portal as a static GitHub project site."""
import argparse
import json
import re
import shutil
from urllib.parse import unquote, urlsplit
from pathlib import Path

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('preview', type=Path)
parser.add_argument('output', type=Path)
parser.add_argument('--base', default='/dq-toolkit')
args = parser.parse_args()
base = args.base
if not re.fullmatch(r'/[\w-]+', base):
    parser.error('Expected a single project path such as /dq-toolkit')
source, output = args.preview.resolve(), args.output.resolve()
if not source.is_dir() or output == source or source in output.parents or output.exists():
    parser.error('Use an existing preview and a new output directory outside it')

sections = ('antd', 'x', 'mobile', 'pro-components', 'pro-patterns')
mounts = (*sections, 'design', 'assets', 'catalog', 'markdown.html')
# Rooted mount literals in static markup, styles, and client router/chunk manifests.
rooted = re.compile(r'''(?<=["'`(])/(?:''' + '|'.join(map(re.escape, mounts)) + r''')(?=[/"'?#`)])''')
home = re.compile(r'''(href=["'])/(?=["'#])''')
shell = f'<link rel="stylesheet" href="{base}/assets/mirror-shell.css"><script defer src="{base}/assets/mirror-shell.js" data-base="{base}"></script>'
def copy_tree(folder, relative=Path()):
    for entry in folder.iterdir():
        path = relative / entry.name
        dest = output / path
        if entry.name == 'CNAME':
            continue
        if entry.is_dir():
            dest.mkdir(parents=True, exist_ok=True)
            copy_tree(entry, path)
            continue
        if entry.suffix not in ('.html', '.css', '.js', '.json'):
            shutil.copyfile(entry, dest)
            continue
        content = entry.read_text()
        content = rooted.sub(lambda m: base + m[0], content)
        if entry.suffix == '.html':
            content = home.sub(lambda m: m[1] + base + '/', content)
            if path.parts[0] in sections and not any(p in ('~demo','~demos','_demos') for p in path.parts):
                content = content.replace('</head>', shell + '</head>', 1)
        # The official-doc link computes a pathname relative to the mirror.
        if entry.suffix == '.js' and path.parts[0] in ('antd', 'x'):
            regex = r'/^\/' + path.parts[0] + r'(?=\/)'
            content = content.replace(regex, r'/^' + re.escape(base).replace('/', r'\/') + r'\/' + path.parts[0] + r'(?=\/)')
        dest.write_text(content)

output.mkdir(parents=True)
copy_tree(source)
(output / '.nojekyll').touch()
rows = json.loads((output / 'assets/catalog.json').read_text())
for row in rows:
    url = unquote(urlsplit(row['href']).path)
    if not url.startswith(base + '/'):
        raise ValueError(row['href'])
    target = output / url[len(base)+1:]
    if not (target.is_file() or (target/'index.html').is_file() or target.with_suffix('.html').is_file()):
        raise FileNotFoundError(url)
print(f'{len(rows)} catalog entries resolved under {base}/')
