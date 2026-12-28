import assert from 'node:assert/strict';
import {readiness,createHandler} from '../supabase/functions/ask-talia/handler.mjs';
const base={ASK_TALIA_ENABLED:'true',ASK_TALIA_AUTO_ENABLED:'true',ASK_TALIA_FREE_PLAN_CONFIRMED:'true',ASK_TALIA_PROVIDER_REVIEWED:'true',ASK_TALIA_GROQ_API_KEY:'TEST_ONLY_NOT_A_REAL_KEY',ASK_TALIA_GROQ_MODEL:'openai/gpt-oss-20b',ASK_TALIA_OPENROUTER_FALLBACK:'false',SUPABASE_URL:'https://fixture.invalid',SUPABASE_SERVICE_ROLE_KEY:'TEST_ONLY_SERVICE',SUPABASE_ANON_KEY:'TEST_ONLY_ANON'};
for(const [name,code] of Object.entries({ASK_TALIA_ENABLED:'enable_flag',ASK_TALIA_AUTO_ENABLED:'automatic_flag',ASK_TALIA_FREE_PLAN_CONFIRMED:'free_plan_confirmation',ASK_TALIA_PROVIDER_REVIEWED:'provider_review_confirmation',ASK_TALIA_GROQ_API_KEY:'groq_key_missing',ASK_TALIA_GROQ_MODEL:'production_model_mismatch'})){
 const config={...base,[name]:undefined};const r=readiness(k=>config[k]);assert(r.issues.includes(code));assert(Object.values(r.checks).every(v=>typeof v==='boolean'));assert(!JSON.stringify(r).includes('TEST_ONLY'));
}
assert.equal(readiness(k=>base[k]).issues.length,0);
const bad={...base,ASK_TALIA_GROQ_MODEL:'openai/gpt-oss-safeguard-20b'};assert(readiness(k=>bad[k]).issues.includes('production_model_mismatch'));
for(const enabled of [true,false]){
 const calls=[],config={...base,ASK_TALIA_AUTO_ENABLED:enabled?'true':'false'};
 const handler=createHandler(k=>config[k],async(url,options)=>{calls.push(url);if(url.includes('/auth/v1/user'))return Response.json({id:'00000000-0000-4000-8000-000000000001'});assert(url.includes('/rpc/bs_ask_talia_gate_v2'));assert.equal(JSON.parse(options.body).action,'status');return Response.json({enabled:true,version:2})});
 const response=await handler(new Request('https://fixture.invalid',{method:'POST',headers:{Origin:'https://ryanmilesk.github.io',Authorization:'Bearer TEST_ONLY_USER'},body:JSON.stringify({action:'status'})}));const data=await response.json();assert.equal(data.enabled,enabled);assert.equal(data.readiness.state,enabled?'ready':'configuration_required');assert(!JSON.stringify(data).includes('TEST_ONLY'));assert.equal(calls.length,2);
}
const denied=createHandler(k=>base[k],async url=>url.includes('/auth/v1/user')?Response.json({id:'00000000-0000-4000-8000-000000000002'}):Response.json({message:'AI_AGE_OR_ACCOUNT'},{status:403}));
const r=await denied(new Request('https://fixture.invalid',{method:'POST',headers:{Origin:'https://ryanmilesk.github.io',Authorization:'Bearer TEST_ONLY_USER'},body:'{"action":"status"}'}));const deniedData=await r.json();assert.equal(r.status,403);assert.equal(deniedData.error,'AI_AGE_OR_ACCOUNT');assert.equal(deniedData.readiness,undefined);
console.log('Readiness fixtures passed: boolean-only diagnostics, exact flags/production model, missing-key code, eligible enabled/disabled status, ordinary-member denial, no provider or submit calls.');
