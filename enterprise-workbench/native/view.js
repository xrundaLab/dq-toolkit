// Bundled statically: no eval, iframe, external script, Host DOM lookup or network fallback.
window.__ModuleLoader__.load({id:'@local/xruns-workbench-native',factory(require){
 const React=require('react'),h=React.createElement;
 /* TRANSPORT */
 function mount(document,nativeBridge){
  document.innerHTML=/* MARKUP */'';
  /* WORKBENCH */
  return ()=>{invalidateSession();clearTimeout(toastTimer);account=null;document.replaceChildren()};
 }
 return {inject:['slots','locale','remote','remote:commands','connection'],apply(ctx){
  const copy=(zh,en)=>ctx.locale.resolveText({zh,en});
  function Window({slotId,exit,scheme}){
   const box=React.useRef(),dialog=React.useRef();
   const [status,setStatus]=React.useState(copy('正在核验会话…','Checking session…'));
   React.useLayoutEffect(()=>{
    const root=box.current.shadowRoot||box.current.attachShadow({mode:'open'});
    const modal=dialog.current;modal.showModal();let active=true,bridge,unmount;
    const clear=()=>{unmount?.();unmount=null;root.replaceChildren()};
    void connect(ctx,slotId,reason=>{
     if(active){clear();if(reason)setStatus(reason);else exit()}
    }).then(link=>{
     if(!link)return;
     if(!active){link.close();return}
     bridge=link;unmount=mount(root,link);setStatus('');
    }).catch(()=>{if(active){clear();setStatus(copy('工作台加载失败，请关闭后重试。','Could not load. Reopen to retry.'))}});
    return ()=>{active=false;clear();bridge?.close();modal.close()};
   },[slotId]);
   return h('dialog',{ref:dialog,onCancel:exit,'aria-label':copy('企业工作台','Workbench'),
    style:{colorScheme:scheme,padding:0,width:'100vw',height:'100dvh',maxWidth:'100vw',maxHeight:'100dvh',margin:0,border:0,color:'var(--dsw-alias-label-primary)',background:'Canvas'}},
    h('div',{style:{display:'flex',alignItems:'center',justifyContent:'space-between',padding:'0 16px',height:40,borderBottom:'1px solid var(--dsw-alias-border-l1)'}},
     h('span',null,copy('宿主模型 · 输入留痕 · 仅用虚构数据','Host model · Inputs logged · Test data only')),
     h('button',{onClick:exit,style:{color:'inherit',cursor:'pointer'}},copy('关闭并清空','Close and clear'))),
    status&&h('p',{role:'status',style:{padding:24}},status),h('div',{ref:box,'data-scheme':scheme,style:{height:'calc(100% - 41px)'}}));
  }
  function Entry({sessionId,useTheme}){
   const scheme=useTheme(s=>s.active.colorScheme);
   const [opened,open]=React.useState(null);
   React.useLayoutEffect(()=>{if(opened!==sessionId)open(null)},[sessionId]);
   return h(React.Fragment,null,h('button',{type:'button',onClick:()=>open(sessionId),
    style:{color:'var(--dsw-alias-label-primary)',background:'transparent',cursor:'pointer',borderRadius:8,padding:'3px 9px',border:'1px solid var(--dsw-alias-border-l1)'}},copy('企业工作台','Workbench')),
    opened&&opened===sessionId&&h(Window,{key:sessionId,slotId:sessionId,scheme,exit:()=>open(null)}));
  }
  ctx.slots.inject('conversation.composer.dock',()=>ctx.slots.register({name:'conversation.composer.dock',id:'xruns-workbench-v03',order:3},Entry));
 }};
}});
