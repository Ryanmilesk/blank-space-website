// App code never executes here: this source is concatenated only with the pinned
// runtime inside the opaque frame's disposable Blob worker. No imports or URLs.
'use strict';
for(const name of ['fetch','XMLHttpRequest','WebSocket','EventSource','importScripts','Worker','SharedWorker','BroadcastChannel','indexedDB','caches','navigator']){
  Object.defineProperty(self,name,{value:undefined,writable:false,configurable:false});
}
let launched=false,used=0,limited=false;
self.onmessage=async event=>{
  if(launched)return;const m=event.data;
  if(!m||Object.keys(m).sort().join(',')!=='nonce,source,wasm'||typeof m.nonce!=='string'||!/^[a-f0-9]{32}$/.test(m.nonce)||typeof m.source!=='string'||m.source.includes('\0')||new TextEncoder().encode(m.source).length>28000||!(m.wasm instanceof ArrayBuffer)||m.wasm.byteLength>600000)return;
  launched=true;self.onmessage=null;
  const send=(kind,data)=>self.postMessage({kind,nonce:m.nonce,...data});
  const buffers={stdout:'',stderr:''},decoders={stdout:new TextDecoder(),stderr:new TextDecoder()};
  const flush=()=>{for(const stream of ['stdout','stderr']){if(buffers[stream])send('output',{stream,text:buffers[stream]});buffers[stream]=''}};
  const output=(stream,bytes)=>{if(used+bytes.byteLength>16384){limited=true;throw Error('OUTPUT_LIMIT')}used+=bytes.byteLength;buffers[stream]+=decoders[stream].decode(bytes,{stream:true});while(buffers[stream].length>=1000){send('output',{stream,text:buffers[stream].slice(0,1000)});buffers[stream]=buffers[stream].slice(1000)}};
  try{
    const runtime=await createBlankPython({wasmBinary:new Uint8Array(m.wasm),bsWrite:(stream,bytes)=>output(stream===2?'stderr':'stdout',bytes),print:s=>output('stdout',new TextEncoder().encode(String(s)+'\n')),printErr:s=>output('stderr',new TextEncoder().encode(String(s)+'\n')),onAbort:()=>{throw Error('RUNTIME_ABORT')},instantiateWasm(imports,receive){
      const module=new WebAssembly.Module(m.wasm),instance=new WebAssembly.Instance(module,imports),memory=Object.values(instance.exports).find(v=>v instanceof WebAssembly.Memory);
      if(!memory||memory.buffer.byteLength!==8388608)throw Error('MEMORY_BOUNDARY');
      let grew=false;try{memory.grow(1);grew=true}catch(e){if(!(e instanceof RangeError))throw e}if(grew)throw Error('MEMORY_BOUNDARY');
      receive(instance,module);return instance.exports;
    }});
    runtime._bs_init();
    const result=await runtime.ccall('bs_run','number',['string'],[m.source],{async:true});
    flush();send('finished',{state:result===0?'ok':'python_error'});
  }catch{flush();send('finished',{state:limited?'output_limit':'runtime_error'})}
  self.close();
};
