import {el,h,txt,link,btn} from './ui.js';
// Whole-question allowlist only. Never infer intent from incidental text/code.
export function factIntent(question,scope){
 if(typeof question!=='string'||question.length>180)return null;
 const q=question.trim().toLowerCase().replace(/[?!.]+$/,'').replace(/\s+/g,' ');
 if(/^(?:how many (?:public |active |running |my |joined )?projects (?:are (?:currently )?(?:running|active|there|on (?:the )?(?:website|site))|(?:are )?currently running in the website|do i have|am i (?:in|part of))|(?:public |my |joined )?project count)$/.test(q))return scope==='project'?'project_status':scope==='private'&&!q.includes('public')?'joined_count':'public_count';
 if(scope==='project'&&/^(?:what is (?:this|the) project(?:'s)? (?:status|progress)|project (?:status|progress)|how many tasks (?:are (?:done|complete)|remain))$/.test(q))return 'project_status';
 if(/^(?:where (?:is|are|can i find)|how do i (?:find|open|get to)) (?:the |my )?(?:approvals|tasks|project board|board|shared code|code merge|community|general chat|voice rooms|messages|private ai|control center|notifications|projects)$/.test(q))return 'navigation';
 return null;
}
const validHref=href=>/^(?:index\.html#public-projects|dashboard\.html#my_projects|dashboard\.html#workspaces\/[a-f0-9-]{36}\/board|https:\/\/github\.com\/Ryanmilesk\/blank-space-website\/blob\/main\/ADMIN_GUIDE\.md)$/.test(href||'');
let openLookup=null;
export async function showFact(db,question,{scope,project}={}){
 const query=factIntent(question,scope);if(!query)return false;if(openLookup?.isConnected){openLookup.focus();return true}
 const d=el('dialog','','ask-sheet talia-facts'),body=el('div'),status=txt('Checking current authorized facts…');status.setAttribute('role','status');
 openLookup=d;d.setAttribute('aria-label','Talia live facts');d.append(h('Talia · live lookup'),txt('Read-only result for you. Not saved or posted to this conversation; no text or site data is sent to an AI provider.'),status,body,btn('Close',()=>d.close()));const leave=()=>d.close();d.addEventListener('click',e=>{if(e.target.closest('a'))d.close()});addEventListener('hashchange',leave);addEventListener('pagehide',leave);d.addEventListener('close',()=>{removeEventListener('hashchange',leave);removeEventListener('pagehide',leave);d.remove()},{once:true});document.body.append(d);d.showModal();
 try{
  const initial=await db.auth.getSession(),owner=initial.data?.session?.user?.id;if(!owner)throw Error('FACTS_DENIED');
  const subscription=db.auth.onAuthStateChange?.((_event,session)=>{if(session?.user?.id!==owner)d.close()})?.data?.subscription;d.addEventListener('close',()=>subscription?.unsubscribe(),{once:true});
  const {data:r,error}=await db.rpc('bs_talia_facts',{p:{scope,query,...(project?{project}:{})}});
  if(error)throw Error(error.message);const current=await db.auth.getSession();if(!d.isConnected)return true;if(current.data?.session?.user?.id!==owner){d.close();return true}
  const age=Date.now()-Date.parse(r?.as_of);if(r?.version!=='site-facts-v1'||r.scope!==scope||r.query!==query||(r.project||null)!==(project||null)||!Number.isFinite(age)||age>60000||age< -60000||!validHref(r.source))throw Error('FACTS_UNKNOWN');
  const count=n=>Number.isSafeInteger(n)&&n>=0;
  if(query==='public_count'||query==='joined_count'){
   if(!count(r.count))throw Error('FACTS_UNKNOWN');
   body.append(txt(query==='public_count'?r.count+' current public-visible project listing'+(r.count===1?'':'s')+' in the guest catalog. This is not a total of private or unpublished workspaces.':r.count+' active joined project'+(r.count===1?'':'s')+' you can currently open. Archived projects are excluded.'));
  }else if(query==='project_status'){
   if(!['Team formation','Planning','Development','Testing','Launch review','Published','Maintenance'].includes(r.phase)||!count(r.total)||!count(r.completed)||r.completed>r.total)throw Error('FACTS_UNKNOWN');
   body.append(txt('This authorized project only · '+r.phase+' · '+r.completed+'/'+r.total+' tasks marked Done.'));
  }else{
   if(!Array.isArray(r.guide?.entries)||r.guide.entries.length>16)throw Error('FACTS_UNKNOWN');
   const wanted=question.toLowerCase().replace(/^(where (is|are|can i find)|how do i (find|open|get to)) (the |my )?/,'').replace(/[?!.]+$/,'');
   const terms={approvals:'approval',tasks:'board','project board':'board','shared code':'code','code merge':'code','general chat':'general','voice rooms':'voice','private ai':'private','control center':'control',notifications:'approval',projects:'project'};
   const entries=r.guide.entries.filter(e=>(e.title+' '+e.steps).toLowerCase().includes(terms[wanted]||wanted));
   for(const e of entries){const u=new URL(e.href,location.href),base=new URL('.',location.href);if(!(u.origin===base.origin&&u.pathname.startsWith(base.pathname)&&/\/(dashboard|community|ask-talia|control-center|guidelines|profile)\.html$/.test(u.pathname)))continue;body.append(link(e.title,e.href),txt(e.steps))}
   if(!body.childNodes.length)body.append(txt('No verified route for this action is available in your current scope. Open the source guide; no new access is granted.'));
  }
  status.textContent='Checked '+new Date(r.as_of).toLocaleString()+' · snapshot, not continuous monitoring.';body.append(link('Open exact source',r.source));
 }catch(e){body.replaceChildren();status.textContent=/DENIED|CONSENT/.test(e.message)?'Live lookup unavailable: check current pilot eligibility, membership and this conversation’s consent. Nothing was posted or sent to a provider.':'Could not verify current facts. This is unknown, not zero. Close and ask again after reconnecting; nothing is retried automatically.'}
 return true;
}
