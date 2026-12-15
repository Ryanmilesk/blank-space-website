'use strict';
const $ = selector => document.querySelector(selector);
// Chat posts use title as their channel key. Existing general posts have an empty title.
const chats = {chat:'general', code:'Code Space', development:'Game Development',
  gaming:'Gaming', anime:'Anime', animation:'Animation & CGI',
  ai:'Artificial Intelligence', robotics:'Robotics', creative:'Creative'};
const boards = {...chats,project:'Projects & ideas',event:'Events',announcement:'Announcements',members:'Find members',admin:'Moderation'};
let board = 'chat', limit = 30, admin = false, self, client, revision = 0, target;
const form = $('#compose');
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
  if (error) throw new Error(error.code==='23505'?'This entry already exists.':error.message);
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
    await query(client.from('bs_reports').insert({...target,reason:e.target.elements.reason.value.trim()}));
    $('#report-dialog').close(); status('Report sent to moderators.');
  } catch(error) { $('#report-dialog').close(); status(error.message); }
  finally { submit.disabled=false; }
};
async function moderate(table,id,field,value) {
  if (!confirm('Apply this moderation change?')) return;
  await query(client.from(table).update({[field]:value}).eq('id',id).select('id').single());
  await load();
  status('Moderation change saved.');
}
function avatar(member) {
  const symbols={star:'✳',orbit:'◎',spark:'✦'};
  const icon=el('span',symbols[member?.avatar] || member?.username?.[0]?.toUpperCase() || '•');
  icon.className='portrait';
  if(['cube','prism','robot','knight','ghost','cat','hood','astronaut','coder','animator'].includes(member?.avatar)){
    const image=new Image();
    image.alt='';
    image.src='images/avatars/'+member.avatar+'.png';
    image.onerror=()=>image.remove();
    icon.append(image);
  }
  return icon;
}
function memberCard(member) {
  const row=el('article','');
  row.append(avatar(member));
  row.append(el('h3','@'+member.username),el('p',[member.display_name,member.bio,member.interests,member.primary_space].filter(Boolean).join(' · ')));
  if (member.id!==self) row.append(button('Report account',()=>report('member_id',member.id)));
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

let leader=false;
const pictures=new Map();
const formats={'image/png':'png','image/jpeg':'jpg','image/webp':'webp','image/gif':'gif'};
const bucket=()=>client.storage.from('bs-chat');
function preview(){
  const picture=pictures.get(board);
  $('#attach').hidden=!leader||!Object.hasOwn(chats,board);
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
  const link=el('a','Loading image…');
  link.className='attachment';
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
    img.src=cached.url;
    link.replaceChildren(img);
  }catch {link.textContent='Image unavailable';}
}
function message(post,member) {
  const row=el('article','');
  row.className='message';
  row.dataset.id=post.id;
  const content=el('div','');
  const author=el('strong',member?.display_name || (member?'@'+member.username:'Community member'));
  if(member){
    author.title='@'+member.username;
    author.style.color=nameColor(post.author);
  }
  const stamp=new Date(post.created_at);
  const time=el('time',stamp.toLocaleString(undefined,{dateStyle:'short',timeStyle:'short'}));
  time.dateTime=stamp.toISOString();
  content.append(author,time);
  if(post.body) content.append(el('p',post.body));
  showPicture(content,post.image_path);
  const actions=el('details','');
  const menu=el('summary','•••');
  menu.setAttribute('aria-label','Message actions');
  actions.append(menu,button('Report',()=>report('post_id',post.id)));
  if(admin) actions.append(button(post.removed?'Restore':'Remove',()=>moderate('bs_posts',post.id,'removed',!post.removed)));
  row.append(avatar(member),content,actions);
  return row;
}
function postCard(post,names) {
  const row=el('article','');
  if(post.kind==='chat') row.append(el('h3','# '+(chats[post.title || 'chat'] || post.title)));
  else if(post.title) row.append(el('h3',post.title));
  if(post.starts_at) row.append(el('time',new Date(post.starts_at).toLocaleString()));
  row.append(el('small',(names.get(post.author)||'Community member')+' · '+new Date(post.created_at).toLocaleString()),el('p',post.body));
  showPicture(row,post.image_path);
  row.append(button('Report post',()=>report('post_id',post.id)));
  if(admin) row.append(button(post.removed?'Restore post':'Remove post',()=>moderate('bs_posts',post.id,'removed',!post.removed)));
  return row;
}
async function load(mode='refresh') {
  const version=++revision, current=board;
  let cards=[];
  if(current==='members') {
    const members=await query(client.from('bs_members').select('*').eq('discoverable',true).eq('suspended',false).order('username').limit(limit));
    cards=members.map(memberCard);
  } else if(current==='admin') {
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
    if(chat) request=request.eq('title',current==='chat'?'':current);
    const posts=await query(request.order('created_at',{ascending:false}).limit(limit));
    const ids=[...new Set(posts.map(p=>p.author))];
    const authors=ids.length?await query(client.from('bs_members').select('id,username,display_name,avatar').in('id',ids)):[];
    const names=new Map(authors.map(m=>[m.id,chat?m:'@'+m.username]));
    if(chat){
      const feed=$('#feed');
      if(version!==revision) return;
      const bottom=feed.scrollHeight-feed.scrollTop-feed.clientHeight<48;
      const anchor=[...feed.querySelectorAll('.message')].find(row=>row.getBoundingClientRect().bottom>feed.getBoundingClientRect().top);
      const offset=anchor?.getBoundingClientRect().top;
      let day;
      for(const post of posts.reverse()){
        const date=new Date(post.created_at).toLocaleDateString(undefined,{dateStyle:'long'});
        if(day!==date) {
          const divider=el('div',date);
          divider.className='day';
          cards.push(divider);
          day=date;
        }
        cards.push(message(post,names.get(post.author)));
      }
      if(!posts.length) cards.push(el('p','Start the conversation in #'+chats[current]+'.'));
      $('#older').hidden=posts.length<limit;
      $('#items').replaceChildren(...cards);
      if(mode==='end'||(bottom && mode!=='older')) feed.scrollTop=feed.scrollHeight;
      else if(anchor){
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
const workspace=$('#workspace');
const drafts=new Map();
$('#back').onclick=()=>{
  workspace.classList.remove('inside');
  $('.channels [aria-pressed=true]')?.focus();
};
$('#search').oninput=e=>{
  for(const node of $('.channels').querySelectorAll('button'))
    node.hidden=!node.textContent.toLowerCase().includes(e.target.value.trim().toLowerCase());
};
async function openBoard(key,enter=true) {
  drafts.set(board,Object.fromEntries(new FormData(form)));
  board=key; limit=30; status(''); form.reset();
  for(const [name,value] of Object.entries(drafts.get(key)||{})) form.elements[name].value=value;
  const chat=Object.hasOwn(chats,key);
  preview();
  workspace.classList.toggle('inside',enter);
  workspace.classList.toggle('chat',chat);
  for(const node of $('.channels').querySelectorAll('button')) node.setAttribute('aria-pressed',String(node.dataset.key===key));
  $('#heading').textContent=(chat?'#  ':'')+boards[key];
  if(enter) $('#heading').focus();
  form.hidden=key==='members'||key==='admin'||(!admin && ['event','announcement'].includes(key));
  $('#title-label').hidden=chat; form.elements.title.required=!chat;
  $('#date-label').hidden=key!=='event'; form.elements.date.required=key==='event';
  $('#body-label').textContent=key==='project'?'Describe your idea and who you’d like to build it with':'Message';
  $('#body').placeholder=chat?'Message #'+boards[key]:'';
  $('#body').rows=chat?1:3;
  $('#send').setAttribute('aria-label',chat?'Send message':'Publish');
  $('#items').replaceChildren(); $('#older').hidden=true;
  $('#feed').prepend($('#older'));
  $('#older').textContent=chat?'Load earlier messages':'Load more';
  $('#feed').scrollTop=0;
  await load('end');
}
$('#older').onclick=async()=>{limit+=30; try{await load('older');}catch(e){status(e.message);}};
$('#body').onkeydown=e=>{
  if(Object.hasOwn(chats,board)&&e.key==='Enter'&&!e.shiftKey&&!e.isComposing&&matchMedia('(pointer:fine)').matches){
    e.preventDefault();
    if(!$('#send').disabled) form.requestSubmit($('#send'));
  }
};
form.onsubmit=async e=>{
  e.preventDefault();
  const key=board, chat=Object.hasOwn(chats,key), body=form.elements.body.value.trim();
  const picture=pictures.get(key);
  if(!body&&!picture){status('Enter a message first.');return;}
  const post={kind:chat?'chat':key,title:chat?(key==='chat'?'':key):form.elements.title.value.trim(),body,
    starts_at:key==='event'?new Date(form.elements.date.value).toISOString():null};
  $('#send').disabled=true;
  try {
    if(picture){
      const path=crypto.randomUUID()+'.'+formats[picture.file.type];
      await query(bucket().upload(path,picture.file,{contentType:picture.file.type}));
      post.image_path=path;
    }
    try {await query(client.from('bs_posts').insert(post));}
    catch(error){
      if(post.image_path) await bucket().remove([post.image_path]).catch(()=>{});
      throw error;
    }
    if(picture && pictures.get(key)===picture) discard(key);
    if(board!==key){
      if(drafts.get(key)?.body.trim()===body) drafts.delete(key);
      return;
    }
    if(form.elements.body.value.trim()===body) form.reset();
    status(chat?'':'Published.');
    await load('end');
  }catch(error){status(error.message);}finally{$('#send').disabled=false;}
};
async function start() {
  const config=window.blankSpaceSupabase;
  client=window.supabase.createClient(config.url,config.publishableKey);
  const {data:{session}}=await client.auth.getSession();
  $('#entry').hidden=false;
  if(!session){status('Sign in to join the conversation.');return;}
  self=session.user.id;
  client.auth.onAuthStateChange((event,updated)=>{if(updated?.user.id!==self) location.reload();});
  const member=await query(client.from('bs_members').select('suspended,username,avatar').eq('id',self).maybeSingle());
  if(!member){status('Confirm your email, then save your profile to join the community.');return;}
  if(member.suspended){status('Your membership is suspended. Contact the moderator to appeal.');return;}
  admin=await query(client.rpc('bs_is_admin'));
  if(admin){
    const result=await client.rpc('bs_is_leader');
    leader=result.data===true;
  }
  for(const [key,label] of Object.entries(boards)){
    if(key==='admin'&&!admin)continue;
    if(['chat','code','project'].includes(key)) $('.channels').append(el('h3',key==='chat'?'Community chat':key==='code'?'Spaces':'Boards & members'));
    const node=button((Object.hasOwn(chats,key)?'#  ':'')+label,()=>openBoard(key)); node.dataset.key=key; $('.channels').append(node);
  }
  $('#identity').append(avatar(member),el('strong','@'+member.username));
  $('.community').classList.add('ready');
  $('#entry').hidden=true; $('#workspace').hidden=false;
  const initial=location.hash.slice(1);
  await openBoard(Object.hasOwn(boards,initial) && (initial!=='admin'||admin)?initial:'chat',Boolean(initial));
  setInterval(()=>{if(Object.hasOwn(chats,board)&&$('.board').clientWidth&&!$('.message details[open]')&&!document.hidden&&!$('#report-dialog').open)load().catch(e=>status(e.message));},15000);
}
start().catch(e=>status('Community unavailable. '+e.message));
