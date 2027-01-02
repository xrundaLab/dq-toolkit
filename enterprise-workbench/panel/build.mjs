import {readFileSync,writeFileSync,copyFileSync,mkdirSync} from 'node:fs';
const url=f=>new URL(f,import.meta.url),read=f=>readFileSync(url(f),'utf8');
const source=read('panel.js').replace('/* actions */',()=>['actions.mjs','preferences.mjs','shortcuts.mjs','contributions.mjs','native-tasks.mjs','../insight-probe/sample.mjs','suggestions.mjs'].map(f=>read(f).replace(/^export /gm,'')).join('\n'))
 .replace('/* data */null',()=>JSON.stringify(JSON.parse(read('demo.json'))))
 .replace("/* theme */''",()=>JSON.stringify(read('panel.css')));
writeFileSync(url('client.js'),source);
mkdirSync(url('shared'),{recursive:true});
copyFileSync(url('../date.mjs'),url('shared/date.mjs'));
copyFileSync(url('../insight-probe/sample.mjs'),url('shared/sample.mjs'));
