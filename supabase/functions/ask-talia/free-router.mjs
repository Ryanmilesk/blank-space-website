// Exact model only; currently absent from the live catalogue. No generic :free router.
export const FREE_MODEL='openai/gpt-oss-20b:free';
export const routerConfigured=env=>env('ASK_TALIA_OPENROUTER_FALLBACK')==='true'&&!!env('ASK_TALIA_OPENROUTER_API_KEY')?.trim()&&env('ASK_TALIA_OPENROUTER_MODEL')===FREE_MODEL&&env('ASK_TALIA_OPENROUTER_PROVIDER_REVIEWED')==='true'&&env('ASK_TALIA_OPENROUTER_FREE_PLAN_CONFIRMED')==='true';
const zero=p=>p&&p.prompt!=null&&p.completion!=null&&Object.values(p).every(v=>['string','number'].includes(typeof v)&&/^0(?:\.0+)?$/.test(String(v)));
export function eligibleFree(catalog,endpoints){
 const model=catalog?.data?.find(m=>m.id===FREE_MODEL),params=model?.supported_parameters||[];
 if(!model||!zero(model.pricing)||!['response_format','structured_outputs'].every(k=>params.includes(k)))return false;
 const rows=endpoints?.data?.endpoints;
 return Array.isArray(rows)&&rows.some(e=>zero(e.pricing)&&['response_format','structured_outputs'].every(k=>(e.supported_parameters||[]).includes(k))&&e.zdr===true&&e.data_collection==='deny');
}
export const routerPolicy=()=>({max_price:{prompt:0,completion:0},allow_fallbacks:false,require_parameters:true,data_collection:'deny',zdr:true});
export const tutorSystem='Optional Python tutor mode: use simple English. Teach one new fact or ask one question at a time. Let the learner try before giving hints, then offer one small hint before an answer. Review only code they deliberately submit. Do not dump a full solution unless explicitly requested after trying. Never execute code, change files/tasks, claim saved learning facts or import other chats. The learner alone edits their learning profile and recap.';
