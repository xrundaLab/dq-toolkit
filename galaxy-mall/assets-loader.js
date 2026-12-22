import {createHash} from 'node:crypto'
import {mkdirSync,readFileSync,writeFileSync,renameSync,existsSync} from 'node:fs'
const folder=(process.env.DATA_DIR||'./data')+'/static'
const pins=[["0.webp", "b5bb294c9e470b297295ab2a34aefa33c80e893277a78087aacbfe4adf05d36a", 502434], ["1.webp", "f2db1d47d828dac6c84cc6e93a4041c82dfbba7b5de13d0cb88a0024167dd6ea", 564948], ["2.webp", "16fdddff29c788466bc3e2f2a0630883d58b4160cef0a53e4819f8cc78ea9c82", 669496], ["3.webp", "8a81df02ca31a282ca5222041fb429344f5f8b87d451bd4c02c96741205a10d6", 652238], ["4.webp", "7f35374862c5e71250b4e75c7fc89d38488ee8bbf50e01fb98c04881ed9de5da", 635686], ["5.webp", "ca5b90a846f7aa7308c1d4a7cc97a1ac36d7ad5e2b1125ada2d6194663b985e0", 913878], ["app.js", "d00053668e5415759d1c35065e7142ce4f49eedd02b8857a753d1051b6d47d5a", 64667], ["art.js", "629a6c73611d1e9a5d24a0bc5056bf9eb9c72e14d33c8844511dfa7cbd5267d8", 20237], ["galaxy-mall.zip", "b3ace80b2e76b974497a2b8a2421b53e3c77185e65d730f2227b1c505b2ae888", 6116], ["index.html", "609465a6638121e03b54d428819e4944596838cdc232a56e4f638f78026fd65a", 420], ["ui.css", "ef67c8b1add98c45d1c89a55c2e8cfbcc5d2327d8a96c9a383c0c95ff38eeff3", 43793]]
const hash=b=>createHash('sha256').update(b).digest('hex')
mkdirSync(folder,{recursive:true})
const locationOf=i=>folder+'/'+pins[i][1]
const missing=new Set(pins.map((p,i)=>i).filter(i=>!existsSync(locationOf(i))||hash(readFileSync(locationOf(i)))!==pins[i][1]))
console.log('Verified static files:',pins.length-missing.size,'of',pins.length)
export function fileAsset(name){
 const i=pins.findIndex(p=>p[0]===name)
 return i<0?new URL('web/'+name,import.meta.url):locationOf(i)
}
const client=async ()=>{
 const out=document.querySelector('output'),box=document.querySelector('textarea'),btn=document.querySelector('button')
 btn.onclick=async()=>{
  btn.disabled=true
  try{
   const parts=box.value.trim().split('.')
   if(parts.length!==11)throw Error('文件数不匹配')
   for(let i=0;i<parts.length;i++){
    out.textContent='校验 '+(i+1)+' / '+parts.length
    const r=await fetch('/init-static/'+i,{method:'POST',headers:{'Content-Type':'application/octet-stream'},body:Uint8Array.from(atob(parts[i]),c=>c.charCodeAt(0))})
    if(!r.ok)throw Error('第 '+(i+1)+' 个文件校验未通过 '+r.status)
   }
   box.value='';out.textContent='已完成';location.replace('/')
  }catch(e){out.textContent=e.message;btn.disabled=false}
 }
}
export async function init(req,res,path,send,origin){
 const respond=(s,c=200,m='text/plain; charset=utf-8')=>send(res,s,c,m)
 if(req.method==='GET'&&path==='/init-static.js')return respond('('+client.toString()+')()',200,'text/javascript; charset=utf-8')
 if(req.method==='GET'&&path==='/')return respond('<!doctype html><meta charset=utf-8><title>银河Mall · 开街准备</title><style>body{max-width:650px;margin:10vh auto;color:#36275b;font-family:sans-serif;background:#fff9ef}textarea{width:95%;padding:8px;height:150px;overflow-wrap:anywhere} button{display:block;margin:16px 0;background:#6748ce;color:white;padding:10px;border-radius:8px}</style><h1>银河Mall · 开街准备</h1><p>仅接收此版本预先登记的静态资源。完整校验后关闭此页。</p><label>静态资源包<textarea spellcheck=false></textarea></label><button>校验并载入资源</button><output>尚有 '+missing.size+' 个文件</output><script defer src=/init-static.js></script>',200,'text/html; charset=utf-8')
 const m=path.match(/^\/init-static\/(\d+)$/)
 if(!m||req.headers.origin!==origin||req.method!=='POST'||req.headers['content-type']!=='application/octet-stream')return respond('Preparing',503)
 const i=+m[1],p=pins[i];if(!p||+req.headers['content-length']!==p[2])return respond('Length mismatch',400)
 const chunks=[];let len=0
 for await(const chunk of req){len+=chunk.length;if(len>p[2])return respond('Too large',413);chunks.push(chunk)}
 const b=Buffer.concat(chunks)
 if(hash(b)!==p[1])return respond('Digest mismatch',400)
 if(missing.has(i)){
  const loc=locationOf(i);writeFileSync(loc+'.tmp',b,{mode:0o600});renameSync(loc+'.tmp',loc);missing.delete(i)
  if(!missing.size)console.log('All static files verified')
 }
 return respond('OK')
}
export const pending=()=>missing.size>0
