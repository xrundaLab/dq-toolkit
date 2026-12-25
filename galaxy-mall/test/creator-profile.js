import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {DatabaseSync} from 'node:sqlite'
import {game,start,newUser,migrateCreator,publicCreator,monday,week} from '../game.js'
import {permissionCatalog} from '../permissions.js'

// Issue #37：创作者资料持久化。世界数据保存在 world.json 的 people[]，默认不公开。
const now=monday(week(Date.now()))+3600000
function world(){
 const d=start();d.people.push({...newUser(1,'甲',week(now)),avatar:0},{...newUser(2,'乙',week(now)),avatar:0});return d
}
const creator=(d,uid,payload,agent=false)=>game(d,uid,now,()=>{},agent).write('creatorProfile',payload)

test('旧库 people[] 缺少创作者字段时惰性补齐默认值，且仅首次变更',()=>{
 const d=world();for(const u of d.people){delete u.bio;delete u.creatorPublic;delete u.links;delete u.creatorUpdatedAt}
 const before=JSON.stringify(d)
 assert.equal(migrateCreator(d),true,'首次迁移应报告变更')
 assert.equal(migrateCreator(d),false,'再次迁移应为空操作')
 for(const u of d.people){assert.equal(u.bio,'');assert.equal(u.creatorPublic,false);assert.deepEqual(u.links,[]);assert.equal(u.creatorUpdatedAt,0)}
 assert.notEqual(JSON.stringify(d),before)
})

test('新账号默认不公开、无链接；公开投影为 null',()=>{
 const u=newUser(3,'丙',week(now))
 assert.equal(u.creatorPublic,false);assert.deepEqual(u.links,[]);assert.equal(u.bio,'')
 assert.equal(publicCreator(u),null)
})

test('本人写入：校验条数、名称、URL 协议与长度；保留顺序与逐条公开；写入更新时间',()=>{
 const d=world()
 assert.throws(()=>creator(d,1,{public:true,bio:'',links:[{name:'a',url:'javascript:alert(1)',public:true}]}),/网页链接/)
 assert.throws(()=>creator(d,1,{public:true,bio:'',links:Array.from({length:6},(_,i)=>({name:'l'+i,url:'https://x'+i+'.dev',public:true}))}),/最多 5 条/)
 assert.throws(()=>creator(d,1,{public:'yes',bio:'',links:[]}),/公开状态/)
 assert.throws(()=>creator(d,1,{public:true,bio:'x'.repeat(121),links:[]}),/最长 120/)
 assert.throws(()=>creator(d,1,{public:true,bio:'',links:[{name:'',url:'https://x.dev',public:true}]}),/主页名称/)
 const r=creator(d,1,{public:true,bio:'  做创意工具  ',links:[{name:'GitHub',url:'https://github.com/me',public:true},{name:'私人笔记',url:'https://notes.example.com',public:false},{name:'作品集',url:'http://portfolio.example.com',public:true}]})
 const me=d.people.find(u=>u.id===1)
 assert.equal(me.bio,'做创意工具');assert.equal(me.links.length,3);assert.equal(me.links[1].name,'私人笔记')
 assert.ok(me.creatorUpdatedAt>0);assert.equal(r.creator.links[1].public,false)
})

test('公开投影白名单：仅整体公开且单条公开的链接，不含 public 标记与其他字段',()=>{
 const d=world();creator(d,1,{public:true,bio:'简介',links:[{name:'A',url:'https://a.dev',public:true},{name:'B',url:'https://b.dev',public:false}]})
 const pub=publicCreator(d.people.find(u=>u.id===1))
 assert.deepEqual(pub,{bio:'简介',links:[{name:'A',url:'https://a.dev/'}]})
 assert.ok(!('public' in pub.links[0]));assert.ok(!('email' in pub));assert.ok(!('cash' in pub))
})

test('整体关闭后：公开投影为 null，state 中他者视角为 null，本人仍可见完整资料',()=>{
 const d=world();creator(d,1,{public:true,bio:'x',links:[{name:'A',url:'https://a.dev',public:true}]})
 creator(d,1,{public:false,bio:'隐藏',links:[{name:'A',url:'https://a.dev',public:true}]})
 const u=d.people.find(x=>x.id===1)
 assert.equal(publicCreator(u),null)
 const self=game(d,1,now,()=>{}).view().self.creator
 assert.equal(self.public,false);assert.equal(self.bio,'隐藏');assert.equal(self.links.length,1)
 const other=game(d,2,now,()=>{}).view().people.find(x=>x.id===1).creator
 assert.equal(other,null)
})

test('state 中他者只能看到公开资料；本人 self.creator 含逐条公开标记',()=>{
 const d=world();creator(d,1,{public:true,bio:'简介',links:[{name:'A',url:'https://a.dev',public:true},{name:'B',url:'https://b.dev',public:false}]})
 const s2=game(d,2,now,()=>{}).view()
 assert.deepEqual(s2.people.find(x=>x.id===1).creator,{bio:'简介',links:[{name:'A',url:'https://a.dev/'}]})
 const s1=game(d,1,now,()=>{}).view()
 assert.deepEqual(s1.self.creator.links.map(l=>l.public),[true,false])
})

test('写入只能作用于本人：调用方传入的 uid/id/p 被忽略',()=>{
 const d=world();creator(d,2,{public:true,bio:'我是乙',links:[],uid:1,id:1,p:1})
 assert.equal(d.people.find(u=>u.id===1).bio,'');assert.equal(d.people.find(u=>u.id===2).bio,'我是乙')
})

test('Agent 权限：creatorProfile 映射到 profile.edit，不新增高危权限',()=>{
 const def=permissionCatalog.modules.includes('profile')
 assert.ok(def,'权限树应包含 profile 模块')
 const tree=JSON.stringify(permissionCatalog.tree)
 assert.ok(tree.includes('"edit"'),'profile 模块应含 edit 动作')
 assert.ok(!tree.includes('"creatorProfile"'),'不新增独立高危动作')
})

// PR #39 WorkBuddy 验收缺陷回归
test('D2：游客公开接口与登录居民 he者视角的公开资料一致（统一白名单投影）',()=>{
 const d=world();creator(d,1,{public:true,bio:'公开简介',links:[{name:'Pub',url:'https://pub.dev',public:true},{name:'Priv',url:'https://priv.dev',public:false}]})
 const u=d.people.find(x=>x.id===1)
 const viaState=game(d,2,now,()=>{}).view().people.find(x=>x.id===1).creator
 assert.deepEqual(viaState,publicCreator(u),'登录居民 he者视角必须等于公开投影')
 // 公开投影不携带 public 标记：客户端必须把"出现即公开"作为唯一规则（见 app.js fromServerCreator）
 for(const l of viaState.links)assert.ok(!('public' in l))
 assert.equal(viaState.links.length,1)
})

test('D1：新增链接默认不公开（前端 creator-add 推入 public:false）',async()=>{
 const {readFile}=await import('node:fs/promises')
 const app=await readFile(new URL('../web/app.js',import.meta.url),'utf8')
 const m=app.match(/case 'creator-add':[^\n]*links\.push\(\{[^}]*\}\)/)
 assert.ok(m,'缺少 creator-add 分支')
 assert.ok(m[0].includes('public:false'),'新增链接必须默认 public:false')
 assert.ok(!m[0].includes('public:true'),'新增链接不得默认公开')
 // 服务端默认值保持 false
 const d=world();creator(d,1,{public:true,bio:'',links:[{name:'x',url:'https://x.dev'}]})
 assert.equal(d.people.find(u=>u.id===1).links[0].public,false,'服务端缺省 public 必须为 false')
})

// PR #39 第二轮验收：主页 URL 长度上限统一为 500（规格 + 前端 maxlength=500）
test('主页 URL 长度：500 字符接受、501 字符拒绝（与前端一致）',()=>{
 const d=world()
 const base='https://example.com/'
 const ok=base+'a'.repeat(500-base.length), bad=base+'b'.repeat(501-base.length)
 assert.equal(ok.length,500);assert.equal(bad.length,501)
 assert.doesNotThrow(()=>creator(d,1,{public:true,bio:'',links:[{name:'ok',url:ok,public:true}]}))
 assert.equal(d.people.find(u=>u.id===1).links[0].url.length>0,true)
 assert.throws(()=>creator(d,2,{public:true,bio:'',links:[{name:'bad',url:bad,public:true}]}),/最长 500 字符/)
 assert.equal(d.people.find(u=>u.id===2).links.length,0,'被拒绝的写入不得落库')
 // 规范化后可能追加尾部斜杠；以原始输入长度为准，不以规范化结果判定
 const noSlash='https://example.com'+'c'.repeat(500-'https://example.com'.length)
 assert.equal(noSlash.length,500);assert.doesNotThrow(()=>creator(d,2,{public:true,bio:'',links:[{name:'x',url:noSlash,public:true}]}))
})
