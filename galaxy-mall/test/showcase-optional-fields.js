import test from 'node:test'
import assert from 'node:assert/strict'
import {validateShowcase,showcaseLimits} from '../showcase.js'

const findMedia=()=>null

test('缺失的可选宣传资料数组按空数组处理',()=>{
 assert.deepEqual(validateShowcase({},findMedia),{pages:[],videos:[],images:[]})
 assert.deepEqual(validateShowcase({pages:[{title:'Demo',url:'https://example.org'}]},findMedia),{
  pages:[{title:'Demo',url:'https://example.org/'}],videos:[],images:[]
 })
})

test('显式非法类型仍拒绝，不把 null 当作缺省',()=>{
 for(const key of Object.keys(showcaseLimits)){
  assert.throws(()=>validateShowcase({[key]:null},findMedia),/宣传资料数量超限/)
  assert.throws(()=>validateShowcase({[key]:'not-an-array'},findMedia),/宣传资料数量超限/)
 }
})

test('真实数量超限仍拒绝',()=>{
 assert.throws(()=>validateShowcase({pages:Array(showcaseLimits.pages+1).fill({title:'Demo',url:'https://example.org'})},findMedia),/宣传资料数量超限/)
 assert.throws(()=>validateShowcase({videos:Array(showcaseLimits.videos+1).fill({id:'v'})},findMedia),/宣传资料数量超限/)
 assert.throws(()=>validateShowcase({images:Array(showcaseLimits.images+1).fill({id:'i'})},findMedia),/宣传资料数量超限/)
})

test('已有封面与素材保持不变并继续校验素材权限',()=>{
 const input={cover:'cover',pages:[],videos:[{id:'video',title:'片段'}],images:[{id:'image',title:'截图'}]}
 const lookup=id=>({kind:id==='video'?'video':'image'})
 assert.deepEqual(validateShowcase(input,lookup),input)
 assert.throws(()=>validateShowcase(input,()=>null),/素材不存在、格式不符或无权使用/)
})
