// Genuine locally compiled MicroPython WASM, synthetic browser origin/data only.
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const hash=crypto.createHash('sha256').update(fs.readFileSync('python-runtime/frame.js')).digest('base64');
const html=`<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self' 'sha256-${hash}' 'wasm-unsafe-eval'; worker-src blob:; frame-src about:; connect-src 'self'; style-src 'none'; base-uri 'none'"><main>Trusted test origin</main>`;
(async()=>{const b=await chromium.launch({executablePath:'/usr/bin/chromium'});try{
 const p=await b.newPage({viewport:{width:390,height:844}}),requests=[],csp=[];await p.context().addCookies([{name:'synthetic_cookie',value:'NOT_REAL',url:'http://localhost/'}]);p.on('console',m=>{if(m.type()==='error')csp.push(m.text())});await p.route('**/*',r=>{const u=new URL(r.request().url());requests.push({url:u.href,headers:r.request().headers()});if(u.hostname!=='localhost')return r.abort();if(u.pathname==='/fixture.html')return r.fulfill({contentType:'text/html',body:html});const f=path.resolve('.'+u.pathname);return fs.existsSync(f)?r.fulfill({path:f,contentType:f.endsWith('.wasm')?'application/wasm':f.endsWith('.js')?'text/javascript':undefined}):r.fulfill({status:404,body:''})});await p.goto('http://localhost/fixture.html');await p.evaluate(()=>{localStorage.setItem('synthetic_auth','NOT_REAL');sessionStorage.setItem('synthetic_session','NOT_REAL')});
 await p.evaluate(async()=>{const m=await import('./python-runner.js');window.run=async source=>{window.output={stdout:'',stderr:''};window.aborter=new AbortController();window.result=await m.executePython(source,{signal:aborter.signal,onOutput:(stream,text)=>output[stream]+=text});return {result,output}}});
 const first=await p.evaluate(()=>run('print("hello café")\nassert sum(range(5)) == 10\n'));console.log('First WASM result',first,'CSP console',csp);assert.equal(first.result.state,'ok');assert.equal(first.output.stdout,'hello café\n');assert.equal(first.output.stderr,'');
 const cases=[
 ['for i in range(100):\n    payload = bytearray(50000)\nprint("GC works")','ok','GC works'],
 ['def f(x):\n    return x * 2\nprint([f(i) for i in range(4)])\nassert f(3) == 6','ok','[0, 2, 4, 6]'],
 ['assert 1 == 2','python_error','AssertionError'],
 ['raise ValueError("fixture failure")','python_error','ValueError: fixture failure'],
 ['if True print("bad")','python_error','SyntaxError'],
 ['print(input("name?"))','python_error','NameError'],
 ['print(open("/etc/passwd").read())','python_error','NameError'],
 ['data = bytearray(10 * 1024 * 1024)','python_error','MemoryError'],
 ['def f():\n    return f()\nf()','python_error','maximum recursion'],
 ['while True: pass','timeout',''],
 ['while True: print("x" * 200)','output_limit',''],
 ['while True: print("x", end="")','output_limit',''],
 ['print("x" * 20000, end="")','output_limit',''],
 ];
 for(const [code,state,text] of cases){const r=await p.evaluate(code=>run(code),code);assert.equal(r.result.state,state,code+' '+JSON.stringify(r));assert((r.output.stdout+r.output.stderr).includes(text),JSON.stringify(r));assert(Buffer.byteLength(r.output.stdout+r.output.stderr)<=16384);assert.equal(await p.locator('iframe').count(),0)}
 // Actual Python import attempts cannot reach JS, network, filesystem or devices.
 for(const name of ['js','jsffi','os','socket','network','machine','ffi','uctypes','ctypes','threading','subprocess','builtins.open','pyodide']){const r=await p.evaluate(name=>run('__import__('+JSON.stringify(name)+')'),name);assert.equal(r.result.state,'python_error',name);assert(r.output.stderr.includes('ImportError'),name+' '+r.output.stderr)}
 // Prove storage/parent/cookie denial in the real opaque frame and deny network
 // via actual browser APIs too (stronger than relying on module import errors).
 const readyWorker=p.waitForEvent('worker');const pending=p.evaluate(()=>run('while True: pass'));await readyWorker;const frame=p.frames().find(f=>f!==p.mainFrame());const boundary=await frame.evaluate(async()=>{
  const denied=fn=>{try{fn();return false}catch{return true}};
  let network=false;try{await fetch('http://localhost/private-fixture')}catch{network=true}
  return {parent:denied(()=>parent.document),local:denied(()=>localStorage),session:denied(()=>sessionStorage),cookies:denied(()=>document.cookie),network};
 });assert.deepEqual(boundary,{parent:true,local:true,session:true,cookies:true,network:true});await p.evaluate(()=>aborter.abort());assert.equal((await pending).result.state,'stopped');
 const after=await p.evaluate(()=>run('print("fresh")\nassert "data" not in globals()'));assert.equal(after.result.state,'ok');assert.equal(after.output.stdout,'fresh\n');
 // Wrong-source, wrong-origin/token, unexpected fields and stale messages cannot
 // manufacture output or complete a running session.
 const forged=p.evaluate(()=>run('while True: pass'));await p.waitForFunction(()=>document.querySelector('iframe'));await p.evaluate(()=>{const f=document.querySelector('iframe');for(const data of [{protocol:'bs-python-v1',nonce:f.name,kind:'finished',state:'ok'},{protocol:'bs-python-v1',nonce:f.name,kind:'output',stream:'stdout',text:'FORGED'},{protocol:'bs-python-v1',nonce:f.name,kind:'launch',source:'print("FORGED")'}])window.postMessage(data,'*')});await p.evaluate(()=>aborter.abort());assert.equal((await forged).result.state,'stopped');assert(!(await p.evaluate(()=>output.stdout)).includes('FORGED'));
 // A worker in the actual opaque frame independently proves inherited CSP,
 // origin storage denial and absence of DOM/app objects even at the JS layer.
 const workerEvent=p.waitForEvent('worker');const running=p.evaluate(()=>run('while True: pass'));await workerEvent;const isolated=p.frames().find(f=>f!==p.mainFrame());const capabilities=await isolated.evaluate(()=>new Promise((resolve,reject)=>{
  const source=`onmessage=async()=>{let network=false,storage=false;try{await fetch('http://localhost/worker-probe')}catch{network=true}try{indexedDB.open('synthetic')}catch{storage=true}postMessage({parent:typeof parent,document:typeof document,cookies:typeof document,local:typeof localStorage,network,storage});close()}`;
  const url=URL.createObjectURL(new Blob([source],{type:'text/javascript'})),w=new Worker(url);w.onmessage=e=>{w.terminate();URL.revokeObjectURL(url);resolve(e.data)};w.onerror=reject;w.postMessage('probe');
 }));assert.deepEqual(capabilities,{parent:'undefined',document:'undefined',cookies:'undefined',local:'undefined',network:true,storage:true});await p.evaluate(()=>aborter.abort());await running;
 const hiddenWorker=p.waitForEvent('worker');const background=p.evaluate(()=>run('while True: pass'));await hiddenWorker;await p.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'))});assert.equal((await background).result.state,'stopped');await p.evaluate(()=>delete document.hidden);
 assert(requests.filter(r=>r.url.includes('/python-runtime/')&&!r.url.includes('/manifest.js')).every(r=>!r.headers.cookie&&!r.headers.authorization),'Runtime assets must omit credentials');assert(!requests.some(r=>(r.url.includes('private-fixture')||r.url.includes('worker-probe'))),'CSP allowed network probe');
 assert.equal(await p.evaluate(()=>localStorage.getItem('synthetic_auth')),'NOT_REAL');assert.equal(await p.evaluate(()=>sessionStorage.getItem('synthetic_session')),'NOT_REAL');
 const original=fs.readFileSync('python-runtime/assets/micropython.wasm');const corrupt=Buffer.from(original);corrupt[100]^=1;await p.route('**/assets/micropython.wasm*',r=>r.fulfill({body:corrupt,contentType:'application/wasm'}));const rejected=await p.evaluate(async()=>{try{await run('print(1)');return ''}catch(e){return e.message}});assert(rejected.includes('integrity check failed'));assert.equal(await p.locator('iframe').count(),0);
 console.log('Genuine WASM tests passed: Python print/functions/loops/assertions/errors, unavailable input/files, fixed-memory exhaustion, recursion, timeout/output caps, Stop/fresh restart, opaque auth/storage/cookie/parent and actual network denial, absent worker/JS capabilities, forged messages ignored and credentialless integrity-checked asset fetches.');
 }finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
