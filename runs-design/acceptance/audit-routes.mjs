import { readFileSync, writeFileSync } from 'node:fs';

const [catalogFile, output] = process.argv.slice(2);
const origin = process.env.RUNS_PREVIEW_ORIGIN || 'http://127.0.0.1:18743';const catalog = JSON.parse(readFileSync(catalogFile,'utf8'));
const byPath = new Map();
for (const item of catalog) {
  const href = new URL(item.href,origin);
  const path = href.pathname + href.search;
  if (!byPath.has(path)) byPath.set(path,new Set());
  if (href.hash) byPath.get(path).add(decodeURIComponent(href.hash.slice(1)));
}
const rows = [...byPath];
const results = new Map();
let index=0;
function stat(status,anchors,body,final) {
  const ids=new Set();
  if (anchors.size) for(const [,id] of body.matchAll(/\bid="([^"]+)"/g)) ids.add(id);
  return {status, final, anchors:anchors.size, missing:[...anchors].filter(id=>!ids.has(id))};
}
async function worker(){
  for(;;){
    const next=index++;
    if(next>=rows.length) return;
    const [path,anchors]=rows[next];
    try {
      const res=await fetch(origin+path,{redirect:'follow',signal:AbortSignal.timeout(12000)});
      const body=await res.text();
      results.set(path,stat(res.status,anchors,body,new URL(res.url).pathname));
    }catch(e){results.set(path,{status:0,final:'', anchors:anchors.size, missing:[...anchors],error:e.message});}
  }
}
await Promise.all(Array.from({length:12},worker));
const summary={entries:catalog.length, uniquePaths:rows.length, fragments:[...byPath.values()].reduce((count,list)=>count+list.size,0), badHttp:0, missingFragments:0};
const csv=['path,status,final,anchors,missing,detail'];
for(const [path,outcome] of [...results].sort()){
  if(outcome.status!==200)summary.badHttp++;
  summary.missingFragments+=outcome.missing.length;
  csv.push([path,outcome.status,outcome.final,outcome.anchors,outcome.missing.join(' | '),outcome.error||''].map(v=>'"'+String(v).replaceAll('"','""')+'"').join(','));
}
writeFileSync(output,csv.join('\n')+'\n');
console.log(JSON.stringify(summary));
