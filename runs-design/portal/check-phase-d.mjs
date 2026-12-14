import {createRequire} from 'node:module';
const {chromium,expect}=createRequire(new URL('../runs-design/package.json',import.meta.url))('@playwright/test');
const b=await chromium.launch({executablePath:process.env.RUNS_DESIGN_CHROME || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : undefined)});
const origin=process.env.RUNS_PREVIEW_ORIGIN||'http://127.0.0.1:18743';
const tests=[
 ['/antd/components/layout-cn/','.ant-layout','--ant-color-primary'],
 ['/antd/components/grid-cn/','.ant-row','--ant-color-primary'],
 ['/antd/components/space-cn/','.ant-space','--ant-color-primary'],
 ['/antd/~demos/layout-demo-basic/','.ant-layout','--ant-color-primary'],
 ['/x/components/sender-cn/','.ant-sender','--ant-color-primary'],
 ['/x/~demos/sender-demo-basic/','.ant-sender','--ant-color-primary'],
 ['/mobile/~demos/button-demo1/','.adm-button','--adm-color-primary'],
 ['/pro-components/components/query-filter.html','.ant-btn','--ant-color-primary'],
 ['/pro-components/playground/pro-table.html','.ant-table','--ant-color-primary'],
 ['/pro-patterns/list/table-list/','.ant-table','--ant-color-primary'],
 ['/pro-patterns/form/basic-form/','.ant-form','--ant-color-primary'],
];
async function newPage(){
  const p=await b.newPage();
  await p.route('**/*',r=>new URL(r.request().url()).origin===new URL(origin).origin?r.continue():r.abort());
  return p;
}
try{
 const p=await newPage();
 for(const width of [1440,390]){
   await p.setViewportSize({width,height:900});
   await p.goto(origin+'/');
   await expect(p.getByRole('heading',{name:'润思设计体系'})).toBeVisible();
   await expect(p.locator('.brand-logo')).toHaveJSProperty('complete',true);
   expect(await p.locator('.brand-logo').evaluate(img=>img.naturalWidth)).toBeGreaterThan(0);
   expect(await p.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
 }
 for (const [path, selector] of [
   ['/antd/components/overview-cn/', '[data-xruns-brand]'],
   ['/x/components/overview-cn/', '[data-xruns-brand]'],
   ['/mobile/zh/components/nav-bar/', '[data-xruns-brand]'],
   ['/pro-components/components/', '[data-xruns-brand]'],
 ]) {
   await p.goto(origin+path,{waitUntil:'domcontentloaded'});
   const brand=p.locator(selector).first();
   await expect(brand).toBeVisible();
   await expect.poll(()=>brand.evaluate(node=>getComputedStyle(node,'::before').backgroundImage)).toContain('/assets/logo.svg');
 }
 await p.goto(origin+'/antd/docs/blog/v5-ood-cn/',{waitUntil:'domcontentloaded'});
 await expect(p.locator('.xruns-source-notice a')).toHaveAttribute('href','https://ant.design/docs/blog/v5-ood-cn');
 await p.goto(origin+'/catalog/?library=antd&type=component&q='+encodeURIComponent('布局'));
 await expect(p.getByRole('link',{name:/布局 Layout/})).toBeVisible();
 await p.locator('#query').fill('zz-不存在');
 await expect(p.locator('#result-count')).toHaveText('没有匹配结果');
 await p.locator('#query').fill('grid');
 await p.getByRole('link',{name:/栅格 Grid/}).click();
 await expect(p.locator('[data-runs-upstream]')).toHaveAttribute('href','https://ant.design/components/grid-cn/');
 await p.goto(origin+'/catalog/?library=x&type=standalone-demo&q=sender-demo-basic');
 await expect(p.getByRole('link',{name:'sender-demo-basic',exact:true})).toBeVisible();
 await p.getByRole('link',{name:'sender-demo-basic',exact:true}).click();
 await expect(p.locator('.ant-sender').first()).toBeVisible();
 await p.goto(origin+'/design/#foundation');
 expect(await p.locator('.rd-brand-logo').evaluate(img=>img.naturalWidth)).toBeGreaterThan(0);
 await p.goto(origin+'/markdown.html');
 expect(await p.locator('img[alt="润思 xRunS"]').evaluate(img=>img.naturalWidth)).toBeGreaterThan(0);
 await p.close();
 console.log(JSON.stringify({kind:'portal',browser:await b.version(),checks:['logo on portal, design, Markdown','390px and desktop','Chinese search and empty results','official link destination','standalone demo search','mirror logos and blog attribution']}));

 let cursor=0;
 let failures=0;
 await Promise.all(Array.from({length:3},async()=>{
   while(cursor<tests.length){
     const [path,selector,property]=tests[cursor++];
     const p=await newPage();
     const errors=[];
     p.on('pageerror',e=>errors.push(e.message));
     p.on('response',r=>{if(r.url().startsWith(origin)&&r.status()>=400)errors.push(r.status()+' '+r.url());});
     try{
       const res=await p.goto(origin+path,{waitUntil:'networkidle',timeout:20000});
       expect(res.status()).toBe(200);
       const target=p.locator(selector).first();
       await expect(target).toBeVisible();
       await expect.poll(()=>target.evaluate((e,prop)=>getComputedStyle(e).getPropertyValue(prop).trim().toLowerCase(),property)).toBe('#7040d8');
       if(errors.length) throw new Error(errors.join(' | '));
       console.log(JSON.stringify({kind:'theme',path,value:'#7040d8',status:'pass'}));
     }catch(e){
       failures++;
       console.log(JSON.stringify({kind:'theme',path,status:'fail',error:e.message,errors}));
     }finally{await p.close();}
   }
 }));
 if(failures)process.exitCode=1;
}finally{await b.close();}
