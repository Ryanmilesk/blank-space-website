import {ownerUpkeep} from './owner-upkeep.js?v=1';
import {showcaseIndex,withShowcase,showcasePanel} from './control-showcase.js?v=1';
import {stack,grid,card,line,h,txt,link,btn,field,form,details,el,when} from './ui.js';
const messages={CC_DENIED:'This session is not authorized for operator actions.',CC_MFA_REQUIRED:'Verify MFA again. Operator access requires a fresh verification within 10 minutes.',CC_INVALID:'Check the color, feature scope and field lengths, and enter a reason of 8–200 characters.',CC_CONFLICT:'Settings changed since this preview. Reload and preview again.',CC_ENROLL_FIRST:'The designated operator must enroll and verify an authenticator first.',CC_NOT_ASSIGNED:'Operator assignment has not been staged.'};
export async function controlCenter(db,root=document){
 const access=root.querySelector('#access'),panels=root.querySelector('#panels'),notice=root.querySelector('#notice');let current,settings,index,activeTab='moderation';const sections=root.querySelector('#sections');const selectTab=tab=>{activeTab=tab;for(const node of panels.children)node.hidden=node.dataset.tab!==tab;for(const b of sections.children)b.setAttribute('aria-pressed',String(b.dataset.tab===tab))};
 const say=text=>notice.textContent=text;
 const signout=root.querySelector('#control-signout');
 if(signout)signout.onclick=async()=>{
  if(signout.disabled)return;signout.disabled=true;
  try{const {error}=await db.auth.signOut({scope:'local'});if(error)throw error;panels.replaceChildren();sections.hidden=true;location.replace('index.html#join')}
  catch{say('Could not sign out. Please retry.');}
  finally{signout.disabled=false}
 };
 const checked=async task=>{const {data,error}=await task;if(error){if(error.code==='42702')throw Error('Control Center query failed (42702). Please retry or report this code to the founder.');if(['PGRST202','42883'].includes(error.code))throw Error('Control Center database setup is not installed. Operator access remains locked.');const code=Object.keys(messages).find(k=>error.message?.includes(k));throw Error(messages[code]||'Operation unavailable. Check access and retry.')}return data};
 const call=(action,p={})=>checked(db.rpc('bs_control',{action,p}));
 const reason=()=>{const f=field('reason','Reason · 8–200 characters');f.lastChild.minLength=8;f.lastChild.maxLength=200;return f};
 async function refresh(){
  panels.replaceChildren();sections.hidden=true;access.replaceChildren();
  try{current=await call('status');say('');
   const dedicated=current.assigned&&!current.founder,home=root.querySelector('#control-member-home'),brand=root.querySelector('#control-brand');
   if(home)home.hidden=dedicated;if(brand)brand.href=dedicated?'control-center.html':'dashboard.html#home';
   if(!current.assigned&&!current.founder){access.append(h('Ordinary member session'),txt('This account is not the designated Control Center operator. No site data or administrative controls are available.'),link('Return to blank.space','dashboard.html#home'));return}
   access.append(ownerUpkeep(current,tab=>sections.querySelector('[data-tab="'+tab+'"]')?.click()));
   if(current.founder){const back=new URLSearchParams(location.search).get('return');if(/^dashboard\.html#(?:alerts(?:\/approval\/[a-f0-9]{32})?|workspaces\/[a-f0-9-]{36}\/code(?:\/[a-f0-9-]{36})?)$/.test(back||''))access.append(link('Return to approval',back));access.append(link('Quick Approvals','dashboard.html#alerts'))}
   access.append(line(h(current.founder?'Founder authorization':'Designated operator'),txt(current.fresh_mfa?'MFA verification is fresh':'Fresh MFA required')));
   if(dedicated&&!current.active)access.append(card(h('Operator setup'),txt('Assignment inactive. Enroll and verify your authenticator here, then ask the existing founder to activate the designated assignment from their Control Center. No monitoring data or studio actions are available until activation and fresh MFA.')));
   if(!current.fresh_mfa){access.append(txt(dedicated?'Verify your authenticator to continue in operator mode.':'Your founder experience is unchanged. Verify an authenticator for these separate controls, or return to the site.'),btn('Set up or verify authenticator',mfa));return}
   if(current.founder){
    const route=location.hash.match(/^#studio\/([a-f0-9-]{36})\/([1-9][0-9]*)$/),target=route?{id:route[1],revision:Number(route[2])}:null;
    const reviews=stack(),loadReviews=async()=>{const {studioReviews}=await import('./control-studios.js?v=quick1');reviews.replaceChildren(await studioReviews(db,target))};
    const panel=details(target?'Review exact operator draft':'Operator asset approvals',btn('Load pending studio reviews',loadReviews),reviews);access.append(panel);
    if(target){panel.open=true;await loadReviews()}
    try{access.append(showcasePanel(db,await showcaseIndex(db),{founder:true,refresh}));}catch{access.append(txt('Code Showcase queue could not load. Recheck authorization and retry.'))}
    access.append(details('Operator activation & revocation',txt('Existing founder tools are unchanged. This changes only the designated operator capability. Current state: '+(current.operator_active?'active':'inactive')),
    form([reason()],'Activate designated operator',p=>assignment('activate',p.reason)),form([reason()],'Revoke operator',p=>assignment('revoke',p.reason)),link('Existing Founder Control Centre','dashboard.html#admin')))}
   if(!current.active){access.append(txt(current.assigned?'MFA verified. Waiting for founder activation.':'Founder role is not an operator assignment. Use the separate activation controls or existing founder tools.'));return}
   access.append(btn('Verify MFA again',mfa),btn('Refresh data',load));await load();
  }catch(e){panels.replaceChildren();say(e.message)}
 }
 async function assignment(action,reason){await checked(db.rpc('bs_control_assignment',{action,reason}));await refresh();say('Operator '+(action==='activate'?'activated':'revoked')+'. Decision audited.')}
 async function mfa(){
  panels.replaceChildren();const node=stack(h('Private authenticator verification'),txt('Use your own authenticator app. Enter codes only here, never in a chat. Enrollment QR/setup key stays in this browser view and is cleared after verification.')),secret=stack();access.append(node);let factor;
  try{
   const factors=await checked(db.auth.mfa.listFactors());factor=factors.totp?.find(f=>f.status==='verified')?.id;
   if(!factor){const start=btn('Enroll authenticator',async()=>{
    const result=await checked(db.auth.mfa.enroll({factorType:'totp',friendlyName:'blank.space Control Center'}));factor=result.id;
    const image=el('img');image.alt='Private authenticator enrollment QR';image.width=image.height=180;const qr=result.totp.qr_code;image.src=qr.startsWith('data:image/svg+xml')?qr:'data:image/svg+xml,'+encodeURIComponent(qr);
    const manual=el('code',result.totp.secret);secret.replaceChildren(image,details('Manual setup key · keep private',manual),txt('Add this in your authenticator app, then verify below.'));start.disabled=true;
   });node.append(start,secret)}
   const code=field('code','Authenticator code');code.lastChild.inputMode='numeric';code.lastChild.autocomplete='one-time-code';code.lastChild.pattern='[0-9]{6}';code.lastChild.maxLength=6;
   node.append(form([code],'Verify MFA',async p=>{
    try{if(!factor)throw Error('Enroll an authenticator first.');const challenge=await checked(db.auth.mfa.challenge({factorId:factor}));await checked(db.auth.mfa.verify({factorId:factor,challengeId:challenge.id,code:p.code}));secret.replaceChildren();await refresh();const back=new URLSearchParams(location.search).get('return');if(current?.founder&&/^dashboard\.html#alerts\/approval\/[a-f0-9]{32}$/.test(back||''))location.assign(back)}
    finally{code.lastChild.value=''}
   }));
  }catch(e){say(e.message)}
 }
 async function preview(patch,rollback=false){
  const why=prompt('Reason for this setting change · 8–200 characters')?.trim();if(!why)return;
  const data=await call(rollback?'preview_rollback':'preview',{version:settings.version,patch,reason:why});
  const dialog=el('dialog','','control-preview');dialog.setAttribute('aria-label','Review settings before publishing');
  const sample=card(h('Appearance preview'),txt(data.after.intro||('Feature '+data.after.key+' will be '+(data.after.enabled?'enabled':'disabled'))));if(data.after.accent)sample.style.borderColor=data.after.accent;
  dialog.append(h('Review before publishing'),txt('This is a preview. Live settings are unchanged.'),sample,el('pre',JSON.stringify({before:data.before,after:data.after},null,2)),line(btn('Cancel',()=>dialog.close()),btn('Save & Publish',async()=>{await call('publish',{draft:data.draft});dialog.close();await load();say('Published settings version saved and audited. Reload site pages to see their updated configuration.')})));
  dialog.addEventListener('close',()=>dialog.remove(),{once:true});document.body.append(dialog);dialog.showModal();
 }
 async function load(){
  panels.replaceChildren();
  try{const [overview,config,queueIndex,audit,showcase]=await Promise.all([call('overview'),call('settings'),call('moderation_index'),call('audit'),showcaseIndex(db)]);settings=config;index=withShowcase(queueIndex,showcase);
   const stats=grid(...[['Members',overview.members],['Public/member posts',overview.public_posts],['AI calls today',(overview.ai?.provider_calls||0)+(overview.ai?.founder_provider_calls||0)]].map(([title,n])=>card(txt(title),h(String(n)))));
   const health=card(h('System health'),txt(overview.database_reachable?'Database reachable':'Database unavailable'),txt('Server checked '+when(overview.server_time)),txt('Provider/network/billing health is not probed by this dashboard. No secrets or message history are included.'));
   const flags=details('Feature availability',txt('Only these existing content features are delegated. Security, AI, payments, roles and communication-safety switches remain outside this capability.'),...config.features.map(f=>line(txt(f.kind+' · '+(f.enabled?'On':'Off')),btn(f.enabled?'Preview disable':'Preview enable',()=>preview({kind:'feature',key:f.kind,enabled:!f.enabled})))));
   const spaces=details('Space appearance & descriptions',...config.spaces.map(s=>details(s.name,form([field('accent','Accent · #RRGGBB','color',s.accent),field('intro','Public description','textarea',s.intro)],'Preview changes',p=>preview({kind:'space',slug:s.slug,...p})))));
   const history=details('Versions & rollback',txt('Rollback previews the most recent Control Center change. It creates a new audited version and refuses conflicting edits.'),...config.history.map(v=>line(txt('Version '+v.version+' · '+when(v.created)),v.version===config.version&&btn('Preview rollback',()=>preview(null,true)))));
   const cases=stack();
   const queue=card(h('Member Moderation'),txt('Live references from existing reports. Badges count reports awaiting review, not unread messages. Private DM/project content is not loaded; those cases stay with existing authorized founder workflows.'),cases);
   for(const category of ['Profiles','Posts','Media','Games','Shop','Voice','Projects','DM','AI']){
    const refs=index.references.filter(r=>r.category===category);
    queue.append(details(category+' · '+(index.counts[category]||0)+' awaiting review',...refs.map(r=>stack(txt(r.reference+' · '+r.status+' · '+when(r.stamp)),form([reason()],'Open case',async p=>{
     const checkedReport=async(action,q)=>{const {data,error}=await db.rpc('bs_control_reports',{action,p:q});if(error)throw Error('Case action denied or unavailable. Private content and protected accounts remain restricted.');return data};
     const context={category,reference:r.reference};const record=await checkedReport('open',{...context,...p});
     cases.replaceChildren(card(h(category+' case'),txt(record.details),txt(record.restricted?'Restricted content is not included.':'Case access was audited.'),
      record.can_respond&&form([reason(),...(['Games','Shop','Media'].includes(category)?[field('response','Response to reporter · 3–500 characters','textarea')]:[])],category==='AI'?'Remove reported AI post':'Respond / resolve',async q=>{await checkedReport('respond',{...context,...q});await load()}),
      form([reason()],'Record founder escalation',async q=>{await checkedReport('escalate',{...context,...q});say('Escalation recorded in the founder audit workflow. No private content was accessed.')})));
     cases.scrollIntoView({block:'nearest'});
    }))),!refs.length&&txt('No stored references in the current bounded view.')));

   }
   queue.append(showcasePanel(db,showcase,{refresh:load}));
   const shop=stack(txt('Select Shop Studio to load authorized drafts.')),lofi=stack(txt('Select Lo-fi Studio to load authorized audio and playlists.'));
   const appearance=card(h('Settings Studio'),flags,spaces,history,details('Control Center audit',...audit.map(a=>txt(a.action+' · '+when(a.occurred_at)+' · '+a.target))));
   for(const [tab,nodes] of [['overview',[stats,health]],['moderation',[queue]],['settings',[appearance]],['shop',[shop]],['lofi',[lofi]]])for(const node of nodes){node.dataset.tab=tab;panels.append(node)}
   sections.replaceChildren(...[['overview','Overview'],['moderation','Member Moderation · '+Object.values(index.counts).reduce((n,v)=>n+Number(v),0)],['settings','Settings Studio'],['shop','Shop Studio'],['lofi','Lo-fi Studio']].map(([tab,title])=>{const b=btn(title,async()=>{activeTab=tab;if(tab==='moderation')await load();else{selectTab(tab);if(tab==='shop'||tab==='lofi'){const box=panels.querySelector('[data-tab="'+tab+'"]');box.replaceChildren(txt('Loading authorized studio…'));try{const {studios}=await import('./control-studios.js?v=1');box.replaceChildren(await studios(db,tab))}catch(e){box.replaceChildren(txt(e.message))}}}});b.dataset.tab=tab;return b}));sections.hidden=false;selectTab(activeTab);
  }catch(e){panels.replaceChildren();sections.hidden=true;say(e.message);access.append(btn('Recheck authorization',refresh))}
 }
 const revisit=()=>{if(current?.founder&&/^#studio\//.test(location.hash))refresh()};window.addEventListener('hashchange',revisit);
 await refresh();const timer=setInterval(async()=>{
  if(document.visibilityState==='hidden')return;
  try{
   const next=await call('status');
   if(!next.fresh_mfa||(!next.founder&&!next.active)){await refresh();clearInterval(timer);return}
   if(next.founder){const updated=await showcaseIndex(db);if(updated.available){const badge=root.querySelector('[data-showcase-count]');if(badge)badge.textContent='Code Showcase · '+updated.counts['Code Showcase']+' awaiting review';}return}
   const [base,showcase]=await Promise.all([call('moderation_index'),showcaseIndex(db)]),updated=withShowcase(base,showcase);
   const badge=sections.querySelector('[data-tab=moderation]');if(badge)badge.textContent='Member Moderation · '+Object.values(updated.counts).reduce((n,v)=>n+Number(v),0);
   if(index&&updated.references.some(r=>!index.references.some(old=>old.reference===r.reference&&old.category===r.category)))say('Moderation inbox has updates. Refresh data or open Member Moderation to review.');index=updated;
  }catch{panels.replaceChildren();root.querySelectorAll('.control-showcase-cases').forEach(n=>n.replaceChildren());sections.hidden=true;clearInterval(timer);say('Authorization or connection changed. Recheck authorization before reviewing cases.');}
 },45000);
 return {refresh,dispose:()=>{clearInterval(timer);window.removeEventListener('hashchange',revisit)}};
}
if(document.querySelector('#access')){
 const config=window.blankSpaceSupabase;
 if(config&&window.supabase)controlCenter(window.supabase.createClient(config.url,config.publishableKey,{global:{fetch:(url,options)=>fetch(url,{...options,cache:'no-store'})}}));
}
