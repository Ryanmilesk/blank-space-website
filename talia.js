import {stack,card,h,txt,label,btn,field,form,details,el,notify} from './ui.js';
import {invoke} from './ask-talia.js';
export async function publicAIModeration(ctx){
 const content=stack();
 const call=async(action,p={})=>ctx.call('ask_talia_manage',action,p);
 const reload=async()=>{
  const rows=await call('queue');content.replaceChildren(...rows.map(p=>{
   const question=el('pre',p.question||'','ask-ai-text'),answer=el('pre',p.answer||'','ask-ai-text');
   const review=field('reviewed',p.state==='input_review'?'I reviewed this question for a public 13+ audience, including privacy and safety.':'I reviewed this question AND AI reply for a public 13+ audience.','checkbox');
   const actions=stack();
   if(['input_review','output_review'].includes(p.state))actions.append(form([review],p.state==='input_review'?'Approve input':'Publish reviewed pair',async v=>{if(!v.reviewed)throw Object.assign(Error(),{publicMessage:'Complete the review first.'});await call(p.state==='input_review'?'approve_input':'publish',{id:p.id,reviewed:true});await reload()}));
   if(['ready','failed'].includes(p.state))actions.append(btn('Generate reviewed question',async()=>{try{await invoke(ctx.db,{action:'generate',id:p.id});notify('Reply awaits output review.')}catch(e){notify(e.publicMessage)}await reload()}));
   actions.append(form([field('reason','Moderation reason · 8–500 characters','textarea')],p.state==='published'?'Remove public post':'Reject submission',async v=>{await call(p.state==='published'?'remove':'reject',{id:p.id,...v});await reload()}));
   return card(label(p.alias+' · '+p.state+' · '+p.reports+' reports'),question,answer,...((p.report_reasons||[]).length?[details('Report reasons',...p.report_reasons.map(txt))]:[]),actions);
  }));if(!rows.length)content.append(txt('No submissions awaiting review.'));
 };
 return details('Ask Talia public-chat moderation',txt('Review inputs before generation, and both texts before publication. Reject private data or content unsuitable for ages 13+. This queue contains only new Ask Talia submissions, never DMs or project records.'),btn('Load review queue',reload),content);
}
