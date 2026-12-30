import {DatabaseSync} from 'node:sqlite'
import {createHash,randomBytes} from 'node:crypto'
import {join} from 'node:path'
import {normalizeGrant} from '../permissions.js'

function stable(value){
 if(Array.isArray(value))return value.map(stable)
 if(value&&typeof value==='object')return Object.fromEntries(Object.keys(value).sort().map(key=>[key,stable(value[key])]))
 return value
}
const digest=value=>createHash('sha256').update(value).digest('hex')

// Seed an already issued credential to exercise compatibility and delegated
// business behavior independently of the separate device authorization tests.
export function existingGrant(folder,uid,input,stage=0){
 const db=new DatabaseSync(join(folder,'mall.sqlite'))
 const token=randomBytes(32).toString('hex'),expires=Date.now()+(input.expiresInMs??1800000)
 const {op,p,rev,v,exact}=input
 const grant=input.scopes?normalizeGrant(input,uid):exact?
  {op,p:exact.p??null,rev:exact.rev,exact:stable(exact),binding:digest(JSON.stringify(stable(exact))),
   ...(op==='ad'?{v:exact.quote.n/100,type:exact.type}:{})}:
  (['read','ledger'].includes(op)?{op}:{op,p:p??null,rev,v:op==='support'?v:null,stage})
 try{
  db.prepare('insert into token(hash,uid,expires,grantData) values(?,?,?,?)').run(digest(token),uid,expires,JSON.stringify(grant))
  return {token,grant,expires}
 }finally{db.close()}
}
