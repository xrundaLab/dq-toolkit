// One outstanding operation per view. Only Remote commands receive the slot's
// routing argument; the workbench payload never contains a Host identity.
export async function connect(ctx,slotId,closed){
 const life=new AbortController(),connection=ctx.connection;
 let key,seq=0,pending;
 const initial=connection.generation.getSnapshot();
 const unsubscribe=connection.generation.subscribe(()=>{
  if(initial!==connection.generation.getSnapshot())end('连接已变化，请重新打开工作台');
 });
 function end(reason){
  if(life.signal.aborted)return;
  life.abort();unsubscribe();pending?.reject(Error('CLOSED'));pending=null;
  if(key)void connection.rpc.call('/wb-native','close',{key}).catch(()=>{});
  closed(reason);
 }
 async function rpc(op,payload,ms=16000){
  const r=await connection.rpc.call('/wb-native',op,payload,AbortSignal.any([life.signal,AbortSignal.timeout(ms)]));
  life.signal.throwIfAborted();if(!r.ok)throw Error('CLOSED');return r.value;
 }
 async function command(payload){
  const r=await ctx.remote.commands.execute(slotId,'/wb-native '+JSON.stringify(payload),[],AbortSignal.any([life.signal,AbortSignal.timeout(52000)]));
  life.signal.throwIfAborted();
  if(!r.ok||r.value?.result.kind!=='success')throw Error('CLOSED');
 }
 async function follow(){
  while(!life.signal.aborted){
   const frame=await rpc('next',{key});
   const active=pending;
   if(!active||frame.seq!==active.seq)continue;
   if(frame.kind==='preview'){if(!active.cancelled)active.preview?.(frame.text);continue}
   pending=null;
   if(active.cancelled||frame.kind==='failure'){
    const reason=active.cancelled?'cancelled':frame.reason;
    active.reject(Object.assign(Error(({timeout:'等待模型超时',cancelled:'已取消',invalid:'请检查内容与截止日期'})[reason]||'模型或业务请求失败'),{status:400}));
   }else if(frame.kind==='done')active.resolve(frame.value);
   else{active.reject(Error('CLOSED'));throw Error('CLOSED')}
  }
 }
 const lost=()=>end('会话、账号或模型已变化，或连接已断开。请重新打开工作台。');
 try{
  key=await rpc('open',{});
  await command({key,op:'bind'});
  void follow().catch(lost);
 }catch{end('无法绑定当前会话，请检查润思登录、模型选择及连接。');return}
 return {
  request(path,data,preview){
   if(life.signal.aborted||pending)return Promise.reject(Error('工作台不可用或正忙'));
   const task=Promise.withResolvers();pending={...task,seq:++seq,preview};
   void command({key,op:path.slice(5),seq,data:data??{}}).catch(lost);
   return task.promise;
  },
  cancel(){if(!pending||pending.cancelled)return;pending.cancelled=true;void rpc('cancel',{key,seq:pending.seq}).catch(lost)},
  close:()=>end('')
 };
}
