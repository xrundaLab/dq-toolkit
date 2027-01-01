window.__ModuleLoader__.load({id:'@local/xruns-workbench-insight-probe',factory(){
 /* extraction */
 return {inject:['sessions','workspaces','uiSession','uiWorkspace','remote','remote:session','connection'],apply(ctx){
  ctx.effect(()=>{
   const life=new AbortController(),signal=life.signal;
   const call=async(op,b)=>{
    const response=await ctx.connection.rpc.call('/xwb-insight-probe',op,b,AbortSignal.any([signal,AbortSignal.timeout(16000)]));
    if(!response.ok)throw Error('Probe unavailable');return response.value;
   };
   async function run(){
    while(!signal.aborted){
     const ticket=await call('wait',{});if(!ticket)return;
     if(ticket.busy){await new Promise(r=>setTimeout(r,800));continue}
     const {target,job}=ticket;
     try{
      const catalog=candidates(ctx.sessions.list.getSnapshot(),ctx.workspaces.list.getSnapshot(),target);
      const ids=await call('select',{job,ids:catalog.slice(0,60).map(x=>x.id)});
      if(!ids)return;
      const data=[];
      for(const id of ids){
       const row=catalog.find(x=>x.id===id);
       data.push(row?await sample(ctx,row,target,signal,ticket.review):{error:'not-visible'});
      }
      await call('finish',{job,data});
     }catch{await call('finish',{job,data:null})}
    }
   }
   void run().catch(()=>{});
   return ()=>life.abort();
  });
 }};
}});
