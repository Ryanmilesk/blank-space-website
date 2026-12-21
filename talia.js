import {field,form,h,modal,stack,txt} from './ui.js';
export function assistant(db,project){
 const history=[],thread=stack(),status=txt('');
 status.setAttribute('role','status');
 const input=field('message',project?'Brief for your draft':'Question','textarea');
 const send=form([input],project?'Draft a plan':'Ask TALIA',async({message})=>{
  const next={role:'user',content:message.trim()};
  if(!next.content)return;
  const messages=[...history.slice(-8),next];
  while(messages.length>1&&new TextEncoder().encode(messages.map(m=>m.content).join('')).length>6000)messages.splice(0,2);
  status.textContent='Thinking…';
  input.lastChild.readOnly=true;
  try{
   const {data,error}=await db.functions.invoke('talia',{body:{messages,project},signal:AbortSignal.timeout(22000)});
   if(error||!data?.text){status.textContent=error?.context?.status===429?'Limit reached or access unavailable.':'TALIA is offline. Your text is still here.';return}
   history.push(next,{role:'assistant',content:data.text});
   const answer=field('answer',project?'Editable draft · copy only after review':'TALIA','textarea',data.text);
   answer.lastChild.rows=8;answer.lastChild.readOnly=!project;
   thread.append(txt(next.content),answer);
   input.lastChild.value='';status.textContent='Answer ready.';
   answer.lastChild.focus();
  }catch{status.textContent='Request failed. Try again later.'}
  finally{input.lastChild.readOnly=false}
 });
 modal(h('TALIA'),txt('Sending shares this conversation with an external AI provider. Leave out private information and keys. No files or workspace content are attached. Answers may be wrong. Closing clears this chat.'),thread,status,send);
}
