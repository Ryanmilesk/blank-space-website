import {codeCandidates,PROJECT as AI_PROJECT} from './code-candidates.js?v=quick1';
import {stack,card,line,cluster,h,txt,label,btn,field,form,details,el,notify,when} from './ui.js';
export async function sharedCode(ctx,project){
 const call=(action,p={})=>ctx.call('project_code',action,{project,...p});
 const root=card(h('Shared code file'),txt('One main.py file for this project. Share snippets in Chat or Discussions; the lead merges them manually.'));
 const view=stack();root.append(view);
 let data;
 async function load(revision){
  const loaded=await call('get',revision?{revision}:{});
  data=loaded;draw();
 }
 function draw(){
  const selected=data.revision;
  const stamp=selected?label('Revision '+selected+' · '+when(data.created)):txt('The lead or a project code admin can create main.py.');
  const preview=el('pre',data.body,'shared-code-text');preview.setAttribute('aria-label','Shared Python source');
  const status=txt('');status.setAttribute('role','status');
  const read=async()=>{if(!selected)throw Error('No saved file');return call('get',{revision:selected})};
  const copy=btn('Copy code',async()=>{
   const saved=await read();
   try{await navigator.clipboard.writeText(saved.body);notify('Code copied')}
   catch{status.textContent='Clipboard unavailable. Select and copy the source text below.'}
  });
  const download=btn('Download main.py',async()=>{
   const saved=await read();
   const url=URL.createObjectURL(new Blob([saved.body],{type:'text/plain;charset=utf-8'}));
   const a=el('a');a.href=url;a.download='main.py';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  });
  const history=details('Revision history',...data.history.map(v=>line(txt('r'+v.revision+' · '+(v.author_name||'Former member')+' · '+when(v.created)),
    btn('View revision '+v.revision,()=>load(v.revision)))));
  view.replaceChildren(stamp,...(selected?[cluster(copy,download)]:[]),status,preview,history);
  if(selected!==data.current_revision)view.append(btn('View latest saved revision',()=>load()));
  if(data.can_edit&&selected===data.current_revision){
   const input=field('body','Python source · plain text','textarea',data.body,false);
   input.lastChild.maxLength=65536;input.lastChild.rows=16;input.lastChild.spellcheck=false;input.lastChild.autocapitalize='off';
   input.lastChild.classList.add('shared-code-input');
   const draft=form([input],selected?'Save new revision':'Create main.py',async({body})=>{
    try{
     await call('save',{body,expected_revision:selected});
     notify('Shared code saved');
     try{await load()}catch{status.textContent='Saved successfully. Reload the latest revision when your connection returns.'}
    }catch(e){status.textContent=e.publicMessage||'Save failed. Your draft is still here.'}
   });
   view.append(draft,btn('Load latest (discard draft)',async()=>{
    if(input.lastChild.value!==data.body&&!confirm('Discard your draft and load the latest saved file?'))return;
    await load();
   }));
  }else view.append(txt(data.can_edit?'Older revision · view the latest before editing.':'Read only. Editors are the lead and designated project code admins.'));
  if(project===AI_PROJECT&&ctx.state?.role==='founder'&&selected===data.current_revision&&selected>0)view.append(codeCandidates(ctx,project,data,()=>load()));
  if(data.can_manage)view.append(details('Project code admins',
   txt('These permissions apply to this file. Team role labels do not grant editing rights.'),
   ...data.editors.map(person=>form([
    field('enabled',person.name+' · may edit shared code','checkbox',person.code_admin)
   ],'Save editor permission',async p=>{
    await call('editor',{member:person.member,enabled:p.enabled});
    notify('Editor permission saved');await load();
   }))));
 }
 await load();
 return root;
}
