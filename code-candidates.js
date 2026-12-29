import {stack,card,h,txt,label,btn,field,form,details,cluster,link,el,notify} from './ui.js';
import {navigationHelp} from './ai-help.js?v=1';
const PROJECT='d3f5be8d-84a4-4b3a-a7f2-8c9781f5473a',POLICY='stormbound-ai-v1';
const explain=e=>({CC_MFA_REQUIRED:'Verify your founder MFA in Control Center, then retry within 10 minutes.',AI_CODE_DENIED:'Your current Stormbound scoped board/code grant is required. Use the project permissions panel on Board.',AI_CODE_STALE:'The file changed or the candidate expired. Refresh the file and request a new candidate.',AI_CODE_DUPLICATE:'This candidate was already handled. Refresh its history.',AI_CONSENT:'Project AI consent was revoked or the source AI submission was deleted. Review consent on Board.',AI_CODE_SELECTION:'Select fewer own-code lines: the instruction and selection must fit 2,000 UTF-8 bytes. The reply must make a bounded change.'})[e.message]||e.publicMessage||'This action could not be confirmed. Refresh before retrying.';
export function codeCandidates(ctx,project,file,refresh){
 const root=details('Talia AI code changes · approval required');root.classList.add('ai-code-changes');
 const body=stack(),status=txt('Open to prepare or review a candidate.');status.setAttribute('role','status');root.append(status,body);
 const mfaHref=id=>'control-center.html?return='+encodeURIComponent('dashboard.html#workspaces/'+project+'/code'+(id?'/'+id:''));
 const call=(action,p={})=>ctx.call('code_candidate',action,{project,...p});
 let loaded=false,busy=false;
 const currentLines=()=>file.body.match(/[^\r\n]*(?:\r\n|\r|\n)|[^\r\n]+$/g)||[];
 async function inspect(id){
  try{
   const c=await call('get',{id});
   const before=el('pre',c.before,'shared-code-text'),after=el('pre',c.after??'No screened replacement available.','shared-code-text');
   before.setAttribute('aria-label','Exact before main.py');after.setAttribute('aria-label','Exact proposed main.py');
   const checked=field('approved','I reviewed this exact main.py before/after candidate','checkbox',false);
   const a=details('Full before · revision '+c.base_revision,before),b=details('Full after · unexecuted candidate',after);a.open=b.open=true;
   const view=card(h('Review '+c.filename),label('Base r'+c.base_revision+' · current r'+c.current_revision+' · '+c.state),txt(c.summary||'Awaiting screened AI output.'),txt('Talia has not executed code or edited any file. Only this exact server-stored candidate can be merged.'),a,b);
   const approve=btn('Approve & merge',async()=>{
    if(!checked.lastChild.checked){status.textContent='Review the exact before/after and confirm approval first.';return}
    try{const saved=await call('approve',{id,approved:true});window.dispatchEvent(new Event('bs-approval-resolved'));notify('Approved main.py saved as revision '+saved.revision);await refresh()}catch(e){status.textContent=explain(e)}
   });approve.disabled=!c.can_approve;
   if(c.state==='ready')view.append(checked,approve,...(!c.can_approve?[txt('This candidate is stale, expired, deleted or no longer consented. Request a new one.')]:[]));
   if(['prepared','ready'].includes(c.state))view.append(btn('Reject candidate',async()=>{try{await call('reject',{id});window.dispatchEvent(new Event('bs-approval-resolved'));status.textContent='Candidate rejected. Shared code unchanged.';await load()}catch(e){status.textContent=explain(e)}}));
   if(c.state==='merged'&&!c.rollback_revision)view.append(btn('Restore before as a new revision',async()=>{if(!confirm('Restore the before code as a new revision? This is allowed only if no later edits exist.'))return;try{const saved=await call('rollback',{id,approved:true});notify('Before code restored as revision '+saved.revision);await refresh()}catch(e){status.textContent=explain(e)}}));
   body.replaceChildren(view,btn('Back to candidates',load),link('Verify founder MFA',mfaHref(id)),link('Back to Quick Approvals','dashboard.html#alerts'));
  }catch(e){status.textContent=explain(e)}
 }
 async function load(){
  try{
   const rights=await call('status'),rows=await call('list');body.replaceChildren();status.textContent='main.py · current revision '+file.current_revision+' · candidates never apply themselves.';
   body.append(txt('Select only code you own. Groq receives the selected lines and your instruction after an exact preview, plus a small non-sensitive navigation guide. Unselected code, project history and other files are never sent.'),link('Project consent & scoped rights','#workspaces/'+project+'/board'),link('Verify founder MFA',mfaHref()));
   if(!rights.consented){body.append(txt('Accept existing project AI consent in the Stormbound assistant on Board before requesting code changes.'));return}
   if(!rights.fresh_mfa)body.append(txt('Fresh founder MFA is required to prepare or merge. Verify in Control Center, then retry.'));
   if(!currentLines().length){body.append(txt('Save non-empty starter code in main.py first. This pilot changes selected existing lines.'),...rows.map(c=>btn(c.filename+' · '+c.state,()=>inspect(c.id))));return}
   const first=field('first_line','First line','number',1),last=field('last_line','Last line','number',Math.min(3,currentLines().length)),instruction=field('instruction','Requested change · no secrets','textarea'),own=field('own_code','These selected lines are my own non-sensitive code','checkbox',false);
   for(const f of [first,last]){f.lastChild.min=1;f.lastChild.max=currentLines().length;f.lastChild.step=1}instruction.lastChild.maxLength=400;instruction.lastChild.rows=2;
   const exact=el('pre','','shared-code-text');exact.hidden=true;
   const send=btn('Send previewed selection to Talia AI',async()=>{
    if(busy||!send.dataset.id)return;busy=true;status.textContent='Screening and generating an unexecuted candidate…';
    try{
     const {data,error}=await ctx.db.functions.invoke('ask-talia',{body:{action:'propose',project,id:send.dataset.id,question:exact.textContent,consent:POLICY}});
     let code=data?.error;if(error)try{code=(await error.context?.json())?.error}catch{}
     if(error||code)throw Error(code||'AI unavailable');if(data?.status!=='published')throw Error('AI unavailable');
     await inspect(send.dataset.id);status.textContent='Candidate ready. Review the full exact before/after; no shared code has changed.';
    }catch(e){status.textContent=explain(e)+' No automatic retry was sent.'}finally{busy=false}
   });send.hidden=true;
   const prepare=form([cluster(first,last),instruction,own],'Prepare exact provider preview',async p=>{
    if(busy)return;if(!p.own_code){status.textContent='Confirm that the selected lines are your own before preparing.';return}
    try{const c=await call('prepare',{...p,first_line:Number(p.first_line),last_line:Number(p.last_line),filename:'main.py',revision:file.current_revision});exact.textContent=c.request;exact.hidden=false;send.dataset.id=c.id;send.hidden=false;status.textContent='Preview this exact selection/instruction. Send within 10 minutes. Approving a later candidate is a separate action.'}catch(e){status.textContent=explain(e)}
   });prepare.addEventListener('input',()=>{send.hidden=true;delete send.dataset.id;exact.hidden=true});
   body.append(prepare,exact,send,txt('Recent candidates · review is separate from generation'),...rows.map(c=>btn(c.filename+' · base r'+c.base_revision+' · '+c.state,()=>inspect(c.id))),btn('Refresh candidates',load));
   body.append(await navigationHelp(ctx.db,'project',project));
  }catch(e){status.textContent=explain(e);body.replaceChildren(link('Stormbound permissions & consent','#workspaces/'+project+'/board'),link('Verify founder MFA',mfaHref()),btn('Retry candidates',load))}
 }
 const target=location.hash.split('/')[3],exact=/^[a-f0-9-]{36}$/.test(target||'');
 root.addEventListener('toggle',()=>{if(root.open&&!loaded){loaded=true;if(exact)inspect(target);else load()}});
 if(exact)root.open=true;
 return root;
}
export {PROJECT};
