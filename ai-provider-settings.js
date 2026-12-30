import {details,txt,btn,link,label} from './ui.js';
export function providerLabel(data){
 if(!data?.generation)return null;const providers=['input','output'].map(k=>data[k]).filter(p=>p==='Groq'||p==='OpenRouter');
 return label('Reply: '+data.generation+' · '+(data.model||'model not recorded')+' · screening: '+[...new Set(providers)].join(' / '));
}
export async function providerSettings(db,scope){
 const root=details('Optional free provider fallback'),say=txt('');say.setAttribute('role','status');
 const call=async(action)=>{const {data,error}=await db.rpc('bs_ai_provider_consent',{action,p:{scope,policy:'openrouter-free-v1'}});if(error)throw Error('Provider settings unavailable for this account/scope.');return data};
 async function draw(){try{const data=await call('status');root.replaceChildren(root.firstChild,txt('Groq remains primary. OpenRouter receives this scope’s submitted text and approved bounded context only after eligible Groq 429/503 capacity failure, explicit consent, owner configuration and live free/privacy/schema checks. No paid fallback, add-ons or automatic billing. This choice does not configure or activate a provider.'),txt('Current blocker: the pinned free model is absent from the reviewed catalogue. Fallback stays off until owner review and eligible routing are verified.'),txt(data.accepted?'Consent remembered for this scope. You can revoke it below.':'OpenRouter consent is off for this scope.'),btn(data.accepted?'Revoke OpenRouter consent':'Review OpenRouter consent',async()=>{if(!data.accepted&&!confirm('Allow OpenRouter and its eligible zero-retention providers to process deliberately submitted text and the same approved context for THIS scope, only on verified free fallback? Consent does not enable an unconfigured provider.'))return;try{await call(data.accepted?'revoke':'accept');await draw()}catch(e){say.textContent=e.message}}),link('OpenRouter privacy','https://openrouter.ai/privacy'),link('OpenRouter terms','https://openrouter.ai/terms'),say)}catch(e){root.append(txt(e.message))}}
 await draw();return root;
}
