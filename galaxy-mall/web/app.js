'use strict'
const $=q=>document.querySelector(q), $$=q=>Array.from(document.querySelectorAll(q)),box=$('#box'),app=$('#app')
const esc=t=>String(t??'').replace(/[<>"'&]/g,x=>({'<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;','&':'&amp;'}[x]))
const extraGlyphs={Globe:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c5 5 5 13 0 18-5-5-5-13 0-18"/>',
 Pause:'<path d="M8 5v14M16 5v14"/>',SkipForward:'<path d="m5 5 11 7-11 7zM19 5v14"/>',
 Repeat:'<path d="M17 2l4 4-4 4M3 11V8a2 2 0 0 1 2-2h16M7 22l-4-4 4-4m14-1v3a2 2 0 0 1-2 2H3"/>',
 Maximize:'<path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5"/>'}
const icon=(n,w=18)=>'<svg width="'+w+'" height="'+w+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(glyphs[n]||extraGlyphs[n]||'')+'</svg>'
function pix(n,size=26){
 const a=sprites[n].split('\n')
 return '<svg width="'+size+'" height="'+size+'" viewBox="0 0 '+a[0].length+' '+a.length+'" shape-rendering="crispEdges" aria-hidden="true">'+Object.keys(colors).map(k=>'<path fill="'+colors[k]+'" d="'+a.map((row,y)=>[...row].map((v,x)=>v===k?'M'+x+' '+y+'h1v1h-1z':'').join('')).join('')+'"/>').join('')+'</svg>'
}
const coin=(v='',w=21)=>pix(6,w)+(typeof v==='number'?Math.round(v):v),btn=(act,label,cls='secondary',ar='',attr='')=>'<button type="button" class="'+cls+'" data-act="'+act+'" '+(ar?'aria-label="'+esc(ar)+'" ':'')+attr+'>'+label+'</button>',badge=(l,k=1)=>'<span class="badge b'+k+'">'+esc(l)+'</span>',sp='<span class="spacer"></span>',row=(s,c='')=>'<div class="row '+c+'">'+s+'</div>',hint=s=>'<div class="hint">'+s+'</div>',panel=(t,s,c='')=>'<section class="panel '+c+'">'+(t?'<h2>'+t+'</h2>':'')+s+'</section>',field=(l,n,v='',ph='',ex='')=>'<label>'+l+'<input name="'+n+'" value="'+esc(v)+'" placeholder="'+esc(ph)+'" '+ex+'></label>',area=(l,n,v='',ph='',ex='')=>'<label>'+l+'<textarea rows="3" name="'+n+'" placeholder="'+esc(ph)+'" '+ex+'>'+esc(v)+'</textarea></label>',select=(l,n,o,v)=>'<label>'+l+'<select name="'+n+'">'+o.map(([x,t])=>'<option value="'+esc(x)+'" '+(x==v?'selected':'')+'>'+esc(t)+'</option>').join('')+'</select></label>',submit=(l,c='purple')=>'<button class="'+c+'" type="submit">'+l+'</button>',form=(act,s)=>'<form data-form="'+act+'">'+s+'<div class="error" role="alert"></div></form>',title=(i,t,extra='')=>'<div class="headline"><h1>'+icon(i,27)+t+'</h1>'+sp+extra+'</div>',empty=(t,b='')=>'<div class="empty">'+pix(9,50)+'<h3>'+t+'</h3>'+b+'</div>'
const streets=['星光大道','月亮街','糖果街','森林小径'],rents=[3,0,5,3,2,3,0,2,0,2,3,2,1,2,1,0],npc={1:['银河银行','bank',6,'行长 · 金宝'],6:['银河报社','news',2,'主编 · 小月'],8:['银河广告公司','ad',3,'经理 · 桃子'],15:['银河装修城','decor',4,'设计师 · 芽芽']}
const stages=['可体验','制作中','灵感众筹'],cats=['效率工具','创意设计','内容创作','趣味游戏'],themes=['#ffe2ec','#ddd5ff','#bff4eb','#fff0b6','#d6eaff','#ffd9cd','#ffdc82','#eddfff','#d9f6ff','#faf0d5'],decos=[['窗台盆栽',10,'Flower2'],['星星灯串',20,'Sparkles'],['霓虹招牌',30,'Store']]
const addr=n=>streets[Math.floor(n/4)]+' '+String(n%4+1).padStart(2,'0')+' 号',local='galaxy_live_',read=k=>{try{return JSON.parse(localStorage.getItem(local+k))}catch{return null}},set=(k,v)=>{try{localStorage.setItem(local+k,JSON.stringify(v))}catch{volatile=true}}
let volatile=false,mode='live',stamp=()=>new Date().toLocaleString('zh-CN',{month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'}),sound=false,night=read('night')??false

let db,me={id:0},page='login',pid=0,street=0,shift=0,cell=0,tab=0,cat='all',filter=-1,query='',prev='home',prevId=0,draft={},pending,projectDraft=null,projectDraftMedia=[],draftRows=[],feedbackRows=[],feedbackLoading=false,feedbackFrom='#live/home',feedbackKind='全部',draftKind='全部',pitchScope='all',feedbackFiles=[],guestMode=false,guestPayload=null,shareOpening=false
let projectLinkRows=[],projectLinkDraftId=''
const P=id=>db.projects.find(p=>p.id===+id),U=id=>db.people.find(u=>u.id===+id),owner=i=>db.people.find(u=>u.shop?.pos===i),mine=(u=me)=>db.projects.filter(p=>p.owner===u.id)
const save=()=>{let {visiting,target,hideQuest,finishRead}=me;set('prefs'+me.id,{visiting,target,hideQuest,finishRead})}
function chime(){if(!sound)return;try{let c=new AudioContext(),o=c.createOscillator(),g=c.createGain();o.type='square';g.gain.value=.025;o.connect(g);g.connect(c.destination);o.frequency.value=520;o.frequency.setValueAtTime(780,c.currentTime+.08);o.start();o.stop(c.currentTime+.16);o.onended=()=>c.close()}catch{}}
let wait,failedForm
function toast(t){let n=$('#note');n.textContent=t;n.className='show';clearTimeout(wait);wait=setTimeout(()=>n.className='',3300);chime()}
function modal(t,s,wide=false){box.className=wide?'widebox':'';box.innerHTML='<div class="paper">'+btn('close',icon('X'),'close','关闭对话框')+'<h2 id="boxTitle">'+t+'</h2>'+s+'</div>';if(!box.open)box.showModal();box.scrollTop=0}
function fail(t){const e=box.open?$$('#box .error').find(n=>n.closest('form')===failedForm)||$('#box .error'):$('#app .error');if(e){e.textContent=t;e.scrollIntoView({block:'nearest'})}else if(box.open){let x=document.createElement('div');x.className='error';x.setAttribute('role','alert');x.textContent=t;box.querySelector('.paper').append(x);box.scrollTop=box.scrollHeight}else toast(t)}
let restoring=false
function state(){
 return {page,pid,street,shift,cell,tab,mode,user:me.id,scroll:scrollY}
}
function syncPath(replace){
 let s=state(), hash=page==='projectDraft'?'#live/project-draft/'+pid:page==='cinemaDetail'?'#live/cinema/'+pid:page==='cinemaMine'?'#live/cinema-mine':page==='cinemaEdit'?'#live/cinema-edit'+(pid?'/'+pid:''):'#'+mode+'/'+page+(page==='home'?'/'+street+'/'+shift:['shop','project'].includes(page)?'/'+pid:'')+(tab?'?tab='+tab:'')
 try{history[replace?'replaceState':'pushState'](s,'',hash)}catch{}
}
function openPath(s){
 if(!s||s.user!==me.id||s.mode!==mode||s.page==='publish'||s.page==='shop'&&!U(s.pid)?.shop||s.page==='project'&&!P(s.pid))return false
 if(!['home','my','shop','plots','project','market','bank','news','agent','ad','decor','screen','cinema','cinemaDetail','cinemaMine','cinemaEdit','projectDraft','pitchbox'].includes(s.page))return false
 restoring=true;street=s.street;shift=s.shift;cell=s.cell;if(s.page==='decor')preview=[...me.wear];go(s.page,s.pid,s.tab);scrollTo(0,s.scroll||0);restoring=false;return true
}
function livePath(hash){
 if(hash==='#live/draftbox')return ['draftbox',0,0]
 if(hash==='#live/pitchbox')return ['pitchbox',0,0]
 if(hash==='#live/feedback')return ['feedback',0,0]
 const projectDraftPath=hash.match(/^#live\/project-draft\/([a-f0-9-]{36})$/)
 if(projectDraftPath)return ['projectDraft',projectDraftPath[1],0]
 const cinema=hash.match(/^#live\/cinema(?:\/([a-f0-9-]{36}))?$/)
 if(cinema)return [cinema[1]?'cinemaDetail':'cinema',cinema[1]||0,0]
 if(hash==='#live/cinema-mine')return ['cinemaMine',0,0]
 const edit=hash.match(/^#live\/cinema-edit(?:\/([a-f0-9-]{36}))?$/)
 if(edit)return ['cinemaEdit',edit[1]||0,0]
 if(hash.startsWith('#live/ad?draft='))return ['ad',0,0]
 const m=hash.match(/^#live\/(project|shop|screen|news|market|ad|agent)(?:\/(\d+))?(?:\?tab=(\d+))?$/)
 if(m&&(m[1]==='project'?P(m[2]):m[1]==='shop'?U(m[2])?.shop:true))return [m[1],+(m[2]||0),+(m[3]||0)]
 return ['home',0,0]
}
window.addEventListener('popstate',e=>{
 if(page==='login'){leaveLogin();return}
 if(guestMode){boot().catch(bootError);return}
 if(page!=='login'&&!openPath(e.state)){
  restoring=true;const hash=location.hash;go(...livePath(hash));restoring=false
  if(hash.startsWith('#live/ad?draft=')){syncPath(true);safe(()=>openAdDraft(hash))}
 }
})
window.addEventListener('hashchange',()=>{if(guestMode)boot().catch(bootError)})
function go(k,id=0,t=0){
 if(page==='cinema'&&k!=='cinema')cinemaUI.leave()
 if(page==='home'&&moving)stopWalk();if(k==='my'){k='shop';id=me.id}if(k==='plots')k='home'
 if(k==='project'&&page!=='project'){prev=page;prevId=pid}
 page=k;pid=k.startsWith('cinema')||k==='projectDraft'?id:+id;tab=+t;box.close();
 if(k==='projectDraft'){projectDraft=null;render();Promise.all([api('project-drafts/'+id),api('media')]).then(([v,m])=>{if(page==='projectDraft'&&pid===id){projectDraft=v;projectDraftMedia=m.items||[];render()}}).catch(e=>fail(e.message))}
 else if(k==='draftbox'){draftRows=[];render();api('drafts').then(r=>{if(page==='draftbox'){draftRows=r.items||[];render()}}).catch(e=>fail(e.message))}
 else if(k==='feedback'){feedbackRows=[];feedbackLoading=true;render();api('feedback').then(r=>{feedbackRows=r.items||[]}).catch(e=>fail(e.message)).finally(()=>{feedbackLoading=false;if(page==='feedback')render()})}
 else render()
 scrollTo(0,0);if(!restoring)syncPath(false);$('#app h1')?.focus({preventScroll:true})
}
const update=t=>{save();box.close();render();if(t)toast(t)}
const assetIcon=(kind,i,w)=>'<img class="residentAsset" src="/assets/'+kind+'/'+i+'.png" width="'+w+'" height="'+w+'" alt="">'
const avatar=(u,w)=>Number.isInteger(u.avatar)?assetIcon('avatars',u.avatar,w):pix(u.face,w)
const avatarNames=['小电脑','宇航员','猫店长','机器人','程序员','设计师']
const markNames=['工具工坊','创意工作室','内容书屋','游戏机厅']
function imageChoices(label,name,kind,names,selected){
 return '<fieldset class="imageChoices"><legend>'+esc(label)+'</legend><div class="imageChoiceGrid">'+
  names.map((caption,i)=>'<label class="imageChoice"><input type="radio" name="'+name+'" value="'+i+'"'+(selected===i?' checked':'')+'><span>'+
   assetIcon(kind,i,52)+'<span>'+esc(caption)+'</span></span></label>').join('')+'</div></fieldset>'
}
const pendingCents=()=>db.pending.reduce((sum,item)=>sum+item.n,0)
const totalAssets=()=>Math.round((Math.round(me.coins*100)+Math.round(me.cash*100)+pendingCents())/100)
function header(){
 let navs=[['home','Store','商业街'],['market','ShoppingBag','项目集市'],['cinema','Camera','银河影院'],['my','House','我的店铺'],['news','Newspaper','银河商报'],['ad','Radio','广告公司'],['agent','Bot','助手']]
 return '<header><div class="wrap bar">'+btn('home',pix(7,43)+'银河Mall','logo','银河Mall 首页')+'<nav aria-label="主菜单">'+navs.map(([a,i,t])=>btn(a,icon(i,19)+t, (page===a||a==='my'&&['plots','shop','publish','decor'].includes(page))?'selected':'')).join('')+'</nav>'+row(btn('bank',coin(totalAssets(),23)+'<span>总资产</span>','wallet','银河银行 · 总资产 '+totalAssets()+' 银河币')+btn('profile',avatar(me,29),'avatar',me.name+' · 居民证与登录'),'account')+'</div></header>'
}
const art=[[3,0],[1,0],[2,0],[2,1]],posArt=[[3,0,0],[3,0,1],[3,0,2],[0,2],[1,0,0],[1,0,1],[3,1,1],[1,0,2],[2,0,0],[2,0,1],[2,0,2],[0,0],[3,1,2],[2,1,0],[2,1,1],[2,1,2]]
function pic(k,idx,cl=''){
 const [im,r,i]=k,ix=i??r,yy=im>1&&r?100:0
 return '<div class="crop '+cl+'" style="--image:var(--bg'+im+');--parts:'+(im>1?2:1)+';--source:'+([20,50,80][ix])+'%;--side:'+idx+';--sy:'+yy+'%"></div>'
}
const focal=[0,0,0,1],initial=i=>{street=i;shift=focal[i];cell=shift}
const landmarks={2:[553,494],17:[836,256]}
let landmark=0
let currentAd=k=>db.orders.filter(o=>o.type===k&&o.end>Date.now()&&o.start<=Date.now())
// Coordinates are in the original town panorama. Each lot and door shares one ID.
const shopKinds=['耳机','银河银行','火箭','放映厅','糖果','调色盘','银河报社','时钟','银河广告公司','樱桃蛋糕','抹茶','招财猫','花园','蘑菇','树芽','银河装修城']
const xx=[149,322,493,661,1024,1193,1353,1529,150,317,480,650,1028,1192,1360,1527]
const nodes=xx.map((x,i)=>[x,i<8?425:796]).concat([[836,630],[836,796],[670,538],[1002,538],[760,419],[912,419],[836,336],[37,425],[37,796],[1637,425],[1637,796],[732,589],[940,589],[675,479],[997,479],[771,356],[901,356]])
const graph=nodes.map(()=>[])
// Walk the arc in front of the fountain, keeping the avatar off its pedestal.
const routes=[[0,1,2,3,29,18,27,16,28,19,30,4,5,6,7],[8,9,10,11,17,12,13,14,15],[16,17]]
routes.forEach(a=>a.slice(1).forEach((n,i)=>{graph[a[i]].push(n);graph[n].push(a[i])}))
const locKey=()=>mode+'-pos-'+me.id
const startNode=()=>{const n=read(locKey());return Number.isInteger(n)&&n>=0&&n<=16?n:16}
let at=startNode(),focusStreet=-1,travel=0,moving=false,routeTime=0,walkDir=1,journey=0,stand=nodes[at],activeDest=null,detailsMode=false
let lastStreet=at<16?at>>2:2
const reduce=()=>matchMedia('(prefers-reduced-motion:reduce)').matches
const narrow=()=>innerWidth/innerHeight<1.21
const shopLabel=n=>npc[n]?.[0]||owner(n)?.shop.name||shopKinds[n]+'空铺'
const targetName=n=>n===16?'中央广场':addr(n)+' · '+shopLabel(n)
function toon(){
 const art=[
 '      xxxxxx       ',
 '    xxppppppxx     ',
 '   xphhpppppppx    ',
 '  xppppppppppppx   ',
 '  xppllllllllllx   ',
 ' xxlllxhhxxxxxllxx ',
 ' xbbxxxxxxxxxxxxpx ',
 ' xbbbxxbbbbbxbxxxx ',
 ' xbbbxwbxwwwwbwwx  ',
 ' xbbxwwwxxwwwxxwx  ',
 ' xbbxwwwxxwwwxxwx  ',
 ' xbbxwrrwwwwwwrrx  ',
 '  xbbxwwwwbbwwwx   ',
 '   xxxwwwwwwwwx    ',
 '   xyxxooooooxx    ',
 '  xyyxvvxwwxvvx    ',
 '  xyoxvvxwwxvvx    ',
 '  xxwxllxwwxllwx   ',
 '   xwxxxxvvxxxx    ',
 '    xddddddddx     ']
 const colors={x:'#291d45',p:'#fb5585',h:'#fff5dc',l:'#faafd0',b:'#57334a',w:'#ffdeb9',r:'#f09279',y:'#ffe168',o:'#ffab2b',v:'#8152eb',d:'#414075'}
 let layers=Object.entries(colors).map(([k,c])=>'<path fill="'+c+'" d="'+art.map((r,y)=>[...r].map((q,x)=>q===k?'M'+x+' '+y+'h1v1h-1z':'').join('')).join('')+'"/>').join('')
 return '<svg viewBox="0 0 19 25" shape-rendering="crispEdges" aria-hidden="true">'+layers+'<g class="leftboot"><path fill="#291d45" d="M5 19h4v5H4v-3h1z"/><path fill="#fff" d="M5 21h3v2H5z"/></g><g class="rightboot"><path fill="#291d45" d="M9 19h5v2h1v3H9z"/><path fill="#fff" d="M10 21h4v2h-4z"/></g></svg>'
}
const nodeStyle=(x,y)=>'left:'+x/16.72+'%;top:'+y/9.41+'%'
function facade(n){
 let u=owner(n),isNpc=!!npc[n],label=isNpc?npc[n][0]:u?u.shop.name:'招租 · '+rents[n]+' 币', status=isNpc?'NPC 服务':u?(guestMode?'已开店':'店长'+u.name):'空铺，周租 '+rents[n]+' 币'
 return btn('door:'+n,'<span class="shopSign">'+(u===me?icon('Star',13):'')+'<b>'+esc(label)+'</b></span>','facade '+(isNpc?'publicShop':u===me?'myDoor':u?'human':'available'),addr(n)+' · '+shopKinds[n]+(u?' · '+u.shop.name:'')+' · '+status,'id="house'+n+'" style="'+nodeStyle(xx[n],n<8?273:648)+'" title="'+esc(targetName(n)+' · '+status)+'"')
}
function streetSign(i){
 return btn('tour:'+i,'<b>'+streets[i]+'</b>'+icon('ChevronRight',15),'avenue avenue'+i,'走进'+streets[i]+'，查看四间店铺','style="'+nodeStyle(i%2?1274:402,i<2?137:502)+'"')
}
const miniSpot=(s)=>btn('tour:'+s,streets[s],'quart','走进'+streets[s])
function world(){
 return '<main id="world" class="'+(night?'midnight':'')+'" aria-label="银河商业街互动地图"><h1 class="sr">银河商业街</h1><div class="mapstage" id="terrain">'+
 '<div class="sceneryMap"></div><div class="sparkles" aria-hidden="true">'+Array.from({length:19},(_,i)=>'<i class="shine" style="'+nodeStyle(30+i*88,i%2?((i*251)%125):((i*17)%50+870))+';animation-delay:-'+i*.37+'s"></i>').join('')+'</div>'+
 streets.map((s,i)=>'<section aria-label="'+s+'" class="district" id="hood'+i+'">'+streetSign(i)+[0,1,2,3].map(j=>facade(i*4+j)).join('')+'</section>').join('')+
 mapLandmarks()+
 '<button data-act="plaza" id="fountain" aria-label="回到中央广场" title="回到中央广场"><span class="plazaLabel">中央广场</span></button><div id="route" aria-hidden="true"></div>'+
 '<div id="walker" style="'+nodeStyle(...stand)+'"><div class="mePin"></div><div class="boots">'+toon()+'</div></div></div>'+
 '<div class="hudTop"><div class="idbar">'+btn('profile',avatar(me,33),'idface','我的居民证 · '+me.name)+'<div><strong>'+esc(me.name)+'</strong><small>Lv.'+level(me)+' · '+(mode==='demo'?'演示街':'银河居民')+'</small></div>'+btn('bank','<span>总资产</span>'+coin(totalAssets(),22),'cashBtn','银河银行 · 总资产 '+totalAssets()+' 银河币')+'</div>'+
 '<div class="mapOps">'+btn('light',icon(night?'Sun':'Moon',20),'toolbtn',night?'切换日景':'切换夜景')+btn('sound',icon(sound?'Volume2':'VolumeX',20),'toolbtn',sound?'关闭音效':'开启音效')+btn('gamemenu',icon('LayoutGrid',20)+'<span>菜单</span>','toolbtn menuGame','银河菜单')+'</div></div>'+
 '<div class="hudTask">'+(guestMode?'':taskChip())+'</div>'+
 '<div id="mapBottom"><div class="keyhint"><kbd>↑ ↓ ← →</kbd> 走动　<kbd>E</kbd> 进店</div><div id="interact"></div>'+row(btn('maphelp',icon('CircleHelp',20),'toolbtn','操作说明')+btn('mapzoom',icon('Map',19)+'<span id="zoomName">街区</span>','toolbtn widebtn','全景与街区切换'),'zoomtools')+'</div>'+
 '<div class="streetrail">'+btn('around:-1',icon('ChevronLeft'),'toolbtn','上一条街')+btn('streets','<span id="streetWord">选择街道</span>'+icon('ChevronDown',15),'toolbtn widebtn','街道列表')+btn('around:1',icon('ChevronRight'),'toolbtn','下一条街')+'</div>'+
 '<div class="sr" role="status" id="mapLive"></div></main>'
}

function mapLandmarks(){
 const o=currentAd(2)[0]
 return '<div class="map-billboard" style="'+nodeStyle(...landmarks[2])+'">'+
  '<img src="/assets/billboard-frame.png" alt="">'+(o?round.adArt(o,P(o.p),'map-screen'):'<div class="ad-art map-screen"><span class="creative-copy"><strong>欢迎入驻</strong></span></div>')+
  btn('spot:2','商业街大屏','landmark-sign','商业街大屏 · 拉近地图')+
  (landmark===2?btn('screen','查看大屏','map-place-action'):'')+'</div>'+
  '<div class="map-cinema" style="'+nodeStyle(...landmarks[17])+'">'+btn('spot:17','<img src="/assets/cinema-building.svg" alt="">','cinema-landmark','银河影院建筑 · 拉近地图')+btn('spot:17',icon('Camera',18)+' 银河影院','landmark-sign','银河影院 · 拉近地图')+
  (landmark===17?btn('cinema','进入影院','map-place-action'):'')+'</div>'
}
function zoomSpot(id){
 if(!landmarks[id])return
 if(page!=='home')go('home')
 box.close();stopWalk();landmark=id;focusStreet=-1;detailsMode=true;render();camera()
}
function featureMenu(){
 const items=[['my','Store','我的店铺'],['market','ShoppingBag','项目集市'],['cinema','Camera','银河影院'],['ad','Radio','银河广告公司'],['news','Newspaper','银河商报'],['agent','Bot','银河助手'],['bank','Landmark','银行账本'],['quests','Flag','新手任务'],['rules','BookOpen','玩法指南'],['profile','UserRound','我的居民证']]
 modal(pix(7,35)+'银河Mall', '<div class="mapmenu">'+items.map(([a,i,t])=>btn(a,icon(i,22)+t,'mapoption')).join('')+'</div><hr>'+row(btn('refresh','刷新街区')+sp+btn('maphelp','操作说明','link'))+hint('银河商业街 · 团队内测版'))
}
function mapHelp(){
 modal(icon('Map',26)+'怎么逛街？','<div class="manual"><h3>点店铺，直接进门</h3><p>点击屋顶或招牌，小人会走到门口。空铺可以直接开店，居民店铺可以看货架，紫色招牌提供街区服务。</p><h3>点街名，拉近看四间店</h3><p>按 M 或右下角地图按钮切换全景与近景。手机可以左右滑动换街。</p><h3>方向键或 WASD 走动</h3><p>左右走到相邻门前，上下沿广场穿街。按 E 或回车进店，按 Esc 返回地图或退出近景。</p></div>'+row(btn('quests','新手任务','purple')+btn('close','继续逛街')))
}
function streetList(){modal(icon('Map')+'去哪里逛？','<div class="mapmenu">'+streets.map((s,i)=>miniSpot(i)).join('')+'</div>'+row(btn('overview','全景地图')+btn('plaza','返回中央广场','primary'),'mt'))}
function showMapInfo(n=at){
 let output=$('#interact');if(!output)return
 let empty=n<16&&!owner(n)&&rents[n]
 let target=empty?(me.shop?'查看':'开店'):'进店'
 let tag=n===16?'中央广场':(addr(n)+' · '+(empty?shopKinds[n]:shopLabel(n)))
 output.innerHTML=n===16?btn('streets',icon('MapPin',18)+'中央广场'+icon('ChevronDown',16),'interbtn','中央广场 · 选择街道'):btn('door:'+n,'<span>'+esc(tag)+'</span><b>'+target+'</b>','interbtn',targetName(n)+' · '+target)
 $('#mapLive').textContent=tag;$('#streetWord').textContent=focusStreet<0?'选择街道':streets[focusStreet]
 $('#zoomName').textContent=focusStreet<0&&!landmark?'拉近街区':'返回全景'
 $$('.facade').forEach((b,i)=>{b.classList.toggle('near',n===i);b.setAttribute('aria-current',n===i?'location':'false')})
}
function camera(instant=false){
 const w=$('#world'),t=$('#terrain');if(!w||!t)return
 let s=focusStreet,close=s>=0||landmark!==0,rect=w.getBoundingClientRect(),ww=rect.width,hh=rect.height,ratio=ww/hh
 let portrait=ratio<1.18
 let scale=close?Math.min(ww/800,(hh-(portrait?210:116))/425):Math.min(ww/1672,hh/920)
 if(!close&&portrait)scale=ww/1672
 let tw=scale*1672,th=scale*941
 let cx=close?(s%2?1267:405):836,cy=close?(s<2?280:664):470.5
 if(close&&ratio>1.9)cy=s<2?280:666
 if(landmark)[cx,cy]=landmarks[landmark]
 let left=Math.round(ww/2-cx*scale),top=Math.round(hh/2-cy*scale)
 let half=close&&portrait&&ratio<.80; if(half)top=Math.round((hh-th)/2)
 w.classList.toggle('closeview',close);w.classList.toggle('portrait',portrait);w.classList.toggle('whole',!close)
 t.style.transition=instant?'none':''
 t.style.width=tw+'px';t.style.height=th+'px';t.style.left=left+'px';t.style.top=top+'px'
 t.style.setProperty('--factor',scale)
 $$('.district').forEach((el,i)=>{el.inert=close&&!landmark&&(half?s%2!==i%2:s!==i);el.classList.toggle('unfocused',close&&!landmark&&(half?s%2!==i%2:s!==i))})
 if(s>=0)lastStreet=s
 showMapInfo()
}
function startMap(){
 let w=$('#world');if(!w)return
 camera(true)
}
function routeTo(from,to){
 let queue=[[from]],seen=new Set([from])
 while(queue.length){let a=queue.shift(),u=a[a.length-1];if(u===to)return a
 for(let i of graph[u])if(!seen.has(i)){seen.add(i);queue.push([...a,i])}}
 return [from,to]
}
function placePlayer(p,flip){
 let el=$('#walker');if(!el)return
 el.style.left=p[0]/16.72+'%';el.style.top=p[1]/9.41+'%';el.style.setProperty('--look',flip)
}
function stopWalk(){
 journey++;cancelAnimationFrame(travel);moving=false;activeDest=null
 stand=nodes[at];placePlayer(stand,1);$('#walker')?.classList.remove('onfoot')
 if($('#route'))$('#route').innerHTML=''
}
function walk(n,enter=false,look=false){
 if(landmark){landmark=0;render()}
 if(page!=='home'||!Number.isInteger(n)||n<0||n>16)return
 const man=$('#walker');if(!man)return
 if(moving&&n===activeDest)return
 let was=focusStreet
 stopWalk()
 const id=journey,from=at,steps=routeTo(at,n).map(i=>nodes[i])
 const cross=was!==-1&&(n===16||n>>2!==was)
 if(cross){focusStreet=-1;camera()}
 let bits=[],length=0
 for(let i=1;i<steps.length;i++){
 let [a,b]=steps[i-1],[x,y]=steps[i],l=Math.hypot(x-a,y-b)
 bits.push({a,b,x,y,beg:length,l});length+=l
 }
 const duration=reduce()?0:Math.min(1280,Math.round(length*1.12)+70)
 const arrive=()=>{
 if(id!==journey||page!=='home')return
 at=n;stand=nodes[at];set(locKey(),at);moving=false;activeDest=null
 if(n<16){street=n>>2;lastStreet=street;cell=n%4}
 if(n===16){focusStreet=-1;detailsMode=true}
 else if(look||was!==-1||narrow())focusStreet=n>>2
 placePlayer(stand,1);man.classList.remove('onfoot');$('#route').innerHTML='';camera();syncPath(true)
 if(enter&&n!==16)enterHome(n)
 }
 if(n===at||!duration)return arrive()
 activeDest=n;moving=true
 $('#route').innerHTML='<svg viewBox="0 0 1672 941" width="100%" height="100%"><polyline points="'+steps.map(p=>p.join(',')).join(' ')+'" fill="none" stroke="#fffde4" stroke-linecap="round" stroke-dasharray="1 15" stroke-width="6"/></svg>'
 man.classList.add('onfoot')
 let start=performance.now()
 function frame(now){
 if(page!=='home'||id!==journey)return
 const dt=Math.min(1,Math.max(0,(now-start)/duration)),target=dt*length
 let part=bits.find(p=>p.beg+p.l>=target)||bits[bits.length-1]
 const r=(target-part.beg)/part.l
 placePlayer([part.a+(part.x-part.a)*r,part.b+(part.y-part.b)*r],part.x<part.a?-1:1)
 if(dt<1)travel=requestAnimationFrame(frame);else arrive()
 }
 travel=requestAnimationFrame(frame)
}
function enterHome(n){
 if(npc[n]){act(npc[n][1]);return}
 let u=owner(n)
 if(guestMode){if(u){location.hash='#live/shop/'+u.id;return}loginRequired('开店');return}
 if(u){go('shop',u.id);return}
 if(me.shop){modal(pix(9)+'空铺 · '+shopKinds[n],'<p>'+addr(n)+'，周租 '+rents[n]+' 币。你已在'+addr(me.shop.pos)+'开店，每人限租一间。</p>'+row(btn('my','我的店铺','purple')+btn('close','继续逛街')));return}
 rent(n)
}
function tour(i){
 if(landmark){landmark=0;render()}
 box.close()
 if(page!=='home')go('home')
 stopWalk()
 focusStreet=i;lastStreet=i;detailsMode=false;street=i
 let target=at<16&&(at>>2)===i?at:i*4+(i%2?0:3)
 if(at>>2!==i){at=target;stand=nodes[target];placePlayer(stand,1);set(locKey(),at)}
 camera();syncPath(true)
}
function moveKey(x,y){
 if(moving)return
 let dest
 if(at===16)dest=y<0?3:y>0?11:x>0?12:11
 else if(y!==0)dest=at<8?(y>0?at+8:at):(y<0?at-8:at)
 else{let col=at%8;dest=(col===0&&x<0||col===7&&x>0)?at:at+x}
 if(dest!==at)walk(dest)
}
function worldAct(a,n){
 switch(a){
 case 'door':walk(n,true);break
 case 'tour':case 'street':tour(n);break
 case 'plaza':box.close();walk(16);break
 case 'mapzoom':if(focusStreet<0&&!landmark)tour(at===16?lastStreet:at>>2);else worldAct('overview');break
 case 'overview':box.close();stopWalk();landmark=0;focusStreet=-1;detailsMode=true;render();break
 case 'streets':streetList();break
 case 'maphelp':mapHelp();break
 case 'gamemenu':featureMenu();break
 case 'around':tour(((focusStreet<0?lastStreet:focusStreet)+n+4)%4);break
 case 'quests':questBook();break
 case 'nextquest':advanceQuest();break
 case 'findlot':findLot();break
 
 case 'fieldtrip':visitNext();break
 case 'shelvequest':me.hideQuest=!me.hideQuest;save();box.close();if(page==='home')render();else{$('.questline')?.remove();$('header').insertAdjacentHTML('afterend',questLine())}break
 case 'skipintro':box.close();break
 default:return false
 }
 return true
}
document.addEventListener('keydown',e=>{
 if(page==='login')return
 if(e.metaKey||e.ctrlKey||e.altKey||e.isComposing||box.open||e.target.closest?.('input,textarea,select,[contenteditable="true"]'))return
 if(page==='login')return
 if(page!=='home'){if(e.code==='Escape'){e.preventDefault();go('home')}return}
 const moves={KeyA:[-1,0],ArrowLeft:[-1,0],KeyD:[1,0],ArrowRight:[1,0],KeyW:[0,-1],ArrowUp:[0,-1],KeyS:[0,1],ArrowDown:[0,1]}
 if(moves[e.code]){e.preventDefault();e.target.blur?.();moveKey(...moves[e.code]);return}
 if(e.repeat)return
 if(e.code==='KeyE'||(e.code==='Enter'&&!e.target.closest?.('button,a'))){e.preventDefault();if(!moving)at===16?streetList():enterHome(at)}
 if(e.code==='KeyM')worldAct('mapzoom')
 if(e.code==='Escape'){stopWalk();worldAct('overview')}
 if(e.code==='KeyQ')questBook()
})
window.addEventListener('resize',()=>{if(page==='home')camera(true)})
let touchOrigin
document.addEventListener('touchstart',e=>{touchOrigin=e.target.closest('#terrain')?e.touches[0]:null},{passive:true})
document.addEventListener('touchend',e=>{
 if(!touchOrigin)return
 const dx=e.changedTouches[0].clientX-touchOrigin.clientX,dy=e.changedTouches[0].clientY-touchOrigin.clientY
 touchOrigin=null
 if(Math.abs(dx)>42&&Math.abs(dx)>Math.abs(dy)){if(e.cancelable)e.preventDefault();worldAct('around',dx<0?1:-1)}
},{passive:false})

function shopSteps(u=me){
 const products=mine(u),named=products.some(p=>p.pitches.some(r=>r.by===u.id))||db.orders.some(o=>o.owner===u.id)
 return [
 [!!u.shop,'挑一间空铺开店','在地图上点带周租的门面，写下店名与招牌语。首周免租，开店领 50 币。','去选铺'],
 [!!products.length,'上架第一个项目','可以先选「制作中」，填好项目用途和宣传语，预览后再上架。支持直接导入 JSON。','去上架'],
 [named,'写一句推广语','打开项目的「帮忙吆喝」，选一个具体受众，写下推荐理由。站内发布免费。','去吆喝']
 ]
}
const shopDone=u=>shopSteps(u).every(x=>x[0])
function tripTarget(){
 let a=db.projects.filter(p=>!p.terms.member&&p.s===0)
 return a.find(p=>p.id===me.target) || a.find(p=>p.reviews.some(r=>r.by===me.id&&!r.machine&&r.rev===p.rev))||a.find(p=>p.visits.includes(me.id))||a[0]
}
function tripSteps(){
 let p=tripTarget()
 return [
 [!!p?.visits.includes(me.id),'串门试一个项目','从街坊的货架里打开免费 Demo，回来后填写反馈。','去体验'],
 [!!p?.terms.tried,'留一条体验反馈','给作者一个具体建议，你的体验会留在项目下。','写反馈'],
 [db.invest.some(r=>r.by===me.id&&r.p===p?.id),'支持喜欢的项目','自愿支持 5 币起。确认前可以查看扣款和预计份额，也可以到此结束。','看份额']
 ]
}
function questState(){
 let side=me.visiting||false,steps=side?tripSteps():shopSteps(),i=steps.findIndex(x=>!x[0])
 return {side,steps,i,task:i<0?[true,side?'街坊体验官':'开街先锋','点开查看已获得的徽章。','看荣誉']:steps[i]}
}
function taskChip(){
 const {side,steps,i,task}=questState()
 if(me.hideQuest)return btn('quests',icon('Flag',18),'toolbtn','查看新手任务')
 return '<div class="questpill">'+btn('quests','<span class="taskmark">'+pix(i<0?6:7,29)+'</span><span class="tasktxt"><small>'+(side?'串门任务':'新手任务')+'　'+(i<0?'已完成':(i+1)+' / 3')+'</small><b>'+task[1]+'</b></span>','taskmain','新手任务 · '+task[1])+btn('nextquest',task[3]+icon('ChevronRight',15),'taskgo')+'</div>'
}
function questLine(){
 if(me.hideQuest)return ''
 let {i,task,side}=questState(),tip=task[2],actName=task[3]
 if(page==='publish'&&i===1&&!side){tip='还没做完也能上架，选择「制作中」即可跳过 Demo 链接。';actName='用灵感试填'}
 if(page==='project'&&i===2&&!side&&tab===2&&P(pid).owner===me.id){tip='选一个受众，写一句话，点击「提交到站内话术库」。';actName='去填写'}
 if(i<0&&me.finishRead)return ''
 return '<div class="questline"><div class="wrap">'+btn('quests',icon('Flag',17)+'<b>'+(side?'串门任务':'新手任务')+' '+(i<0?'完成':(i+1)+'/3')+' · '+task[1]+'</b>','lineopen')+'<span>'+tip+'</span>'+sp+btn('nextquest',actName+icon('ArrowRight',15),'link')+btn('shelvequest',icon('X',16),'qClose','收起新手任务')+'</div></div>'
}
function questBook(){
 let {side,i,steps,task}=questState()
 modal(pix(7,32)+(side?'串门任务':'新手任务 · 开张大吉'),'<div class="questintro">'+(side?'亲自试、认真说，再决定要不要支持。':'先当一次店长，再去拜访街坊。完成开店三步，在自己的店里挂上「开街先锋」徽章。')+'</div>'+
 steps.map(([done,t,info,l],j)=>'<div class="questrow '+(j===i?'present':'')+'"><b class="questnum">'+(done?icon('Check',18):j+1)+'</b><div class="grow"><h3>'+t+'</h3>'+hint(info)+'</div>'+(done?badge('完成',2):j===i?btn('nextquest',l,'gold'):'')+'</div>').join('')+
 (i<0?'<div class="tip">'+icon('Trophy')+'已获得「'+task[1]+'」徽章</div>':'')+
 row((side?btn('mainquest','开店任务','link'):btn('fieldtrip','去拜访街坊','link'))+sp+btn('shelvequest',me.hideQuest?'恢复引导':'收起引导','link')+(i<0?btn('achieved','收好徽章','purple'):btn('close','关闭','secondary')),'wraprow mt'))
}
function findLot(){
 box.close()
 if(me.shop)return go('my')
 if(page!=='home')go('home')
 let n=at<16&&rents[at]&&!owner(at)?at:[11,3,4,12,0,2,5,7,9,10,13,14].find(k=>!owner(k))
 if(n===undefined)return toast('本街铺位已满，暂时可以拜访街坊。')
 toast('点击招租门面，或按 E 查看开店条件。')
 walk(n,false,true)
}
function advanceQuest(){
 let {side,i}=questState()
 box.close()
 if(i<0){questBook();return}
 if(side)return visitNext()
 if(i===0)return findLot()
 if(i===1){
 if(page==='publish'){
 let f=$('form[data-form="publish"]')
 if(f.elements.name.value||f.elements.tag.value||f.elements.desc.value||f.elements.aud.value)return toast('已保留你填的内容，请继续完善。')
 let d=pack();d.项目名称='会议行动清单';importJson(d);return
 }
 return act('publish')
 }
 const item=mine()[0]
 if(page!=='project'||P(pid).owner!==me.id||tab!==2)go('project',item.id,2)
 let f=$('form[data-form^="pitch:"]')
 if(f){f.scrollIntoView({block:'center'});f.elements.aud.focus({preventScroll:true})}
}
function visitNext(){
 box.close();let p=tripTarget()

 if(!p)return modal(pix(8,32)+'等第一位街坊来开店','<p>还没有其他人可体验的项目，先看看正在制作的创意吧。</p>'+btn('market','前往项目集市','purple'))
 me.target=p.id;me.visiting=true;me.finishRead=false;me.hideQuest=false;save()
 let {i}=questState()
 if(i<0)return questBook()
 if(i===0){
 let here=page==='project'&&pid===p.id
 go('project',p.id);if(here)act('demo:'+p.id)
 }else if(i===1){go('project',p.id,1);$('form[data-form^="feedback:"] textarea')?.focus()}
 else{go('project',p.id);support(p)}
}

const shopCTA=()=>btn('my',me.shop?icon('Store')+'进入我的店铺':icon('Plus',20)+'我要开店','purple')
function passport(){return ''}
function plots(){return world()}
function rent(n){if(me.shop)return modal('已拥有一家店铺','<p>每人限开一家店。</p>'+shopCTA());if(!rents[n]||owner(n))return fail('此铺位已被选走')
 modal(pix(9,28)+shopKinds[n]+' · 在这里开店',row('<div class="thumb">'+pic(posArt[n],1)+'</div><div><h3>'+addr(n)+'</h3>'+hint('每周 '+rents[n]+' 币 · 首周免租 · 固定铺位')+'</div>')+form('rent:'+n,field('店铺名','name',me.name.slice(0,7)+'的奇物铺','','required maxlength="12"')+field('招牌语','tag','让好点子在这里发光。','','required maxlength="42"')+hint('确认后 50 币存入经营账户。周租从经营账户扣除，余额不足时减免。')+submit('确认开店，领取 50 币')))}
function shop(u){
 const own=u===me,q=u.shop,arr=mine(u).concat(db.projects.filter(p=>p.team.some(t=>t.id===u.id&&t.ok)))
 if(own&&!q)return '<main class="wrap my-shop-page">'+title('Store','我的店铺',btn('open-rent-selector',icon('Plus')+'开设店铺','purple'))+panel('还没有开店','<p>你仍可在这里管理与本人相关的应用机会。开店后，项目和经营入口也会汇集在此。</p>'+btn('open-rent-selector','去选择店铺','secondary'))+applicationOpportunities()+'</main>'
 return '<section class="inside '+(u.wear.includes(2)?'glow':'')+'" aria-label="店铺内景"><div class="room"></div>'+btn('home',icon('ArrowLeft',15)+'出店','exitshop')+''+[0,1,2].map((i)=>btn(i===0?'bio:'+u.id:i===1?arr.length?'project:'+arr[0].id:own?'publish':'shelf':own?'bank:0:1':'honor:'+u.id,'<span>'+(i===0?'店长 · '+esc(u.name):i===1?arr.length?'招牌 · '+esc(arr[0].name):own?'上架第一个项目':'商品货架':own?'收银机':'荣誉墙')+'</span>','door d'+i)).join('')+decorView(u.wear)+'</section><main class="wrap">'+title('Store',esc(q.name)+(own?'<span class="shopAssets">经营资产 '+coin(me.cash,18)+'</span>':''),(own?btn('decor',icon('WandSparkles')+'装修','secondary')+btn('ad',icon('Megaphone')+'推广','secondary')+btn('publish',icon('Plus')+'上架','purple'):btn('bio:'+u.id,'查看店长','secondary'))+btn('share-copy:shop:'+u.id,'复制链接','secondary'))+
 row((Number.isInteger(q.mark)?assetIcon('shops',q.mark,36):'')+badge('店主 · '+esc(u.name))+badge(addr(q.pos))+badge('周租 '+rents[q.pos]+' 币',3)+hint(esc(q.tag))+(own?btn('edit','编辑店铺','link'):'')+sp+btn('honor:'+u.id,icon('Trophy',18)+'店内荣誉','link'),'wraprow')+'<h2 id="shelf" class="mt">商品货架 '+badge(arr.length+' 件')+'</h2>'+showCards(arr,own?'shop':'other')+(own?applicationOpportunities()+panel('经营手账',row(btn('bank','查看经营流水')+btn('agent',icon('Bot')+'银河助手')+btn('news:0:1','查看话术库'),'wraprow')+hint('店铺收入和支出可在收银机查询。')):'')+'</main>'
}
function applicationOpportunities(){
 const rows=(db.news?.opportunities||[]).filter(item=>P(item.p)&&(item.by===me.id||P(item.p).owner===me.id))
 return panel('应用机会',hint('围绕项目的潜在试用、试点需求和合作线索。只有项目主创与推荐人可见。')+
  (rows.length?'<div class="application-opportunity-list">'+rows.map(item=>'<article class="application-opportunity-row">'+badge(item.by===me.id?'我推荐':'收到机会',item.by===me.id?2:3)+badge(item.state||'待跟进')+btn('project:'+item.p+':3',esc(P(item.p).name),'link')+para(item.text)+(item.time?'<small>'+time(item.time)+'</small>':'')+'</article>').join('')+'</div>':hint('暂无与你相关的应用机会。')))
}
function card(p){
 let u=U(p.owner)
 return '<article class="card" aria-label="'+esc(u.shop.name+' · '+p.name)+'">'+round.cardCover(p)+row(tile(p.f)+'<div class="grow">'+btn('project:'+p.id,esc(p.name),'plain')+btn('shop:'+u.id,(Number.isInteger(u.shop.mark)?assetIcon('shops',u.shop.mark,20):'')+esc(u.shop.name),'hint seller')+(page==='market'&&p.owner===me.id?badge('我的项目',2):'')+'</div>'+badge(stages[p.s],p.s===0?2:p.s===1?1:3))+'<p>'+esc(p.tag)+'</p>'+row((guestMode?'':'<span class="stat">'+icon('Eye',17)+p.visits.length+'</span><span class="stat">'+coin(p.funds,18)+'</span>')+sp+btn('project:'+p.id,p.s===2?'参与众筹':'查看项目','primary','查看项目 · '+u.shop.name+' · '+p.name),'foot')+'</article>'
}
const tile=(f,w=38)=>'<div class="icon" style="background:'+themes[f]+'">'+pix(f,w)+'</div>'
function showCards(a,where=''){return a.length?'<div class="grid">'+a.map(card).join('')+'</div>':empty(where==='other'?'店长正在备货':where==='shop'?'货架还空着':db.projects.length?'没找到符合条件的项目':'第一个项目，等你上架',where==='other'?'':db.projects.length&&where!=='shop'?btn('clear','清除筛选'):btn('publish',icon('Plus')+'上架项目','purple')+(mode==='fresh'?btn('switch','体验多人互动','link'):''))}
function result(){
 let a=db.projects.filter(p=>matchesProjectFilter(p,cat)&&(filter<0||filter===p.s)&&[p.name,p.tag,U(p.owner).shop.name,String(p.id)].join(' ').toLowerCase().includes(query.toLowerCase()))
 return showCards(tab===0?a.reverse():a.sort((a,b)=>b.funds-a.funds))
}
function matchesProjectFilter(project,id){
 if(!id||id==='all')return true
 const facets=db?.projectFilters||[],facet=facets.find(item=>item.id===id)
 if(!facet)return true
 if(project.facet)return project.facet===id
 const legacy=facets.find(item=>(item.legacy||[]).includes(cats[project.c]))
 if(legacy)return legacy.id===id
 const text=[project.name,project.tag,project.desc,project.tools,project.model,project.repo].filter(Boolean).join(' ').toLocaleLowerCase()
 const matched=facets.filter(item=>item.id!=='other'&&((item.legacy||[]).includes(cats[project.c])||(item.keywords||[]).some(word=>text.includes(word.toLocaleLowerCase()))))
 return id==='other'?!matched.length:matched.some(item=>item.id===id)
}
const marketCreative=o=>o.creative??{kind:'copy',text:o.copy}
const marketTarget=o=>o.target?.url||'#live/project/'+o.p
function marketAdItems(){
 const visible=[...currentAd(0),...currentAd(1)]
 return visible.filter((order,index)=>!visible.slice(0,index).some(other=>{
  const a=marketCreative(order),b=marketCreative(other)
  if(marketTarget(order)!==marketTarget(other)||a.kind!==b.kind)return false
  if(a.kind==='copy')return a.text===b.text
  if(a.kind==='page')return a.title===b.title&&a.url===b.url
  return a.id===b.id&&a.poster===b.poster
 }))
}
let marketSlide=0,marketAdvanceAt=0,marketPaused=typeof matchMedia==='function'&&reduce()
function marketPromotion(o){
 const p=P(o.p),creative=marketCreative(o),href=marketTarget(o),external=/^https?:/.test(href)
 const media=['image','video'].includes(creative.kind)
 const copy=creative.kind==='copy'?creative.text:creative.kind==='page'?creative.title:p.tag
 const targetText=o.target?.kind==='shop'?'进入店铺':o.target?.kind==='page'?'打开介绍网页':'查看项目'
 return '<a class="market-ad-link'+(media?'':' market-ad-text')+'" href="'+esc(href)+'" '+(external?'target="_blank" rel="noopener noreferrer"':'data-live-link')+' aria-label="'+targetText+' · '+esc(p.name)+'">'+
  (media?'<div class="market-ad-media">'+round.creative(creative,p)+'</div>':
   '<div class="market-ad-flag">'+pix(3,30)+badge('广告',3)+'</div>')+
  '<div class="market-ad-content"><h2>'+(media?badge('广告',3):'')+'<span>'+esc(p.name)+'</span></h2>'+
  (copy&&copy!==p.name?'<p>'+esc(copy)+'</p>':'')+'</div>'+
  '<span class="market-ad-cta">'+targetText+icon('ArrowUpRight',16)+'</span></a>'
}
function marketCarousel(){
 const ads=marketAdItems()
 if(!ads.length)return ''
 marketSlide%=ads.length
 marketAdvanceAt=Date.now()+8000
 return '<section class="market-ad-carousel" aria-label="集市广告">'+
  '<div id="market-ad-slide">'+marketPromotion(ads[marketSlide])+'</div>'+
  (ads.length>1?'<div class="market-ad-controls" role="group" aria-label="广告轮播控制">'+
   btn('market-ad:-1',icon('ChevronLeft',16),'market-ad-control','上一条广告')+
   '<span id="market-ad-count" aria-hidden="true">'+(marketSlide+1)+' / '+ads.length+'</span>'+
   btn('market-ad:1',icon('ChevronRight',16),'market-ad-control','下一条广告')+
   btn('market-ad-pause',marketPaused?'继续':'暂停','market-ad-control market-ad-pause',marketPaused?'继续广告轮播':'暂停广告轮播')+'</div>':'')+'</section>'
}
function moveMarketAd(direction){
 const slide=$('#market-ad-slide'),count=$('#market-ad-count'),ads=marketAdItems()
 if(!slide||!count||ads.length<2)return
 marketSlide=(marketSlide+direction+ads.length)%ads.length
 marketAdvanceAt=Date.now()+8000
 slide.innerHTML=marketPromotion(ads[marketSlide])
 count.textContent=(marketSlide+1)+' / '+ads.length
}
function market(){
 const invited=db.projects.filter(p=>p.team.some(t=>t.id===me.id&&!t.ok));return invited.map(p=>row('合伙邀请 · '+esc(p.name)+sp+btn('project:'+p.id,'查看邀请','purple'),'tip')).join('')+title('ShoppingBag','项目集市','<label class="search">'+icon('Search')+'<input id="search" aria-label="搜索项目或店铺" placeholder="搜索项目或店铺" value="'+esc(query)+'"></label>'+btn('publish',icon('Plus')+'上架项目','purple'))+
 marketCarousel()+
 '<div class="filters market-filters">'+[['all','全部'],...(db.projectFilters||[]).map(item=>[item.id,item.label])].map(([id,label])=>btn('cat:'+id,label,'pill '+(cat===id?'on':''),'筛选：'+label)).join('')+select('','stagefilter',['全部状态',...stages].map((s,i)=>[i-1,s]),filter).replace('<select','<select aria-label="按项目状态筛选"')+btn('tab:'+(1-tab),icon('ListFilter')+(tab?'最多支持':'最新上架'),'rank')+'</div><div id="results" aria-live="polite">'+result()+'</div>'+passport()}
const tabs=names=>'<div class="tabs">'+names.map((x,i)=>btn('tab:'+i,x,tab===i?'chosen':'','','aria-pressed="'+(tab===i)+'"')).join('')+'</div>'
const rule='制作中每 5 币得 1.5 份，可体验阶段每 5 币得 1 份，灵感众筹得 2 份。有效期 4 周，分享后续可分收入的 20%，累计最多为投入的 2 倍。'
const valid=v=>{try{return ['http:','https:'].includes(new URL(v).protocol)}catch{return false}}
function publish(){
 if(!me.shop)return title('Upload','项目上架')+panel('先为项目安个家','<p>选一间空铺，给店铺起个名字，即可上架你的第一个项目。</p>'+shopCTA())
 let p=draft,old=p.id!=null
 return title('Upload',old?'编辑项目资料':'上架新项目',btn('import',icon('Upload')+'导入 JSON')+btn('template',icon('Download')+'模板','link')+(old?btn('showcase-edit','宣传资料','secondary'):''))+
 '<div class="split">'+panel('商品资料',form('publish','<input type="hidden" name="c" value="'+(p.c??0)+'">'+row(field('项目名称','name',p.name,'如：会议行动清单','required maxlength=26')+field('版本','version',p.version||'1.0','','required maxlength=16'),'pair')+field('一句话广告词','tag',p.tag,'一句话让同事想试试','required maxlength=80')+row(select('项目类型（筛选方向）','facet',[['','自动识别'],...(db.projectFilters||[]).map(x=>[x.id,x.label])],p.facet||'')+select('项目阶段','s',stages.map((x,i)=>[i,x]),p.s),'pair')+
 '<div id="special"></div>'+field('适合谁','aud',p.aud,'项目负责人、编辑…','required maxlength=60')+area('项目能力与说明','desc',p.desc,'输入什么，得到什么？','required maxlength=2500')+
 field('更新说明','change',p.change,'这个版本改进了什么？','maxlength=360')+'<details><summary>开发信息与资料（选填）</summary>'+field('仓库链接','repo',p.repo,'https://','type=url')+field('开发工具','tools',p.tools)+field('使用模型','model',p.model)+field('开发耗时（分钟）','duration',p.duration,'','type=number min=0')+'</details>'+
 row(submit(old?'预览保存资料':'预览上架')+(old?'<button type="submit" name="intent" value="version" class="secondary">预览发布新版本</button>':'')+btn('my','返回店铺'),'wraprow')))+
 '<aside>'+(p.importShowcase?panel('随包导入的宣传资料',para('介绍网页 '+p.importShowcase.pages?.length+' · 视频 '+p.importShowcase.videos?.length+' · 图片 '+p.importShowcase.images?.length)):'')+panel('选择商品图标','<div class="icons">'+[0,1,2,3,4,5,7,8].map(n=>btn('chooseicon:'+n,pix(n,38),'face '+((p.f??1)===n?'active':''),'图标 '+(n+1))).join('')+'</div>')+panel('上架小贴士','<p>可以手动填写，或导入上架助手生成的 JSON。更便捷的方式是在 Agent 中安装银河Mall Skill，提供项目链接或资料，让 Agent 直接生成已预填的线上项目草稿；你可以继续编辑并确认上架。</p>'+hint('请勿提供密钥、真实客户资料或私有凭证。')+btn('agent',icon('Bot')+'前往银河助手','link mt'))+'</aside></div>'
}
function special(){const f=$('form[data-form="publish"]');if(!f)return
 let s=+f.elements.s.value;$('#special').innerHTML=s===0?field('Demo 链接','url',draft.url,'https://','type=url required pattern="https?://.+"'):s===2?field('众筹目标（银河币）','target',draft.target||100,'','type=number min=50 max=200 step=50 required')+field('交付承诺','promise',draft.promise,'达标后准备交付什么？','required maxlength=180'):''
}
function importJson(obj){
 let v=x=>Array.isArray(x)?x.join('、'):String(x??''),stage=v(obj.项目阶段??obj.s??'可体验'),cat=v(obj.项目分类??obj.c??'效率工具')
 let prev=obj.项目编号!=null?P(obj.项目编号):undefined
 if(obj.项目编号!=null&&(!prev||prev.owner!==me.id))throw Error('请检查项目编号和主创身份。')
 let name=v(obj.项目名称||obj.name);if(!name)throw Error('缺少项目名称')
 draft={...prev,name,tag:v(obj.一句话广告词||obj.tag),s:Math.max(0,stages.indexOf(stage)),c:Math.max(0,cats.indexOf(cat)),url:v(obj.Demo地址||obj.url),version:v(obj.当前版本||obj.version)||'1.0',aud:v(obj.目标用户||obj.aud),desc:v(obj.核心能力||obj.desc)+'\n'+v(obj.README),tools:v(obj.开发工具),model:v(obj.使用模型),duration:v(obj.开发耗时分钟),repo:v(obj.仓库地址),promise:v(obj.交付承诺),target:obj.众筹目标||100,change:v(obj.更新说明)}
 if(obj.宣传资料!==undefined)draft.importShowcase=obj.宣传资料
 else if(valid(obj.项目资料链接))draft.importShowcase={...(prev?.showcase??{videos:[],images:[]}),pages:[{title:'项目介绍',url:obj.项目资料链接}]}
 go('publish');toast('导入成功，请核对资料，尚未发布')
}
function download(n,o){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(o,null,2)],{type:'application/json'}));a.download=n+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)}
const pack=p=>({'格式版本':'1.0','项目编号':p?.id??null,'项目名称':p?.name||'会议行动清单','一句话广告词':p?.tag||'散会时，给每件事找到负责人。','核心能力':p?.desc||'提取行动项，按人分组。','项目阶段':stages[p?.s??1],'项目分类':cats[p?.c??0],'目标用户':p?.aud||'项目经理','当前版本':p?.version||'0.1','Demo地址':p?.url||'','开发工具':p?.tools||'','使用模型':p?.model||'','开发耗时分钟':p?.duration||null,'仓库地址':p?.repo||null,'交付承诺':p?.promise,'众筹目标':p?.target,'更新说明':p?.change,'宣传资料':p?.showcase,'推广语':p?.pitches.map(r=>({文案:r.text,作者:U(r.by).name,受众:r.aud,已采用:!!r.chosen}))})
const level=u=>[0,50,150,300,500,800,1200,2000].filter(n=>u.xp>=n).length,fmt=x=>new Date(x).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'})
const npcTop=(n,t,words)=>'<div class="npcTop"><div class="thumb">'+pic(posArt[n],1)+'</div><div><h1>'+t+'</h1>'+hint(npc[n][3]+' · '+words)+'</div>'+sp+btn('street:'+Math.floor(n/4),icon('MapPin')+streets[Math.floor(n/4)],'link')+'</div>'
function decorView(w){return (w.includes(1)?'<div class="lights"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>':'')+(w.includes(0)?'<div class="plant"><svg viewBox="0 0 24 26" shape-rendering="crispEdges" aria-hidden="true"><path fill="#342443" d="M9 0h6v3h2v4h-2v3h-2v3h2V9h3V7h6v6h-2v3h-3v1h3v4h-2v5H4v-5H2v-4h3v-2H2v-2H0V7h6v2h2v3h3v-2H9V7H7V3h2z"/><path fill="#64bd58" d="M2 9h3v2h3v3h2v2H6v-2H4v-2H2zM22 9h-3v2h-2v3h-3v2h4v-2h2v-2h2z"/><path fill="#ee704c" d="M4 18h16v2h-2v4H6v-4H4z"/><path fill="#ffb578" d="M4 18h16v1H4zM6 21h3v3H6z"/><path fill="#ff8ba3" d="M10 2h4v2h2v2h-2v2h-4V6H8V4h2z"/><path fill="#ffef6e" d="M11 4h2v2h-2z"/></svg></div>':'')}
let preview=[]
function decor(){
 return npcTop(15,'银河装修城','试一试，喜欢再把它留下。')+(!me.shop?empty('先开店，再挑选装修',shopCTA()):
 '<div class="split"><section class="showroom '+(preview.includes(2)?'glow':'')+'"><div class="room"></div><b>'+esc(me.shop.name)+'</b>'+decorView(preview)+'</section>'+
 panel('装修清单',row('经营账户'+sp+coin(me.cash))+
 decos.map(([x,v,i],j)=>row(icon(i,23)+'<div class="grow"><b>'+x+'</b>'+hint(me.owns.includes(j)?'已拥有':v+' 银河币')+'</div>'+btn('try:'+j,preview.includes(j)?'卸下':'试装','link',x+(preview.includes(j)?' 卸下':' 试装')),'record')).join('')+
 hint('购买后永久拥有。卸下的装饰可以免费重装。')+btn('buy','保存装修 · '+cost()+' 币','purple full mt'))+'</div>')
}
function cost(){return preview.filter(i=>!me.owns.includes(i)).reduce((s,i)=>s+decos[i][1],0)}
function resetCamera(){landmark=0;stopWalk();at=startNode();stand=nodes[at];lastStreet=at<16?at>>2:2;focusStreet=-1;detailsMode=false}

const para=s=>'<div class="copy">'+esc(s)+'</div>'
const money=v=>Math.round(v/100)
const time=n=>new Date(n).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false})
const refLink=(url,label)=>'<a class="linkout" target="_blank" rel="noopener noreferrer" href="'+esc(url)+'">'+esc(label)+'</a>'
const actionName={showcase:'维护宣传资料',upload:'上传素材',mediaDelete:'删除素材',ad:'广告投放',cancel:'取消广告',support:'支持',feedback:'反馈',read:'只读',publish:'发布/更新',ledger:'只读运营流水',cinemaSave:'保存影院内容',cinemaWithdraw:'下架影院内容',cinemaLike:'影院点赞',cinemaPromote:'影院推广',cinemaCancel:'取消影院推广'}
const stagesLead=['沟通中','内部试用','客户试点','已采用','暂缓']
const nothing=()=>hint('暂时没有记录。')
const confirmBox=(name,body,key,label='确认')=>modal(name,body+row(btn(key,label,'purple')+btn('close','取消'),'mt'))
const round=roundTwo({esc,btn,badge,pix,icon,row,panel,hint,para,select,field,area,form,submit,title,time,coin})
let mediaDraft,mediaItems=[],mediaRev,mediaEditRev,mediaProjectId,slotId,adProject,exact,uploadRetry,pitchIndex=0,pitchPaused=typeof matchMedia==='function'&&reduce()
const mediaShowcase=round.galleryEntries
const showMediaEditor=()=>modal('项目宣传资料 · '+esc(P(mediaProjectId).name),round.openMedia(mediaDraft,mediaItems,db.promotions.showcaseLimits),true)
function showPersonalMediaLibrary(){
 const size=n=>n<1024?(n+' B'):n<1048576?(n/1024).toFixed(0)+' KB':(n/1048576).toFixed(1)+' MB'
 modal('个人素材库',hint('同一素材可被项目、影院和广告引用。删除仅在素材未被业务内容引用时允许。')+
  (mediaItems.length?'<div class="personal-media-grid">'+mediaItems.map(m=>'<article class="personal-media">'+
   (m.kind==='image'?'<button class="personal-media-preview" data-act="libraryview:'+m.id+'"><img src="/media/'+m.id+'" alt="'+esc(m.title)+'" loading="lazy"></button>':m.kind==='video'?'<video class="personal-media-preview" src="/media/'+m.id+'" controls preload="metadata"></video>':'<div class="personal-media-preview media-html">HTML</div>')+
   '<b>'+esc(m.title)+'</b><small>'+esc(m.kind.toUpperCase())+' · '+size(m.bytes)+'</small><small>'+time(m.created)+'</small>'+btn('librarydelete:'+m.id,'删除素材','link')+'</article>').join('')+'</div>':nothing()))
}
function readMediaEditor(){
 const cover=$('#box [name=projectCover]:checked')?.value||''
 if(cover)mediaDraft.cover=cover;else delete mediaDraft.cover
 for(const kind of ['pages','videos','images']){
  mediaDraft[kind]=$$('[data-media-row="'+kind+'"]').map(li=>{
   const value=n=>li.querySelector('[name="'+n+'"]')?.value
   return kind==='pages'?{title:value('title'),url:value('url')}:
    {...(value('poster')?{poster:value('poster')}:{}),title:value('title'),id:value('id')}
  })
 }
}
function nextPitch(){
 const q=$('#pitch-quote')
 if(!q||!db.news.pitches.length)return
 pitchIndex=(pitchIndex+1)%db.news.pitches.length
 q.innerHTML=round.pitchQuote(db.news.pitches[pitchIndex],P,U)
}
const username=id=>esc(U(id)?.name||'居民')+' #'+id
const LOGIN_RETURN_KEY='galaxy_login_return'
function saveLoginReturn(force=false){
 if(!force)try{
  const previous=JSON.parse(sessionStorage.getItem(LOGIN_RETURN_KEY)||'null')
  if(previous?.hash===location.hash)return
 }catch{}
 const value={hash:location.hash,scroll:scrollY,page,pid,tab,map:page==='home'?{landmark,focusStreet,at,stand,lastStreet,detailsMode}:null}
 try{sessionStorage.setItem(LOGIN_RETURN_KEY,JSON.stringify(value))}catch{}
}
function takeLoginReturn(hash){
 try{
  const value=JSON.parse(sessionStorage.getItem(LOGIN_RETURN_KEY)||'null')
  sessionStorage.removeItem(LOGIN_RETURN_KEY)
  return value?.hash===hash?value:null
 }catch{return null}
}
box.addEventListener('close',()=>{
 if(page!=='login')try{sessionStorage.removeItem(LOGIN_RETURN_KEY)}catch{}
 if(box.querySelector('[name="resetProofOnce"]'))box.innerHTML=''
})
function restoreLoginScroll(value){
 if(!value||location.hash!==value.hash)return
 let timer,observer
 const stop=()=>{clearTimeout(timer);observer?.disconnect()}
 const apply=()=>{
  if(location.hash!==value.hash){stop();return}
  const max=Math.max(0,document.documentElement.scrollHeight-innerHeight)
  scrollTo(0,Math.min(Math.max(0,value.scroll||0),max))
 }
 apply();requestAnimationFrame(()=>requestAnimationFrame(apply))
 if(typeof ResizeObserver==='function'){observer=new ResizeObserver(apply);observer.observe(document.documentElement)}
 document.fonts?.ready?.then(apply).catch(()=>{})
 timer=setTimeout(stop,4000)
}
function loginPage(reset=false){
 if(page!=='login'&&db){saveLoginReturn();try{history.pushState({...state(),page:'login'},'',location.href);loginEntry=true}catch{}}
 guestMode=false;guestPayload=null;page='login';db=null;me={id:0};box.close();document.body.classList.remove('exploring')
 app.innerHTML='<main class="entry"><section class="ticket"><h1>'+pix(7,48)+'银河Mall</h1>'+
 hint(reset?'第一次入街，先设置自己的密码。':'银河商业街　·　团队成员入口')+
 (reset?passwordForm(true)+btn('logout','返回登录','link'):form('login',field('邮箱','email','','团队分配的邮箱','type=email autocomplete=username required')+
 field('密码','password','','首次登录请使用完整邮箱','type=password autocomplete=current-password required')+
 submit('进入商业街　→','gold'))+btn('reset-password-form','已有管理员重置码','link'))+'</section></main>'
}
function resetPasswordPage(){
 page='login'
 app.innerHTML='<main class="entry"><section class="ticket"><h1>'+pix(7,48)+'设置新密码</h1>'+
 hint('请向管理员核实身份后私下取得一次性重置码。邮箱本身不能重置密码。')+
 form('reset-password-complete',field('登录邮箱','email','','','type=email autocomplete=username required')+
 field('一次性重置码','code','','管理员私下提供','type=password autocomplete=off required maxlength=32')+
 field('新密码','password','','至少 10 位，不可等于邮箱','type=password autocomplete=new-password minlength=10 required')+
 field('再输一次','again','','','type=password autocomplete=new-password required')+
 submit('设置新密码'))+btn('reset-password-back','返回登录','link')+'</section></main>'
}
let leavingLogin=false,loginEntry=false
async function leaveLogin(){
 if(leavingLogin)return
 leavingLogin=true;loginEntry=false
 try{
  try{await boot()}
  catch(error){
   if(shareRoute(location.hash)||publicMarketRoute(location.hash))return bootError(error)
   try{history.replaceState(null,'','#live/home/0/0')}catch{location.hash='#live/home/0/0'}
   await boot();return
  }
  const back=takeLoginReturn(location.hash)
  if(back)restoreLoginScroll(back)
 }catch(error){bootError(error)}
 finally{leavingLogin=false}
}
const passwordForm=first=>form('password',(first?'':field('原密码','old','','','type=password required autocomplete=current-password'))+
 field('新密码','password','','至少 10 位','type=password autocomplete=new-password minlength=10 required')+
 field('再输一次','again','','','type=password autocomplete=new-password required')+submit('保存密码并进入商业街'))
const creatorDrafts=window.creatorDrafts||(window.creatorDrafts={})
let creatorGuest=false,creatorEditing=null
const pxGithub='<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 .5a12 12 0 0 0-3.8 23.4c.6.1.8-.3.8-.6v-2.2c-3.4.7-4.1-1.5-4.1-1.5-.5-1.4-1.3-1.7-1.3-1.7-1.1-.8.1-.8.1-.8 1.2.1 1.9 1.3 1.9 1.3 1 1.8 2.8 1.3 3.5 1 .1-.8.4-1.3.8-1.6-2.7-.3-5.5-1.3-5.5-6A4.6 4.6 0 0 1 5.6 8.6c-.1-.3-.5-1.5.1-3.2 0 0 1-.3 3.3 1.2a11 11 0 0 1 6 0c2.3-1.5 3.3-1.2 3.3-1.2.6 1.7.2 2.9.1 3.2a4.6 4.6 0 0 1 1.2 3.2c0 4.7-2.8 5.7-5.5 6 .5.4.9 1.2.9 2.4v3.1c0 .3.2.7.8.6A12 12 0 0 0 12 .5Z"/></svg>'
const pxStar='<svg class="px-star" viewBox="0 0 18 17" shape-rendering="crispEdges" aria-hidden="true"><path fill="#641354" d="M7 0h4v2h1v2h5v1h1v4h-2v2h-1v5h-2v1h-2v-1H7v1H4v-1H3v-5H2V9H0V5h1V4h5V2h1Z"/><path fill="#ff9032" d="M8 2h2v2h1v2h5v2h-2v2h-1v5h-2v-1H7v1H5v-5H4V8H2V6h5V4h1Z"/><path fill="#ffdc53" d="M8 2h2v3h1v1h4v2h-2v1h-1v4l-3-1-3 1V9H5V8H3V6h4V5h1Z"/><path fill="#fff5af" d="M8 3h1v3H8v1H4V6h4Z"/></svg>'
const pxShop='<svg class="px-star" viewBox="0 0 18 17" shape-rendering="crispEdges" aria-hidden="true"><path fill="#360940" d="M3 0h12v2h2v2h1v5h-2v7h-1v1H2v-1H1V9H0V4h1V2h2Z"/><path fill="#ffdc8e" d="M3 8h11v7H3Z"/><path fill="#6178b9" d="M4 9h5v4H4zm6 0h4v6h-4Z"/><path fill="#c8f0ff" d="M5 9h3v2H5zm6 2h2v2h-2Z"/><path fill="#c4244a" d="M3 2h12l2 3v3H1V5Z"/><path fill="#fc562c" d="M4 2h10l2 4H2Z"/><path fill="#ffe696" d="M5 2h2L6 6H4zm3 0h2v4H8zm3 0h2l1 4h-2Z"/></svg>'
const pxCup='<svg class="px-star" viewBox="0 0 18 17" shape-rendering="crispEdges" aria-hidden="true"><path fill="#390c44" fill-rule="evenodd" d="M4 1h10v2h3v1h1v5h-2v1h-3v2h-2v2h3v3H4v-3h3v-2H5v-2H2V9H0V4h1V3h3ZM2 5v3h2V5zm12 0v3h2V5Z"/><path fill="#f68a27" d="M5 3h8v6h-1v1h-2v4H8v-4H6V9H5ZM5 15h8v1H5ZM1 5h1v3H1zm15 0h1v3h-1Z"/><path fill="#ffda48" d="M6 3h6v6h-1v1H7V9H6Z"/><path fill="#fff6b1" d="M6 3h6v1H7v4H6Z"/><path fill="#dd4a20" d="M8 6h2v2H8Z"/></svg>'
const pxCard='<svg class="rc-title-icon" viewBox="0 0 30 24" shape-rendering="crispEdges" aria-hidden="true"><path fill="#39084f" d="M2 1h26v2h2v18h-2v2H2v-2H0V3h2Z"/><path fill="#d9d5ff" d="M2 4h26v16H2Z"/><path fill="#fff8ff" d="M4 3h23v15H4Z"/><path fill="#632481" d="M7 6h4v2h1v6h2v4H5v-4h2V8H6Z"/><path fill="#ff9f86" d="M8 9h2v5h2v2H7v-2h1Z"/><path fill="#9565ce" d="M16 6h9v2h-9zm0 4h8v2h-8zm0 5h9v2h-9Z"/></svg>'
const pxOut='<svg class="rc-out" viewBox="0 0 24 24" aria-hidden="true"><path d="M11 4H5Q3 4 3 6v13q0 2 2 2h13q2 0 2-2v-5M11 13 21 3m-7 0h7v7"/></svg>'
const pxLink='<svg class="rc-link" viewBox="0 0 24 24" aria-hidden="true"><path d="m10 8 5-5q2-2 4 0l2 2q2 2 0 4l-5 5q-2 2-5 0m3 2-5 5q-2 2-4 0l-2-2q-2-2 0-4l5-5q2-2 5 0"/></svg>'
function profile(u,guest=false,editing=false){
 const self=me===u,own=self&&!guest,id=u.id
 if(self)creatorGuest=guest
 // 本人首次打开且服务端尚无资料时，给空资料（不再预置示例数据）；他人未公开时为 null。
 const saved=self?(creatorDrafts[id]||(creatorDrafts[id]={bio:'',public:false,links:[],updatedAt:0})):(creatorDrafts[id]??null)
 if(!saved)return modal(pxCard+'居民身份证','<section class="rc-card"><div class="rc-identity"><div class="rc-avatar">'+avatar(u,100)+'</div><div class="rc-name"><span>'+esc(u.name)+'</span><small>#'+id+'</small></div><div class="rc-role">'+pxStar+(mine(u).length?'银河居民 · 创作者':'银河居民')+'</div></div><div class="rc-line"></div>'+(u.shop?'<div class="rc-shops"><button type="button" class="rc-btn rc-primary" data-act="shop:'+id+'">'+pxShop+'<span>'+esc(u.shop.name)+'</span></button><button type="button" class="rc-btn" data-act="honor:'+id+'">'+pxCup+'店内荣誉</button></div>':'')+'</section>')
 // Structure edits stay in a working copy until Save.
 if(!editing)creatorEditing=null
 const d=editing?(creatorEditing??=structuredClone(saved)):saved
 if(editing)for(const l of d.links)l.storedUrl=l.storedUrl??l.url??''
 const bioVisible=own||d.public,links=(own?d.links:d.public?d.links.filter(v=>v.public):[])
 const safeUrl=value=>/^https?:\/\//i.test(value||'')
 const scene='<div class="rc-town" aria-hidden="true"></div>'
 const view=self&&!editing?btn('creator-guest',guest?'本人视角':'游客预览','rc-view'):''
 const toggle=own?(editing?'<label class="rc-toggle rc-toggle-edit" role="switch" aria-checked="'+d.public+'"><span>公开展示</span><input type="checkbox" data-creator-public '+(d.public?'checked':'')+'><i></i></label>':'<button type="button" class="rc-toggle" data-act="creator-toggle" role="switch" aria-checked="'+d.public+'"><span>公开展示</span><i></i></button>'):''
 const linkCard=l=>'<a class="rc-link-row '+(own&&!l.public?'private':'')+'" href="'+esc(l.url)+'" target="_blank" rel="noopener noreferrer">'+(/^github\.com(?:\/|$)/i.test(l.url.replace(/^https?:\/\//i,''))?pxGithub:pxLink)+'<b>'+esc(l.name||'外部主页')+'</b><span>'+esc(l.url.replace(/^https?:\/\//i,''))+(own&&!l.public?' · 仅本人':'')+'</span>'+pxOut+'</a>'
 const creator=editing?'<section class="rc-section rc-editing"><h2 class="rc-tab">'+pxStar+'创作者资料</h2>'+toggle+
  '<label class="rc-bio-edit">个人简介<textarea rows="2" name="creatorBio" maxlength="120" data-creator-bio placeholder="介绍你的创作方向、兴趣或正在做的事">'+esc(d.bio)+'</textarea><small data-creator-count>'+d.bio.length+' / 120</small></label>'+
  '<div class="rc-links-title"><b>外部主页</b><span>'+d.links.length+' / 5</span></div>'+
  d.links.map((l,i)=>'<div class="rc-link-edit"><div class="rc-link-edit-head"><span>主页 '+(i+1)+'</span><div class="rc-link-tools">'+btn('creator-up:'+i,'↑','rc-iconbtn','上移链接',i?'':'disabled')+btn('creator-down:'+i,'↓','rc-iconbtn','下移链接',i<d.links.length-1?'':'disabled')+btn('creator-remove:'+i,icon('Trash2',15),'rc-iconbtn rc-remove','删除此主页')+'</div></div>'+
   '<div class="rc-link-fields">'+field('名称','creatorName'+i,l.name,'GitHub、个人网站','maxlength="40"')+field('URL','creatorUrl'+i,l.url,'https://','type="url" maxlength="500"')+'</div>'+
   '<label class="rc-mini-switch"><input type="checkbox" name="creatorLinkPublic'+i+'" '+(l.public?'checked':'')+'>对外公开</label></div>').join('')+
  (d.links.length<5?btn('creator-add','＋ 添加主页','rc-add'):hint('已达到 5 条主页上限。'))+
  '<div class="rc-edit-actions">'+btn('creator-cancel','取消','link')+btn('creator-save','保存资料','purple')+'</div></section>'
  :(bioVisible&&(d.bio||links.length)?'<section class="rc-section"><h2 class="rc-tab">'+pxStar+'创作者资料</h2>'+toggle+(own?btn('creator-edit','编辑','rc-editlink'):'')+
   (d.bio?'<p class="rc-bio">'+esc(d.bio)+'</p>':'')+(links.length?'<div class="rc-link-list">'+links.map(l=>safeUrl(l.url)?linkCard(l):'').join('')+'</div>':'')+'</section>'
  :(own?'<section class="rc-section"><h2 class="rc-tab">'+pxStar+'创作者资料</h2>'+toggle+btn('creator-edit','添加资料','rc-editlink')+'<p class="rc-bio rc-bio-empty">还没有创作者资料。</p></section>':''))
 const role=mine(u).length?'银河居民 · 创作者':'银河居民'
 const store=u.shop?'<div class="rc-shops"><button type="button" class="rc-btn rc-primary" data-act="shop:'+id+'">'+pxShop+'<span>'+esc(u.shop.name)+'</span></button><button type="button" class="rc-btn" data-act="honor:'+id+'">'+pxCup+'店内荣誉</button></div>':''
 const account=(own?'<footer class="rc-footer">'+(db.admin?btn('admin','<svg viewBox="0 0 24 24"><path fill="#d6affc" d="m10 1 4 0 1 3 2 1 3-1 2 4-2 2v3l3 1-2 5-3-1-3 2-1 3h-4l-1-3-3-2-3 1-2-5 3-1v-3L2 8l2-4 3 1 2-1Z"/><circle cx="12" cy="12" r="2.7"/></svg>管理账号','rc-btn fbtn'):'')+btn('editprofile','<svg viewBox="0 0 24 24"><path fill="#e3c1ff" d="M2 22l1-6L17 2h2l3 3v2L8 21ZM4 16l4 4m5-14 5 5"/></svg>编辑昵称与头像','rc-btn fbtn')+btn('password','<svg viewBox="0 0 24 24"><rect x="4" y="10" width="16" height="12" rx="2"/><path d="M7 10V6a5 5 0 0 1 10 0v4m-5 5v2"/></svg>修改密码','rc-btn fbtn')+btn('logout','<svg viewBox="0 0 24 24"><path d="M12 5V3H4q-2 0-2 2v14q0 2 2 2h8v-2M9 12h12m-5-5 5 5-5 5"/></svg>退出登录','rc-btn fbtn fbtn-out')+'</footer>':'')
 const identity='<div class="rc-identity">'+scene+'<div class="rc-avatar">'+avatar(u,100)+'</div>'+view+
  '<div class="rc-name"><span>'+esc(u.name)+'</span><small>#'+id+'</small></div>'+
  '<div class="rc-stats">'+badge('Lv.'+level(u))+badge(u.xp+' XP')+badge(mine(u).length+' 件主创项目')+'</div>'+
  '<div class="rc-role">'+pxStar+role+'</div></div>'
 modal(pxCard+'居民身份证','<section class="rc-card">'+identity+'<div class="rc-line"></div>'+store+creator+account+'</section>')
}
function readCreatorEditor(){
 // 把编辑态 DOM 的当前值读回工作副本；只在编辑态存在 creatorEditing 时有效。
 const d=creatorEditing;if(!d)return
 d.bio=$('[data-creator-bio]')?.value.slice(0,120)||''
 d.public=!!$('[data-creator-public]')?.checked
 d.links=d.links.map((v,i)=>{const url=$('[name="creatorUrl'+i+'"]')?.value.trim()||'';return {name:$('[name="creatorName'+i+'"]')?.value.trim()||'',url,public:!!$('[name="creatorLinkPublic'+i+'"]')?.checked}})
}
function admin(){
 modal('团队成员管理',form('users',area('批量导入邮箱和昵称','csv','','每行一位，例如 user@example.org,新店长','required')+'<label>或选择 CSV 文件<input id="userscsv" type="file" accept=".csv,text/csv"></label>'+hint('已存在的邮箱不会重置密码。请提醒新成员用完整小写邮箱首次登录并改密。')+submit('创建新账号'))+'<hr>'+
 db.accounts.map(a=>row('<div class="grow">'+username(a.id)+hint(esc(a.email))+'</div>'+badge(a.active?'已激活':'待改密')+(a.id===me.id?'':row((a.enabled?btn('reset-account:'+a.id,'重置密码','secondary'):'')+btn('toggle:'+a.id,a.enabled?'停用':'启用'),'wraprow')),'record')).join('')+
 (db.debts?.length?para('基金待拨付 '+db.debts.length+' 项'):''))
}
function proj(p){
 const mine=p.owner===me.id,t=p.terms,n=p.id,u=U(p.owner)
 const notes=(arr,pitch=false)=>arr.map(r=>'<div class="record"><div class="grow">'+row('<b>'+username(r.by)+'</b>'+badge('v'+p.history[p.rev-r.rev].version)+
 (r.machine?badge('机器评测'):r.agent?badge('助手代交'):'')+(pitch?badge(r.aud,2):'')+hint(time(r.time)),'wraprow')+para(r.text)+'</div>'+
 (r.chosen?badge('已采纳',3):pitch&&mine&&r.by!==me.id&&!p.team.some(x=>x.id===r.by&&x.ok)?btn('adopt:'+r.id,'采纳'):'')+'</div>').join('')||nothing()
 let body=''
 if(tab===0)body=round.gallery(p)+'<div class="split"><div>'+panel('能做什么',para(p.desc)+row(badge(cats[p.c])+badge('适合 '+p.aud,2),'wraprow')+(p.repo?refLink(p.repo,'查看仓库'):'')+hint(esc([p.tools,p.model,p.duration?p.duration+' 分钟':''].filter(Boolean).join(' · '))))+
 panel('历史版本',p.history.map(h=>'<details><summary>'+esc(h.version)+' · '+time(h.time)+(h.agent?' · 助手代办':'')+'</summary>'+para(h.change||h.tag)+para(h.desc)+(h.url?refLink(h.url,'此版 Demo'):'')+'</details>').join(''))+'</div><aside>'+
 (guestMode?panel('公开项目状态',para(p.phase||stages[p.s])+(p.promise?para(p.promise):'')+btn('rules','查看分润规则','link')):panel('经营概况',row(coin(p.funds)+' 累计支持'+sp+badge(p.visits.length+' 人打开此版'))+para(t.reason||'你可以支持 '+t.options.join(' / ')+' 币。')+btn('rules','查看分润规则','link')))+
 panel('创作团队',para(U(p.owner).name+' · 主创 '+(100-p.team.filter(x=>x.ok).reduce((s,x)=>s+x.pct,0))+'%')+
 p.team.map(x=>row(username(x.id)+' '+x.pct+'%'+sp+(x.ok?badge('合伙人',2):x.id===me.id?btn('accept','接受')+btn('decline','拒绝'):badge('待确认')),'record')).join('')+(mine?btn('invite','邀请合伙人','link'):'')+hint('主创维护，接受邀请后按比例分享新增创作收入。'))+'</aside></div>'
 if(tab===1)body=panel('体验反馈',(p.visits.includes(me.id)?form('feedback:'+n,area('实际效果或问题','text','','试了哪一步？结果如何？请去掉敏感资料。','required maxlength=1000')+submit('提交反馈')):hint('请先打开当前版本 Demo，再填写反馈。'))+notes(p.reviews))
 if(tab===2)body=panel('帮忙吆喝',form('pitch:'+n,field('推荐给谁','aud','','例如经常开会的项目负责人','required maxlength=60')+area('一句推广语','text','','描述一个场景和能带来的改变','required maxlength=240')+submit('提交到站内话术库'))+notes(p.pitches,true))
 if(tab===3)body=panel('推荐应用机会 '+btn('opportunity-help','?','section-help','推荐应用机会说明','aria-haspopup="dialog"'),
  para('发现一个适合该项目的真实应用场景？推荐给主创一起探索。')+form('lead',area('使用场景、需求与下一步','text','','例如运营组每周整理选题，建议周五拿两篇旧稿试跑。','required maxlength=400')+submit('提交机会'))+
 p.leads.map(l=>'<hr>'+badge(l.state)+username(l.by)+para(l.text)+(mine?form('progress:'+l.id,select('跟进阶段','state',stagesLead.map(v=>[v,v]),l.state)+submit('保存进展')):'')).join(''))
 const crowd=p.phase?(guestMode?panel('众筹 · '+p.phase,para(p.promise)+row(badge('目标 '+p.target+' 币')+badge('交付期限 '+time(p.delivery)),'wraprow')+hint('支持项目需要登录后操作。')):panel('众筹 · '+p.phase,para(p.promise)+row(badge('目标 '+p.target+' 币')+badge('已筹 '+Math.min(p.target,p.funds)+' 币')+badge('托管 '+money(p.hold))+badge('可用经费 '+money(p.budget))+
 badge(p.phase==='募集中'?'募集至 '+time(p.deadline):p.phase==='已终止'?'已按剩余金额退款':p.phase==='已交付'?'已验收':(Date.now()>p.delivery?'已逾期 · ':'')+'交付期限 '+time(p.delivery)),'wraprow')+
 (p.phase==='待验收'?btn('verify','确认交付 · '+p.votes.length+'/2'):'')+(mine&&!['已交付','已终止'].includes(p.phase)?btn('stop','终止并退余款','link'):'')+hint('达标和交付各释放一半推广费。两名众筹出资人试用反馈后可验收。'))):''
 return '<section class="lead">'+row(tile(p.f,48)+'<div class="grow"><h1>'+esc(p.name)+'</h1>'+btn('shop:'+u.id,esc(u.shop.name),'link')+' #'+n+' · '+esc(p.version)+'</div>'+badge(stages[p.s])+btn('export:'+n,'导出资料')+btn('share-copy:project:'+n,'复制链接','secondary')+(mine?btn('publish:'+n,'编辑项目资料','purple'):''),
 'wraprow')+'<p>'+esc(p.tag)+'</p>'+row((p.s===0?btn('demo:'+n,'免费体验 Demo ↗','purple'):'')+btn('support:'+n,p.s===2?'参与众筹':'支持项目','gold')+btn('tab:2','帮忙吆喝')+btn('tab:3','推荐机会'),'wraprow')+'</section>'+crowd+tabs(['项目资料','反馈 '+p.reviews.length,'推广语 '+p.pitches.length,'应用机会'])+body+(tab===0?cinemaUI.projectLinks(p):'')
}
function support(p,v){
 const t=p.terms
 if(t.reason)return modal('支持条件',para(t.reason)+(p.s===0&&!t.member?btn('tab:1','查看反馈','purple'):btn('rules','查看规则')))
 v=v||t.options[0]
 confirmBox('支持「'+esc(p.name)+'」',row(t.options.map(n=>btn('choose:'+n,n+' 币',v===n?'gold':'secondary')).join(''),'wraprow')+
 para('余额 '+Math.round(me.coins)+' → '+Math.round(me.coins-v)+' 币。获得 '+(v/5*t.weight)+' 份，'+(t.begin?time(t.begin):'众筹验收后的下周一')+' 生效。')+hint(rule),'pay:'+v,'确认支持 '+v+' 币')
}
let ledgerType=''
function bank(){
 const typeNames={人:'消费',店:'经营',待结:'待结算'}
 const own=Object.fromEntries(Object.entries(typeNames).map(([k,v])=>[k+':'+me.id,v]))
 const lines=db.log.flatMap(x=>[
  ...(own[x.from]?[{...x,type:own[x.from],party:x.to,sign:'−'}]:[]),
  ...(own[x.to]?[{...x,type:own[x.to],party:x.from,sign:'+'}]:[])
 ]).filter(x=>!ledgerType||x.type===ledgerType)
 const names=s=>{let [k,id]=s.split(':');return ({人:'消费',店:'经营',待结:'待结',经费:'经费',托管:'托管',分账:'分账'})[k]?(['人','店','待结'].includes(k)?username(+id):'项目 #'+id)+' · '+({人:'消费',店:'经营',待结:'待结'}[k]||k):esc(s)}
 const due=pendingCents()
 return npcTop(1,'银河银行','北京时间周一结算 · 虚拟币不可提现')+
 '<div class="lead">'+row('总资产 '+coin(totalAssets())+sp+'消费 '+coin(me.coins)+sp+'经营 '+coin(me.cash)+sp+'待结 '+money(due),'wraprow')+
 hint('下次结算 '+time(db.next)+' · 全街扶持基金余额 '+Math.round(db.fund))+me.refunds.map(r=>hint('含临时退款 '+money(r.cents)+' 币，'+time(r.until)+' 过期')).join('')+'</div>'+
 tabs(['双向账本','我的份额','每周奖励'])+
 (tab===0?panel('账户流水',select('余额类型','ledgerType',[['','全部'],...Object.values(typeNames).map(k=>[k,k])],ledgerType)+(lines.map(x=>row('<div class="grow"><b>'+esc(x.title==='支持作品'?'支持项目':x.title)+(x.p?' · #'+x.p:'')+'</b>'+hint(x.type+' · 对方 '+names(x.party))+hint(time(x.time)+' · '+esc(x.order)+(x.agent?' · 助手代办':''))+'</div>'+coin(x.sign+money(x.cents)),'record')).join('')||nothing())):
 tab===1?panel('支持记录',db.invest.slice().reverse().map(x=>row(btn('project:'+x.p,esc(P(x.p).name),'link')+sp+x.shares+' 份 · 已分 '+money(x.earned)+badge(x.cancelled?'已退 '+money(x.refunded):x.begin==null?'待验收':db.week<x.begin?'下周生效':db.week>=x.begin+4||x.earned>=2*x.cents?'已结束':'剩 '+(x.begin+4-db.week)+' 周'),'record')).join('')||nothing()):
 panel('本周进度',para(db.rules.周任务)+['feedback','pitch','support'].map((k,i)=>row(['反馈','写推广语','支持'][i]+sp+badge((me.tasks[k]?.length||0)+' / '+[3,2,3][i]),'record')).join('')))
}
function news(){
 return round.news(db,P,U)
}
function advertising(){return cinemaUI.advert()+round.advertising(db,me,mine(),P,guestMode)}
function screen(){const o=currentAd(2)[0];return round.screen(o,o?P(o.p):null)}
function agent(){
 const items=db.projects.filter(p=>p.owner===me.id).map(p=>[p.id,p.name])
 const tree=db.permissions?.tree||[]
 const permissionRows=tree.map((module,i)=>'<section class="permission-tree-module" data-permission-module="'+module.id+'"><div class="permission-tree-parent"><button type="button" class="permission-tree-expand" data-act="grant-expand:'+module.id+'" aria-expanded="'+(i<2?'true':'false')+'" aria-label="'+(i<2?'折叠':'展开')+esc(module.label)+'">'+(i<2?'⌄':'›')+'</button><label class="permission-module-check"><input type="checkbox" data-module-check="'+module.id+'"><span>'+esc(module.label)+'</span></label><small class="permission-selection-count" data-module-count="'+module.id+'">0 / '+module.actions.length+' 项</small><button type="button" class="permission-module-all" data-act="grant-module:'+module.id+'">全选</button></div><div class="permission-tree-children" data-module-children="'+module.id+'" role="group" aria-label="'+esc(module.label)+'权限" '+(i<2?'':'hidden')+'>'+module.actions.map(action=>'<label class="permission-tree-item"><input type="checkbox" name="grantScope" data-module-action="'+module.id+'" value="'+module.id+':'+action.id+'"><span class="permission-tree-label">'+esc(action.label)+(action.risk==='谨慎'?badge('谨慎',3)+'<small class="permission-risk-note">明确授权后可自主执行</small>':'')+'</span></label>').join('')+'</div></section>').join('')
 const projectRows=items.map(([id,name])=>'<label class="grant-object"><input type="checkbox" name="projectIds" value="'+id+'"><span>'+esc(name)+'</span></label>').join('')
 const cinemaItems=(db.cinema||[]).filter(c=>c.owner===me.id),cinemaRows=cinemaItems.map(c=>'<label class="grant-object"><input type="checkbox" name="cinemaIds" value="'+esc(c.id)+'"><span>'+esc(c.title)+' <small>'+esc(({draft:'草稿',published:'已发布',withdrawn:'已下架',blocked:'管理员下架'})[c.status]||c.status)+'</small></span></label>').join('')
 const objectTree=(key,label,rows,count)=>count?'<div class="grant-object-tree"><label class="grant-object-tree-parent"><input type="checkbox" data-object-all="'+key+'"><span>'+label+'</span><small data-object-count="'+key+'">0 / '+count+' 项</small></label><div class="grant-object-tree-items" role="group" aria-label="'+label+'">'+rows+'</div></div>':hint(key==='projects'?'暂无本人项目':'暂无本人影院内容')
 const scopeUi='<section class="grant-scope"><h3>操作范围</h3>'+select('项目','projectsRange',[['own','本人全部项目及新建草稿'],['selected','指定项目']], 'own')+'<div class="grant-object-picker" data-picker="projects">'+field('搜索项目','projectSearch','','输入项目名称')+objectTree('projects','本人项目',projectRows,items.length)+'</div>'+select('银河影院','cinemaRange',[['own','本人全部内容及新建草稿'],['selected','指定内容']], 'own')+'<div class="grant-object-picker" data-picker="cinema">'+field('搜索影院内容','cinemaSearch','','输入内容名称')+objectTree('cinema','本人影院内容',cinemaRows,cinemaItems.length)+'</div>'+hint('本人全部范围包含之后创建的草稿。指定范围只允许所选对象；素材、广告、经营和个人资料权限限于当前账号。')+'</section>'
 const grantList=db.grants.map(g=>{const d=g.grantData;const text=d.version===1?d.scopes.map(s=>s.module+': '+s.actions.join('、')+'（'+(s.range==='own'?'本人全部':'指定 '+s.ids.join('、'))+'）').join('；'):actionName[d.op]
  return row('<div class="grow"><b>'+esc((d.harness?d.harness+' · ':'')+text)+'</b>'+hint('截止 '+time(g.expires)+(d.maxCoins!=null?' · 金额上限 '+d.maxCoins+' 币 · 已用 '+g.spent+' 币':'')+(g.used?' · '+esc(g.used):''))+'</div>'+btn('revoke:'+g.id,'撤销'),'record')}).join('')||nothing()
 const skillIntro=panel('Skill 接入与使用',para('下载完整 Skill，在宿主 Agent 中安装后，让 Agent 根据来源和你的意图研究资料、准备素材并写入线上项目或影院草稿。默认由 Agent 建稿，你审核发布；明确要求发布、有效发布授权及质量验收通过后，Agent 才能发布。')+
  row('<a href="/galaxy-mall.zip" download class="linkout">下载新版 Skill 安装包 ↓</a>','wraprow')+
  '<h3>连接银河Mall</h3><div class="connection-card"><div><b>服务地址</b><code>'+esc(location.origin)+'</code></div>'+btn('copy-service','复制地址')+'</div>'+hint('每个宿主分别签发一张凭证。只在签发时显示，将地址与凭证配置在该宿主受保护的环境或秘密存储中。有效凭证后续可复用，勿粘贴进对话、链接或共享配置。'))
 if(guestMode){
  const permissions=tree.map(module=>'<li><b>'+esc(module.label)+'</b>：'+esc(module.actions.map(action=>action.label).join('、'))+'</li>').join('')
  return title('Bot','银河助手',btn('rules','银河Mall玩法'))+'<div class="assistant-page">'+skillIntro+
   panel('授权机制与权限说明',para('登录成员可按工作流选择 Agent 能执行的模块、操作和对象范围，并设置凭证有效期及可选金额上限。凭证可撤销；服务端逐次校验授权范围。游客可了解权限目录，但不能创建或管理凭证。')+
   (permissions?'<ul class="assistant-permission-overview">'+permissions+'</ul>':hint('登录后可查看完整权限目录。')))+
   panel('开始使用',para('登录后可在此配置权限、签发工作流凭证并管理已有凭证。游客浏览不会创建或保存授权。')+btn('guest-login','登录银河Mall','purple'))+'</div>'
 }
 return title('Bot','银河助手',btn('rules','银河Mall玩法'))+
 '<div class="assistant-page">'+skillIntro+
 panel('权限配置与凭证签发',hint('一次凭证可以覆盖连续工作流。谨慎权限在明确授权后可由 Agent 自主执行，不逐次确认。高危身份安全、越权和不可逆操作保留保护。建议默认创建/编辑草稿并由你发布。')+
 hint('推荐先选「内容创作（建稿）」：本人项目/影院读、建稿、编辑及素材读、上传，不含发布。需发布请显式勾选对应发布项；资金、有效期和对象范围由你控制。')+row(btn('grant-content','内容创作（建稿）','purple')+btn('grant-all','选择全部可委托权限','secondary')+btn('grant-clear','清空选择','link'),'wraprow')+'<div class="permission-tree">'+permissionRows+'</div>'+scopeUi+
 '<div class="grant-settings">'+select('连接宿主','grantHarness',[['','未指定'],['DSH','DSH'],['Codex','Codex'],['WorkBuddy','WorkBuddy'],['Other','其他宿主']], '')+select('凭证有效期','grantExpiry',[['3600000','1 小时'],['86400000','24 小时'],['604800000','7 天'],['2592000000','30 天']],'86400000')+
 field('累计金额上限（选填）','grantBudget','','例如支持和广告合计最多 100 银河币','min="0" max="100000" step="1" type="number"')+'</div>'+btn('grant-issue','签发工作流凭证','purple'))+
 panel('已签发凭证',grantList)+'</div>'
}
function draftBox(){
 const visible=draftKind==='全部'?draftRows:draftRows.filter(x=>x.type===draftKind)
 return title('ScrollText','银河草稿箱')+panel('我的线上草稿',para('项目和影院草稿保存在服务器中，刷新后仍可继续编辑。删除草稿只解除内容记录，不会删除个人素材库文件。')+
  row(['全部','project','cinema'].map((v,i)=>btn('draft-filter:'+v,['全部','项目草稿','影院草稿'][i],'pill '+(draftKind===v?'active':''))).join(''),'wraprow')+
  (visible.length?'<div class="draft-grid">'+visible.map(item=>'<article class="draft-card">'+(item.cover?'<img class="draft-cover" src="/media/'+esc(item.cover)+'" alt="'+esc(item.title)+' 封面">':'<div class="draft-cover draft-cover-empty">'+(item.type==='project'?'项目':'影院')+'</div>')+
   '<div class="draft-card-body"><div class="draft-card-meta">'+badge(item.type==='project'?'项目草稿':'影院草稿',2)+badge('待发布')+'</div><h2>'+esc(item.title)+'</h2><p>'+esc(item.summary||item.body?.tag||item.body?.summary||'尚未填写简介')+'</p><small>更新 '+time(item.updated)+' · '+esc(item.source||'本人创建')+'</small>'+
   '<div class="draft-card-actions"><button class="purple" data-act="draft-open" data-draft-type="'+esc(item.type)+'" data-draft-id="'+esc(item.id)+'">继续编辑</button><button class="secondary" data-act="draft-preview" data-draft-type="'+esc(item.type)+'" data-draft-id="'+esc(item.id)+'">查看预览</button><button class="link" data-act="draft-delete" data-draft-type="'+esc(item.type)+'" data-draft-id="'+esc(item.id)+'">删除草稿</button></div></div></article>').join('')+'</div>':empty('没有符合条件的草稿','<p>Agent 或你保存的项目、影院草稿会显示在这里。</p>')))
}
function feedbackPage(){
 const categories=['问题反馈','体验优化','功能建议'],rows=feedbackRows.filter(x=>feedbackKind==='全部'||x.category===feedbackKind)
 return title('Flag','用户反馈')+'<div class="feedback-layout">'+panel('提交反馈',para('告诉我们遇到的问题、体验建议或希望新增的功能。请勿附带密码、凭证或敏感个人信息。')+
  form('feedback',select('反馈类型','category',categories.map(x=>[x,x]),'问题反馈')+area('问题或建议','text','','请描述发生了什么、预期结果及复现步骤','required maxlength="3000"')+'<small class="field-count" data-counter="text">0 / 3000</small>'+hint('图片：最多 5 张；每张不超过 5 MB；支持 PNG、JPEG、WebP。')+'<label>图片附件<input type="file" id="feedback-images" accept="image/png,image/jpeg,image/webp" multiple></label><div id="feedback-file-preview" class="feedback-file-preview">'+feedbackFiles.map(f=>'<span>'+esc(f.name)+' · '+Math.ceil(f.size/1024)+' KB</span>').join('')+'</div>'+hint('自动记录当前页面；在项目或影院页面提交时也会记录对应对象。')+submit('提交反馈')))+
  panel(db.admin?'全部用户反馈':'我的反馈',row(['全部',...categories].map(v=>btn('feedback-filter:'+v,v,'pill '+(feedbackKind===v?'active':''))).join(''),'wraprow')+
  (feedbackLoading?hint('正在加载反馈…'):rows.length?'<div class="feedback-list">'+rows.map(item=>'<article class="feedback-list-item"><div class="feedback-list-summary"><span class="feedback-list-kind">'+esc(item.category)+'</span>'+badge(item.status,item.status==='已完成'?3:2)+'<span class="feedback-list-meta">'+time(item.created)+' · '+esc(item.page||'未记录')+(item.objectType?' · '+esc(item.objectType)+' '+esc(item.objectId):'')+'</span>'+(db.admin?'<span class="feedback-list-user">'+esc(username(item.uid))+'</span>':'')+btn('feedback-view:'+item.id,'查看详情','link feedback-list-toggle')+'</div></article>').join('')+'</div>':empty(db.admin?'暂无用户反馈':'你还没有提交反馈')))+'</div>'
}
function pitchBox(){
 const all=db.projects.flatMap(p=>(p.pitches||[]).map((item,index)=>({...item,p,index}))).sort((a,b)=>(b.time||0)-(a.time||0))
 const visible=db.admin&&pitchScope==='all'?all:all.filter(item=>item.by===me.id)
 return title('Megaphone','我的吆喝')+panel('推荐语记录',(db.admin?row(btn('pitch-scope:all','全部吆喝','pill '+(pitchScope==='all'?'active':''))+btn('pitch-scope:mine','我的吆喝','pill '+(pitchScope==='mine'?'active':'')),'wraprow'):'')+
  (visible.length?'<div class="feedback-list">'+visible.map(item=>'<details class="feedback-list-item"><summary class="feedback-list-summary"><span class="feedback-list-kind">'+esc(item.p.name)+'</span>'+(item.chosen?badge('已采纳',3):badge('待采纳',2))+'<span class="feedback-list-meta">'+esc(item.aud||'未填写受众')+' · '+time(item.time)+'</span>'+(db.admin?'<span class="feedback-list-user">'+esc(username(item.by))+'</span>':'')+'<span class="feedback-list-toggle">查看详情</span></summary><div class="feedback-list-detail">'+para(item.text)+btn('project:'+item.p.id+':2','查看项目','link')+'</div></details>').join('')+'</div>':empty(db.admin&&pitchScope==='all'?'暂无推荐语记录':'你还没有提交吆喝')))
}
function feedbackDetail(item){
 return row('<div class="grow"><b>'+esc(item.category)+'</b> '+badge(item.status,item.status==='已完成'?3:2)+hint(time(item.created)+' · '+esc(item.page||'未记录')+(item.objectType?' · '+esc(item.objectType)+' '+esc(item.objectId):''))+'</div>'+(db.admin?username(item.uid):''),'wraprow')+para(item.text)+
  (item.attachments?.length?'<div class="feedback-attachments">'+item.attachments.map(m=>'<a href="/media/'+esc(m.id)+'" target="_blank" rel="noopener"><img src="/media/'+esc(m.id)+'" alt="反馈图片：'+esc(m.title)+'"><small>'+esc(m.title)+'</small></a>').join('')+'</div>':'')+
  (item.publicNote?panel('处理说明',para(item.publicNote)):'')+
  (db.admin?form('feedbackAdmin:'+item.id,select('处理状态','status',[['待处理','待处理'],['处理中','处理中'],['已完成','已完成'],['暂不处理','暂不处理']],item.status)+area('用户可见处理说明','publicNote',item.publicNote||'','用户可以看到','maxlength="2000"')+area('管理员内部备注','internalNote',item.internalNote||'','仅管理员可见','maxlength="4000"')+submit('保存处理结果','secondary')):'')
}
function readProjectLinks(){
 const rows=[]
 for(let i=0;i<5;i++){
  const title=$('[name="pageTitle'+i+'"]')?.value?.trim()||'',url=$('[name="pageUrl'+i+'"]')?.value?.trim()||'',type=$('[name="pageType'+i+'"]')?.value||''
  if(title||url)rows.push({title,url,type})
 }
 projectLinkRows=rows
}
function projectRichText(value){
 const text=projectPlainText(value)
 return text.split(/\n\s*\n/).map(block=>'<p>'+esc(block).replace(/\n/g,'<br>')+'</p>').join('')
}
function projectPlainText(value){return String(value||'').replace(/<br\s*\/?\s*>/gi,'\n').replace(/<\/(?:p|div|li|h[1-6])\s*>/gi,'\n\n').replace(/<[^>]*>/g,'').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&amp;/g,'&').trim()}
function projectDraftPage(){
 if(!projectDraft)return title('ScrollText','项目草稿')+hint('正在读取草稿…')
 const b=projectDraft.body||{}
 const show=b.showcase||{}
 if(projectLinkDraftId!==projectDraft.id){projectLinkDraftId=projectDraft.id;projectLinkRows=(show.pages||[]).map(x=>({...x}))}
 const pageRows=projectLinkRows
 const linkFields=pageRows.map((p,i)=>'<div class="project-link-row">'+field('链接名称','pageTitle'+i,p.title||'','官网、Demo、文档','maxlength="60"')+field('链接 URL','pageUrl'+i,p.url||'','https://','type="url" maxlength="1000"')+select('链接类型','pageType'+i,[['','未指定'],['项目','项目'],['官网','官网'],['Demo','Demo'],['案例','案例'],['报告','报告'],['文档','文档'],['其他','其他']],p.type||'')+'<div class="project-link-actions">'+(i?'<button type="button" class="link" data-act="project-link-up:'+i+'" aria-label="上移链接">上移</button>':'')+(i<pageRows.length-1?'<button type="button" class="link" data-act="project-link-down:'+i+'" aria-label="下移链接">下移</button>':'')+'<button type="button" class="link" data-act="project-link-remove:'+i+'">移除</button></div></div>').join('')
 const imageOptions=[['','不设置封面'],...projectDraftMedia.filter(m=>m.kind==='image').map(m=>[m.id,m.title+' · '+new Date(m.created).toLocaleDateString('zh-CN')])]
 return '<div class="project-draft-page">'+row(btn('draftbox',icon('ArrowLeft')+' 返回草稿箱','link')+sp+badge(projectDraft.status==='published'?'已发布':'待发布草稿'))+
  '<h1>'+esc(b.name||'未填写项目名称')+'</h1>'+hint('项目草稿编号 '+esc(projectDraft.id)+' · 保存后可继续编辑。草稿不会自动发布。')+
  form('projectDraft','<input type="hidden" name="id" value="'+esc(projectDraft.id)+'"><input type="hidden" name="rev" value="'+projectDraft.rev+'"><input type="hidden" name="c" value="'+(b.c??0)+'">'+
   '<fieldset class="project-form-section"><legend>基本信息</legend>'+field('项目名称（必填，最多 26 字）','name',b.name||'','项目名称','required maxlength="26"')+
   field('当前版本（必填，最多 16 字）','version',b.version||'','例如 1.0','required maxlength="16"')+
   field('目标用户（必填，最多 60 字）','aud',b.aud||'','说明适用人群','required maxlength="60"')+
   field('一句话介绍（必填，最多 80 字）','tag',b.tag||'','描述主要价值','required maxlength="80"')+'</fieldset>'+
   '<fieldset class="project-form-section"><legend>项目介绍</legend>'+area('项目简介（必填，最多 2500 字）','desc',b.desc||'','项目能力与使用方式','required maxlength="2500"')+'<small class="field-count" data-counter="desc">0 / 2500</small></fieldset>'+
   '<fieldset class="project-form-section"><legend>开发与版本信息</legend>'+select('项目阶段','s',stages.map((v,i)=>[i,v]),b.s??1)+select('项目类型（筛选方向）','facet',[['','自动识别'],...(db.projectFilters||[]).map(x=>[x.id,x.label])],b.facet||'')+
   field('Demo 地址（可体验必填）','url',b.url||'','https://','type="url" maxlength="1000"')+
   field('仓库地址（选填）','repo',b.repo||'','https://','type="url" maxlength="1000"')+
   field('开发工具（选填）','tools',b.tools||'','最多 360 字','maxlength="360"')+
   field('使用模型（选填）','model',b.model||'','最多 360 字','maxlength="360"')+
   field('开发耗时（选填）','duration',b.duration||'','最多 360 字','maxlength="360"')+
   field('更新说明（选填）','change',b.change||'','最多 360 字','maxlength="360"')+(b.s===2?field('众筹目标','target',b.target||'','50 / 100 / 150 / 200','required')+area('交付承诺','promise',b.promise||'','最多 180 字','required maxlength="180"'):'')+'</fieldset>'+
   '<fieldset class="project-form-section"><legend>封面与素材</legend><div class="project-cover-options">'+projectDraftMedia.filter(m=>m.kind==='image').map(m=>'<div class="project-cover-item"><label class="project-cover-choice"><input type="radio" name="projectCover" value="'+esc(m.id)+'" '+(show.cover===m.id?'checked':'')+'><img src="/media/'+esc(m.id)+'" alt=""><span>'+esc(m.title)+'</span></label><button type="button" class="link" data-act="project-cover-preview" data-media-id="'+esc(m.id)+'">预览图片</button></div>').join('')+'</div><label>上传新封面（PNG/JPEG/WebP）<input name="coverFile" type="file" accept="image/png,image/jpeg,image/webp"></label></fieldset>'+
   '<fieldset class="project-form-section project-links"><legend>相关链接（选填，最多 5 个）</legend>'+linkFields+(pageRows.length<5?btn('project-link-add','添加链接','secondary'):'')+'<small>名称和 URL 成对填写，可选择链接类型；Demo 主链接另列在开发与版本信息。</small></fieldset>'+
   row(submit('保存草稿','secondary')+(projectDraft.status==='draft'?'<button class="purple" type="submit" name="publish" value="1">保存并发布</button>':'') ,'wraprow'))+
  '<section class="project-draft-preview"><div class="project-preview-heading"><h2>卡片预览</h2>'+(projectDraft.status==='draft'?btn('project-draft-publish','确认发布','purple'):'')+'</div><article class="project-preview-card">'+(show.cover?'<img src="/media/'+esc(show.cover)+'" alt="项目封面">':'<div class="project-preview-empty">尚未选择封面</div>')+
   '<div><h3>'+esc(b.name||'未填写项目名称')+'</h3><b>'+esc(b.tag||'未填写一句话介绍')+'</b><p class="project-card-summary">'+esc(projectPlainText(b.desc||'暂无项目简介'))+'</p><small>'+esc(stages[b.s]||'')+' · '+esc(b.version||'')+'</small></div></article><section class="project-detail-preview"><h2>详情预览</h2>'+projectRichText(b.desc||'暂无项目简介')+'</section>'+
   (pageRows.length?'<h3>宣传链接</h3>'+pageRows.map(p=>row('<a class="linkout" target="_blank" rel="noopener noreferrer" href="'+esc(p.url)+'">'+(p.type?'<small>'+esc(p.type)+'</small> ':'')+esc(p.title)+' ↗</a>','wraprow')).join(''):'')+'</section>'+
  (projectDraft.url?hint('预览地址：<a href="'+esc(projectDraft.url)+'">'+esc(projectDraft.url)+'</a>'):'')+'</div>'
}
function manual(){
 modal('银河玩法指南 · '+db.ruleVersion,hint('本街启用时间 '+time(db.issued)+' · 北京时间')+field('搜索规则','rules','','例如分润、众筹、广告')+
 Object.entries(db.rules).map(([k,v])=>'<section class="ruleitem"><h3>'+esc(k)+'</h3>'+para(v)+'</section>').join(''))
}
const currentAdSignature=orders=>orders.filter(o=>o.start<=Date.now()&&o.end>Date.now()).map(o=>o.id).join(',')
let renderedAds=''
function render(){
 if(page==='login')return
 if(page==='cinema')cinemaUI.leave()
 renderedAds=currentAdSignature(db.orders)
 const pages={market,project:()=>proj(P(pid)),shop:()=>shop(U(pid)),publish,bank,news,decor,screen,ad:advertising,agent,projectDraft:projectDraftPage,draftbox:draftBox,pitchbox:pitchBox,feedback:feedbackPage,
  cinema:cinemaUI.home,cinemaDetail:cinemaUI.detail,cinemaMine:cinemaUI.mine,cinemaEdit:cinemaUI.editor}
 document.body.classList.toggle('exploring',page==='home')
 if(page==='home'){
  app.innerHTML=world();startMap();document.title='银河商业街 · 银河Mall';return
 }
 const content=pages[page]()
 app.innerHTML=header()+(page.startsWith('cinema')?'':questLine())+(page==='shop'?content:'<main class="wrap">'+content+'</main>')+
  '<footer class="wrap">'+row(btn('quests','新手任务','link')+btn('library','个人素材库','link')+btn('draftbox','银河草稿箱','link')+btn('pitchbox','我的吆喝','link')+btn('rules',icon('BookOpen',16)+'银河规则手册','link')+btn('feedback-open','产品反馈','link')+btn('future-outlook','展望','link')+sp+'银河Mall · 内测 '+(db.version||db.ruleVersion)+btn('profile',username(me.id),'link'),'wraprow')+'</footer>'
 if($('h1'))$('h1').tabIndex=-1
 for(const counter of $$('[data-counter]')){const input=$('[name="'+counter.dataset.counter+'"]');if(input)counter.textContent=input.value.length+' / '+input.maxLength}
 if(page==='agent')for(const key of ['projects','cinema']){const range=$('[name="'+key+'Range"]'),picker=$('.grant-object-picker[data-picker="'+key+'"]');if(picker)picker.style.display=range?.value==='selected'?'block':'none'}
 if(page==='projectDraft'&&projectDraft?.status!=='draft'){$$('.project-draft-page form input,.project-draft-page form textarea,.project-draft-page form select,.project-draft-page form button[type="submit"]').forEach(x=>x.disabled=true);$('.project-draft-page form')?.classList.add('projectDraft-readonly')}
 if(page==='publish')special()
 if(page.startsWith('cinema')&&!guestMode)cinemaUI.mount()
 if(page==='news'&&$('#pitch-quote')){
  const entry=db.news.pitches[pitchIndex%db.news.pitches.length]
  $('#pitch-quote').innerHTML=round.pitchQuote(entry,P,U)
  const toggle=$('[data-act="pitch-pause"]')
  if(toggle)toggle.textContent=pitchPaused?'继续轮播':'暂停轮播'
 }
 document.title=($('h1')?.textContent||'银河商业街')+' · 银河Mall'
}
let locked=false,retry=null
async function api(path,a){
 const res=await fetch('/api/'+path,a?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(a)}:{})
 const out=await res.json()
 if(res.status===401&&path!=='login'&&path!=='password-reset/complete'&&!shareOpening&&!guestMode)loginPage(false)
 if(!res.ok){const error=Error(out.error||'请求失败');error.status=res.status;throw error}
 return out
}
// Issue #37：创作者资料来自服务端。本人完整资料在 self.creator；他人仅公开部分（null = 未公开）。
// 两种数据契约（Issue #37）：
// 1) self.creator —— 本人完整资料：顶层与每条链接都带显式 public 标记（true/false），私有链接也会下发。
// 2) people[i].creator / GET /api/public/profile —— 服务端 publicCreator() 的白名单公开投影：
//    只有整体公开且单条公开的内容才会出现，且刻意不带 public 标记。因此这里 public 缺失（undefined）
//    必须解释为 true（"出现即公开"），绝不能当成 false，否则登录居民会看不到已公开资料（PR #39 D2）。
const fromServerCreator=c=>c?{bio:c.bio||'',public:c.public===true||c.public===undefined,links:(c.links||[]).map(l=>({name:l.name||'',url:l.url||'',public:l.public===true||l.public===undefined})),updatedAt:c.updatedAt||0}:null
function load(d){
 db=d;me=U(d.pid);Object.assign(me,d.self,read('prefs'+me.id)||{})
 if(d.self?.creator)creatorDrafts[me.id]=fromServerCreator(d.self.creator)
 for(const u of d.people)if(u.id!==me.id)creatorDrafts[u.id]=u.creator?fromServerCreator(u.creator):null
}
async function sync(){
 const d=await api('state')
 if(d.reset){loginPage(true);return false}
 load(d);return true
}
function shareRoute(hash){
 const match=hash.match(/^#live\/(cinema|project|shop)\/([a-f0-9-]+|\d+)(?:\?tab=(\d+))?$/)
 if(!match||match[1]!=='cinema'&&!/^\d+$/.test(match[2])||match[1]==='cinema'&&!/^[a-f0-9-]{36}$/.test(match[2]))return null
 return {type:match[1],id:match[2],tab:+match[3]||0}
}
function publicMarketRoute(hash){if(!hash||hash==='#live/home'||/^#live\/home(?:\/\d+){0,2}$/.test(hash))return {type:'market',view:'map'};if(hash==='#live/public-market'||hash==='#live/market')return {type:'market',view:'market'};if(hash==='#live/public-cinema'||hash==='#live/cinema')return {type:'market',view:'cinema'};if(hash==='#live/news')return {type:'market',view:'news'};if(hash==='#live/ad')return {type:'market',view:'ad'};if(hash==='#live/screen')return {type:'market',view:'screen'};if(hash==='#live/agent')return {type:'market',view:'agent'};return null}
function guestWorld(data){
 const visitor={id:-1,name:'游客',face:0,wear:[],xp:0,cash:0,coins:0,refunds:[],owns:[],tasks:{},hideQuest:true},publicPerson={id:0,name:'公开居民',face:0,wear:[],shop:null}
 const teamIds=data.projects.flatMap(p=>p.team||[]).map(t=>t.id).filter(id=>id!==0&&!data.shops.some(s=>s.id===id)),people=[visitor,publicPerson,...data.shops.map(s=>({id:s.id,name:'店铺店主',face:0,wear:[],xp:0,cash:0,coins:0,refunds:[],owns:[],tasks:{},shop:s})),...new Set(teamIds)].map(x=>typeof x==='number'?{id:x,name:'合作成员',face:0,wear:[],shop:null}:x)
 me=visitor;db={people,projects:data.projects.map(p=>({...p,owner:p.shopId,visits:[],funds:0,hold:0,budget:0,votes:[],reviews:[],pitches:[],leads:[]})),orders:[],pending:[],invest:[],log:[],news:data.news||{newest:[],pitches:[],wealth:[],ambassadors:[],reputation:[],opportunities:[],ads:[]},cinema:data.cinema,cinemaConfig:{naturalSlots:2},promotions:data.promotions||{placements:[]},permissions:data.permissions||{tree:[]},grants:[],rules:data.rules,ruleVersion:data.ruleVersion,projectFilters:data.projectFilters,version:'0.5.3',issued:Date.now(),fund:0,admin:false,pid:-1}
}
function loginRequired(label='此操作'){
 saveLoginReturn(true)
 modal('登录后操作','<p>'+esc(label)+'需要登录后操作，公开内容仍可继续浏览。</p>'+row(btn('close','继续浏览','secondary')+btn('guest-login','登录银河Mall','purple'),'wraprow'))
}
function publicMarketPage(data){
 const shopsById=new Map(data.shops.map(s=>[s.id,s]))
 const pins=data.shops.map(s=>'<a class="public-map-pin" href="#live/shop/'+s.id+'" style="'+nodeStyle(xx[s.pos],s.pos<8?273:648)+'" aria-label="打开店铺 '+esc(s.name)+'"><span class="shopSign"><b>'+esc(s.name)+'</b></span></a>').join('')
 const projects=data.projects.map(p=>{const shop=shopsById.get(p.shopId);return '<a class="share-shop-project" href="#live/project/'+p.id+'">'+(p.showcase?.cover?'<img src="/media/'+encodeURIComponent(p.showcase.cover)+'" alt="">':'')+'<b>'+esc(p.name)+'</b><span>'+esc(p.tag||'')+(shop?' · '+esc(shop.name):'')+'</span></a>'}).join('')
 const cinema=data.cinema.map(c=>'<a class="public-cinema-card" href="#live/cinema/'+encodeURIComponent(c.id)+'">'+(c.cover?'<img src="/media/'+encodeURIComponent(c.cover)+'" alt="">':'')+'<span><b>'+esc(c.title)+'</b><small>'+esc(({video:'视频',article:'图文',web:'网页'})[c.type]||'影院内容')+'</small></span></a>').join('')
 return '<main class="share-public public-market wrap"><section class="public-market-intro"><div><small>银河Mall · 公开街区</small><h1>逛逛商业街</h1><p>地图、已开店铺和已发布项目均可直接浏览。</p></div></section><section class="public-market-map" aria-label="银河商业街地图"><div class="sceneryMap" aria-hidden="true"></div>'+pins+'<span class="public-map-caption">点选地图上的店铺，查看公开店铺与项目</span></section><section class="public-market-section"><h2>已发布项目</h2>'+(projects?'<div class="share-shop-projects">'+projects+'</div>':'<p class="hint">当前没有公开项目。</p>')+'</section>'+(cinema?'<section class="public-market-section"><h2>银河影院公开内容</h2><div class="public-cinema-list">'+cinema+'</div></section>':'')+'</main>'
}
async function openGuestShare(route){
 box.close()
 if(route.type==='market'){
  const data=await api('public/market');guestMode=true;guestPayload=data;guestWorld(data);pid=0
  if(route.view==='map'){page='home';app.innerHTML=world();startMap();document.title='银河商业街 · 银河Mall';return}
  if(route.view==='cinema'){page='cinema';tab=0;render();return}
  if(route.view==='news'){page='news';tab=0;render();return}
  if(route.view==='ad'){page='ad';tab=0;render();return}
  if(route.view==='screen'){page='screen';tab=0;render();return}
  if(route.view==='agent'){page='agent';tab=0;render();return}
  page='market';tab=0;render();return
 }
 const data=await api('public/'+route.type+'/'+route.id)
 guestMode=true;guestPayload=data;me={id:-1,shop:null};page='publicShare';pid=route.id
 if(data.type==='cinema'){
  const market=await api('public/market');guestWorld(market)
  const content={...data.content,owner:0,liked:false}
  db.cinema=[...market.cinema.filter(c=>c.id!==content.id),content]
  page='cinemaDetail';render();return
 }
 if(data.type==='project'){
  const market=await api('public/market');guestWorld(market);page='project';pid=Number(data.project.id);tab=route.tab;render();return
 }
 const store=data.shop
 const market=await api('public/market');guestWorld(market);page='shop';pid=store.id;render()
}
function showGuestShareError(error){
 guestMode=true;me={id:-1};db=null
 const missing=error.status===404
 app.innerHTML='<main class="entry"><section class="ticket"><h1>银河Mall 分享页</h1><p>'+ (missing?'此链接对应的内容不存在、尚未公开或已下架。':'暂时无法读取此公开内容。')+'</p>'+btn('guest-login','登录后查看本人内容','gold')+'</section></main>'
}
function bootError(error){if(guestMode)showGuestShareError(error);else app.innerHTML='<main class="entry"><section class="ticket"><h1>银河Mall</h1>'+para(error.message||'暂时无法打开分享页')+btn('guest-login','登录银河Mall','gold')+'</section></main>'}
async function boot(){
 const route=shareRoute(location.hash)||publicMarketRoute(location.hash)
 shareOpening=!!route
 try{if(!(await sync()))return}catch(error){
  if(route&&error.status===401){try{return await openGuestShare(route)}catch(publicError){return showGuestShareError(publicError)}}
  throw error
 }finally{shareOpening=false}
 guestMode=false;guestPayload=null
 const hash=location.hash
 const [destination,id,view]=livePath(hash)
 const loginReturn=takeLoginReturn(hash)
 resetCamera()
 if(destination==='home'&&loginReturn?.map){
  const m=loginReturn.map
  landmark=Number.isInteger(m.landmark)?m.landmark:0;focusStreet=Number.isInteger(m.focusStreet)?m.focusStreet:-1
  at=Number.isInteger(m.at)?m.at:startNode();stand=Array.isArray(m.stand)&&m.stand.length===2?m.stand:nodes[at]
  lastStreet=Number.isInteger(m.lastStreet)?m.lastStreet:lastStreet;detailsMode=!!m.detailsMode
 }
 page=destination;pid=id;tab=view
 if(destination==='feedback')feedbackLoading=true
 render();if(hash==='#rules')manual();syncPath(true)
 restoreLoginScroll(loginReturn)
 if(destination==='feedback'){
  try{feedbackRows=(await api('feedback')).items||[]}catch(e){fail(e.message)}
  finally{feedbackLoading=false;if(page==='feedback')render()}
 }
 if(destination==='projectDraft'){const [savedDraft,mediaState]=await Promise.all([api('project-drafts/'+id),api('media')]);projectDraft=savedDraft;projectDraftMedia=mediaState.items||[];render()}
 if(hash.startsWith('#live/ad?draft='))await safe(()=>openAdDraft(hash))
}
async function transact(a,after,msg='已保存'){
 const signature=JSON.stringify(a)
 if(!retry||retry.signature!==signature)retry={signature,key:crypto.randomUUID()}
 let r
 try{r=await api('action',{...a,key:retry.key})}
 catch(e){
  if(a.op==='rent'&&e.message.includes('铺位已占用')&&await sync()){
   const free=rents.flatMap((v,i)=>v&&!owner(i)?[[i,addr(i)+' · '+shopKinds[i]+' · '+v+' 币/周']]:[])
   if(me.shop){go('my');return}
   if(!free.length){box.close();go('home');toast('本街铺位已满');return}
   modal('刚刚被选走了，换个门面吧',form('relocate',select('可租铺位','pos',free)+field('店铺名','name',a.name,'','required maxlength=12')+field('招牌语','tag',a.tag,'','required maxlength=42')+submit('确认新铺位并开店')))
   return
  }
  throw e
 }
 if(!(await sync()))return
 retry=null;box.close()
 if(after)after(r);else render()
 toast(msg)
}
const onProject=(op,extra={},after,msg)=>transact({op,p:pid,rev:P(pid).rev,...extra},after,msg)
async function act(str,source){
 const [a,j,k]=str.split(':'),x=+j||0,y=+k||0
 if(a==='logout'){await api('logout',{});location.replace('/');return}
 if(a==='guest-login'){loginPage(false);return}
 if(a==='reset-password-form'){resetPasswordPage();return}
 if(a==='reset-password-back'){loginPage(false);return}
 if(a==='guest-market'){location.hash='#live/home/0/0';return}
 if(guestMode&&a==='home'){location.hash='#live/home/0/0';return}
 if(guestMode&&a==='market'){location.hash='#live/public-market';return}
 if(guestMode&&a==='cinema'){location.hash='#live/public-cinema';return}
 if(guestMode&&a==='cinema-open'){location.hash='#live/cinema/'+j;return}
 if(guestMode&&a==='rules'){manual();return}
 if(guestMode&&a==='cinema-like'){
  loginRequired('点赞')
  return
 }
 // 游客可查看公开居民身份证：profile() 对非本人只渲染 public 的创作者资料，不含账户操作与私有字段。
 if(guestMode&&a==='bio'){const pub=await api('public/profile/'+x).catch(()=>null);if(!pub){toast('居民不存在');return}creatorDrafts[x]=pub.creator?{bio:pub.creator.bio,public:true,links:pub.creator.links.map(l=>({name:l.name,url:l.url,public:true})),updatedAt:0}:null;const u=U(x)||{id:+x,name:pub.name,face:pub.face,xp:pub.xp,shop:pub.shop?{...pub.shop}:null,wear:[],owns:[],cash:0,coins:0,refunds:[],tasks:{}};if(!U(x))db.people.push(u);profile(u,true);return}
 if(guestMode&&['profile','bank','my','quests','publish','decor','editprofile','open-rent-selector','rent','support','pay','feedback','pitch','lead','accept','decline','adopt','invite','progress','verify','stop','bookslot','placead','grant-issue','cinemaSave','cinema-withdraw','cinema-promote','cinema-cancel','library','draftbox','pitchbox','feedback-open','showcase'].includes(a)){loginRequired(({profile:'居民证',bank:'账本',my:'个人店铺',quests:'新手任务',publish:'上架项目',decor:'店铺装修',editprofile:'编辑资料',support:'支持项目',feedback:'提交反馈',pitch:'提交推广语',lead:'推荐应用机会',bookslot:'选择广告版位','grant-issue':'签发工作流凭证'}[a]||'此操作'));return}
 if(page==='login')return
 if(a==='share-copy'){
  const url=location.origin+'/#live/'+j+'/'+k
  try{await navigator.clipboard.writeText(url);toast('公开链接已复制')}
  catch{const input=document.createElement('textarea');input.value=url;input.style.position='fixed';input.style.opacity='0';document.body.append(input);input.select();const copied=document.execCommand('copy');input.remove();toast(copied?'公开链接已复制':'复制失败，请从地址栏复制当前链接')}
  return
 }
 const p=P(pid)
 if(a.startsWith('cinema-'))return cinemaUI.act(a,j,source)
 if(a==='mainquest'){me.visiting=false;me.finishRead=false;save();update();return questBook()}
 if(a==='achieved'){me.finishRead=true;save();update('徽章已收好');return}
 if(worldAct(a,x))return
 if(['home','my','shop','plots','project','market','bank','news','agent','ad','decor','screen','cinema','draftbox','pitchbox','feedback'].includes(a)){
  if(a==='decor')preview=[...me.wear]
  if(a==='market'&&page!=='market'){query='';cat=filter=-1}
  return go(a,x,y)
 }
 switch(a){
 case 'creator-toggle':creatorDrafts[me.id].public=!creatorDrafts[me.id].public;profile(me);break
 case 'creator-guest':profile(me,!creatorGuest);break
 case 'creator-edit':profile(me,false,true);break
 case 'creator-cancel':profile(me);break
 case 'creator-save':{
  readCreatorEditor();const invalid=creatorEditing.links.find(v=>v.url&&!/^https?:\/\//i.test(v.url))
  if(invalid){toast('主页 URL 请以 http:// 或 https:// 开头');return}
  const payload={op:'creatorProfile',bio:creatorEditing.bio,public:creatorEditing.public,links:creatorEditing.links.map(l=>({name:l.name,url:l.url,public:l.public}))}
  await transact(payload,r=>{creatorDrafts[me.id]=fromServerCreator(r.creator);profile(me)},'创作者资料已保存');break
 }
 case 'creator-add':readCreatorEditor();if(creatorEditing.links.length<5)creatorEditing.links.push({name:'',url:'',public:false});profile(me,false,true);break
 case 'creator-remove':readCreatorEditor();creatorEditing.links.splice(+j,1);profile(me,false,true);break
 case 'creator-up':case 'creator-down':{
  readCreatorEditor();const rows=creatorEditing.links,i=+j,n=i+(a==='creator-up'?-1:1)
  if(n>=0&&n<rows.length)[rows[i],rows[n]]=[rows[n],rows[i]]
  profile(me,false,true);break
 }
 case 'open-rent-selector':return findLot()
 case 'feedback-open':feedbackFrom=location.hash||'#live/home';feedbackFiles=[];go('feedback');break
 case 'copy-service':await navigator.clipboard.writeText(location.origin);toast('服务地址已复制');break
 case 'copy-token':await navigator.clipboard.writeText($('[name="token"]')?.value||'');toast('凭证已复制到剪贴板');break
 case 'draft-filter':draftKind=j==='project'?'project':j==='cinema'?'cinema':'全部';render();break
 case 'feedback-filter':feedbackKind=j||'全部';render();break
 case 'pitch-scope':pitchScope=j==='mine'?'mine':'all';render();break
 case 'future-outlook':modal('银河Mall未来展望',para(db.rules.预告)+row(btn('close','知道了','purple'),'wraprow'));break
 case 'feedback-view':{
  const item=feedbackRows.find(value=>value.id===j);if(!item)throw Error('反馈记录不存在或尚未加载')
  modal('反馈详情',feedbackDetail(item),true);break
 }
 case 'draft-open':return go(source.dataset.draftType==='project'?'projectDraft':'cinemaEdit',source.dataset.draftId)
 case 'draft-preview':return go(source.dataset.draftType==='project'?'projectDraft':'cinemaDetail',source.dataset.draftId)
 case 'project-draft-publish':{
  if(!projectDraft||projectDraft.status!=='draft')throw Error('当前项目草稿不能发布')
  return transact({op:'projectDraftPublish',id:projectDraft.id,rev:projectDraft.rev},r=>go('project',r.p),'项目已发布')
 }
 case 'project-link-add':readProjectLinks();if(projectLinkRows.length<5)projectLinkRows.push({title:'',url:'',type:''});render();break
 case 'project-link-remove':readProjectLinks();projectLinkRows.splice(+j,1);render();break
 case 'project-link-up':case 'project-link-down':readProjectLinks();{const i=+j,k=i+(a==='project-link-up'?-1:1);if(k>=0&&k<projectLinkRows.length)[projectLinkRows[i],projectLinkRows[k]]=[projectLinkRows[k],projectLinkRows[i]];render();break}
 case 'project-cover-preview':{
  const item=projectDraftMedia.find(x=>x.id===source.dataset.mediaId);if(item)modal(item.title,'<img class="project-cover-large" src="/media/'+esc(item.id)+'" alt="'+esc(item.title)+'">',true);break
 }
 case 'draft-delete':{
  const type=source.dataset.draftType,id=source.dataset.draftId
  confirmBox('删除线上草稿',para('确定删除这条本人草稿？相关图片、视频和其他素材仍保留在个人素材库。'), 'draft-delete-ok:'+type+':'+id)
  break
 }
 case 'draft-delete-ok':{
  const bits=str.split(':')
  const result=await api('drafts/delete',{type:bits[1],id:bits.slice(2).join(':'),key:crypto.randomUUID()})
  const r=await api('drafts');draftRows=r.items||[];render();toast(result.mediaPreserved?'草稿已删除，素材仍保留':'草稿已删除');break
 }
 case 'close':box.close();break
 case 'market-ad':moveMarketAd(x);break
 case 'market-ad-pause':
  marketPaused=!marketPaused;marketAdvanceAt=Date.now()+8000
  source.textContent=marketPaused?'继续':'暂停'
  source.setAttribute('aria-label',marketPaused?'继续广告轮播':'暂停广告轮播');break
 case 'board-help':modal(esc(source.dataset.label)+'统计口径',para(source.dataset.help));break
 case 'opportunity-help':
  modal('推荐应用机会说明','<ul class="opportunity-guide"><li><b>应用场景</b>　谁在什么工作里可能用到这个项目？</li>'+
   '<li><b>潜在需求</b>　他们遇到了什么问题，希望改善什么？</li>'+
   '<li><b>试用或试点</b>　可以请哪类同事试用，选什么小范围任务来验证？</li>'+
   '<li><b>下一步</b>　建议谁来联系、用什么材料试跑，以及怎样判断结果。</li></ul>'+
   para('例如：运营组每周整理选题，建议周五用两篇旧稿试跑，再请编辑比较分组和跟进是否更清楚。')+
   hint('仅主创和推荐人可见。请使用内部代号，不填写客户身份。'));break
 case 'tab':tab=x;render();syncPath(true);break
 case 'pitch-next':nextPitch();break
 case 'pitch-pause':pitchPaused=!pitchPaused;$('[data-act="pitch-pause"]').textContent=pitchPaused?'继续轮播':'暂停轮播';break
 case 'spot':return zoomSpot(x)
 case 'gallery':{
  $('#gallery-stage').innerHTML=round.galleryStage(mediaShowcase(p)[x],p)
  $$('.gallery-thumb').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.index===x)));break
 }
 case 'imagezoom':case 'libraryview':{
  const item=a==='imagezoom'?mediaShowcase(p).find(v=>v.id===j):mediaItems.find(v=>v.id===j)
  modal(esc(item.title||'素材预览'),'<div class="ad-art dialog-media">'+round.creative(item,p,true)+'</div>'+
   (a==='libraryview'?btn('libraryreturn','返回素材库'):'') ,true);break
 }
 case 'showcase':case 'showcase-edit':{
  mediaProjectId=page==='publish'?draft.id:pid
  const project=P(mediaProjectId);if(!project)throw Error('项目不存在')
  mediaDraft=structuredClone(project.showcase);mediaRev=project.rev;mediaEditRev=project.editRev??0
  mediaItems=(await api('media')).items;showMediaEditor();break
 }
 case 'mediareturn':showMediaEditor();break
 case 'libraryreturn':showPersonalMediaLibrary();break
 case 'mediaadd':case 'mediaremove':case 'mediamove':case 'mediadown':{
  readMediaEditor()
  const entries=mediaDraft[j]
  if(a==='mediaadd')entries.push(j==='pages'?{title:'',url:''}:{title:'',id:''})
  else if(a==='mediaremove')entries.splice(y,1)
  else{const i=y+(a==='mediamove'?-1:1);[entries[y],entries[i]]=[entries[i],entries[y]]}
  showMediaEditor();break
 }
 case 'librarydelete':{
  readMediaEditor()
  const item=mediaItems.find(v=>v.id===j)
  modal('删除素材',para(item.title)+hint('仍被项目或广告订单引用的素材无法删除。')+
   row(btn('mediadeleteok:'+j,'确认删除','purple')+btn('mediareturn','返回')));break
 }
 case 'mediadeleteok':return transact({op:'mediaDelete',id:j},()=>{mediaItems=mediaItems.filter(x=>x.id!==j);showMediaEditor()})
 case 'bookslot':if(!db.promotions.placements.some(s=>s.id===x&&s.orderable!==false))return;slotId=x;adProject=mine()[0].id;return showAdBooking()
 case 'slotpreview':return go(db.promotions.placements.find(s=>s.id===x).route.split('/').at(-1))
 case 'grant-content':{const preset=new Set(db.permissions?.presets?.content||[]);$$('[name="grantScope"]').forEach(i=>i.checked=preset.has(i.value));syncGrantTree();break}
 case 'grant-all':$$('[name="grantScope"]').forEach(i=>i.checked=true);syncGrantTree();break
 case 'grant-clear':$$('[name="grantScope"]').forEach(i=>i.checked=false);syncGrantTree();break
 case 'grant-expand':{
  const button=$('[data-act="grant-expand:'+j+'"]'),children=$('[data-module-children="'+j+'"]'),expanded=button?.getAttribute('aria-expanded')!=='true'
  if(button&&children){button.setAttribute('aria-expanded',String(expanded));button.setAttribute('aria-label',(expanded?'折叠':'展开')+button.closest('.permission-tree-module').querySelector('.permission-module-check span').textContent);button.textContent=expanded?'⌄':'›';children.hidden=!expanded}break
 }
 case 'grant-module':{
  const inputs=$$('[name="grantScope"]').filter(i=>i.value.startsWith(j+':')),next=inputs.some(i=>!i.checked)
  inputs.forEach(i=>i.checked=next);syncGrantTree(j);break
 }
 case 'grant-issue':{
  const selected=$$('[name="grantScope"]:checked').map(i=>i.value.split(':'))
  if(!selected.length)throw Error('请至少选择一项权限')
  const modules=new Map()
  for(const [module,action] of selected){if(!modules.has(module))modules.set(module,[]);modules.get(module).push(action)}
  const getIds=name=>$$('[name="'+name+'"]:checked').map(o=>/^\d+$/.test(o.value)?Number(o.value):o.value)
  const scopes=[...modules].map(([module,actions])=>{
   const rangeName=module==='projects'?'projectsRange':'cinemaRange',idName=module==='projects'?'projectIds':'cinemaIds'
   const scoped=['projects','cinema'].includes(module)&&$('[name="'+rangeName+'"]')?.value==='selected'
   const ids=scoped?getIds(idName):[]
   if(scoped&&!ids.length)throw Error(module==='projects'?'请选择至少一个项目':'请选择至少一条影院内容')
   return {module,actions,range:scoped?'selected':'own',ids}
  })
  const budget=$('[name="grantBudget"]').value
  const harness=$('[name="grantHarness"]')?.value
  const result=await api('grant',{scopes,...(harness?{harness}:{}),expiresInMs:+$('[name="grantExpiry"]').value,...(budget===''?{}:{maxCoins:+budget})})
  await sync();render();showToken(result.token);break
 }
 case 'library':{
  mediaItems=(await api('media')).items
  showPersonalMediaLibrary()
  break
 }
 case 'shelf':$('#shelf').scrollIntoView();break
 case 'light':night=!night;set('night',night);render();break
 case 'sound':sound=!sound;render();toast(sound?'音效已开启':'音效已关闭');break
 case 'chooseicon':draft.f=x;$$('.face').forEach(b=>b.classList.toggle('active',b.dataset.act===str));break
 case 'edit':modal('编辑店铺',form('edit',field('店铺名','name',me.shop.name,'','required maxlength=12')+field('招牌语','tag',me.shop.tag,'','required maxlength=42')+imageChoices('店铺标识','mark','shops',markNames,me.shop.mark??0)+submit('保存修改')));break
 case 'editprofile':modal('编辑昵称与头像',form('profile',field('昵称','name',me.name,'','required maxlength=18')+imageChoices('个人头像','avatar','avatars',avatarNames,me.avatar??0)+submit('保存个人资料')));break
 case 'profile':profile(me);break
 case 'bio':profile(U(x));break
 case 'password':modal('修改密码',passwordForm(false));break
 case 'admin':admin();break
 case 'reset-account':{
  const target=db.admin&&db.accounts.find(r=>r.id===x&&r.id!==me.id&&r.enabled)
  if(!target)throw Error('仅可重置已启用的普通成员账号')
  confirmBox('重置密码',para('目标：'+(U(target.id)?.name||'居民')+' #'+target.id+' · '+target.email)+hint('确认后签发 15 分钟内有效的一次性重置码。请核实身份后私下告知本人。重置完成后该账号的旧密码、登录会话和 Agent 授权失效，业务数据不变；未激活账号的邮箱初始登录立即停用。'),'reset-account-confirm:'+x,'确认签发重置码');break
 }
 case 'reset-account-confirm':{
  if(!db.admin)throw Error('仅管理员可操作')
  const r=await api('admin/password-reset',{id:x})
  modal('重置码已签发',para('登录邮箱：'+r.email)+hint('仅此一次展示，15 分钟内有效。请通过已核实的私下渠道告知本人，不要写入共享聊天、日志或截图。')+
   field('一次性重置码','resetProofOnce',r.code,'','readonly autocomplete=off')+
   row(btn('copy-reset-proof','复制重置码','secondary')+btn('close','完成','purple'),'wraprow'));break
 }
 case 'copy-reset-proof':{
  const input=$('[name="resetProofOnce"]')
  if(input){await navigator.clipboard.writeText(input.value);toast('重置码已复制，请私下交付')}
  break
 }
 case 'toggle':{
  let t=db.accounts.find(r=>r.id===x)
  confirmBox((t.enabled?'停用':'启用')+'账号',para(t.email),'status:'+x+':'+(t.enabled?0:1));break
 }
 case 'status':await api('users',{id:x,enabled:!!y});await sync();admin();break
 case 'honor':{const u=U(x);modal(icon('Trophy')+'店内荣誉',row(badge('开张大吉',3)+(shopDone(u)?badge('开街先锋',3):'')+(mine(u).length?badge('创意掌柜',1):'')+(mine(u).some(p=>p.funds)?badge('初露锋芒',2):''),'wraprow')+para('Lv.'+level(u)+' · '+u.xp+' XP'));break}
 case 'cat':cat=j;render();break
 case 'clear':cat=filter=-1;query='';render();break
 case 'refresh':if(await sync())update('已同步街区');break
 case 'rules':manual();break
 case 'demo':{
  window.open(p.url,'_blank','noopener,noreferrer')
  await onProject('visit',{},()=>go('project',p.id,1),'体验后可在此反馈');break
 }
 case 'support':support(P(x));break
 case 'choose':support(p,x);break
 case 'pay':return onProject('support',{v:x,stage:p.s},null,'支持成功，可到银河银行看份额')
 case 'verify':return onProject('verify')
 case 'stop':confirmBox('终止本轮众筹',para('将退回所有剩余经费。本轮无法重开。'),'terminate','确认终止');break
 case 'terminate':case 'accept':case 'decline':return onProject(a)
 case 'adopt':return onProject('adopt',{id:x})
 case 'invite':modal('邀请合伙人',form('invite',select('居民','id',db.people.filter(u=>u.id!==me.id).map(u=>[u.id,u.name+' #'+u.id]))+field('创作收入比例（%）','pct',20,'','type=number required min=1 max=99')+hint('对方进入项目页确认后生效，不转移编辑权。')+submit('发出邀请')));break
 case 'publish':draft=j!=null?{...P(x)}:{s:1};go('publish');break
 case 'export':download(P(x).name,pack(P(x)));break
 case 'template':download('银河Mall_上架模板',pack());break
 case 'import':if(!me.shop){findLot();break}modal('导入上架资料',form('json','<label>选择 JSON 文件<input type="file" id="file" accept=".json,application/json"></label>'+area('或粘贴 JSON','data','','粘贴项目上架助手生成的资料','required')+row(submit('导入预览')+btn('example','填入示例','link'))));break
 case 'example':$('#box textarea').value=JSON.stringify(pack(),null,2);break
 case 'publishok':return transact(pending,r=>go('project',r.p),'上架成功')
 case 'try':preview=preview.includes(x)?preview.filter(n=>n!==x):[...preview,x];render();break
 case 'buy':confirmBox('确认保存装修',para('本次花费 '+cost()+' 币。'),'buyok');break
 case 'buyok':return transact({op:'decor',wear:preview,total:cost()},()=>go('my'))
 case 'placead':return transact(pending,r=>{go('ad');toast(r.status==='active'?'广告已生效':'已加入广告排期')},'广告订单已记录')
 case 'cancel':{
  const o=db.orders.find(o=>o.id===j)
  return modal('取消排队订单',para(P(o.p).name+' · 原账户退回 '+money(o.n)+' 币')+
  row(btn('cancelok:'+j,'确认退款','purple')+btn('close','返回')))
 }
 case 'cancelok':{const o=db.orders.find(o=>o.id===j);return transact({op:'cancel',id:j,p:o.p,rev:P(o.p).rev})}
 case 'issue':{
  const result=await api('grant',pending)
  await sync();render()
  showToken(result.token);break
 }
 case 'revoke':await api('revoke',{id:x});await sync();update('已撤销');break
 }
}
function showToken(token){
 modal('工作流凭证已签发',panel('凭证（仅展示一次）',area('GALAXY_TOKEN','token',token,'','readonly')+btn('copy-token','复制凭证','secondary')+hint('凭证只存放在 Agent 本机受保护的配置中，不放入聊天、链接、日志或项目资料。'))+
  panel('下一步',para('在该宿主的安全配置中设置 GALAXY_URL 与 GALAXY_TOKEN，再运行 mall.py connection-check 验证连接。有有效凭证时继续复用，不重复签发；若宿主没有持久秘密存储，只在受保护的执行环境配置。')+row(btn('close','完成','purple'),'wraprow')))
}
function showAdBooking(){
 const slot=db.promotions.placements.find(s=>s.id===slotId)
 modal('投放 · '+slot.name,round.adForm(P(adProject),slot,mine()),true)
}
async function uploadFile(a){
 readMediaEditor()
 const f=a.file,titleValue=a.title.trim(),kind=f.type==='video/mp4'?'video':'image'
 if(!f.size||f.size>db.promotions.mediaLimits[kind])throw Error('未选择文件或文件超过大小上限')
 const sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await f.arrayBuffer())),b=>b.toString(16).padStart(2,'0')).join('')
 const signature=[sha,titleValue,kind].join(':')
 if(uploadRetry?.signature!==signature)uploadRetry={signature,key:crypto.randomUUID()}
 const query=new URLSearchParams({kind,title:titleValue,key:uploadRetry.key})
 const res=await fetch('/api/media/upload?'+query,{method:'POST',headers:{'Content-Type':'application/octet-stream'},body:f})
 const item=await res.json()
 if(!res.ok)throw Error(item.error)
 uploadRetry=null
 mediaItems=[item,...mediaItems.filter(x=>x.id!==item.id)];showMediaEditor();toast('已上传 · '+item.title)
}
async function uploadShowcaseAsset(file,title){
 const kind=file.type==='video/mp4'?'video':'image',name=String(title||file.name).trim().slice(0,60)
 if(!file.size||file.size>db.promotions.mediaLimits[kind])throw Error('素材格式不支持或文件超过大小上限')
 const query=new URLSearchParams({kind,title:name||file.name.slice(0,60),key:crypto.randomUUID()})
 const response=await fetch('/api/media/upload?'+query,{method:'POST',headers:{'Content-Type':'application/octet-stream'},body:file}),item=await response.json()
 if(!response.ok)throw Error(item.error||'素材上传失败')
 mediaItems=[item,...mediaItems.filter(x=>x.id!==item.id)]
 return item
}
async function openAdDraft(hash){
 const raw=new URLSearchParams(hash.slice(hash.indexOf('?')+1)).get('draft')
 if(!raw||raw.length>12000)throw Error('投放预览链接无效')
 let draft
 try{draft=JSON.parse(raw)}catch{throw Error('投放预览链接无效')}
 if(!draft||typeof draft!=='object')throw Error('投放预览链接无效')
 const {p,rev,type,creative,target,useBudget}=draft
 return previewAd({op:'ad',p,rev,type,creative,target,useBudget})
}
async function previewAd(payload){
 const q=await api('ads/preview',payload),p=P(q.p)
 pending={...payload,quote:q}
 modal('核对推广订单',round.adPreview(q,p)+
  (q.available<q.n?hint('余额不足。'):'')+
  row((q.available>=q.n?btn('placead','确认付款','purple'):'')+btn('bookslot:'+q.type,'返回修改'),'wraprow'),true)
}
async function submitForm(f,a){
 const [op,j]=f.dataset.form.split(':')
 if(guestMode){loginRequired(({feedback:'提交反馈',pitch:'提交推广语',lead:'提交应用机会',cinemaEdit:'编辑影院内容',ad:'投放广告'}[op]||'此操作'));return}
 if(op.startsWith('cinema'))return cinemaUI.submit(op,a)
 switch(op){
 // 通用产品反馈（表单 data-form="feedback"，无项目 id）。项目体验反馈为 feedback:<pid>，走下方 onProject 分支。
 case 'feedback':if(!j){
  const files=Array.from($('#feedback-images')?.files||[])
  if(files.length>5)throw Error('反馈图片最多 5 张')
  const attachments=[]
  for(const file of files){
   if(file.size>db.promotions.mediaLimits.image||!['image/png','image/jpeg','image/webp'].includes(file.type))throw Error('图片需为 PNG、JPEG 或 WebP，且每张不超过 5 MB')
   const key=crypto.randomUUID(),q=new URLSearchParams({kind:'image',purpose:'feedback',title:file.name.slice(0,60),key})
   const res=await fetch('/api/media/upload?'+q,{method:'POST',headers:{'Content-Type':'application/octet-stream'},body:file}),out=await res.json()
   if(!res.ok)throw Error(out.error||'反馈图片上传失败')
   attachments.push(out.id)
  }
  let objectType='',objectId='',m=feedbackFrom.match(/^#live\/project\/(\d+)/)
  if(m){objectType='project';objectId=m[1]}
  m=feedbackFrom.match(/^#live\/cinema\/([a-f0-9-]+)/);if(m){objectType='cinema';objectId=m[1]}
  m=feedbackFrom.match(/^#live\/(project-draft|cinema-edit)\/([a-f0-9-]+)/);if(m){objectType=m[1];objectId=m[2]}
  await api('feedback',{category:a.category,text:a.text,attachments,page:feedbackFrom,objectType,objectId,key:crypto.randomUUID()})
  feedbackFiles=[];feedbackRows=(await api('feedback')).items||[];render();toast('反馈已提交');return
 }
 case 'feedback':return onProject(op,a)
 case 'feedbackAdmin':{
  const id=j,r=await api('feedback/'+id,{status:a.status,publicNote:a.publicNote||'',internalNote:a.internalNote||''})
  feedbackRows=(await api('feedback')).items||[];box.close();render();toast('处理结果已保存');return r
 }
 case 'projectDraft':{
  let cover=a.projectCover||projectDraft.body?.showcase?.cover||null
  if(a.coverFile?.size){
   const file=a.coverFile,limits=db.promotions.mediaLimits
   if(file.size>limits.image||!['image/png','image/jpeg','image/webp'].includes(file.type))throw Error('封面请使用限额内 PNG、JPEG 或 WebP 图片')
   const key=crypto.randomUUID(),q=new URLSearchParams({kind:'image',title:file.name.slice(0,60),key})
   const response=await fetch('/api/media/upload?'+q,{method:'POST',headers:{'Content-Type':'application/octet-stream'},body:file}),media=await response.json()
   if(!response.ok)throw Error(media.error)
   projectDraftMedia=[media,...projectDraftMedia.filter(x=>x.id!==media.id)];cover=media.id
  }
  const pages=Array.from({length:5},(_,i)=>({title:a['pageTitle'+i]?.trim(),url:a['pageUrl'+i]?.trim(),type:a['pageType'+i]||undefined})).filter(p=>p.title||p.url)
  if(pages.some(p=>!p.title||!p.url))throw Error('宣传链接的名称和 URL 需要成对填写')
  const data={name:a.name,version:a.version,aud:a.aud,tag:a.tag,desc:a.desc,s:+a.s,c:+a.c,facet:a.facet||'',f:1,url:a.url||'',repo:a.repo||'',tools:a.tools||'',model:a.model||'',duration:a.duration||'',change:a.change||'',p:projectDraft.body?.p,rev:projectDraft.body?.rev,editRev:projectDraft.body?.editRev,showcase:{...(projectDraft.body?.showcase||{}),cover,pages}}
  if(+a.s===2){data.target=+a.target;data.promise=a.promise}
  projectLinkRows=pages
  const saved=await api('action',{op:'projectDraftSave',id:a.id,rev:+a.rev,data,key:crypto.randomUUID()})
  if(a.publish){const result=await api('action',{op:'projectDraftPublish',id:a.id,rev:saved.rev,key:crypto.randomUUID()});await sync();go('project',result.p);toast('项目已发布');return}
  projectDraft=await api('project-drafts/'+a.id);render();toast('项目草稿已保存');return
 }
 case 'mediaupload':return uploadFile(a)
 case 'showcase':{
  readMediaEditor()
  const editor=$('#box form[data-form="showcase"]'),coverFile=editor?.querySelector('[name="coverFile"]')?.files?.[0]
  if(coverFile)mediaDraft.cover=(await uploadShowcaseAsset(coverFile,P(mediaProjectId||pid).name+' 封面')).id
  for(const key of ['images','videos']){
   const groupItems=mediaDraft[key]||[],existing=Array.from(editor?.querySelector('[name="add'+key+'"]')?.selectedOptions||[]).map(option=>option.value),files=Array.from(editor?.querySelector('[name="new'+key+'"]')?.files||[])
   const uniqueExisting=existing.filter(id=>id&&!groupItems.some(item=>item.id===id))
   if(groupItems.length+uniqueExisting.length+files.length>db.promotions.showcaseLimits[key])throw Error(key==='images'?'图片数量已达上限':'视频数量已达上限')
   for(const id of uniqueExisting){const item=mediaItems.find(value=>value.id===id);if(!item)throw Error('所选素材不存在');groupItems.push({title:item.title,id:item.id})}
   for(const file of files){const item=await uploadShowcaseAsset(file,file.name);groupItems.push({title:item.title,id:item.id})}
   mediaDraft[key]=groupItems
  }
  const target=mediaProjectId||pid,payload={op,p:target,rev:mediaRev,editRev:mediaEditRev,showcase:mediaDraft}
  return transact(payload,()=>page==='publish'?render():go('project',target),'项目宣传资料已保存')
 }
 case 'login':{await api('login',a);if(loginEntry){loginEntry=false;history.back();setTimeout(()=>{if(page==='login'&&!leavingLogin)boot().catch(bootError)},800);return}return boot()}
 case 'reset-password-complete':{
  if(a.password!==a.again)throw Error('两次输入的密码不同')
  await api('password-reset/complete',{email:a.email,code:a.code,password:a.password})
  loginPage(false);toast('密码已设置，请使用新密码登录');return
 }
 case 'password':if(a.password!==a.again)throw Error('两次输入的密码不同');await api('password',a);box.close();return boot()
 case 'users':{const r=await api('users',a);await sync();admin();toast('新建 '+r.added.length+' 个账号');return}
 case 'relocate':case 'rent':{
  const pos=+(a.pos??j)
  return transact({...a,op:'rent',pos},()=>{at=pos;stand=nodes[pos];lastStreet=pos>>2;focusStreet=lastStreet;set(locKey(),at);go('my')},'开张大吉！')
 }
 case 'profile':case 'edit':return transact({op,...a})
 case 'feedback':case 'pitch':case 'lead':case 'invite':case 'progress':return onProject(op,op==='progress'?{...a,id:+j}:a)
 case 'publish':{
  const prev=P(draft.id),save=!!prev&&a.intent!=='version'
  if(save)a.version=prev.version
  if(prev&&!save&&a.version===prev.version)throw Error('发布新版请填写新的版本号')
  delete a.intent
  pending={...a,...(draft.importShowcase!==undefined?{showcase:draft.importShowcase}:{}),op,f:draft.f??1,p:draft.id??null,rev:draft.rev,editRev:draft.editRev??0,save}
  const filterLabel=a.facet?(db.projectFilters||[]).find(item=>item.id===a.facet)?.label||'未知方向':'自动识别'
  const summary=badge(stages[+a.s])+para(a.name+' · '+a.version)+para('项目类型（筛选方向）：'+filterLabel)+para(a.tag)+para(a.aud+' · '+a.desc)+para(a.url||a.promise||'')+
   (prev?hint('更新 #'+prev.id+' · '+esc(prev.version)+' → '+esc(a.version)+'，保留反馈与分成'):'')+
   (a.s==='2'?para(db.rules.众筹):'')+
   (pending.showcase?para(JSON.stringify(pending.showcase,null,2)):'')
  modal('核对上架资料',summary+row(btn('publishok',save?'确认保存资料':prev?'确认发布新版':'确认上架','purple')+
   btn('close','返回'),'wraprow'))

  return
 }
 case 'json':{
  const obj=JSON.parse(a.data)
  if(obj?.操作==='更新'&&obj.项目编号==null)throw Error('更新必须提供项目编号')
  if(!obj||obj.项目阶段&&!stages.includes(obj.项目阶段)||obj.项目分类&&!cats.includes(obj.项目分类))throw Error('请核对阶段和项目分类')
  importJson(obj);return
 }
 case 'ad':{
  const p=P(a.p),targetIndex=a.target.startsWith('page-')?+a.target.split('-')[1]:-1
  const target=targetIndex>=0?{kind:'page',url:p.showcase.pages[targetIndex].url}:a.target==='project-url'?{kind:'page',url:p.url}:a.target==='project-repo'?{kind:'page',url:p.repo}:{kind:a.target}
  const payload={op,p:p.id,rev:p.rev,type:+a.type,creative:round.adContent(p,a.creative,a.copy),target,useBudget:a.account==='1'}
  return previewAd(payload)
 }
 case 'grant':{
  const p=['read','ledger'].includes(a.op)?null:P(a.p)
  if(['support','feedback'].includes(a.op)&&!p)throw Error('请选择项目')
  pending={op:a.op,p:p?.id??null,rev:p?.rev,v:+a.v}
  confirmBox('确认委托',para(actionName[a.op]+' · '+(p?'#'+p.id+' '+p.name+' / '+p.version:['read','ledger'].includes(a.op)?'只读查询':'新建项目')+(a.op==='support'?' · 扣除 '+a.v+' 币':''))+hint('此凭证可读取街区资料。签发后 30 分钟内有效。'),'issue','签发凭证');return
 }
 }
}
async function safe(fn){
 if(locked)return
 locked=true
 try{await fn()}catch(e){fail(e.message)}finally{locked=false}
}
function syncGrantTree(onlyModule){
 for(const parent of $$('[data-module-check]')){const moduleId=parent.dataset.moduleCheck;if(onlyModule&&moduleId!==onlyModule)continue;const items=$$('[name="grantScope"]').filter(input=>input.dataset.moduleAction===moduleId),checked=items.filter(input=>input.checked).length;parent.checked=items.length>0&&checked===items.length;parent.indeterminate=checked>0&&checked<items.length;parent.setAttribute('aria-checked',parent.indeterminate?'mixed':String(parent.checked));const count=$('[data-module-count="'+moduleId+'"]');if(count)count.textContent=checked+' / '+items.length+' 项'}
 for(const parent of $$('[data-object-all]')){const key=parent.dataset.objectAll,items=$$('[name="'+(key==='projects'?'projectIds':'cinemaIds')+'"]'),checked=items.filter(input=>input.checked).length;parent.checked=items.length>0&&checked===items.length;parent.indeterminate=checked>0&&checked<items.length;parent.setAttribute('aria-checked',parent.indeterminate?'mixed':String(parent.checked));const count=$('[data-object-count="'+key+'"]');if(count)count.textContent=checked+' / '+items.length+' 项'}
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-act]');if(b)safe(()=>act(b.dataset.act,b));else{const a=e.target.closest('[data-live-link]');if(a&&!e.metaKey&&!e.ctrlKey&&!e.shiftKey&&!e.altKey){e.preventDefault();const [,dest,id]=a.hash.split('/');go(dest,+id||0)}}})
document.addEventListener('input',e=>{const counter=$('[data-counter="'+e.target.name+'"]');if(counter)counter.textContent=e.target.value.length+' / '+e.target.maxLength;const creatorCount=$('[data-creator-count]');if(creatorCount&&e.target.matches('[data-creator-bio]'))creatorCount.textContent=e.target.value.length+' / 120'})
document.addEventListener('submit',e=>{e.preventDefault();safe(async()=>{failedForm=e.target;try{await submitForm(e.target,Object.fromEntries(new FormData(e.target,e.submitter)))}catch(error){fail(error.message)}finally{failedForm=null}})})
document.addEventListener('input',e=>{
 if(e.target.id==='search'){query=e.target.value;$('#results').innerHTML=result()}
 if(e.target.name==='copy'&&e.target.closest('form[data-form="ad"]'))$('#creative-preview').innerHTML=round.creative({kind:'copy',text:e.target.value},P(adProject),true)
 if(e.target.name==='rules')for(const el of $$('.ruleitem'))el.hidden=!el.textContent.includes(e.target.value.trim())
 if(e.target.name==='projectSearch'||e.target.name==='cinemaSearch'){
  const query=e.target.value.toLocaleLowerCase(),list=e.target.closest('.grant-object-picker')?.querySelectorAll('.grant-object')||[]
  for(const item of list)item.hidden=!item.textContent.toLocaleLowerCase().includes(query)
 }
})
document.addEventListener('change',async e=>{
 if(e.target.matches('[data-creator-public]'))e.target.closest('.rc-toggle').setAttribute('aria-checked',e.target.checked)
 const t=e.target
 if(page==='agent'&&(t.matches('[name="grantScope"]')||t.matches('[data-module-check]'))){
  const moduleId=t.dataset.moduleAction||t.dataset.moduleCheck,items=$$('[name="grantScope"]').filter(input=>input.dataset.moduleAction===moduleId)
  if(t.matches('[data-module-check]'))items.forEach(input=>input.checked=t.checked)
  const checked=items.filter(input=>input.checked).length,parent=$('[data-module-check="'+moduleId+'"]')
  if(parent){parent.checked=checked===items.length;parent.indeterminate=checked>0&&checked<items.length;parent.setAttribute('aria-checked',parent.indeterminate?'mixed':String(parent.checked))}
  const count=$('[data-module-count="'+moduleId+'"]');if(count)count.textContent=checked+' / '+items.length+' 项'
 }
 if(page==='agent'&&t.matches('[data-object-all]')){const key=t.dataset.objectAll,items=$$('[name="'+(key==='projects'?'projectIds':'cinemaIds')+'"]');items.forEach(input=>input.checked=t.checked);syncGrantTree();return}
 if(page==='agent'&&(t.matches('[name="projectIds"]')||t.matches('[name="cinemaIds"]'))){syncGrantTree();return}
 if((t.name==='projectsRange'||t.name==='cinemaRange')&&page==='agent'){
  const key=t.name.startsWith('projects')?'projects':'cinema',picker=$('.grant-object-picker[data-picker="'+key+'"]')
  if(picker)picker.style.display=t.value==='selected'?'block':'none'
 }
 if(t.id==='feedback-images'){
  const files=Array.from(t.files||[])
  if(files.length>5||files.some(f=>f.size>db.promotions.mediaLimits.image||!['image/png','image/jpeg','image/webp'].includes(f.type))){t.value='';feedbackFiles=[];fail('最多 5 张 PNG、JPEG 或 WebP 图片，每张不超过 5 MB');return}
  feedbackFiles=files
  const preview=$('#feedback-file-preview');if(preview)preview.innerHTML=files.map(f=>'<span>'+esc(f.name)+' · '+Math.ceil(f.size/1024)+' KB</span>').join('')
 }
 if(t.name==='ledgerType'){ledgerType=t.value;render();$('select[name=ledgerType]')?.focus()}
 if(t.name==='stagefilter'){filter=+t.value;$('#results').innerHTML=result()}
 if(t.name==='s')special()
 if(t.id==='userscsv'&&t.files[0])$('#box textarea').value=await t.files[0].text()
 if(t.id==='file'&&t.files[0])$('#box textarea').value=await t.files[0].text()
 const adForm=t.closest('form[data-form="ad"]')
 if(adForm&&t.name==='p'){adProject=+t.value;showAdBooking()}
 if(adForm&&t.name==='creative'){
  const p=P(adProject),choice=round.adContent(p,t.value,adForm.elements.copy.value)
  $('#ad-copy').hidden=choice.kind!=='copy'
  const values=p.showcase[choice.kind==='page'?'pages':choice.kind==='image'?'images':'videos']
  const item=choice.kind==='page'?values.find(x=>x.url===choice.url):values.find(x=>x.id===choice.id)
  $('#creative-preview').innerHTML=round.creative({...choice,...item},p,true)
 }
})
setInterval(async()=>{
 if(guestMode||locked||document.hidden||moving||box.open||!['home','market','shop','news','bank','screen'].includes(page)||document.activeElement.matches('input,select,textarea,button'))return
 const v=db?.rev
 try{
  const d=await api('state')
  if(db?.rev===v&&!locked&&!moving&&!box.open&&['home','market','shop','news','bank','screen'].includes(page)&&(d.rev!==v||['screen','home','news','market'].includes(page)&&currentAdSignature(d.orders)!==renderedAds)&&!d.reset&&!document.activeElement.matches('input,select,textarea,button')){load(d);render()}
 }catch{}
},12000)
setInterval(()=>{
 if(page!=='market'||marketPaused||document.hidden||box.open||Date.now()<marketAdvanceAt)return
 const carousel=$('.market-ad-carousel')
 if(carousel&&!carousel.contains(document.activeElement)&&!carousel.matches(':hover'))moveMarketAd(1)
},1000)
setInterval(()=>{if(page==='news'&&!pitchPaused&&!document.hidden&&!$('#pitch-quote')?.contains(document.activeElement))nextPitch()},8500)
setInterval(async()=>{
 if(guestMode||page!=='cinema'||locked||document.hidden||box.open)return
 try{const d=await api('state');if(page==='cinema'&&!locked&&!d.reset&&d.rev!==db.rev){load(d);cinemaUI.refreshData()}}catch{}
},15000)
boot().catch(bootError)
