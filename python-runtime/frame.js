// This exact hashed bootstrap runs in an allow-scripts-only srcdoc frame.
// The frame has an opaque origin and its CSP denies all network and subframes.
'use strict';
(()=>{
 const nonce=window.name,protocol='bs-python-v1';if(!/^[a-f0-9]{32}$/.test(nonce))return;
 const send=(kind,data={})=>parent.postMessage({protocol,nonce,kind,...data},'*');
 let worker=null,timer=null,started=false,finished=false,url=null,total=0;
 const stop=()=>{clearTimeout(timer);worker?.terminate();worker=null;if(url)URL.revokeObjectURL(url);url=null};
 const finish=state=>{if(finished)return;finished=true;stop();send('finished',{state})};
 // Check the actual browser-origin boundary before accepting any code/bytes.
 let parentDenied=false,storageDenied=false,cookieDenied=false;
 try{void parent.document}catch{parentDenied=true}
 try{void localStorage}catch{storageDenied=true}
 try{void document.cookie}catch{cookieDenied=true}
 if(!parentDenied||!storageDenied||!cookieDenied){send('finished',{state:'isolation_error'});return}
 addEventListener('message',event=>{
  const m=event.data;if(event.source!==parent||!m||m.protocol!==protocol||m.nonce!==nonce)return;
  if(m.kind==='stop'&&Object.keys(m).sort().join(',')==='kind,nonce,protocol'){finish('stopped');return}
  if(started||finished||m.kind!=='launch'||Object.keys(m).sort().join(',')!=='kind,nonce,protocol,runtime,source,wasm,worker'||typeof m.runtime!=='string'||m.runtime.length>30000||typeof m.worker!=='string'||m.worker.length>6000||typeof m.source!=='string'||m.source.includes('\0')||new TextEncoder().encode(m.source).length>28000||!(m.wasm instanceof ArrayBuffer)||m.wasm.byteLength>600000)return;
  started=true;
  try{
   url=URL.createObjectURL(new Blob([m.runtime,'\n',m.worker],{type:'text/javascript'}));worker=new Worker(url);
   worker.onmessage=e=>{const data=e.data;if(!data||data.nonce!==nonce||finished)return;
    if(data.kind==='output'&&Object.keys(data).sort().join(',')==='kind,nonce,stream,text'&&['stdout','stderr'].includes(data.stream)&&typeof data.text==='string'&&data.text.length<=2000){total+=new TextEncoder().encode(data.text).length;if(total>16384){finish('output_limit');return}send('output',{stream:data.stream,text:data.text})}
    else if(data.kind==='finished'&&Object.keys(data).sort().join(',')==='kind,nonce,state'&&['ok','python_error','output_limit','runtime_error'].includes(data.state))finish(data.state);
   };
   worker.onerror=()=>finish('runtime_error');timer=setTimeout(()=>finish('timeout'),2500);
   worker.postMessage({nonce,source:m.source,wasm:m.wasm},[m.wasm]);
  }catch{finish('isolation_error')}
 });
 addEventListener('pagehide',stop);send('ready');
})();
