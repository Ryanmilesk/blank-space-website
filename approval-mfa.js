import {el,txt,h,btn,link} from './ui.js';
export function approvalMFA(db,key,verified){
 const root=el('section','','approval-mfa'),status=txt('Checking authenticator setup…');status.setAttribute('role','status');
 const back=/^[a-f0-9]{32}$/.test(key||'')?'dashboard.html#alerts/approval/'+key:'dashboard.html#alerts';
 root.append(h('Verify with your authenticator'),txt('One verification lasts up to 10 minutes for protected actions. It does not approve this request or grant editing access.'),status,link('Set up authenticator and return here','control-center.html?return='+encodeURIComponent(back)));
 (async()=>{try{
  const {data,error}=await db.auth.mfa.listFactors();if(error)throw error;const factor=data?.totp?.find(f=>f.status==='verified');
  if(!root.isConnected)return;if(!factor){status.textContent='Set up your authenticator in Control Center, then use Return to approval. No request will be approved automatically.';return}
  status.textContent='Enter the current code here only. Never send it in a chat.';const label=el('label','Authenticator code'),input=el('input');input.type='text';input.inputMode='numeric';input.autocomplete='one-time-code';input.pattern='[0-9]{6}';input.maxLength=6;label.append(input);
  let busy=false;const verify=btn('Verify and return to this review',async()=>{if(busy)return;if(!/^[0-9]{6}$/.test(input.value)){status.textContent='Enter the six-digit authenticator code.';return}busy=true;verify.disabled=true;
   try{const challenge=await db.auth.mfa.challenge({factorId:factor.id});if(challenge.error)throw challenge.error;const result=await db.auth.mfa.verify({factorId:factor.id,challengeId:challenge.data.id,code:input.value});if(result.error)throw result.error;input.value='';if(root.isConnected)await verified();}
   catch{status.textContent='Verification was not confirmed. Try a current code; this request remains pending.'}
   finally{input.value='';busy=false;verify.disabled=false}
  });root.append(label,verify);
 }catch{if(root.isConnected)status.textContent='Verification is unavailable here. Use Control Center and return to this exact review.'}})();return root;
}
