import {createRequire} from 'node:module';
const {chromium}=createRequire(new URL('../runs-design/package.json',import.meta.url))('@playwright/test');
const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
const origin='http://127.0.0.1:18743';
const paths=[
 '/antd/~demos/table-demo-ajax/',
 '/antd/~demos/list-demo-infinite-load/',
 '/x/x-sdks/demos/x-chat/async-default-messages/',
 '/x/x-sdks/demos/x-conversations/async-default-messages/',
 '/x/x-sdks/demos/x-conversations/session-key/',
 '/pro-patterns/dashboard/monitor/',
 '/pro-patterns/chatbot/',
];
try {
 for (const path of paths) {
   const page=await browser.newPage();
   const blocked=new Map(),errors=[];
   await page.route('**/*',route=>{
      const request=route.request();
      const url=new URL(request.url());
      if(url.origin===origin)return route.continue();
      if(url.protocol==='https:')blocked.set(url.host+url.pathname,request.resourceType());
      return route.abort();
   });
   page.on('pageerror',e=>errors.push(e.message));
   try {
     const response=await page.goto(origin+path,{waitUntil:'networkidle',timeout:20000});
     console.log(JSON.stringify({path,status:response.status(),blocked:[...blocked],errors}));
   }catch(e){console.log(JSON.stringify({path,blocked:[...blocked],errors:[...errors,e.message]}));}
   await page.close();
 }
} finally {await browser.close();}
