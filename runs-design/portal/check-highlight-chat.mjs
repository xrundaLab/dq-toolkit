import {createRequire} from 'node:module';
const {chromium,expect}=createRequire(new URL('../runs-design/package.json',import.meta.url))('@playwright/test');
const b=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
const origin=process.env.RUNS_PREVIEW_ORIGIN||'http://127.0.0.1:18743';
try{
 const p=await b.newPage();
 await p.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
 await p.goto(origin+'/x/~demos/code-highlighter-demo-basic/',{waitUntil:'networkidle'});
 const html=p.locator('code').filter({hasText:'Hello World'}).first();
 await expect(html).toBeVisible();
 expect(await html.locator('span').count()).toBeGreaterThan(2);
 console.log(JSON.stringify({feature:'X HTML syntax highlighting',state:'pass',tokens:await html.locator('span').count()}));
 await p.goto(origin+'/pro-patterns/chatbot/',{waitUntil:'networkidle'});
 const box=p.getByPlaceholder('输入消息，按 Enter 发送...');
 await box.fill('本地验收');
 const mock=p.waitForResponse(r=>r.url().endsWith('/pro-patterns/api/chat-preview')&&r.status()===200);
 await box.press('Enter');
 await mock;
 await expect(p.getByText(/这是润思本地预览/)).toBeVisible();
 console.log(JSON.stringify({feature:'Pro local chat fixture',state:'pass'}));
} finally {await b.close();}
