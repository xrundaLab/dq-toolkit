// Public web launchers are product configuration, never user-provided credentials.
export const webApps=[{id:'mall',label:'银河Mall',url:'https://kikisunny-galaxy.labs.xrunda.com/'}];
export function webHref(value){
 try{
  const u=new URL(value);
  if(u.protocol==='https:'&&!u.username&&!u.password&&!u.search&&!u.hash)return u.href;
 }catch{}
 return null;
}
export function parseGroups(groups){
 const seen=new Set();
 if(!Array.isArray(groups)||!groups.length||groups.length>20)throw Error('groups');
 return groups.map(({name,refs})=>{
  if(typeof name!=='string'||!name.trim()||name.length>32||!Array.isArray(refs)||refs.length>100)throw Error('group');
  return {name:name.trim(),refs:refs.map(ref=>{
   if(typeof ref!=='string'||! /^(app|task|web):[^\s]{1,180}$/.test(ref)||seen.has(ref))throw Error('reference');
   seen.add(ref);return ref;
  })};
 });
}
