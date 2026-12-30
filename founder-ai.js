import {showFact} from './talia-facts.js?v=1';
import {chatView,chatNode,datedRows} from './chat-view.js?v=polish1';
import {learningControls} from './private-learning.js?v=1';
import {providerSettings,providerLabel} from './ai-provider-settings.js?v=1';
import {navigationHelp} from './ai-help.js?v=1';
import {stack,card,line,h,txt,label,link,btn,details,el,when,notify} from './ui.js';
const POLICY='founder-private-ai-v2',SCOPE='founder-private';
const privacy=()=>stack(txt('This chat is private to the verified adult founder, not the @talia member or operator. Groq processes messages you intentionally send, up to three bounded exchanges from this chat, and only the learning notes you explicitly enabled. OpenRouter may receive exactly the same approved context only if you separately consent to a verified free fallback for this private scope and the owner configures it; it remains off while eligibility is unverified. No public, project, DM or file history is imported.'),txt('Existing safety screening and free-provider limits apply. Do not submit secrets or personal information. No tools or autonomous actions. Delete an exchange or clear this chat to remove its stored text, reset future context and disable saved notes. Independently saved profile/recap text is retained until you delete it; text already processed by the provider cannot be recalled. Consent can be revoked here.'),link('Groq privacy','https://groq.com/privacy-policy/'),link('AI terms','guidelines.html#ask-talia'));
const message=code=>({AI_CONSENT:'Private provider consent changed or was revoked. Refresh and review consent before sending.',AI_BUSY:'A request is running or was sent too recently. Wait briefly and retry.',AI_DUPLICATE:'This request was already received. Refresh history before retrying.',AI_DISABLED:'The AI provider is unavailable. Existing private history and deletion remain available.',PRIVATE_AI_DENIED:'Private AI is restricted to the verified adult founder.',AI_AGE_OR_ACCOUNT:'Private AI is restricted to the verified adult founder.',screening_denied:'Safety screening declined this text. No new private reply was saved.',screening_unavailable:'Safety screening is unavailable. Please try later.',capacity_unavailable:'Free provider capacity is unavailable. Please try later.'})[code]||'Private AI is unavailable. Refresh history to check whether a reply arrived before retrying.';
export async function mountFounderAI(db,{formatAnswer,sheet}){
 const feed=document.querySelector('#ask-feed'),compose=document.querySelector('#ask-compose'),status=document.querySelector('#ask-status'),menu=document.querySelector('#ask-info-body');
 document.title='Private Talia AI · blank.space';document.querySelector('.ask-chat-title small').textContent='Private AI chat — only you';
 document.querySelector('.skip').textContent='Skip to private AI chat';feed.setAttribute('aria-label','Your private AI conversation');compose.setAttribute('aria-label','Write a private AI message');
 const back=document.querySelector('#ask-back');back.href='ask-talia.html';back.onclick=null;back.textContent='← Public';back.setAttribute('aria-label','Back to public Ask Talia');
 const timeline=chatView(feed);document.querySelector('#main').append(timeline.jump);
 let active=true,version=0,busy=false,draft='',nonce=null,pending='';
 const say=text=>{status.textContent=text;status.hidden=!text};
 const api=async(action,p={})=>{const {data,error}=await db.rpc('bs_founder_ai',{action,p});if(error?.message?.includes('MEMORY_CONFLICT'))throw Error('Learning settings changed in another tab. Your edits were not saved. Refresh before retrying.');if(error)throw Error('Private AI is available only to the verified adult founder. Check your session and retry.');return data};
 const invoke=async body=>{const {data,error}=await db.functions.invoke('ask-talia',{body,signal:AbortSignal.timeout(body.action==='status'?10000:70000)});let code=data?.error;if(error)try{code=(await error.context?.json())?.error}catch{}if(error||code)throw Object.assign(Error(message(code)),{code});return data};
 const mutate=async(action,p={})=>{++version;try{await api(action,p);busy=false;nonce=null;pending='';if(action==='clear')draft='';await render();return true}catch(e){busy=false;await render();say('Update could not be confirmed. Refresh private history and retry.');return false}};
 async function render(){
  // Do not replace the composer or invalidate the completion ticket mid-request.
  if(busy){say('A private reply is still pending. Please wait before refreshing; do not resend.');return}
  const ticket=++version;
  try{
   const data=await api('list');if(!active||ticket!==version)return;
   if(data.policy!==POLICY||!Array.isArray(data.posts)||typeof data.accepted!=='boolean')throw Error('Private chat settings unavailable.');
   if(data.posts.some(p=>p.id===nonce)){draft='';nonce=null;pending=''}
   document.querySelector('.ask-chat-title small').textContent=data.learning?.tutor?'Private AI chat — only you · Python tutor':'Private AI chat — only you';
   let accepted=data.accepted;
   const pair=p=>{
    const actions=details('⋯',btn('Delete private exchange',async()=>{if(confirm('Delete this exchange and start fresh future context? Any pending reply is cancelled. Saved notes stay stored but are disabled until you review and re-enable them.'))await mutate('delete',{id:p.id})}));actions.classList.add('ask-message-actions');actions.firstChild.setAttribute('aria-label','Private exchange actions');
    const stamp=el('time',new Date(p.created).toLocaleTimeString(undefined,{hour:'2-digit',minute:'2-digit'}));stamp.dateTime=p.created;stamp.title=when(p.created);
    const q=card(line(label('You · private'),stamp,actions),el('p',p.question,'ask-message-text'));q.classList.add('ask-question');q.setAttribute('aria-label','Your private message');
    const a=card(label('Talia · AI · private'),providerLabel(p.providers),formatAnswer(p.answer));a.classList.add('ask-reply');a.setAttribute('aria-label','Private AI reply');return chatNode(elPair(q,a),'private-ai:'+p.id,p);
   };
   timeline.replace(data.posts.length?datedRows(data.posts.map(p=>({stamp:p.created,node:pair(p)}))):[txt('Your private conversation starts here. Nothing is imported from public or project chats.')]);
   const info=details('Private AI privacy & consent',privacy());
   if(accepted)info.append(btn('Revoke private AI consent',async()=>{if(await mutate('revoke',{policy:POLICY}))notify('Private AI consent revoked. Existing history remains until deleted.')}));
   menu.replaceChildren(link('Public Ask Talia','ask-talia.html'),info,btn('Refresh private history',render),btn('Clear private chat',async()=>{if(confirm('Delete all private exchanges and cancel pending replies? Saved profile/recap text stays stored but disabled; delete those separately in continuity settings. Public/project chats are unchanged.')){if(await mutate('clear'))notify('Private chat cleared')}}));
   menu.append(learningControls(api,data.learning||{tutor:false,profile:'',recap:'',use_profile:false,use_recap:false,context_enabled:true,version:0},render,say),await providerSettings(db,'founder-private'),await navigationHelp(db,'private'));
   compose.replaceChildren();say('');
   let enabled=false;
   try{enabled=(await invoke({action:'status',scope:SCOPE})).enabled===true}catch(e){if(active&&ticket===version)say(e.message)}
   if(!active||ticket!==version)return;if(!enabled){say('Private requests are unavailable. Your draft stays on this page; history and deletion remain available.');status.append(' ',btn('Check connection',render))}
   const input=el('textarea');input.rows=1;input.maxLength=2000;input.placeholder='Message Talia AI privately';input.setAttribute('aria-label','Your private AI message');input.value=draft;input.required=true;
   const send=el('button','↑','ask-send');send.type='submit';send.setAttribute('aria-label','Send privately');
   const form=el('form','','ask-composer');form.append(input,send);compose.append(form);
   const fit=()=>{input.style.height='auto';input.style.height=Math.min(input.scrollHeight,120)+'px';send.disabled=!enabled||busy||!input.value.trim();input.disabled=busy};
   input.oninput=()=>{draft=input.value;fit()};fit();
   input.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();form.requestSubmit()}};
   form.onsubmit=async e=>{
    e.preventDefault();if(!active||busy||!enabled||!input.value.trim())return;
    draft=input.value;
    if(navigator.onLine===false){say('You’re offline. Your unsent draft stays on this page. Reconnect, then send when ready.');return}
    busy=true;fit();const question=draft.trim();
    try{
     if(!accepted){if(!await sheet('Private AI provider consent',privacy(),'Agree and send privately'))return;await api('accept',{policy:POLICY});accepted=true}
     if(!active||ticket!==version)return;
     if(await showFact(db,question,{scope:'private'})){say('Live lookup shown only to you; not added to private AI history.');return}
     if(question!==pending||!nonce){nonce=crypto.randomUUID();pending=question}
     say('Screening your private message and same-chat context…');
     const result=await invoke({action:'submit',scope:SCOPE,id:nonce,question,consent:POLICY});
     if(result?.status!=='published')throw Error(message());
     if(!active||ticket!==version)return;
     draft='';nonce=null;pending='';busy=false;await render();timeline.bottom();
    }catch(e){if(active&&ticket===version){say(e.message);if(!e.code||e.code==='AI_DUPLICATE')status.append(' ',btn('Check private reply',render));if(e.code&&e.code!=='AI_DUPLICATE')nonce=null}}
    finally{if(active&&ticket===version){busy=false;if(input.isConnected){fit();input.focus()}}}
   };
  }catch(e){if(active&&ticket===version){feed.replaceChildren();compose.replaceChildren(btn('Retry private chat',render),link('Public Ask Talia','ask-talia.html'));menu.replaceChildren(link('Public Ask Talia','ask-talia.html'));say(e.message)}}
 }
 function elPair(...nodes){const node=stack(...nodes);node.classList.add('ask-pair');return node}
 const offline=()=>{if(active)say(busy?'Connection lost while waiting. A reply may still finish. Reconnect and check private history before retrying.':'You’re offline. Your unsent draft stays on this page. Nothing is sent automatically.')};
 const online=()=>{if(active&&!busy){say('Connection restored. Check for a reply before retrying; nothing is sent automatically.');status.append(' ',btn('Check private reply',render))}};
 window.addEventListener('offline',offline);window.addEventListener('online',online);
 const {data:{session}}=await db.auth.getSession();const owner=session?.user.id;
 db.auth.onAuthStateChange?.((event,next)=>{if(next?.user.id!==owner){timeline.dispose();active=false;++version;draft='';nonce=null;pending='';window.removeEventListener('offline',offline);window.removeEventListener('online',online);feed.replaceChildren();compose.replaceChildren(link('Reopen Ask Talia','ask-talia.html'));menu.replaceChildren();say('Session changed. Private chat closed.')}});
 window.addEventListener('pagehide',()=>{timeline.dispose();active=false;++version;draft='';nonce=null;pending='';window.removeEventListener('offline',offline);window.removeEventListener('online',online);feed.replaceChildren();compose.replaceChildren();menu.replaceChildren()},{once:true});
 window.addEventListener('pageshow',event=>{if(event.persisted)location.reload()});
 await render();return {refresh:render};
}
