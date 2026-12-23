import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'

test('展映公平轮播、失败跳过、空状态和到期',()=>{
 const source=readFileSync('web/cinema-ui.js','utf8').split('// Cinema views')[0]
 const select=vm.runInNewContext(source+';selectCinemaReel')
 const videos=['a','b','c','d'].map(id=>({id,type:'video',status:'published'}))
 const orders=['a','b'].map(id=>({id,cid:id,type:4,start:0,end:100}))
 let state={paidAt:0,naturalAt:0,phase:0}
 const next=(items=videos,ads=orders,failed=new Set(),now=50)=>{
  state=select(items,ads,failed,state,now);return state.current&&[state.current.id,state.current.paid]
 }
 assert.deepEqual(Array.from({length:6},()=>next().join(':')),
  ['a:true','c:false','d:false','b:true','c:false','d:false'])
 assert.equal(next([],[]),null)
 assert.equal(next(videos,orders,new Set(['a','b','c']))[0],'d')
 assert.equal(next(videos,orders,new Set(),101)[1],false)
 assert.equal(next(videos.slice(0,2),orders)[1],true)
 assert.equal(next([{id:'x',type:'article',status:'published'}],[]),null)
 const short=select(videos,orders,new Set(),{paidAt:0,naturalAt:0,phase:0},50,1)
 assert.equal(short.phase,1)
 assert.equal(select(videos,orders,new Set(),short,50,1).phase,0)
})
