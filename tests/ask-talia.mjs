import assert from 'node:assert/strict';
import {createHandler,CONSENT} from '../supabase/functions/ask-talia/handler.mjs';
const id='00000000-0000-4000-8000-000000000001',run='00000000-0000-4000-8000-000000000099';
const base={SUPABASE_URL:'https://fixture.invalid',SUPABASE_ANON_KEY:'TEST_ONLY_PUBLIC',SUPABASE_SERVICE_ROLE_KEY:'TEST_ONLY_SERVICE',ASK_TALIA_ENABLED:'true',ASK_TALIA_FREE_PLAN_CONFIRMED:'true',ASK_TALIA_PROVIDER_REVIEWED:'true',ASK_TALIA_GROQ_API_KEY:'TEST_ONLY_GROQ',ASK_TALIA_GROQ_MODEL:'openai/gpt-oss-20b',ASK_TALIA_OPENROUTER_FALLBACK:'true',ASK_TALIA_OPENROUTER_API_KEY:'TEST_ONLY_OR',ASK_TALIA_OPENROUTER_MODEL:'fixture/model:free'};
function fixture(options={}){
 const calls=[];const env={...base,...options.env};
 const mock=async(url,init={})=>{
  const b=init.body?JSON.parse(init.body):null;calls.push({url,body:b,headers:init.headers});
  if(url.endsWith('/auth/v1/user'))return Response.json(options.auth===false?{}:{id},{status:options.auth===false?401:200});
  if(url.includes('/rpc/')){
   if(b.action==='status'&&options.ageDenied)return Response.json({message:'AI_AGE_OR_ACCOUNT'},{status:400});
   if(b.action==='start'&&options.roleDenied)return Response.json({message:'AI_DENIED'},{status:400});
   if(b.action==='start'&&options.limit)return Response.json({message:'AI_DAILY_LIMIT'},{status:400});
   return Response.json(b.action==='status'?{enabled:options.enabled!==false}:b.action==='start'?{question:'Human-approved non-sensitive fixture summary',run}:{status:'input_review'});
  }
  if(url.endsWith('/models'))return Response.json({data:[{id:env.ASK_TALIA_OPENROUTER_MODEL,pricing:{prompt:options.paid?'0.01':'0',completion:'0'}}]});
  if(url.includes('api.groq.com')){
   if(options.network)throw Error('fixture transport');
   return Response.json(options.groqBody||{choices:[{message:{content:'Safe fixture guidance'},finish_reason:'stop'}]},{status:options.status||200});
  }
  if(url.includes('openrouter.ai'))return Response.json({choices:[{message:{content:'Safe free fallback answer'},finish_reason:'stop'}]});
  throw Error('Unexpected destination');
 };
 const request=async(body,headers={})=>{
  const res=await createHandler(n=>env[n],mock)(new Request('https://fixture.invalid/functions/v1/ask-talia',{method:'POST',headers:{Origin:'https://ryanmilesk.github.io',Authorization:'Bearer fixture-user','Content-Type':'application/json',...headers},body:JSON.stringify(body)}));
  return {status:res.status,data:await res.json()};
 };
 return {calls,request};
}
const generate={action:'generate',id};
for(const field of ['ASK_TALIA_ENABLED','ASK_TALIA_FREE_PLAN_CONFIRMED','ASK_TALIA_PROVIDER_REVIEWED','ASK_TALIA_GROQ_API_KEY']){
 const f=fixture({env:{[field]:''}});assert.equal((await f.request({action:'status'})).data.enabled,false);assert.equal((await f.request(generate)).data.error,'AI_DISABLED');assert(!f.calls.some(c=>c.url.includes('groq.com')));
}
for(const options of [{auth:false},{ageDenied:true},{roleDenied:true},{limit:true}]){const f=fixture(options);assert((await f.request(generate)).status>=400);assert(!f.calls.some(c=>c.url.includes('groq.com')))}
{
 const f=fixture();assert.equal((await f.request({action:'submit',id,question:'Fixture public question'})).data.error,'consent_required');
 assert.equal((await f.request({action:'submit',id,question:'Fixture public question',consent:CONSENT})).data.status,'input_review');assert(!f.calls.some(c=>c.url.includes('groq.com')),'No provider call before human input review');
}
for(const extra of [{task:{title:'PRIVATE FIXTURE TASK'}},{project:'fixture-project'},{messages:[{role:'user',content:'private history'}]},{model:'paid-model'},{is_founder:true},{role:'founder'},{question:'x'.repeat(2001)}]){
 const f=fixture();assert.equal((await f.request({action:'submit',id,question:'Allowed summary',consent:CONSENT,...extra})).status,400);assert(!f.calls.some(c=>c.url.includes('groq.com')));
}
{
 const f=fixture();const r=await f.request(generate);assert.equal(r.data.status,'output_review');assert(!('text' in r.data));
 const gen=f.calls.find(c=>c.url.includes('groq.com'));assert.equal(gen.body.messages.length,2);assert.equal(gen.body.messages[1].content,'Human-approved non-sensitive fixture summary');assert.equal(gen.body.max_tokens,384);assert.equal(f.calls.find(c=>c.body?.action==='start').body.p.units,2);assert(!JSON.stringify(gen.body).includes(id));
 assert(f.calls.some(c=>c.body?.action==='complete'));assert(!f.calls.some(c=>/bs_collab|bs_dm|bs_project/.test(c.url)));
}
{const f=fixture({status:429,groqBody:{error:{code:'rate_limit_exceeded'}},env:{ASK_TALIA_OPENROUTER_FALLBACK:'false'}});assert.equal((await f.request(generate)).status,429);assert(!f.calls.some(c=>c.url.includes('openrouter.ai')));}
for(const status of [429,503]){
 const f=fixture({status,groqBody:{error:{code:'rate_limit_exceeded'}}});assert.equal((await f.request(generate)).status,200);
 const fallback=f.calls.find(c=>c.url.endsWith('openrouter.ai/api/v1/chat/completions'));assert(fallback);assert(fallback.body.model.endsWith(':free'));assert.deepEqual(fallback.body.provider.max_price,{prompt:0,completion:0});assert.equal(fallback.body.provider.allow_fallbacks,false);assert.equal(fallback.body.provider.zdr,true);
}
for(const options of [{status:403},{status:500},{status:429,groqBody:{error:{code:'content_policy_violation'}}},{groqBody:{choices:[{finish_reason:'content_filter'}]}},{groqBody:{choices:[{message:{refusal:'Denied'}}]}},{network:true}]){
 const f=fixture(options);assert((await f.request(generate)).status>=400);assert(!f.calls.some(c=>c.url.includes('openrouter.ai')),'No safety/auth/network/unknown fallback');assert(f.calls.some(c=>c.body?.action==='fail'));
}
for(const options of [{paid:true},{env:{ASK_TALIA_OPENROUTER_MODEL:'fixture/paid'}},{env:{ASK_TALIA_OPENROUTER_MODEL:'google/gemini:free'}}]){
 const f=fixture({...options,status:429,groqBody:{error:{code:'rate_limit_exceeded'}}});assert((await f.request(generate)).status>=400);assert(!f.calls.some(c=>c.url.endsWith('openrouter.ai/api/v1/chat/completions')));
}
{
 const f=fixture();assert.equal((await f.request(generate,{Origin:'https://other.invalid'})).status,403);assert.equal(f.calls.length,0);
}
console.log('Ask Talia mock Edge tests passed: disabled gates, Auth/age/role/consent/quota denial, moderated stages, no private task/history input, bounded output, free-only routing and no unsafe fallback. No provider was contacted.');
