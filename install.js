(() => {
 const control=document.getElementById('install-app'),help=document.getElementById('install-help');
 let promptEvent;
 const installed=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
 const update=()=>{control.hidden=installed()};
 window.addEventListener('beforeinstallprompt',event=>{
  event.preventDefault();promptEvent=event;update();
 });
 window.addEventListener('appinstalled',()=>{promptEvent=null;control.hidden=true});
 control.addEventListener('click',async()=>{
  if(installed()){update();return}
  if(!promptEvent){help.showModal();return}
  const pending=promptEvent;promptEvent=null;control.disabled=true;
  try{await pending.prompt();await pending.userChoice}
  catch{help.showModal()}
  finally{control.disabled=false}
 });
 update();
})();
