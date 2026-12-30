import {showFact,factIntent} from './talia-facts.js?v=1';
import {el,txt,h,line,label,btn,link,when,notify} from './ui.js';
export const CHAT_PROJECT='d3f5be8d-84a4-4b3a-a7f2-8c9781f5473a';
export const explicitTalia=body=>typeof body==='string'&&body.startsWith('@Talia ')&&!!body.slice(7).trim();
const friendly=e=>({AI_CONSENT:'AI consent is required for this conversation. Review the preview again.',CHAT_AI_DENIED:'Guidance is available to the verified adult founder while actively joined to Stormbound. Check project membership or pilot eligibility; editing rights are separate.',AI_DUPLICATE:'This request was already handled. Refresh the conversation before retrying.',AI_BUSY:'Talia is busy. Your question is saved; retry the queued request shortly.',AI_DISABLED:'Talia is currently unavailable. Your ordinary chat still works.',screening_denied:'The question could not pass safety screening. Edit it before asking again.',capacity_unavailable:'Free provider capacity is unavailable. No paid fallback was used.'})[e.message]||'AI reply unavailable. Refresh to check its state; no automatic retry was sent.';
function formatted(text){const out=el('div','','chat-ai-answer');for(const block of String(text).split(/(```[^\n]*\n[\s\S]*?```)/g)){if(/^```[^\n]*\n[\s\S]*```$/.test(block)){out.append(el('pre',block.slice(block.indexOf('\n')+1,-3)));continue}for(const part of block.split(/(\*\*[^*\n]+\*\*|`[^`\n]+`)/g))out.append(part.startsWith('**')&&part.endsWith('**')?el('strong',part.slice(2,-2)):part.startsWith('`')&&part.endsWith('`')?el('code',part.slice(1,-1)):document.createTextNode(part))}return out}
export function chatTalia(db,{channel,project,input,refresh,active=()=>true,pilotHint=false}){
 const scope={channel,...(project?{project}:{})},policy=channel==='general'?'general-ai-v1':'stormbound-ai-v1';
 let eligible=false,pilotOwner=false,statusKnown=false,stopped=false,last=null,sending=false,dialog=null;
 const controls=el('div','','chat-ai-tools'),message=el('small','','chat-ai-status');message.setAttribute('role','status');
 const rpc=async(action,p={})=>{const {data,error}=await db.rpc('bs_chat_talia',{action,p:{...scope,...p}});if(error)throw Error(error.message||'unavailable');return data};
 const chip=btn('@Talia AI',()=>{if(!input.value.startsWith('@Talia '))input.value='@Talia '+input.value;input.focus()});chip.setAttribute('aria-label','Ask built-in Talia AI · preview before sending');controls.append(chip,message);controls.hidden=true;
 const ready=rpc('status').then(s=>{statusKnown=true;eligible=s?.eligible===true;pilotOwner=s?.pilot_owner===true;controls.hidden=!(eligible||pilotOwner)||!active();if(pilotOwner&&!eligible)message.textContent='Check active Stormbound membership and adult founder eligibility. Guidance does not need editing permissions.';else if(eligible)message.textContent='Guidance only · preview before sending. Code changes need separate approval.';return eligible}).catch(()=>false);
 const say=text=>{message.textContent=text};
 async function preview(question,consented){
  return new Promise(resolve=>{dialog=el('dialog','','chat-ai-preview');dialog.setAttribute('aria-label','Preview question for Talia AI');
   const audience=channel==='general'?'Signed-in members reading General chat can see your screened question and reply.':'Only currently authorized Stormbound chat members can see your screened question and reply.';
   const lookup=factIntent(question,channel);
   dialog.append(h('Ask built-in Talia AI'),txt(lookup?'Live lookup · only shown to you; not saved or shared in chat.':audience),txt(lookup?'No question or site facts are sent to a provider for this allowlisted read-only lookup. Existing scope consent is still required. Other AI questions keep the usual provider preview and screening.':'Send only your own non-sensitive text/code. Groq receives exactly the question below plus a small role-aware navigation guide for screening and guidance. No history, attachments, other members’ messages, private files or tools. Not the @talia member account.'),el('pre',question),txt('Guidance only. Nothing is executed, merged or marked complete.'));
   const check=el('input');check.type='checkbox';if(!consented){const consent=el('label','I agree to Groq processing and sharing in this conversation. This consent is saved for this account and policy; it can be revoked here.');consent.append(check);dialog.append(consent)}
   const notice=el('p');notice.setAttribute('role','status');const actions=line(btn('Cancel',()=>dialog.close()),btn('Send & ask Talia AI',()=>{if(!consented&&!check.checked){notice.textContent='Confirm provider processing and this conversation’s audience first.';return}dialog.close('yes')}));
   dialog.append(notice,actions,link('AI terms & privacy','guidelines.html#ask-talia'));
   if(consented)dialog.append(btn('Revoke this chat’s AI consent',async()=>{await rpc('revoke',{policy});dialog.close();say('Consent revoked. Existing messages are unchanged.')}));
   dialog.addEventListener('close',()=>{const accepted=dialog?.returnValue==='yes';dialog?.remove();dialog=null;resolve(accepted)},{once:true});document.body.append(dialog);dialog.showModal();actions.querySelector('button').focus();
  });
 }
 async function ask(body,{id}={}){
  if(sending||stopped||!active()||!explicitTalia(body))return false;sending=true;
  try{
   const state=await rpc('status');statusKnown=true;eligible=state.eligible===true;pilotOwner=state.pilot_owner===true;controls.hidden=!(eligible||pilotOwner)||!active();if(!state.eligible)throw Error('CHAT_AI_DENIED');
   const question=body.slice(7);if(!await preview(question,state.consented))return false;
   if(stopped||!active())return false;
   if(!state.consented)await rpc('accept',{policy});
   if(await showFact(db,question,{scope:channel,project})){say('Live lookup shown only to you; no chat message or provider request was sent.');return true}
   if(!last||last.body!==body||id)last={body,id:id||crypto.randomUUID()};
   const saved=await rpc('prepare',{id:last.id,body,policy});
   if(input.value.trim()===body)input.value='';say('Question saved · preparing screened AI reply…');await refresh();
   if(saved.state==='queued'){
    const {data,error}=await db.functions.invoke('ask-talia',{body:{action:'mention',...scope,id:last.id,question,consent:policy}});let code=data?.error;
    if(error)try{code=(await error.context?.json())?.error}catch{}
    if(error||code)throw Error(code||'unavailable');if(data?.status!=='published')throw Error('unavailable');
   }
   say('');return true;
  }catch(e){say(friendly(e));return false}finally{sending=false;if(!stopped&&active())await refresh()}
 }
 async function list(){try{return await rpc('list')}catch{return []}}
 function render(a){
  const root=el('article','','chat-ai-thread');root.dataset.aiId=a.id;root.dataset.created=a.created;
  root.append(line(label(a.name||'Community member'),txt(when(a.created))),el('pre','@Talia '+a.question,'chat-ai-question'));
  const reply=el('section','','chat-ai-reply');reply.setAttribute('aria-label','Talia AI reply');reply.append(label('Talia AI · guidance only'));
  if(a.state==='published'&&a.answer)reply.append(formatted(a.answer));else reply.append(txt(({queued:'Queued · awaiting your request processing',generating:'Talia is preparing a screened reply…',removed:'Reply removed after a report.',failed:'AI reply unavailable. No automatic retry was sent.'})[a.state]||'AI reply unavailable.'));
  const actions=line();
  if(a.mine){actions.append(btn('Delete question & AI reply',async()=>{if(!confirm('Delete this question and its AI reply from this conversation?'))return;await rpc('delete',{id:a.id});await refresh()}));
   if(a.state==='queued')actions.append(btn('Retry queued request',()=>ask('@Talia '+a.question,{id:a.id})));
   if(a.state==='failed')actions.append(btn('Edit & ask again',()=>{last=null;input.value='@Talia '+a.question;input.focus()}));
  }
  if(a.state==='published')actions.append(btn('Report AI reply',async()=>{const reason=prompt('Report AI reply · 8–500 characters')?.trim();if(!reason)return;await rpc('report',{id:a.id,reason});notify('AI report sent. Reply hidden for review.');await refresh()}));
  reply.append(actions);root.append(reply);return root;
 }
 return {controls,ready,handles:body=>(eligible||pilotOwner||(!statusKnown&&pilotHint))&&explicitTalia(body),ask,list,render,update:()=>{controls.hidden=!(eligible||pilotOwner)||!active()},dispose:()=>{stopped=true;dialog?.close();controls.remove()}};
}
