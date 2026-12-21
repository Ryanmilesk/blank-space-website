(() => {
 const help=document.getElementById('install-help');
 let completed=false;
 let promptEvent;
 const installed=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
 const update=()=>{for(const control of document.querySelectorAll('#install-app'))control.hidden=completed||installed()};
 document.addEventListener('install-controls',update);
 window.addEventListener('beforeinstallprompt',event=>{
  event.preventDefault();promptEvent=event;update();
 });
 window.addEventListener('appinstalled',()=>{promptEvent=null;completed=true;update()});
 document.addEventListener('click',async event=>{
  const control=event.target.closest('#install-app');
  if(!control)return;
  if(installed()){update();return}
  if(!promptEvent){help.showModal();return}
  const pending=promptEvent;promptEvent=null;control.disabled=true;
  try{await pending.prompt();await pending.userChoice}
  catch{help.showModal()}
  finally{control.disabled=false}
 });
 update();
})();
