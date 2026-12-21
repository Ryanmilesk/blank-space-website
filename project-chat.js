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
  if(pendingText!==body||!nonce){nonce=crypto.randomUUID();pendingText=body}
  try{
   await call('send',{body,nonce});
   input.lastChild.value='';nonce=null;pendingText='';historyOpen=false;await load();
   input.lastChild.focus();
  }catch(e){notify(e.publicMessage||'Message not sent. Your draft is still here.')}
 });
 function message(m){
  const body=el('p',m.body);body.className='project-chat-text';
  return stack(line(label(m.name),txt(when(m.stamp))),body,
   m.author!==ctx.state.member.id&&btn('Report member',()=>ctx.report(null,m.author)));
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
   if(!live()||version!==revision)return;
   const nearBottom=list.scrollHeight-list.scrollTop-list.clientHeight<80;
   list.replaceChildren(...data.messages.map(message));
   first=data.messages[0]?.id;
   older.hidden=data.messages.length<60;
   send.hidden=data.readonly;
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
 host.replaceChildren(older,list,status,send,btn('Retry / refresh',async()=>{send.hidden=false;historyOpen=false;await load()}));
 timer=setInterval(()=>{if(!historyOpen)load()},document.documentElement.classList.contains('lite')?20000:8000);
 const wake=()=>{historyOpen=false;load()};
 document.addEventListener('visibilitychange',wake);window.addEventListener('online',wake);
 load();
 return ()=>{stopped=true;revision++;clearInterval(timer);document.removeEventListener('visibilitychange',wake);window.removeEventListener('online',wake)};
}
