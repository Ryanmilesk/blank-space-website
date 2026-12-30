import {details,txt,btn,field,form,el,line,notify} from './ui.js';
export function learningControls(api,memory,refresh,say){
 const panel=details('Python tutor & continuity');
 const fieldText=(name,title,value)=>{const node=field(name,title,'textarea',value,false);node.lastChild.maxLength=1000;node.lastChild.rows=3;return node};
 const editor=form([
  field('tutor','Python tutor · simple English, one fact/question at a time','checkbox',memory.tutor),
  field('context_enabled','Include up to three recent exchanges from this private chat','checkbox',memory.context_enabled),
  fieldText('profile','My optional learning profile · own non-sensitive text',memory.profile),field('use_profile','Include my reviewed learning profile in requests','checkbox',memory.use_profile),
  fieldText('recap','My optional concise recap · manually written/reviewed',memory.recap),field('use_recap','Include my reviewed recap in requests','checkbox',memory.use_recap)
 ],'Review & save learning settings',async p=>{
  const dialog=el('dialog','','ask-sheet');dialog.setAttribute('aria-label','Review private learning settings');const error=txt('');error.setAttribute('role','status');dialog.append(txt('Only these manually supplied notes and choices will be saved. No Dot, public, project or other chat content is imported.'),el('pre',JSON.stringify(p,null,2)),error,line(btn('Cancel',()=>dialog.close()),btn('Save reviewed settings',async()=>{try{await api('save_learning',{...p,expected_version:memory.version});dialog.close();notify('Private learning settings saved.');await refresh()}catch(e){error.textContent=e.message;say(e.message)}})));dialog.addEventListener('close',()=>dialog.remove(),{once:true});document.body.append(dialog);dialog.showModal();dialog.querySelector('button').focus();
 });
 const preview=el('div');
 const act=async(action,question)=>{if(!confirm(question))return;try{await api(action);notify('Private context updated.');await refresh()}catch(e){say(e.message)}};
 panel.append(txt('Optional, private and editable. The tutor lets you try before hints/answers and reviews only code you deliberately send. Notes are not automatically inferred or imported. Each note is limited to 1,000 characters; context is capped at three exchanges (600 question / 900 answer characters each).'),editor,
  btn('Review next request context',async()=>{try{const data=await api('context_preview');preview.replaceChildren(el('pre',JSON.stringify(data,null,2)))}catch(e){say(e.message)}}),preview,
  btn('Start fresh future context',()=>act('clear_context','Stop using all earlier exchanges and disable saved notes for future requests? History and note text stay stored; re-enable notes only after reviewing them.')),
  btn('Delete saved learning profile',()=>act('delete_profile','Delete the saved profile and start fresh future context? Other note text remains stored but disabled.')),
  btn('Delete saved recap',()=>act('delete_recap','Delete the saved recap and start fresh future context? Other note text remains stored but disabled.')),
  btn('Export settings + latest 60 exchanges',async()=>{try{const data=await api('export');const blob=new Blob([JSON.stringify({format:'blank-space-private-ai-v2',...data},null,2)],{type:'application/json;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='blank-space-private-ai-export.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);notify(data.truncated?'Exported latest 60 exchanges and settings; older history remains stored.':'Private settings and visible history exported.')}catch(e){say(e.message)}}));
 return panel;
}
