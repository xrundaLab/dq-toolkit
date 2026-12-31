// Manual, local assembly only. No installation script or profile writes.
import {copyFileSync,mkdirSync} from 'node:fs';
const dest=new URL('./shared/',import.meta.url);
mkdirSync(dest,{recursive:true});
for(const file of ['date.mjs','tools.mjs','model-turn.mjs','qa/model-cases.json']){
 copyFileSync(new URL('../'+file,import.meta.url),new URL(file.split('/').at(-1),dest));
}
