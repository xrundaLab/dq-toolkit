import {createReadStream,mkdirSync,statSync} from 'node:fs'
import {crc32} from 'node:zlib'
import {pipeline} from 'node:stream/promises'
import {check} from './game.js'

const mb=1024*1024
function limit(name,fallback){
 const n=Number(process.env[name]??fallback)
 check(Number.isInteger(n)&&n>0&&n<=fallback,'无效媒体限额 '+name)
 return n*mb
}
export const mediaLimits={image:limit('GALAXY_IMAGE_MB',5),video:limit('GALAXY_VIDEO_MB',50),html:limit('GALAXY_HTML_MB',2),library:512*mb,count:48}
export function mediaDirectory(folder){
 const dir=folder+'/media'
 mkdirSync(dir,{recursive:true})
 return dir
}
function boxes(b,start,end){
 const result=[]
 while(start+8<=end){
  let size=b.readUInt32BE(start),head=8
  if(size===1){
   if(start+16>end)return []
   size=Number(b.readBigUInt64BE(start+8));head=16
  }
  if(size===0)size=end-start
  if(size<head||size>end-start)return []
  if(result.length===16384)return []
  result.push({type:b.toString('ascii',start+4,start+8),start:start+head,end:start+size})
  start+=size
 }
 return start===end?result:[]
}
function isVideo(b){
 const top=boxes(b,0,b.length)
 if(top[0]?.type!=='ftyp'||!top.some(x=>x.type==='mdat'&&x.end>x.start))return false
 const moov=top.find(x=>x.type==='moov')
 const children=x=>x?boxes(b,x.start,x.end):[]
 return children(moov).filter(x=>x.type==='trak').some(trak=>{
  const mdia=children(trak).find(x=>x.type==='mdia')
  return children(mdia).some(x=>x.type==='hdlr'&&x.start+12<=x.end&&b.toString('ascii',x.start+8,x.start+12)==='vide')
 })
}
function isPng(b){
 if(b.length<57||!b.subarray(0,8).equals(Buffer.from('89504e470d0a1a0a','hex')))return false
 let offset=8,hasData=false
 while(offset+12<=b.length){
  const size=b.readUInt32BE(offset),type=b.toString('ascii',offset+4,offset+8),end=offset+8+size
  if(end+4>b.length||crc32(b.subarray(offset+4,end))!==b.readUInt32BE(end))return false
  if(offset===8&&(type!=='IHDR'||size!==13||!b.readUInt32BE(16)||!b.readUInt32BE(20)))return false
  if(type==='IDAT'&&size>0)hasData=true
  if(type==='IEND')return hasData&&size===0&&end+4===b.length
  offset=end+4
 }
 return false
}
function isJpeg(b){
 if(b.length<16||b.readUInt16BE(0)!==0xffd8||b.readUInt16BE(b.length-2)!==0xffd9)return false
 let offset=2,hasFrame=false
 while(offset+4<b.length&&b[offset]===255){
  while(b[offset]===255)offset++
  const marker=b[offset++]
  if(offset+2>=b.length)return false
  const size=b.readUInt16BE(offset)
  if(size<2||offset+size>b.length)return false
  if([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf].includes(marker)){
   if(size<8||!b.readUInt16BE(offset+3)||!b.readUInt16BE(offset+5))return false
   hasFrame=true
  }
  if(marker===0xda)return hasFrame&&size>=6&&offset+size<b.length-2
  offset+=size
 }
 return false
}
function isWebp(b){
 if(b.length<26||b.toString('ascii',0,4)!=='RIFF'||b.readUInt32LE(4)!==b.length-8||b.toString('ascii',8,12)!=='WEBP')return false
 let offset=12,hasFrame=false
 while(offset+8<=b.length){
  const type=b.toString('ascii',offset,offset+4),size=b.readUInt32LE(offset+4),data=offset+8
  if(data+size>b.length)return false
  if(type==='VP8 '&&size>=10&&b.readUIntBE(data+3,3)===0x9d012a)hasFrame=true
  if(type==='VP8L'&&size>=5&&b[data]===0x2f)hasFrame=true
  if(type==='ANMF'&&size>=24)hasFrame=true
  offset=data+size+(size%2)
 }
 return hasFrame&&offset===b.length
}
export function mediaType(b){
 if(isPng(b))return 'image/png'
 if(isJpeg(b))return 'image/jpeg'
 if(isWebp(b))return 'image/webp'
 if(b.length>=32&&b.toString('ascii',4,8)==='ftyp'&&isVideo(b))return 'video/mp4'
 return null
}
export function htmlType(b){
 try{
  const s=new TextDecoder('utf-8',{fatal:true}).decode(b)
  return !s.includes('\0')&&/^\s*(?:<!doctype\s+html[^>]*>|<html[\s>])/i.test(s)?'text/html; charset=utf-8':null
 }catch{return null}
}
export function videoDuration(b){
 try{
  const moov=boxes(b,0,b.length).find(x=>x.type==='moov')
  const mvhd=moov&&boxes(b,moov.start,moov.end).find(x=>x.type==='mvhd')
  if(!mvhd)return null
  const p=mvhd.start,version=b[p],scale=b.readUInt32BE(p+(version===1?20:12))
  const ticks=version===1?Number(b.readBigUInt64BE(p+24)):b.readUInt32BE(p+16)
  const n=ticks/scale
  return Number.isFinite(n)&&n>0&&n<=86400?Math.max(1,Math.round(n)):null
 }catch{return null}
}
export async function streamMedia(req,res,file,item){
 let size
 try{size=statSync(file).size}catch(e){if(e.code!=='ENOENT')throw e}
 check(size===item.bytes,'媒体文件不可用',404)
 let start=0,end=size-1,status=200
 if(req.headers.range){
  const m=/^bytes=(\d*)-(\d*)$/.exec(req.headers.range)
  if(m&&(m[1]||m[2])){
   start=m[1]?Number(m[1]):Math.max(size-Number(m[2]),0)
   end=m[1]&&m[2]?Math.min(Number(m[2]),end):end
  }else start=size
  if(start>=size||start>end){
   res.writeHead(416,{'Content-Range':'bytes */'+size});res.end();return
  }
  status=206
  res.setHeader('Content-Range','bytes '+start+'-'+end+'/'+size)
 }
 res.writeHead(status,{'Content-Type':item.mime,'Accept-Ranges':'bytes','Content-Length':end-start+1})
 if(req.method==='HEAD'){res.end();return}
 await pipeline(createReadStream(file,{start,end}),res).catch(e=>{
  if(!res.destroyed)throw e
 })
}
