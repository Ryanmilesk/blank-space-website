// Public selection only: prefill the existing signup field; never join/save on selection.
(() => {
  const directory=document.querySelector('#space-directory'),favourite=document.querySelector('#favourite-space'),action=document.querySelector('#spaces-continue'),summary=document.querySelector('#space-selection');
  if(!directory||!favourite||!action||!summary)return;
  let signedIn=false;
  const choices=()=>[...directory.querySelectorAll('input[type=radio]')];
  function draw(){
    const selected=choices().find(r=>r.checked)?.value;
    if(signedIn){action.href='dashboard.html#departments';delete action.dataset.guestAction;action.textContent='Choose Spaces on dashboard →';summary.textContent=selected?selected+' · set your favourite on the dashboard.':'Explore your interests. Manage your Spaces on the dashboard.';}
    else{action.href='#join';action.dataset.guestAction='choose your Spaces';action.textContent=selected?'Continue with '+selected+' →':'Choose my Spaces →';summary.textContent=selected?selected+' selected. You can change it at signup.':'Choose a Space. You can change it later.';}
  }
  directory.addEventListener('change',event=>{if(event.target.matches('input[type=radio]')){favourite.value=event.target.value;draw();}});
  favourite.addEventListener('change',()=>{for(const r of choices())r.checked=r.value===favourite.value;draw();});
  window.blankSpaceSpaces={
    session(value){signedIn=value===true;draw();},
    upsert(space){
      if(typeof space?.name!=='string'||!space.name.trim())return;
      let radio=choices().find(r=>r.value===space.name),item=radio?.closest('.space-option');
      if(!item){
        item=document.createElement('label');item.className='space-option';item.dataset.spaceSlug='other';
        radio=document.createElement('input');radio.type='radio';radio.name='space-launcher';radio.value=space.name;radio.setAttribute('aria-label',space.name);
        const icon=document.createElement('span');icon.className='space-icon';icon.textContent='◇';icon.setAttribute('aria-hidden','true');
        const copy=document.createElement('span');copy.className='space-option-copy';const name=document.createElement('strong');name.className='space-option-name';name.textContent=space.name;const description=document.createElement('span');description.className='space-description';description.id='public-space-description-'+(choices().length+1);radio.setAttribute('aria-describedby',description.id);copy.append(name,description);
        const tick=document.createElement('span');tick.className='space-selected';tick.textContent='✓';tick.setAttribute('aria-hidden','true');item.append(radio,icon,copy,tick);directory.append(item);
      }
      if(/^#[0-9a-f]{6}$/i.test(space.accent||''))item.style.setProperty('--space-configured',space.accent);
      if(typeof space.intro==='string'&&space.intro.trim())item.querySelector('.space-description').textContent=space.intro;
      radio.checked=favourite.value===space.name;draw();
    },
  };
  for(const r of choices())r.checked=r.value===favourite.value;draw();
})();
