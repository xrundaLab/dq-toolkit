import {readFileSync,writeFileSync,mkdirSync,copyFileSync} from 'node:fs';
const path=name=>new URL(name,import.meta.url);
const read=name=>readFileSync(path(name),'utf8');
mkdirSync(path('shared'),{recursive:true});
for(const file of ['server.mjs','model.mjs','model-turn.mjs','date.mjs','tools.mjs','atlas.mjs'])copyFileSync(path('../'+file),path('shared/'+file));
copyFileSync(path('../host-lab/icon.svg'),path('icon.svg'));
copyFileSync(path('../host-lab/adapter.mjs'),path('adapter.mjs'));
const html=read('../public/index.html');
const css=html.split('<style>')[1].split('</style>')[0].replaceAll(':root',':host').replaceAll('100dvh','100%').replace('html,body',':host').replace('body{font:',':host{font:');
const shell=html.slice(html.indexOf('<div id="appShell"'),html.indexOf('<script src='));
const markup='<style>'+css+read('theme.css')+'</style>'+shell;
const client=read('view.js').replace('/* TRANSPORT */',()=>read('transport.mjs').replace('export async function connect','async function connect'))
 .replace("/* MARKUP */''",()=>JSON.stringify(markup)).replace('/* WORKBENCH */',()=>read('../public/app.js'));
writeFileSync(path('client.js'),client);
