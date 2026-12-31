import {createHash} from 'node:crypto'
import {mkdirSync,readFileSync,writeFileSync,renameSync,existsSync} from 'node:fs'
const bundled=process.env.GALAXY_BUNDLED_ASSETS!=='0'
const folder=(process.env.DATA_DIR||'./data')+'/static'
const pins=[["0.webp", "b5bb294c9e470b297295ab2a34aefa33c80e893277a78087aacbfe4adf05d36a", 502434], ["1.webp", "f2db1d47d828dac6c84cc6e93a4041c82dfbba7b5de13d0cb88a0024167dd6ea", 564948], ["2.webp", "16fdddff29c788466bc3e2f2a0630883d58b4160cef0a53e4819f8cc78ea9c82", 669496], ["3.webp", "8a81df02ca31a282ca5222041fb429344f5f8b87d451bd4c02c96741205a10d6", 652238], ["4.webp", "7f35374862c5e71250b4e75c7fc89d38488ee8bbf50e01fb98c04881ed9de5da", 635686], ["5.webp", "ca5b90a846f7aa7308c1d4a7cc97a1ac36d7ad5e2b1125ada2d6194663b985e0", 913878], ["app.js", "678417f6bd09d55aa6e3968d90aa12869130d8ce61feebc920dcb659d10ec2e4", 136912], ["art.js", "629a6c73611d1e9a5d24a0bc5056bf9eb9c72e14d33c8844511dfa7cbd5267d8", 20237], ["assets/avatars/0.png", "80b4b084791f0f0f982d6be351f026d7d59884a2ca2deda623c70418c4b115d6", 49823], ["assets/avatars/1.png", "7e2c36365513611c71b1a513924e5a32a4eaaf45f95aed85a0c8f79272206464", 54972], ["assets/avatars/2.png", "0b42c1f54f72d5cf3acff35e38b36236079af5aa208a8bd72c838254717efb63", 58491], ["assets/avatars/3.png", "3779acf0dd65630aa3c8df4ddd2b8567b6f99d8439410f0985e734103c0a6840", 59668], ["assets/avatars/4.png", "801861870423858de35227e16065c6ab23ec1503507e837d938a7d6beb9070d3", 59977], ["assets/avatars/5.png", "72b6d03a94f6b5860a0b9992d78c9c1df7f1892d58b2dacacedde72b68e822c0", 70846], ["assets/billboard-frame.png", "1cd3b37f465157a728023cd9dc65edef554e1b9bb89d4c4004a67cdbbeb8f190", 569182], ["assets/cinema-article.svg", "0d81c160b15496bc71180fd384d1dd87748342863bd840f9431ddf09830d35cd", 920], ["assets/cinema-building.svg", "b6d67ec11acb08e6c4aac90f96b8b73c9d7ff7480fd3eb5accbb42a369f434d0", 847], ["assets/cinema-scene.svg", "1b2821326c0ac8d2584067e0576814d026812880d61920335871f4584c39c895", 2029], ["assets/cinema-web.svg", "fe056b35c07a6fb14338dab60fcbaeb1b0795bc51fe9d6dd9cee5aba121c49f4", 930], ["assets/shops/0.png", "8a24551a3673e1a606261b24223c68b7c0988de8e8c178b131f24066b0ecd171", 50143], ["assets/shops/1.png", "2747e540e58fa8aa5f550542793948474ff9d6d7131b0be4c66e1820c2bcd466", 46174], ["assets/shops/2.png", "bd0e1f953906d64c9bf3cf86caff0ef1895896e859d719d6d9751ec34adaab9d", 46164], ["assets/shops/3.png", "8db8e6a26ed6b9c78bbcef74640282ff71b3f29f4862769d8e02d153d6c57e5a", 48734], ["cinema-ui.js", "f2137acc17b1a06d1775e4521b24eeff9340ec21a240d5db7aa45503978db3b1", 37481], ["cinema.css", "33564783e4bf534b69cc31c94dc88b4606e0b28fdbb419b6d994a47cba312cf2", 25330], ["device-authorize.js", "35fb2f8e5d9ad35f6bff46d399fb29fef33c203dadb8d817d6df906587ce8196", 5251], ["galaxy-mall.zip", "cc44bc987d72e55fc386826e922d4a70e5df37f799c4d8fd3db44134f8a312f6", 39182], ["grant-form.css", "c8b5428229c1f26287ba291779f2110a22aa5bc4aa72d33b408342594c44a344", 2681], ["grant-form.js", "0f45289402d7f3c0a7a63296bb22fc2fbf66ae2ba7e0403a929b7adf89720f68", 10884], ["index.html", "dcf3659a25cbf600826b5f553208be635d9f4ecc37b2d3ba00a1d29e218c755f", 730], ["round-two.css", "28da96d2fca6eb26bb66736cca46745dface5d8f7b10ed60654e8d4d28565ccd", 18306], ["round-two.js", "bb8e1906210645c4f3d38f5321e730276a18f22d00d29ab1f8e530f2c3b2f3f5", 15504], ["ui.css", "1b809918a48db7fd5411438c68a54a9bab29246f7782475d96c4d3ac349fbaab", 74964]]
const hash=b=>createHash('sha256').update(b).digest('hex')
if(!bundled)mkdirSync(folder,{recursive:true})
const locationOf=i=>folder+'/'+pins[i][1]
const missing=new Set(pins.map((p,i)=>i).filter(i=>!bundled&&(!existsSync(locationOf(i))||hash(readFileSync(locationOf(i)))!==pins[i][1])))
console.log('Verified static files:',pins.length-missing.size,'of',pins.length)
export function fileAsset(name){
 const i=pins.findIndex(p=>p[0]===name)
 return bundled||i<0?new URL('web/'+name,import.meta.url):locationOf(i)
}
const client=async count=>{
 const out=document.querySelector('output'),box=document.querySelector('textarea'),btn=document.querySelector('button')
 btn.onclick=async()=>{
  btn.disabled=true
  try{
   const parts=box.value.trim().split('.')
   if(parts.length!==count)throw Error('文件数不匹配')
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
 if(req.method==='GET'&&path==='/init-static.js')return respond('('+client.toString()+')('+pins.length+')',200,'text/javascript; charset=utf-8')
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
