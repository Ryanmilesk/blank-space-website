import {el,h,txt,btn,link,label,cluster} from './ui.js';
import {approvalMFA} from './approval-mfa.js?v=1';
const checked=async task=>{const {data,error}=await task;if(error)throw Error(error.message||'Unavailable');return data};
const message=e=>/QA_STALE|AI_CODE_STALE|AI_CODE_DUPLICATE/.test(e.message)?'This request changed, expired or was already processed. No new action was taken.':/DENIED|Team access|Workspace unavailable/.test(e.message)?'Your current permissions no longer allow this action. No approval was applied.':'The action could not be confirmed. Refresh this exact request before retrying.';
export function approvalReview(db,item,{resolved=()=>{}}={}){
 const root=el('section','','approval-review'),status=txt('Loading the exact current request…');status.setAttribute('role','status');root.append(status);let busy=false,ticket=0;
 const qa=(action,p={})=>checked(db.rpc('bs_quick_approvals',{action,p:{key:item.key,...p}}));
 const rpc=(name,action,p)=>checked(db.rpc(name,{action,p}));
 const done=text=>{if(window.memberFeedback)window.memberFeedback(text,'success');else status.textContent=text;window.dispatchEvent(new Event('bs-approval-resolved'));resolved()};
 function verify(){const dialog=root.closest('dialog');if(dialog)dialog.dataset.verifying='true';root.replaceChildren(approvalMFA(db,item.key,async()=>{if(dialog)delete dialog.dataset.verifying;await load()}))}
 function failure(error){if(/CC_MFA_REQUIRED/.test(error.message)){verify();return}status.textContent=message(error);root.replaceChildren(status,btn('Refresh exact request',load));}
 async function decide(action){if(busy)return;busy=true;const buttons=[...root.querySelectorAll('button')].map(b=>[b,b.disabled]);for(const [b] of buttons)b.disabled=true;try{await action()}catch(e){failure(e)}finally{busy=false;for(const [b,disabled] of buttons)if(b.isConnected)b.disabled=disabled}}
 async function load(){
  const mine=++ticket;root.replaceChildren(status);status.textContent='Checking this exact pending request…';
  try{
   if(item.type==='Operator asset review'){
    const state=await rpc('bs_control','status',{});if(!root.isConnected||mine!==ticket)return;if(!state.founder)throw Error('QA_DENIED');if(!state.fresh_mfa){verify();return}
   }
   const data=await qa('review');if(!root.isConnected||mine!==ticket)return;
   if(data?.mode==='quick'){
    const scope=data.scope||{},subject=data.subject;const detail=el('div','','approval-scope');detail.append(h(scope.name||item.title),label([scope.department,scope.phase].filter(Boolean).join(' · ')));
    for(const key of ['summary','needs','commitment','recruitment'])if(scope[key])detail.append(txt(key[0].toUpperCase()+key.slice(1)+': '+scope[key]));
    if(subject&&item.type==='Task verification'){detail.append(h(subject.title),el('pre',subject.body||'No task description.','approval-text'),txt('Current state: '+subject.state),txt('Declining returns this task to In progress and clears its completion time; assignments and history are retained.'));}
    else if(subject)detail.append(txt('Current membership: '+subject.status+(subject.role?' · '+subject.role:'')),txt(item.type==='Team invitation'?'Accept joins this exact team. Decline removes only your invitation.':'Accept adds this applicant to this team. Decline marks this application Removed.'));
    status.textContent='Only the reviewed operation below will be applied.';
    const actions=cluster(btn(data.approve_label,()=>decide(async()=>{await qa('decide',{fingerprint:data.fingerprint,decision:'approve'});done('Approval applied to this exact request.')})),btn(data.decline_label,()=>decide(async()=>{await qa('decide',{fingerprint:data.fingerprint,decision:'decline'});done('Decline applied to this exact request.')})));actions.classList.add('quick-approvals-actions');root.replaceChildren(detail,status,actions);return;
   }
   if(item.type==='Stormbound AI code candidate'){
    const parts=item.href.split('/'),project=parts[1],id=parts[3],args={project,id};
    const [c,rights]=await Promise.all([rpc('bs_code_candidate','get',args),rpc('bs_code_candidate','status',{project})]);if(!root.isConnected||mine!==ticket)return;
    const before=el('pre',c.before,'approval-text'),after=el('pre',c.after||'No replacement.','approval-text');before.setAttribute('aria-label','Exact before '+c.filename);after.setAttribute('aria-label','Exact proposed '+c.filename);
    const check=el('label','I reviewed this exact filename, revision and full before/after.'),input=el('input');input.type='checkbox';check.append(input);
    const approve=btn('Approve & merge',()=>{if(!input.checked){status.textContent='Review the exact before/after and confirm the checkbox first.';return}if(!rights.fresh_mfa){verify();return}return decide(async()=>{const saved=await rpc('bs_code_candidate','approve',{...args,approved:true});done('Approved '+c.filename+' saved as revision '+saved.revision+'. Restore is available in its code review/history.');})});approve.disabled=!c.can_approve;
    root.replaceChildren(h(c.filename+' · exact code review'),txt('Base r'+c.base_revision+' · current r'+c.current_revision+' · '+c.state),txt(c.summary||''),txt('Approval saves one exact server-stored candidate. It never executes code or completes tasks. No grant is activated here.'),label('Before'),before,label('After · proposed'),after,check,status,cluster(approve,btn('Decline candidate',()=>decide(async()=>{await rpc('bs_code_candidate','reject',args);done('Candidate declined. Shared code is unchanged.');}))));
    status.textContent=c.can_approve?(rights.fresh_mfa?'Ready for your exact approval.':'Protected merge requires one authenticator verification after review.'):'This candidate is no longer approvable. Open its exact history to check current state.';return;
   }
   if(item.type==='Operator asset review'){
    const parts=item.href.split('/'),target={id:parts[1],revision:Number(parts[2])};const {studioReviews}=await import('./control-studios.js?v=approval2');const node=await studioReviews(db,target);if(root.isConnected&&mine===ticket)root.replaceChildren(txt('Review this exact draft. Approval allows later operator publication; it does not publish it.'),node);return;
   }
   root.replaceChildren(txt('This request needs its existing exact review. Use Open exact review below; no generic approval is available here.'));
  }catch(e){if(root.isConnected&&mine===ticket)failure(e)}
 }
 queueMicrotask(load);return root;
}
