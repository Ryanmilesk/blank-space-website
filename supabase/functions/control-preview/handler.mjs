const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function createHandler(env,fetcher=fetch){return async req=>{
 const origin='https://ryanmilesk.github.io',headers={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'authorization,apikey,content-type,x-client-info','Access-Control-Allow-Methods':'POST, OPTIONS','Cache-Control':'no-store','Content-Type':'application/json','Vary':'Origin'};
 const out=(data,status=200)=>Response.json(data,{status,headers});
 try{
  if(req.headers.get('Origin')!==origin)return out({error:'denied'},403);
  if(req.method==='OPTIONS')return new Response(null,{status:204,headers});
  if(req.method!=='POST'||!req.headers.get('Authorization')?.startsWith('Bearer '))return out({error:'denied'},401);
  const raw=await req.text();if(raw.length>1500)return out({error:'invalid'},400);const p=JSON.parse(raw);
  if(!['preview','discard'].includes(p.action)||Object.keys(p).some(k=>!['action','id','ticket','track','epoch','reviewer','revision','reason'].includes(k))||!Number.isSafeInteger(p.epoch)||p.epoch<0)return out({error:'invalid'},400);
  const discard=p.action==='discard',reviewer=p.reviewer===true;
  if(!uuid.test(discard?p.ticket:p.id||p.track)||discard&&reviewer||reviewer&&(!Number.isInteger(p.revision)||typeof p.reason!=='string'||p.reason.length<8||p.reason.length>200))return out({error:'invalid'},400);
  const base=env('SUPABASE_URL');if(!base||!env('SUPABASE_SERVICE_ROLE_KEY'))return out({error:'unavailable'},503);
  const rpc=async(action)=>fetcher(base+'/rest/v1/rpc/'+(reviewer?'bs_control_studio_review':'bs_control_studio'),{method:'POST',headers:{apikey:env('SUPABASE_ANON_KEY'),Authorization:req.headers.get('Authorization'),'Content-Type':'application/json'},body:JSON.stringify({action,p}),signal:AbortSignal.timeout(8000)});
  const checked=await rpc(discard?'discard_audio':reviewer||!p.track?'audio_preview':'audio_track_preview');if(!checked.ok)return out({error:'access_denied_or_unconfigured'},403);
  const data=await checked.json();if(typeof data?.path!=='string'||!uuid.test(data.path.slice(0,-4))||!data.path.endsWith('.mp3'))return out({error:'unavailable'},503);
  const privateHeaders={Authorization:'Bearer '+env('SUPABASE_SERVICE_ROLE_KEY'),apikey:env('SUPABASE_SERVICE_ROLE_KEY'),'Content-Type':'application/json'};
  if(discard){const removed=await fetcher(base+'/storage/v1/object/bs-radio',{method:'DELETE',headers:privateHeaders,body:JSON.stringify({prefixes:[data.path]}),signal:AbortSignal.timeout(8000)});if(!removed.ok)return out({error:'unavailable'},503);const finished=await rpc('discard_finish');return finished.ok?out({discarded:true}):out({error:'unavailable'},503)}
  const signed=await fetcher(base+'/storage/v1/object/sign/bs-radio/'+data.path,{method:'POST',headers:privateHeaders,body:JSON.stringify({expiresIn:60}),signal:AbortSignal.timeout(8000)});if(!signed.ok)return out({error:'unavailable'},503);
  const result=await signed.json(),path=result.signedURL||result.signedUrl;
  if(typeof path!=='string'||!path.startsWith('/object/sign/bs-radio/'+data.path+'?'))return out({error:'unavailable'},503);
  return out({url:base+'/storage/v1'+path,expiresIn:60});
 }catch{return out({error:'unavailable'},503)}
}}
