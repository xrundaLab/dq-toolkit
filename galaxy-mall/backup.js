import {DatabaseSync,backup} from 'node:sqlite'
import {resolve} from 'node:path'
import {existsSync,mkdirSync} from 'node:fs'
process.umask(0o077)
const dir=process.env.DATA_DIR||'./data'
const out=process.argv[2]||dir+'/backups'
mkdirSync(out,{recursive:true})
const name=resolve(out,'galaxy-'+new Date().toISOString().replace(/[:.]/g,'-')+'.sqlite')
if(existsSync(name))throw Error('备份已存在')
const source=new DatabaseSync(dir+'/mall.sqlite',{readOnly:true})
await backup(source,name)
source.close()
const db=new DatabaseSync(name)
db.exec('delete from token; vacuum;')
if(db.prepare('pragma integrity_check').get().integrity_check!=='ok')throw Error('请检查备份')
db.close()
console.log(name)
