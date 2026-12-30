import {projectAssistant} from './project-assistant.js?v=guidance2';
import {vector} from './dashboard-visual.js?v=vivid2';
import {spaceLabel} from './space-style.js';
import {roadmap,decisionPolls} from './project-plan.js?v=craft2';
import {sharedCode} from './shared-code.js?v=quick1';
import {projectChat} from './project-chat.js?v=guidance2';
import {stack,grid,line,cluster,h,txt,label,pill,card,link,notify,btn,field,form,details,progress,when,el} from './ui.js';

const modes=['Open','Apply','Invitation only','Closed'];
const states=['To do','In progress','Done'];
const sequence={'Team formation':'Planning',Planning:'Development',Development:'Testing',Testing:'Launch review',Published:'Maintenance'};
const optional=(key,title,type='text',value='')=>field(key,title,type,value,false);
const brief=(title,value)=>stack(label(title),txt(value));
const badge=(r,spaces=[])=>cluster(spaceLabel(spaces.find(d=>d.name===r.department)||{name:r.department}),pill(r.phase),r.beginner&&pill('Beginner friendly'));
const starter=()=>details('First time here?',
 txt('Choose a department, then share an idea or reply with a skill you want to practise. No course is required.'),
 txt('Look for beginner-friendly teams. Ask before claiming work and share a short update when you finish. Community voice rooms are separate from private projects.'),
 cluster(link('Departments','#departments'),link('Idea Lab','#idea'),link('Learning','#learning')));

export async function projectHome({call,state}) {
 const data=await call('collab','directory');
 if(data.restricted)return null;
 const current=data.projects.filter(r=>['Joined','Invited','Applied'].includes(r.status)&&!['Archived','Declined'].includes(r.phase));
 if(!current.length)return null;
 const panel=card(line(h('Your projects'),link('Find a team','#workspaces')),
  ...await Promise.all(current.slice(0,4).map(async r=>{
   const joined=r.status==='Joined'&&r.phase!=='Review';
   const status=r.status==='Invited'?'Pending invitation':r.status==='Applied'?'Application pending':r.job||'Joined';
   const title=el('h3',r.name),meta=cluster(spaceLabel(state.spaces.find(d=>d.name===r.department)||{name:r.department}),pill(r.phase));
   const open=link(joined?'Open Board':r.status==='Invited'?'Review invitation':r.status==='Applied'?'View application':'View proposal',
    '#workspaces/'+r.id+(joined?'/board':''),joined?'btn primary':'btn');
   const summary=stack(label(status),title,meta);
   if(joined){try{const room=await call('collab','open',{project:r.id});
    if(!Array.isArray(room.work))throw Error();const tasks=room.work.filter(w=>w.kind==='Task'),done=tasks.filter(w=>w.state==='Done').length;
    summary.append(txt(tasks.length?done+' / '+tasks.length+' tasks complete':'No tasks yet'));if(tasks.length)summary.append(progress(done,tasks.length,r.name+' task progress'));
   }catch{summary.append(txt('Task progress unavailable. Open your Board to retry.'))}}
   const row=line(summary,cluster(r.pending&&pill(r.pending+' open tasks'),open));
   const space=state.spaces.find(d=>d.name===r.department);
   const cover=el('div','','project-visual');cover.setAttribute('aria-hidden','true');cover.append(vector(space?.slug));row.prepend(cover);
   row.classList.add('project-row');row.dataset.status=r.status;row.dataset.space=space?.slug||'creative';
   if(/^#[0-9a-f]{6}$/i.test(space?.accent||''))row.style.setProperty('--space-configured',space.accent);
   return row;
  })));
 panel.classList.add('polish-card','project-summary');return panel;
}

// Only the active view polls. A stale request must never change a different page.
function watchWorkspace(ctx,root,notice,id,initial){
 let stopped=false,checking=false,dirty=false;
 const delay=document.documentElement.classList.contains('lite')?60000:25000;
 root.addEventListener('input',()=>{dirty=true});
 const active=()=>!stopped&&root.isConnected&&(location.hash.startsWith('#workspaces/'+id+'/')||location.hash==='#workspaces/'+id);
 const check=async()=>{
  if(!active()||checking||document.hidden)return;
  checking=true;
  try{
   const current=await ctx.rpc('workspace_revision',{project_id:id});
   if(!active())return;
   if(current===null){
    stop();
    root.replaceChildren(card(txt('Workspace access ended.'),link('All teams','#workspaces')));
   }else if(current!==initial){
    if(dirty||root.contains(document.activeElement)||root.querySelector('details[open],button:disabled'))
     notice.textContent='New team activity. Finish editing, then refresh.';
    else await ctx.render();
   }else notice.textContent='';
  }catch{
   if(active())notice.textContent='Updates paused. Retrying automatically.';
  }finally{checking=false}
 };
 const timer=setInterval(check,delay);
 function stop(){
  stopped=true;
  clearInterval(timer);
  document.removeEventListener('visibilitychange',check);
  window.removeEventListener('online',check);
 }
 document.addEventListener('visibilitychange',check);
 window.addEventListener('online',check);
 return stop;
}

export async function directory(ctx,id){
 const {call,state,render,report}=ctx;
 const initial=id?await ctx.rpc('workspace_revision',{project_id:id}):null;
 const data=await call('collab','directory');
 if(data.restricted)return card(txt('Private teams are currently limited to eligible verified adults.'),btn('Opt out of the talent directory',async()=>{await call('collab','unlist');notify('Unlisted')}),starter());
 const {projects,me,admin,preferences:pref}=data;
 const save=async (action,p,message='Saved')=>{
  await call('collab',action,p);
  if(['phase','approve','remove','join','leave','verify','move'].includes(action))window.dispatchEvent(new Event('bs-approval-resolved'));
  notify(message);
  if(action==='leave') location.hash='workspaces';
  else await render();
 };
 const decide=r=>cluster(...[sequence[r.phase]&&r.owner&&sequence[r.phase],
  ...(admin?({'Review':['Team formation','Declined'],'Launch review':['Published','Testing'],Archived:['Planning']}[r.phase]||[]):[]),
  admin&&!['Declined','Archived'].includes(r.phase)&&'Archived'].filter(Boolean).map(status=>btn(
   ({'Team formation':'Approve proposal',Declined:'Decline proposal',Archived:'Archive',Published:'Approve launch'}[status]||'Move to '+status),
   ()=>confirm('Move '+r.name+' to '+status+'?')&&save('phase',{project:r.id,status}))));
 function publish(r){
  if(!admin||!['Published','Maintenance'].includes(r.phase))return null;
  const file=optional('image','Optional square JPEG, PNG or WebP · 4 MB','file');
  file.lastChild.accept='image/png,image/jpeg,image/webp';
  return details('Public gallery',txt('Only the name, department, new summary and approved artwork become public. Replacing the entry clears previous artwork.'),
    form([field('summary','Public summary · 10–600 characters','textarea'),file],'Publish to guests',async({summary,image})=>{
      if(!confirm('Publish this reviewed text and artwork to everyone?'))return;
      const cover=image?.size?await (await import('./media.js?v=teams1')).normalize(image):null;
      await save('showcase',{project:r.id,summary,cover});
    }),r.published_at&&btn('Withdraw from gallery',()=>save('showcase',{project:r.id})));
 }
 function listing(r){
  const active=!['Review','Declined','Archived'].includes(r.phase);
  const panel=card(badge(r,state.spaces),h(r.name),txt(r.summary),brief('Looking for',r.needs),line(txt(r.commitment),pill(r.recruitment)),
   r.leader&&txt('Lead · @'+r.leader),r.status&&pill(r.status==='Joined'?r.job:r.status),
   cluster(r.status==='Joined'&&!['Review','Declined'].includes(r.phase)&&link('Open workspace','#workspaces/'+r.id,'btn primary'),
    active&&(r.status==='Invited'||!r.status&&['Open','Apply'].includes(r.recruitment))&&r.recruitment!=='Closed'&&
     btn(r.status==='Invited'?'Accept invitation':r.recruitment==='Apply'?'Apply':'Join team',()=>save('join',{project:r.id})),
    ['Applied','Invited'].includes(r.status)&&btn(r.status==='Applied'?'Withdraw':'Decline',()=>save('leave',{project:r.id})),
    !r.owner&&r.contact&&btn('Report',()=>report(null,r.contact))),decide(r),publish(r));
  panel.classList.add('polish-card','project-card');return panel;
 }
 if(id){
  const r=projects.find(x=>x.id===id);
  const back=link('← All teams','#workspaces');
  if(r?.blocked){
   const conflicts=r.owner?await call('collab','conflicts',{project:id}):[];
   return card(back,txt('A block prevents team access.'),r.owner?
    btn('Remove blocked memberships',async()=>{if(confirm('Remove all blocked memberships?')){for(const member of conflicts)await call('collab','remove',{project:id,member});await render()}}):
    btn('Leave team',()=>save('leave',{project:id})));
  }
  if(!r)return card(txt('Project no longer available.'),back);
  if(r.status!=='Joined'||['Review','Declined'].includes(r.phase))return stack(back,listing(r));
  if(initial===null)return card(back,txt('Workspace unavailable.'),btn('Retry',render));
  const room=await call('collab','open',{project:id});
  const plan=await call('project_plan','get',{project:id});
  const notice=txt('');
  notice.setAttribute('role','status');
  const body=workspace(ctx,r,room,me,save,report,decide(r),plan);
  const root=stack(line(back,btn('Refresh',render)),notice,body);
  root.mountWorkspace=()=>{
    if(location.hash.split('/')[2]==='review')root.querySelector('details')?.scrollIntoView({block:'center'});
    const [,,kind,target]=location.hash.split('/');
    if(['task','team'].includes(kind)&&/^[a-f0-9-]{36}$/.test(target||'')){
      const entry=root.querySelector('#'+kind+'-'+target);entry?.scrollIntoView({block:'center'});entry?.focus();
    }
    body.mountChat();
    const stop=watchWorkspace(ctx,root,notice,id,initial);
    return ()=>{stop();body.stopChat()};
  };
  return root;
 }
 const view=stack();
 const tools=details('Skills, availability & permissions',form([
  optional('skills','Skills you can share','text',pref?.skills),optional('learning','What you want to learn','text',pref?.learning),
  optional('availability','Availability','text',pref?.availability),
  field('listed','List these three fields, username and primary Space for eligible adults. Leave out personal details. Requires a discoverable profile.','checkbox',pref?.listed)
 ],'Save preferences',p=>save('preferences',p)));
 if(admin)tools.append(details('Proposal permissions',txt('Approved members · '+(data.approvals||[]).join(', ')),
  form([field('username','Username'),field('approved','Permission',[['true','Grant'],['false','Revoke']])],'Update permission',p=>save('clearance',p))));
 const record=stack();
 tools.append(details('Verified contributions · only you',btn('Load record',async()=>{
   const rows=await call('collab','record');
   record.replaceChildren(...rows.map(w=>brief(w.name,w.title+' · '+when(w.completed))));
   if(!rows.length)record.append(txt('No reviewed tasks yet.'));
 }),record));
 const matches=stack();
 const talent=details('Find collaborators',txt('Volunteers only · shared Spaces first. Search by skill, availability or primary Space.'),
  form([optional('search','Find a teammate','search')],'Search volunteers',async p=>{
    const rows=await call('collab','talent',p);
    matches.replaceChildren(...rows.map(t=>card(line(h('@'+t.username),pill(t.primary_space)),txt('Self-declared · '+t.skills),
      t.learning&&txt('Learning · '+t.learning),t.availability&&txt(t.availability),cluster(
       btn('Report',()=>report(null,t.id)),btn('Block',()=>confirm('Block this member?')&&ctx.change('safety','block',{id:t.id},'Blocked'))))));
    if(!rows.length)matches.append(txt('No matches.'));
  }),matches);
 const header=card(line(h('Find your next project'),link('Member showcases','#project')),txt('Join a team at your own pace. Listings are visible to members. Team work stays private.'),tools,talent);
 if(data.eligible){
  const choices=[['','New proposal']];
  if(state.features.idea){
   const statuses=await call('collab','ideas');
   if(Object.values(statuses).includes('Approved'))for(const idea of await call('board','list',{kind:'idea'}))
    if(statuses[idea.id]==='Approved'&&(admin||idea.author===me))choices.push([idea.id,idea.title]);
  }
  header.append(details('Propose a project',form([
   optional('id','Source',choices),field('name','Project name'),field('summary','Member listing','textarea'),
   field('department','Department',state.spaces.map(d=>d.name)),field('needs','Skills & open roles'),
   field('commitment','Expected time'),field('beginner','Beginner friendly','checkbox'),field('recruitment','Recruitment',modes,'Apply')
  ],'Send for review',p=>save('propose',{...p,id:p.id||null},'Submitted for review'))));
 }else header.append(link('Share an idea','#idea'));
 const search=optional('search','Skills, title or commitment','search');
 const filter=field('show','View',['All','My teams','Beginner friendly','Recruiting','My departments','Published',...(admin?['Review']:[])]);
 const list=grid();
 const draw=()=>{
  const query=search.lastChild.value.toLowerCase().trim();
  const result=projects.filter(r=>[r.name,r.summary,r.needs,r.commitment,r.department].join(' ').toLowerCase().includes(query)&&
   ({All:true,'My teams':!!r.status,'Beginner friendly':r.beginner,Recruiting:['Open','Apply'].includes(r.recruitment)&&!['Review','Declined','Archived'].includes(r.phase),
    'My departments':state.member.spaces.includes(r.department),Published:r.phase==='Published',Review:['Review','Launch review'].includes(r.phase)})[filter.lastChild.value]);
  list.replaceChildren(...result.map(listing));
  if(!result.length)list.append(card(txt('No matching projects yet.'),starter()));
 };
 search.oninput=filter.onchange=draw;draw();
 view.append(header,cluster(search,filter),list);
 return view;
}

function workspace(ctx,r,{team,work,repo},me,save,report,decisions,plan){
 const send=(action,p={})=>save(action,{...p,project:r.id});
 const members=team.filter(t=>t.status==='Joined');
 const name=id=>members.find(t=>t.member===id)?.name||'Former member';
 const options=[['','Unassigned'],...members.map(t=>[t.member,t.name+' · '+t.job])];
 const tasks=work.filter(w=>w.kind==='Task');
 const done=tasks.filter(t=>t.state==='Done').length;
 const edit=r.phase!=='Archived', lead=r.owner&&edit,manage=(r.owner||r.board_admin)&&edit;
 const planSave=async(action,p)=>{await ctx.call('project_plan',action,{project:r.id,...p});notify('Project updated');await ctx.render()};
 const summary=card(badge(r,ctx.state.spaces),h(r.name),txt(r.summary),
  line(pill('Private · '+members.length+' on team'),txt(tasks.length?done+' of '+tasks.length+' tasks done':'No tasks yet')),
  tasks.length&&progress(done,tasks.length,'Completed tasks'),repo&&link('GitHub repository',repo),decisions.children.length&&details('Project status',decisions));
 if(location.hash.split('/')[2]==='review'){const review=summary.querySelector('details');if(review)review.open=true;}
 const people=details('Team & invitations',...team.map(t=>{const row=stack(line(txt(t.name),pill(t.status==='Joined'?t.job:t.status)),
  t.member!==me&&cluster(btn('Report member',()=>report(null,t.member)),
   lead&&r.recruitment==='Apply'&&t.status==='Applied'&&btn('Approve',()=>send('approve',t)),
   lead&&btn(t.status==='Applied'?'Decline application':'Remove',()=>confirm(t.status==='Applied'?'Decline this application?':'Remove this member?')&&send('remove',t))),
  lead&&t.member!==me&&t.status==='Joined'&&form([field('job','Role labels','text',t.job)],'Save roles',p=>send('role',{...p,member:t.member})));row.id='team-'+t.member;row.tabIndex=-1;return row;}),
  lead&&r.recruitment!=='Closed'&&form([field('username','Discoverable adult username')],'Invite',p=>send('invite',p)),
  lead&&form([field('recruitment','Recruitment',modes,r.recruitment),optional('repo','GitHub repository URL','url',repo)],'Save settings',p=>send('settings',p)),
  !r.owner&&btn('Leave project',()=>confirm('Leave this team?')&&send('leave')));
 if(location.hash.split('/')[2]==='team')people.open=true;
 const kind=field('kind','Type',['Task','Note','Discussion','Update','Document','Meeting']);
 const body=optional('body','Details or plain text','textarea');
 body.lastChild.maxLength=12000;
 const file=optional('file','Import UTF-8 text · 12 KB','file');
 file.lastChild.accept='.txt,.md,.js,.py,.css,.json';
 file.onchange=async()=>{
  const f=file.lastChild.files[0];
  if(!f)return;
  try{
   if(f.size>12000||!/[.](txt|md|js|py|css|json)$/i.test(f.name))throw Error();
   const text=new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer());
   if(text.includes('\0'))throw Error();
   body.lastChild.value=text;
   kind.lastChild.value='Document';sync();
  }catch{notify('Choose a UTF-8 text file up to 12 KB.');file.lastChild.value=''}
 };
 const due=optional('due','Date','date'), priority=field('priority','Priority',['Normal','High','Low']);
 const assign=optional('member','Assign to',options);
 const sync=()=>{
  const task=kind.lastChild.value==='Task';
  for(const n of [assign,priority])n.hidden=n.lastChild.disabled=!task;
  due.hidden=due.lastChild.disabled=!task&&kind.lastChild.value!=='Meeting';
  file.hidden=kind.lastChild.value!=='Document';
 };
 kind.onchange=sync;sync();
 const compose=details('Add task, discussion, note or meeting',form([kind,field('title','Title'),file,body,due,priority,...(manage?[assign]:[])],
  'Share with team',({file,...p})=>send('add',p)));
 function entry(w){
  const task=w.kind==='Task', can=edit&&task&&!w.reviewer, id=w.id;
  const text=el('pre',w.body,'work-copy');
  const entry=card(label([task?w.priority+' · '+w.state:w.kind,w.due].filter(Boolean).join(' / ')),h(w.title),w.body&&text,
   txt(name(w.author)+' · '+when(w.created)),task&&pill(w.assigned?name(w.assigned):'Unassigned'),
   w.reviewer&&pill('Verified by '+name(w.reviewer)),
   task&&ctx.state.adult&&btn('Ask AI for help',()=>{if(confirm('Ask Talia is public. Write your own non-sensitive summary. No task or project text will be copied.'))location.href='ask-talia.html#summary'}),
   can&&plan.can_manage&&w.state!=='Done'&&details('Assignment',form([optional('member','Assign',options,w.assigned)],'Update',p=>planSave('assign',{...p,id}))),
   task&&plan.can_manage&&details('Task phase',form([field('number','Phase',plan.phases.map(p=>[String(p.number),p.name]),String(w.plan_phase||1))],'Move to phase',p=>planSave('place',{...p,id}))),
   cluster(can&&!w.assigned&&btn('Claim',()=>send('claim',{id})),
    ...(can&&w.assigned&&(manage||w.assigned===me)?states.filter(s=>s!==w.state).map(status=>btn(status,()=>send('move',{id,status}))):[]),
    can&&manage&&w.assigned!==me&&w.state==='Done'&&btn('Verify contribution',()=>send('verify',{id})),
    edit&&!task&&(lead||w.author===me)&&btn('Delete',()=>confirm('Delete this entry?')&&send('delete',{id})),
    w.author&&w.author!==me&&btn('Report',()=>report(null,w.author))));
  entry.id='task-'+w.id;entry.tabIndex=-1;return entry;
 }
 const content=stack();
 let stopChat=()=>{},startChat=()=>{},codeTicket=0;
 const tabs=cluster();
 const views=['Board',...(ctx.state.features.chat?['Chat']:[]),'Calendar','Discussions','Notes & files','Updates'];
 function show(key,initial=false){
  const ticket=++codeTicket;
  stopChat();stopChat=()=>{};startChat=()=>{};
  if(!initial)history.replaceState({...history.state,workspaceTab:key},'', '#workspaces/'+r.id+(key==='Discussions'?'/discussions':key==='Board'?'/board':key==='Chat'?'/chat':key==='Notes & files'?'/code':''));


  for(const b of tabs.children)b.setAttribute('aria-pressed',String(b.textContent===key));
  if(key==='Chat'){
   const chat=stack();content.replaceChildren(chat);
   startChat=()=>{stopChat=projectChat(ctx,r.id,chat)};
   if(content.isConnected)startChat();
   return;
  }
  if(key==='Board'){content.replaceChildren(roadmap(ctx,r.id,plan,tasks,entry));return;}
  if(key==='Notes & files'){
   const slot=stack(txt('Loading shared code…'));
   content.replaceChildren(slot,...work.filter(w=>['Document','Note'].includes(w.kind)).map(entry));
   sharedCode(ctx,r.id).then(node=>{if(ticket===codeTicket)slot.replaceChildren(node)}).catch(e=>{
    if(ticket===codeTicket)slot.replaceChildren(txt(e.publicMessage||'Shared code unavailable.'),btn('Retry',()=>show(key)));
   });
   return;
  }
  const rows=key==='Calendar'?work.filter(w=>w.due).sort((a,b)=>a.due.localeCompare(b.due)):
   work.filter(w=>({Discussions:['Discussion'],'Notes & files':['Document','Note'],Updates:['Update','Meeting']})[key].includes(w.kind));
  content.replaceChildren(...rows.filter(w=>!plan.polls.some(p=>p.id===w.id)).map(entry));
  if(key==='Discussions')content.prepend(decisionPolls(ctx,r.id,plan));
  if(!rows.length)content.append(txt('Nothing here yet.'));
 }
 for(const key of views)tabs.append(btn(key,()=>show(key)));
 tabs.classList.add('work-tabs');
 const targetTab=location.hash.split('/')[2];
 show(targetTab==='code'?'Notes & files':targetTab==='chat'&&ctx.state.features.chat?'Chat':targetTab==='discussions'?'Discussions':['board','task','team'].includes(targetTab)?'Board':views.includes(history.state?.workspaceTab)?history.state.workspaceTab:'Board',true);
 const root=stack(summary,people,edit&&compose,tabs,content);
 if(r.id==='d3f5be8d-84a4-4b3a-a7f2-8c9781f5473a'){
  const slot=stack();root.insertBefore(slot,people);
  projectAssistant(ctx,r.id,()=>{show('Notes & files');content.scrollIntoView({block:'start'})}).then(node=>slot.replaceChildren(node)).catch(()=>slot.replaceChildren(txt('Project assistant unavailable. Existing project tools remain available.')));
 }
 root.mountChat=()=>startChat();root.stopChat=()=>stopChat();return root;
}

export async function feed({rpc,state,focus}){
 const topic=field('topic','Department or topic',['All','General','Collaboration','Help','Resources','Learning circles',...state.spaces.map(d=>d.name)]);
 const list=stack();
 let last,revision=0;
 const more=btn('Show more',()=>draw(false));
 async function draw(reset){
  const ticket=++revision;
  if(reset){last=null;list.replaceChildren(txt('Loading updates…'));more.hidden=true}
  try{
   const rows=await rpc('activity_feed',{topic_filter:topic.lastChild.value==='All'?null:topic.lastChild.value,before_time:last?.created_at||null,before_id:last?.id||null});
   if(ticket!==revision)return;
   if(reset)list.replaceChildren();
   for(const r of rows.slice(0,12)){
    const open=link('Open '+r.kind,'#'+r.kind);
    open.onclick=()=>focus(r.parent_id||r.id);
    list.append(card(line(label(r.topic+' · '+r.kind),txt(when(r.created_at))),h(r.title||'Reply'),el('pre',r.body,'work-copy'),open));
    last=r;
   }
   if(!last)list.append(txt('No recent updates.'));
   more.hidden=rows.length<=12;
  }catch(e){
   if(ticket===revision&&reset)list.replaceChildren(txt(e.publicMessage||'Updates unavailable.'),btn('Retry',()=>draw(true)));
   else notify('Could not load more updates.');
  }
 }
 topic.onchange=()=>draw(true);await draw(true);
 return stack(cluster(topic,state.features.idea&&link('Ask for help or share an idea','#idea'),state.features.project&&link('Post an update','#project')),list,more);
}
