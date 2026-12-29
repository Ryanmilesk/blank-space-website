import {details,txt,link,stack} from './ui.js';
export async function navigationHelp(db,scope='public',project){
 const panel=details('Navigation help · where to find things');
 try{
  const {data,error}=await db.rpc('bs_ai_help',{p:{scope,...(project?{project}:{})}});
  if(error||!Array.isArray(data?.entries)||typeof data.version!=='string')throw Error();
  panel.append(txt('Verified UI guide · '+data.version));
  for(const item of data.entries){
   const u=new URL(item.href,location.href),base=new URL('.',location.href);
   const local=u.origin===base.origin&&u.pathname.startsWith(base.pathname)&&['dashboard.html','community.html','control-center.html','ask-talia.html','guidelines.html','profile.html'].includes(u.pathname.split('/').pop());
   const guide=u.href==='https://github.com/Ryanmilesk/blank-space-website/blob/main/ADMIN_GUIDE.md';
   if(local||guide)panel.append(stack(link(item.title,item.href),txt(item.steps)));
  }
 }catch{panel.append(txt('Role-aware help is unavailable. No private records are loaded.'),link('Community guide','guidelines.html'))}
 return panel;
}
