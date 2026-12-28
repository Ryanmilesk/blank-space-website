import {stack,card,h,txt,label,btn,field,form,details,el,notify} from './ui.js';
export async function publicAIModeration(ctx){
 const content=stack();
 const call=async(action,p={})=>ctx.call('ask_talia_manage_v2',action,p);
 const reload=async()=>{
  const rows=await call('queue');content.replaceChildren(...rows.map(p=>{
   const question=el('pre',p.question||'','ask-ai-text'),answer=el('pre',p.answer||'','ask-ai-text');
   const actions=stack();
   actions.append(form([field('reason','Moderation reason · 8–500 characters','textarea')],p.state==='published'?'Remove public post':'Reject submission',async v=>{await call(p.state==='published'?'remove':'reject',{id:p.id,...v});await reload()}));
   return card(label(p.alias+' · '+p.state+' · '+p.reports+' reports'),question,answer,...((p.report_reasons||[]).length?[details('Report reasons',...p.report_reasons.map(txt))]:[]),actions);
  }));if(!rows.length)content.append(txt('No exceptional reviews or reports.'));
 };
 return details('Ask Talia public-chat moderation',txt('Automatic screening handles normal requests. This exceptional review tool can reject or remove content, but cannot publish or bypass either check. This queue contains only new Ask Talia submissions, never DMs or project records.'),btn('Load review queue',reload),content);
}
