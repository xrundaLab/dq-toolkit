/* The same controls render a proposed authorization and its read-only record. */
window.grantForm = (() => {
 const durations = {1:'1小时',24:'24小时',168:'7天',720:'30天',custom:'自定义'}
 const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c])
 const date = value => value ? new Date(value).toLocaleString('zh-CN',{hour12:false}) : '未记录'
 const status = {active:'有效',expired:'已过期',revoked:'已撤销'}
 const idsMatch = (a,b) => a.length===b.length && a.every(id=>b.includes(id))
 const sameRange = (a,b) => a.range === b.range && idsMatch(a.ids,b.ids)
 const contentKey = (module,action) => module+':'+action

 function mount(root,{catalog,objects={},initial=[],requested=[],detail,spent=0,previousBudget=0,onUpdate=()=>{}}){
  const readOnly=Boolean(detail)
  const disabled=readOnly?' disabled':''
  const scopes=readOnly ? detail.grantData.scopes : initial
  const selected=new Set((scopes||[]).flatMap(scope=>scope.actions.map(action=>contentKey(scope.module,action))))
  const recommended=new Set(requested.flatMap(scope=>scope.actions.map(action=>contentKey(scope.module,action))))
  const config=detail?.grantData
  const choice=readOnly ? config.durationChoice : '168'
  const budget=readOnly ? config.maxCoins : previousBudget
  const originalScopes=new Map((scopes||[]).flatMap(scope=>scope.actions.map(action=>[contentKey(scope.module,action),scope])))
  const objectModules=new Set(['projects','cinema'])
  const touched=new Set()

  function rangeControls(module){
   if(!objectModules.has(module.id))return ''
   const moduleScopes=(scopes||[]).filter(scope=>scope.module===module.id && scope.actions.some(action=>action!=='create'))
   const first=moduleScopes.find(scope=>scope.range==='selected')||moduleScopes[0]
   const groups=readOnly ? moduleScopes.filter((scope,i)=>moduleScopes.findIndex(other=>sameRange(scope,other))===i) : [first]
   return groups.map(group=>{
    const picked=group?.ids||[]
    const saved=config?.objects?.[module.id]||[]
    const names=readOnly?saved:objects[module.id]||[]
    const options=[...names,...picked.filter(id=>!names.some(item=>item.id===id)).map(id=>({id,name:'名称未记录 · '+id}))]
    const range=group?.range||'own'
    const applies=readOnly?moduleScopes.filter(scope=>sameRange(scope,group)).flatMap(scope=>scope.actions):[]
    const label=module.actions.filter(action=>applies.includes(action.id)).map(action=>action.label).join('、')
    return '<div class="grant-range"><label>对象范围'+(label?' · '+esc(label):'')+
     '<select data-range'+disabled+'><option value="own"'+(range==='own'?' selected':'')+'>本人全部内容</option><option value="selected"'+(range==='selected'?' selected':'')+'>指定本人内容</option></select></label>'+
     '<label data-objects'+(range==='own'?' hidden':'')+'>本人内容<select multiple size="4"'+disabled+'>'+
     options.map((item,i)=>'<option value="'+i+'"'+(picked.includes(item.id)?' selected':'')+'>'+esc(item.name)+'</option>').join('')+
     '</select>'+(!options.length?'<small>暂无可选内容</small>':'')+'</label>'+
     (!readOnly?'<small>建稿权限始终适用于新建本人草稿。'+(moduleScopes.some(scope=>first&&!sameRange(scope,first))?'现有权限有多个对象范围，调整此范围会应用到本模块已选操作。':'')+'</small>':'')+'</div>'
   }).join('')
  }
  const tree=catalog.tree.map((module,i)=>{
   const expanded=i<2||module.actions.some(action=>selected.has(contentKey(module.id,action.id)))
   return '<section class="permission-tree-module" data-module="'+module.id+'"><div class="permission-tree-parent">'+
    '<button class="permission-tree-expand" type="button" aria-expanded="'+expanded+'" aria-label="展开或折叠'+esc(module.label)+'">'+(expanded?'⌄':'›')+'</button>'+
    '<label class="permission-module-check"><input type="checkbox" data-module-check'+disabled+'><span>'+esc(module.label)+'</span></label><small class="permission-selection-count"></small></div>'+
    '<div class="permission-tree-children"'+(expanded?'':' hidden')+'>'+module.actions.map(action=>{
     const key=contentKey(module.id,action.id)
     return '<label class="permission-tree-item"><input type="checkbox" data-action="'+action.id+'"'+(selected.has(key)?' checked':'')+disabled+
      '><span class="permission-tree-label">'+esc(action.label)+(action.risk==='谨慎'?'<span class="badge b3">谨慎</span>':'')+
      (!readOnly&&recommended.has(key)?'<small>任务请求</small>':'')+'</span></label>'
    }).join('')+rangeControls(module)+'</div></section>'
  }).join('')
  root.innerHTML='<section class="grant-panel"><div class="grant-heading"><h2>授权范围</h2><span class="grant-count"></span></div>'+
   (readOnly ? (!scopes?'<p>原权限配置未记录'+(config.op?' · 旧式委托 '+esc(config.op):'')+'。</p>':'') :
    '<p>按需选择权限。发布、下架和支出等谨慎操作须明确授权。</p><div class="grant-actions">'+
    '<button type="button" data-preset="content">内容创作（建稿）</button><button type="button" data-preset="ordinary">常规权限</button>'+
    '<button type="button" data-preset="all">全选可委托权限</button><button type="button" data-preset="clear">清空</button></div>')+
   '<div class="permission-tree">'+tree+'</div></section>'+
   '<section class="grant-panel"><h2>有效期与经营额度</h2><fieldset><legend>凭证有效期'+(readOnly?'（签发时）':'')+'</legend>'+
   '<div class="grant-durations">'+Object.entries(durations).map(([key,label])=>'<label><input type="radio" name="grant-duration" value="'+key+'"'+(choice===key?' checked':'')+disabled+'>'+label+'</label>').join('')+'</div>'+
   (!choice?'<p>原期限选项未记录</p>':'')+
   '<label data-custom'+(choice==='custom'?'':' hidden')+'>自定义小时数（1分钟至30天）<input type="number" min="'+(1/60)+'" max="720" step="any" value="'+
     (readOnly?esc(config.ttlMs/3600000):'48')+'"'+disabled+'></label></fieldset>'+
   '<label>累计可使用银河币额度<input data-budget type="number" min="0" max="100000" step="1" placeholder="未记录" value="'+esc(budget)+'"'+disabled+'></label>'+
   (readOnly?'<label>累计已用银河币<input type="number" value="'+esc(detail.spent)+'" placeholder="未记录" disabled></label>':
    '<small>额度为 0 时禁止支出。实际消费同时受累计额度及可用余额约束。'+(spent?'此连接已用 '+spent+' 银河币，替换时累计保留。':'')+'</small>')+'</section>'

  const find=selector=>root.querySelector(selector)
  const all=selector=>[...root.querySelectorAll(selector)]
  const modules=all('[data-module]')
  const chosen=()=>modules.flatMap(module=>[...module.querySelectorAll('[data-action]:checked')].map(input=>contentKey(module.dataset.module,input.dataset.action)))
  function update(){
   modules.forEach(module=>{
    const inputs=[...module.querySelectorAll('[data-action]')], count=inputs.filter(i=>i.checked).length
    const parent=module.querySelector('[data-module-check]')
    parent.checked=count===inputs.length
    parent.indeterminate=count>0&&count<inputs.length
    module.querySelector('.permission-selection-count').textContent=count+' / '+inputs.length+' 项'
   })
   const keys=chosen(),choice=find('[name=grant-duration]:checked')?.value,budget=find('[data-budget]')
   find('.grant-count').textContent=scopes||!readOnly?'已选 '+keys.length+' 项':'未记录'
   if(readOnly)return
   find('[data-custom]').hidden=choice!=='custom'
   budget.disabled=!keys.some(key=>catalog.spending.includes(key))
   if(budget.disabled)budget.value='0'
   onUpdate({count:keys.length,duration:choice==='custom'?find('[data-custom] input').value+' 小时':durations[choice],budget:budget.value,cautious:keys.some(key=>catalog.cautious.includes(key.split(':')[1]))})
  }
  for(const module of modules){
   const button=module.querySelector('.permission-tree-expand'), body=module.querySelector('.permission-tree-children')
   button.onclick=()=>{
    body.hidden=!body.hidden
    button.textContent=body.hidden?'›':'⌄'
    button.setAttribute('aria-expanded',String(!body.hidden))
   }
   module.querySelector('[data-module-check]').onchange=event=>{
    module.querySelectorAll('[data-action]').forEach(input=>input.checked=event.target.checked)
    update()
   }
   const range=module.querySelector('[data-range]')
   if(range&&!readOnly){
    const picker=module.querySelector('[data-objects]')
    range.onchange=()=>{picker.hidden=range.value!=='selected';touched.add(module.dataset.module)}
    picker.querySelector('select').onchange=()=>touched.add(module.dataset.module)
   }
  }
  for(const button of all('[data-preset]'))button.onclick=()=>{
   for(const module of catalog.tree)for(const action of module.actions){
    const key=contentKey(module.id,action.id), preset=button.dataset.preset
    find('[data-module="'+module.id+'"] [data-action="'+action.id+'"]').checked=
     preset==='all'||preset==='ordinary'&&action.risk!=='谨慎'||preset==='content'&&catalog.presets.content.includes(key)
   }
   update()
  }
  // Let the parent change handler apply the native toggle before recomputing its state.
  root.oninput=event=>{
   if(!event.target.matches('[data-module-check]'))update()
  }
  update()

  return {read(){
   const keys=chosen(),durationChoice=find('[name=grant-duration]:checked').value
   const ttlMs=Math.round((durationChoice==='custom'?find('[data-custom] input').valueAsNumber:Number(durationChoice))*3600000)
   const maxCoins=find('[data-budget]').valueAsNumber
   if(!keys.length||!Number.isSafeInteger(ttlMs)||ttlMs<60000||ttlMs>2592000000||!Number.isInteger(maxCoins)||maxCoins<0||maxCoins>100000)
    throw Error('请选择权限，并检查有效期和累计额度。')
   const scopes=[]
   for(const key of keys){
    const [module,action]=key.split(':'),node=find('[data-module="'+module+'"]')
    const previous=originalScopes.get(key),range=node.querySelector('[data-range]'),own={range:'own',ids:[]}
    let target=own
    if(range&&action!=='create'){
     if(previous&&!touched.has(module))target=previous
     else if(range.value==='selected'){
      const options=objects[module]||[]
      const ids=[...node.querySelector('[data-objects] select').selectedOptions].map(option=>options[Number(option.value)]?.id).filter(id=>id!=null)
      if(!ids.length)throw Error('请为指定范围选择至少一个本人对象。')
      target={range:'selected',ids}
     }
    }
    const existing=scopes.find(scope=>scope.module===module&&sameRange(scope,target))
    if(existing)existing.actions.push(action)
    else scopes.push({module,actions:[action],range:target.range,ids:target.ids})
   }
   return {scopes,ttlMs,durationChoice,maxCoins,confirmCautious:true}
  }}
 }
 return {mount,date,status}
})()
