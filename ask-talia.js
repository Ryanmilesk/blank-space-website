import {stack,card,line,h,txt,label,link,btn,field,form,details,when,el,notify} from './ui.js';
export const CONSENT='ask-talia-public-v2';
export function disclosure(){return stack(
 txt('Public posting: your non-sensitive summary and AI reply may be published for everyone, including guests aged 13+. A random display alias is used; your profile and email are not published. Automatic safety checks must allow both texts before publication; uncertain or unavailable checks block publication.'),
 txt('Ordinary members have site daily caps. Only the server-owned founder role is exempt from those daily caps; provider free-tier limits, rate/concurrency limits and all safety/moderation rules still apply.'),
 txt('Only eligible verified adults aged 18+ may request replies. Your text is sent to Groq for automatic safety classification and, only if allowed, generation and, only if configured for free fallback, OpenRouter. Their data policies apply. You can delete your submissions here; published text can be copied by others. Do not include private tasks, project details, DMs, personal information or secrets. Only a deliberately selected public project summary or text you type is included. No private task or project data is fetched.'),
 line(link('Groq privacy','https://groq.com/privacy-policy/'),link('OpenRouter privacy','https://openrouter.ai/privacy'),link('Terms','guidelines.html#ask-talia')));}
export function friendly(code){return ({AI_DISABLED:'Ask Talia is not activated. Requests are disabled.',AI_AGE_OR_ACCOUNT:'Only eligible verified members aged 18+ can request AI replies.',AI_DAILY_LIMIT:'The daily limit has been reached. Please try another day.',AI_BUSY:'A request is already running, or was sent too recently. Please wait.',AI_DUPLICATE:'This request was already received. Refresh your submissions.',AI_DENIED:'This action is unavailable for your account.',safety_denial:'The provider declined this request. No fallback was attempted.',screening_denied:'This text could not be approved for a public 13+ audience. Nothing was published. Remove sensitive or unsafe content before trying again.',screening_unavailable:'Automatic screening is unavailable. Nothing was published. Try later.',capacity_unavailable:'Free capacity is unavailable. Please try later.',free_model_unavailable:'No verified free fallback is available.',consent_required:'Please confirm the public-posting and provider disclosure.'})[code]||'Ask Talia is unavailable. No unreviewed reply will be published.'}
export async function invoke(db,body){
 try{
  const {data,error}=await db.functions.invoke('ask-talia',{body,signal:AbortSignal.timeout(70000)});
  if(error){let code;try{code=(await error.context?.json())?.error}catch{}throw Object.assign(Error(),{publicMessage:friendly(code)})}
  if(data?.error)throw Object.assign(Error(),{publicMessage:friendly(data.error)});return data;
 }catch(e){throw Object.assign(Error(),{publicMessage:e.publicMessage||friendly()})}
}
export async function mountPublicAI(db,root=document){
 const feed=root.querySelector('#ask-feed'),compose=root.querySelector('#ask-compose'),status=root.querySelector('#ask-status');
 const rpc=async(action,p={})=>{const {data,error}=await db.rpc('bs_ask_talia_public_v2',{action,p});if(error)throw Error('Request unavailable.');return data};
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
   if(mine.length)compose.append(details('My submissions · delete at any stage',...mine.map(p=>line(txt(p.alias+' · '+({input_review:'Awaiting question review',ready:'Approved question · awaiting generation',generating:'Automatic safety checks and reply in progress',output_review:'AI reply awaiting review',published:'Public',failed:'Unavailable · nothing published',rejected:'Rejected',removed:'Removed'})[p.state]+' · '+when(p.created)),btn('Delete my submission',async()=>{if(confirm('Delete this submission and any published reply?')){await rpc('delete',{id:p.id});await render()}})))));
   let config;
   try{config=await invoke(db,{action:'status'})}catch(e){status.textContent=e.publicMessage;return}
   status.textContent=config.enabled?'Both automatic safety checks must pass before public posting.':'Ask Talia is not activated. Public reading remains available; submissions are disabled.';
   const input=field('question','Your own non-sensitive public summary','textarea');input.lastChild.maxLength=2000;input.lastChild.rows=5;input.lastChild.id='summary';
   const snippet=field('snippet','Optional code or error · authored by you and sanitized for public posting','textarea','',false);snippet.lastChild.rows=4;
   const preview=el('pre','','ask-ai-text');preview.setAttribute('aria-label','Public text preview');
   const combined=()=>[input.lastChild.value.trim(),snippet.lastChild.value.trim()?'Authored public code/error:\n'+snippet.lastChild.value.trim():''].filter(Boolean).join('\n\n');
   const update=()=>preview.textContent=combined();input.oninput=update;snippet.oninput=update;
   const source=field('source','Optional published public project summary',[['','Choose a public project']], '',false);
   try{const sources=await rpc('sources');for(const [i,p] of sources.entries())source.lastChild.append(new Option(p.title,String(i+1)));
    source.onchange=()=>{const p=sources[Number(source.lastChild.value)-1];if(p){input.lastChild.value='Public project: '+p.title+'\n'+p.description;update()}};
   }catch{source.lastChild.disabled=true}
   const consent=field('consent','I understand the complete preview will be public if approved, consent to the named providers processing it, and confirm I authored or selected public non-sensitive content.','checkbox');
   let id=null,pending='';
   const send=form([source,input,snippet,details('Preview exactly what will be public',preview),consent],'Ask publicly',async v=>{
    if(!v.consent){status.textContent=friendly('consent_required');return}
    const question=combined();if(question.length>2000||!question){status.textContent='Keep the complete public preview between 1 and 2000 characters.';return}
    if(question!==pending||!id){id=crypto.randomUUID();pending=question}
    status.textContent='Checking public safety and preparing a reply…';
    try{const result=await invoke(db,{action:'submit',id,question,consent:CONSENT});if(result?.status!=='published')throw Object.assign(Error(),{publicMessage:friendly()});await render();notify('Public reply published after both safety checks.')}catch(e){status.textContent=e.publicMessage}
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
