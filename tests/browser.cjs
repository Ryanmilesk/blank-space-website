const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
process.env.BS_BROWSER = '1';
(async () => {
  const { db, ids, q, login, rpc } = await import('./platform.mjs');
  await login(0);
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium' });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
    page.setDefaultTimeout(4500);
    const errors = [];
    page.on('pageerror', (error) => {
      errors.push(error.message);
      console.error(error.message);
    });
    await page.exposeFunction('localRpc', async (name, args = {}) => {
      if (!/^bs_[a-z_]+$/.test(name)) throw Error('Bad RPC');
      const params = Object.keys(args).map((k, i) => {
        assert(/^[a-z_]+$/.test(k));
        return k + '=> $' + (i + 1);
      });
      try {
        return {
          data: (await q('select ' + name + '(' + params.join(',') + ') result', Object.values(args)))[0]
            .result,
        };
      } catch (e) {
        console.error(name, e.message);
        return { error: { code: e.code, message: e.message } };
      }
    });
    await page.exposeFunction('readFixture', async (table, filters) => {
      if (table === 'bs_features') return { data: await q('select kind,enabled from bs_features') };
      if (table === 'bs_posts')
        return {
          data: await q('select * from bs_posts where kind=$1 and title=$2 order by created_at desc', [
            filters.kind,
            filters.title,
          ]),
        };
      if (table === 'bs_art' && filters.slot)
        return { data: await q('select slot,png from public.bs_art where active and slot=any($1::text[])',[filters.slot]) };
      if (table === 'bs_members') return { data: await q('select * from bs_members') };
      return { data: [] };
    });
    const signoutCalls=[];
    let signoutMode='error';
    await page.exposeFunction('signoutMock',options=>{
      signoutCalls.push(options);
      if(signoutMode==='throw')throw Error('Mock transport failure');
      return {error:signoutMode==='error'?{code:'P0001',message:'Mock sign-out failed'}:null};
    });
    const api = `window.supabase={createClient:()=>({
 auth:{getSession:()=>({data:{session:{user:{id:'${ids[0]}',email:'fixture@example.invalid'}}}}),
 signOut:window.signoutMock,
 onAuthStateChange(fn){if(location.pathname.endsWith('profile.html'))queueMicrotask(()=>fn('INITIAL_SESSION',{user:{id:'${ids[0]}',email:'fixture@example.invalid'}}));}},
 rpc:window.localRpc,
 from(table){
 const filters={};
 return {select(){return this},eq(k,v){filters[k]=v;return this},in(k,v){filters[k]=v;return this},order(){return this},limit(){return this},
 then(ok,fail){return window.readFixture(table,filters).then(ok,fail)},async maybeSingle(){return location.pathname.endsWith('profile.html')&&table==='bs_members'?{data:(await window.readFixture(table,filters)).data[0]}:{data:{suspended:false,username:'tester0',avatar:'cat'}}}};
 }
 })};`;
    await page.route('**/*', async (route) => {
      const u = new URL(route.request().url());
      if (u.hostname === 'cdn.jsdelivr.net')
        return route.fulfill({ contentType: 'application/javascript', body: api });
      if (u.hostname !== 'localhost') return route.abort();
      const file = path.resolve('.' + u.pathname);
      if (!file.startsWith(process.cwd() + '/') || !fs.existsSync(file))
        return route.fulfill({ status: 404, body: '' });
      await route.fulfill({ path: file });
    });
    const click = (name) => page.getByRole('button', { name, exact: true }).first().click();
    const see = async (name) => page.getByText(name, { exact: true }).first().waitFor();
    const goto = async (key) => {
      await page.evaluate((k) => (location.hash = k), key);
      await page.waitForFunction(
        (k) =>
          document.querySelector('main h1') &&
          location.hash === '#' + k &&
          !document.querySelector('main .scene-loader') &&
          document.querySelector('main>div, main>article'),
        key,
      );
    };
    await rpc('campaign', 'create', {
      title: 'Seasonal coding',
      activity: 'lesson',
      required: 1,
      level: 1,
      reward: 10,
      seasonal: true,
      starts: '2020-01-01',
      ends: '2090-01-01',
    });
    await q("select bs_toggle('workspaces',true,'local collaboration test')");
    await q("select bs_toggle('activity_feed',true,'local feed test')");
    await page.goto('http://localhost/dashboard.html#workspaces');
    await see('Find your next project');
    if(process.env.BS_DM_ONLY){
      await q("select bs_toggle('direct_messages',true,'inbox fixture')");
      await login(1);await rpc('dm','preferences',{enabled:true,acknowledged:true});
      await login(3);await rpc('dm','preferences',{enabled:true,acknowledged:true});
      await db.exec("reset role;update bs_members set discoverable=false where id='"+ids[3]+"';set role authenticated");
      await login(0);
      const note='Direct messages aren’t public. The founder may review reported messages or messages relevant to a specific safety investigation.';
      await page.goto('http://localhost/dashboard.html#messages');await page.reload();
      if(!await page.locator('.dm-privacy').evaluate(n=>n.open))await page.getByText('Message requests & privacy',{exact:true}).click();await see(note);
      assert.equal(await page.locator('dialog[open]').count(),0);
      if(!await page.locator('.dm-privacy').evaluate(n=>n.open))await page.getByText('Message requests & privacy',{exact:true}).click();
      await page.getByLabel('Receive direct message requests',{exact:true}).check();
      await page.getByLabel('I have read the safety review note',{exact:true}).check();
      await click('Save message preferences');
      await page.getByText('Find opted-in members · founder outreach',{exact:true}).click();
      await page.getByLabel('Username or display name · at least 3 characters',{exact:true}).fill('tester3');
      await click('Find members');
      await page.locator('main').getByRole('link',{name:'Message',exact:true}).click();
      await click('Send message request');
      await see('Request pending. You can write after they accept.');
      assert.equal(await page.getByRole('button',{name:'Send message',exact:true}).count(),0);
      const thread=await page.evaluate(()=>location.hash.split('/')[1]);
      await login(3);
      await page.goto('http://localhost/dashboard.html#alerts');await page.reload();
      const incoming=page.getByRole('link',{name:'Open request',exact:true});await incoming.click();
      await click('Accept request');
      await page.getByLabel('Message',{exact:true}).fill('Fixture inbox message');
      await click('Send message');await see('Fixture inbox message');
      await login(0);await page.goto('http://localhost/dashboard.html#alerts');await page.reload();
      await page.getByRole('link',{name:'Open conversation',exact:true}).click();
      await see('Fixture inbox message');
      for(const width of [1280,360]){
        await page.setViewportSize({width,height:850});
        assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Inbox overflow');
        await goto('community_hub');
        await page.locator('main').getByRole('link',{name:'Messages',exact:true}).first().click();
        await page.getByText('Message requests & privacy',{exact:true}).waitFor();
        await page.getByRole('link',{name:'Open conversation',exact:true}).click();
        await see('Fixture inbox message');
      }
      await page.goto('http://localhost/community.html#members');
      const member=page.locator('article').filter({hasText:'@tester1'}).first();
      await member.getByRole('link',{name:'Message',exact:true}).waitFor();
      await member.getByRole('button',{name:'View profile of @tester1'}).first().click();
      const action=page.locator('#modal').getByRole('link',{name:'Message',exact:true});
      await action.waitFor();await action.click();
      assert.equal(await page.locator('#modal[open]').count(),0);
      await db.exec("reset role;update bs_private.cooldowns set touched=now()-interval '1 hour';set role authenticated");
      await click('Send message request');await see('Request pending. You can write after they accept.');
      const publicThread=await page.evaluate(()=>location.hash.split('/')[1]);
      await login(1);await rpc('dm','accept',{thread:publicThread});await login(0);
      for(const width of [1280,360]){
        await page.setViewportSize({width,height:850});
        await page.goto('http://localhost/community.html#members');await page.reload();
        let row=page.locator('article').filter({hasText:'@tester1'}).first();
        await row.getByRole('link',{name:'Message',exact:true}).click();
        await page.getByLabel('Message',{exact:true}).waitFor();
        await page.goto('http://localhost/community.html#members');
        row=page.locator('article').filter({hasText:'@tester1'}).first();
        await row.getByRole('button',{name:'View profile of @tester1'}).first().click();
        const profileMessage=page.locator('#modal').getByRole('link',{name:'Message',exact:true});
        assert((await profileMessage.getAttribute('href')).endsWith('#messages/'+publicThread));
        await profileMessage.click();await page.getByLabel('Message',{exact:true}).waitFor();
        assert.equal(await page.locator('#modal[open]').count(),0);
        assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Profile Message overflow');
      }
      await page.goto('http://localhost/guidelines.html');
      assert.equal(await page.locator('#terms + h3').textContent(),'Direct messages and safety review');
      assert.equal(await page.locator('#privacy + h3').textContent(),'Direct messages and safety review');
      assert.equal(await page.getByText(note,{exact:true}).count(),2);
      console.log('Inbox opt-in/disclosure, private founder request, acceptance, grouped bell links, Messages navigation, profile actions and phone/desktop layouts passed.');
      return;
    }
    if(process.env.BS_PLAN_ONLY){
      const project=await rpc('collab','propose',{name:'Plan workspace',summary:'Fixture only',department:'Gaming',needs:'Tester',commitment:'Flexible',recruitment:'Open'});
      await rpc('collab','phase',{project,status:'Team formation'});
      const add=async(title)=>{await db.exec("reset role;update bs_private.cooldowns set touched=now()-interval '1 hour';set role authenticated");await rpc('collab','add',{project,kind:'Task',title,body:'Fixture body'})};
      await add('Unassigned prototype');
      await rpc('project_plan','phase',{project,name:'Release',position:2});
      for(const width of [1280,360]){
        await page.setViewportSize({width,height:850});await page.goto('http://localhost/dashboard.html#workspaces/'+project+'/board');await page.reload();
        await page.getByRole('button',{name:'Board',exact:true}).waitFor();
        assert.equal(await page.getByRole('button',{name:'My tasks',exact:true}).count(),0);
        assert.equal(await page.getByRole('button',{name:'List',exact:true}).count(),0);
        await page.getByText('Phase 1 · 0/1 completed',{exact:true}).waitFor();
        const phase=page.locator('details').filter({has:page.locator('summary').getByText('Release · 0/0 completed',{exact:true})}).first();
        assert.equal(await phase.evaluate(n=>n.open),false);
        await page.getByLabel('Tasks',{exact:true}).selectOption('My assignments & unassigned');
        await page.getByRole('heading',{name:'Unassigned prototype',exact:true}).waitFor();
        assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Plan overflow');
        await page.getByRole('button',{name:'Discussions',exact:true}).click();
        if(width===1280){
          await page.getByText('Ask the team',{exact:true}).click();await page.getByLabel('Decision question',{exact:true}).fill('Prototype first?');
          await page.getByLabel('Options · one per line, 2–6',{exact:true}).fill('Yes\nReview first');await db.exec("reset role;update bs_private.cooldowns set touched=now()-interval '1 hour';set role authenticated");await page.getByRole('button',{name:'Create poll',exact:true}).click();
          await page.getByRole('button',{name:'Discussions',exact:true}).click();
        }
        await page.getByText('Prototype first?',{exact:true}).click();await page.getByLabel('Your choice',{exact:true}).selectOption('2');
        await page.getByRole('button',{name:width===1280?'Vote':'Update vote',exact:true}).click();
        await page.getByRole('button',{name:'Discussions',exact:true}).click();await page.getByText('Prototype first?',{exact:true}).click();
        await page.getByText('1 vote',{exact:true}).waitFor();
        assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Poll overflow');
      }
      await page.getByRole('button',{name:'Board',exact:true}).click();
      await page.getByRole('button',{name:'Claim',exact:true}).click();await page.getByRole('button',{name:'Done',exact:true}).click();
      await page.getByText('1 of 1 tasks done',{exact:true}).waitFor();
      await page.getByText('Phase 1 · 1/1 completed',{exact:true}).waitFor();
      assert.equal(await page.getByText('Release · 0/0 completed',{exact:true}).evaluate(n=>n.parentElement.open),true);
      assert.deepEqual(errors,[]);console.log('Phased Board and Discussions poll mobile/desktop integration passed; unassigned tasks visible, redundant tabs absent, current phase expanded and other phase collapsed.');return;
    }
    if(process.env.BS_SHARED_CODE_ONLY){
      const project=await rpc('collab','propose',{name:'Code workspace',summary:'Fixture only',department:'Gaming',needs:'Tester',commitment:'Flexible',recruitment:'Open'});
      await rpc('collab','phase',{project,status:'Team formation'});
      for(const width of [1280,360]){
        await page.setViewportSize({width,height:850});
        await page.goto('http://localhost/dashboard.html#workspaces/'+project+'/board');
        await page.reload();
        await page.getByRole('button',{name:'Notes & files',exact:true}).click();
        const input=page.getByLabel('Python source · plain text',{exact:true});
        await input.fill('# fixture '+width+'\nif True:\n    print("café")\n');
        await page.getByRole('button',{name:width===1280?'Create main.py':'Save new revision',exact:true}).click();
        await page.locator('pre.shared-code-text').filter({hasText:'# fixture '+width}).waitFor();
        assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Workspace code overflow');
        await db.exec("reset role;update bs_private.cooldowns set touched=now()-interval '1 hour';set role authenticated");
      }
      assert.deepEqual(errors,[]);
      console.log('Notes & files shared-code entry, create/save through actual workspace RPC and desktop/mobile layout passed.');
      return;
    }
    if(process.env.BS_PROJECT_CHAT_ONLY){
      const project=await rpc('collab','propose',{name:'Chat workspace',summary:'Fixture summary',department:'Gaming',needs:'Tester',commitment:'Flexible',recruitment:'Open'});
      await rpc('collab','phase',{project,status:'Team formation'});
      await login(3);await rpc('collab','join',{project});
      const send=async text=>{
        await db.exec("reset role;update bs_private.cooldowns set touched=now()-interval '1 hour';set role authenticated");
        await page.evaluate(()=>{}); // Flush the previous browser task before switching fixture identity.
        return rpc('project_chat','send',{project,body:text,nonce:crypto.randomUUID()});
      };
      for(const width of [1280,360]){
        await login(3);await send('Team hello '+width);
        await login(0);await page.setViewportSize({width,height:850});
        await page.goto('http://localhost/dashboard.html#my_projects');
        const projectCard=page.locator('main article').filter({has:page.getByRole('heading',{name:'Chat workspace',exact:true})});
        await projectCard.getByLabel('Unread project chat').waitFor();
        await projectCard.getByRole('link',{name:'Chat',exact:true}).click();
        await page.getByText('Team hello '+width,{exact:true}).waitFor();
        await page.waitForFunction(()=>[...document.querySelectorAll('[data-project-unread]')].every(n=>n.hidden));
        assert.equal((await q('select bs_my_projects() value'))[0].value[0].unread,false);
        assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Chat overflow');
        await page.getByLabel('Message your project team').fill('Reply '+width);
        await page.getByRole('button',{name:'Send',exact:true}).click();
        await page.getByText('Reply '+width,{exact:true}).waitFor();
        await page.getByRole('button',{name:'Discussions',exact:true}).click();
        assert.equal(await page.getByLabel('Message your project team').count(),0);
      }
      await login(1);
      await page.goto('http://localhost/dashboard.html#workspaces/'+project+'/chat');
      await page.getByRole('button',{name:'Join team',exact:true}).waitFor();
      assert.equal(await page.getByLabel('Message your project team').count(),0);
      await login(3);
      await page.goto('http://localhost/dashboard.html#workspaces/'+project+'/chat');
      await page.reload();
      await page.getByLabel('Message your project team').waitFor();
      await login(0);await rpc('collab','remove',{project,member:ids[3]});await login(3);
      await page.evaluate(()=>window.dispatchEvent(new Event('online')));
      await page.waitForFunction(()=>document.querySelector('main').textContent.includes('Workspace access ended.')||
        document.querySelector('main').textContent.includes('Project chat unavailable'));
      assert.equal(await page.getByText('Team hello 360',{exact:true}).count(),0);
      console.log('Project Chat on desktop/mobile, private text, unread clearing, Discussions separation and nonmember/removal denial passed.');
      return;
    }
    if(process.env.BS_SIGNOUT_ONLY){
      for(const profile of [false,true])for(const width of [1280,360]){
        await page.setViewportSize({width,height:850});
        const open=async()=>{
          await page.goto('http://localhost/'+(profile?'profile.html':'dashboard.html#settings'));
          if(profile)await page.locator('#profile-form:not([hidden])').waitFor();
          else{
            await page.locator('#navigation>a').first().waitFor({state:'attached'});
            if(width===360)await page.getByRole('button',{name:'Navigation',exact:true}).click();
            if(!await page.locator('.account-tools').evaluate(n=>n.open))await page.locator('.account-tools').locator('summary').click();
          }
        };
        const local=()=>profile?page.locator('#profile-signout'):page.locator('.account-tools').getByRole('button',{name:'Sign out',exact:true});
        const global=()=>profile?page.locator('#profile-signout-everywhere'):page.locator('.account-tools').getByRole('button',{name:'Sign out everywhere',exact:true});
        await open();
        assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Sign-out layout overflow');
        signoutCalls.length=0;signoutMode='error';
        await local().click();
        await page.getByText('Mock sign-out failed',{exact:true}).waitFor();
        assert.deepEqual(signoutCalls,[{scope:'local'}]);
        assert.equal(await local().isEnabled(),true);
        page.once('dialog',d=>d.dismiss());
        await global().click();
        assert.equal(signoutCalls.length,1);
        page.once('dialog',d=>d.accept());
        await global().click();
        await page.waitForFunction(()=>!document.querySelector('#profile-signout-everywhere, .account-tools button:disabled')?.disabled);
        assert.deepEqual(signoutCalls,[{scope:'local'},{scope:'global'}]);
        signoutMode='throw';
        await local().click();
        await page.waitForTimeout(100);
        assert(profile?await page.getByText('Could not sign out. Please try again.',{exact:true}).isVisible():
          await page.getByText(/Could not complete this request|Request unavailable/).first().isVisible());
        assert.equal(await local().isEnabled(),true);
        signoutMode='success';
        await local().click();
        await page.waitForURL(profile?'**/index.html#join':'**/index.html');
        assert.deepEqual(signoutCalls.at(-1),{scope:'local'});
        await open();
        page.once('dialog',d=>d.accept());
        await global().click();
        await page.waitForURL(profile?'**/index.html#join':'**/index.html');
        assert.deepEqual(signoutCalls.at(-1),{scope:'global'});
      }
      console.log('Dashboard Account/profile local/global scopes, confirmation cancel, errors, retry and redirects passed on desktop/mobile with mocked Auth.');
      return;
    }
    if(process.env.BS_ACTIONS_ONLY){
      const project=await rpc('collab','propose',{name:'My workspace fixture',summary:'Test summary',department:'Gaming',needs:'Tester',commitment:'Flexible',recruitment:'Apply'});
      await rpc('collab','phase',{project,status:'Team formation'});
      const regular=await q("select id from bs_members where username='tester3'");
      await rpc('collab','invite',{project,username:'tester3'});
      await login(3);await rpc('collab','join',{project});await login(0);
      await rpc('collab','add',{project,kind:'Task',title:'Browser task',member:regular[0].id});
      const task=(await rpc('collab','open',{project})).work[0].id;
      for(const width of [1280,360]){
        await page.setViewportSize({width,height:850});
        await goto('settings');
        if(width===360)await page.getByRole('button',{name:'Navigation',exact:true}).click();
        const menu=page.locator('.my-projects-menu');
        if(!await menu.evaluate(n=>n.open))await menu.locator('summary').click();
        await menu.getByRole('link',{name:'Discussions',exact:true}).click();
        await page.getByRole('button',{name:'Discussions',exact:true}).waitFor();
        assert.equal(await page.getByRole('button',{name:'Discussions',exact:true}).getAttribute('aria-pressed'),'true');
        await goto('community_hub');
        await page.locator('main').getByRole('link',{name:'My Projects',exact:true}).click();
        await page.locator('main').getByRole('link',{name:'Open Board',exact:true}).click();
        assert.equal(await page.getByRole('button',{name:'Board',exact:true}).getAttribute('aria-pressed'),'true');
      }
      await page.goto('http://localhost/dashboard.html#workspaces/'+project+'/task/'+task);
      await page.locator('#task-'+task).waitFor();
      assert.equal(await page.locator('#task-'+task).getAttribute('tabindex'),'-1');
      await login(3);
      await page.goto('http://localhost/dashboard.html#alerts');
      await page.getByRole('link',{name:'Open project action',exact:true}).last().waitFor();
      const taskAlert=page.locator('a[href="#workspaces/'+project+'/task/'+task+'"]');
      await taskAlert.click();
      await page.locator('#task-'+task).waitFor();
      await login(1);
      await page.goto('http://localhost/dashboard.html#my_projects');
      await see('You have no joined workspaces.');
      assert.equal(await page.locator('.my-projects-menu a[href*="'+project+'"]').count(),0);
      await page.goto('http://localhost/dashboard.html#workspaces/'+project+'/discussions');
      await page.getByRole('button',{name:'Apply',exact:true}).waitFor();
      assert.equal(await page.getByRole('button',{name:'Discussions',exact:true}).count(),0);
      console.log('Joined workspace sidebar, mobile Community entry, board/discussion/task links and nonmember exclusion passed.');
      return;
    }
    if(process.env.BS_FIRST_REVIEW_ONLY){
      const project=(await rpc('collab','propose',{name:'Review fixture',summary:'Private review fixture',department:'Gaming',needs:'Tester',commitment:'Flexible',recruitment:'Apply'}));
      await goto('alerts');
      const review=page.getByRole('link',{name:'Review action',exact:true});
      assert.equal(await review.count(),1);
      assert.equal(await review.getAttribute('href'),'#workspaces/'+project);
      await review.click();
      await see('Review fixture');
      await goto('home');
      await see('Start your first activity');
      assert.equal(await page.getByText('Welcome to blank.space',{exact:true}).count(),0);
      assert.equal(await page.getByText('First time here?',{exact:true}).count(),0);
      assert.equal(await page.getByText('New here? Start with one thing',{exact:true}).count(),0);
      assert.equal(await page.getByRole('link',{name:'Start tour →',exact:true}).count(),1);
      const starter=page.locator('article').filter({has:page.getByRole('heading',{name:'Start your first activity',exact:true})});
      const href=await starter.locator('a.primary').getAttribute('href');
      assert(href==='#learning'||href==='community.html#gaming',href);
      await starter.locator('a.primary').click();
      if(href==='#learning')await page.locator('main .scene-loader').waitFor({state:'hidden'});
      else await page.locator('#heading').waitFor();
      console.log('Single Home activity prompt and exact reviewer notification link passed in local Chromium.');
      return;
    }
    if(process.env.BS_INSTALL_ONLY){
      for(const width of [1280,360]){
        await page.setViewportSize({width,height:850});
        if(width===360)await page.getByRole('button',{name:'Navigation',exact:true}).click();
        const account=page.locator('.account-tools');
        if(!await account.evaluate(n=>n.open))await account.locator('summary').click();
        await account.getByRole('button',{name:'Install blank.space',exact:true}).click();
        await page.getByRole('dialog',{name:'Install blank.space'}).waitFor();
        await page.getByRole('dialog',{name:'Install blank.space'}).getByRole('button',{name:'Close',exact:true}).click();
        await goto('settings');
        assert.equal(await page.locator('#install-app').count(),1);
      }
      console.log('Account install help opens on desktop/mobile and survives dashboard navigation.');
      return;
    }
    await page.getByText('Propose a project',{exact:true}).click();
    for(const [key,value] of Object.entries({name:'Sky team',summary:'A prototype for artists',needs:'Design',commitment:'Flexible'}))
      await page.fill('main [name='+key+']',value);
    await click('Send for review');
    page.once('dialog',d=>d.accept());
    await click('Approve proposal');
    await page.getByRole('link',{name:'Open workspace'}).click();
    await page.getByText('Add task, discussion, note or meeting').click();
    await page.fill('main [name=title]','First review');
    await page.fill('main [name=body]','<img src=x onerror=alert(1)>');
    await click('Share with team');
    await see('First review');
    await click('Claim');
    await page.getByLabel('Tasks',{exact:true}).selectOption('My assignments & unassigned');
    await see('First review');
    await click('Refresh');
    await see('First review');
    await click('Done');
    await see('Phase 1 · 1/1 completed');
    await see('1 of 1 tasks done');
    await page.setViewportSize({width:360,height:780});
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Workspace overflow');
    await click('Calendar');
    await see('Nothing here yet.');
    const pid=await page.evaluate(()=>location.hash.split('/')[1]);
    await page.getByText('Add task, discussion, note or meeting').click();
    await page.fill('main [name=title]','Keep this draft');
    await rpc('collab','settings',{project:pid,recruitment:'Closed'});
    await page.evaluate(()=>window.dispatchEvent(new Event('online')));
    await see('New team activity. Finish editing, then refresh.');
    assert.equal(await page.inputValue('main [name=title]'),'Keep this draft');
    await q("select bs_toggle('workspaces',false,'pause test')");
    await page.evaluate(()=>window.dispatchEvent(new Event('online')));
    await see('Workspace access ended.');
    assert.equal(await page.locator('main [name=title]').count(),0);
    await q("select bs_toggle('workspaces',true,'resume test')");
    await goto('activity_feed');
    await see('Ask for help or share an idea');
    await page.setViewportSize({width:1440,height:1000});
    await page.goto('http://localhost/dashboard.html');
    await page.locator('#navigation>a').first().waitFor();
    assert.equal(await page.locator('#navigation>a').count(),5);
    await page.getByRole('button',{name:'Collapse sidebar',exact:true}).click();
    assert(await page.locator('body.compact-rail').count());
    await page.getByRole('button',{name:'Expand sidebar',exact:true}).click();
    await page.getByText('Your rank & daily rewards',{exact:true}).click();
    await see('Daily check-in');
    const rankCard=page.locator('.feature');
    await rankCard.getByRole('heading',{name:'Infinite',exact:true}).waitFor();
    await rankCard.getByText('Founder level ∞',{exact:true}).waitFor();
    assert.equal(await rankCard.getByRole('progressbar').count(),0);
    await page.waitForTimeout(400);
    await page.screenshot({ path: '/tmp/dashboard.png' });
    await page.getByText('Community challenges',{exact:true}).click();
    await page.locator('.seasonal').waitFor();
    await page.evaluate(() => {
      document.querySelector('.seasonal').dataset.expires = '2020-01-01';
      document.dispatchEvent(new Event('visibilitychange'));
    });
    assert.equal(await page.locator('.seasonal').count(), 0);
    await click('Claim 10 Bits');
    await see('Checked in today');
    await page.getByText('Start tour →').click();
    for (const word of ['departments', 'quiz', 'earned', 'inventory', 'report']) await click(word);
    await see('Tour completed');
    await goto('learning');
    const quiz = page.locator('article').filter({ hasText: 'Measure precision' });
    await quiz.locator('input[name=answer]').fill('80');
    await quiz.getByRole('button', { name: 'Submit answer' }).click();
    await quiz.getByText('Completed', { exact: true }).waitFor();
    await rpc('shop_groups','save',{label:'Petal Circuit',description:'Floral character cosmetics',published:false});
    const [collection] = await rpc('shop_groups','manage');
    await rpc('culture','configure',{id:collection.id,accent:'#fc88bb',topics:['fashion'],voting:true});
    await goto('shop');
    await click('Collections');
    await click('Vote');
    await see('1 vote');
    await click('Remove vote');
    await see('0 votes');
    await goto('explore');
    await page.getByLabel('Fashion',{exact:true}).check();
    await page.getByLabel('Use my interests to recommend shop collections and Spaces').check();
    await click('Save interests');
    await see('Spaces you might enjoy');
    const maker = (await rpc('manage','overview')).items.find(i=>i.label==='Maker');
    await rpc('shop_groups','assign',{item:maker.id,collection:collection.id});
    await login(3);
    assert(!(await rpc('shop_groups','list')).some(c=>c.id===collection.id));
    await assert.rejects(rpc('shop_groups','save',{label:'Unauthorized'}));
    await login(0);
    await rpc('shop_groups','save',{id:collection.id,label:collection.label,description:collection.description,published:true});
    await goto('shop');
    await click('Collections');
    await click('Preview artwork');
    await page.locator('#modal').getByRole('heading',{ name:'Profile companion' }).waitFor();
    await page.locator('#modal').getByRole('button',{name:'Close',exact:true}).click();
    await click('Featured');
    await see('Recommended for you');
    await click('Petal Circuit');
    await see('Maker');
    await click('Fitting room');
    await page.locator('#modal select[name=title]').selectOption(maker.id);
    await page.locator('#modal .fit-profile').getByText('Maker',{exact:true}).waitFor();
    assert.equal((await q('select count(*)::int n from public.bs_ledger where category=$1 and reference=$2',['purchase',maker.id]))[0].n,0);
    await page.locator('#modal').getByRole('button',{name:'Close',exact:true}).click();
    await page
      .locator('article')
      .filter({ hasText: 'Maker' })
      .getByRole('button', { name: 'Preview' })
      .click();
    await click('Claim for free');
    await see('Owned · #1');
    await click('Equip');
    await see('Unequip');
    await goto('play');
    await page.getByLabel('Search games').fill('number signal');
    await page.getByRole('heading',{name:'Number Signal',exact:true}).waitFor();
    assert.equal(await page.getByRole('heading',{name:'Sudoku',exact:true}).isVisible(),false);
    await page.getByLabel('Search games').clear();
    await page.getByLabel('Filter games').selectOption('online');
    await page.getByRole('heading',{name:'Fourline',exact:true}).waitFor();
    assert.equal(await page.getByRole('heading',{name:'Sudoku',exact:true}).isVisible(),false);
    await page.getByLabel('Filter games').selectOption('all');
    const review = process.env.BS_PLAY_SCREENSHOTS;
    if (review) {
      fs.mkdirSync(review,{recursive:true});
      await page.screenshot({path:path.join(review,'blank-play-desktop.png'),animations:'disabled'});
      await page.setViewportSize({width:360,height:800});
      const columns = await page.locator('.play-catalogue-grid').evaluate(el=>getComputedStyle(el).gridTemplateColumns);
      assert.equal(columns.split(' ').length,2);
      assert(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth));
      await page.screenshot({path:path.join(review,'blank-play-mobile.png'),animations:'disabled'});
      await page.setViewportSize({width:1440,height:1000});
    }

    await click('Play Sudoku');
    const sudoku = page.locator('.sudoku-board input');
    assert.equal(await sudoku.count(),81);
    const editable = page.locator('.sudoku-board input:not([readonly])').first();
    await editable.fill('x');
    assert.equal(await editable.inputValue(),'');
    await click('Check puzzle');
    await page.getByText(/empty squares left/).waitFor();
    await click('Game library');
    await click('Play Merge Grid');
    assert.equal(await page.locator('.merge-board [data-level]').count(),2);
    await click('New round');
    await page.getByText(/30 moves left/).waitFor();
    await click('Game library');
    await click('Play chess bot');
    await page.getByRole('button', {name:'e2 white pawn',exact:true}).click();
    await page.getByRole('button', {name:'e4 legal move',exact:true}).click();
    await page.locator('main').getByText('White to move', {exact:true}).waitFor();
    await page.getByRole('button', {name:'e4 white pawn',exact:true}).waitFor();
    await click('Game library');
    await click('Open Word Relay');
    await click('Create room');
    await see('Waiting for a second player');
    const code = (await page.getByText(/^Room code · /).textContent()).split(' · ')[1].toLowerCase();
    await login(3);
    await rpc('game_room','join',{code});
    await login(0);
    await see('Race in progress');
    assert.equal(await page.locator('.word-row').count(),6);
    await page.getByRole('button',{name:'G',exact:true}).click();
    assert.equal(await page.getByLabel('Five letters').inputValue(),'G');
    assert.equal(await page.getByRole('button',{name:'Submit guess'}).isEnabled(),false);
    await page.getByLabel('Five letters').fill('ghost');
    await click('Submit guess');
    await see('Guesses used · You 1/6 · Opponent 0/6');
    await click('Game library');
    await click('Open online match');
    await page.getByLabel('Room code').fill(code);
    await click('Join room');
    await see('Guesses used · You 1/6 · Opponent 0/6');
    await click('Game library');
    await click('Report game');
    await page.selectOption('#modal [name=category]', 'Unfair play');
    await click('Send private report');
    await page.locator('#modal').waitFor({ state: 'hidden' });
    await goto('safety');
    await see('Game, item and image reports · 1');
    await goto('play');
    await click('Play Pairs');
    await page.getByLabel('Tile 1 hidden', { exact: true }).click();
    await click('Game library');
    await click('Play daily puzzle');
    await see('Check switches');
    await click('Game library');
    await click('Play locally');
    await page.getByLabel('e2 white pawn').click();
    await page.getByLabel('e4 legal move').click();
    await see('Black to move');
    await click('Game library');
    await click('Play Stack');
    await click('Pause');
    await see('Resume');
    await click('Game library');
    await click('Play computer');
    await page.getByLabel('Cell 1 empty').click();
    await page.getByLabel('Cell 1 X').waitFor();
    await goto('admin');
    await see('Feature flags and artwork library');
    await page.getByText('Give Bits',{exact:true}).click();
    await page.selectOption('[name=recipient]',ids[1]);
    await page.fill('[name=amount]','35');
    await click('Review gift');
    await see('Give 35 Bits to @tester1?');
    await click('Send gift');
    await see('Gift sent to @tester1');
    await goto('idea');
    await see('Testing');
    const voicePanel = page.locator('#voice-panel');
    await voicePanel.evaluate(node => {
      const pane = Object.assign(document.createElement('article'), {className:'voice-pane',hidden:true});
      node.append(pane, Object.assign(document.createElement('audio'), {hidden:true}));
    });
    assert.equal(await voicePanel.isVisible(),false);
    await voicePanel.locator('.voice-pane').evaluate(node => { node.hidden = false; node.textContent = 'Voice call'; });
    const bounds = await voicePanel.boundingBox();
    assert(bounds.x > 720 && bounds.y > 500, 'Active voice panel should dock at the lower right');
    await voicePanel.locator('.voice-pane').evaluate(node => { node.hidden = true; });
    assert.equal(await voicePanel.isVisible(),false);
    const globalSearch = page.getByLabel('Search members, courses, projects and ideas');
    await globalSearch.press('Enter');
    await see('Enter two or more characters to search.');
    assert.equal(new URL(page.url()).hash,'#idea');
    await globalSearch.fill('Python');
    await globalSearch.press('Enter');
    await see('Python · Follow the loop');
    await page.setViewportSize({ width: 360, height: 780 });
    await page.getByRole('button', { name: 'Navigation' }).click();
    await page.locator('nav a[href="#settings"]').click();
    await see('Save appearance');
    await page.selectOption('[name=theme]', 'light');
    await page.selectOption('[name=lightweight]', 'on');
    await click('Save appearance');
    assert(await page.locator('html.lite[data-mode=light]').count());
    for (const key of [
      'home',
      'community_hub',
      'create',
      'mentions',
      'departments',
      'learning',
      'idea',
      'event',
      'suggestion',
      'project',
      'shop',
      'inventory',
      'rankings',
      'play',
      'settings',
      'safety',
      'admin',
      'wallet',
      'alerts',
      'announcement',
    ]) {
      await goto(key);
      await page.waitForTimeout(300);
      const body = await page.locator('main').innerText();
      assert(!/unavailable|Could not complete/.test(body) && !(await page.locator('main .scene-loader').count()), key + ' ' + body.slice(0, 200));
      assert(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        'Overflow ' + key,
      );
      if (key === 'home') await page.screenshot({ path: '/tmp/mobile.png' });
    }
    await page.goto('http://localhost/dashboard.html#settings');
    await page.check('input[name="directed"]');
    await click('Save tagging preferences');
    await see('Tagging preferences saved');
    await db.exec(
      "reset role;update bs_private.cooldowns set touched=now()-interval '1 hour';set role authenticated",
    );
    await db.exec("reset role; update bs_private.cooldowns set touched=now()-interval '1 hour'");
    const portrait=(await q("insert into bs_private.shop(label,slot,design,rarity,price) values('Community test portrait','portrait','ice','Rare',10) returning id"))[0];
    await login(0);
    await rpc('founder','claim',{id:portrait.id});
    await rpc('action','equip',{id:portrait.id});
    const [portraitArt]=await q("insert into public.bs_art(slot,png) values($1,$2) returning id",
      ['item-'+portrait.id,fs.readFileSync('tests/icon.png').toString('base64')]);
    await q('select bs_assign_art($1,$2)',['item-'+portrait.id,portraitArt.id]);
    await login(3);
    assert.equal((await q('select bs_community_portraits($1) portraits',[[ids[0]]]))[0].portraits[ids[0]],'item-'+portrait.id);
    await login(0);
    await q("insert into bs_posts(kind,title,body) values('chat','code','Portrait test message')");
    await page.goto('http://localhost/community.html#code');
    await page.locator('#identity .portrait img[src^="data:image/png"]').waitFor({state:'attached'});
    await page.locator('.message').filter({hasText:'Portrait test message'})
      .locator('.portrait img[src^="data:image/png"]').waitFor({state:'visible'});
    await db.exec("reset role; update bs_private.cooldowns set touched=now()-interval '1 hour'; set role authenticated");
    await page.screenshot({ path: '/tmp/mobile-community.png' });
    assert.equal(
      await page
        .locator('.profile-header nav a')
        .first()
        .evaluate((el) => getComputedStyle(el).backgroundColor),
      'rgba(0, 0, 0, 0)',
    );
    assert.equal(await page.locator('html').getAttribute('data-mode'), 'light');
    await page.check('#limited');
    await click('@ Tag people');
    await click('@tester1');
    await page.locator('#body').pressSequentially('Hello team');
    page.once('dialog', async (d) => {
      assert.match(d.message(), /@tester1/);
      await d.accept();
    });
    await page.click('#send');
    await page
      .locator('.message[data-selected]')
      .filter({ hasText: 'Hello team' })
      .locator('.mention')
      .waitFor();
    await page.screenshot({ path: '/tmp/directed-community.png' });
    assert.equal(await page.locator('#limited').isChecked(), true);
    await page.fill('#body', '@test');
    await page.locator('.tag-options button').first().waitFor();
    await page.press('#body', 'ArrowDown');
    await page.press('#body', 'Enter');
    assert.match(await page.inputValue('#body'), /^@tester1 /);
    page.once('dialog', async (d) => {
      assert.match(d.message(), /entire channel/);
      await d.dismiss();
    });
    await page.click('#limited');
    assert.equal(await page.isChecked('#limited'), true);
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await page.goto('http://localhost/community.html#members');
    await page.getByRole('button',{name:'View profile of @tester1'}).first().click();
    await page.locator('#modal[open]').waitFor();
    await page.locator('#modal').getByRole('button',{name:'Close',exact:true}).click();
    await page.reload();
    await page
      .locator('article')
      .filter({ hasText: '@tester1' })
      .getByRole('button', { name: 'Mention in general' })
      .click();
    await page.waitForFunction(() => document.querySelector('#body').value.includes('@tester1'));
    assert(!(await page.isChecked('#limited')));
    console.log('Audience confirmation, community picker and keyboard autocomplete passed');
    // Stop the old browser page before switching the local SQL test identity.
    await page.goto('about:blank');
    await login(1);
    const received = await rpc('tags', 'inbox');
    assert(received.some((t) => t.directed && t.body.includes('Hello team')));
    await rpc('tags', 'send', {
      channel: 'code',
      body: '@tester0 Let us review this.',
      recipients: [ids[0]],
    });
    await login(0);
    await page.goto('http://localhost/dashboard.html#mentions');
    await page.getByRole('link', { name: 'Reply to @tester1' }).click();
    await page.waitForFunction(() => document.querySelector('#body')?.value.includes('@tester1'));
    assert(await page.isChecked('#limited'));
    assert.equal(
      await page.locator('.message').filter({ hasText: '@tester0 Let us review this.' }).count(),
      1,
    );
    console.log('Recipient inbox, incoming channel anchor and restricted reply draft passed');
    if (process.env.BS_VOICE_SCREENSHOTS) {
      await page.evaluate(() => appearance.save({theme:'dark'}));
      const directory = process.env.BS_VOICE_SCREENSHOTS;
      fs.mkdirSync(directory,{recursive:true});
      await db.exec("reset role; update bs_private.age_band set band='adult'; update public.bs_features set enabled=true where kind='voice_rooms'; set role authenticated");
      for (const [name, width, height] of [['desktop',1440,900], ['mobile',360,800]]) {
        await page.setViewportSize({width,height});
        await page.goto('http://localhost/community.html');
        await page.locator('.room-join').first().waitFor();
        await page.locator('.space-rail button').first().waitFor();
        assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
        await page.screenshot({path:path.join(directory,name+'-community.png'),animations:'disabled'});
      }
    }
    assert.deepEqual(errors, []);
    console.log('Dashboard + local SQL browser flow, games and responsive routes passed');
  } finally {
    await browser.close();
    await db.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
