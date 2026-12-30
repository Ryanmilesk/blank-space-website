// Execute the service worker with synthetic fetch/cache transports, never real user data.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const handlers={},writes=[],scope='https://fixture.invalid/blank-space-website/';let fail=false;
const cache={addAll:async urls=>writes.push(...urls),match:async url=>({publicOffline:url.endsWith('/offline.html')})};
vm.runInNewContext(fs.readFileSync('sw.js','utf8'),{URL,location:new URL(scope),self:{registration:{scope},addEventListener:(n,f)=>handlers[n]=f},caches:{open:async()=>cache,keys:async()=>['blank-public-v1'],delete:async()=>true},fetch:async r=>{if(fail)throw Error('offline');return{network:r.url}}});
(async()=>{
 let installed;handlers.install({waitUntil:p=>installed=p});await installed;
 assert.deepEqual(writes.map(u=>u.slice(scope.length)),['offline.html','images/app-192.png','images/app-512.png','images/favicon.svg']);
 for(const [url,method,mode,authorized] of [['ask-talia.html?private=1','GET','navigate',false],['rest/v1/rpc/bs_founder_ai','POST','cors',true],['rest/v1/bs_members','GET','cors',true],['private-response.json','GET','cors',false],['https://provider.invalid/api','GET','cors',false],['supabase-config.js','GET','cors',false]]){
  const r={url:new URL(url,scope).href,method,mode,headers:{has:n=>authorized&&n==='Authorization'}};let response;
  handlers.fetch({request:r,respondWith:p=>response=p});
  if(mode==='navigate')assert.equal((await response).network,r.url);else assert.equal(response,undefined,'Must not intercept/cache private/API/config request');
 }
 fail=true;let fallback;handlers.fetch({request:{url:scope+'ask-talia.html?private=1',method:'GET',mode:'navigate',headers:{has:()=>false}},respondWith:p=>fallback=p});assert.equal((await fallback).publicOffline,true);assert.equal(writes.length,4);
 console.log('Executed SW privacy fixtures passed: only four public static assets cached; auth, API, POST, config and external responses never cached; offline private navigation receives generic public help only.');
})().catch(e=>{console.error(e);process.exitCode=1});
