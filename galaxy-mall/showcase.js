import {check,link,str} from './game.js'

export const showcaseLimits={pages:5,videos:3,images:9}
export const emptyShowcase={pages:[],videos:[],images:[]}
export function projectShowcase(p){
 if(p.showcase)return p.showcase
 const legacy=p.promoUrl||p.introUrl||p.promo||p.宣传页
 let url=''
 if(typeof legacy==='string'){try{url=link(legacy)}catch{}}
 return {...emptyShowcase,pages:url?[{title:'项目介绍',url}]:[]}
}
export function validateShowcase(input,findMedia){
 check(input&&typeof input==='object'&&!Array.isArray(input),'请填写宣传资料')
 for(const [key,n] of Object.entries(showcaseLimits)){
  check(Array.isArray(input[key])&&input[key].length<=n,'宣传资料数量超限')
 }
 const pages=input.pages.map(x=>{
  check(x&&typeof x==='object','无效的介绍网页')
  const url=link(x.url);check(url,'请填写介绍网页地址')
  const value={title:str(x.title,60),url}
  if(x.type!=null&&x.type!==''){
   const type=str(x.type,20)
   check(['项目','官网','Demo','案例','报告','文档','其他'].includes(type),'无效链接类型')
   value.type=type
  }
  return value
 })
 function entries(items,kind){
  check(new Set(items.map(x=>x?.id)).size===items.length,'同类素材不能重复')
  return items.map(x=>{
   check(x&&findMedia(x.id)?.kind===kind,'素材不存在、格式不符或无权使用',403)
   const value={id:x.id,title:str(x.title??'',60,false)}
   if(kind==='video'&&x.poster){
    check(findMedia(x.poster)?.kind==='image','视频封面不可用',403)
    value.poster=x.poster
   }
   return value
  })
 }
 const result={pages,videos:entries(input.videos,'video'),images:entries(input.images,'image')}
 if(input.cover!=null&&input.cover!==''){
  check(findMedia(input.cover)?.kind==='image','项目封面不可用或无权使用',403)
  result.cover=input.cover
 }
 return result
}
export function showcaseUses(p,id){
 const {cover,images,videos}=projectShowcase(p)
 return cover===id||images.some(x=>x.id===id)||videos.some(x=>x.id===id||x.poster===id)
}
