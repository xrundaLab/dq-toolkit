// Bundled into the client factory. Presentation labels never enter stored references.
function useApps(ctx){
 const [apps,setApps]=R.useState(()=>discover(ctx));
 R.useLayoutEffect(()=>{
  const sync=()=>setApps(discover(ctx));
  const off=[ctx.slots.subscribe('main',sync),ctx.slots.subscribe('sidebar.panellist',sync),ctx.locale.subscribe(sync)];
  sync();return ()=>off.forEach(f=>f());
 },[ctx]);
 return apps;
}
function defaults(apps,t){
 const groups=[
  {name:t('内容创作','Creation'),refs:['task:create']},
  {name:t('产品研发','Product development'),refs:['task:review']},
  {name:t('客户与商机','Customers & opportunities'),refs:['task:customer']},
  {name:t('团队协作','Teamwork'),refs:['task:meeting','web:mall']},
  {name:t('研究与探索','Research'),refs:['task:research']}
 ];
 // Initial placement only, not eligibility. Unclassified panels remain selectable.
 for(const app of apps.slice(0,6)){
  const i=/客户|伙伴|商机|customer|partner/i.test(app.label)?2:/模板|创作|课件|template|creator/i.test(app.label)?0:3;
  groups[i].refs.unshift('app:'+app.id);
 }
 return groups;
}
function Shortcuts({ctx,t,apps,renderFactorySlot,task,busy,prefs,save,saving,open}){
 const [draft,edit]=R.useState(null),[error,warn]=R.useState('');
 const groups=draft??prefs.groups??defaults(apps,t);
 const entries=new Map();
 for(const app of apps)entries.set('app:'+app.id,{label:app.label,icon:()=>renderFactorySlot('sidebar.panel.icon',{id:app.id,size:18,active:false}),run:()=>open(app.id)});
 for(const app of webApps){
  const href=webHref(app.url);
  if(href)entries.set('web:'+app.id,{label:app.label,icon:()=> '↗',href});
 }
 for(const [id,en] of Object.entries({create:'Write an article',review:'Plan a feature',customer:'Customer research',meeting:'Meeting notes',research:'Competitor research',learning:'Plan learning'})){
  entries.set('task:'+id,{label:t(scenes[id].title,en),icon:()=> '✦',run:()=>task(id),disabled:busy});
 }
 const used=new Set(groups.flatMap(g=>g.refs));
 const change=fn=>{const next=structuredClone(groups);fn(next);edit(next);warn('')};
 const swap=(a,i,j)=>{[a[i],a[j]]=[a[j],a[i]]};
 const btn=(label,run,disabled=false)=>h('button',{type:'button',disabled:saving||disabled,onClick:run},label);
 const order=(i,n,move)=>h(R.Fragment,null,btn(t('上移','Up'),()=>move(i-1),!i),btn(t('下移','Down'),()=>move(i+1),i===n-1));
 async function commit(){
  try{
   const next=parseGroups(groups);
   if(new Set(next.map(g=>g.name)).size!==next.length)throw Error();
   if(await save(next))edit(null);else warn(t('未能保存，请重试。','Could not save. Retry.'));
  }catch{warn(t('请填写不重复的分组名称。','Use unique nonempty group names.'))}
 }
 function launch(ref){
  const item=entries.get(ref);if(!item)return null;
  const props={key:ref,className:'xwb-link'};
  const children=[item.icon(),item.label];
  return item.href?h('a',{...props,href:item.href,target:'_blank',rel:'noopener noreferrer',title:item.href},...children):
   h('button',{...props,onClick:item.run,disabled:item.disabled},...children);
 }
 function editor({name,refs},i){
  return h('div',{key:i,className:'xwb-group'},
   h('div',{className:'xwb-actions'},h('input',{'aria-label':t('分组名称','Group name'),value:name,maxLength:32,onChange:e=>change(a=>{a[i].name=e.target.value})}),
    order(i,groups.length,j=>change(a=>swap(a,i,j))),btn(t('删除空组','Delete empty group'),()=>change(a=>a.splice(i,1)),!!refs.length||groups.length===1)),
   refs.map((ref,k)=>h('div',{key:ref,className:'xwb-row'},h('span',null,entries.get(ref)?.label??`${ref.slice(4)} · ${t('不可用','Unavailable')}`),
    h('select',{'aria-label':t('移动到分组','Move to group'),value:i,onChange:e=>change(a=>{a[i].refs.splice(k,1);a[Number(e.target.value)].refs.push(ref)})},groups.map((g,j)=>h('option',{key:j,value:j},g.name))),
    order(k,refs.length,j=>change(a=>swap(a[i].refs,k,j))),btn(t('移除','Remove'),()=>change(a=>a[i].refs.splice(k,1))))),
   h('select',{value:'','aria-label':t('添加到','Add to ')+name,onChange:e=>change(a=>a[i].refs.push(e.target.value))},h('option',{value:'',disabled:true},t('＋ 添加入口','＋ Add shortcut')),
    [...entries].filter(([ref])=>!used.has(ref)).map(([ref,x])=>h('option',{key:ref,value:ref},`${ref.startsWith('task:')?'Agent':ref.startsWith('web:')?'Web':t('应用','App')} · ${x.label}`))));
 }
 return h('section',null,h('header',null,h('h2',null,t('快捷应用与任务','Apps and tasks')),
  draft?h('div',{className:'xwb-actions'},btn(t('取消','Cancel'),()=>{edit(null);warn('')}),btn(t('保存','Save'),commit)):
   btn(t('管理','Manage'),()=>edit(structuredClone(groups)),!prefs.canSave)),
  !prefs.canSave&&h('small',null,t('偏好暂不可保存','Preferences unavailable')),
  draft?h('fieldset',{disabled:saving,className:'xwb-edit'},groups.map(editor),btn(t('＋ 新分组','＋ New group'),()=>change(a=>a.push({name:'',refs:[]})),groups.length>=20),h('small',{role:'alert'},error)):
   groups.map(({name,refs})=>refs.some(ref=>entries.has(ref))&&h('div',{className:'xwb-group',key:name},h('small',null,name),h('div',{className:'xwb-actions'},refs.map(launch)))),
  !draft&&![...used].some(ref=>entries.has(ref))&&h('p',null,t('通过管理添加常用入口。','Choose Manage to add shortcuts.')));
}
