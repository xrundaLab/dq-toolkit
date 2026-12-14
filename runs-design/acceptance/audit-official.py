import csv,sys,subprocess
from concurrent.futures import ThreadPoolExecutor
from collections import Counter
from pathlib import Path

source,out=map(Path,sys.argv[1:])
urls=set()
for row in csv.DictReader(source.open()):
    for value in row['actual'].split(' | '):
        if value.startswith(('https://ant.design/','https://x.ant.design/')): urls.add(value)
urls.update(['https://ant.design/','https://x.ant.design/','https://pro-components.antdigital.dev/','https://mobile.ant.design/zh','https://github.com/ant-design/ant-design-pro/tree/v6.0.0'])
def check(url):
    result=subprocess.run(['/usr/bin/curl','-sS','-L','--retry','1','--retry-max-time','15','--max-time','10','--max-redirs','8','-o','/dev/null','-w','%{http_code}\t%{url_effective}',url],text=True,capture_output=True)
    values=result.stdout.split('\t',1)
    return [url,values[0], values[1] if len(values)==2 else '',result.returncode,result.stderr.strip()]
with ThreadPoolExecutor(max_workers=8) as pool:
    rows=list(pool.map(check,sorted(urls)))
with out.open('w',encoding='utf-8-sig',newline='') as f:
    w=csv.writer(f);w.writerow(['官方链接','HTTP','最终地址','curl 退出码','错误']);w.writerows(rows)
print(dict(Counter((row[1],row[3]) for row in rows)))
