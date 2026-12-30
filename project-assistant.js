import {showFact} from './talia-facts.js?v=1';
import {stack,card,h,txt,label,btn,field,form,details,cluster,link,el,notify,when} from './ui.js';
const PROJECT='d3f5be8d-84a4-4b3a-a7f2-8c9781f5473a',POLICY='stormbound-ai-v1';
export async function projectAssistant(ctx,project,openFiles){
 const root=details('Talia AI · Stormbound assistant'),status=txt('Loading project assistant…'),feed=stack(),tools=stack();
 root.classList.add('project-assistant');status.setAttribute('role','status');root.append(txt('AI, not the @talia member or Control Center operator. Guidance only here. For a code candidate with explicit Approve & merge, open Notes & files → Shared code → Talia AI code changes. Tasks still require human actions on Board.'),status,tools,feed);
 const call=(action,p={})=>ctx.call('project_talia',action,{project,...p});
 let busy=false,requestId=null,lastText='';
 const message=e=>e.publicMessage||'Assistant unavailable. Your draft is preserved. Check project access, consent or service availability.';
 async function load(){
  try{
   const data=await call('list');status.textContent='Project-only replies · never added to public Ask Talia';tools.replaceChildren();
   feed.replaceChildren(...data.posts.map(post=>{
    const q=el('pre',post.question,'ask-ai-text'),a=el('pre',post.answer,'ask-ai-text');
    return card(label('Ryan · submitted text · '+when(post.created)),q,h('Talia AI · proposed guidance'),a,
     cluster(btn('Report AI reply',async()=>{const reason=prompt('Report reason · 8–500 characters. Do not include private project content.')?.trim();if(!reason)return;await call('report',{id:post.id,reason});notify('AI report sent. Private project text is not included.')}),post.mine&&btn('Delete submission & reply',async()=>{await call('delete',{id:post.id});await load()})));
   }));
   if(!data.posts.length)feed.append(txt('No project AI replies yet.'));
   if(!data.requester){tools.append(txt('Only Ryan can request assistance during this pilot.'));return}
   const rights=await ctx.call('stormbound_access','status',{project});
   if(!rights.board_admin||!rights.code_admin)tools.append(details('Optional editing permissions · not needed for chat guidance',txt('Enable project-only board/task management and shared-code editing. Current lead and team stay unchanged. Requires founder verification with fresh MFA; this never grants the AI permissions.'),
    btn('Enable my Stormbound board/code rights',async()=>{try{await ctx.call('stormbound_access','grant',{project});notify('Stormbound project permissions enabled');await ctx.render()}catch(e){status.textContent=e.message?.includes('CC_MFA_REQUIRED')?'Verify your founder MFA in Control Center, then return here within 10 minutes and retry.':'Permission update could not be confirmed. Refresh to check, then retry with fresh founder MFA.'}}),link('Open Control Center for MFA','control-center.html')));
   const disclosure=txt('Groq processes only the question/code you type and preview here. Submit your own non-sensitive code only: no secrets, other people’s text, private history or files. Your screened question and answer are shared with current authorized Stormbound members, with author deletion and consent revocation available here. No code runs and no task or file changes automatically.');
   const consent=details('Project AI consent & privacy',disclosure,link('Provider and AI terms','guidelines.html#ask-talia'));
   consent.open=!data.consented;
   if(!data.consented){consent.append(btn('I agree to project AI processing and sharing',async()=>{await call('accept',{policy:POLICY});await load()}));tools.append(consent);return}
   consent.append(btn('Revoke project AI consent',async()=>{await call('revoke',{policy:POLICY});await load()}));tools.append(consent);
   const input=field('question','Your question or own sanitized code · up to 2,000 characters','textarea',lastText);input.lastChild.maxLength=2000;input.lastChild.rows=4;input.lastChild.spellcheck=false;
   const preview=el('pre','','ask-ai-text');preview.hidden=true;
   const send=btn('Confirm & ask Talia AI',async()=>{
    if(busy)return;const question=input.lastChild.value.trim();if(!question||question!==lastText){status.textContent='Preview your current text before sending.';return}
    busy=true;send.disabled=true;input.lastChild.disabled=true;status.textContent='Screening and preparing proposed guidance…';
    try{
     if(await showFact(ctx.db,question,{scope:'project',project})){status.textContent='Read-only lookup shown only to you; nothing posted or sent to a provider.';return}
     const result=await ctx.db.functions.invoke('ask-talia',{body:{action:'submit',project,id:requestId,question,consent:POLICY}});
     const err=result.error||result.data?.error;
     if(err){let code=result.data?.error;try{code=(await result.error?.context?.json())?.error||code}catch{}throw Error(code==='AI_CONSENT'?'Consent was revoked. Refresh project AI consent.':code==='capacity_unavailable'?'Free provider capacity is unavailable. Try later.':'Request unavailable. Check consent, access or the free provider status.')}
     lastText='';requestId=null;notify('Talia AI replied inside Stormbound');await load();
    }catch(e){status.textContent=e.message||message(e)}finally{busy=false;send.disabled=false;input.lastChild.disabled=false}
   });send.hidden=true;
   const draft=form([input],'Preview text to send',async({question})=>{
    if(busy||!question.trim())return;if(question.trim()!==lastText||!requestId)requestId=crypto.randomUUID();lastText=question.trim();preview.textContent=lastText;preview.hidden=false;send.hidden=false;
    status.textContent='Confirm this exact text will be processed by Groq and shared only in Stormbound.';
   });input.addEventListener('input',()=>{send.hidden=true;preview.hidden=true});
   tools.append(draft,preview,send,cluster(link('Apply a task manually in Board','#workspaces/'+project+'/board'),btn('Open Notes & files for a code review',openFiles)));
  }catch(e){status.textContent=message(e);tools.replaceChildren(btn('Retry assistant',load))}
 }
 if(project===PROJECT)await load();return root;
}
