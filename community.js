'use strict';
const $ = selector => document.querySelector(selector);
const boards = {chat:'General chat',project:'Projects & ideas',event:'Events',announcement:'Announcements',members:'Find members',admin:'Moderation'};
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
function memberCard(member) {
  const row=el('article','');
  const portraitIcons=['cube','prism','robot','knight','ghost','cat','hood','astronaut','coder','animator'];
  if(portraitIcons.includes(member.avatar)){
    const image=document.createElement('img'); image.alt=''; image.loading='lazy';
    image.src='images/avatars/'+member.avatar+'.png'; row.append(image);
  }
  row.append(el('h3','@'+member.username),el('p',[member.display_name,member.bio,member.interests,member.primary_space].filter(Boolean).join(' · ')));
  if (member.id!==self) row.append(button('Report account',()=>report('member_id',member.id)));
  if (admin && member.id!==self) row.append(button(member.suspended?'Restore membership':'Suspend membership',()=>moderate('bs_members',member.id,'suspended',!member.suspended)));
  return row;
}
function postCard(post,names) {
  const row=el('article','');
  if(post.title) row.append(el('h3',post.title));
  if(post.starts_at) row.append(el('time',new Date(post.starts_at).toLocaleString()));
  row.append(el('small',(names.get(post.author)||'Community member')+' · '+new Date(post.created_at).toLocaleString()),el('p',post.body));
  row.append(button('Report post',()=>report('post_id',post.id)));
  if(admin) row.append(button(post.removed?'Restore post':'Remove post',()=>moderate('bs_posts',post.id,'removed',!post.removed)));
  return row;
}
async function load() {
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
    const posts=await query(client.from('bs_posts').select('*').eq('kind',current).order('created_at',{ascending:false}).limit(limit));
    const ids=[...new Set(posts.map(p=>p.author))];
    const authors=ids.length?await query(client.from('bs_members').select('id,username').in('id',ids)):[];
    const names=new Map(authors.map(m=>[m.id,'@'+m.username]));
    cards=posts.map(p=>postCard(p,names));
  }
  if(version!==revision) return;
  $('#items').replaceChildren(...(cards.length?cards:[el('p','Nothing here yet.')]));
  $('#older').hidden=cards.length<limit;
}
async function openBoard(key) {
  board=key; limit=30; status(''); form.reset();
  for(const node of $('.channels').children) node.setAttribute('aria-pressed',String(node.dataset.key===key));
  $('#heading').textContent=boards[key];
  form.hidden=key==='members'||key==='admin'||(!admin && ['event','announcement'].includes(key));
  $('#title-label').hidden=key==='chat'; form.elements.title.required=key!=='chat';
  $('#date-label').hidden=key!=='event'; form.elements.date.required=key==='event';
  $('#body-label').textContent=key==='project'?'Describe your idea and who you’d like to build it with':'Message';
  $('#items').replaceChildren(); $('#older').hidden=true;
  await load();
}
$('#older').onclick=async()=>{limit+=30; try{await load();}catch(e){status(e.message);}};
form.onsubmit=async e=>{
  e.preventDefault(); const submit=e.submitter; submit.disabled=true;
  try {
    await query(client.from('bs_posts').insert({kind:board,title:form.elements.title.value.trim(),body:form.elements.body.value.trim(),starts_at:board==='event'?new Date(form.elements.date.value).toISOString():null}));
    form.reset(); await load(); status('Published.');
  }catch(error){status(error.message);}finally{submit.disabled=false;}
};
async function start() {
  const config=window.blankSpaceSupabase;
  client=window.supabase.createClient(config.url,config.publishableKey);
  const {data:{session}}=await client.auth.getSession();
  $('#entry').hidden=false;
  if(!session){status('Sign in to join the conversation.');return;}
  self=session.user.id;
  client.auth.onAuthStateChange((event,updated)=>{if(updated?.user.id!==self) location.reload();});
  const member=await query(client.from('bs_members').select('suspended').eq('id',self).maybeSingle());
  if(!member){status('Confirm your email, then save your profile to join the community.');return;}
  if(member.suspended){status('Your membership is suspended. Contact the moderator to appeal.');return;}
  admin=await query(client.rpc('bs_is_admin'));
  for(const [key,label] of Object.entries(boards)){
    if(key==='admin'&&!admin)continue;
    const node=button(label,()=>openBoard(key)); node.dataset.key=key; $('.channels').append(node);
  }
  $('#entry').hidden=true; $('#workspace').hidden=false;
  const initial=location.hash.slice(1);
  await openBoard(Object.hasOwn(boards,initial) && (initial!=='admin'||admin)?initial:'chat');
  setInterval(()=>{if(board==='chat'&&!document.hidden&&!$('#report-dialog').open)load().catch(e=>status(e.message));},15000);
}
start().catch(e=>status('Community unavailable. '+e.message));
