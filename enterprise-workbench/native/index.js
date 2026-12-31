import {channel} from './channel.mjs';
export const inject=['commands','connection','llm','xrunsIdentity','webServer'];
export const name='xruns-workbench-native';
export function apply(ctx){
 const workbench=channel(ctx);
 ctx.effect(()=>()=>workbench.dispose());
 ctx.commands.register({name:'wb-native',description:'企业工作台内部会话操作 · 请使用工作台入口',handler:workbench.command});
 ctx.connection.rpc.handle('/wb-native',workbench.rpc);
}
