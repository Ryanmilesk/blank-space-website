import {el,txt,btn,link,field} from './ui.js';
const languages=['Python','JavaScript','TypeScript','HTML','CSS','SQL','Java','C','C++','C#','Go','Rust','PHP','Ruby','Bash','Kotlin','Swift','Other'];
const uuid=id=>/^[a-f0-9-]{36}$/.test(id||'');
const friendly=e=>({CODE_DENIED:'This action is unavailable with your current membership or permissions.',CODE_INVALID:'Check the title, language, code and sharing confirmation.',CODE_SECRET:'Remove credentials or replace them with clear placeholders before sharing.',CODE_STALE:'This submission or daily selection changed. Refresh and review it again.',CODE_CONFLICT:'This submission ID was already used. Check the feed before starting a new submission.',CODE_LIMIT:'Your daily sharing or report limit has been reached.'})[e.message]||'Could not confirm the action. Your draft stays here; check your connection and refresh before retrying.';
const request=async(db,action,p={})=>{const {data,error}=await db.rpc('bs_code_showcase',{action,p});if(error)throw Error(error.message||'Unavailable');return data};
const stamp=value=>new Date(value).toLocaleString(undefined,{timeZone:'UTC'})+' UTC';
function source(e){const pre=el('pre','','showcase-source'),code=el('code',e.code||'');pre.tabIndex=0;pre.setAttribute('aria-label',e.language+' code · scroll to read');pre.append(code);return pre}
export async function mountCodeShowcase(db,host,options={}){
 const root=el('section','','code-showcase'),status=txt('Loading submissions…');status.setAttribute('role','status');
 const toolbar=el('div','','showcase-toolbar'),formHost=el('div'),featured=el('section','','showcase-feature'),feed=el('div','','showcase-feed'),pager=el('div','','showcase-pager');
 root.append(txt('Share code worth learning from. Read and copy; nothing runs here.'),toolbar,status,formHost,featured,feed,pager);host.replaceChildren(root);
 let active=true,ticket=0,day,meta,offset=0,entries=[],focused=options.focusId,editing=null,nonce=null,lastPayload='',busy=false,dialog;
 const date=el('input');date.type='date';date.setAttribute('aria-label','Submission date · UTC');date.onchange=()=>{focused=null;load(date.value)};
 const moderation=el('span','','showcase-moderation');
 const compose=btn('Post code',()=>editor());compose.classList.add('showcase-primary');compose.disabled=true;
 toolbar.append(date,txt('UTC'),btn('Refresh',()=>load(day)),compose,moderation);
 const say=text=>{if(active)status.textContent=text};
 const act=async job=>{try{await job()}catch(e){say(friendly(e))}};
 const dispose=()=>{active=false;ticket++;dialog?.close();dialog?.remove();subscription?.unsubscribe()};
 let subscription;subscription=db.auth.onAuthStateChange?.((_event,session)=>{if(!session||(options.user&&session.user?.id!==options.user)){dispose();host.replaceChildren(txt('Sign in again to open Code Showcase.'))}})?.data?.subscription;
 async function copy(e,button){
  try{if(typeof e.code!=='string')throw Error();await navigator.clipboard.writeText(e.code);button.closest('article')?.querySelector('.showcase-copy-fallback')?.remove();button.textContent='Copied';say('Code copied with its original whitespace.');setTimeout(()=>{if(button.isConnected)button.textContent='Copy'},1800)}
  catch{const article=button.closest('article');if(article&&typeof e.code==='string'){let selected=article.querySelector('.showcase-copy-fallback');if(!selected){selected=el('textarea','','showcase-copy-fallback');selected.readOnly=true;selected.rows=5;selected.setAttribute('aria-label','Code selected for manual copying');article.append(selected)}selected.value=e.code;selected.focus();selected.select();selected.setSelectionRange(0,selected.value.length)}say('Clipboard unavailable. The exact code is selected in a read-only field; copy it using your device controls.');}

 }
 function card(e,isFeatured=false){
  const article=el('article','','code-entry');article.dataset.codeId=e.id;
  if(isFeatured){article.classList.add('code-of-day');article.append(el('h2','Code of the Day'),el('small',day+' · UTC'))}
  const head=el('header'),identity=el('div'),name=el('span',e.author?.name||(e.author?.username?'@'+e.author.username:'Community member'),'code-author');
  identity.append(options.author?options.author(e.author,name):name);const time=el('time',stamp(e.created));time.dateTime=e.created;identity.append(time);
  head.append(identity,el('span',e.language,'code-language'));article.append(head,el('h3',e.title),txt(e.description));
  if(e.removed)article.append(txt('Removed · visible only to the author and moderators.'));
  if(e.deleted)article.append(txt('This submission was deleted. Code has been removed from the submission.'));
  else article.append(source(e));
  const controls=el('div','','code-entry-controls');if(!e.deleted){const copyButton=btn('Copy',()=>copy(e,copyButton));copyButton.setAttribute('aria-label','Copy code: '+e.title);controls.append(copyButton)}
  const more=el('details'),summary=el('summary','⋯');summary.setAttribute('aria-label','Submission actions: '+e.title);more.append(summary);const actions=el('div');
  actions.append(link('Link to submission','community.html#showcase/'+e.id));
  if(!e.deleted&&!e.removed&&options.report)actions.append(btn('Report submission',()=>options.report(e.id)));
  if(!e.mine&&options.block)actions.append(options.block(e.author.id));
  if(e.mine&&!e.deleted){if(!e.removed&&meta.can_publish)actions.append(btn('Edit submission',()=>editor(e)));actions.append(btn('Delete submission',()=>act(async()=>{if(!confirm('Delete this submission and remove its daily highlight, if selected?'))return;await request(db,'delete',{id:e.id,revision:e.revision});focused=null;await load(day);say('Submission deleted. Its code and highlight were removed.')})))}
  if(meta.moderator&&!e.deleted){
   if(!e.removed)actions.append(btn('Feature for '+day+' UTC',()=>reviewFeature(e)));
   actions.append(btn(e.removed?'Restore submission':'Remove submission',()=>act(async()=>{const reason=prompt('Moderation reason · 8–500 characters');if(!reason)return;await request(db,'moderate',{id:e.id,revision:e.revision,removed:!e.removed,reason});await load(day);say('Moderation change saved. Any highlight was withdrawn.')})));
  }
  more.append(actions);controls.append(more);article.append(controls);return article;
 }
 function reviewFeature(e){
  dialog?.remove();dialog=el('dialog','','showcase-review');const review=dialog;review.setAttribute('aria-label','Review Code of the Day');const confirmLabel=el('label','I reviewed this exact code and its rights/safety suitability.'),check=el('input');check.type='checkbox';confirmLabel.prepend(check);const note=txt('');note.setAttribute('role','status');
  const before=meta.feature_version;
  review.append(el('h2','Feature for '+day+' UTC?'),txt(e.title+' · '+e.language+' · revision '+e.revision),txt('This replaces the single daily highlight. It grants no permissions and runs no code.'),source(e),confirmLabel,note,btn('Feature reviewed submission',async()=>{if(!check.checked){note.textContent='Review the exact code and check the confirmation first.';return}try{await request(db,'feature',{id:e.id,day,revision:e.revision,feature_version:before,reviewed:true});review.close();await load(day);say('Code of the Day saved for '+day+' UTC.')}catch(error){note.textContent=friendly(error)}}),btn('Cancel',()=>review.close()));
  review.addEventListener('close',()=>review.remove(),{once:true});document.body.append(review);review.showModal();
 }
 function editor(e){
  if(!meta?.can_publish){say('Posting is unavailable with your current permissions.');return}
  editing=e||null;nonce=e?.id||crypto.randomUUID();lastPayload='';formHost.replaceChildren();
  const form=el('form','','showcase-compose'),title=field('title','Title','text',e?.title||''),language=field('language','Language',languages.map(x=>[x,x]),e?.language||'Python'),description=field('description','Short description','textarea',e?.description||''),code=field('code','Code · plain text, never executed','textarea',e?.code||'');
  language.lastChild.setAttribute('aria-label','Language');title.lastChild.maxLength=100;description.lastChild.maxLength=400;description.lastChild.rows=2;description.lastChild.required=false;code.lastChild.maxLength=12000;code.lastChild.rows=12;code.lastChild.spellcheck=false;code.lastChild.autocomplete='off';code.lastChild.autocapitalize='off';code.lastChild.classList.add('showcase-editor');
  const rights=el('label','I have rights to share this code with signed-in members and removed secrets/personal data.'),check=el('input');check.type='checkbox';check.required=true;rights.prepend(check);
  const save=el('button',e?'Save changes':'Post to Code Showcase','showcase-primary');save.type='submit';
  form.append(el('h2',e?'Edit submission':'Share your code'),txt(e?'Original date: '+e.day+' UTC.':'New submission date: '+meta.today+' UTC.'),title,language,description,code,rights,txt('Maximum 12,000 characters · no uploads, execution or AI judging. Editing withdraws a selected highlight for re-review.'),save,btn('Cancel',()=>{if(!busy){formHost.replaceChildren();editing=null}}));formHost.append(form);title.lastChild.focus();form.scrollIntoView({block:'start'});
  form.onsubmit=async event=>{
   event.preventDefault();if(busy)return;if(navigator.onLine===false){say('You’re offline. Your draft stays on this page; reconnect before posting.');return}const fields=new FormData(form),payload={title:fields.get('title'),language:fields.get('language'),description:fields.get('description'),code:fields.get('code'),rights:check.checked};
   if(!payload.code.trim()||!payload.title.trim()||!check.checked){say('Add a title and code, then confirm sharing rights.');return}
   const serialized=JSON.stringify(payload);if(!editing&&lastPayload&&lastPayload!==serialized)nonce=crypto.randomUUID();lastPayload=serialized;busy=true;save.disabled=true;for(const input of form.querySelectorAll('input,textarea,select'))input.disabled=true;save.textContent='Saving…';
   try{const result=await request(db,editing?'edit':'publish',{id:nonce,...payload,...(editing?{revision:editing.revision}:{})});if(!active)return;if(!uuid(result?.id)||result.id!==nonce||!Number.isSafeInteger(result.revision)||result.revision<1||!/^\d{4}-\d{2}-\d{2}$/.test(result.day||''))throw Error('Unavailable');formHost.replaceChildren();editing=null;focused=null;const refreshed=await load(result.day);say(!refreshed?'Your submission was saved, but the feed could not refresh. Use Refresh to check it.':result.duplicate?'This submission was already saved; no duplicate was created.':'Saved to Code Showcase. A moderator chooses the daily highlight.');}
   catch(error){say(friendly(error))}finally{busy=false;save.disabled=false;for(const input of form.querySelectorAll('input,textarea,select'))input.disabled=false;save.textContent=e?'Save changes':'Post to Code Showcase'}
  };
 }
 async function load(selected=day,append=false){
  const mine=++ticket;say('Loading submissions…');try{
   const data=await request(db,'list',{...(selected?{day:selected}:{}),offset:append?offset+30:0});if(!active||mine!==ticket)return;
   if(!Array.isArray(data?.entries)||data.timezone!=='UTC'||!/^\d{4}-\d{2}-\d{2}$/.test(data.day))throw Error('Unavailable');
   meta=data;moderation.replaceChildren(...(data.moderator?[link('Review reports'+(data.open_reports?' · '+data.open_reports:''),'community.html#admin')]:[]));day=data.day;date.value=day;date.max=data.today;date.min='2000-01-01';compose.disabled=!data.can_publish;offset=append?offset+30:0;entries=append?[...entries,...data.entries]:data.entries;
   if(options.prepareAuthors)await options.prepareAuthors([...entries.map(e=>e.author),...(data.featured?[data.featured.author]:[])]);if(!active||mine!==ticket)return;
   featured.replaceChildren();if(data.featured&&!focused){featured.append(card(data.featured,true));if(data.moderator)featured.append(btn('Clear daily highlight',()=>act(async()=>{if(!confirm('Clear Code of the Day for '+day+' UTC?'))return;await request(db,'feature',{day,feature_version:data.feature_version,reviewed:true});await load(day);say('Daily highlight cleared.')})))}else if(!focused)featured.append(txt('No Code of the Day available for '+day+' UTC.'));
   const shown=focused?[await request(db,'get',{id:focused})]:entries.filter(e=>e.id!==data.featured?.id);if(!active||mine!==ticket)return;
   feed.replaceChildren(...shown.map(e=>card(e)));if(!shown.length&&!data.featured)feed.append(txt('No submissions for this UTC date. Share something you learned.'));
   pager.replaceChildren();if(focused)pager.append(btn('All submissions for this date',()=>{focused=null;load(day)}));else if(data.more)pager.append(btn('Load more submissions',()=>load(day,true)));
   if(!append)root.closest('#feed')?.scrollTo({top:0,behavior:'auto'});
   say(data.can_publish?'':'Reading only · posting is unavailable with your current permissions.');return true;
  }catch(error){if(active&&mine===ticket){say(friendly(error));featured.replaceChildren();if(day)date.value=day;if(error.message==='CODE_DENIED'){featured.replaceChildren();feed.replaceChildren();formHost.replaceChildren()}pager.replaceChildren(btn('Retry loading',()=>load(selected)))}return false}
 }
 if(focused){try{const entry=await request(db,'get',{id:focused});day=entry.day}catch(error){say(friendly(error));pager.append(btn('Open daily feed',()=>{focused=null;load()}));return dispose}}
 await load();return dispose;
}
export async function showcaseReports(db){
 const root=el('section','','showcase-report-queue');root.append(el('h2','Code Showcase reports'));
 try{const reports=await request(db,'reports');if(!Array.isArray(reports))throw Error();if(!reports.length){root.append(txt('No open Code Showcase reports.'));return root}
  root.append(txt('Oldest open reports · up to 50. Resolve reviewed cases to see later reports.'));
  for(const r of reports){const row=el('article');row.append(el('h3',r.title),txt(r.reason),txt(stamp(r.created)),link('Review exact submission','community.html#showcase/'+r.post),btn('Resolve code report',async()=>{try{await request(db,'resolve',{report:r.id});row.remove()}catch(e){row.append(txt(friendly(e)))}}));root.append(row)}
 }catch{root.append(txt('Code Showcase reports are unavailable. Other moderation queues remain separate.'))}return root;
}
