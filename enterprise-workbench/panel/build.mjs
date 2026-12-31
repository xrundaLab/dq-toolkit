import {readFileSync,writeFileSync,copyFileSync,mkdirSync} from 'node:fs';
const url=f=>new URL(f,import.meta.url),read=f=>readFileSync(url(f),'utf8');
const source=read('panel.js').replace('/* actions */',()=>read('actions.mjs').replace(/^export /gm,''))
 .replace('/* data */null',()=>JSON.stringify(JSON.parse(read('demo.json'))))
 .replace("/* theme */''",()=>JSON.stringify(read('panel.css')));
writeFileSync(url('client.js'),source);
mkdirSync(url('shared'),{recursive:true});
for(const file of ['tools.mjs','date.mjs'])copyFileSync(url('../'+file),url('shared/'+file));
