window.__ModuleLoader__.load({id:'@local/xruns-workbench-panel',factory(require){
 const R=require('react'),h=R.createElement;
 /* actions */
 const data=/* data */null,css=/* theme */'';
 return {inject:['slots','locale','layout','uiWorkspace','connection','uiSession','sessions','workspaces','remote','remote:session'],apply(ctx){
  const key='xruns-workbench',t=(zh,en)=>ctx.locale.resolveText({zh,en});
  const hub=createContributions();
  ctx.effect(()=>ctx.reflect.provide('xrunsWorkbenchTodos',hub));
  ctx.effect(()=>hub.register(atlasProvider(ctx)));
  function Panel({useTheme,renderFactorySlot}){
   const scheme=useTheme(s=>s.active.colorScheme);
   const source=ctx.connection.generation;
   const current=R.useSyncExternalStore(source.subscribe,source.getSnapshot);
   return current?h(Dashboard,{key:current.id,scheme,renderFactorySlot}):h('p',{role:'status'},t('等待宿主连接…','Waiting for Harness…'));
  }
  function Dashboard({scheme,renderFactorySlot}){
   const apps=useApps(ctx),[prefs,setPrefs]=R.useState({});
   const [personal,set]=R.useState(true),[input,type]=R.useState(''),[error,warn]=R.useState('');
   const [busy,lock]=R.useState(false);
   const [rank,selectRank]=R.useState('active'),[filter,selectFilter]=R.useState('open');
   const [source,selectSource]=R.useState('task'),[areaFilter,selectArea]=R.useState('all');
   const [todo,update]=R.useState(null),[draft,edit]=R.useState(''),[area,category]=R.useState('work'),[due,date]=R.useState('');
   const [saving,save]=R.useState(false),[notice,setNotice]=R.useState('');
   const life=R.useRef(),pending=R.useRef(null),scope=R.useRef(null);
   function reset(){scope.current=null;setPrefs({});update(null);edit('');date('');type('');set(true);selectSource('task');warn('')}
   async function request(op='read',body={}){
    if(pending.current&&(op==='read'||pending.current.op!=='read'))return;
    const token={op};pending.current=token;
    const signal=life.current.signal;
    if(op!=='read')save(true);
    try{
     const result=await ctx.connection.rpc.call('/xwb-todos',op,op==='read'?{}:{...body,scope:scope.current},AbortSignal.any([signal,AbortSignal.timeout(5000)]));
     if(signal.aborted||pending.current!==token)return;
     if(!result.ok)throw Error();
     if(scope.current&&result.value.scope!==scope.current)reset();
      scope.current=result.value.scope;update(result.value.items);setNotice('');
      setPrefs({groups:result.value.groups,canSave:result.value.canSave});
      if(op==='add'){edit('');date('');selectFilter('open');if(source!=='self')selectSource('all');if(areaFilter!==body.area)selectArea('all')}
      return true;
    }catch{if(!signal.aborted&&pending.current===token){reset();setNotice(t('待办不可用，请核对登录及输入。','Tasks unavailable. Check sign-in and input.'))}}
    finally{if(!signal.aborted&&pending.current===token){pending.current=null;save(false)}}
   }
   R.useLayoutEffect(()=>{
    life.current=new AbortController();pending.current=null;void request();
    const id=setInterval(()=>void request(),5000);
    return ()=>{life.current.abort();clearInterval(id)};
   },[]);
    R.useEffect(()=>{if(busy){const id=setTimeout(()=>{lock(false);warn(t('若未进入会话，请检查当前工作区后重试。','If still here, check the current workspace and retry.'))},5000);return ()=>clearTimeout(id)}},[busy]);
   function task(scene,text='',item){
    if(busy)return;
    try{warn('');lock(true);launch(ctx,scene,personal,text,item)}catch{lock(false);warn(t('无法打开会话，请检查工作区与应用。','Check your workspace and app.'))}
   }
   function open(id){
    try{if(!openBusiness(ctx,id))throw Error()}catch{warn(t('应用已不可用','App unavailable'))}
   }
   const tabs=(rows,current,change)=>h('div',{className:'xwb-tabs'},rows.map(([id,zh,en])=>h('button',{key:id,'aria-pressed':current===id,onClick:()=>change(id)},t(zh,en))));
   const [revision,refresh]=R.useReducer(n=>n+1,0);
   const panel=R.useRef(null);
   const sources=useTasks(hub,apps,scope.current,revision,panel);
   // /xwb-todos only supplies a scope for an active owner login. Never carry a
   // previous login's listeners into another account or connection generation.
   const loginScope=scope.current;
   const native=R.useMemo(()=>loginScope?nativeSource(ctx):idleNative,[loginScope]);
   const snapshot=R.useSyncExternalStore(native.subscribe,native.getSnapshot);
   const nativeState=snapshot?.state??(notice?'error':'loading');
   const rows=snapshot?.rows??[];
   const visible=filterTodos(todo,sources,source,filter,areaFilter,rows);
   const [suggestionCount,setSuggestionCount]=R.useState(null);
   const counts=openCounts(filterTodos(todo,sources,'all','open','all',rows));
   const complete=todo&&nativeState==='ready'&&sources.every(s=>s.state==='ready');
   const hasNative=source==='all'||source==='task';
   const nativeMessage=filter==='done'?t('原生任务不保留已完成历史','No native task history'):
    areaFilter!=='all'?t('原生任务没有业务分类，请切换到全部分类','Select all categories for unclassified native tasks'):
    nativeState==='loading'?t('正在读取会话事项…','Loading session requests…'):
    nativeState==='error'?t('会话事项读取失败，请检查连接后重新打开工作台','Session requests unavailable. Check the connection and reopen Workbench.') : '';
   const nativeLabels={question:[t('等待回答','Question'),t('去回答','Answer')],approval:[t('等待审批','Approval'),t('去审批','Review')],
    'plan-review':[t('等待审核计划','Plan review'),t('去审核','Review plan')]};
   function nativeRow(x){
    const [label,verb]=nativeLabels[x.kind];
    return h('div',{key:x.id,className:'xwb-row'},h('span',null,h('b',null,label),' · ',x.title,h('br'),
     h('small',null,t('原生会话 · ','Session · '),x.workspace||t('未分组','Ungrouped'))),
     h('button',{onClick:()=>{
      try{if(scope.current===loginScope&&x.open())return}catch{}
      warn(t('事项已失效或会话不可访问','Request expired or session unavailable'));
     }},verb));
   }
   const states={loading:t('正在检查授权…','Checking connection…'),upgrade:t('已授权，当前插件版本尚未提供待办接口','Connected; tasks require a plugin update'),
    paused:t('读取已暂停，请刷新','Paused. Refresh to retry.'),timeout:t('查询超时，请刷新','Request timed out. Retry.'),
    identity:t('请打开应用核对登录账号','Check your account in the app'),connect:t('请打开应用授权或重新连接','Connect in the app'),
    denied:t('无读取权限','No read access'),error:t('服务异常，请稍后重试','Service unavailable. Retry later.')};
   const tasks=h('section',{className:'xwb-tasks'},h('h2',null,t('我的待办','My tasks'),
    complete&&h('small',null,t(` · ${counts.total} 项未完成`,` · ${counts.total} open`)),
    suggestionCount!==null&&h('small',null,t(` · ${suggestionCount} 条智能建议`,` · ${suggestionCount} suggestions`))),
    h('small',{className:'xwb-breakdown'},complete?
     t(`全部未完成：原生 ${counts.task} · 应用 ${counts.app} · 自建 ${counts.self}`,`All open: native ${counts.task} · apps ${counts.app} · personal ${counts.self}`):
     t('部分来源尚未就绪，暂不显示总数','Waiting for all sources before showing totals')),
    h('div',{className:'xwb-toolbar'},tabs([['all','全部','All'],['task','任务','Tasks'],['app','应用','Apps'],['self','自建','Personal']],source,selectSource),
    h('div',{className:'xwb-actions'},
     h('select',{value:filter,'aria-label':t('待办状态','Status'),onChange:e=>selectFilter(e.target.value)},
      h('option',{value:'open'},t('待完成','Open')),h('option',{value:'done'},t('已完成','Done')),h('option',{value:'all'},t('全部','All'))),
     h('select',{value:areaFilter,'aria-label':t('筛选分类','Filter category'),onChange:e=>selectArea(e.target.value)},
      h('option',{value:'all'},t('全部分类','All categories')),h('option',{value:'work'},t('工作','Work')),h('option',{value:'learning'},t('学习与成长','Learning & growth'))),
     (source==='app'||source==='all')&&h('button',{onClick:refresh},t('刷新应用待办','Refresh app tasks')))),
    (source==='app'||source==='all')&&sources.filter(s=>s.state!=='ready').map(s=>
     h('small',{key:s.panelId,role:'status'},s.label,' · ',states[s.state])),
    (source==='task'||(hasNative&&filter!=='done'&&areaFilter==='all'))&&nativeMessage&&h('small',{role:'status'},nativeMessage),
    h('div',{className:'xwb-list'},visible.map(x=>x.source==='task'?nativeRow(x):x.source==='app'?h('div',{key:x.id,className:'xwb-row'},
     h('span',null,h(x.done?'s':'b',null,x.text),h('br'),h('small',null,x.label,t(' · 任务 #',' · Task #'),x.sourceId,' · ',x.done?t('已完成','Done'):t('待完成','Open'),' · ',x.due||t('无截止日期','No deadline'))),
     h('button',{onClick:()=>open(x.panelId)},t('去应用处理','Open source'))):h('div',{key:x.id,className:'xwb-row'},h('label',null,
     h('input',{type:'checkbox',checked:x.done,disabled:saving,onChange:()=>request('set',{id:x.id,done:!x.done})}),
      h('span',null,h(x.done?'s':'b',null,x.text),h('br'),h('small',null,t('自建 · ','Personal · '),x.done?t('已完成','Done'):t('待完成','Open'),' · ',x.area==='learning'?t('学习与成长','Learning & growth'):t('工作','Work'),x.due?' · '+x.due:''))),
     h('button',{disabled:busy,onClick:()=>task('todo','',x)},t('拆解','Plan')),
     h('button',{disabled:saving,onClick:()=>request('remove',{id:x.id})},t('移除','Remove')))),
     !visible.length&&todo&&(source==='task'?!nativeMessage&&h('p',null,t('当前没有原生待处理请求','No native requests')):
      source==='all'&&areaFilter==='all'&&filter!=='done'&&nativeMessage?null:
      source==='app'&&!sources.length?h('p',null,t('暂无应用待办来源','No app sources')):
      (source==='self'||!sources.length||sources.some(s=>s.state==='ready'))&&h('p',null,t('当前筛选暂无正式待办','No matching tasks')))),
    loginScope&&h(Suggestions,{key:loginScope,ctx,t,scope:loginScope,open,onCount:setSuggestionCount,atlas:sources.find(s=>s.panelId==='xruns-partner-atlas-main'),show:hasNative&&areaFilter==='all'&&filter!=='done'}),
    source==='self'&&h('form',{className:'xwb-add',onSubmit:e=>{e.preventDefault();if(draft.trim())void request('add',{text:draft.trim(),area,due})}},
     h('input',{value:draft,disabled:saving||!todo,maxLength:500,'aria-label':t('新增个人待办','Add a personal task'),placeholder:t('新增个人待办','Add a personal task'),onChange:e=>edit(e.target.value)}),
     h('select',{value:area,'aria-label':t('分类','Category'),onChange:e=>category(e.target.value)},h('option',{value:'work'},t('工作','Work')),h('option',{value:'learning'},t('学习与成长','Learning & growth'))),
     h('input',{type:'date',value:due,'aria-label':t('截止日期','Due date'),onChange:e=>date(e.target.value)}),
     h('button',{className:'xwb-primary',disabled:!todo||saving||!draft.trim()},t('添加','Add'))),
    (notice||source==='self')&&h('small',{role:'status'},notice||t('自建待办仅保留至退出登录或插件重载。','Personal tasks last until sign-out or plugin reload.')));
   const metrics=h('div',{className:'xwb-metrics'},data.metrics.map(([title,value])=>h('section',{key:title},h('small',null,title),h('strong',null,value))));
   const daily=h('section',null,h('h2',null,t('团队日报 · 示例','Team brief · Sample')),
    data.report.map(([name,id,body])=>h('article',{key:id},h('b',null,name),h('p',null,body))),
    h('button',{disabled:busy,onClick:()=>task('report',data.report.map(([name,,body])=>name+'：'+body).join('\n'))},t('在会话中整理','Prepare in chat')));
   const ranks=h('section',null,h('h2',null,t('使用排行 · 昨日示例','Usage · Sample')),
    tabs([['active','应用日活','Active'],['model','模型成本','Model'],['app','应用成本','App'],['github','GitHub 项目','GitHub']],rank,selectRank),
    h('div',{className:'xwb-list'},rankBars(data.ranks[rank]).map(([name,value,width],i)=>h('div',{key:name,className:'xwb-row xwb-rank'},
     h('small',null,i+1),h('span',null,name,h('span',{className:'xwb-track','aria-hidden':true},h('i',{style:{width}}))),
     h('b',null,rank==='github'?value+' PR':rank==='active'?value+t(' 人',' users'):'¥'+value.toFixed(2))))));
   const quick=h(Shortcuts,{key:scope.current,ctx,t,apps,renderFactorySlot,task,busy,prefs,saving,open,save:groups=>request('prefs',{groups})});
   return h('div',{ref:panel,className:'xwb-root','data-view':personal?'personal':'team',style:{colorScheme:scheme}},h('style',null,css),
    h('div',{className:'xwb-scroll'},h('div',{className:'xwb-page'},
     h('header',null,h('h1',null,personal?t('个人工作台','Personal workbench'):t('团队工作台','Team workbench')),
      h('select',{'aria-label':t('切换工作台','Switch view'),value:personal?'personal':'team',onChange:e=>set(e.target.value==='personal')},
       h('option',{value:'team'},t('团队','Team')),h('option',{value:'personal'},t('个人','Personal')))),
     !personal&&h('small',null,t('指标、日报及排行为示例，应用入口使用当前宿主。','Metrics, brief and ranking are samples. App links use Harness.')),
     !personal&&metrics,
     personal?h(R.Fragment,null,tasks,quick):
      h('div',{className:'xwb-grid'},h('div',null,daily,quick,ranks),h('div',null,tasks)))),
    h('form',{className:'xwb-launch',onSubmit:e=>{e.preventDefault();task('general',input)}},
     h('textarea',{value:input,maxLength:3000,rows:2,'aria-label':t('任务内容','Task'),onChange:e=>type(e.target.value),placeholder:t('描述任务，在原生会话中核对后发送','Describe a task and review it in chat')}),
     h('small',{role:'status'},busy?t('正在打开原生会话…','Opening chat…'):error||t('追加到已有草稿，核对后再发送。','Appends to drafts. Review before sending.')),
     h('button',{className:'xwb-primary',disabled:busy||!input.trim(),type:'submit'},t('进入会话','Open chat'))));
  }
  ctx.slots.inject('main',()=>ctx.slots.register({name:'main',key},Panel));
  ctx.slots.inject('sidebar.panellist',()=>ctx.slots.register({name:'sidebar.panellist',id:key,order:-10,label:()=>t('工作台','Workbench')},
   ({size})=>h('svg',{width:size,height:size,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',strokeWidth:1.8,'aria-hidden':true},
    h('rect',{x:3,y:4,width:18,height:16,rx:3}),h('path',{d:'M3 10h18M10 10v10'}))));
 }};
}});
