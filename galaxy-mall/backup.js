import {DatabaseSync,backup} from 'node:sqlite'
import {resolve} from 'node:path'
import {copyFileSync,existsSync,mkdirSync,renameSync,statSync} from 'node:fs'

process.umask(0o077)
const dir=process.env.DATA_DIR||'./data'
const out=resolve(process.argv[2]||dir+'/backups')
mkdirSync(out,{recursive:true})
const name='galaxy-'+new Date().toISOString().replace(/[:.]/g,'-')
const path=resolve(out,name),staging=path+'.partial'
if(existsSync(path))throw Error('备份已存在')
mkdirSync(staging)
mkdirSync(staging+'/media')
const lock=new DatabaseSync(dir+'/mall.sqlite')
const source=new DatabaseSync(dir+'/mall.sqlite',{readOnly:true})
try{
 lock.exec('pragma busy_timeout=5000; begin immediate;')
 const dest=staging+'/mall.sqlite'
 await backup(source,dest)
 const snapshot=new DatabaseSync(dest)
 try{
  const hasMedia=snapshot.prepare("select 1 from sqlite_master where type='table' and name='media'").get()
  const files=hasMedia?snapshot.prepare('select id,bytes from media').all():[]
  for(const item of files){
   const src=dir+'/media/'+item.id
   if(!/^[a-f0-9]{64}$/.test(item.id)||statSync(src).size!==item.bytes)throw Error('媒体文件缺失或长度不一致')
   copyFileSync(src,staging+'/media/'+item.id)
  }
  if(snapshot.prepare("select 1 from sqlite_master where type='table' and name='device_auth'").get())
   snapshot.exec('delete from device_auth')
  snapshot.exec('delete from token; vacuum;')
  if(snapshot.prepare('pragma integrity_check').get().integrity_check!=='ok')throw Error('请检查备份')
 }finally{snapshot.close()}
 renameSync(staging,path)
 console.log(path+'/mall.sqlite')
}finally{
 source.close()
 lock.close()
}
