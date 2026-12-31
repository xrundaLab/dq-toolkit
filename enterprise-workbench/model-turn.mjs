import {dispatch} from './tools.mjs';

// Both transports use the same one-step policy. No tool can invoke confirmation.
export const instructions='你是 xRunS 工作台助手。用简洁中文回答。不得声称已经查询、提交、确认或修改业务。普通对话直接回答。查询星图或拟定跟进时只调用一个提供的工具，结果由工作台展示。拒绝访问他人私有任务或代替真人正式写入。目标有歧义或日期无效时先追问，不猜测、不擅自修正。';
export async function modelTurn(model,provider,conversation,turn){
 const decision=await model.decide(turn.p,conversation.turns);
 if(decision.call){
  const source=await provider();
  model.check?.();
  dispatch(decision.call,source,conversation,turn);
 }else{
  model.check?.();
  turn.text=decision.text;turn.modelResponse=true;
 }
}
