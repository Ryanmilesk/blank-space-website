// No Python or runtime JS is evaluated on this origin. Only fetch/hash/transport.
import {assets,frameHash} from './python-runtime/manifest.js?v=1';
const protocol='bs-python-v1';
export async function executePython(source,{signal,onOutput=()=>{},onState=()=>{}}={}){
 if(typeof source!=='string'||source.includes('\0')||new TextEncoder().encode(source).length>28000)throw Error('Use a smaller text example (28 KB including tests; no NUL characters).');
 if(!/^https?:$/.test(location.protocol)||!crypto.subtle||!window.Worker||!window.WebAssembly)throw Error('Local Python needs a supported online browser. Copy/download still works.');
 const abort=new AbortController(),cancel=()=>abort.abort(),suspend=()=>{if(document.hidden)cancel()};let downloadTimeout=false;if(signal?.aborted)return {state:'stopped'};signal?.addEventListener('abort',cancel,{once:true});document.addEventListener('visibilitychange',suspend);addEventListener('pagehide',cancel);const fetchTimer=setTimeout(()=>{downloadTimeout=true;cancel()},15000);
 let frame,watchdog,nonce,listener;
 try{
  const loaded=await Promise.all(assets.map(async asset=>{
   const url=new URL(asset.path,import.meta.url);url.searchParams.set('sha256',asset.sha256);const response=await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',signal:abort.signal});
   if(!response.ok||!response.body)throw Error('Python download unavailable. Your code is still here.');
   const reader=response.body.getReader(),chunks=[];let length=0;for(;;){const {value,done}=await reader.read();if(done)break;length+=value.byteLength;if(length>asset.bytes){await reader.cancel();throw Error('Python asset size check failed.')}chunks.push(value)}
   if(length!==asset.bytes)throw Error('Python asset size check failed.');const bytes=new Uint8Array(length);let at=0;for(const part of chunks){bytes.set(part,at);at+=part.length}
   const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');if(digest!==asset.sha256)throw Error('Python integrity check failed. Execution was cancelled.');return asset.kind==='wasm'?bytes.buffer:new TextDecoder('utf-8',{fatal:true}).decode(bytes);
  }));
  clearTimeout(fetchTimer);if(abort.signal.aborted)throw Error('Stopped.');
  const [runtime,wasm,worker,boot]=loaded;nonce=Array.from(crypto.getRandomValues(new Uint8Array(16)),v=>v.toString(16).padStart(2,'0')).join('');
  frame=document.createElement('iframe');frame.setAttribute('sandbox','allow-scripts');frame.name=nonce;frame.title='Isolated local Python';frame.hidden=true;frame.referrerPolicy='no-referrer';frame.setAttribute('allow',"camera 'none'; microphone 'none'; geolocation 'none'; clipboard-read 'none'; clipboard-write 'none'; usb 'none'; serial 'none'; hid 'none'; bluetooth 'none'; payment 'none'");
  const policy="default-src 'none'; script-src 'sha256-"+frameHash+"' 'wasm-unsafe-eval'; worker-src blob:; connect-src 'none'; frame-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'";
  frame.srcdoc='<!doctype html><meta http-equiv="Content-Security-Policy" content="'+policy+'"><script>'+boot+'</script>';
  let count=0;
  return await new Promise((resolve,reject)=>{
   let launched=false;const stopped=()=>resolve({state:'stopped'});abort.signal.addEventListener('abort',stopped,{once:true});
   listener=event=>{const m=event.data;if(event.source!==frame.contentWindow||event.origin!=='null'||!m||m.protocol!==protocol||m.nonce!==nonce)return;
    if(m.kind==='ready'&&!launched&&Object.keys(m).sort().join(',')==='kind,nonce,protocol'){launched=true;onState('running');frame.contentWindow.postMessage({protocol,nonce,kind:'launch',runtime,wasm,worker,source},'*',[wasm]);}
    else if(m.kind==='output'&&launched&&Object.keys(m).sort().join(',')==='kind,nonce,protocol,stream,text'&&['stdout','stderr'].includes(m.stream)&&typeof m.text==='string'&&m.text.length<=2000){count+=new TextEncoder().encode(m.text).length;if(count>16384){resolve({state:'output_limit'});return}onOutput(m.stream,m.text)}
    else if(m.kind==='finished'&&Object.keys(m).sort().join(',')==='kind,nonce,protocol,state'&&['ok','python_error','output_limit','runtime_error','isolation_error','timeout','stopped'].includes(m.state))resolve({state:m.state});
   };
   addEventListener('message',listener);watchdog=setTimeout(()=>resolve({state:'timeout'}),4000);document.body.append(frame);
  });
 }catch(e){const wasAborted=abort.signal.aborted;if(!wasAborted)cancel();if(wasAborted){if(!downloadTimeout)return {state:'stopped'};throw Error('Python download timed out. Retry when connected; your code is unchanged.')}throw e}
 finally{clearTimeout(fetchTimer);clearTimeout(watchdog);signal?.removeEventListener('abort',cancel);document.removeEventListener('visibilitychange',suspend);removeEventListener('pagehide',cancel);if(listener)removeEventListener('message',listener);frame?.remove()}
}
