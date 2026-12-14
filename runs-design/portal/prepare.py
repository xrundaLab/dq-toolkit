"""Assemble an isolated local xRunS preview from separately built static mirrors."""
import argparse
from pathlib import Path
import shutil
import subprocess
import sys

root=Path(__file__).resolve().parent.parent
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('--mirrors',required=True,type=Path,help='Directory containing all five mirror outputs')
parser.add_argument('--output',type=Path,default=root/'preview')
args=parser.parse_args()
out=args.output.resolve()
names=('antd','x','pro-components','mobile','pro-patterns')
mounts={slug:(args.mirrors/slug).resolve() for slug in names}
mounts['design']=root/'dist'
for slug, path in mounts.items():
    if not (path/'index.html').is_file():
        parser.error(f'Missing {slug}: {path}/index.html')
out.mkdir(parents=True,exist_ok=True)
for slug, target in mounts.items():
    link=out/slug
    if link.is_symlink() and link.resolve()==target:
        continue
    if link.exists() or link.is_symlink():
        parser.error(f'Mount already exists: {link}; use a new --output directory')
    link.symlink_to(target, target_is_directory=True)
subprocess.run([sys.executable,str(root/'build_site.py')],check=True)
shutil.copyfile(root/'docs/markdown.html',out/'markdown.html')
(out/'assets').mkdir(exist_ok=True)
notice_root=out/'assets/upstream-licenses'
notice_root.mkdir(exist_ok=True)
for notice in (root/'upstream/licenses').glob('*.txt'):
    shutil.copyfile(notice,notice_root/notice.name)
for asset in ('tokens.json','effective-theme.json'):
    shutil.copyfile(root/asset,out/'assets'/asset)
subprocess.run([sys.executable,str(root/'portal/build.py'),'--output',str(out)],check=True)
print(f'Assembled local preview in {out}')
