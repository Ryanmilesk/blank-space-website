const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium'});
 try{
  for(const width of [360,1280]){
   const page=await browser.newPage({viewport:{width,height:850}});
   await page.route('**/*',route=>{
    const u=new URL(route.request().url());
    if(u.hostname!=='localhost')return route.fulfill({body:''});
    if(u.pathname==='/fixture.html')return route.fulfill({contentType:'text/html',body:'<link rel="stylesheet" href="tokens.css"><link rel="stylesheet" href="dashboard.css"><link rel="stylesheet" href="vivid-site.css"><body class="vivid-site"><div id="status"></div><main></main>'});
    const f=path.resolve('.'+u.pathname);return fs.existsSync(f)&&f.startsWith(process.cwd()+'/')?route.fulfill({path:f}):route.fulfill({status:404,body:''});
   });
   await page.goto('http://localhost/fixture.html');
   await page.evaluate(async()=>{
    window.reads=[];
    const {dmSafety}=await import('./messages.js');
    document.querySelector('main').append(await dmSafety({call:async(name,action,p)=>{
     if(action==='reports')return [{id:'fixture-report',created:new Date().toISOString()}];
     if(action==='read'){reads.push(p);return {review:'fixture-audit',thread:'fixture-thread',message:'1',body:'<script>fixture only</script>',stamp:new Date().toISOString()}}
     throw Error('Unexpected operation');
    }}));
   });
   await page.getByText('Direct message safety review',{exact:true}).click();
   await page.getByText('Review one reported message',{exact:true}).click();
   await page.getByRole('button',{name:'Read reported message',exact:true}).click();
   assert.equal(await page.evaluate(()=>reads.length),0);
   await page.getByLabel('Report reference',{exact:true}).fill('fixture-report');
   await page.getByLabel('Specific review reason · at least 12 characters',{exact:true}).first().fill('Review the specific fixture report');
   await page.getByRole('button',{name:'Read reported message',exact:true}).click();
   await page.locator('pre').filter({hasText:'<script>fixture only</script>'}).waitFor();
   assert.deepEqual(Object.keys((await page.evaluate(()=>reads))[0]).sort(),['reason','report']);
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Safety layout overflow');
   assert.equal(await page.getByRole('button',{name:/export/i}).count(),0);
   await page.close();
  }
  console.log('Safety tool explicit report/reason form, safe text rendering and phone/desktop layout passed with mock review data.');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
