const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium'});
 try{
  for(const width of [360,1280]){
   const page=await browser.newPage({viewport:{width,height:850},acceptDownloads:true});
   await page.route('**/*',route=>{
    const u=new URL(route.request().url());
    if(u.hostname!=='localhost')return route.fulfill({body:''});
    if(u.pathname==='/fixture.html')return route.fulfill({contentType:'text/html',body:'<meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="tokens.css"><link rel="stylesheet" href="dashboard.css"><link rel="stylesheet" href="vivid-site.css"><div id="status"></div><main style="padding:16px;min-width:0"></main>'});
    const f=path.resolve('.'+u.pathname);return fs.existsSync(f)&&f.startsWith(process.cwd()+'/')?route.fulfill({path:f}):route.fulfill({status:404,body:''});
   });
   await page.goto('http://localhost/fixture.html');
   await page.evaluate(async()=>{
    window.source='# café 🐍\nif True:\n\tprint("<script>window.executed=true</script>")\n    # spaces\n';
    window.current=1;window.copied='';window.reads=0;
    Object.defineProperty(navigator,'clipboard',{value:{writeText:async s=>window.copied=s}});
    const {sharedCode}=await import('./shared-code.js');
    document.querySelector('main').append(await sharedCode({call:async(name,action,p)=>{
     if(action==='get'){reads++;return {revision:p.revision||current,current_revision:current,body:source,created:new Date().toISOString(),can_edit:true,can_manage:false,history:[{revision:1,author_name:'Fixture author',created:new Date().toISOString()}]}}
     if(action==='save'){
      if(p.expected_revision!==current){const e=Error();e.publicMessage='This file changed. Your draft was not saved.';throw e}
      source=p.body;current++;return {revision:current};
     }
     throw Error('Unexpected operation');
    }},'fixture'));
   });
   assert.equal(await page.locator('pre').textContent(),await page.evaluate(()=>source));
   assert.equal(await page.evaluate(()=>window.executed),undefined);
   await page.getByRole('button',{name:'Copy code',exact:true}).click();
   assert.equal(await page.evaluate(()=>copied),await page.evaluate(()=>source));
   const downloaded=page.waitForEvent('download');await page.getByRole('button',{name:'Download main.py',exact:true}).click();
   const file=await downloaded;assert.equal(file.suggestedFilename(),'main.py');
   assert.equal(fs.readFileSync(await file.path(),'utf8'),await page.evaluate(()=>source));
   const input=page.getByLabel('Python source · plain text',{exact:true});await input.fill('draft remains');
   await page.evaluate(()=>current++);
   await page.getByRole('button',{name:'Save new revision',exact:true}).click();
   await page.getByText('This file changed. Your draft was not saved.',{exact:true}).waitFor();assert.equal(await input.inputValue(),'draft remains');
   await page.evaluate(()=>current--);
   await page.getByRole('button',{name:'Save new revision',exact:true}).click();
   await page.locator('pre').filter({hasText:'draft remains'}).waitFor();
   await page.locator('pre').evaluate(n=>n.textContent='x'.repeat(4096));
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Long source line overflow');
   await page.getByText('Revision history',{exact:true}).click();await page.getByRole('button',{name:'View revision 1',exact:true}).click();
   await page.getByText('Older revision · view the latest before editing.',{exact:true}).waitFor();assert.equal(await page.locator('textarea').count(),0);
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Shared code layout overflow');
   assert((await page.evaluate(()=>reads))>=5,'Copy and download must reauthorize');
   await page.close();
  }
  console.log('Shared code phone/desktop fixtures passed: inert text, exact UTF-8 clipboard/download, conflict retains draft, confirmed save, revision navigation and no page overflow.');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
