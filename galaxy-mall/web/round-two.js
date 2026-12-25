function roundTwo(ui){
 const {esc,btn,badge,pix,icon,row,panel,hint,para,select,field,area,form,submit,title,time,coin}=ui
 const media=id=>'/media/'+encodeURIComponent(id)
 const paperIcon='<span class="paper-icon" aria-hidden="true">'+icon('Newspaper',24)+'</span>'
 const names={page:'介绍网页',image:'图片',video:'视频',copy:'推广语'}
 const bookTypes={project:'项目详情',shop:'所属店铺',page:'介绍网页'}
 const states={queued:'排队中',active:'展示中',expired:'已结束'}
 const at=o=>o.start>Date.now()?'queued':o.end>Date.now()?'active':'expired'
 const nameOf=x=>x.title||names[x.kind]
 const textBlock=(label,body)=>'<span class="creative-copy"><small>'+esc(label)+'</small><strong>'+esc(body)+'</strong></span>'
 function creative(c,p,controls=false){
  if(!c)return textBlock('银河商业街','等你的项目登上大屏')
  if(c.kind==='image')return '<img src="'+media(c.id)+'" alt="'+esc(c.title||p?.name||'广告图片')+'">'
  if(c.kind==='video')return '<video src="'+media(c.id)+'" '+(c.poster?'poster="'+media(c.poster)+'" ':'')+
   (controls?'controls ':'autoplay loop ')+'muted playsinline preload="metadata" aria-label="'+esc(c.title||'广告视频')+'"></video>'
  return textBlock(p?.name||names[c.kind],c.text||c.title)
 }
 function adArt(order,p,cls=''){
  const href=order?.target?.url||(p?'#live/project/'+p.id:'')
  const external=href.startsWith('http')
  const content=creative(order?.creative??(p?{kind:'copy',text:order.copy}:null),p)
  return '<div class="ad-art '+cls+'">'+(href?'<a href="'+esc(href)+'" '+(external?'target="_blank" rel="noopener noreferrer" ':'data-live-link ')+'aria-label="查看广告 · '+esc(p.name)+'">'+content+'</a>':content)+'</div>'
 }
 function coverArt(p){
  const {cover,videos,images}=p.showcase
  return cover||videos[0]?.poster||images[0]?.id
 }
 function galleryEntries(p){
  const {cover,videos,images}=p.showcase
  return [
   ...(cover?[{id:cover,kind:'image',title:'项目封面'}]:[]),
   ...videos.map(x=>({...x,kind:'video'})),
   ...images.filter(x=>x.id!==cover).map(x=>({...x,kind:'image'}))
  ]
 }
 function cardCover(p){
  const id=coverArt(p)
  return id?btn('project:'+p.id,'<img src="'+media(id)+'" alt="" loading="lazy">','card-cover','查看项目 · '+p.name):''
 }
 function gallery(p){
  const {pages}=p.showcase
  const entries=galleryEntries(p)
  if(!entries.length&&!pages.length)return ''
  const links=pages.map(x=>'<a class="brochure-card" href="'+esc(x.url)+'" target="_blank" rel="noopener noreferrer">'+
   icon('ScrollText')+'<span><small>介绍网页</small><strong>'+esc(x.title)+'</strong></span>'+icon('ArrowUpRight',16)+'</a>').join('')
  return '<section class="panel project-showroom"><div class="section-kicker">'+icon('Image')+'<h2>项目展厅</h2></div><div class="showroom-grid '+(!links?'media-only':'')+'">'+
   (entries.length?'<div class="showroom-media"><div id="gallery-stage">'+galleryStage(entries[0],p)+'</div><div class="gallery-strip" aria-label="选择展厅素材">'+
   entries.map((x,i)=>btn('gallery:'+i,(x.kind==='image'||x.poster?'<img src="'+media(x.poster||x.id)+'" alt="">':'<span>'+icon('Camera')+'</span>')+'<small>'+esc(nameOf(x))+'</small>',
    'gallery-thumb','','data-index="'+i+'" aria-pressed="'+(i===0)+'"')).join('')+'</div></div>':'')+
   (links?'<aside class="brochure-list"><h3>宣传页</h3>'+links+'</aside>':'')+'</div></section>'
 }
 function galleryStage(x,p){
  return '<figure class="gallery-figure"><div class="gallery-frame">'+
   (x.kind==='image'?btn('imagezoom:'+x.id,creative(x,p),'image-zoom','查看大图 · '+nameOf(x)):creative(x,p,true))+
   '</div><figcaption>'+esc(nameOf(x))+'</figcaption></figure>'
 }
 function openMedia(model,items,limits){
  const option=(kind,id)=>[['','请选择素材'],...items.filter(x=>x.kind===kind).map(x=>[x.id,x.title])].map(([value,label])=>
   '<option value="'+esc(value)+'" '+(id===value?'selected':'')+'>'+esc(label)+'</option>').join('')
  const coverPicker='<div class="showcase-cover-picker"><label class="showcase-cover-choice"><input type="radio" name="projectCover" value="" '+(!model.cover?'checked':'')+'><span>自动选用视频封面或首张图片</span></label>'+items.filter(x=>x.kind==='image').map(item=>'<label class="showcase-cover-choice"><input type="radio" name="projectCover" value="'+esc(item.id)+'" '+(model.cover===item.id?'checked':'')+'><img src="'+media(item.id)+'" alt=""><span>'+esc(item.title)+'</span></label>').join('')+'</div>'
  const control=(act,label)=>btn(act,label,'secondary',label)
  function group(key,heading,rows){
   return '<section class="show-group"><h3>'+heading+' <small>'+rows.length+' / '+limits[key]+'</small></h3>'+
    '<ol>'+rows.map((entry,i)=>'<li data-media-row="'+key+'">'+
     field('标题','title',entry.title,'','maxlength=60 '+(key==='pages'?'required':''))+
     (key==='pages'?field('网址','url',entry.url,'https://','type=url required maxlength=1000'):
      '<label>库中素材<select name="id" required>'+option(key==='images'?'image':'video',entry.id)+'</select></label>')+
     (key==='videos'?'<label>视频封面（选填）<select name="poster">'+option('image',entry.poster)+'</select></label>':'')+
     '<div class="show-order">'+(i?control('mediamove:'+key+':'+i,'上移'):'')+
     (i<rows.length-1?control('mediadown:'+key+':'+i,'下移'):'')+control('mediaremove:'+key+':'+i,'移除')+'</div></li>').join('')+'</ol>'+
    (key==='pages'&&rows.length<limits[key]?btn('mediaadd:'+key,'添加介绍网页','link'):'')+
    (key==='images'||key==='videos'?'<div class="showcase-add-media"><label>引用已有素材<select name="add'+key+'" multiple size="4">'+items.filter(x=>x.kind===(key==='images'?'image':'video')&&!rows.some(row=>row.id===x.id)).map(x=>'<option value="'+esc(x.id)+'">'+esc(x.title)+'</option>').join('')+'</select></label><label>或直接上传新'+(key==='images'?'图片':'视频')+'<input name="new'+key+'" type="file" accept="'+(key==='images'?'image/png,image/jpeg,image/webp':'video/mp4')+'" multiple></label><small>新上传文件自动加入个人素材库，并添加到当前项目。</small></div>':'')+'</section>'
  }
  return '<div class="showcase-editor">'+form('showcase','<fieldset class="showcase-cover"><legend>项目封面 · 从素材库选择</legend>'+coverPicker+'<label>或直接上传新封面<input name="coverFile" type="file" accept="image/png,image/jpeg,image/webp"></label>'+hint('新上传的封面会自动加入个人素材库。项目集市、店铺项目卡片和详情页共用此封面。')+'</fieldset>'+group('pages','介绍网页',model.pages)+group('videos','视频',model.videos)+group('images','图片',model.images)+
   row(submit('保存宣传资料'))+'<div class="error" role="alert"></div>')+'</div>'
 }
 function adOptions(p){
  const {videos,images,pages}=p.showcase
  return [
   ['copy','推广语 · '+p.tag],
   ...pages.map((x,i)=>['page-'+i,'介绍网页 · '+x.title]),
   ...(p.url?[['project-url','项目资料 · Demo 地址']]:[]),
   ...(p.repo?[['project-repo','项目资料 · 仓库地址']]:[]),
   ...images.map((x,i)=>['image-'+i,'图片 · '+(x.title||i+1)]),
   ...videos.map((x,i)=>['video-'+i,'视频 · '+(x.title||i+1)])
  ]
 }
 function adContent(p,value,copy){
  if(value==='copy')return {kind:'copy',text:copy}
  if(value==='project-url')return {kind:'page',url:p.url,title:'Demo 地址'}
  if(value==='project-repo')return {kind:'page',url:p.repo,title:'仓库地址'}
  const [kind,i]=value.split('-')
  const item=p.showcase[kind==='page'?'pages':kind==='image'?'images':'videos'][+i]
  return {kind,title:item.title,...(kind==='page'?{url:item.url}:{id:item.id})}
 }
 function adForm(p,slot,items){
  const pages=p.showcase.pages
  return form('ad',select('推广项目','p',items.map(x=>[x.id,x.name+' #'+x.id]),p.id)+
   '<input type="hidden" name="type" value="'+slot.id+'">'+
   select('展示素材','creative',adOptions(p),'copy')+
   '<div id="ad-copy">'+area('推广语','copy',p.tag,'','maxlength=80')+'</div>'+
   select('点击跳转','target',[...pages.map((x,i)=>['page-'+i,'介绍网页 · '+x.title]),...(p.url?[['project-url','项目资料 · Demo 地址']]:[]),...(p.repo?[['project-repo','项目资料 · 仓库地址']]:[]),['project','项目详情'],['shop','所属店铺']])+
   select('付款账户','account',[[0,'经营余额'],...(p.budget>0?[[1,'众筹项目经费']]:[])])+
   '<div id="creative-preview" class="ad-art">'+creative({kind:'copy',text:p.tag},p,true)+'</div>'+
   submit('核对排期与金额'))
 }
 function billboard(content){
  return '<div class="screen-shell"><img src="/assets/billboard-frame.png" alt="">'+content+'</div>'
 }
 function adPreview(q,p){
  const art=creative(q.creative,p,true)
  const mediaPreview=q.type===2?billboard('<div class="ad-art screen-content">'+art+'</div>'):
   q.type===3?'<div class="gazette-feature preview-paper"><div class="gazette-ad-head">'+badge('广告',3)+
    '<strong>'+esc(p.name)+'</strong></div><div class="ad-art paper-ad">'+art+'</div></div>':
    '<div class="tip preview-market">'+badge('广告',3)+'<div class="ad-art">'+art+'</div></div>'
  return '<section class="order-effect"><h3>'+esc(q.name)+' · 投放效果预览</h3>'+mediaPreview+
   '<p class="hint">素材 · '+esc(q.creative.kind==='copy'?'推广语':nameOf(q.creative))+'</p></section>'+
   '<dl class="order-summary"><dt>项目和版位</dt><dd>'+esc(p.name)+' · '+esc(q.name)+'</dd>'+
   '<dt>点击跳转</dt><dd>'+esc(q.target.kind==='project'?'项目详情 · '+p.name:q.target.title||bookTypes[q.target.kind])+
   (q.target.kind==='page'?'<small class="order-url">'+esc(q.target.url)+'</small>':'')+'</dd>'+
   '<dt>预计展示</dt><dd>'+time(q.start)+' 至 '+time(q.end)+'（北京时间）</dd>'+
   '<dt>扣款账户</dt><dd>'+(q.useBudget?'众筹项目经费':'经营余额')+'</dd>'+
   '<dt>费用</dt><dd><strong>'+coin(q.n/100)+' 银河币</strong></dd></dl>'
 }
 function advertising(db,me,items,P,guest=false){
  const slotCard=(slot,i)=>'<article class="slot-card"><div class="slot-picture slot-'+slot.id+'">'+
   (slot.id===2?'<img src="/assets/billboard-frame.png" alt="">':slot.id===3?paperIcon:pix(slot.id===1?7:3,56))+'</div>'+
   '<div class="slot-info"><h2>'+esc(slot.name)+'</h2><p>'+esc(slot.description)+'</p>'+
   row('<strong>'+coin(slot.price)+' 币</strong><span> / '+slot.hours+' 小时</span>','slot-price')+
   '<small>'+(slot.orderable===false?'暂停购买':slot.queueEnd>Date.now()?'最早 '+time(slot.next):'当前可投')+'</small>'+
   row(btn('slotpreview:'+slot.id,'看现场','link')+(slot.orderable!==false&&(guest||items.length)?btn('bookslot:'+slot.id,'选择版位',i<2?'purple':'secondary'):''),'wraprow')+'</div></article>'
  const orders=db.orders.filter(x=>x.owner===me.id&&x.type!==4)
  return title('Radio','银河广告公司',guest?'':badge('经营余额 '+Math.round(me.cash)+' 币',3))+
   '<div class="ad-intro">'+pix(3,46)+'<div><p>付款前核对素材、跳转目标与档期。同类版位按下单顺序展示。</p></div></div>'+
   (!items.length&&!guest?hint('上架项目后即可下单。'):'')+
   '<div class="slot-grid">'+db.promotions.placements.map(slotCard).join('')+'</div>'+
   '<details class="next-slots"><summary>后续版位</summary><p>开屏、浮窗、街道霓虹</p></details>'+
   (guest?'':panel('我的订单',orders.map(o=>{
    const state=at(o),slot=db.promotions.placements.find(x=>x.id===o.type)
    return '<div class="record order-row"><div class="grow"><b>'+esc(P(o.p).name)+'</b> · '+esc(slot.name)+
     hint(time(o.start)+' 至 '+time(o.end)+' · '+(o.n/100)+' 币 · '+(o.useBudget?'项目经费':'经营余额'))+'</div>'+
     badge(states[state],state==='active'?3:1)+(state==='active'?btn('slotpreview:'+o.type,'去现场','link'):'')+
     (state==='queued'?btn('cancel:'+esc(o.id),'取消并退款'):'')+'</div>'
   }).join('')||hint('暂无广告订单。')))
 }
 function news(db,P,U){
  const issue=db.news,ad=issue.ads[0],p=ad?P(ad.p):null
  const day=new Intl.DateTimeFormat('zh-CN',{dateStyle:'full',timeZone:'Asia/Shanghai'}).format(Date.now())
  const board=(label,pixel,help,rows,item)=>'<section class="gazette-board"><header><h2>'+pix(pixel,24)+label+'</h2>'+
   btn('board-help:'+pixel,'?','section-help',label+'统计口径','data-label="'+esc(label)+'" data-help="'+esc(help)+'" aria-haspopup="dialog"')+'</header>'+
   '<ol>'+rows.map(({id,score})=>'<li>'+item(id)+'<strong>'+score+'</strong></li>').join('')+'</ol>'+
   (!rows.length?hint('暂无上榜记录。'):'')+'</section>'
  const asUser=id=>btn('bio:'+id,esc(U(id)?.name),'link')
  const asProject=id=>btn('project:'+id,esc(P(id)?.name),'link')
  return '<article class="gazette"><header class="gazette-mast"><div>'+paperIcon+'<div><small>GALAXY MALL GAZETTE</small><h1>银河商报</h1></div></div>'+
   '<aside>银河报社出版<time>'+esc(day)+'</time></aside></header>'+
   '<div class="gazette-top"><section class="gazette-feature" aria-label="商报广告">'+(p?
    '<div class="gazette-ad-head">'+badge('广告',3)+'<strong>'+esc(p.name)+'</strong></div>'+adArt(ad,p,'paper-ad')+
    '<div class="gazette-ad-foot">'+esc(U(p.owner).shop.name)+' <span>点击广告查看 '+icon('ArrowUpRight',15)+'</span></div>':
    '<div class="gazette-vacant">'+pix(3,62)+'<h2>头版广告位</h2>'+hint('当前没有生效的商报广告。')+btn('ad','查看投放版位','link')+'</div>')+
   '</section><section class="gazette-new"><h2>'+pix(7,26)+'新鲜上架</h2>'+
   (issue.newest.map(id=>{const p=P(id)
    return '<div class="gazette-new-item">'+pix(p.f,27)+btn('project:'+id,'<b>'+esc(p.name)+'</b><small>'+esc(p.tag)+'</small>','link')+'</div>'
   }).join('')||hint('暂无新品。'))+'</section></div>'+
   '<section class="gazette-pitches"><div class="section-kicker">'+pix(3,26)+'<h2>街坊吆喝</h2></div>'+
   (issue.pitches.length?'<div id="pitch-quote">'+pitchQuote(issue.pitches[0],P,U)+'</div>'+
   (issue.pitches.length>1?row(btn('pitch-next','下一条','link')+btn('pitch-pause','暂停轮播','link'),'pitch-nav'):''):hint('采纳后的推广语会免费刊登。'))+'</section>'+
   '<div class="gazette-rank">'+board('财富榜',6,'按已到账经营余额排名，单位为银河币。',issue.wealth,asUser)+
   board('推广大使',3,'按居民被其他主创采纳的站内推广语数量排名。',issue.ambassadors,asUser)+
   board('口碑榜',7,'按不同真人提交的独立反馈人数排名，排除主创、合伙人和机器评测。',issue.reputation,asProject)+'</div>'+
   '</article>'
 }
 function pitchQuote(q,P,U){
  return '<blockquote>'+esc(q.text)+'</blockquote><div class="pitch-by">'+
   btn('project:'+q.p+':2',esc(P(q.p).name),'link')+' · '+btn('shop:'+q.shop,esc(U(q.shop).shop.name),'link')+
   '<span>推荐人 · '+esc(U(q.by)?.name)+'　适合 '+esc(q.aud)+'</span></div>'
 }
 function screen(o,p){
  return title('Radio','商业街大屏',btn('spot:2','返回中央广场','secondary'))+
   '<section class="screen-plaza">'+billboard(adArt(o,p,'screen-content'))+
   '<div class="screen-caption">'+(p?badge('广告',3)+' <strong>'+esc(p.name)+'</strong> · '+hint('点击大屏查看详情'):hint('中央广场 · 暂无生效广告'))+
   '</div></section>'+row(btn('ad','银河广告公司','purple')+btn('home','逛商业街'))
 }
 return {gallery,galleryEntries,galleryStage,cardCover,creative,adArt,openMedia,advertising,adForm,adContent,adPreview,news,pitchQuote,screen}
}
