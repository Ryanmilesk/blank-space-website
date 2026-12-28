import {stack,card,line,h,txt,label,link,btn,field,form,details,when,el,notify} from './ui.js';
export const CONSENT='ask-talia-public-v2';
export function disclosure(){return stack(
 txt('Public posting: your non-sensitive summary and AI reply may be published for everyone, including guests aged 13+. A random display alias is used; your profile and email are not published. Automatic safety checks must allow both texts before publication; uncertain or unavailable checks block publication.'),
 txt('Ordinary members have site daily caps. Only the server-owned founder role is exempt from those daily caps; provider free-tier limits, rate/concurrency limits and all safety/moderation rules still apply.'),
 txt('Only eligible verified adults aged 18+ may request replies. Your text is sent to Groq for automatic safety classification and, only if allowed, generation and, only if configured for free fallback, OpenRouter. Their data policies apply. You can delete your submissions here; published text can be copied by others. Do not include private tasks, project details, DMs, personal information or secrets. Only a deliberately selected public project summary or text you type is included. No private task or project data is fetched.'),
 line(link('Groq privacy','https://groq.com/privacy-policy/'),link('OpenRouter privacy','https://openrouter.ai/privacy'),link('Terms','guidelines.html#ask-talia')));}
export function friendly(code){return ({AI_DISABLED:'Ask Talia is not activated. Requests are disabled.',AI_AGE_OR_ACCOUNT:'Requests are limited to the eligible verified adult founder during this pilot. Public chat remains readable.',AI_DAILY_LIMIT:'The daily limit has been reached. Please try another day.',AI_BUSY:'A request is already running, or was sent too recently. Please wait.',AI_DUPLICATE:'This request was already received. Refresh your submissions.',AI_DENIED:'This action is unavailable for your account.',safety_denial:'The provider declined this request. No fallback was attempted.',screening_denied:'This text could not be approved for a public 13+ audience. Nothing was published. Remove sensitive or unsafe content before trying again.',provider_auth_unavailable:'Groq authentication or model access was rejected. Update ASK_TALIA_GROQ_API_KEY securely in Supabase Function Secrets; never paste it into chat. Nothing was published.',screening_unavailable:'Automatic screening is unavailable. Nothing was published. Try later.',capacity_unavailable:'Free capacity is unavailable. Please try later.',free_model_unavailable:'No verified free fallback is available.',AI_CONSENT:'Consent is missing, changed or revoked. Check readiness again to review it.',consent_required:'Please confirm the public-posting and provider disclosure.'})[code]||'Ask Talia is unavailable. No unreviewed reply will be published.'}
export function readinessMessage(config){
 if(config.enabled)return 'Ready · Founder-only pilot';
 const labels={enable_flag:'ASK_TALIA_ENABLED must be true',automatic_flag:'ASK_TALIA_AUTO_ENABLED must be true',free_plan_confirmation:'ASK_TALIA_FREE_PLAN_CONFIRMED must be true',provider_review_confirmation:'ASK_TALIA_PROVIDER_REVIEWED must be true',groq_key_missing:'Add ASK_TALIA_GROQ_API_KEY securely in Supabase Function Secrets',production_model_mismatch:'ASK_TALIA_GROQ_MODEL must match openai/gpt-oss-20b',database_disabled:'Database activation is off',database_version:'Database readiness version does not match'};
 const issues=config.readiness?.issues;
 return Array.isArray(issues)&&issues.length?'Setup needed · '+issues.map(code=>labels[code]||'Server configuration needs review').join('; ')+'. Requests stay off until fixed.':'Requests unavailable · Public reading remains available.';
}
export async function invoke(db,body){
 try{
  const {data,error}=await db.functions.invoke('ask-talia',{body,signal:AbortSignal.timeout(70000)});
  if(error){let code;try{code=(await error.context?.json())?.error}catch{}throw Object.assign(Error(),{publicMessage:friendly(code)})}
  if(data?.error)throw Object.assign(Error(),{publicMessage:friendly(data.error)});return data;
 }catch(e){throw Object.assign(Error(),{publicMessage:e.publicMessage||friendly()})}
}
// Navigation only: accept known pages in this app, never off-site URLs/recovery queries.
export function safeReturn(candidate,base=location.href){
 try{const url=new URL(candidate,base),here=new URL(base),folder=new URL('.',here).pathname;
 if(!candidate||url.origin!==here.origin||url.pathname.slice(0,url.pathname.lastIndexOf('/')+1)!==folder||!['dashboard.html','community.html','profile.html','centre.html','index.html','updates.html','guidelines.html'].includes(url.pathname.split('/').pop()))return null;
 url.search='';if(!/^#[\w/-]*$/.test(url.hash))url.hash='';return url.href;
 }catch{return null}
}
export function setupChatNavigation(){
 const back=document.querySelector('#ask-back');if(!back)return;
 let previous;
 try{const entries=window.navigation?.entries()||[],index=window.navigation?.currentEntry?.index??0;previous=entries.slice(0,index).reverse().map(e=>safeReturn(e.url)).find(Boolean)}catch{}
 back.href=previous||safeReturn(document.referrer)||new URL('dashboard.html#home',location.href).href;
 back.onclick=event=>{if(event.button||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;event.preventDefault();let prior;try{const index=window.navigation?.currentEntry?.index??0;prior=window.navigation?.entries()[index-1]?.url}catch{}if(prior===back.href&&safeReturn(prior))history.back();else location.replace(back.href)};
 const resize=()=>document.documentElement.style.setProperty('--ask-height',(window.visualViewport?.height||innerHeight)+'px');resize();window.visualViewport?.addEventListener('resize',resize);window.addEventListener('resize',resize);
}
export async function mountPublicAI(db,root=document){
 const feed=root.querySelector('#ask-feed'),compose=root.querySelector('#ask-compose'),status=root.querySelector('#ask-status');
 const rpc=async(action,p={})=>{const {data,error}=await db.rpc('bs_ask_talia_public_v2',{action,p});if(error)throw Error('Request unavailable.');return data};
 let session;try{({data:{session}}=await db.auth.getSession())}catch{status.textContent='Sign-in status unavailable. Please reload to try again.';compose.replaceChildren(link('Reload chat','ask-talia.html'));return}
 async function render(){
  try{
   const [posts,mine]=await Promise.all([rpc('list'),session?rpc('mine'):[]]);
   feed.replaceChildren(...posts.slice().reverse().map(p=>{
    const stamp=()=>{const time=el('time',when(p.published));time.dateTime=p.published;return time};
    const question=card(line(label(p.alias),stamp()),el('p',p.question,'ask-message-text'));question.classList.add('ask-question');question.setAttribute('aria-label','Question from '+p.alias);
    const answer=card(line(label('Ask Talia · AI'),stamp()),el('pre',p.answer,'ask-ai-text'));answer.classList.add('ask-reply');answer.setAttribute('aria-label','AI reply');
    const body=stack(question,answer);body.classList.add('ask-pair');
    if(session)body.append(details('Report this post',form([field('reason','Report reason · 8–500 characters','textarea')],'Send report',async v=>{await rpc('report',{id:p.id,...v});notify('Report sent for moderation')})));
    else body.append(link('Sign in to report','index.html#join'));
    return body;
   }),...(!posts.length?[txt('Start a conversation. Approved questions and replies will appear here.')]:[]));
   const info=root.querySelector('#ask-info-body');if(info)info.replaceChildren(disclosure());
   compose.replaceChildren(el('small','Founder-only pilot · Server checks eligibility.','ask-pilot'),...(info?[]:[details('Info & Terms',disclosure())]));
   if(!session){compose.append(link('Sign in to request a reply','index.html#join'));status.textContent='Guest view · approved posts only';return}
   if(mine.length)compose.append(details('My submissions · delete at any stage',...mine.map(p=>line(txt(p.alias+' · '+({input_review:'Awaiting question review',ready:'Approved question · awaiting generation',generating:'Automatic safety checks and reply in progress',output_review:'AI reply awaiting review',published:'Public',failed:'Unavailable · nothing published',rejected:'Rejected',removed:'Removed'})[p.state]+' · '+when(p.created)),btn('Delete my submission',async()=>{if(confirm('Delete this submission and any published reply?')){await rpc('delete',{id:p.id});await render()}})))));
   let config;
   try{config=await invoke(db,{action:'status'})}catch(e){status.textContent=e.publicMessage;compose.append(btn('Retry availability',render));return}
   status.textContent=readinessMessage(config);
   const consentCall=async(action)=>{const {data,error}=await db.rpc('bs_ask_talia_consent',{action,p:{policy:CONSENT,scope:'public'}});if(error||data?.policy!==CONSENT||data?.scope!=='public'||typeof data.accepted!=='boolean')throw Error('Consent settings unavailable. Requests remain off.');return data};
   let consentState;try{consentState=await consentCall('status')}catch(e){status.textContent=e.message;compose.append(btn('Check readiness again',render));return}

   const input=field('question','Your own non-sensitive public summary','textarea');input.lastChild.maxLength=2000;input.lastChild.rows=2;input.lastChild.id='summary';
   const snippet=field('snippet','Optional code or error · authored by you and sanitized for public posting','textarea','',false);snippet.lastChild.rows=4;
   const preview=el('pre','','ask-ai-text');preview.setAttribute('aria-label','Public text preview');
   const combined=()=>[input.lastChild.value.trim(),snippet.lastChild.value.trim()?'Authored public code/error:\n'+snippet.lastChild.value.trim():''].filter(Boolean).join('\n\n');
   const update=()=>preview.textContent=combined();input.oninput=update;snippet.oninput=update;
   const source=field('source','Optional published public project summary',[['','Choose a public project']], '',false);
   try{const sources=await rpc('sources');for(const [i,p] of sources.entries())source.lastChild.append(new Option(p.title,String(i+1)));
    source.onchange=()=>{const p=sources[Number(source.lastChild.value)-1];if(p){input.lastChild.value='Public project: '+p.title+'\n'+p.description;update()}};
   }catch{source.lastChild.disabled=true}
   const consent=consentState.accepted?null:field('consent','I consent to public posting and Groq/free OpenRouter processing. I authored or selected public, non-sensitive content.','checkbox');
   let id=null,pending='';
   const send=form([input,details('Add project or code',source,snippet),details('Preview exactly what will be public',preview),...(consent?[consent]:[])],'Ask publicly',async v=>{
    if(!consentState.accepted&&!v.consent){status.textContent=friendly('consent_required');return}
    const question=combined();if(question.length>2000||!question){status.textContent='Keep the complete public preview between 1 and 2000 characters.';return}
    if(question!==pending||!id){id=crypto.randomUUID();pending=question}
    if(!consentState.accepted){try{consentState=await consentCall('accept');if(!consentState.accepted)throw Error('Consent was not saved.');}catch(e){status.textContent=e.message;return}}
    status.textContent='Checking public safety and preparing a reply…';
    try{const result=await invoke(db,{action:'submit',id,question,consent:CONSENT});if(result?.status!=='published')throw Object.assign(Error(),{publicMessage:friendly()});await render();feed.scrollTop=feed.scrollHeight;notify('Public reply published after both safety checks.')}catch(e){status.textContent=e.publicMessage}
   });
   for(const control of send.querySelectorAll('input,textarea,select,button'))control.disabled=!config.enabled;
   const privacy=details('AI consent & privacy',txt(consentState.accepted?'Public posting/provider consent saved for this account and policy. Each question must still be your non-sensitive text.':'First use: review Info & Terms and explicitly consent before sending. This applies only to the public Ask Talia feed, never team chat or DMs.'),link('Info & Terms','guidelines.html#ask-talia'),...(consentState.accepted?[btn('Revoke AI consent',async()=>{try{await consentCall('revoke');await render();notify('AI consent revoked. Existing public posts are unchanged.')}catch(e){status.textContent=e.message}})]:[]));privacy.id='consent';if(location.hash==='#consent')privacy.open=true;
   send.classList.add('ask-composer');compose.append(privacy,send,btn('Check readiness again',render));if(location.hash==='#summary'&&config.enabled)input.lastChild.focus();
  }catch{status.textContent='Ask Talia is not activated yet. Public AI chat setup is incomplete; requests are disabled.';feed.replaceChildren(txt('The public conversation could not load. No unreviewed content is displayed.'));const info=root.querySelector('#ask-info-body');if(info)info.replaceChildren(disclosure());compose.replaceChildren(...(info?[]:[details('Info & Terms',disclosure())]),btn('Retry availability',render))}
 }
 await render();if(document.body.classList.contains('ask-chat'))feed.scrollTop=feed.scrollHeight;return {refresh:render};
}
if(document.querySelector('#ask-compose')){
 setupChatNavigation();
 const config=window.blankSpaceSupabase;
 if(config&&window.supabase)mountPublicAI(window.supabase.createClient(config.url,config.publishableKey));
 else document.querySelector('#ask-status').textContent='Public AI chat is unavailable.';
}
