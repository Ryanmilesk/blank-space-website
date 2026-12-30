import {showFact,factIntent} from './talia-facts.js?v=1';
import {chatView,chatNode,datedRows} from './chat-view.js?v=polish1';
import {providerSettings,providerLabel} from './ai-provider-settings.js?v=1';
import {navigationHelp} from './ai-help.js?v=1';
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
 document.addEventListener('keydown',e=>{const menu=document.querySelector('#ask-info');if(e.key==='Escape'&&menu?.open&&!document.querySelector('dialog[open]')){menu.open=false;menu.querySelector('summary')?.focus()}});
 document.addEventListener('pointerdown',e=>{const menu=document.querySelector('#ask-info');if(menu?.open&&!menu.contains(e.target)&&!e.target.closest('.ask-sheet'))menu.open=false});
 const resize=()=>document.documentElement.style.setProperty('--ask-height',(window.visualViewport?.height||innerHeight)+'px');resize();window.visualViewport?.addEventListener('resize',resize);window.addEventListener('resize',resize);
}
// Small safe subset: bold, inline code and fenced code. Never interpret HTML.
export function formatAnswer(text){
 const out=el('div','','ask-ai-text');
 for(const block of String(text).split(/(```[^\n]*\n[\s\S]*?```)/g)){
  if(/^```[^\n]*\n[\s\S]*```$/.test(block)){out.append(el('pre',block.slice(block.indexOf('\n')+1,-3)));continue}
  for(const part of block.split(/(\*\*[^*\n]+\*\*|`[^`\n]+`)/g))out.append(part.startsWith('**')&&part.endsWith('**')?el('strong',part.slice(2,-2)):part.startsWith('`')&&part.endsWith('`')?el('code',part.slice(1,-1)):document.createTextNode(part));
 }
 return out;
}
function sheet(title,body,caption){
 return new Promise(resolve=>{const dialog=el('dialog','','ask-sheet');dialog.setAttribute('aria-label',title);
  const cancel=btn('Cancel',()=>dialog.close());dialog.append(h(title),body,line(cancel,btn(caption,()=>dialog.close('yes'))));
  dialog.addEventListener('close',()=>{const accepted=dialog.returnValue==='yes';dialog.remove();resolve(accepted)},{once:true});document.body.append(dialog);dialog.showModal();cancel.focus();
 });
}
export async function mountPublicAI(db,root=document){
 const feed=root.querySelector('#ask-feed'),compose=root.querySelector('#ask-compose'),status=root.querySelector('#ask-status');
 const rpc=async(action,p={})=>{const {data,error}=await db.rpc('bs_ask_talia_public_v2',{action,p});if(error)throw Error('Request unavailable.');return data};
 const say=message=>{status.textContent=message||'';status.hidden=!message};
 let session;try{({data:{session}}=await db.auth.getSession())}catch{say('Sign-in status unavailable. Please reload to try again.');compose.replaceChildren(link('Reload chat','ask-talia.html'));return}
 feed.stopPublicNetwork?.();
 const timeline=chatView(feed);root.querySelector('#main')?.append(timeline.jump);
 let questionDraft='',snippetDraft='',selectedSource=null,id=null,pending='',busy=false;
 async function render(){
  if(busy){say('A reply is still being screened. Please wait before refreshing; do not resend.');return}
  try{
   const [posts,mine]=await Promise.all([rpc('list'),session?rpc('mine'):[]]);
   const actions=(p,kind)=>{
    const menu=details('⋯',session?form([field('reason','Report reason · 8–500 characters','textarea')],'Send report',async v=>{await rpc('report',{id:p.id,...v});notify('Report sent for moderation');menu.open=false}):link('Sign in to report','index.html#join'));
    menu.classList.add('ask-message-actions');menu.firstChild.setAttribute('aria-label','Message actions for '+kind+' '+p.id);return menu;
   };
   const conversation=posts.slice().reverse().map(p=>{
    const stamp=()=>{const time=el('time',new Date(p.published).toLocaleTimeString(undefined,{hour:'2-digit',minute:'2-digit'}));time.dateTime=p.published;time.title=when(p.published);return time};
    const question=card(line(label(p.alias),stamp(),actions(p,'question')),el('p',p.question,'ask-message-text'));question.classList.add('ask-question');question.setAttribute('aria-label','Question from '+p.alias);
    const answer=card(line(label('Talia · AI'),stamp(),actions(p,'answer')),formatAnswer(p.answer),providerLabel(p.providers));answer.classList.add('ask-reply');answer.setAttribute('aria-label','AI reply');
    const pair=stack(question,answer);pair.classList.add('ask-pair');return{stamp:p.published,node:chatNode(pair,'public-ai:'+p.id,p)};
   });timeline.replace(posts.length?datedRows(conversation):[txt('Ask something. Screened public questions and replies appear here.')]);
   compose.replaceChildren();let menu=root.querySelector('#ask-info-body');
   if(!menu){const fallback=details('⋯',el('div','','ask-menu-content'));fallback.id='ask-info';fallback.firstChild.setAttribute('aria-label','Chat settings');menu=fallback.querySelector('.ask-menu-content');compose.append(fallback)}
   const info=details('Info & Terms',disclosure(),txt('Live facts: ask “How many projects are currently running in the website?” or “Where are approvals?” Recognized questions open a timestamped read-only lookup for you, not a saved/public AI post. No question or facts are sent to a provider.'));menu.replaceChildren(link('Dashboard home','dashboard.html#home'),info);
   root.querySelector('#ask-private-entry')?.remove();
   if(session)try{const {data,error}=await db.rpc('bs_founder_ai',{action:'status',p:{}});if(!error&&data?.owner===true){const jump=link('Private AI','ask-talia.html?private=1');jump.id='ask-private-entry';jump.setAttribute('aria-label','My private Talia AI');const header=root.querySelector('.ask-chat-header');if(header)header.insertBefore(jump,root.querySelector('#ask-info'));else menu.prepend(jump)}}catch{}
   if(session)menu.append(await navigationHelp(db,'public'),await providerSettings(db,'public'));
   if(mine.length)menu.append(details('My submissions · delete at any stage',...mine.map(p=>line(txt(p.alias+' · '+({input_review:'Awaiting question review',ready:'Approved question · awaiting generation',generating:'Safety checks in progress',output_review:'AI reply awaiting review',published:'Public',failed:'Unavailable · nothing published',rejected:'Rejected',removed:'Removed'})[p.state]+' · '+when(p.created)),btn('Delete my submission',async()=>{if(confirm('Delete this submission and any published reply?')){await rpc('delete',{id:p.id});await render()}})))));
   if(!session){compose.append(link('Sign in to ask Talia','index.html#join'));say('');return}
   let config;
   try{config=await invoke(db,{action:'status'})}catch(e){say(e.publicMessage);menu.append(btn('Check readiness again',render));return}
   menu.append(details('Availability & limits',txt(readinessMessage(config)),btn('Check readiness again',render)));
   const consentCall=async(action)=>{const {data,error}=await db.rpc('bs_ask_talia_consent',{action,p:{policy:CONSENT,scope:'public'}});if(error||data?.policy!==CONSENT||data?.scope!=='public'||typeof data.accepted!=='boolean')throw Error('Consent settings unavailable. Requests remain off.');return data};
   let consentState;try{consentState=await consentCall('status')}catch(e){say(e.message);return}
   const privacy=details('AI consent & privacy',txt(consentState.accepted?'Public posting/provider consent saved for this account and policy. Each question must still be your own non-sensitive text.':'You will be asked to consent before your first public request. Nothing is sent just by typing.'),link('Info & Terms','guidelines.html#ask-talia'),...(consentState.accepted?[btn('Revoke AI consent',async()=>{try{await consentCall('revoke');await render();notify('AI consent revoked. Existing public posts are unchanged.')}catch(e){say(e.message)}})]:[]));privacy.id='consent';menu.append(privacy);
   if(location.hash==='#consent'){privacy.open=true;menu.closest('details').open=true}
   say(config.enabled?'':readinessMessage(config));
   const input=el('textarea');input.name='question';input.id='summary';input.rows=1;input.maxLength=2000;input.required=true;input.placeholder='Ask Talia';input.setAttribute('aria-label','Your own non-sensitive public summary');input.value=questionDraft;
   const add=btn('+',openContext);add.type='button';add.classList.add('ask-add');add.setAttribute('aria-label','Add public project or code context');
   const send=el('button','↑','ask-send');send.type='submit';send.setAttribute('aria-label','Ask publicly');send.title='Send public question';
   const composer=el('form','','ask-composer');composer.append(add,input,send);compose.append(composer);
   const combined=()=>[questionDraft.trim(),selectedSource?'Public project: '+selectedSource.title+'\n'+selectedSource.description:'',snippetDraft.trim()?'Authored public code/error:\n'+snippetDraft.trim():''].filter(Boolean).join('\n\n');
   const fit=()=>{input.style.height='auto';input.style.height=Math.min(input.scrollHeight,120)+'px';send.disabled=!config.enabled||busy||!input.value.trim();input.disabled=add.disabled=!config.enabled||busy;add.classList.toggle('has-context',Boolean(snippetDraft.trim()||selectedSource))};
   input.oninput=()=>{questionDraft=input.value;fit()};fit();
   async function openContext(){
    const dialog=el('dialog','','ask-sheet');dialog.setAttribute('aria-label','Public project or code context');
    const source=field('source','Optional published public project summary',[['','No project selected']], '',false),snippet=field('snippet','Optional code or error · authored by you and sanitized for public posting','textarea',snippetDraft,false);snippet.lastChild.maxLength=2000;snippet.lastChild.rows=4;
    let sources=[];try{sources=await rpc('sources');for(const [i,p] of sources.entries())source.lastChild.append(new Option(p.title,String(i+1)));if(selectedSource)source.lastChild.value=String(sources.findIndex(p=>p.title===selectedSource.title&&p.description===selectedSource.description)+1)}catch{source.lastChild.disabled=true}
    const controls=el('form');controls.append(source,snippet,txt('This context will be public and sent to the AI provider after consent and screening. Use only public project text or your own sanitized code/error. No private files are loaded.'));
    const use=el('button','Use this context');use.type='submit';controls.append(use);controls.onsubmit=e=>{e.preventDefault();selectedSource=sources[Number(source.lastChild.value)-1]||null;snippetDraft=snippet.lastChild.value;fit();dialog.close()};
    dialog.append(h('Optional public context'),controls,line(btn('Clear context',()=>{selectedSource=null;snippetDraft='';fit();dialog.close()}),btn('Cancel',()=>dialog.close())));dialog.addEventListener('close',()=>{dialog.remove();input.focus()},{once:true});document.body.append(dialog);dialog.showModal();source.lastChild.focus();
   }
   composer.onsubmit=async e=>{
    e.preventDefault();if(busy||!config.enabled||!input.value.trim())return;
    questionDraft=input.value;if(navigator.onLine===false){say('You’re offline. Your draft stays on this page. Reconnect before sending.');return}const question=combined();if(!question||question.length>2000){say('Keep your question and context together within 2000 characters.');return}
    busy=true;fit();
    try{
     if((snippetDraft.trim()||selectedSource)&&!await sheet('Preview before public posting',stack(txt('Everyone can read this question and context.'),el('pre',question,'ask-public-preview')),consentState.accepted?'Send publicly':'Continue to consent'))return;
     if(!consentState.accepted){
      const lookup=!!factIntent(question,'public');
      const agreed=await sheet(lookup?'Live lookup consent':'Ask publicly with Talia AI?',stack(...(lookup?[txt('This lookup opens only for you, creates no public post and sends no text or facts to a provider. The following remembered scope policy still applies to future AI requests.')]:[]),txt('Everyone, including guests, can read your question and the screened AI reply. Send only your own non-sensitive text or selected public content.'),txt('Your text is sent to Groq for safety checks and a reply, and to OpenRouter only if an eligible free fallback is configured. Provider terms and privacy policies apply. Consent is saved for this account and policy; revoke it in the ⋯ menu. Text already sent cannot be recalled.'),link('Review Info & Terms','guidelines.html#ask-talia')),lookup?'Agree and open lookup':'Agree and send publicly');
      if(!agreed)return;consentState=await consentCall('accept');if(!consentState.accepted)throw Error('Consent was not saved.');
     }
     if(await showFact(db,question,{scope:'public'})){say('Live lookup shown only to you; no public AI post was created.');return}
     if(question!==pending||!id){id=crypto.randomUUID();pending=question}
     say('Checking public safety and preparing a reply…');
     const result=await invoke(db,{action:'submit',id,question,consent:CONSENT});if(result?.status!=='published')throw Error(friendly());
     questionDraft='';snippetDraft='';selectedSource=null;busy=false;await render();timeline.bottom();notify('Public reply published after both safety checks.');
    }catch(e){say(e.publicMessage||e.message||friendly())}finally{busy=false;if(input.isConnected)fit()}
   };
   if(location.hash==='#summary'&&config.enabled)input.focus();
  }catch{say('Public chat could not be loaded. Check your connection and retry. Your unsent draft stays on this page.');feed.replaceChildren(txt('The public conversation could not load. No unreviewed content is displayed.'));compose.replaceChildren(btn('Retry availability',render))}
 }
 const offline=()=>say(busy?'Connection lost while waiting. Check your submissions before retrying; nothing is resent automatically.':'You’re offline. Your unsent draft stays on this page. Reconnect before sending.');
 const online=()=>{if(!busy){say('Connection restored. Check the conversation before retrying; nothing is sent automatically.');status.append(' ',btn('Refresh public chat',render))}};
 const stop=()=>{window.removeEventListener('offline',offline);window.removeEventListener('online',online);window.removeEventListener('pagehide',stop)};feed.stopPublicNetwork=stop;window.addEventListener('offline',offline);window.addEventListener('online',online);window.addEventListener('pagehide',stop,{once:true});
 await render();return {refresh:render};
}
if(document.querySelector('#ask-compose')){
 setupChatNavigation();
 const config=window.blankSpaceSupabase;
 if(config&&window.supabase){
  const db=window.supabase.createClient(config.url,config.publishableKey);
  if(new URLSearchParams(location.search).get('private')==='1')import('./founder-ai.js?v=facts1').then(m=>m.mountFounderAI(db,{formatAnswer,sheet})).catch(()=>{document.querySelector('#ask-status').textContent='Private AI unavailable. Return to public Ask Talia and retry.'});
  else mountPublicAI(db);
 }
 else document.querySelector('#ask-status').textContent='Public AI chat is unavailable.';
}
