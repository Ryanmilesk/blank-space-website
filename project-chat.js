import {chatTalia,CHAT_PROJECT} from './chat-talia.js?v=guidance2';
import {chatView,chatNode,datedRows,shortTime,compactComposer} from './chat-view.js?v=polish1';
import {stack,line,txt,label,field,form,btn,el,when,notify,details} from './ui.js';
export function projectChat(ctx,project,host){
 let stopped=false,busy=false,historyOpen=false,timer,first=null,revision=0,nonce=null,pendingText='',records=[],aiRecords=[],firstPaint=true,frame=0;
 host.classList.add('project-chat-shell');
 const list=stack(),status=txt('Loading chat…');status.className='project-chat-status';
 status.setAttribute('role','status');list.classList.add('project-message-list');list.setAttribute('role','list');list.setAttribute('aria-label','Project conversation');list.tabIndex=0;
 const input=field('body','Message your project team','textarea');input.lastChild.maxLength=1200;
 const call=(action,p={})=>ctx.call('project_chat',action,{project,...p});
 const live=()=>!stopped&&host.isConnected;
 const timeline=chatView(list,{onLatest:async()=>{historyOpen=false;await load(true)},onBottom:()=>{historyOpen=false}});
 const clearUnread=()=>{
  for(const item of ctx.state.joinedProjects||[])if(item.id===project)item.unread=false;
  for(const dot of document.querySelectorAll('[data-project-unread]'))if(dot.dataset.projectUnread===project)dot.hidden=true;
 };
 const send=form([input],'Send',async({body})=>{
  if(!body.trim())return;
  if(navigator.onLine===false){status.textContent='You’re offline. Your draft stays here; reconnect before sending.';return}
  await ai?.ready;if(ai?.handles(body.trim())){await ai.ask(body.trim());return}
  if(pendingText!==body||!nonce){nonce=crypto.randomUUID();pendingText=body}
  const button=send.lastChild;button.textContent='Sending…';status.textContent='Sending message…';
  try{await call('send',{body,nonce});if(!live())return;
   if(input.lastChild.value===body)input.lastChild.value='';nonce=null;pendingText='';historyOpen=false;await load(true);input.lastChild.focus();
  }catch(e){if(live())status.textContent=(e.publicMessage||'Send could not be confirmed.')+' Your draft stays here. Refresh before retrying.'}
  finally{button.textContent='Send'}
 });compactComposer(send,input.lastChild,send.lastChild);
 const ai=project===CHAT_PROJECT&&ctx.db?chatTalia(ctx.db,{channel:'project',project,pilotHint:ctx.state.role==='founder',input:input.lastChild,refresh:()=>load(true),active:()=>live()&&!send.hidden}):null;
 function message(m){
  const body=el('p',m.body,'project-chat-text'),time=el('time',shortTime(m.stamp));time.dateTime=m.stamp;time.title=when(m.stamp);
  const node=stack(line(label(m.author===ctx.state.member.id?'You':m.name),time),body);node.className='project-bubble '+(m.author===ctx.state.member.id?'project-own':'project-other');node.setAttribute('role','listitem');node.setAttribute('aria-label',m.author===ctx.state.member.id?'Your project message':'Message from '+m.name);
  if(m.author!==ctx.state.member.id){const actions=details('⋯',btn('Report message',async()=>{const reason=prompt('Reason for reporting this project message · 8–500 characters')?.trim();if(!reason)return;if(!ctx.db?.rpc)return ctx.report(null,m.author);const response=await ctx.db.rpc('bs_project_chat_report',{p:{project,message:m.id,reason}});if(['PGRST202','42883'].includes(response.error?.code)){notify('Project-context reporting is not installed. Opening the existing member report.');return ctx.report(null,m.author)}await ctx.request(Promise.resolve(response));notify('Report sent. Private project content remains restricted.')}));actions.firstChild.setAttribute('aria-label','Project message actions for '+m.id);node.append(actions)}
  return chatNode(node,'project:'+m.id,m);
 }
 function draw(force=false){const rows=[...records.map(m=>({stamp:m.stamp,author:m.author,node:message(m)})),...aiRecords.map(a=>({stamp:a.created,author:'ai:'+a.id,node:chatNode(ai.render(a),'ai:'+a.id,a)}))].sort((a,b)=>Date.parse(a.stamp)-Date.parse(b.stamp));timeline.replace(datedRows(rows),{force})}
 const older=btn('Load earlier messages',async()=>{
  if(!first)return;const data=await call('list',{before:first});if(!live())return;
  if(data.messages.length){historyOpen=true;const ids=new Set(records.map(m=>m.id));records=[...data.messages.filter(m=>!ids.has(m.id)),...records];draw();list.scrollTop=0;first=records[0]?.id}
  older.hidden=data.messages.length<60;
 });
 async function load(force=false){
  if(!live()||busy||document.hidden)return;
  busy=true;const version=++revision;
  try{
   const data=await call('list'),aiRows=ai?await ai.list():[];if(!live()||version!==revision)return;
   if(!force&&!timeline.near())historyOpen=true;
   // Revalidate previously displayed older rows through the same membership/block-filtered
   // API; never retain an author/name that the current server response no longer permits.
   const prior=[];
   if(historyOpen&&data.messages.length&&records.length){
    const known=new Set(records.map(m=>m.id)),oldest=BigInt(records[0].id);let before=data.messages[0].id;
    for(let page=0;page<Math.ceil(records.length/60)&&BigInt(before)>oldest;page++){
     const older=await call('list',{before});if(!live()||version!==revision)return;
     prior.unshift(...older.messages.filter(m=>known.has(m.id)));
     const next=older.messages[0]?.id;if(!next||next===before)break;before=next;
    }
   }
   records=historyOpen?[...prior,...data.messages]:data.messages;aiRecords=aiRows;draw(force);
   if(firstPaint){firstPaint=false;fit();requestAnimationFrame(()=>{if(live())reveal(true)})}
   first=records[0]?.id;older.hidden=data.messages.length<60;send.hidden=data.readonly;ai?.update();
   status.textContent=data.readonly?'Archived project · read only':historyOpen?'Reading earlier messages. Jump to latest to resume updates.':!first&&!aiRows.length?'No messages yet. Say hello to your team.':'';
   const latest=data.messages.at(-1)?.id;if(latest&&live()&&!document.hidden){await call('seen',{cursor:latest});if(live())clearUnread()}
  }catch(e){if(live()){records=[];aiRecords=[];list.replaceChildren();send.hidden=true;status.textContent=e.publicMessage||'Chat unavailable. Check your membership or connection. Your draft stays on this page.'}}
  finally{busy=false}
 }
 function fit(){frame=0;if(!live())return;const v=window.visualViewport,chrome=document.querySelector('#shell>header')?.getBoundingClientRect().height||0,nav=document.querySelector('#mobile-destinations')?.getBoundingClientRect().height||0;host.style.setProperty('--project-chat-height',Math.max(170,Math.min(620,(v?.height||innerHeight)-chrome-nav-24))+'px');if(document.activeElement===input.lastChild)reveal()}
 function reveal(initial=false){const v=window.visualViewport,top=v?.offsetTop||0,bar=document.querySelector('#mobile-destinations')?.getBoundingClientRect(),edge=bar?.height?bar.top:top+(v?.height||innerHeight),chrome=document.querySelector('#shell>header')?.getBoundingClientRect().height||0;if(initial){const y=top+chrome+Math.max(8,(edge-top-chrome-host.getBoundingClientRect().height)/2);window.scrollBy(0,host.getBoundingClientRect().top-y)}else{const rect=send.getBoundingClientRect();if(rect.bottom>edge-8)window.scrollBy(0,rect.bottom-edge+8)}}
 const schedule=()=>{if(!frame)frame=requestAnimationFrame(fit)};window.addEventListener('resize',schedule);window.visualViewport?.addEventListener('resize',schedule);window.visualViewport?.addEventListener('scroll',schedule);
 const heading=el('div','','project-chat-heading');const refresh=btn('Retry / refresh',()=>load());refresh.className='chat-refresh';refresh.setAttribute('aria-label','Retry / refresh');heading.append(el('strong',ctx.state.joinedProjects?.find(p=>p.id===project)?.name||'Team chat'),el('small','Team chat · Project members only'),refresh);
 host.replaceChildren(heading,older,list,timeline.jump,status,send,...(ai?[ai.controls]:[]));
 timer=setInterval(()=>{if(!historyOpen)load()},document.documentElement.classList.contains('lite')?20000:8000);
 const wake=()=>load(),offline=()=>{if(live())status.textContent='You’re offline. Nothing is sent automatically; your draft stays on this page.'};
 document.addEventListener('visibilitychange',wake);window.addEventListener('online',wake);window.addEventListener('offline',offline);load();
 return ()=>{cancelAnimationFrame(frame);window.removeEventListener('resize',schedule);window.visualViewport?.removeEventListener('resize',schedule);window.visualViewport?.removeEventListener('scroll',schedule);ai?.dispose();timeline.dispose();records=[];aiRecords=[];stopped=true;revision++;clearInterval(timer);document.removeEventListener('visibilitychange',wake);window.removeEventListener('online',wake);window.removeEventListener('offline',offline)};
}
