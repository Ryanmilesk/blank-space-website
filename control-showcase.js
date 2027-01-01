import {stack,card,h,txt,link,form,field,details,el,when} from './ui.js';
const unavailable='Code Showcase queue is unavailable. Other counts exclude it. Existing moderators can use Community → Moderation; the operator needs the scoped adapter installed.';
export async function showcaseIndex(db){
 const {data,error}=await db.rpc('bs_control_showcase',{action:'index',p:{}});
 if(error){if(['PGRST202','42883'].includes(error.code))return {available:false,message:unavailable};throw Error('Code Showcase authorization or connection failed. Recheck MFA and retry.');}
 if(!data||typeof data.counts?.['Code Showcase']!=='number'||!Array.isArray(data.references))throw Error('Code Showcase queue returned an invalid response. Retry without acting on cached data.');
 return {...data,available:true};
}
export function withShowcase(index,extra){return extra.available?{...index,counts:{...index.counts,...extra.counts},references:[...index.references,...extra.references]}:index}
export function showcasePanel(db,index,{founder=false,refresh=()=>{}}={}){
 const reason=()=>{const f=field('reason','Case reason · 8–200 characters');f.lastChild.minLength=8;f.lastChild.maxLength=200;return f};
 const box=el('div','','control-showcase-cases');
 if(!index.available){box.append(txt(index.message),founder?link('Existing Community moderation','community.html#admin'):txt('Ask the founder to review in the existing Community moderation view.'));return box}
 const count=el('span','Code Showcase · '+index.counts['Code Showcase']+' awaiting review');count.dataset.showcaseCount='';
 const group=details('',count),cases=stack();group.firstChild.replaceChildren(count);box.append(group,cases);
 if(index.counts['Code Showcase']>index.references.length)group.append(txt('Showing the oldest '+index.references.length+' references; the count includes all pending reports. Resolve and refresh for the next cases.'));
 if(!index.references.length)group.append(txt('No Code Showcase reports awaiting review.'));
 for(const r of index.references){
  group.append(stack(txt(r.reference+' · '+when(r.stamp)),form([reason()],'Review code report',async p=>{
   cases.replaceChildren(txt('Opening exact case…'));
   try{
    const record=await invoke('open',{reference:r.reference,...p});
    const item=card(h(record.title||'Code Showcase case'),txt(record.details),txt('Revision '+record.revision+(record.deleted?' · deleted':record.removed?' · removed':'')));
    if(record.code!==null&&record.code!==undefined){item.append(txt(record.language||'Code'),txt(record.description||''),el('pre',record.code,'shared-code-text'));}
    if(record.restricted){item.append(txt('Protected content is not delegated. Existing authorized founder moderation is required.'));if(founder)item.append(link('Community moderation','community.html#admin'));}
    const decision=(action,label,effect)=>form([reason()],label,async q=>{
     if(!confirm(effect))return;
     try{await invoke(action,{reference:r.reference,revision:record.revision,...q});cases.replaceChildren();await refresh();}
     catch(e){cases.replaceChildren(txt(e.message));}
    });
    if(record.can_remove)item.append(decision('remove','Remove reviewed submission','Remove this exact reviewed revision from Code Showcase and withdraw its daily highlight? This does not delete project files or resolve other reports.'));
    if(record.can_resolve)item.append(decision('resolve','Resolve reviewed report','Mark only this reviewed report resolved? The submission is unchanged.'));
    cases.replaceChildren(item);cases.scrollIntoView({block:'nearest'});
   }catch(e){cases.replaceChildren(txt(e.message));}
  })));
 }
 return box;
 async function invoke(action,p){
  const {data,error}=await db.rpc('bs_control_showcase',{action,p});
  if(error){cases.replaceChildren();throw Error(error.message?.includes('CC_CONFLICT')?'This case or revision changed. Refresh and review again.':'Case unavailable. Verify MFA and access, then reopen the exact report.');}
  return data;
 }
}
