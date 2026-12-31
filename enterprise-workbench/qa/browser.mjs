// Run with Playwright Core installed separately; uses only a disposable local DB.
import {createApp} from '../server.mjs';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright-core');
const browser=await chromium.launch({channel:'chrome'});
console.log(browser.version());
try {for(const width of [1440,390]){
 const app=createApp();await new Promise(r=>app.listen(0,'127.0.0.1',r));
 const p=await browser.newPage({viewport:{width,height:width===390?844:900}});p.setDefaultTimeout(3500);
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 const act=a=>p.locator(`[data-do="${a}"]`).first().click(), show=s=>p.locator(s).first().waitFor(), text=t=>p.locator('#body,#loginPanel').getByText(t,{exact:false}).first().waitFor();
 async function snap(name){
  if(name==='rank'){
   await p.locator('.rank-card').evaluate(el=>el.scrollIntoView({block:'center'}));
   assert(await p.locator('.rank-scroll').evaluate(el=>el.clientHeight<240));
  }
  if(name==='home')assert(await p.locator('#dock').evaluate(el=>el.clientHeight<120));
  if(name==='timeline')assert.equal(await p.locator('.previewpane [data-do^="atlasDraft:"]').count(),0);
  await p.screenshot({path:`${width}-${name}.png`});
  const bad=await p.evaluate(()=>[...document.querySelectorAll('#body,#sidebar,#top,.messages,.chat,.page,.senderdock,.previewpane')].filter(x=>x.scrollWidth>x.clientWidth+1).map(x=>[x.className,x.scrollWidth,x.clientWidth]));
  assert.deepEqual(bad,[],name+JSON.stringify(bad));
 }
 async function login(user){await p.selectOption('#loginUser',user);await p.fill('#loginPassword','xruns-local-demo');await p.click('#loginForm button');await show('#workbench')}
 async function send(s){await p.fill('#sendForm textarea',s);await p.click('#sendForm [type=submit]');await text(s)}
 try{
 await p.goto('http://127.0.0.1:'+app.address().port);await show('#loginPanel');await p.fill('#loginPassword','wrong');await p.click('#loginForm button');await text('账号或密码不正确');await login('dq');
 const [cookie]=await p.context().cookies();assert(cookie.httpOnly&&cookie.sameSite==='Strict');
 for(const t of ['团队人数','团队日报','快捷功能','我的待办','使用排行'])await text(t);
 await snap('home');await act('rank:github');await text('7 个 PR');await snap('rank');
 await act('go:catalog');await p.fill('#appSearch','无匹配应用');await text('没有匹配');await p.fill('#appSearch','星图');await act('app:crm');await show('.current-app');await act('fav:crm');await show('#sidebar .nav:not(.current-app) [data-do="app:crm"]');assert.equal(await p.locator('#sidebar [data-do="app:crm"]').count(),1);await act('fav:crm');await show('.current-app');await act('go:home');
 await send('你好，请介绍一下自己');await text('当前模型未配置');await act('new');await send('提醒我整理资料');await p.locator('[data-do^="cancelDraft:"]').click();await text('已取消');await send('提醒我处理邮件');await p.locator('[data-do^="confirmDraft:"]').click();await text('已保存');
 await act('go:home');await send('最近有哪些值得跟进的客户？');await show('.result-table');const id=await p.evaluate(()=>activeTask().id);await snap('list');await act('atlasInChat:a');await show('.previewpane');await snap('timeline');await act('atlasDetail:a');await show('.atlas-host');await act('backChat');assert.equal(await p.evaluate(()=>activeTask().id),id);await act('closePanel');await act('atlasDraft:a');await p.fill('[data-field=text]','核对示例需求');await p.fill('[data-field=due]','2027-01-05');await snap('draft');
  const confirm=p.locator('[data-do^="confirmDraft:"]');
  await p.fill('[data-field=text]','');await confirm.click();await show('.draft-error');
  await p.fill('[data-field=text]','核对示例需求');await confirm.click();await text('模拟任务已创建');
  assert.equal(await p.locator('[data-draft] input,[data-draft] textarea').count(),0);await snap('result');
  await act('go:home');await p.selectOption('#workbench','personal');await show('#personalArea');
  await act('learningFilter');assert.equal(await p.locator('.personal-todo-row').count(),1);await act('learningFilter');
  await act('ptsource:app');await act('atlasDetail:a');await p.locator('[data-do^="completeAtlas:"]').click();await text('已完成');await act('go:home');await act('ptsource:task');await text('处理邮件');await act('learnAdd');assert.equal(await p.inputValue('#personalArea'),'learning');await p.fill('#todoText','研读产品设计基线');await p.fill('#personalDue','2027-01-04');await act('addTodo');const item=p.getByRole('checkbox',{name:'研读产品设计基线'});await item.check();await act('ptstatus:done');await item.waitFor();await item.uncheck();await act('ptstatus:all');await item.waitFor();await p.reload();await item.waitFor();await snap('personal');
 await p.locator('.personal-todo-row').filter({has:item}).getByText('取消').click();await p.locator('[data-do^="removeConfirmed:"]').click();await item.waitFor({state:'detached'});await act('personalFiles');await text('我的产品研究');await snap('resources');await act('go:home');await p.fill('#sendForm textarea','未发送内容');await act('logout');await login('colleague');assert.equal(await p.inputValue('#sendForm textarea'),'');await text('当前分类暂无待办');assert.equal(await p.locator('[data-do^="task:"]').count(),0);assert.deepEqual(errors,[]);console.log(width,'OK');
 }catch(e){console.error(errors);await p.screenshot({path:'failure.png'});throw e}finally{await p.close();app.close()}
}}finally{await browser.close()}
