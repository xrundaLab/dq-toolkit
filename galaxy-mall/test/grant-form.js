import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {permissionCatalog} from '../permissions.js'

test('授权树按 input → change 顺序切换父级勾选，并保留子项及预设联动',()=>{
 const parent={checked:false,indeterminate:false,matches:selector=>selector==='[data-module-check]'}
 const children=[{checked:false,dataset:{action:'read'}},{checked:false,dataset:{action:'submit'}}]
 const moduleNodes={
  '[data-module-check]':parent,'.permission-selection-count':{},'.permission-tree-expand':{},'.permission-tree-children':{}
 }
 const module={dataset:{module:'feedback'},querySelector:key=>moduleNodes[key],querySelectorAll:key=>
  key.endsWith(':checked')?children.filter(child=>child.checked):children}
 const presets=['content','ordinary','all','clear'].map(preset=>({dataset:{preset}}))
 const fields={
  '[name=grant-duration]:checked':{value:'168'},'[data-budget]':{value:'0',valueAsNumber:0},'[data-custom]':{},'.grant-count':{},
  '[data-module="feedback"]':module,
  ...Object.fromEntries(children.map(child=>['[data-module="feedback"] [data-action="'+child.dataset.action+'"]',child]))
 }
 const root={querySelector:key=>fields[key],querySelectorAll:key=>key==='[data-module]'?[module]:presets}
 const window={}
 runInNewContext(readFileSync(new URL('../web/grant-form.js',import.meta.url),'utf8'),{window})
 const catalog={...permissionCatalog,tree:permissionCatalog.tree.filter(item=>item.id==='feedback')}
 const form=window.grantForm.mount(root,{catalog})
 function clickParent(){
  parent.indeterminate=false
  parent.checked=!parent.checked
  root.oninput({target:parent})
  parent.onchange({target:parent})
 }
 function verify(count){
  assert.equal(children.filter(child=>child.checked).length,count)
  assert.equal(parent.checked,count===2)
  assert.equal(parent.indeterminate,count===1)
  assert.equal(fields['.grant-count'].textContent,'已选 '+count+' 项')
 }
 verify(0)
 clickParent();verify(2)
 clickParent();verify(0)
 children[0].checked=true
 root.oninput({target:{matches:()=>false}})
 verify(1)
 clickParent();verify(2)
 clickParent();verify(0)
 clickParent();verify(2)
 for(const [index,count] of [[0,0],[1,2],[3,0],[2,2]]){presets[index].onclick();verify(count)}
 assert.equal(form.read().scopes[0].actions.join(','),'read,submit')
 assert.doesNotMatch(root.innerHTML,/data-action="manage"/)
})
