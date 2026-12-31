'use strict';
const $ = selector => document.querySelector(selector);
// Chat posts use title as their channel key. Existing general posts have an empty title.
const chats = {chat:'general', code:'Code Space', development:'Game Development',
  gaming:'Gaming', anime:'Anime', animation:'Animation & CGI',
  ai:'Artificial Intelligence', robotics:'Robotics', creative:'Creative'};
const boards = {...chats,showcase:'Code Showcase',project:'Projects & ideas',event:'Events',announcement:'Announcements',members:'Find members',admin:'Moderation'};
let focusedMember;
let board = 'chat', limit = 30, admin = false, self, client, revision = 0, target;
const form = $('#compose');
let chatUI,chatTimeline,sending=false,showcaseStop;
function el(tag, text) {
  const node = document.createElement(tag);
  node.textContent = text;
  return node;
}
function button(label, action) {
  const node = el('button',label);
  node.type = 'button';
  node.onclick = async () => {
    node.disabled = true;
    try { await action(); } catch (e) { status(e.message); } finally { node.disabled = false; }
  };
  return node;
}
function status(message) { $('#notice').textContent = message; }
async function query(request) {
  const {data,error} = await request;
  if (error) throw new Error(error.code==='23505'?'This entry already exists.':error.code==='P0001'?error.message:'Request unavailable. Check permissions and connection.');
  return data;
}
function report(key,id) {
  target = {[key]:id};
  $('#report-form').reset();
  $('#report-dialog').showModal();
}
$('#cancel-report').onclick = () => $('#report-dialog').close();
$('#report-form').onsubmit = async e => {
  e.preventDefault();
  const submit=e.submitter; submit.disabled=true;
  try {
    const reason=[e.target.elements.category.value,e.target.elements.reason.value.trim()].filter(Boolean).join(' · ');
    if(target.showcase)await query(client.rpc('bs_code_showcase',{action:'report',p:{id:target.showcase,reason}}));
    else await query(client.from('bs_reports').insert({...target,reason}));
    $('#report-dialog').close(); status('Report sent to moderators.');
  } catch(error) { $('#report-dialog').close(); status(error.message); }
  finally { submit.disabled=false; }
};
async function moderate(table,id,field,value) {
  if(original){
    if(!confirm('Apply this moderation change?'))return;
    await query(client.from(table).update({[field]:value}).eq('id',id).select('id').single());
    await load();return;
  }
  const action=field==='suspended'?(value?'suspend':'reinstate'):field==='removed'?(value?'remove':'restore'):'resolve';
  const reason=prompt('Reason for '+action+' (3–500 characters)')?.trim();
  if(!reason)return;
  await query(client.rpc('bs_safety',{action,p:{id,reason}}));
  await load();
  status('Moderation change saved.');
}
let art=new Map();
let portraitsEnabled=false,profileFeatures={};
const portraitCache=new Map();

async function loadPortraits(members) {
  if (!portraitsEnabled || !members.length) return;
  const ids=[...new Set(members.map(member=>member.id).filter(Boolean))];
  try {
    const keys=new Map();
    for(let start=0;start<ids.length;start+=64) {
      const {data,error}=await client.rpc('bs_community_portrait_styles',{members:ids.slice(start,start+64)});
      if(error) {
        if(error.code==='PGRST202')portraitsEnabled=false;
        return;
      }
      for(const [id,item] of Object.entries(data||{}))keys.set(id,item);
    }
    const now=Date.now();
    const wanted=[...new Set([...keys.values()].map(item=>'item-'+item.id))];
    const fresh=wanted.filter(key=>(portraitCache.get(key)?.until||0)<=now);
    const loaded=await loadArtwork(client,fresh);
    for(const key of fresh)portraitCache.set(key,{source:loaded.get(key),until:now+(loaded.has(key)?180000:30000)});
    for(const member of members){
      const item=keys.get(member.id);
      const key='item-'+item?.id;
      const custom=portraitCache.get(key)?.source;
      member.equippedPortrait=cosmeticSource(item,custom?new Map([[key,custom]]):art,'portrait');
    }
    for(const key of portraitCache.keys())if(portraitCache.size>96)portraitCache.delete(key);
  } catch {
    // The starter avatar remains available during a network or artwork failure.
  }
}
function avatar(member) {
  const symbols={star:'✳',orbit:'◎',spark:'✦'};
  const icon=el('span',symbols[member?.avatar] || member?.username?.[0]?.toUpperCase() || '•');
  icon.className='portrait';
  if(member?.equippedPortrait || ['cube','prism','robot','knight','ghost','cat','hood','astronaut','coder','animator'].includes(member?.avatar)){
    const image=new Image();
    image.alt='';
    image.src=member.equippedPortrait||art.get(member.avatar)||'images/avatars/'+member.avatar+'.png';
    image.onerror=()=>image.remove();
    icon.append(image);
  }
  return icon;
}
async function openMember(member){
 if(original||!member?.discoverable)return;
 const {openProfile}=await import('./profile-card.js?v=craft2');
 const rpc=(name,args={})=>query(client.rpc('bs_'+name,args));
 const call=(name,action,p={})=>rpc(name,{action,p});
 const context=()=>({call});
 await openProfile({db:client,rpc,call,state:{features:profileFeatures},user:self,
  report:(_,id)=>report('member_id',id),context,
  change:async(name,action,p)=>{await call(name,action,p);await load()}},member.id);
}
function profileControl(member,node){
 if(original||!member?.discoverable)return node;
 const control=button('',()=>openMember(member));
 control.className='member-profile-link';
 control.setAttribute('aria-label','View profile of @'+member.username);
 control.append(node);
 return control;
}
function block(id){
 return button('Block member',async()=>{
   if(!confirm('Hide this member and their posts?'))return;
   await query(client.rpc('bs_safety',{action:'block',p:{id}}));await load();
 });
}
function memberCard(member) {
  const row=el('article','');
  row.append(profileControl(member,avatar(member)));
  row.append(profileControl(member,el('h3','@'+member.username)),el('p',[member.display_name,member.bio,member.interests,member.primary_space].filter(Boolean).join(' · ')));
  if(board==='members'&&member.id!==self&&picker&&$('.channels [data-key="chat"]')){
    row.append(button('Mention in general',async()=>{
      const candidates=await findPeople({term:member.username});
      if(!candidates.some(c=>c.id===member.id))return status('This person is not receiving tags.');
      await openBoard('chat');
      if(board==='chat')replyTo(member.username);
    }));
  }
  if(!original&&profileFeatures.direct_messages&&member.discoverable&&member.id!==self){
    import('./messages.js').then(m=>m.messageAction({call:(name,action,p)=>query(client.rpc('bs_'+name,{action,p}))},member.id))
      .then(action=>{if(action)row.append(action)}).catch(()=>{});
  }
  if (member.id!==self) row.append(button('Report account',()=>report('member_id',member.id)));
  if(!original&&!admin&&member.id!==self)row.append(block(member.id));
  if(!original&&admin&&member.id!==self)row.append(button('Mute for 24 hours',async()=>{
    const reason=prompt('Reason for mute')?.trim();if(!reason)return;
    await query(client.rpc('bs_safety',{action:'mute',p:{id:member.id,hours:24,reason}}));status('Muted for 24 hours.');
  }));
  if (admin && member.id!==self) row.append(button(member.suspended?'Restore membership':'Suspend membership',()=>moderate('bs_members',member.id,'suspended',!member.suspended)));
  return row;
}
const palette=['#ff997b','#66dfd5','#ff83ba','#afabff','#ffd06a','#88dcff',
  '#a4df7d','#eca1ff','#ff858e','#79b5ff','#d5ea83','#ffaf72'];
function nameColor(id) {
  let hash=0;
  for(const char of String(id)) hash=(Math.imul(hash,31)+char.charCodeAt(0))>>>0;
  return palette[hash%palette.length];
}

let chatAI=null;
let leader=false,picker,canDirect=false,showTags=false,original=false;
const limited=$('#limited');
const isLimited=()=>canDirect&&limited.checked&&Object.hasOwn(chats,board);
function targeting(){
 chatAI?.update();
 const chat=Object.hasOwn(chats,board);
 $('#targeting').hidden=!showTags||(!chat&&board!=='project');
 if(picker){picker.row.hidden=$('#targeting').hidden;picker.close();}
 limited.parentElement.hidden=!canDirect||!chat;
 $('#targeting').classList.toggle('limited',isLimited());
 $('#audience').textContent=isLimited()?'Selected audience · Tagged adults, you and moderators. Text only.':
 original?'Everyone in the channel can read this. Tags highlight names without sending alerts.':'Visible to all members · @mentions notify eligible people.';
 preview();
}
limited.onchange=()=>{
 if(!limited.checked&&$('#body').value.trim()&&!confirm('Switch this draft to the entire channel? Everyone with channel access could read it.'))limited.checked=true;
 targeting();
};
function replyTo(handle,selected=false){
 if(selected&&!canDirect)return status('Selected audience is unavailable. No reply was sent.');
 if(selected)limited.checked=true;
 targeting();picker.insert(handle);$('.message details[open]')?.removeAttribute('open');
}

const pictures=new Map();
const formats={'image/png':'png','image/jpeg':'jpg','image/webp':'webp','image/gif':'gif'};
const bucket=()=>client.storage.from('bs-chat');
function preview(){
  const picture=pictures.get(board);
  $('#attach').hidden=isLimited()||!leader||!Object.hasOwn(chats,board);
  $('#preview').hidden=!picture;
  $('#body').required=!picture;
  const img=$('#preview img');
  if(picture) img.src=picture.url;
  else img.removeAttribute('src');
}
function discard(key){
  const picture=pictures.get(key);
  if(picture) URL.revokeObjectURL(picture.url);
  pictures.delete(key);
  if(board===key) preview();
}
$('#discard').onclick=()=>discard(board);
$('#attach').onclick=()=>$('#picture').click();
$('#picture').onchange=e=>{
  const file=e.target.files[0];
  e.target.value='';
  if(!file||!leader||!Object.hasOwn(chats,board)) return;
  if(!formats[file.type]||!file.size||file.size>5242880){
    status('Choose a PNG, JPEG, GIF or WebP image up to 5 MB.');
    return;
  }
  status('');
  discard(board);
  pictures.set(board,{file,url:URL.createObjectURL(file)});
  preview();
};
$('#preview img').onerror=()=>{
  if(pictures.has(board)){discard(board);status('This image could not be opened.');}
};
const links=new Map();
async function showPicture(container,path){
  if(!path) return;
  const link=el('a','');
  const pending=el('span','Loading image…');
  pending.className='busy-inline';
  link.className='attachment';
  link.append(pending);
  function unavailable(){
    link.removeAttribute('href');
    link.textContent='Image unavailable';
  }
  container.append(link);
  try {
    let cached=links.get(path);
    if(!cached||cached.expires<Date.now()){
      const {signedUrl}=await query(bucket().createSignedUrl(path,300));
      cached={url:signedUrl,expires:Date.now()+240000};
      links.set(path,cached);
    }
    link.href=cached.url;
    link.target='_blank';
    link.rel='noopener noreferrer';
    const img=new Image();
    img.alt='Open shared image';
    img.loading='lazy';
    img.onload=()=>pending.remove();
    img.onerror=unavailable;
    img.src=cached.url;
    link.append(img);
  }catch {unavailable();}
}
function message(post,member) {
  const row=el('article','');
  row.className='message';
  row.dataset.own=String(post.author===self);
  row.dataset.id=post.id;row.setAttribute('aria-label',post.author===self?'Your message':'Message from '+(member?.display_name||member?.username||'Community member'));
  const content=el('div','');
  content.className='message-bubble';
  const author=el('strong',member?.display_name || (member?'@'+member.username:'Community member'));
  if(member){
    author.title='@'+member.username;
    author.style.color=nameColor(post.author);
  }
  const stamp=new Date(post.created_at);
  const time=el('time',stamp.toLocaleTimeString(undefined,{hour:'2-digit',minute:'2-digit'}));
  time.dateTime=stamp.toISOString();time.title=stamp.toLocaleString();
  content.append(profileControl(member,author),time);
  if(post.removed&&admin)content.append(el('small','Removed · Staff review only'));
  if(post.directed){row.dataset.selected='true';const tag=el('small','Selected audience · Moderated');tag.className='audience';content.append(tag);}
  if(post.body)content.append(showTags?mentions.render(post.body):el('p',post.body));
  showPicture(content,post.image_path);
  const actions=el('details','');
  const menu=el('summary','•••');
  menu.setAttribute('aria-label','Message actions');
  actions.append(menu,button('Report',()=>report('post_id',post.id)));
  if(picker&&member?.discoverable&&post.author!==self&&(!post.directed||canDirect))
    actions.append(button('Reply to @'+member.username,()=>replyTo(member.username,post.directed)));
  if(!original&&!admin&&post.author!==self)actions.append(block(post.author));
  if(admin) actions.append(button(post.removed?'Restore':'Remove',()=>moderate('bs_posts',post.id,'removed',!post.removed)));
  row.append(profileControl(member,avatar(member)),content,actions);
  return chatUI?chatUI.chatNode(row,'general:'+post.id,[post,member]):row;
}
function postCard(post,names) {
  const row=el('article','');
  if(post.kind==='chat') row.append(el('h3','# '+(chats[post.title || 'chat'] || post.title)));
  else if(post.title) row.append(el('h3',post.title));
  if(post.starts_at) row.append(el('time',new Date(post.starts_at).toLocaleString()));
  row.append(el('small',(names.get(post.author)||'Community member')+' · '+new Date(post.created_at).toLocaleString()),showTags?mentions.render(post.body):el('p',post.body));
  showPicture(row,post.image_path);
  row.append(button('Report post',()=>report('post_id',post.id)));
  if(admin) row.append(button(post.removed?'Restore post':'Remove post',()=>moderate('bs_posts',post.id,'removed',!post.removed)));
  return row;
}
async function load(mode='refresh') {
  const version=++revision, current=board;
  let cards=[];
  if(current==='showcase'){
    showcaseStop?.();showcaseStop=null;
    const {mountCodeShowcase}=await import('./code-showcase.js?v=1');if(version!==revision)return;
    const stop=await mountCodeShowcase(client,$('#items'),{user:self,focusId:focusedMember,
      report:id=>report('showcase',id),block:id=>block(id),
      prepareAuthors:authors=>loadPortraits(authors.filter(m=>m.discoverable||m.id===self)),
      author:(m,name)=>{const who={...m,display_name:m.name};const row=el('span','');row.className='showcase-author';row.append(profileControl(who,avatar(who)),profileControl(who,name));return row}});
    if(version!==revision)stop();else showcaseStop=stop;return;
  }
  if(current==='members') {
    let directory = client.from('bs_members').select('*').eq('discoverable',true).eq('suspended',false);
    if (focusedMember) directory = directory.eq('id', focusedMember);
    const members = await query(directory.order('username').limit(limit));
    await loadPortraits(members);
    cards=members.map(memberCard);
  } else if(current==='admin') {
    const {showcaseReports}=await import('./code-showcase.js?v=1');cards.push(await showcaseReports(client));
    const [reports,members]=await Promise.all([
      query(client.from('bs_reports').select('*').eq('resolved',false).order('created_at').limit(limit)),
      query(client.from('bs_members').select('*').order('username').limit(limit))
    ]);
    for (const item of reports) {
      const row=el('article','');
      const subject=item.post_id?await query(client.from('bs_posts').select('*').eq('id',item.post_id).single()):await query(client.from('bs_members').select('*').eq('id',item.member_id).single());
      row.append(el('h3','Open report'),el('p',item.reason),item.post_id?postCard(subject,new Map()):memberCard(subject),button('Resolve report',()=>moderate('bs_reports',item.id,'resolved',true)));
      cards.push(row);
    }
    cards.push(el('h3','Members'),...members.map(memberCard));
  } else {
    const chat=Object.hasOwn(chats,current);
    let request=client.from('bs_posts').select('*').eq('kind',chat?'chat':current);
    if(!chat&&!original)request=request.is('parent_id',null);
    if(chat) request=request.eq('title',current==='chat'?'':current);
    const posts=await query(request.order('created_at',{ascending:false}).limit(limit));
    const ids=[...new Set(posts.map(p=>p.author))];
    const authors=ids.length?await query(client.from('bs_members').select('id,username,display_name,avatar,discoverable').in('id',ids)):[];
    if(chat)await loadPortraits(authors);
    const aiRows=current==='chat'&&chatAI?await chatAI.list():[];
    const names=new Map(authors.map(m=>[m.id,chat?m:'@'+m.username]));
    if(chat){
      const feed=$('#feed');
      if(version!==revision) return;
      const bottom=feed.scrollHeight-feed.scrollTop-feed.clientHeight<48;
      const anchor=[...feed.querySelectorAll('.message')].find(row=>row.getBoundingClientRect().bottom>feed.getBoundingClientRect().top);
      const offset=anchor?.getBoundingClientRect().top;
      let day,previous;
      const entries=[...posts.reverse().map(post=>({created:post.created_at,post})),...aiRows.map(ai=>({created:ai.created,ai}))].sort((a,b)=>Date.parse(a.created)-Date.parse(b.created));
      for(const entry of entries){
        const post=entry.post;
        const date=new Date(entry.created).toLocaleDateString(undefined,{dateStyle:'long'});
        if(day!==date) {
          const divider=el('div',date);
          divider.className='day chat-date';divider.setAttribute('role','separator');divider.setAttribute('aria-label',date);previous=null;
          cards.push(divider);
          day=date;
        }
        const node=entry.ai?chatAI.render(entry.ai):message(post,names.get(post.author));
        if(entry.ai&&chatUI)chatUI.chatNode(node,'general-ai:'+entry.ai.id,entry.ai);
        node.classList.toggle('chat-grouped',Boolean(post&&previous?.post?.author===post.author&&Date.parse(entry.created)-Date.parse(previous.created)<300000));
        cards.push(node);previous=entry;
      }
      if(!posts.length&&!aiRows.length) cards.push(el('p','Start the conversation in #'+chats[current]+'.'));
      $('#older').hidden=posts.length<limit;
      if(chatTimeline)chatTimeline.replace(cards,{force:mode==='end'});else $('#items').replaceChildren(...cards);
      recordRead(current, posts);
      if(!chatTimeline&& (mode==='end'||(bottom && mode!=='older'))) feed.scrollTop=feed.scrollHeight;
      else if(!chatTimeline&&anchor){
        const match=cards.find(row=>row.dataset.id===anchor.dataset.id);
        if(match) feed.scrollTop+=match.getBoundingClientRect().top-offset;
      }
      return;
    }
    cards=posts.map(p=>postCard(p,names));
  }
  if(version!==revision) return;
  $('#items').replaceChildren(...(cards.length?cards:[el('p','Nothing here yet.')]));
  $('#older').hidden=cards.length<limit;
  $('#feed').append($('#older'));
}
let latestTags = [];
let checkedTagsAt = 0;
const lastRead = new Map();
const readKey = key => 'bs-community-read:' + self + ':' + key;
function readTime(key) {
  if (!lastRead.has(key)) {
    let stamp = 0;
    try { stamp = Number(localStorage.getItem(readKey(key))) || 0; } catch {}
    lastRead.set(key, stamp);
  }
  return lastRead.get(key);
}
function showUnread() {
  for (const node of document.querySelectorAll('.channels button[data-key]')) {
    const key = node.dataset.key;
    const unread = latestTags.some(tag => (tag.title || 'chat') === key && Date.parse(tag.created_at) > readTime(key));
    node.classList.toggle('has-unread', unread);
    const label = (Object.hasOwn(chats, key) ? '# ' : '') + boards[key];
    if (unread) node.setAttribute('aria-label', label + ', unread mentions');
    else node.removeAttribute('aria-label');
  }
}
async function refreshMentions() {
  if (!showTags || original || document.hidden || Date.now() - checkedTagsAt < 30000) return;
  checkedTagsAt = Date.now();
  const {data, error} = await client.rpc('bs_tags', {action:'inbox', p:{}});
  if (error || !Array.isArray(data)) return;
  latestTags = data.filter(tag => tag.kind === 'chat');
  showUnread();
}
function recordRead(key, posts) {
  if (!$('.board').clientWidth || document.hidden || !posts.length) return;
  const stamp = Math.max(readTime(key), ...posts.map(post => Date.parse(post.created_at) || 0));
  if (stamp === readTime(key)) return;
  lastRead.set(key, stamp);
  try { localStorage.setItem(readKey(key), String(stamp)); } catch {}
  showUnread();
}

const workspace=$('#workspace');
const drafts=new Map(),audiences=new Map();
$('#back').onclick=()=>{
  workspace.classList.remove('inside');
  $('.channels [aria-pressed=true]')?.focus();
};
$('#search').oninput=e=>{
  for(const node of $('.channels').querySelectorAll('button[data-key]'))
    node.hidden=!node.textContent.toLowerCase().includes(e.target.value.trim().toLowerCase());
};
async function openBoard(key, enter = true, memberId) {
  showcaseStop?.();showcaseStop=null;
  focusedMember = memberId;
  audiences.set(board,limited.checked);
  drafts.set(board,Object.fromEntries(new FormData(form)));
  board=key; limit=30; status(''); form.reset();
  for(const [name,value] of Object.entries(drafts.get(key)||{})) form.elements[name].value=value;
  const chat=Object.hasOwn(chats,key);
  if(key==='showcase'){chatTimeline?.dispose();chatTimeline=null;$('#feed').setAttribute('aria-label','Code Showcase submissions')}
  else if(chat){if(!chatTimeline&&chatUI){chatTimeline=chatUI.chatView($('#feed'),{content:$('#items')});form.before(chatTimeline.jump)}$('#feed').setAttribute('aria-label','Conversation messages')}
  form.classList.toggle('chat-composer',chat);if(chatTimeline)chatTimeline.jump.hidden=!chat;
  limited.checked=audiences.get(key)||false;targeting();
  workspace.classList.toggle('inside',enter);
  workspace.classList.toggle('chat',chat);workspace.classList.toggle('showcase',key==='showcase');
  for(const node of $('.channels').querySelectorAll('button[data-key]')) node.setAttribute('aria-pressed',String(node.dataset.key===key));
  $('#heading').textContent=(chat?'#  ':'')+boards[key];
  if (chat) $('.community-title h2').textContent = key === 'chat' ? 'Community' : boards[key];
  for (const space of $('.space-rail').children) space.setAttribute('aria-pressed', String(space.dataset.space === key));
  if(enter) $('#heading').focus();
  form.hidden=key==='showcase'||key==='members'||key==='admin'||(!admin && ['event','announcement'].includes(key));
  $('#title-label').hidden=chat; form.elements.title.required=!chat;
  $('#date-label').hidden=key!=='event'; form.elements.date.required=key==='event';
  $('#body-label').textContent=key==='project'?'Describe your idea and who you’d like to build it with':'Message';
  $('#body').placeholder=chat?'Message #'+boards[key]:'';
  $('#body').rows=chat?1:3;
  $('#send').setAttribute('aria-label',chat?'Send message':'Publish');
  const pending=el('span','Loading '+boards[key]+'…');
  pending.className='scene-loader';
  pending.setAttribute('role','status');
  $('#items').replaceChildren(pending);
  $('#older').hidden=true;
  $('#feed').prepend($('#older'));
  $('#older').textContent=chat?'Load earlier messages':'Load more';
  $('#feed').scrollTop=0;
  try { await load('end'); }
  catch(error) { if(pending.isConnected)throw error; }
  finally { pending.remove(); }
}
$('#older').onclick=async({currentTarget:button})=>{
  button.disabled=true;
  button.classList.add('busy-inline');
  limit+=30;
  const current=board;
  try { await load('older'); }
  catch(error) { if(board===current)status(error.message); }
  finally {
    button.disabled=false;
    button.classList.remove('busy-inline');
  }
};
$('#body').onkeydown=e=>{
  if(Object.hasOwn(chats,board)&&e.key==='Enter'&&!e.shiftKey&&!e.isComposing&&matchMedia('(pointer:fine)').matches){
    e.preventDefault();
    if(!$('#send').disabled) form.requestSubmit($('#send'));
  }
};
form.onsubmit=async e=>{
  e.preventDefault();if(sending)return;
  if(navigator.onLine===false){status('You’re offline. Your draft stays here; reconnect before sending.');return}
  const key=board, chat=Object.hasOwn(chats,key), body=form.elements.body.value.trim();
  const picture=pictures.get(key),directed=isLimited();
  if(directed&&picture){status('Remove the image before sending to selected people.');return;}
  if(!body&&!picture){status('Enter a message first.');return;}
  const post={kind:chat?'chat':key,title:chat?(key==='chat'?'':key):form.elements.title.value.trim(),body,
    starts_at:key==='event'?new Date(form.elements.date.value).toISOString():null};
  sending=true;$('#send').disabled=true;$('#send').setAttribute('aria-busy','true');status('Sending…');
  try {
    if(key==='chat'&&chatAI?.handles(body)){
      if(picture||directed){status('Ask Talia accepts only your own text in General, without images or a selected audience.');return}
      await chatAI.ask(body);status('');return;
    }
    if(picture){
      const path=crypto.randomUUID()+'.'+formats[picture.file.type];
      await query(bucket().upload(path,picture.file,{contentType:picture.file.type}));
      post.image_path=path;
    }
    try {
      if(directed){
        const recipients=await query(client.rpc('bs_tags',{action:'resolve',p:{body}}));
        if(!recipients.length)return status('Select one to five eligible @usernames. Check spelling and opt-ins. Nothing sent.');
        if(board!==key||!isLimited()||form.elements.body.value.trim()!==body)return status('Draft changed. Nothing sent.');
        if(!confirm('Send only to '+recipients.map(r=>'@'+r.username).join(', ')+' and allow moderator review?'))return;
        await query(client.rpc('bs_tags',{action:'send',p:{body,channel:post.title,recipients:recipients.map(r=>r.id)}}));
      }else await query(client.from('bs_posts').insert(post));
    }
    catch(error){
      if(post.image_path) await bucket().remove([post.image_path]).catch(()=>{});
      throw error;
    }
    if(picture && pictures.get(key)===picture) discard(key);
    if(board!==key){
      if(drafts.get(key)?.body.trim()===body) drafts.delete(key);
      return;
    }
    if(form.elements.body.value.trim()===body){form.reset();limited.checked=directed;targeting();}
    status('');
    window.memberFeedback?.(chat?'Message sent.':'Published.','success');
    await load('end');
  }catch(error){status(error.message+' Send could not be confirmed. Your draft stays here; check the conversation before retrying.');}finally{sending=false;$('#send').disabled=false;$('#send').removeAttribute('aria-busy');}
};
async function findPeople(p){
  if(!original)return query(client.rpc('bs_tags',{action:'find',p}));
  // The initial community schema has only shared posts and a public member directory.
  if(p.directed||!/^[a-z0-9_]{0,24}$/i.test(p.term))return [];
  const needle=p.term.toLowerCase();
  const matches=await query(client.from('bs_members').select('id,username')
    .eq('discoverable',true).eq('suspended',false).neq('id',self)
    .like('username',needle.replaceAll('_','\\_')+'%').order('username').limit(8));
  return matches.filter(m=>m.username.startsWith(needle));
}
async function start() {
  const config=window.blankSpaceSupabase;
  client=window.supabase.createClient(config.url,config.publishableKey);
  const {data:{session}}=await client.auth.getSession();
  if(!session){status('Sign in to join the conversation.');return;}
  self=session.user.id;
  client.auth.onAuthStateChange((event,updated)=>{if(updated?.user.id!==self) location.reload();});
  const member=await query(client.from('bs_members').select('suspended,username,display_name,avatar').eq('id',self).maybeSingle());
  if(!member){status('Confirm your email, then save your profile to join the community.');return;}
  if(member.suspended){status('Your membership is suspended. Contact the moderator to appeal.');return;}
  chatUI=await import('./chat-view.js?v=polish1');chatTimeline=chatUI.chatView($('#feed'),{content:$('#items')});form.before(chatTimeline.jump);chatUI.compactComposer(form,$('#body'),$('#send'));
  const offline=()=>status('You’re offline. Nothing is sent automatically. Your draft stays on this page.');
  const online=()=>{if(Object.hasOwn(chats,board)){status('Reconnecting…');load().then(()=>status('')).catch(e=>status(e.message+' Use the channel again to refresh.'))}};window.addEventListener('offline',offline);window.addEventListener('online',online);
  window.addEventListener('pagehide',()=>{showcaseStop?.();chatTimeline?.dispose();window.removeEventListener('offline',offline);window.removeEventListener('online',online)},{once:true});
  admin=await query(client.rpc('bs_is_admin'));
  if(admin){
    const result=await client.rpc('bs_is_leader');
    leader=result.data===true;
  }
  const flags=await client.from('bs_features').select('kind,enabled');
  if(flags.error && !['PGRST205','42P01'].includes(flags.error.code)) throw new Error('Board settings unavailable.');
  original=Boolean(flags.error);
  if(original){
    showTags=true;
    picker=mentions.attach($('#body'),findPeople);
    $('.audience-settings').hidden=true;
    $('#entry a[href*="safety"]').hidden=true;
  }
  const disabled=new Set((flags.data||[]).filter(f=>!f.enabled).map(f=>f.kind));
  profileFeatures=Object.fromEntries((flags.data||[]).map(f=>[f.kind,f.enabled]));
  portraitsEnabled=!original&&flags.data?.some(x=>x.kind==='shop'&&x.enabled);
  if(!original&&profileFeatures.chat!==false){
    const {chatTalia}=await import('./chat-talia.js?v=facts1');chatAI=chatTalia(client,{channel:'general',pilotHint:leader,input:$('#body'),refresh:()=>board==='chat'?load('end'):Promise.resolve(),active:()=>board==='chat'&&!isLimited()});form.prepend(chatAI.controls);await chatAI.ready;
  }
  if(!original)showTags=flags.data?.some(x=>x.kind==='mentions'&&x.enabled);
  if(showTags&&!original){
    canDirect=(await query(client.rpc('bs_tags',{action:'options',p:{}}))).directed;
    picker=mentions.attach($('#body'),findPeople,isLimited);
    const inbox=el('a','@ Mentions');inbox.href='dashboard.html#mentions';$('.channels').append(inbox);
  }
  if(!original)for(const d of (await query(client.rpc('bs_spaces'))||[])){
    chats[d.slug]=d.name;boards[d.slug]=d.name;
  }
  if(!original&&!disabled.has('workspaces')&&!disabled.has('project')){
    const mine=el('a','My Projects');mine.href='dashboard.html#my_projects';$('.channels').append(mine);
  }
  if(!original&&!disabled.has('direct_messages')){
    const inbox=el('a','Messages');inbox.href='dashboard.html#messages';$('.channels').append(inbox);
  }
  const available=Object.keys(boards).filter(key=>!disabled.has(Object.hasOwn(chats,key)||key==='showcase'?'chat':key) && (key!=='admin'||admin) && (key!=='showcase'||!original));
  if (!original) art = await loadArtwork(client, [
    'logo','portrait','cube','prism','robot','knight','ghost','cat','hood','astronaut','coder','animator',
    ...available.filter(key => key !== 'chat' && Object.hasOwn(chats, key)).map(key => 'department-' + key),
  ]);
  if(art.has('logo')) $('.profile-header img').src=art.get('logo');
  if(!flags.error){
    const link=el('a',leader?'Bits & founder controls':'My Bits');
    link.href='centre.html';
    $('.channels').append(link);
  }
  const categories = {text:el('details'), boards:el('details')};
  categories.text.open = true;
  categories.boards.open = true;
  categories.text.append(el('summary', 'Text channels'));
  categories.boards.append(el('summary', 'Boards & members'));
  $('.channels').prepend(categories.text, categories.boards);
  const icons = {chat:'◈', code:'⌘', gaming:'▣', robotics:'⬡', ai:'✧'};
  for (const [key, label] of Object.entries(boards)) {
    if (!available.includes(key)) continue;
    const text = Object.hasOwn(chats, key);
    const node = button((text ? '#  ' : '') + label, () => openBoard(key));
    node.dataset.key = key;
    node.setAttribute('aria-label',(text ? '#  ' : '') + label);
    const mark=el('span',(icons[key]|| (text?'#':'◇'))+'\uFE0E');mark.className='channel-mark';mark.setAttribute('aria-hidden','true');
    const name=el('span',label);name.className='channel-name';node.replaceChildren(mark,name);
    categories[text ? 'text' : 'boards'].append(node);
    if (text) {
      const space = button(icons[key] || label.slice(0, 2).toUpperCase(), () =>
        openBoard(key, matchMedia('(min-width: 721px)').matches));
      const source = art.get(key === 'chat' ? 'logo' : 'department-' + key);
      if (source) {
        const icon = el('img');
        icon.alt = '';
        icon.src = source;
        space.replaceChildren(icon);
      }
      space.dataset.space = key;
      space.title = label;
      space.setAttribute('aria-label', label + ' Space');
      $('.space-rail').append(space);
    }
  }
  if (flags.data?.some(flag=>flag.kind==='voice_rooms' && flag.enabled)) {
    const moderateVoice = admin ? async id => {
      const reason = prompt('Reason for the 24-hour moderation mute (3–500 characters)')?.trim();
      if (!reason || reason.length < 3 || reason.length > 500) return;
      await query(client.rpc('bs_safety', {action:'mute', p:{id, hours:24, reason}}));
      window.memberFeedback?.('Moderation mute applied.', 'success');
    } : undefined;
    import('./lounge.js?v=call4').then(module=>module.mountRooms(client,report,moderateVoice))
      .catch(()=>status('Voice rooms are temporarily unavailable.'));
  }
  window.addEventListener('storage',async event=>{
    if (event.key!=='bs-profile-change') return;
    const {data}=await client.from('bs_members').select('id,username,display_name,avatar').eq('id',self).maybeSingle();
    if (data) {
      await loadPortraits([data]);
      $('#identity').replaceChildren(avatar(data),el('strong',data.display_name || '@'+data.username));
    }
  });
  member.id=self;
  await loadPortraits([member]);
  $('#identity').append(avatar(member),el('strong',member.display_name || '@'+member.username));
  $('.community').classList.add('ready');
  $('#entry').hidden=true; $('#workspace').hidden=false;
  const [initial,anchor,intent]=location.hash.slice(1).split('/');
  const requestedMember = ['members','showcase'].includes(initial) && /^[0-9a-f-]{36}$/.test(anchor || '') ? anchor : undefined;
  await openBoard(available.includes(initial) ? initial : available[0], Boolean(initial)&&initial!=='rooms', requestedMember);
  if(initial==='rooms'&&!flags.data?.some(f=>f.kind==='voice_rooms'&&f.enabled))status('Voice rooms are unavailable for this account.');
  window.addEventListener('hashchange',()=>{const destination=location.hash.slice(1);const [section,target]=destination.split('/');if(section==='showcase'&&available.includes('showcase'))openBoard('showcase',true,/^[a-f0-9-]{36}$/.test(target||'')?target:undefined).catch(e=>status(e.message));if(section==='admin'&&available.includes('admin'))openBoard('admin',true).catch(e=>status(e.message));if(destination==='chat'&&available.includes('chat'))openBoard('chat',true).catch(e=>status(e.message));if(destination==='rooms'){workspace.classList.remove('inside');const category=document.querySelector('.voice-category');if(category){category.open=true;category.querySelector('summary')?.focus();category.scrollIntoView({block:'nearest'})}else status('Voice rooms are loading or unavailable for this account.')}});
  if(anchor&&/^[0-9a-f-]{36}$/.test(anchor)&&Object.hasOwn(chats,board)){
    const row=$('[data-id="'+anchor+'"]');
    if(row){row.tabIndex=-1;row.focus();row.scrollIntoView({block:'center'});}
    else status('The tagged message is older or unavailable. Load earlier messages to look back.');
    if(intent==='reply'&&picker&&!original){
      const origin=(await query(client.rpc('bs_tags',{action:'inbox',p:{}}))).find(t=>t.id===anchor);
      if(origin?.username&&(origin.title||'chat')===board&&origin.kind==='chat')replyTo(origin.username,origin.directed);
      else status('Reply unavailable. No message was sent.');
    }
  }
  refreshMentions().catch(() => {});
  setInterval(() => {
    refreshMentions().catch(() => {});
    if (Object.hasOwn(chats, board) && $('.board').clientWidth && !$('.message details[open]') &&
        !document.hidden && !$('#report-dialog').open) load().catch(error => status(error.message));
  }, document.documentElement.classList.contains('lite') ? 60000 : 15000);
}
start().catch(e=>status('Community unavailable. '+e.message)).finally(()=>{
  $('#entry').hidden=!workspace.hidden;
});
