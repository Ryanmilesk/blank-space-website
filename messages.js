import {chatView,chatNode,datedRows,shortTime,compactComposer} from './chat-view.js?v=polish1';
import {stack,card,line,cluster,h,txt,label,pill,link,btn,field,form,details,notify,when,el} from './ui.js';
// Memory-only preview of messages already read through the authorized thread API.
let previewOwner;const previews=new Map();
const rowTime=stamp=>{const date=new Date(stamp);return date.toDateString()===new Date().toDateString()?date.toLocaleTimeString(undefined,{hour:'2-digit',minute:'2-digit'}):date.toLocaleDateString(undefined,{month:'short',day:'numeric'})};
export const disclosure='Direct messages aren’t public. The founder may review reported messages or messages relevant to a specific safety investigation.';

export async function messageAction({call},member){
 try{
  const state=await call('dm','status',{member});
  const action=link('Message','dashboard.html#messages/'+(state.thread||'new/'+member));
  action.title=state.status==='accepted'?'Open conversation':state.status==='pending'?'View pending request':'Request a conversation';
  return action;
 }catch{return null}
}

export async function messages(ctx){
 const {call,render,state}=ctx;
 const box=stack(),data=await call('dm','inbox');box.classList.add('dm-inbox');
 if(previewOwner!==state.member?.id){previews.clear();previewOwner=state.member?.id}for(const key of previews.keys())if(!data.threads.some(t=>t.id===key))previews.delete(key);
 // This per-account browser marker only controls disclosure presentation, never permission.
 const privacyKey=state.member?.id?'bs-dm-disclosure:'+state.member.id:null;
 const remember=()=>{try{if(privacyKey)localStorage.setItem(privacyKey,'1')}catch{}};
 let acknowledged=data.enabled||data.threads.length>0;
 try{acknowledged||=!!privacyKey&&localStorage.getItem(privacyKey)==='1'}catch{}
 if(acknowledged)remember();
 const act=async(action,p={})=>{const result=await call('dm',action,p);if(action==='preferences'&&p.acknowledged)remember();notify('Messages updated');await render();return result};
 const note=txt(disclosure);note.className='dm-disclosure';
 const privacy=details('Message requests & privacy',note,link('Direct messages and safety review · Terms','guidelines.html#terms'),
  txt('Opting in lets members find discoverable profiles for requests. The founder can also find opted-in private members by username and display name. Other private profile fields stay private.'),form([
   field('enabled','Receive direct message requests','checkbox',data.enabled),
   field('acknowledged','I have read the safety review note','checkbox')
  ],'Save message preferences',p=>act('preferences',p)));
 privacy.open=!acknowledged;privacy.classList.add('dm-privacy');box.append(privacy);
 if(data.safety.length)box.append(details('Safety access notices',...data.safety.map(r=>txt('The founder reviewed one message for safety · '+when(r.stamp)+' · review '+r.id+' · conversation '+r.thread))));
 const parts=location.hash.split('/'),id=parts[1],member=parts[2];
 box.classList.toggle('dm-thread-open',Boolean(id));
 const listPane=el('section','','dm-conversations');listPane.setAttribute('aria-label','Conversations');
 const threadPane=el('section','','dm-thread');threadPane.setAttribute('aria-label','Selected conversation');
 const workspace=el('div','','dm-workspace');workspace.append(listPane,threadPane);box.append(workspace);
 const title=h('Messages'),search=field('conversation_search','Search conversations','search','',false),rows=el('div','','dm-rows');search.lastChild.placeholder='Search by name';
 const count=data.threads.filter(t=>t.status==='pending').length;let requestsOnly=false;
 const requests=btn('Requests'+(count?' · '+count:''),()=>{requestsOnly=!requestsOnly;requests.setAttribute('aria-pressed',String(requestsOnly));filter()});requests.setAttribute('aria-pressed','false');
 let finder;
 const start=btn('New chat',()=>{if(finder){finder.open=true;finder.querySelector('input')?.focus()}else{privacy.open=true;privacy.querySelector('input')?.focus()}});
 listPane.append(line(title,requests,start),search);
 if(data.enabled){
  const results=stack();finder=details(data.founder?'Find opted-in members · founder outreach':'Find a discoverable member',
   form([field('query','Username or display name · at least 3 characters')],'Find members',async p=>{
    const found=await call('dm','find',p);results.replaceChildren(...found.map(m=>line(txt(m.display_name+' · @'+m.username),link('Message','#messages/new/'+m.id))));
    if(!found.length)results.append(txt('No eligible opted-in members found.'));
   }),results);listPane.append(finder);
 }else listPane.append(txt('DMs are optional and require a verified adult account (18+). Use New chat to review message requests & privacy.'));
 const rowNodes=data.threads.map(t=>{
  const a=link('','#messages/'+t.id,'dm-conversation-row'),name=t.display_name||'@'+t.username,photo=el('span',name.slice(0,1).toUpperCase(),'dm-row-avatar');
  // Only render artwork supplied by an already-authorized response, never look up hidden profiles.
  if(typeof t.avatar_url==='string'&&/^(?:data:image\/(?:png|jpeg|webp);base64,|images\/)/.test(t.avatar_url)){const image=el('img');image.src=t.avatar_url;image.alt='';photo.replaceChildren(image)}
  const preview=previews.get(t.id),text=el('span','','dm-row-copy'),top=el('span','','dm-row-top'),stamp=preview?.stamp||t.changed;
  top.append(el('strong',name));if(stamp){const time=el('time',rowTime(stamp));time.dateTime=stamp;time.title=when(stamp);top.append(time)}
  text.append(top,el('span',t.status==='pending'?(t.outgoing?'Request sent · awaiting acceptance':'Message request'):preview?.body||'Open conversation','dm-row-preview'));
  a.append(photo,text);if(t.unread){a.classList.add('has-unread');a.append(el('span','Unread','dm-row-unread'))}if(t.id===id)a.setAttribute('aria-current','page');
  a.dataset.search=(name+' '+t.username).toLowerCase();a.dataset.pending=String(t.status==='pending');a.setAttribute('aria-label',name+(t.status==='pending'?' · Message request':' · Conversation')+(t.unread?' · Unread':''));return a;
 });
 const noMatch=txt('No matching conversations.');noMatch.className='dm-filter-empty';noMatch.hidden=true;noMatch.setAttribute('role','status');
 function filter(){const query=search.lastChild.value.trim().toLowerCase();for(const row of rowNodes)row.hidden=!row.dataset.search.includes(query)||(requestsOnly&&row.dataset.pending!=='true');noMatch.hidden=!rowNodes.length||rowNodes.some(row=>!row.hidden)}
 search.oninput=filter;rows.append(...rowNodes);listPane.append(rows,noMatch,...(!data.threads.length?[txt('No conversations yet.')]:[]));
 if(!id){threadPane.append(txt(data.threads.length?'Choose a conversation.':'Use New chat to send a request. Messages unlock after acceptance.'));return box}
 if(id){
  const back=link('← Messages','#messages','dm-back');threadPane.append(back);
  if(id==='new'){
   if(!/^[a-f0-9-]{36}$/.test(member||''))return stack(box,txt('Member unavailable.'));
   const target=await call('dm','status',{member});
   if(target.thread){threadPane.append(link('Open existing conversation','#messages/'+target.thread));return box}
   threadPane.append(txt('No message text is sent with a request. They must accept before you can write to each other.'),
    data.enabled?btn('Send message request',async()=>{const thread=await call('dm','request',{member});location.hash='messages/'+thread}):
    txt('Enable requests above before sending one.'));
   return box;
  }
  const thread=data.threads.find(t=>t.id===id);
  if(!thread)return stack(box,txt('Conversation unavailable. Check opt-in, blocking or account restrictions.'));
  const identity=el('div','','dm-thread-identity');identity.append(h(thread.display_name||'@'+thread.username),el('small','@'+thread.username+' · Private conversation'));
  const header=el('header','','dm-thread-header'),portrait=el('span',(thread.display_name||thread.username).slice(0,1).toUpperCase(),'dm-row-avatar');const source=rowNodes.find(n=>n.getAttribute('href')==='#messages/'+id)?.querySelector('.dm-row-avatar');if(source)portrait.replaceChildren(...[...source.childNodes].map(n=>n.cloneNode(true)));header.append(back,portrait,identity);if(thread.status!=='accepted')header.append(pill(thread.status));threadPane.append(header);
  let earlier;
  if(thread.status==='pending'){
   threadPane.append(txt(thread.outgoing?'Request pending. You can write after they accept.':'Accept this request to allow messages.'),
    !thread.outgoing&&cluster(btn('Accept request',()=>act('accept',{thread:id})),btn('Decline request',()=>act('decline',{thread:id}))));
  }else if(['accepted','closed'].includes(thread.status)){
   const area=stack(),status=txt('Loading messages…'),input=field('body','Message','textarea');
   area.classList.add('dm-thread-body');
   input.lastChild.maxLength=1200;input.lastChild.rows=2;
   const log=stack();log.className='dm-message-list';log.setAttribute('role','list');log.setAttribute('aria-label','Conversation messages');status.setAttribute('role','status');status.classList.add('dm-thread-status');
   let stopped=false,busy=false,timer,nonce=null,pending='',first=null,historyOpen=false,records=[];
   const timeline=chatView(log,{onLatest:async()=>{historyOpen=false;await load(true)},onBottom:()=>{historyOpen=false}});
   const showRecords=(force=false)=>timeline.replace(datedRows(records.map(m=>({stamp:m.stamp,author:m.own?'self':'other',node:chatNode(entry(m),'dm:'+m.id,m)}))),{force});
   const active=()=>!stopped&&area.isConnected&&location.hash==='#messages/'+id;
   const report=m=>{
    const reason=field('reason','Reason for reporting · 8–500 characters','textarea');
    reason.lastChild.maxLength=500;reason.lastChild.minLength=8;
    return details('Report this message',form([reason],'Submit private report',async p=>{
     await call('dm','report',{thread:id,message:m.id,...p});notify('Report sent to the founder');
    }));
   };
   const entry=m=>{
    const time=el('time',shortTime(m.stamp),'dm-time');time.dateTime=m.stamp;time.title=when(m.stamp);
    const menu=details('Message actions',label('Message reference · '+m.id),!m.own&&report(m));
    menu.classList.add('dm-message-actions');menu.firstElementChild.setAttribute('aria-label','Message actions for message '+m.id);
    const bubble=card(label(m.own?'You':'@'+thread.username),el('p',m.body,'dm-text'),line(time,menu));
    bubble.className='dm-bubble '+(m.own?'dm-own':'dm-other');bubble.setAttribute('role','listitem');
    bubble.setAttribute('aria-label',m.own?'Your message':'Message from @'+thread.username);
    return bubble;
   };
   const send=form([input],'Send message',async({body})=>{
    if(!body.trim())return;
    if(navigator.onLine===false){status.textContent='You’re offline. Your draft stays on this page; reconnect before sending.';return}
    if(body!==pending||!nonce){nonce=crypto.randomUUID();pending=body}
    const button=send.querySelector('button[type=submit],button:last-child');button.textContent='Sending…';status.textContent='Sending message…';
    try{await call('dm','send',{thread:id,body,nonce});
     if(!active())return;
     if(input.lastChild.value===body)input.lastChild.value='';nonce=null;pending='';historyOpen=false;await load(true);
    }catch(e){if(active())status.textContent=(e.publicMessage||'Send could not be confirmed.')+' Your draft stays here. Refresh messages before retrying.'}
    finally{button.textContent='Send message'}
   });
   compactComposer(send,input.lastChild,send.lastChild);
   send.hidden=true;
   const older=earlier=btn('Earlier messages',async()=>{
    const rows=await call('dm','read',{thread:id,before:first});
    if(!active())return;
    if(rows.messages.length){historyOpen=true;const ids=new Set(records.map(m=>m.id));records=[...rows.messages.filter(m=>!ids.has(m.id)),...records];showRecords();log.scrollTop=0;first=rows.messages[0].id}
    older.hidden=rows.messages.length<50;
   });
   async function load(force=false){
    if(!active()||document.hidden||busy)return;
    busy=true;
    try{
     const content=await call('dm','read',{thread:id});
     if(!active())return;
     const latest=content.messages.at(-1),currentRow=rowNodes.find(n=>n.getAttribute('href')==='#messages/'+id);if(latest){previews.set(id,{body:latest.body,stamp:latest.stamp});if(currentRow){currentRow.querySelector('.dm-row-preview').textContent=latest.body;const stamp=currentRow.querySelector('time');if(stamp){stamp.textContent=rowTime(latest.stamp);stamp.dateTime=latest.stamp;stamp.title=when(latest.stamp)}}}
     if(!force&&!timeline.near())historyOpen=true;
     records=historyOpen?[...records.filter(m=>content.messages[0]&&BigInt(m.id)<BigInt(content.messages[0].id)),...content.messages]:content.messages;showRecords(force);first=records[0]?.id;
     older.hidden=content.messages.length<50;send.hidden=!content.can_send;
     status.replaceChildren(...content.reviews.map(r=>txt(r.note+' '+when(r.stamp)+' · '+r.id)));
     if(!content.can_send)status.append(txt(thread.status==='closed'?'Conversation closed · read only.':'Sending is unavailable for this conversation. Check message requests and privacy settings.'));
     if(!first)status.append(txt('No messages yet.'));else if(historyOpen)status.append(txt('Reading earlier messages. Jump to latest to resume updates.'));
     const last=content.messages.at(-1)?.id;
     if(last&&active()&&!document.hidden){await call('dm','seen',{thread:id,cursor:last});if(currentRow){currentRow.classList.remove('has-unread');currentRow.querySelector('.dm-row-unread')?.remove();currentRow.setAttribute('aria-label',currentRow.getAttribute('aria-label').replace(' · Unread',''))}}
    }catch(e){
     if(active()){records=[];log.replaceChildren();previews.delete(id);const stale=rowNodes.find(n=>n.getAttribute('href')==='#messages/'+id)?.querySelector('.dm-row-preview');if(stale)stale.textContent='Conversation unavailable';send.hidden=true;status.textContent=(e.publicMessage||'Conversation unavailable. Check your connection and access.')+' Your unsent draft stays on this page.'}
    }finally{busy=false}
   }
   const refresh=btn('Refresh messages',()=>load());refresh.className='chat-refresh';refresh.setAttribute('aria-label','Refresh messages');header.append(refresh);area.append(log,timeline.jump,status,send);threadPane.append(area);
   box.mountInbox=()=>{
    let frame=0;const fit=()=>{frame=0;if(privacy.open){workspace.removeAttribute('data-fit');return}const v=window.visualViewport,bar=document.querySelector('#mobile-destinations'),r=bar?.getBoundingClientRect(),edge=r?.height?r.top:(v?.offsetTop||0)+(v?.height||innerHeight);workspace.dataset.fit='true';workspace.style.setProperty('--dm-height',Math.max(170,edge-workspace.getBoundingClientRect().top-10)+'px')};const schedule=()=>{if(!frame)frame=requestAnimationFrame(fit)};window.addEventListener('resize',schedule);window.visualViewport?.addEventListener('resize',schedule);window.visualViewport?.addEventListener('scroll',schedule);privacy.addEventListener('toggle',schedule);schedule();
    timer=setInterval(()=>{if(!historyOpen)load()},document.documentElement.classList.contains('lite')?20000:10000);
    const wake=()=>load(),offline=()=>{if(active())status.textContent='You’re offline. Your draft stays on this page. Nothing is sent automatically.'};document.addEventListener('visibilitychange',wake);window.addEventListener('online',wake);window.addEventListener('offline',offline);load();
    return ()=>{stopped=true;cancelAnimationFrame(frame);window.removeEventListener('resize',schedule);window.visualViewport?.removeEventListener('resize',schedule);window.visualViewport?.removeEventListener('scroll',schedule);privacy.removeEventListener('toggle',schedule);records=[];timeline.dispose();clearInterval(timer);document.removeEventListener('visibilitychange',wake);window.removeEventListener('online',wake);window.removeEventListener('offline',offline)};
   };
  }
  const conversationTools=details('Conversation actions',cluster(thread.status!=='closed'&&btn('Close conversation',()=>confirm('Close this conversation?')&&act('close',{thread:id})),
   btn('Block member',async()=>{
    if(!confirm('Block this member and stop contact?'))return;
    const other=await call('dm','participant',{thread:id});
    await ctx.change('safety','block',{id:other},'Blocked');location.hash='messages';
   })));if(earlier)conversationTools.lastChild.prepend(earlier);conversationTools.className='dm-thread-options';conversationTools.firstChild.setAttribute('aria-label','Conversation actions');header.append(conversationTools);
  return box;
 }
 return box;
}

export async function dmSafety(ctx){
 const root=stack(txt('Founder-only safety access. Every message read requires a reason, is audited and creates a notice visible to the participants. No transcript browsing or export.')),
  result=stack(),queue=stack();
 const call=(action,p)=>ctx.call('dm_review',action,p);
 const reason=()=>{const f=field('reason','Specific review reason · at least 12 characters','textarea');f.lastChild.minLength=12;f.lastChild.maxLength=500;return f};
 const read=async p=>{
  const data=await call('read',p);
  result.replaceChildren(label('Audited review · '+data.review),label('Message '+data.message+' · thread '+data.thread),txt(when(data.stamp)),el('pre',data.body,'dm-text'));
 };
 root.append(btn('Show report references',async()=>{
  const rows=await call('reports');
  queue.replaceChildren(...rows.map(r=>txt(r.id+' · '+when(r.created))));if(!rows.length)queue.append(txt('No message reports.'));
 }),queue,details('Review one reported message',form([field('report','Report reference'),reason()],'Read reported message',read)),
 details('Document a specific investigation',txt('Provide the exact conversation reference and a time window of at most 24 hours. The case expires after seven days.'),
  form([field('reference','Existing safety case reference'),field('reason','Investigation reason · at least 20 characters','textarea'),field('thread','Exact conversation reference'),
   field('starts','Window start','datetime-local'),field('ends','Window end','datetime-local')],'Create investigation',async p=>{
    const id=await call('investigate',{...p,starts:new Date(p.starts).toISOString(),ends:new Date(p.ends).toISOString()});
    result.replaceChildren(txt('Investigation reference · '+id));
  })),
 details('Close an investigation',form([field('investigation','Investigation reference'),reason()],'Close safety access',async p=>{await call('close',p);result.replaceChildren(txt('Investigation closed.'))})),
 details('Read one scoped investigation message',form([field('investigation','Investigation reference'),field('message','Exact message reference'),reason()],'Read scoped message',read)),result);
 return details('Direct message safety review',root);
}
