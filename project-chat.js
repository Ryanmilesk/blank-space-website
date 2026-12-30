import {chatTalia,CHAT_PROJECT} from './chat-talia.js?v=1';
import {stack,line,txt,label,field,form,btn,el,when,notify} from './ui.js';
export function projectChat(ctx,project,host){
 let stopped=false,busy=false,historyOpen=false,timer,first=null,revision=0,nonce=null,pendingText='';
 const list=stack(),status=txt('Loading chat…');
 status.setAttribute('role','status');list.classList.add('project-message-list');
 const input=field('body','Message your project team','textarea');
 input.lastChild.maxLength=1200;input.lastChild.rows=2;
 const call=(action,p={})=>ctx.call('project_chat',action,{project,...p});
 const live=()=>!stopped&&host.isConnected;
 const clearUnread=()=>{
  for(const item of ctx.state.joinedProjects||[])if(item.id===project)item.unread=false;
  for(const dot of document.querySelectorAll('[data-project-unread]'))if(dot.dataset.projectUnread===project)dot.hidden=true;
 };
 const send=form([input],'Send',async({body})=>{
  if(!body.trim())return;
  await ai?.ready;if(ai?.handles(body.trim())){await ai.ask(body.trim());return}
  if(pendingText!==body||!nonce){nonce=crypto.randomUUID();pendingText=body}
  try{
   await call('send',{body,nonce});
   input.lastChild.value='';nonce=null;pendingText='';historyOpen=false;await load();
   input.lastChild.focus();
  }catch(e){notify(e.publicMessage||'Message not sent. Your draft is still here.')}
 });
 const ai=project===CHAT_PROJECT&&ctx.db?chatTalia(ctx.db,{channel:'project',project,pilotHint:ctx.state.role==='founder',input:input.lastChild,refresh:()=>load(),active:()=>live()&&!send.hidden}):null;
 function message(m){
  const body=el('p',m.body);body.className='project-chat-text';
  return stack(line(label(m.name),txt(when(m.stamp))),body,
   m.author!==ctx.state.member.id&&btn('Report message',async()=>{const reason=prompt('Reason for reporting this project message · 8–500 characters')?.trim();if(!reason)return;if(!ctx.db?.rpc)return ctx.report(null,m.author);const response=await ctx.db.rpc('bs_project_chat_report',{p:{project,message:m.id,reason}});if(['PGRST202','42883'].includes(response.error?.code)){notify('Project-context reporting is not installed. Opening the existing member report.');return ctx.report(null,m.author)}await ctx.request(Promise.resolve(response));notify('Report sent. Private project content remains restricted.')}));
 }
 const older=btn('Load earlier messages',async()=>{
  if(!first)return;
  const data=await call('list',{before:first});
  if(!live())return;
  if(data.messages.length){historyOpen=true;status.textContent='Earlier messages · refresh to return to latest.';list.prepend(...data.messages.map(message));first=data.messages[0].id}
  older.hidden=data.messages.length<60;
 });
 async function load(){
  if(!live()||busy||document.hidden)return;
  busy=true;const version=++revision;
  try{
   const data=await call('list');
   const aiRows=ai?await ai.list():[];
   if(!live()||version!==revision)return;
   const nearBottom=list.scrollHeight-list.scrollTop-list.clientHeight<80;
   const rows=[...data.messages.map(m=>({stamp:m.stamp,node:message(m)})),...aiRows.map(a=>({stamp:a.created,node:ai.render(a)}))].sort((a,b)=>Date.parse(a.stamp)-Date.parse(b.stamp));
   list.replaceChildren(...rows.map(r=>r.node));
   first=data.messages[0]?.id;
   older.hidden=data.messages.length<60;
   send.hidden=data.readonly;ai?.update();
   status.textContent=data.readonly?'Archived project · read only':!first?'No messages yet. Say hello to your team.':'';
   if(nearBottom)list.scrollTop=list.scrollHeight;
   const latest=data.messages.at(-1)?.id;
   if(latest&&live()&&!document.hidden){await call('seen',{cursor:latest});if(live())clearUnread()}
  }catch(e){
   if(live()){
    list.replaceChildren();send.hidden=true;
    status.textContent=e.publicMessage||'Chat unavailable. Check your membership or connection.';
   }
  }finally{busy=false}
 }
 host.replaceChildren(older,list,status,send,...(ai?[ai.controls]:[]),btn('Retry / refresh',async()=>{send.hidden=false;historyOpen=false;await load()}));
 timer=setInterval(()=>{if(!historyOpen)load()},document.documentElement.classList.contains('lite')?20000:8000);
 const wake=()=>{historyOpen=false;load()};
 document.addEventListener('visibilitychange',wake);window.addEventListener('online',wake);
 load();
 return ()=>{ai?.dispose();stopped=true;revision++;clearInterval(timer);document.removeEventListener('visibilitychange',wake);window.removeEventListener('online',wake)};
}
