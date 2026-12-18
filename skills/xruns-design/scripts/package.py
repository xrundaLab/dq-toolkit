"""Run from dq-toolkit after assembling the portal. Output an installable ZIP."""
import argparse
import json
import subprocess
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile

skill = Path(__file__).resolve().parents[1]
repo = skill.parents[1]
root = repo / 'runs-design'
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('output', type=Path)
args = parser.parse_args()
catalog = root / 'preview/assets/catalog.json'
if not catalog.is_file():
    parser.error('Assemble the portal per runs-design/PREVIEW.md first')
rows = json.loads(catalog.read_text(encoding='utf-8'))
if not {'antd', 'mobile', 'x', 'pro-patterns', 'pro-components', 'runs'} <= {r['source'] for r in rows}:
    parser.error('Incomplete catalog')
if subprocess.check_output(['git', 'status', '--porcelain', '--', 'runs-design'], cwd=repo):
    parser.error('Use a clean runs-design checkout to identify the snapshot')
revision = subprocess.check_output(['git', 'rev-parse', 'HEAD'], cwd=repo, text=True).strip()
prefix = 'xruns-design/references/runs-design/'
patterns = ['*.md', 'patterns/*.md', 'tokens.json', 'effective-theme.json', 'site/logo.svg',
            'site/catalog.mjs', 'site/examples.jsx', 'site/demos/*.jsx', 'upstream/licenses/*.txt',
            'upstream/mirrors.json', 'preview/assets/catalog.json']
with ZipFile(args.output, 'x', compression=ZIP_DEFLATED) as archive:
    for name in ['SKILL.md', 'agents/openai.yaml', 'scripts/design.py', 'references/ppt.md']:
        archive.write(skill / name, 'xruns-design/' + name)
    for pattern in patterns:
        for path in sorted(root.glob(pattern)):
            archive.write(path, prefix + path.relative_to(root).as_posix())
    archive.writestr(prefix + 'snapshot.json', json.dumps(dict(commit=revision, entries=len(rows))))
print(args.output, revision, len(rows))
