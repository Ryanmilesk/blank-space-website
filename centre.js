'use strict';
const get=id=>document.getElementById(id);
let db;
const notice=text=>get('notice').textContent=text;
async function request(task){
  const {data,error}=await task;
  if(error) throw new Error('Request failed. Check access and connectivity, then retry.');
  return data;
}
function bind(node,action,event='click'){
  node.addEventListener(event,async()=>{
    node.disabled=true;
    notice('');
    try{await action();}
    catch(error){notice(error.message);}
    finally{node.disabled=false;}
  });
}
function row(container,label){
  const div=document.createElement('div');
  div.className='row';
  div.textContent=label;
  container.append(div);
  return div;
}
function action(parent,label,callback){
  const button=document.createElement('button');
  button.textContent=label;
  bind(button,callback);
  parent.append(button);
}
async function wallet(claim=false){
  const data=await request(db.rpc('bs_wallet',{claim}));
  get('balance').textContent=data.balance.toLocaleString();
  get('earned').textContent=data.earned+' lifetime qualifying Bits';
  get('claim').hidden=data.claimed;
  get('claim').parentElement.firstElementChild.firstChild.textContent=data.claimed?'Checked in today':'Daily check-in';
  get('wallet').hidden=false;
  const entries=await request(db.from('bs_ledger').select('activity_date,amount,reason').order('created_at',{ascending:false}).limit(30));
  get('history').replaceChildren();
  for(const entry of entries) row(get('history'),entry.activity_date+' · '+entry.reason+'  '+(entry.amount>0?'+':'')+entry.amount);
  if(!entries.length) get('history').textContent='No claims yet.';
}
async function flags(){
  const items=await request(db.from('bs_features').select('kind,enabled').order('kind'));
  const on = key => items.some(f => f.kind === key && f.enabled);
  get('free-shop').hidden = !(on('shop') && on('founder_perks'));
  get('give-bits').hidden = !on('founder_gifts');
  get('flags').replaceChildren();
  for(const {kind,enabled} of items){
    action(row(get('flags'),kind+' · '+(enabled?'On':'Off')),enabled?'Disable':'Enable',async()=>{
      const explanation=prompt('Reason for changing '+kind+' (3–200 characters)')?.trim();
      if(!explanation)return;
      if(explanation.length<3||explanation.length>200)throw new Error('Enter 3–200 characters.');
      await request(db.rpc('bs_toggle',{board:kind,state:!enabled,explanation}));
      await flags();
    });
  }
}
const canvas=document.querySelector('canvas');
function reset(){
  get('file').value='';
  canvas.hidden=get('save').hidden=true;
}
async function versions(){
  const slot=get('slot').value;
  const pending=document.createElement('span');
  pending.className='scene-loader';
  pending.setAttribute('role','status');
  pending.textContent='Loading artwork…';
  get('versions').replaceChildren(pending);
  get('usage').textContent=get('slot').selectedOptions[0].parentElement.label;
  let rows;
  try {
    rows=await request(db.from('bs_art').select('*').eq('slot',slot).order('created_at',{ascending:false}));
    if(!pending.isConnected)return;
  } finally { pending.remove(); }
  for(const item of rows){
    const line=row(get('versions'),new Date(item.created_at).toLocaleString()+(item.active?' · Assigned':''));
    const image=new Image();
    image.alt=slot;
    image.src='data:image/png;base64,'+item.png;
    line.prepend(image);
    action(line,item.active?'Restore default':'Assign',async()=>{
      await request(db.rpc('bs_assign_art',{destination:slot,version_id:item.active?null:item.id}));
      await versions();
    });
    if(!item.active) action(line,'Delete',async()=>{
      if(!confirm('Delete this unassigned version?'))return;
      await request(db.from('bs_art').delete().eq('id',item.id).select('id').single());
      await versions();
    });
  }
}
async function library(){
  for(const [label,names] of Object.entries({
    'Wallet':['bits'],'Progression ranks':['origin','explorer','creator','architect','visionary','infinite'],
    'Public branding':['logo','favicon'],
    'Game covers':['three','chess','stack','pairs','switchboard','words','tiles','signal','sudoku','merge','activity-knockout','activity-colour'],'Department icons':['code','ai','gaming','robotics','development','animation','anime','creative','design','photography','business','audio'].map(k=>'department-'+k),
    'Achievements':['daily','tutorial','streak','game','lesson','mission','competition','puzzle','practice','milestone'].map(k=>'award-'+k),
    'Dashboard artwork':['event','announcement','lesson','radio'],'Shop category artwork':['badge','title','border','theme','portrait','banner','name'],
    'Voice participant artwork':['voice-default'],'Seasonal missions':['season'],'Reserved drafts':['frame','podcast'],'Profile and community avatars':['cube','prism','robot','knight','ghost','cat','hood','astronaut','coder','animator']
  })){
    const group=document.createElement('optgroup');
    group.label=label;
    for(const name of names)group.append(new Option(name,name));
    get('slot').append(group);
  }
  const groups=new Map();
  const {data,error}=await db.rpc('bs_asset_slots',{});
  if(error)notice('Custom slots unavailable. Check the collection migration.');
  for(const {category,slot,label} of Array.isArray(data)?data:[]){
    if(!groups.has(category)){
      const group=document.createElement('optgroup');
      group.label=category;get('slot').append(group);groups.set(category,group);
    }
    groups.get(category).append(new Option(label,slot));
  }
  get('filter').oninput=()=>{
    const search=get('filter').value.toLowerCase();
    for(const option of get('slot').options)option.hidden=!(option.text+' '+option.parentElement.label+' '+option.value).toLowerCase().includes(search);
    const match=[...get('slot').options].find(x=>!x.hidden);
    get('slot').disabled=get('file').disabled=!match;
    if(match){notice('');get('slot').value=match.value;reset();versions().catch(()=>notice('Cannot load versions.'));}
    else {reset();get('versions').replaceChildren();get('usage').textContent='';notice('No slots match.');}
  };
  bind(get('slot'),async()=>{reset();await versions();},'change');
  bind(get('file'),async()=>{
    const file=get('file').files[0];
    reset();
    if(!file)return;
    if(file.size>4194304||!['image/png','image/jpeg','image/webp'].includes(file.type))throw new Error('Choose a supported image up to 4 MB.');
    const bitmap=await createImageBitmap(file);
    try{
      if(bitmap.width!==bitmap.height||bitmap.width>4096)throw new Error('Choose a square image up to 4096 pixels wide.');
      const ctx=canvas.getContext('2d');
      ctx.clearRect(0,0,512,512);
      ctx.drawImage(bitmap,0,0,512,512);
      canvas.hidden=get('save').hidden=false;
    }finally{bitmap.close();}
  },'change');
  bind(get('save'),async()=>{
    const png=canvas.toDataURL('image/png').split(',')[1];
    if(png.length>524288)throw new Error('Optimized PNG exceeds 384 KiB. Simplify the artwork.');
    await request(db.from('bs_art').insert({slot:get('slot').value,png}));
    reset();
    await versions();
    window.memberFeedback?.('Artwork draft saved.','success');
    notice('Wait five seconds between uploads.');
  });
  await versions();
}
async function start(){
  db=window.supabase.createClient(window.blankSpaceSupabase.url,window.blankSpaceSupabase.publishableKey);
  const {session}=await request(db.auth.getSession());
  if(!session)return notice('Sign in and finish your profile to access Bits.');
  db.auth.onAuthStateChange((event,next)=>{if(next?.user.id!==session.user.id)location.reload();});
  bind(get('claim'),()=>wallet(true));
  await wallet();
  const voiceFlags=await db.from('bs_features').select('kind,enabled');
  if (voiceFlags.data?.some(f=>f.kind==='voice_rooms' && f.enabled))
    import('./lounge.js?v=call-recovery1').then(module=>module.mountRooms(db)).catch(()=>notice('Voice menu unavailable.'));
  notice('');
  const art=await loadArtwork(db,['bits']);
  if(art.has('bits'))get('bits').src=art.get('bits');
  if(await request(db.rpc('bs_is_leader'))){
    get('founder').hidden=false;
    await Promise.all([flags(),library()]);
  }
}
start().catch(()=>notice('Check that your membership is active and the latest migrations are installed.'));
