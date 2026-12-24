// One paid slot followed by two natural slots; rotate each pool independently.
function selectCinemaReel(items,orders,failed,state,now,naturalSlots=2){
 const all=items.filter(c=>c.status==='published'&&c.type==='video'&&!failed.has(c.id))
 const paid=orders.filter(o=>o.type===4&&o.start<=now&&o.end>now)
  .sort((a,b)=>a.start-b.start||a.id.localeCompare(b.id)).map(o=>all.find(c=>c.id===o.cid)).filter(Boolean)
 const natural=all.filter(c=>!paid.some(p=>p.id===c.id))
 let {paidAt,naturalAt,phase}=state
 let current=null
 if(paid.length&&!natural.length){current={id:paid[paidAt++%paid.length].id,paid:true};phase=0}
 else if(paid.length&&phase===0){current={id:paid[paidAt++%paid.length].id,paid:true};phase=1}
 else if(natural.length){current={id:natural[naturalAt++%natural.length].id,paid:false};phase=paid.length?(phase+1)%(naturalSlots+1):0}
 return {current,paidAt,naturalAt,phase}
}
// Cinema views share the Mall session and action API.
const cinemaUI=(()=>{
 const labels={video:'视频',article:'图文',web:'网页'}
 let filter='all',query='',mineOnly=false,library=[],imported=null,current=null,paidAt=0,naturalAt=0,phase=0,loop=false,failed=new Set(),video=null
 const viewed=new Set()
 let uploadRetry=null
 let imageDraft=[],imageProject=null
 const items=()=>db.cinema||[]
 const find=id=>items().find(c=>c.id===id)
 const published=()=>items().filter(c=>c.status==='published')
 const own=c=>c.owner===me.id
 const media=id=>'/media/'+encodeURIComponent(id)
 const open=(c,label='查看内容',cls='link')=>btn('cinema-open:'+c.id,label,cls)
 const person=c=>U(c.owner)||{name:'成员',face:0}
 const shop=c=>person(c).shop?.name||'未开店'
 const date=n=>new Date(n).toLocaleDateString('zh-CN',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit'})
 const duration=n=>Math.floor(n/60)+':'+String(n%60).padStart(2,'0')
 const identity=c=>'<div class="cinema-person">'+avatar(person(c),30)+'<div><b>'+esc(person(c).name)+'</b><small>'+esc(shop(c))+' · '+date(c.published||c.updated)+'</small></div></div>'
 const cover=c=>c.cover?'url("'+media(c.cover)+'")':c.type==='article'&&c.images?.length?'url("'+media(c.images[0])+'")':null
 function card(c){
  const bg=cover(c)
  return '<article class="cinema-card"><button type="button" data-act="cinema-open:'+c.id+'" class="cinema-cover cover-'+c.type+'" '+
   (bg?'style="background-image:'+esc(bg)+'"':'')+' aria-label="打开 '+esc(c.title)+'">'+
   '<span class="cover-mark">'+icon(c.type==='video'?'Play':c.type==='article'?'Newspaper':'Globe',28)+'</span>'+
   '<span class="cover-type">'+labels[c.type]+'</span>'+(c.duration?'<span class="cover-duration">'+duration(c.duration)+'</span>':'')+'</button>'+
   '<div class="cinema-card-body"><h3>'+open(c,esc(c.title))+'</h3><p>'+esc(c.summary||'暂无简介')+'</p>'+identity(c)+
   '<div class="cinema-stats">'+icon('Eye',15)+' '+c.views+' <span>·</span> '+icon('Heart',15)+' '+c.likes+'</div></div></article>'
 }
 function results(){
  const q=query.toLowerCase().trim()
  const rows=published().filter(c=>(filter==='all'||c.type===filter)&&(!q||[c.title,c.summary,person(c).name,c.external?.name].join(' ').toLowerCase().includes(q)))
  return rows.length?'<div class="cinema-grid">'+rows.map(card).join('')+'</div>':
   '<div class="cinema-empty">'+icon('Camera',30)+'<h3>暂无符合条件的内容</h3><p>尝试其他筛选，或发布第一条内容。</p>'+btn('cinema-new','发布内容','purple')+'</div>'
 }
 function next(){
  const s=selectCinemaReel(items(),db.orders,failed,{paidAt,naturalAt,phase},Date.now(),db.cinemaConfig?.naturalSlots??2)
  current=s.current;paidAt=s.paidAt;naturalAt=s.naturalAt;phase=s.phase
 }
 function choose(){
  if(!current||!published().some(c=>c.id===current.id&&c.type==='video'&&!failed.has(c.id)))next()
  return current?find(current.id):null
 }
 function stage(){
  const c=choose()
  return '<section class="cinema-stage" aria-label="影院自然展映"><div class="stage-copy"><div class="cinema-kicker"><i></i> GALAXY CINEMA</div>'+
   '<h1>银河影院</h1><p>让好内容，在这里放映。</p><div class="stage-description">视频、图文与交互网页的内部展映空间</div>'+
   row(btn('cinema-new',icon('Plus')+' 发布内容','cinema-primary')+btn('cinema-mine','我的内容','cinema-ghost'),'wraprow')+'</div>'+
   '<div class="stage-theater"><div class="marquee"><span><i></i> 展映现场</span><small>SCREEN 01</small></div>'+
   '<div class="stage-screen">'+(c?'<video id="cinema-video" src="'+media(c.file)+'" autoplay muted playsinline '+(loop?'loop':'')+'></video>':
    '<div class="stage-idle"><span>✦</span><b>等待下一场展映</b><small>GALAXY CINEMA · STANDBY</small></div>')+'</div>'+
   '<div class="stage-controls">'+(c?'<div class="stage-caption">'+(current.paid?'<em>推广展映</em>':'<em>自然展映</em>')+open(c,esc(c.title),'stage-title')+'</div>':
    '<div class="stage-caption">暂无可播放视频</div>')+
   '<div class="stage-buttons">'+btn('cinema-pause',icon('Pause',16),'stage-icon','暂停或播放')+
    btn('cinema-mute',icon('VolumeX',16),'stage-icon','切换声音')+
    btn('cinema-next',icon('SkipForward',16),'stage-icon','下一条')+
    btn('cinema-loop',icon('Repeat',16),'stage-icon '+(loop?'active':''),'单条循环','aria-pressed="'+loop+'"')+
    btn('cinema-full',icon('Maximize',16),'stage-icon','全屏')+'</div></div></div></section>'
 }
 function home(){
  mineOnly=false
  return '<div class="cinema-page">'+stage()+
   '<section class="cinema-feed"><div class="feed-heading"><div><div class="cinema-eyebrow">CONTENT LIBRARY</div><h2>内容放映厅</h2></div>'+
   '<label class="cinema-search">'+icon('Search',18)+'<input id="cinema-search" placeholder="搜索标题、作者或简介" value="'+esc(query)+'" aria-label="搜索影院内容"></label></div>'+
   '<div class="cinema-filters">'+[['all','全部'],...Object.entries(labels)].map(([k,v])=>btn('cinema-filter:'+k,v,'cinema-pill '+(filter===k?'on':''))).join('')+
   '<span>按发布时间排序</span></div><div id="cinema-results">'+results()+'</div></section></div>'
 }
 function markdown(s){
  return esc(s).split('\n').map(l=>/^#{1,3} /.test(l)?'<h3>'+l.replace(/^#{1,3} /,'')+'</h3>':l?'<p>'+l.replace(/\*\*(.+?)\*\*/g,'<strong>$1</strong>')+'</p>':'').join('')
 }
 function detail(){
  const c=find(pid)
  if(!c)return '<div class="cinema-empty"><h2>内容不存在或无权查看</h2>'+btn('cinema','返回影院')+'</div>'
  const content=c.type==='video'?(c.file?'<video class="detail-video" controls playsinline src="'+media(c.file)+'"></video>':'暂无视频'):
   c.type==='article'?'<div class="article-text">'+markdown(c.body||'')+(c.images||[]).map(id=>'<img src="'+media(id)+'" alt="文章图片">').join('')+'</div>':
   c.file||c.url?'<div class="web-frame"><iframe title="网页预览" sandbox="allow-scripts allow-forms'+(!c.file&&new URL(c.url,location.href).origin!==location.origin?' allow-same-origin':'')+'" referrerpolicy="no-referrer" src="'+esc(c.file?media(c.file):c.url)+'"></iframe></div>'+
    (c.url?hint('部分网站禁止嵌入，或需要在独立窗口登录。')+refLink(c.url,'在新窗口打开网页 ↗'):hint('上传的 HTML 在受限沙箱中运行。')):'暂无网页'
  return '<div class="cinema-page cinema-detail">'+row(btn('cinema',icon('ArrowLeft')+' 返回影院','link')+sp+badge(labels[c.type]))+
   '<h1>'+esc(c.title)+'</h1><p class="detail-summary">'+esc(c.summary)+'</p>'+identity(c)+
   '<div class="detail-content">'+content+'</div>'+
   (c.links?.length?'<section class="external-note"><h3>相关链接</h3>'+c.links.map(x=>row(badge(x.type)+refLink(x.url,esc(x.name)+' ↗'),'wraprow')).join('')+'</section>':'')+
   (c.external?'<section class="external-note"><h3>外部好物分享 · '+esc(c.external.name)+'</h3><p>'+esc(c.external.reason)+'</p>'+
    refLink(c.external.url,'查看原始来源 ↗')+hint([c.external.author,c.external.license].filter(Boolean).map(esc).join(' · '))+'</section>':'')+
   row(btn('cinema-like:'+c.id,icon('Heart',17)+' '+(c.liked?'取消点赞':'点赞')+' '+c.likes,c.liked?'purple':'secondary')+
    hint('浏览 '+c.views)+(c.project?btn('project:'+c.project,'查看关联项目','link'):'')+
    (c.status==='published'?btn('cinema-like-agent:'+c.id,'委托点赞操作','link'):'')+
    (own(c)?btn('cinema-edit:'+c.id,'编辑','secondary')+(c.type==='video'&&c.status==='published'&&me.shop?btn('cinema-book:'+c.id,'推广展映','purple'):''):'')+
    (own(c)&&c.status!=='blocked'?btn('cinema-withdraw-agent:'+c.id,'委托下架','link'):'')+
    (db.admin&&['published','blocked'].includes(c.status)?btn('cinema-moderate:'+c.id,c.status==='blocked'?'恢复内容':'管理员下架','secondary'):'') ,'wraprow')+'</div>'
 }
 function mine(){
  const rows=items().filter(c=>own(c)||db.admin)
  return '<div class="cinema-page">'+row(btn('cinema',icon('ArrowLeft')+' 返回影院','link'))+
   '<div class="feed-heading"><h1>'+(db.admin?'影院内容管理':'我的影院内容')+'</h1>'+btn('cinema-new','发布内容','purple')+'</div>'+
   (rows.length?'<div class="cinema-grid">'+rows.map(c=>'<div>'+card(c)+'<div class="mine-actions">'+badge(({draft:'草稿',published:'已发布',withdrawn:'已下架',blocked:'管理员下架'})[c.status])+
    (own(c)&&c.status!=='blocked'?btn('cinema-edit:'+c.id,'编辑','link'):'')+
    (own(c)&&c.status==='published'?btn('cinema-withdraw:'+c.id,'下架','link'):'')+
    (db.admin&&['published','blocked'].includes(c.status)?btn('cinema-moderate:'+c.id,c.status==='blocked'?'恢复':'审核下架','link'):'')+'</div></div>').join('')+'</div>':'<div class="cinema-empty">暂无内容</div>')+
   '<h2>我的展映订单</h2>'+ordersList()+'</div>'
 }
 function projectLinks(p){
  const rows=published().filter(c=>c.project===p.id)
  const canPublish=p.owner===me.id||p.team?.some(t=>t.id===me.id&&t.ok)
  if(!rows.length&&!canPublish)return ''
  return '<section class="external-note"><h3>关联影院内容</h3>'+
   (rows.map(c=>row(open(c,esc(c.title)),badge(labels[c.type]))).join('')||hint('暂无关联的已发布内容。'))+
   (canPublish?btn('cinema-from-project:'+p.id,'从项目发布影院内容','link'):'')+'</section>'
 }
 function options(kind,selected,multiple=false,projectFilter=undefined){
  const opts=new Map(library.filter(m=>m.kind===kind).map(m=>[m.id,m.title]))
  for(const p of db.projects.filter(p=>(projectFilter===undefined||p.id===projectFilter)&&(p.owner===me.id||p.team?.some(t=>t.id===me.id&&t.ok)))){
   const s=p.showcase||{}
   for(const m of kind==='image'?[...(s.images||[]),...(s.cover?[{id:s.cover}]:[])]:kind==='video'?(s.videos||[]):[]){
    if(!opts.has(m.id))opts.set(m.id,p.name+' · '+(m.title||kind))
   }
  }
  return (multiple?'':'<option value="">请选择已有素材</option>')+[...opts].map(([id,name])=>
   '<option value="'+id+'" '+((Array.isArray(selected)?selected.includes(id):selected===id)?'selected':'')+'>'+esc(name)+'</option>').join('')
 }
 const selectMedia=(label,name,kind,value,multiple=false)=>'<label>'+label+'<select name="'+name+'" data-kind="'+kind+'" '+(multiple?'multiple size="4"':'')+'>'+options(kind,value,multiple)+'</select></label>'
 const linkFields=c=>'<fieldset class="cinema-links"><legend>相关链接（选填，最多 5 个）</legend>'+Array.from({length:5},(_,i)=>'<div class="cinema-link-row">'+
  field('名称 '+(i+1),'linkName'+i,c.links?.[i]?.name||'','官网、Demo、报告等','maxlength="100"')+
  field('URL','linkUrl'+i,c.links?.[i]?.url||'','https://','type="url" maxlength="1000"')+
  select('类型','linkType'+i,[['项目','项目'],['官网','官网'],['Demo','Demo'],['案例','案例'],['报告','报告'],['文档','文档'],['其他','其他']],c.links?.[i]?.type||'其他')+'</div>').join('')+
  '<small>名称和网址成对填写。没有可靠链接可留空。</small></fieldset>'
 function imagePicker(){
  return '<div class="cinema-image-picker" id="cinema-image-picker"><div class="cinema-image-heading"><b>图片素材</b><small>'+
   imageDraft.length+' / 9 张</small></div><div class="cinema-image-grid">'+imageDraft.map((m,i)=>
    '<div class="cinema-image-tile"><img src="'+esc(m.preview||media(m.id))+'" alt="'+esc(m.title||'图片 '+(i+1))+'">'+
    btn('cinema-image-remove:'+i,'×','cinema-image-remove','移除图片 '+(i+1))+
    '<small>'+esc(m.title||'图片 '+(i+1))+'</small></div>').join('')+'</div>'+
   (imageDraft.length<9?'<div class="cinema-image-add"><label class="cinema-image-upload">上传图片<input id="cinema-image-files" type="file" accept="image/png,image/jpeg,image/webp" multiple></label>'+
    '<label>从素材库添加<select id="cinema-image-add">'+options('image',null,false,imageProject)+'</select></label></div>':'')+
   '<small>移除仅取消当前内容的引用，素材库原文件保留。</small></div>'
 }
 function updateImagePicker(){
  const el=$('#cinema-image-picker')
  if(el)el.outerHTML=imagePicker()
 }
 function editor(){
  const c=find(pid)||imported||{type:'video',title:'',summary:'',images:[],external:null}
  if(c.owner&&(!own(c)||c.status==='blocked'))return '<p>无权编辑此内容。</p>'+btn('cinema-mine','返回')
  imageProject=c.project||null
  imageDraft=(c.images||[]).map(id=>({id,title:library.find(m=>m.id===id)?.title||'已有图片'}))
  const fileInput=(label,name,kind,multiple=false)=>'<label>'+label+'<input type="file" name="'+name+'" accept="'+({image:'image/png,image/jpeg,image/webp',video:'video/mp4',html:'.html,text/html'})[kind]+'" '+(multiple?'multiple':'')+'></label>'
  const type=c.type
  return '<div class="cinema-page cinema-editor">'+row(btn('cinema-mine',icon('ArrowLeft')+' 返回我的内容','link'))+
   '<h1>'+(c.id?'编辑内容':'发布影院内容')+'</h1>'+
   (!pid?'<label>导入 Skill 草稿 JSON<input type="file" id="cinema-import" accept=".json,application/json"></label>':'')+form('cinemaSave',
    '<input type="hidden" name="id" value="'+esc(c.id||'')+'"><input type="hidden" name="rev" value="'+esc(c.rev||'')+'">'+
    select('内容类型','type',Object.entries(labels),type)+field('标题','title',c.title,'内容标题','required maxlength="80"')+
    area('简介（选填）','summary',c.summary,'最多 300 字','maxlength="300"')+'<small class="field-count" data-counter="summary">0 / 300</small>'+
    select('关联项目（可选）','project',[['','不关联项目'],...db.projects.filter(p=>p.owner===me.id||p.team?.some(t=>t.id===me.id&&t.ok)).map(p=>[p.id,p.name])],c.project||'')+
    selectMedia('封面素材','cover','image',c.cover)+fileInput('或上传封面','coverUpload','image')+
    '<section data-c-type="video" '+(type!=='video'?'hidden':'')+'>'+selectMedia('视频素材','video','video',c.file)+fileInput('或上传 MP4','videoUpload','video')+'</section>'+
   '<section data-c-type="article" '+(type!=='article'?'hidden':'')+'>'+area('正文（支持基础 Markdown，选填）','body',c.body,'最多 30,000 字','maxlength="30000"')+'<small class="field-count" data-counter="body">0 / 30000</small>'+
     imagePicker()+'</section>'+
    '<section data-c-type="web" '+(type!=='web'?'hidden':'')+'>'+selectMedia('HTML 素材','html','html',type==='web'?c.file:null)+fileInput('或上传单文件 HTML','htmlUpload','html')+
     field('或填写网页 URL','url',c.url||'','https://')+hint('HTML 使用受限沙箱，外链无法嵌入时可在新窗口打开。')+'</section>'+
   linkFields(c)+'<details '+(c.external?'open':'')+'><summary>外部来源与第三方使用确认（可选）</summary>'+
     field('原项目名称','externalName',c.external?.name)+field('来源链接','externalUrl',c.external?.url)+
     area('推荐理由','externalReason',c.external?.reason)+field('原作者（可选）','externalAuthor',c.external?.author)+
     field('许可状态（可选）','externalLicense',c.external?.license)+
     '<label class="checkline"><input type="checkbox" name="rights"> 我已确认第三方素材使用权限</label></details>'+
    row('<button class="secondary" name="status" value="draft">保存草稿</button><button class="purple" name="status" value="published">确认发布</button>','wraprow'))+'</div>'
 }
 async function upload(f,kind){
  if(!f?.size)return null
  if(f.size>db.promotions.mediaLimits[kind])throw Error('文件超过素材大小上限')
  const signature=[kind,f.name,f.size,f.lastModified].join(':')
  if(uploadRetry?.signature!==signature)uploadRetry={signature,key:crypto.randomUUID()}
  const q=new URLSearchParams({kind,title:f.name.slice(0,60),key:uploadRetry.key})
  const res=await fetch('/api/media/upload?'+q,{method:'POST',headers:{'Content-Type':'application/octet-stream'},body:f})
  const out=await res.json();if(!res.ok)throw Error(out.error);uploadRetry=null;return out.id
 }
 async function save(a){
  const type=a.type,status=a.delegate||a.status
  const payload={op:'cinemaSave',id:a.id||null,rev:a.rev?+a.rev:undefined,type,status,title:a.title,summary:a.summary,
   project:a.project?+a.project:null,cover:await upload(a.coverUpload,'image')||a.cover||null}
  payload.links=Array.from({length:5},(_,i)=>({name:a['linkName'+i]?.trim(),url:a['linkUrl'+i]?.trim(),type:a['linkType'+i]})).filter(x=>x.name||x.url)
  if(payload.links.some(x=>!x.name||!x.url))throw Error('相关链接的名称和 URL 需要成对填写')
  if(type==='video')payload.file=await upload(a.videoUpload,'video')||a.video||null
  if(type==='web'){
   payload.file=await upload(a.htmlUpload,'html')||a.html||null
   payload.url=a.url||''
  }
  if(type==='article'){
   for(const m of imageDraft)if(!m.id)m.id=await upload(m.file,'image')
   payload.images=imageDraft.map(m=>m.id)
   payload.body=a.body||''
  }
  if(a.externalName||a.externalUrl||a.externalReason){
   if(!a.rights)throw Error('请确认第三方素材使用权限')
   payload.external={name:a.externalName,url:a.externalUrl,reason:a.externalReason,author:a.externalAuthor,license:a.externalLicense,rights:true}
  }
  return transact(payload,r=>go('cinemaDetail',r.id),status==='published'?'内容已发布':'草稿已保存')
 }
 function advert(){
  const videos=published().filter(c=>own(c)&&c.type==='video')
  return '<section class="cinema-ad-slot"><div class="ad-slot-art"><img src="/assets/cinema-building.svg" alt=""></div><div><div class="cinema-eyebrow">CINEMA SCREEN</div>'+
   '<h2>影院大屏优先展映</h2><p>推广本人已发布视频，与自然内容轮播。</p><b>5 银河币 / 24 小时</b> '+
   (me.shop&&videos.length?btn('cinema-book:'+videos[0].id,'选择视频','purple'):hint('需开店并发布本人视频。'))+'</div></section>'
 }
 function ordersList(){
  const orders=db.orders.filter(o=>o.type===4&&o.owner===me.id)
  return orders.map(o=>row('<div class="grow"><b>'+esc(find(o.cid)?.title||'影院视频')+'</b>'+hint(time(o.start)+' 至 '+time(o.end)+' · '+o.n/100+' 币')+'</div>'+
   (o.end>Date.now()?btn('cinema-open:'+o.cid,'去展映','link')+btn('cinema-cancel:'+o.id,'取消并退款','link'):badge('已结束')),'record')).join('')||hint('暂无影院推广订单。')
 }
 function booking(id){
  const videos=published().filter(c=>own(c)&&c.type==='video')
  modal('影院大屏优先展映',form('cinemaQuote',select('推广视频','cid',videos.map(c=>[c.id,c.title]),id)+hint('5 银河币 / 24 小时 · 与自然内容公平轮播，不保证曝光量。')+submit('核对金额')))
 }
 async function quote(a){
  const c=find(a.cid),payload={op:'cinemaPromote',cid:c.id,rev:c.rev}
  const q=await api('cinema/preview',payload)
  pending={...payload,quote:q}
  modal('核对影院推广',para(c.title)+hint('经营余额 '+q.available/100+' 币 · 费用 '+q.n/100+' 币 / 24 小时')+
   row((q.available>=q.n?btn('cinema-pay','确认付款','purple')+btn('cinema-delegate','委托助手投放'):'')+btn('close','返回')))
 }
 async function act(a,id){
  const c=find(id)
  switch(a){
   case 'cinema-filter':filter=id;render();break
   case 'cinema-new':imported=null;return go('cinemaEdit')
   case 'cinema-from-project':{
    const p=db.projects.find(p=>p.id===+id)
    if(!p)return
    const v=p.showcase?.videos?.[0],w=p.showcase?.pages?.[0]
    imported={project:p.id,title:p.name,summary:(p.desc||'').slice(0,300),type:v?'video':w?'web':'article',
     file:v?.id||null,url:!v&&w?w.url:'',cover:p.showcase?.cover||null,body:v||w?'':p.desc||'',images:[]}
    return go('cinemaEdit')
   }
   case 'cinema-image-remove':imageDraft.splice(+id,1);updateImagePicker();break
   case 'cinema-mine':return go('cinemaMine')
   case 'cinema-open':return go('cinemaDetail',id)
   case 'cinema-edit':library=(await api('media')).items;return go('cinemaEdit',id)
   case 'cinema-like':return transact({op:'cinemaLike',id,liked:!c.liked})
   case 'cinema-like-agent':return reviewGrant({op:'cinemaLike',id,liked:!c.liked},para(c.title+' · '+(c.liked?'取消点赞':'点赞')))
   case 'cinema-withdraw-agent':return reviewGrant({op:'cinemaWithdraw',id,rev:c.rev},para('下架 · '+c.title))
   case 'cinema-withdraw':return modal('下架内容',para(c.title)+row(btn('cinema-withdraw-ok:'+id,'确认下架','purple')+btn('close','取消')))
   case 'cinema-withdraw-ok':return transact({op:'cinemaWithdraw',id,rev:c.rev})
   case 'cinema-moderate':return modal('管理员处理',para(c.title)+(c.status==='blocked'?'':hint('下架将按原成交价退回有效推广订单。'))+btn('cinema-moderate-ok:'+id,c.status==='blocked'?'确认恢复':'确认下架','purple'))
   case 'cinema-moderate-ok':return transact({op:'cinemaModerate',id,status:c.status==='blocked'?'published':'blocked'})
   case 'cinema-book':return booking(id)
   case 'cinema-pay':return transact(pending,()=>go('cinemaMine'),'推广订单已生效')
   case 'cinema-delegate':return reviewGrant(pending,para('影院推广 · 5 银河币 / 24 小时'))
   case 'cinema-cancel':return modal('取消影院推广',para('按原成交价退款。')+btn('cinema-cancel-ok:'+id,'确认退款','purple')+btn('cinema-cancel-agent:'+id,'委托助手取消'))
   case 'cinema-cancel-ok':return transact({op:'cinemaCancel',id},()=>go('cinemaMine'),'已退款')
   case 'cinema-cancel-agent':return reviewGrant({op:'cinemaCancel',id},para('取消影院推广并按原价退款'))
   case 'cinema-next':failed.clear();next();return refreshStage()
   case 'cinema-pause':if(video){if(video.paused)video.play().catch(()=>{});else video.pause()}break
   case 'cinema-mute':if(video){video.muted=!video.muted;const b=$('[data-act="cinema-mute"]');b.innerHTML=icon(video.muted?'VolumeX':'Volume2',16)}break
   case 'cinema-loop':loop=!loop;if(video)video.loop=loop;const b=$('[data-act="cinema-loop"]');b.classList.toggle('active',loop);b.setAttribute('aria-pressed',String(loop));break
   case 'cinema-full':if(video)video.requestFullscreen?.();break
  }
 }
 function refreshStage(){
  const stageEl=$('.cinema-stage')
  if(stageEl){leave();stageEl.outerHTML=stage();mount()}
 }
 function leave(){if(video){video.onerror=null;video.onplaying=null;video.onended=null;video.pause();video.removeAttribute('src');video.load();video=null}}
 function refreshData(){
  if(page!=='cinema')return
  if(current&&!published().some(c=>c.id===current.id)||!current&&published().some(c=>c.type==='video')){next();refreshStage()}
  const feed=$('#cinema-results');if(feed)feed.innerHTML=results()
 }
 function mount(){
  for(const name of ['summary','body']){const input=$('[name="'+name+'"]'),counter=$('[data-counter="'+name+'"]');if(input&&counter)counter.textContent=input.value.length+' / '+(name==='summary'?300:30000)}
  if(page==='cinema'){
   video=$('#cinema-video')
   if(video){
    video.onplaying=()=>{const c=find(current?.id);if(c&&!viewed.has(c.id)){viewed.add(c.id);api('action',{op:'cinemaView',id:c.id,key:crypto.randomUUID()}).catch(()=>viewed.delete(c.id))}}
    video.onended=()=>{if(page==='cinema'&&!loop){next();refreshStage()}}
    video.onerror=()=>{if(page==='cinema'){failed.add(current?.id);next();refreshStage()}}
   }
  }else{
   video=null
   if(page==='cinemaDetail'){
    const c=find(pid)
    if(c?.status==='published')api('action',{op:'cinemaView',id:c.id,key:crypto.randomUUID()}).catch(()=>{})
   }
   if(page==='cinemaEdit'){
    api('media').then(r=>{library=r.items;if(page!=='cinemaEdit')return;for(const s of $$('select[data-kind]')){
     const selected=s.multiple?Array.from(s.selectedOptions,o=>o.value):s.value
     s.innerHTML=options(s.dataset.kind,selected,s.multiple)
    }
    for(const m of imageDraft)if(m.id)m.title=library.find(x=>x.id===m.id)?.title||m.title
    updateImagePicker()
    const add=$('#cinema-image-add');if(add)add.innerHTML=options('image',null,false,imageProject)
    }).catch(()=>{})
   }
  }
 }
 document.addEventListener('input',e=>{
  if(e.target.id==='cinema-search'){query=e.target.value;$('#cinema-results').innerHTML=results()}
  if(['summary','body'].includes(e.target.name)){const el=$('[data-counter="'+e.target.name+'"]');if(el)el.textContent=e.target.value.length+' / '+(e.target.name==='summary'?300:30000)}
 })
 document.addEventListener('change',async e=>{
  if(e.target.name==='project'&&e.target.closest('form[data-form="cinemaSave"]')){
   imageProject=e.target.value?+e.target.value:null;updateImagePicker()
  }
  if(e.target.id==='cinema-image-add'&&e.target.value){
   const id=e.target.value
   if(imageDraft.length<9&&!imageDraft.some(m=>m.id===id)){
    const item=library.find(m=>m.id===id)
    const project=db.projects.find(p=>p.showcase?.images?.some(m=>m.id===id)||p.showcase?.cover===id)
    imageDraft.push({id,title:item?.title||project?.showcase?.images?.find(m=>m.id===id)?.title||'项目图片'})
   }
   updateImagePicker()
  }
  if(e.target.id==='cinema-image-files'){
   const files=Array.from(e.target.files||[])
   if(imageDraft.length+files.length>9){fail('最多添加 9 张图片');e.target.value='';return}
   if(files.some(f=>f.size>db.promotions.mediaLimits.image||!['image/png','image/jpeg','image/webp'].includes(f.type))){
    fail('请选择限额内的 PNG、JPEG 或 WebP 图片');e.target.value='';return
   }
   try{
    const added=await Promise.all(files.map(file=>new Promise((resolve,reject)=>{
     const reader=new FileReader()
     reader.onload=()=>resolve({file,title:file.name,preview:reader.result})
     reader.onerror=()=>reject(Error('图片读取失败'))
     reader.readAsDataURL(file)
    })))
    if(page!=='cinemaEdit'||!$('#cinema-image-picker'))return
    if(imageDraft.length+added.length>9){fail('最多添加 9 张图片');return}
    imageDraft.push(...added);updateImagePicker()
   }catch(error){fail(error.message)}
  }
  if(e.target.id==='cinema-import'&&e.target.files[0]){
   try{
    const data=JSON.parse(await e.target.files[0].text())
    if(!Object.hasOwn(labels,data.type)||typeof data.title!=='string')throw Error('草稿格式错误')
    imported={type:data.type,title:data.title,summary:data.summary||'',project:data.project,body:data.body||'',
     file:data.file,cover:data.cover,images:Array.isArray(data.images)?data.images:[],url:data.url||'',external:data.external}
    render()
   }catch(error){fail(error.message)}
  }
  if(e.target.name==='type'&&e.target.closest('form[data-form="cinemaSave"]')){
  for(const s of $$('[data-c-type]'))s.hidden=s.dataset.cType!==e.target.value
 }})
 return {home,detail,mine,editor,mount,act,advert,ordersList,leave,refreshData,projectLinks,
  submit:(op,a)=>op==='cinemaSave'?save(a):op==='cinemaQuote'?quote(a):null}
})()
