// One decision per turn. No model-supplied URLs, actors, source IDs or confirmation actions.
import {calendarDate} from './date.mjs';
const partner={type:'string',maxLength:200,description:'用户本句给出的完整伙伴名；指代当前伙伴时省略，不猜名称或 ID。'};
function tool(name,description,properties={},required=[]){
 return {type:'function',function:{name,description,parameters:{type:'object',properties,required,additionalProperties:false}}};
}
export const tools=[
 tool('list_partners','列出本人可访问的伙伴，不做排名或推测。'),
 tool('partner_detail','查看一个伙伴的详情与跟进时间线。',{partner}),
 tool('my_followups','查询本人在星图的跟进任务及完成状态。'),
 tool('prepare_followup','仅在用户要求拟定跟进时准备本地草稿，不提交或确认。',{
  partner,title:{type:'string',minLength:1,maxLength:500},
  due:{type:'string',pattern:'^[0-9]{4}-[0-9]{2}-[0-9]{2}$',description:'仅填写用户明确给出的日期。'}
 },['title'])
];

export function parseCall(calls){
 const invalid=()=>{throw new Error('Invalid tool call')};
 if(!Array.isArray(calls)||calls.length!==1||calls[0]?.type!=='function')invalid();
 const fn=calls[0].function,schema=tools.find(t=>t.function.name===fn?.name)?.function.parameters;
 if(!schema||typeof fn.arguments!=='string'||fn.arguments.length>4096)invalid();
 const args=JSON.parse(fn.arguments);
 if(!args||typeof args!=='object'||Array.isArray(args)||schema.required.some(k=>!Object.hasOwn(args,k)))invalid();
 for(const [key,value] of Object.entries(args)){
  if(!Object.hasOwn(schema.properties,key)||typeof value!=='string')invalid();
  const rule=schema.properties[key];
  if(!value.trim()||value.length>rule.maxLength||(rule.pattern&&!new RegExp(rule.pattern).test(value)))invalid();
  args[key]=value.trim();
 }
 if(args.due&&!calendarDate(args.due))invalid();
 return {name:fn.name,args};
}

export function dispatch(call,source,t,v){
 const {name,args}=call;
 v.tool=name;
 if(source.error){t.partner=null;t.panel=null;v.text='伙伴星图当前'+source.status+'，未执行工具。';return}
 if(name==='list_partners'||name==='my_followups'){
  t.partner=null;t.panel=null;
  v.kind=name==='list_partners'?'list':'followups';return;
 }
 if(name!=='partner_detail'&&name!=='prepare_followup')throw Error('Unsupported tool');
 // Resolve only within this session's authorized view, never by guessing an ID.
 const named=source.items.filter(x=>x.name&&v.p.includes(x.name));
 const matches=args.partner?named.filter(x=>x.name===args.partner):named.length?named:source.items.filter(x=>x.id===t.partner);
 if(matches.length!==1||named.length>1){
  t.partner=null;t.panel=null;
  v.text='无法唯一定位有权访问的伙伴，请从列表选择后再试。';return;
 }
 v.partner=t.partner=matches[0].id;
 if(name==='partner_detail'){
  v.kind='detail';t.panel={type:'timeline',partner:v.partner};return;
 }
 t.panel=null;v.kind='draft';v.status='pending';
 v.draft={text:args.title,due:args.due||'',notes:''};
}
