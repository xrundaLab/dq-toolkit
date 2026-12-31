// Offline contract test: real Chrome + local Chat Completions fixture + mock Atlas.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createApp} from '../server.mjs';
import {fixture,choose} from '../test/model-fixture.mjs';
const {chromium}=createRequire(import.meta.url)('playwright-core');

for(const width of [1440,390])test(`model UI ${width}`,async t=>{
 const {model,requests}=await fixture(t,[{content:'本地契约测试回复'},choose('list_partners'),
  choose('partner_detail',{partner:'示例伙伴 A'}),choose('prepare_followup',{title:'核对需求'}),choose('my_followups')]);
 const passwords={dq:'local-fixture-one',colleague:'local-fixture-two'};
 const app=createApp({model,passwords});
 await new Promise(r=>app.listen(0,'127.0.0.1',r));t.after(()=>app.close());
 const browser=await chromium.launch({channel:'chrome'});t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width,height:width===390?844:900}});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(4500);
 await page.goto('http://127.0.0.1:'+app.address().port);
 await page.fill('#loginPassword',passwords.dq);await page.click('#loginForm button');
 await page.getByText('模型 · 受控工具').waitFor();
 assert.deepEqual((await page.context().cookies()).map(c=>c.name),['wb_v02_session']);
 async function send(text,selector){
  await page.fill('#sendForm textarea',text);await page.click('#sendForm [type=submit]');
  await page.locator(selector).first().waitFor();
 }
 await send('你好','.reply-copy:has-text("本地契约测试回复")');
 await send('看看名单','.result-table');
 await send('展开示例伙伴 A','.previewpane .timeline-mini');
 await send('帮我拟一下下一步','[data-field=text]');
 assert.equal(await page.inputValue('[data-field=text]'),'核对需求');
 await page.click('[data-do^="confirmDraft:"]');await page.locator('.draft-result').getByText('模拟任务已创建').waitFor();
 assert.equal(await page.locator('#toast').textContent(),'模拟任务已创建');
 await send('我接下来还有哪些事','.result-table:has-text("核对需求")');
 await page.locator('.result-table:has-text("核对需求") [data-do="atlasDetail:a"]').click();
 await page.locator('[data-do=backChat]').click();
 assert.equal(await page.locator('.result-table').count(),2);
 assert.equal(requests.length,5);assert.deepEqual(errors,[]);
});
