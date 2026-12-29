import {createHandler} from '../supabase/functions/control-preview/handler.mjs';
import assert from 'node:assert/strict';
const id='00000000-0000-4000-8000-000000000001',path=id+'.mp3';
const origin='https://ryanmilesk.github.io',base='https://fixture.invalid';
const env=k=>({SUPABASE_URL:base,SUPABASE_ANON_KEY:'FIXTURE_PUBLIC',SUPABASE_SERVICE_ROLE_KEY:'FIXTURE_PRIVATE'}[k]);
let calls=[],denied=false,malformed=false,storageFail=false;
const handler=createHandler(env,async(url,options)=>{
 calls.push({url,options});
 if(url.includes('/rpc/'))return denied?Response.json({message:'denied'},{status:403}):Response.json({path:malformed?'../secret.mp3':path});
 return storageFail?Response.json({error:'FIXTURE_PRIVATE'},{status:500}):Response.json({signedURL:'/object/sign/bs-radio/'+path+'?token=FIXTURE_TEMPORARY'});
});
async function request(p={},headers={}){calls=[];return handler(new Request(base,{method:'POST',headers:{Origin:origin,Authorization:'Bearer FIXTURE_MEMBER','Content-Type':'application/json',...headers},body:JSON.stringify({action:'preview',id,epoch:1,...p})}))}
assert.equal((await request()).status,200);assert.equal(calls.length,2);assert.deepEqual(JSON.parse(calls[1].options.body),{expiresIn:60});assert.equal(calls[0].options.headers.Authorization,'Bearer FIXTURE_MEMBER');assert(!calls[0].options.headers.apikey.includes('PRIVATE'));
const signed=await (await request()).json();assert.equal(signed.expiresIn,60);assert(!JSON.stringify(signed).includes('FIXTURE_PRIVATE'));
for(const p of [{path:'other.mp3'},{expiresIn:99999},{id:'../secret'},{epoch:-1},{reviewer:true,revision:1,reason:'short'},{action:'discard',ticket:id,reviewer:true}]){assert.equal((await request(p)).status,400);assert.equal(calls.length,0)}
assert.equal((await request({}, {Origin:'https://attacker.invalid'})).status,403);assert.equal(calls.length,0);
assert.equal((await request({}, {Authorization:''})).status,401);assert.equal(calls.length,0);
denied=true;assert.equal((await request()).status,403);assert.equal(calls.length,1);denied=false;
malformed=true;assert.equal((await request()).status,503);assert.equal(calls.length,1);malformed=false;
storageFail=true;const failure=await request();assert.equal(failure.status,503);assert(!JSON.stringify(await failure.json()).includes('PRIVATE'));storageFail=false;
await request({reviewer:true,revision:1,reason:'Fixture case review'});assert(calls[0].url.endsWith('bs_control_studio_review'));assert.equal(JSON.parse(calls[0].options.body).action,'audio_preview');
await request({id:undefined,track:id});assert.equal(JSON.parse(calls[0].options.body).action,'audio_track_preview');
const discard=await request({action:'discard',ticket:id});assert.equal(discard.status,200);assert.equal(calls.length,3);assert.deepEqual(JSON.parse(calls[1].options.body),{prefixes:[path]});assert.equal(JSON.parse(calls[2].options.body).action,'discard_finish');
assert.equal((await createHandler(()=>undefined)(new Request(base,{method:'POST',headers:{Origin:origin,Authorization:'Bearer FIXTURE_MEMBER'},body:JSON.stringify({action:'preview',id,epoch:1})}))).status,503);
console.log('Control preview fixtures passed: member-JWT authorization before storage, denied/malformed/error fail closed, fixed 60-second URL, scoped founder review, exact unused-file discard, no paths/secrets accepted or leaked.');
