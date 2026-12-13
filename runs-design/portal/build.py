import argparse
from collections import defaultdict
import csv
from html import escape, unescape
import json
from pathlib import Path
import re
from shutil import copyfile
from urllib.parse import quote

root=Path(__file__).resolve().parent.parent
parser=argparse.ArgumentParser()
parser.add_argument('--output',type=Path,default=root/'preview')
parser.add_argument('--audit',type=Path,default=root/'acceptance/indexes')
args=parser.parse_args()
out=args.output
templates=root/'portal/templates'
labels={'antd':'Web 组件','x':'AI 组件与交互','runs':'润思自有规范','mobile':'移动 Web 组件','pro-components':'复合组件','pro-patterns':'中后台业务页面'}
kinds={'component':'组件目录','design':'设计规范','guide':'指南与参考','standalone-demo':'独立 Demo','embedded-demo':'页面内 Demo','runs':'润思规范与案例','pattern':'业务页面','demo-source':'文档内 Demo 源码'}
def read(name):
    with (args.audit/name).open(encoding='utf-8-sig',newline='') as f: return list(csv.DictReader(f))
def url(slug,path):
    return '/' + slug + '/' + quote(path.removesuffix('index.html'),safe='/~')
def title_for(file, fallback):
    content=file.read_text(encoding='utf-8')
    match=re.search(r'<title[^>]*>(.*?)</title>',content,re.S)
    return re.sub(r'\s+[-|·]\s+(?:Ant Design(?: Mobile| X)?|ProComponents).*$', '', unescape(match[1])).strip() if match else fallback
def add(source,kind,title,href,trace,locale=''):
    rows.append(dict(source=source,kind=kind,title=title,href=href,trace=trace,locale=locale))
rows=[]
paths=read('单主题静态路径对账.csv')
demos=read('单主题嵌入 Demo 对账.csv')
assert len(paths)==3212 and all(r['status']=='both' for r in paths)
assert len(demos)==2313 and all(r['status']=='both' for r in demos)
for record in paths:
    slug,path,kind=(record[k] for k in ('mirror','path','category'))
    file=out/slug/path
    if not file.is_file(): raise FileNotFoundError(file)
    if kind=='other': kind='guide'
    locale='中文' if path.split('/')[-2:-1] and path.split('/')[-2].endswith('-cn') else ''
    label=path.removesuffix('/index.html').split('/')[-1]
    if kind!='standalone-demo': label=title_for(file,label)
    add(slug,kind,label,url(slug,path),path,locale)
for record in demos:
    slug,path,id_=(record[k] for k in ('mirror','relative_page','demo_id'))
    if not (out/slug/path).is_file(): raise FileNotFoundError(path)
    add(slug,'embedded-demo',id_,url(slug,path)+'#'+quote(id_,safe='-'),path)
phase_c = {
    'pro-components': ('复合组件', '搜索表单、表格、布局及完整代码演示。', '/pro-components/components/', 'https://pro-components.antdigital.dev/'),
    'mobile': ('移动 Web 组件', '移动端组件、主题、指南及完整手机 Demo。', '/mobile/zh/components/button/', 'https://mobile.ant.design/zh'),
    'pro-patterns': ('中后台业务页面', '工作台、查询表格、表单和详情。使用本机演示数据。', '/pro-patterns/welcome/', 'https://github.com/ant-design/ant-design-pro/tree/v6.0.0'),
}
active = {slug: entry for slug,entry in phase_c.items() if (out/slug/'index.html').is_file()}
for slug in active:
    for file in sorted((out/slug).rglob('*.html')):
        path=file.relative_to(out/slug).as_posix()
        if slug=='pro-patterns':
            kind='pattern'
        elif path.startswith(('~demos/','_demos/','playground/')):
            kind='standalone-demo'
        elif path.startswith(('components/','zh/components/','en-US/components/')):
            kind='component'
        else:
            kind='guide'
        label=title_for(file,path) if slug!='pro-patterns' else path.removesuffix('/index.html')
        if slug=='mobile' and kind=='standalone-demo': label=path.removesuffix('/index.html')
        add(slug,kind,label,url(slug,path),path)
if 'pro-components' in active:
    upstream = args.audit/'上游源码覆盖清单.csv'
    with upstream.open(encoding='utf-8-sig',newline='') as f:
        for entry in csv.DictReader(f):
            if entry['upstream']!='pro-components' or entry['kind']!='demo_reference':
                continue
            doc=entry['document_path']
            route=doc.removeprefix('site/').removeprefix('zh-CN/').replace('.mdx','').replace('.md','')
            found=next((p for p in (route+'.html',route+'/index.html') if (out/'pro-components'/p).is_file()),None)
            if found:
                name=entry['resolved_path'].removeprefix('demos/')
                add('pro-components','demo-source',name,url('pro-components',found),found,entry['locale'])
source=open(root/'site/catalog.mjs',encoding='utf8').read()
for id_,label in re.findall(r"^  \['([^']+)', '([^']+)'",source,re.M):
    add('runs','runs',label,'/design/#'+id_,id_,'中文')
grouped=defaultdict(list)
for row in rows:
    if row['source'] in ('antd','x') and re.match(r'(?:docs/)?blog(?:/|-)',row['trace']):
        continue
    grouped[(row['source'],row['kind'])].append(row)
html=[]
for (slug,kind),group in grouped.items():
    key=slug+'-'+kind
    heading=labels[slug]+' · '+kinds[kind]
    html.append(f'<details data-group="{key}"><summary>{heading}<span data-count>{len(group):,}</span></summary><ul class="directory-list">')
    for r in sorted(group,key=lambda item:item['trace']):
        lookup=' '.join([r['title'],r['trace'],labels[slug],kinds[kind],r['locale']]).lower()
        html.append(f'<li data-source="{slug}" data-kind="{kind}" data-group="{key}" data-key="{escape(lookup)}"><a href="{escape(r["href"])}">{escape(r["title"])}</a><span>{escape(r["locale"])}</span></li>')
    html.append('</ul></details>')
labels={key:label for key,label in labels.items() if any(r['source']==key for r in rows)}
def options(data):
    return ''.join(f'<option value="{key}">{label}</option>' for key,label in data.items())
(out/'catalog').mkdir(parents=True,exist_ok=True)
(out/'assets').mkdir(exist_ok=True)
copyfile(templates/'search.js',out/'assets/search.js')
for asset in ('logo.svg','mirror-shell.css','mirror-shell.js'):
    copyfile(templates/asset,out/'assets'/asset)
source_tokens=json.loads((root/'tokens.json').read_text())
theme=source_tokens['antdTheme']['token']
css=(templates/'portal.css').read_text()
for key,value in {
    'PRIMARY':theme['colorPrimary'], 'TEXT':theme['colorText'],
    'LAYOUT':theme['colorBgLayout'], 'SPLIT':theme['colorSplit'],
    'BRAND':source_tokens['brand']['purple'], 'HOVER':theme['colorPrimaryHover'],
    'SELECTED':theme['colorPrimaryBg'],
}.items():
    css=css.replace('__'+key+'__',value)
(out/'assets/portal.css').write_text(css,encoding='utf8')
home=(templates/'index.html').read_text()
if active:
    cards=[]
    for slug,(heading,description,entry,official) in active.items():
        cards.append(f'<article><h3>{heading}</h3><p>{description}</p><div class="links"><a href="{entry}">本地预览</a></div></article>')
    home=home.replace('<section class="utilities"', '<section><div class="section-heading"><h2>业务与移动</h2></div><div class="library">' + ''.join(cards) + '</div></section><section class="utilities"')
    references=''.join(f'<a href="{official}">{heading}官方资料 ↗</a>' for heading,_,_,official in active.values())
    home=home.replace('</div></section></main>',references+'</div></section></main>')
(out/'index.html').write_text(home,encoding='utf-8')
(out/'catalog/index.html').write_text(f'''<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>完整目录与 Demo · 润思 xRunS Design</title><link rel="stylesheet" href="/assets/portal.css"><script src="/assets/search.js" defer></script></head>
<body><header class="bar"><a class="brand" href="/"><img class="brand-logo" src="/assets/logo.svg" alt="润思 xRunS"><span>设计体系</span></a><nav aria-label="站点导航"><a href="/catalog/" aria-current="page">目录与 Demo</a><a href="/design/">润思规范</a><a href="/#reference">参考资料</a></nav></header>
<main class="page directory"><h1>完整目录与 Demo</h1>
<form class="filters" role="search"><input type="search" id="query" aria-label="查找规范、组件或 Demo" placeholder="查找规范、组件或 Demo"><select id="library" aria-label="按来源筛选"><option value="">全部来源</option>{options(labels)}</select><select id="type" aria-label="按类型筛选"><option value="">全部类型</option>{options(kinds)}</select></form>
<p class="result" id="result-count" aria-live="polite">共 {sum(map(len,grouped.values())):,} 条</p>{''.join(html)}</main><footer>润思 / xRunS Design · 本地候选 · <a href="/assets/catalog.json">目录数据 JSON</a></footer></body></html>''',encoding='utf8')
(out/'assets/catalog.json').write_text(json.dumps(rows,ensure_ascii=False,separators=(',',':'))+'\n',encoding='utf8')
print(f'{len(rows)} indexed entries; stage C mirrors: {list(active)}')
