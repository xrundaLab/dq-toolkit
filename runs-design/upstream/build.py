"""Build one pinned upstream mirror. Use the toolchain in PREVIEW.md."""
import argparse
import json
import os
from pathlib import Path
import subprocess

root=Path(__file__).resolve().parent
manifest=json.loads((root/'mirrors.json').read_text())
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('mirror',choices=manifest)
parser.add_argument('--workspace',required=True,type=Path)
args=parser.parse_args()
m=manifest[args.mirror]
workspace=args.workspace.resolve()
source=workspace/'sources'/m['repo']
mount=workspace/'mirrors'/args.mirror
if mount.exists() or mount.is_symlink() or source.exists():
    parser.error('Output or source checkout already exists; use a fresh workspace for this mirror')
source.mkdir(parents=True)
mount.parent.mkdir(parents=True,exist_ok=True)
def run(command, cwd=source, env=None):
    subprocess.run(command,cwd=cwd,env=env,check=True)
run(['git','init','--quiet'])
run(['git','remote','add','origin','https://github.com/ant-design/'+m['repo']+'.git'])
run(['git','fetch','--depth','1','origin',m['commit']])
run(['git','checkout','--quiet','--detach','FETCH_HEAD'])
for name in m['patches']:
    patch=root/'patches'/name
    run(['git','apply','--check',str(patch)])
    run(['git','apply',str(patch)])
env=dict(os.environ)
for key in ('GITHUB_TOKEN','GH_TOKEN','GITHUB_ACCESS_TOKEN'):
    env.pop(key,None)
env.setdefault('NODE_OPTIONS','--max_old_space_size=4096')
run(m['install'],source/m['cwd'],env)
run(m['build'],source/m['cwd'],env)
artifact=source/m['output']
if not (artifact/'index.html').is_file():
    raise FileNotFoundError(artifact/'index.html')
mount.symlink_to(artifact,target_is_directory=True)
print(mount)
