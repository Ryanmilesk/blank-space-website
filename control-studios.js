import {stack,card,line,h,txt,btn,field,form,details,el,notify} from './ui.js';
import {normalize} from './media.js';
import {duration} from './beats-admin.js?v=studio1';
export async function squareArtwork(file){
 if(!file?.size||file.size>4194304||!['image/png','image/jpeg','image/webp'].includes(file.type))throw Error('Choose a square PNG/JPEG/WebP up to 4 MiB.');
 const bitmap=await createImageBitmap(file);try{if(bitmap.width!==bitmap.height||bitmap.width>4096)throw Error('Artwork must be square and at most 4096 × 4096.')}finally{bitmap.close()}
 return normalize(file);
}
const localDate=value=>value?new Date(new Date(value)-new Date(value).getTimezoneOffset()*60000).toISOString().slice(0,16):'';
const reason=()=>{const f=field('reason','Review reason · 8–200 characters');f.lastChild.minLength=8;f.lastChild.maxLength=200;return f};
export async function studios(db,mode){
 const root=stack();let data;
 const checked=async task=>{const {data,error}=await task;if(error)throw Error('Studio operation denied or unavailable. Check fresh MFA, rights, approval, storage quota and draft revision.');return data};
 const rpc=(action,p={})=>checked(db.rpc('bs_control_studio',{action,p:{epoch:data?.epoch,...p}}));
 const signed=async p=>{const result=await checked(db.functions.invoke('control-preview',{body:{action:'preview',epoch:data?.epoch||0,...p}}));if(!result?.url||result.expiresIn!==60)throw Error('Private preview is unavailable.');return result.url};
 const previewAudio=(box,p)=>btn('Preview audio · 60-second private link',async()=>{const audio=el('audio');audio.controls=true;audio.preload='none';audio.src=await signed(p);box.replaceChildren(audio,txt('Link expires in 60 seconds. Already downloaded audio cannot be recalled; nothing is autoplayed.'))});
 const imageField=required=>{const f=field('artwork','Square artwork · PNG/JPEG/WebP ≤4 MiB','file','',required);f.lastChild.accept='image/png,image/jpeg,image/webp';return f};
 const rights=()=>[field('rights','Artwork/audio ownership',[['original','Original work'],['licensed','Licensed for this use']]),field('source','Source / creator / license reference'),field('permission','Permission for distribution or shared streaming','textarea'),field('age_ok','I checked age suitability, rights and absence of personal information','checkbox')];
 function showImage(node,png){if(!png)return;const image=el('img');image.src='data:image/png;base64,'+png;image.alt='Draft artwork preview';image.width=220;image.style.maxWidth='100%';node.append(image)}
 async function publishPreview(a){
  const record=await rpc('open',{id:a.id});const dialog=el('dialog','','control-preview');dialog.setAttribute('aria-label','Review approved studio draft');
  dialog.append(h('Approved draft · review before publishing'),el('pre',JSON.stringify(record.payload,null,2)));showImage(dialog,record.png);
  if(a.kind==='track'){const player=stack();dialog.append(previewAudio(player,{id:a.id}),player)}
  dialog.append(line(btn('Cancel',()=>dialog.close()),btn('Publish approved draft',async()=>{await rpc('publish',{id:a.id,revision:a.revision});dialog.close();await refresh();notify('Approved asset published.')})));dialog.addEventListener('close',()=>dialog.remove(),{once:true});document.body.append(dialog);dialog.showModal();
 }
 async function editDraft(a){
  const record=await rpc('open',{id:a.id}),dialog=el('dialog','','control-preview');dialog.setAttribute('aria-label','Edit private studio draft');
  if(a.kind==='playlist'){dialog.append(txt('Use the existing room playlist editor to create a replacement draft. Published playlists are unchanged.'))}
  else{
   const values=record.payload,art=imageField(false),preview=stack();showImage(preview,record.png);
   const keys=a.kind==='shop'?[field('label','Item name · 2–40 characters','text',values.label),field('slot','Category',['portrait','banner','badge','border','theme','title','name','decoration','effect','sticker','companion','collectible'],values.slot),field('rarity','Rarity',['Common','Rare','Epic','Legendary'],values.rarity),field('price','Price in Bits','number',values.price),field('description','Description','textarea',values.description,false),field('opens','Available from','datetime-local',localDate(values.opens),false),field('closes','Available until','datetime-local',localDate(values.closes),false)]:[field('title','Track title','text',values.title),field('artist','Artist / creator','text',values.artist)];
   art.lastChild.onchange=async()=>{try{preview.replaceChildren();showImage(preview,art.lastChild.files[0]?await squareArtwork(art.lastChild.files[0]):record.png)}catch(e){preview.replaceChildren(txt(e.message))}};
   const license=rights();for(const f of license){const input=f.lastChild;if(input.type==='checkbox')input.checked=false;else input.value=values[input.name]||''}
   dialog.append(h('Editing clears prior approval'),form([...keys,...license,art,preview],'Save new draft revision',async p=>{const picture=p.artwork?.size?await squareArtwork(p.artwork):record.png;delete p.artwork;if(a.kind==='shop')for(const key of ['opens','closes'])p[key]=p[key]?new Date(p[key]).toISOString():null;await rpc('save',{id:a.id,revision:a.revision,kind:a.kind,payload:{...values,...p},png:picture});dialog.close();await refresh()}));
  }
  dialog.append(btn('Cancel',()=>dialog.close()));dialog.addEventListener('close',()=>dialog.remove(),{once:true});document.body.append(dialog);dialog.showModal();
 }
 async function refresh(){
  data=await rpc('index');root.replaceChildren(h(mode==='shop'?'Shop Studio':'Lo-fi Studio'),txt('Save a private draft → submit for independent founder rights/age review → preview → explicit publish. Changes after review require a fresh review. Existing published assets are not overwritten.'));
  if(mode==='shop'){
   const art=imageField(true),preview=stack();let png;
   art.lastChild.onchange=async()=>{try{png=await squareArtwork(art.lastChild.files[0]);preview.replaceChildren();showImage(preview,png)}catch(e){png=null;preview.replaceChildren(txt(e.publicMessage||e.message))}};
   const f=form([field('label','Item name · 2–40 characters'),field('slot','Category',[['portrait','Portrait avatar'],['banner','Profile banner'],['decoration','Avatar decoration'],['border','Frame'],['badge','Badge'],['theme','Theme'],['title','Title'],['name','Name style'],['effect','Effect'],['sticker','Sticker'],['companion','Companion'],['collectible','Collectible']]),field('rarity','Rarity',['Common','Rare','Epic','Legendary']),field('price','Price in Bits','number'),field('description','Description','textarea','',false),field('opens','Available from','datetime-local','',false),field('closes','Available until','datetime-local','',false),...rights(),art,preview],'Save cosmetic draft',async p=>{
    const picture=await squareArtwork(p.artwork);const payload={...p};delete payload.artwork;for(const key of ['opens','closes'])payload[key]=p[key]?new Date(p[key]).toISOString():null;
    await rpc('save',{kind:'shop',payload,png:picture});await refresh();notify('Private cosmetic draft saved; not published.');
   });f.elements.label.maxLength=40;f.elements.price.min=1;f.elements.price.max=100000;root.append(details('Create a cosmetic',f));
  }else{
   root.append(txt('Private music storage: '+(data.stored_bytes/1048576).toFixed(1)+' / '+data.quota_mib+' MiB. Admission reserves 20 MiB per upload. Existing member playback, age rules and billing settings stay unchanged. Egress usage is not measured here.'));
   const cover=imageField(false),preview=stack();cover.lastChild.onchange=async()=>{try{preview.replaceChildren();if(cover.lastChild.files[0])showImage(preview,await squareArtwork(cover.lastChild.files[0]))}catch(e){preview.replaceChildren(txt(e.message))}};
   const audio=field('audio','Rights-cleared MP3 · up to 20 MiB','file');audio.lastChild.accept='.mp3,audio/mpeg';
   const f=form([field('title','Track title'),field('artist','Artist / creator'),...rights(),audio,cover,preview],'Upload & save track draft',async p=>{
    if(!p.age_ok)throw Error('Confirm rights and age suitability before uploading.');const file=p.audio;
    if(!file?.size||file.type!=='audio/mpeg'||file.size>20971520)throw Error('Choose an MP3 up to 20 MiB.');
    const seconds=await duration(file);if(!Number.isFinite(seconds)||seconds<2||seconds>1200)throw Error('MP3 duration must be 2 seconds–20 minutes.');
    const png=p.artwork?.size?await squareArtwork(p.artwork):null;
    const upload=await rpc('reserve_audio',{bytes:file.size});await checked(db.storage.from('bs-radio').upload(upload.path,file,{contentType:'audio/mpeg',upsert:false}));
    await rpc('save',{kind:'track',payload:{title:p.title,artist:p.artist,rights:p.rights,source:p.source,permission:p.permission,age_ok:p.age_ok,seconds,path:upload.path},png});await refresh();notify('Private track draft saved; not published or queued.');
   });root.append(details('Upload approved audio',f));
   for(const u of data.unused_uploads||[])root.append(line(txt('Unused upload reservation'),btn('Discard unused upload',async()=>{await checked(db.functions.invoke('control-preview',{body:{action:'discard',epoch:data.epoch,ticket:u.id}}));await refresh()})));
   for(const room of data.rooms){
    const queue=[...(room.queue||[])],list=el('ol'),picker=field('track','Approved track',[['','Choose a track'],...data.tracks.map(t=>[t.id,t.title+' · '+t.artist])],'',false);
    const draw=()=>list.replaceChildren(...queue.map((id,i)=>{const row=el('li');row.append(txt(data.tracks.find(t=>t.id===id)?.title||'Unavailable track'),btn('↑',()=>{if(i){[queue[i-1],queue[i]]=[queue[i],queue[i-1]];draw()}}),btn('↓',()=>{if(i<queue.length-1){[queue[i+1],queue[i]]=[queue[i],queue[i+1]];draw()}}),btn('Remove',()=>{queue.splice(i,1);draw()}));return row}));draw();
    const f=form([field('enabled','Enable this existing music lounge','checkbox',room.enabled),list,picker,btn('Add track',()=>{const id=picker.lastChild.value;if(id&&!queue.includes(id)&&queue.length<32){queue.push(id);draw()}})],'Save playlist draft',async p=>{await rpc('save',{kind:'playlist',payload:{room:room.id,queue,enabled:p.enabled}});await refresh()});
    root.append(details('Playlist · '+room.title,txt('Room visibility, voice permissions, capacity and mode are unchanged.'),f));
   }
  }
  const visible=data.drafts.filter(a=>mode==='shop'?a.kind==='shop':a.kind!=='shop');
  root.append(h('Your drafts'),...visible.map(a=>details((a.payload.label||a.payload.title||'Playlist')+' · '+a.status+' · revision '+a.revision,
   el('pre',JSON.stringify(a.payload,null,2)),a.status!=='published'&&a.kind!=='playlist'&&btn('Edit private draft',()=>editDraft(a)),a.status==='draft'||a.status==='rejected'?btn('Submit for founder review',async()=>{await rpc('submit_review',{id:a.id,revision:a.revision});await refresh()}):a.status==='approved'?btn('Preview approved draft',()=>publishPreview(a)):txt(a.status==='published'?'Published · original founder replacement tools remain available.':'Waiting for independent founder review.'))));
 }
 await refresh();return root;
}
export async function studioReviews(db,target){
 const root=stack();const checked=async t=>{const {data,error}=await t;if(error)throw Error('Review denied. Check fresh founder MFA, reason and current revision.');return data};
 const rpc=(action,p={})=>checked(db.rpc('bs_control_studio_review',{action,p}));
 let rows=await rpc('index');if(target)rows=rows.filter(r=>r.id===target.id&&r.revision===target.revision);root.append(txt('Independent founder review of operator drafts only. No private chats, profile data or provider keys are included.'));
 for(const row of rows){const box=stack();root.append(details(row.kind+' · '+row.id,form([reason()],'Open draft for review',async p=>{
  const item=await rpc('open',{id:row.id,revision:row.revision,...p});box.replaceChildren(el('pre',JSON.stringify(item.payload,null,2)));
  if(item.png){const image=el('img');image.src='data:image/png;base64,'+item.png;image.alt='Operator draft artwork';image.width=220;box.append(image)}
  if(item.kind==='track'){const player=stack();box.append(btn('Preview private audio',async()=>{const r=await checked(db.functions.invoke('control-preview',{body:{action:'preview',id:row.id,epoch:0,reviewer:true,revision:row.revision,reason:p.reason}}));if(!r?.url||r.expiresIn!==60)throw Error('Private preview unavailable.');const audio=el('audio');audio.controls=true;audio.preload='none';audio.src=r.url;player.replaceChildren(audio)}),player)}
  box.append(form([reason(),field('rights_confirmed','I independently verified ownership/license and distribution/streaming permission','checkbox'),field('age_confirmed','I checked age suitability and absence of identifying content','checkbox')],'Approve this revision',async q=>{await rpc('approve',{id:row.id,revision:row.revision,...q});window.dispatchEvent(new Event('bs-approval-resolved'));box.replaceChildren(txt('Approved. Operator must still explicitly publish this revision.'))}),form([reason()],'Reject this revision',async q=>{await rpc('reject',{id:row.id,revision:row.revision,...q});window.dispatchEvent(new Event('bs-approval-resolved'));box.replaceChildren(txt('Rejected. Editing requires a new review.'))}));
 }),box));}
 if(target&&rows.length)root.querySelector('details').open=true;
 if(!rows.length)root.append(txt(target?'This exact draft is no longer pending or its revision changed. No decision was made.':'No operator drafts awaiting review.'));return root;
}
