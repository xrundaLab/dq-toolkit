import {createServer} from 'node:http';
import {DatabaseSync} from 'node:sqlite';
import {randomBytes,randomUUID,createHash,timingSafeEqual} from 'node:crypto';
import {readFileSync,mkdirSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createAtlas} from './atlas.mjs';
import {createModel} from './model.mjs';
import {modelTurn} from './model-turn.mjs';
import {calendarDate} from './date.mjs';
const here=dirname(fileURLToPath(import.meta.url));
const sha=x=>createHash('sha256').update(String(x)).digest('hex');
const fail=(status,message)=>Object.assign(Error(message),{status});
const clean=(x,n=2000)=>typeof x==='string'?x.trim().slice(0,n):'';
const due=x=>{if(x==null||x==='')return '';if(!calendarDate(x))throw fail(400,'截止日期无效，请填写实际存在的日期（YYYY-MM-DD）');return x};
const users={dq:{name:'示例用户'},colleague:{name:'示例同事'}};
const sample=[
{id:'a',name:'示例伙伴 A',type:'客户',project:'品牌官网项目',stage:'需求确认',next:'核对需求范围与素材清单',timeline:[['12-29','首次沟通，了解品牌官网目标'],['12-30','补充素材范围，待核对需求']]},
{id:'b',name:'示例伙伴 B',type:'渠道',project:'科技企业服务合作',stage:'初步沟通',next:'预约下一次合作交流',timeline:[['12-27','登记渠道伙伴'],['12-30','讨论首轮合作方式']]},
{id:'c',name:'示例伙伴 C',type:'客户',project:'数字化试点',stage:'方案准备',next:'整理试点方案与反馈问题',timeline:[['12-26','收集初始需求'],['12-30','准备试点方案初稿']]}];
const selfSeed=user=>user==='dq'?[{id:'s1',text:'确认客户方案',category:'self',source:'自主创建 · 示例',done:false,area:'work'},{id:'s2',text:'整理 Agent Harness 学习笔记',category:'self',source:'自主创建 · 示例',done:false,area:'learning'}]:[];
function workspace({dbPath,passwords,atlas,model,native=false}){
 if(dbPath!==':memory:')mkdirSync(dirname(dbPath),{recursive:true});
 if(!native&&(atlas.enabled||model.enabled)&&(!passwords?.dq||!passwords?.colleague||passwords.dq===passwords.colleague||[passwords.dq,passwords.colleague].some(p=>p.length<12||p==='xruns-local-demo')))throw Error('External services require distinct non-default account passwords (minimum 12 chars)');
 const db=new DatabaseSync(dbPath);db.exec(`PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS sessions(hash TEXT PRIMARY KEY,uid TEXT NOT NULL,expires INTEGER NOT NULL); CREATE TABLE IF NOT EXISTS workspace(uid TEXT PRIMARY KEY, data TEXT NOT NULL); CREATE TABLE IF NOT EXISTS mock_tasks(uid TEXT NOT NULL,id TEXT NOT NULL,data TEXT NOT NULL,PRIMARY KEY(uid,id));`);
  // Bind before serving requests or clearing sessions. Never bind to rotating secrets.
  try{
   const scope=JSON.stringify({mode:atlas.enabled?'atlas':'mock',model:!!model.enabled,
    origin:atlas.enabled?new URL(atlas.home).origin:null,
    users:atlas.enabled?Object.keys(users).sort().map(uid=>[uid,atlas.sourceUserFor(uid)]):[]});
   db.exec('BEGIN IMMEDIATE; CREATE TABLE IF NOT EXISTS source_binding(id INTEGER PRIMARY KEY CHECK(id=1),scope TEXT NOT NULL)');
   const prior=db.prepare('SELECT scope FROM source_binding WHERE id=1').get();
   if(!prior){
    const populated=db.prepare('SELECT 1 FROM workspace UNION ALL SELECT 1 FROM mock_tasks UNION ALL SELECT 1 FROM sessions LIMIT 1').get();
    if(populated)throw Error('旧库缺少来源绑定，已拒绝复用。请保留原库并指定新的 WB_DB');
    db.prepare('INSERT INTO source_binding VALUES(1,?)').run(scope);
   }else if(prior.scope!==scope)throw Error('运行模式、星图实例或源账号映射已变化，请指定新的 WB_DB');
   if(atlas.enabled||model.enabled)db.exec('DELETE FROM sessions');
   db.exec('COMMIT');
  }catch(e){if(db.isTransaction)db.exec('ROLLBACK');db.close();throw e}
  const get=user=>{const x=db.prepare('SELECT data FROM workspace WHERE uid=?').get(user);return x?JSON.parse(x.data):{tasks:[],self:selfSeed(user),prefs:{workbench:'team',fav:['brief','editor','creator']}}};
 const put=(user,x)=>db.prepare('INSERT INTO workspace VALUES(?,?) ON CONFLICT(uid) DO UPDATE SET data=excluded.data').run(user,JSON.stringify(x));
 const mockList=user=>sample.filter(x=>user==='dq'?x.id!=='c':x.id==='c');
 const mockTasks=user=>db.prepare('SELECT data FROM mock_tasks WHERE uid=?').all(user).map(x=>JSON.parse(x.data));
 const mockSave=(user,t)=>db.prepare('INSERT INTO mock_tasks VALUES(?,?,?) ON CONFLICT(uid,id) DO UPDATE SET data=excluded.data').run(user,t.id,JSON.stringify(t));
 const locks=new Map();async function serialize(user,f){const prior=locks.get(user)||Promise.resolve();const job=prior.catch(()=>{}).then(f);locks.set(user,job);try{return await job}finally{if(locks.get(user)===job)locks.delete(user)}}
 async function provider(user){if(!atlas.enabled)return {mode:'mock',items:mockList(user),todos:mockTasks(user),status:'样例数据'};try{return {mode:'real',items:await atlas.list(user),todos:await atlas.tasks(user),status:'已授权读取'}}catch(e){return {mode:'real',items:[],todos:[],status:e.status===403||e.status===401?'未授权或已撤权':'读取失败',error:true}}}
 function findConversation(w,id){const t=w.tasks.find(t=>t.id===id);if(!t)throw fail(404,'会话不存在');return t}
 function findTurn(t,id){const v=t.turns.find(v=>v.id===id);if(!v)throw fail(404,'草稿不存在');return v}
 async function snapshot(user,w){
  const p=await provider(user);
  // real details are loaded fresh on request; never persist API business content.
  if(atlas.enabled&&!p.error){
    const refs=new Set(w.tasks.flatMap(t=>t.turns.filter(v=>v.kind==='detail').map(v=>v.partner)).slice(-12));
    for(const ref of refs){const i=p.items.findIndex(x=>x.id===ref);if(i>=0)try{p.items[i]=await atlas.detail(user,ref)}catch{p.items.splice(i,1)}}
    for(const t of w.tasks)for(const v of t.turns)if(v.remoteDraft&&p.items.some(x=>x.id===v.partner)){
     try{
      const d=await atlas.draftStatus(user,v.remoteDraft);
      v.status=String(d.id)!==String(v.remoteDraft)||String(d.customer_id)!==v.partner?'unavailable':
       d.status==='confirmed'&&d.formal_written===true?'confirmed':d.status==='abandoned'?'cancelled':
       d.status==='pending_confirmation'?'remotePending':d.status==='failed'?'failed':'unavailable';
     }catch{v.status='unavailable'}
    }
  }
  // unauthorized history should not expose cached partner data or actionable drafts.
  const visible=new Set(p.items.map(x=>x.id));
  const tasks=w.tasks.map(t=>({...t,
    ...(t.turns[0]?.partner&&!visible.has(t.turns[0].partner)?{title:'关联业务当前不可访问',prompt:''}:{}),
    partner:visible.has(t.partner)?t.partner:null,panel:t.panel&&visible.has(t.panel.partner)?t.panel:null,turns:t.turns.map(v=>v.partner&&!visible.has(v.partner)?{id:v.id,p:'[关联业务当前不可访问]',kind:'text',text:'无权限、已撤权或读取失败。请重新授权后查询。'}:v)}));
  return {user:{id:user,name:users[user].name},tasks,todos:[...w.self,...p.todos],prefs:w.prefs,atlas:{mode:p.mode,items:p.items,status:p.status,home:atlas.home||null,error:!!p.error},model:model.enabled?'configured':'not-configured',modelTools:!!model.toolMode};
 }
 async function turn(user,w,t,prompt,explicit,model){
  const v={id:randomUUID(),p:prompt,kind:'text',text:''};
  // Explicit UI selections and local reminders do not need a model round trip.
  const personal=/^(?:请)?(?:提醒我|帮我(?:创建|添加|记一个|记下)(?:一个)?待办|给我(?:创建|添加)(?:一个)?待办)/;
  if(model.toolMode&&!explicit&&!personal.test(prompt)){
   try{
    await modelTurn(model,()=>provider(user),t,v);
   }catch(error){if(model.native)throw error;v.text='模型调用失败或工具请求无效，未执行操作。请重试。'}
   t.turns.push(v);return v;
  }
  const p=await provider(user);
  const matched=explicit?p.items.find(x=>x.id===explicit):p.items.find(x=>prompt.includes(x.name));
  if(explicit&&!matched)throw fail(404,'业务对象不存在或无权限');
  if(matched)t.partner=matched.id;
  const isAtlas=!!matched||/伙伴|星图|商机|客户跟进|客户进展|跟进.*客户|哪些客户/.test(prompt);
  const action=/创建|新增|添加|安排|记录|登记|记下|生成|准备/.test(prompt)&&/跟进|待办|任务/.test(prompt);
  const self=personal.test(prompt)&&!explicit&&(model.toolMode||!isAtlas);
  if(self){v.kind='selfDraft';v.draft={text:prompt.replace(personal,'').replace(/^[：:，, ]*/,'')||prompt,due:'',notes:'',area:'work'};v.status='pending'}
  else if((isAtlas||((action||/详情|时间线|进展/.test(prompt))&&t.partner))&&p.error){v.text='伙伴星图当前'+p.status+'，没有使用样例冒充实际结果。'}
  else if(action&&(isAtlas||t.partner)){const x=p.items.find(x=>x.id===t.partner);if(!x){v.kind='choose';v.text='请选择有权访问的伙伴。'}else{v.kind='draft';v.partner=x.id;v.draft={text:prompt.includes('一条跟进待办')?x.next:prompt,notes:'',due:''};v.status='pending'}}
  else if(matched||(/详情|时间线|进展|具体|记录/.test(prompt)&&t.partner)){const x=p.items.find(x=>x.id===t.partner);if(!x){v.text='未获得该对象的访问权限。'}else{if(atlas.enabled)await atlas.detail(user,x.id);v.kind='detail';v.partner=x.id;t.panel={type:'timeline',partner:x.id}}}
  else if(isAtlas){v.kind='list'}
  else {if(model.enabled){try{v.text=await model.reply(prompt,t.turns.filter(x=>x.kind==='text'&&x.modelResponse));v.modelResponse=true}catch(error){if(model.native)throw error;v.text='模型调用失败，请稍后重试。'}}else v.text='已保存你的问题。当前模型未配置；可以使用已接入的业务工具或创建个人待办。'}
  t.turns.push(v);return v;
 }
 async function action(user,path,b,transport=model){
  if(path==='/api/state')return serialize(user,()=>snapshot(user,get(user)));
  if(path.startsWith('/api/partner/')){
   const ref=decodeURIComponent(path.slice(13));const x=atlas.enabled?await atlas.detail(user,ref):mockList(user).find(x=>x.id===ref);
   if(!x)throw fail(404,'无权访问');return x;
  }
  return serialize(user,async()=>{
   const w=get(user);let selected;
   if(path==='/api/conversation'){const prompt=clean(b.prompt,4000);if(!prompt)throw fail(400,'请输入任务内容');const t=b.id?findConversation(w,b.id):{id:randomUUID(),title:prompt.slice(0,60),prompt,kind:'generic',turns:[],draft:'',partner:null,panel:null};if(!b.id)w.tasks.push(t);await turn(user,w,t,prompt,b.partner,transport);selected=t.id}
   else if(path==='/api/draft'){const t=findConversation(w,b.conversation),v=findTurn(t,b.id);if(!['selfDraft','draft'].includes(v.kind))throw fail(400,'不是草稿');selected=t.id;
    if(v.status==='pending'){
     if(b.action==='cancel'){v.status='cancelled'}
     else if(b.action==='confirm'){const text=clean(b.text,500);if(!text)throw fail(400,'待办内容不能为空');const form={text,due:due(b.due),notes:clean(b.notes,2000),area:b.area==='learning'?'learning':'work'};
      if(v.kind==='selfDraft'){w.self.push({id:'draft-'+v.id,text,source:'任务会话 · 个人待办',category:'task',to:'resume:'+t.id,done:false,...form});v.status='confirmed'}
      else if(atlas.enabled){const draft=await atlas.draft(user,v.partner,form,'wb-'+v.id);v.remoteDraft=draft.id;v.status='remotePending'}
      else{const p=mockList(user).find(x=>x.id===v.partner);if(!p)throw fail(404,'业务对象不存在');mockSave(user,{id:'draft-'+v.id,text:p.name+' · '+text,category:'app',source:'伙伴星图 · 隔离模拟',done:false,atlasLocal:true,partner:p.id,to:'atlasDetail:'+p.id,due:form.due,notes:form.notes,area:'work'});v.status='confirmed'}v.draft=form
     }else throw fail(400,'操作无效');
    }
   }
   else if(path==='/api/todo'){if(b.action==='create'){const text=clean(b.text,500);if(!text)throw fail(400,'待办内容不能为空');w.self.push({id:randomUUID(),text,category:'self',source:'自主创建',done:false,due:due(b.due),area:b.area==='learning'?'learning':'work'})}else{const todo=w.self.find(x=>x.id===b.id);if(!todo)throw fail(404,'待办不存在');if(b.action==='toggle')todo.done=b.done===true;else if(b.action==='remove')w.self=w.self.filter(x=>x.id!==b.id);else throw fail(400,'操作无效')}}
   else if(path==='/api/mock-complete'){if(atlas.enabled)throw fail(403,'真实任务在星图处理');const x=mockTasks(user).find(x=>x.id===b.id);if(!x)throw fail(404,'任务不存在');x.done=true;mockSave(user,x)}
   else if(path==='/api/prefs'){if(['team','personal'].includes(b.workbench))w.prefs.workbench=b.workbench;if(Array.isArray(b.fav))w.prefs.fav=[...new Set(b.fav.filter(x=>['brief','crm','mall','creator','editor','video','edu','mdt','nurse','guide'].includes(x)))];}
   else throw fail(404,'不存在');
   transport.check?.();put(user,w);return {...await snapshot(user,w),selected};
  });
 }
 return {db,action};
}

// One private in-memory fixture per authenticated Host view; never listen on HTTP.
export function nativeWorkspace(){
 const {db,action}=workspace({dbPath:':memory:',atlas:createAtlas(),model:{enabled:true,toolMode:true},native:true});
 return {run:(path,data,model)=>action('dq',path,data,model),close:()=>db.close()};
}
export function createApp({dbPath=':memory:',password='xruns-local-demo',passwords=null,atlas=createAtlas(),model=createModel(),allowedOrigin=null}={}){
 const {db,action}=workspace({dbPath,passwords,atlas,model});
 async function body(req){if(!String(req.headers['content-type']||'').startsWith('application/json'))throw fail(415,'需要 JSON');let s='';for await(const b of req){s+=b;if(s.length>100000)throw fail(413,'请求过大')}try{return JSON.parse(s||'{}')}catch{throw fail(400,'JSON 无效')}}
 const send=(res,status,obj,extra={})=>{res.writeHead(status,{'content-type':'application/json; charset=utf-8','cache-control':'no-store',...extra});res.end(JSON.stringify(obj))};
 const session=req=>{const token=String(req.headers.cookie||'').match(/(?:^|;\s*)wb_v02_session=([^;]+)/)?.[1];return token&&db.prepare('SELECT uid FROM sessions WHERE hash=? AND expires>?').get(sha(token),Date.now())?.uid};
 const app=createServer(async(req,res)=>{
 try{
  const url=new URL(req.url,'http://localhost'),path=url.pathname,method=req.method;
  if(method==='GET'&&(path==='/'||path==='/app.js')){const html=path==='/';res.writeHead(200,{'content-type':html?'text/html; charset=utf-8':'text/javascript; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff','content-security-policy':"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'"});return res.end(readFileSync(resolve(here,'public',html?'index.html':'app.js')))}
  if(path==='/api/health'&&method==='GET')return send(res,200,{ok:true});
  if(!path.startsWith('/api/'))throw fail(404,'不存在');
  if(!['GET','HEAD'].includes(method)){const origin=req.headers.origin;if(origin&&origin!==(allowedOrigin||'http://'+req.headers.host))throw fail(403,'跨站请求已拒绝')}
  if(path==='/api/login'&&method==='POST'){const x=await body(req);if(!Object.hasOwn(users,x.user)||!timingSafeEqual(Buffer.from(sha(x.password)),Buffer.from(sha(passwords?.[x.user]||password))))throw fail(401,'账号或密码不正确');const token=randomBytes(32).toString('hex');db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(sha(token),x.user,Date.now()+86400000);return send(res,200,{ok:true},{'set-cookie':'wb_v02_session='+token+'; HttpOnly; SameSite=Strict; Path=/; Max-Age=86400'})}
  const user=session(req);if(!user)throw fail(401,'请登录');
  if(path==='/api/logout'&&method==='POST'){const token=String(req.headers.cookie).match(/wb_v02_session=([^;]+)/)?.[1];db.prepare('DELETE FROM sessions WHERE hash=?').run(sha(token));return send(res,200,{ok:true},{'set-cookie':'wb_v02_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0'})}
  if(path==='/api/state'||path.startsWith('/api/partner/')){
   if(method!=='GET')throw fail(404,'不存在');
   return send(res,200,await action(user,path));
  }
  if(method!=='POST')throw fail(404,'不存在');
  return send(res,200,await action(user,path,await body(req)));
 }catch(e){return send(res,e.status||500,{error:e.status?e.message:'请求失败，请稍后重试'})}
 });
 app.on('close',()=>db.close());return app;
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const cfg=process.env;const atlas=createAtlas({base:cfg.ATLAS_URL,accounts:{dq:{token:cfg.ATLAS_TOKEN_DQ,sourceUser:cfg.ATLAS_USER_DQ},colleague:{token:cfg.ATLAS_TOKEN_COLLEAGUE,sourceUser:cfg.ATLAS_USER_COLLEAGUE}}});
 const model=createModel({url:cfg.MODEL_URL,key:cfg.MODEL_KEY,name:cfg.MODEL_NAME,toolMode:cfg.MODEL_TOOLS==='1'});
 const port=Number(cfg.PORT)||3042;
 createApp({dbPath:cfg.WB_DB||resolve(here,atlas.enabled||model.enabled?'data/connected.sqlite':'data/workbench.sqlite'),password:cfg.WB_PASSWORD||'xruns-local-demo',passwords:atlas.enabled||model.enabled?{dq:cfg.WB_PASSWORD_DQ,colleague:cfg.WB_PASSWORD_COLLEAGUE}:null,atlas,model}).listen(port,'127.0.0.1',()=>console.log('xRunS Workbench Demo: http://127.0.0.1:'+port+' · LOCAL ONLY'));
}
