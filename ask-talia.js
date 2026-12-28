import {stack,card,line,h,txt,label,link,btn,field,form,details,when,el,notify} from './ui.js';
export const CONSENT='ask-talia-public-v1';
export function disclosure(){return stack(
 txt('Public posting: your non-sensitive summary and AI reply may be published for everyone, including guests aged 13+. A random display alias is used; your profile and email are not published. Authorized moderators review both texts before publication.'),
 txt('Ordinary members have site daily caps. Only the server-owned founder role is exempt from those daily caps; provider free-tier limits, rate/concurrency limits and all safety/moderation rules still apply.'),
 txt('Only eligible verified adults aged 18+ may request replies. After input review, the approved text is sent to Groq and, only if configured for free fallback, OpenRouter. Their data policies apply. You can delete your submissions here; published text can be copied by others. Do not include private tasks, project details, DMs, personal information or secrets. Nothing is copied from your projects.'),
 line(link('Groq privacy','https://groq.com/privacy-policy/'),link('OpenRouter privacy','https://openrouter.ai/privacy'),link('Terms','guidelines.html#ask-talia')));}
export function friendly(code){return ({AI_DISABLED:'Ask Talia is not activated. No text was sent to an AI provider.',AI_AGE_OR_ACCOUNT:'Only eligible verified members aged 18+ can request AI replies.',AI_DAILY_LIMIT:'The daily limit has been reached. Please try another day.',AI_BUSY:'A request is already running, or was sent too recently. Please wait.',AI_DUPLICATE:'This request was already received. Refresh your submissions.',AI_REVIEW_REQUIRED:'Input must be approved by a moderator first.',AI_DENIED:'This action is unavailable for your account.',safety_denial:'The provider declined this request. No fallback was attempted.',capacity_unavailable:'Free capacity is unavailable. Please try later.',free_model_unavailable:'No verified free fallback is available.',consent_required:'Please confirm the public-posting and provider disclosure.'})[code]||'Ask Talia is unavailable. No unreviewed reply will be published.'}
export async function invoke(db,body){
 try{
  const {data,error}=await db.functions.invoke('ask-talia',{body,signal:AbortSignal.timeout(45000)});
  if(error){let code;try{code=(await error.context?.json())?.error}catch{}throw Object.assign(Error(),{publicMessage:friendly(code)})}
  if(data?.error)throw Object.assign(Error(),{publicMessage:friendly(data.error)});return data;
 }catch(e){throw Object.assign(Error(),{publicMessage:e.publicMessage||friendly()})}
}
export async function mountPublicAI(db,root=document){
 const feed=root.querySelector('#ask-feed'),compose=root.querySelector('#ask-compose'),status=root.querySelector('#ask-status');
 const rpc=async(action,p={})=>{const {data,error}=await db.rpc('bs_ask_talia_public',{action,p});if(error)throw Error('Request unavailable.');return data};
 const {data:{session}}=await db.auth.getSession();
 async function render(){
  try{
   const [posts,mine]=await Promise.all([rpc('list'),session?rpc('mine'):[]]);
   feed.replaceChildren(h('Published questions'),...posts.map(p=>{
    const body=card(label('Alias · '+p.alias+' · '+when(p.published)),h(p.question),label('Ask Talia · AI reply'),el('pre',p.answer,'ask-ai-text'));
    if(session)body.append(details('Report this post',form([field('reason','Report reason · 8–500 characters','textarea')],'Send report',async v=>{await rpc('report',{id:p.id,...v});notify('Report sent for moderation')})));
    else body.append(link('Sign in to report','index.html#join'));
    return body;
   }),...(!posts.length?[txt('No approved questions have been published yet.')]:[]));
   compose.replaceChildren(h('Request a public AI reply'),disclosure());
   if(!session){compose.append(link('Sign in to request a reply','index.html#join'));status.textContent='Guest view · approved posts only';return}
   if(mine.length)compose.append(details('My submissions · delete at any stage',...mine.map(p=>line(txt(p.alias+' · '+({input_review:'Awaiting question review',ready:'Approved question · awaiting generation',generating:'Generating reviewed question',output_review:'AI reply awaiting review',published:'Public',failed:'Unavailable · awaiting moderator retry',rejected:'Rejected',removed:'Removed'})[p.state]+' · '+when(p.created)),btn('Delete my submission',async()=>{if(confirm('Delete this submission and any published reply?')){await rpc('delete',{id:p.id});await render()}})))));
   let config;
   try{config=await invoke(db,{action:'status'})}catch(e){status.textContent=e.publicMessage;return}
   status.textContent=config.enabled?'Questions require input review and reply review before public posting.':'Ask Talia is not activated. Public reading remains available; submissions are disabled.';
   const input=field('question','Your own non-sensitive summary · public after approval','textarea');input.lastChild.maxLength=2000;input.lastChild.rows=5;input.lastChild.id='summary';
   const preview=el('pre','','ask-ai-text');preview.setAttribute('aria-label','Public text preview');input.oninput=()=>preview.textContent=input.lastChild.value;
   const consent=field('consent','I understand this is public posting, consent to the named providers processing approved text, and confirm this summary contains no private or sensitive data.','checkbox');
   let id=null,pending='';
   const send=form([input,details('Preview exactly what will be submitted',preview),consent],'Submit for review',async v=>{
    if(!v.consent){status.textContent=friendly('consent_required');return}
    if(v.question!==pending||!id){id=crypto.randomUUID();pending=v.question}
    status.textContent='Submitting for private moderator review…';
    try{await invoke(db,{action:'submit',id,question:v.question,consent:CONSENT});await render();notify('Submitted for review. Nothing is public yet.')}catch(e){status.textContent=e.publicMessage}
   });
   for(const control of send.querySelectorAll('input,textarea,button'))control.disabled=!config.enabled;
   compose.append(send);if(location.hash==='#summary'&&config.enabled)input.lastChild.focus();
  }catch{status.textContent='Ask Talia is not activated yet. Public AI chat setup is incomplete; requests are disabled.';feed.replaceChildren(txt('No unreviewed content is displayed.'));compose.replaceChildren(h('Public AI requests are disabled'),disclosure(),btn('Retry availability',render))}
 }
 await render();return {refresh:render};
}
if(document.querySelector('#ask-compose')){
 const config=window.blankSpaceSupabase;
 if(config&&window.supabase)mountPublicAI(window.supabase.createClient(config.url,config.publishableKey));
 else document.querySelector('#ask-status').textContent='Public AI chat is unavailable.';
}
