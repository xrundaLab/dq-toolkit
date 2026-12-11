import argparse,csv,re
from collections import Counter
from pathlib import Path
from urllib.parse import urlsplit

parser=argparse.ArgumentParser()
parser.add_argument('inventory',type=Path)
parser.add_argument('upstream',type=Path)
parser.add_argument('destination',type=Path)
args=parser.parse_args()
pattern={
    '麦克风/语音':r'getUserMedia|SpeechRecognition|speechSynthesis|MediaRecorder',
    '通知权限':r'Notification\s*\.\s*requestPermission|serviceWorker\s*\.\s*register',
    '文件/剪贴板':r'\bshowOpenFilePicker|\bshowSaveFilePicker|navigator\.clipboard|new\s+FileReader|\bfileReader\b',
    '地图/地理':r'geolocation|mapbox-gl|maplibre-gl|world-atlas',
    '远端/请求':r'\b(?:fetch|XRequest|axios(?:\.[a-z]+)?|EventSource|WebSocket)\s*\(',
    '媒体播放':r'<(?:audio|video)\b|new\s+Audio\(',
}
flags=set()
for r in csv.DictReader(args.inventory.open(encoding='utf-8-sig')):
    if r['kind']!='demo_reference' or not r['resolved_path']:
        continue
    key=(r['upstream'],r['resolved_path'],r['source_url'])
    flags.add(key)
counts=Counter()
checked=0
with args.destination.open('w',encoding='utf-8-sig',newline='') as output:
    w=csv.writer(output); w.writerow(['上游','Demo 源路径','识别到的运行条件','源码 URL 中的主机','状态','锁定源码'])
    for upstream,path,source_url in sorted(flags):
        file=args.upstream/upstream/path
        if not file.is_file():
            w.writerow([upstream,path,'源码缺失','','人工核对',source_url])
            continue
        checked+=1
        src=file.read_text(encoding='utf-8',errors='replace')
        types=[name for name,p in pattern.items() if re.search(p,src,re.I)]
        if not types: continue
        hosts=sorted({urlsplit(value).netloc for value in re.findall(r'https?://[^\s\x22\x27<>\x60]+',src) if urlsplit(value).netloc})
        for t in types: counts[t]+=1
        w.writerow([upstream,path,'；'.join(types),'；'.join(hosts),'条件候选，可能含内联模拟或文档文本，未据此判失败',source_url])
print('unique source demos:',checked,'condition classifications:',dict(counts))
