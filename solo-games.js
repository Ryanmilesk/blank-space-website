import { el, field, txt, line, cluster, details } from './ui.js';
import { randomSource, shuffled, lineResult, lineMove, lineBot, answers, wordMarks, wordBot, wordResult,
  signalRound, colourStart, colourLegal, colourMove, colourBot, suits, emojiPuzzles, normalizeAnswer } from './solo-rules.mjs';

// These controls own their disabled state; async generic run() would re-enable a completed move.
const btn=(caption,action,cls='')=>{const b=el('button',caption,cls);b.type='button';b.onclick=action;return b;};
let dictionaryVersion=0; // Bounded explicit retries also recover a cached module-load failure.
const titles={three:'Three in a Row',tiles:'Fourline',words:'Word Relay',signal:'Number Signal',colour:'Colour Chaos',emoji:'Emoji Mystery'};
export function soloGame(mode, back) {
  if (!Object.hasOwn(titles,mode)) throw new Error('Unknown local game');
  if (!document.querySelector('link[data-solo-games]')) {
    const css=el('link');css.rel='stylesheet';css.href=new URL('./solo-games.css',import.meta.url).href;css.dataset.soloGames='';document.head.append(css);
  }
  const page=el('section','','solo-game'),body=el('div','','solo-body'),status=txt('');
  page.dataset.game=mode;status.setAttribute('role','status');status.setAttribute('aria-live','polite');
  const header=el('div','','solo-header');header.append(line(el('h2',titles[mode]+' · Local'),back),
    txt('Rule-based local play · No ranked results or Bits.'),btn('Restart',restart));
  page.append(header,status,body);
  let timer,disposed=false,generation=0,rng;
  const later=fn=>{clearTimeout(timer);const version=generation;timer=setTimeout(()=>{if(!disposed&&version===generation)fn();},420);};
  function restart(){if(disposed)return;clearTimeout(timer);generation++;rng=randomSource(crypto.getRandomValues(new Uint32Array(1))[0]);body.replaceChildren();status.textContent='';
    if(mode==='three'||mode==='tiles') boardGame();
    if(mode==='words') words(generation);
    if(mode==='signal') signal();
    if(mode==='colour') colour();
    if(mode==='emoji') emoji();
  }
  function boardGame() {
    const size=mode==='three'?3:4,seats=size===3?2:3;
    let board=Array(size*size).fill(0),seat=1,result=null;
    const level=field('level','Computer difficulty',[['standard',size===3?'Careful · optimal':'Careful'],['easy','Relaxed · random']]);
    const grid=el('div','','boardgame solo-board');grid.style.setProperty('--count',size);grid.setAttribute('aria-label',titles[mode]+' board');
    const marks=size===3?['','X','O']:['','●','◆','▲'];
    const buttons=board.map((_,i)=>btn('',()=>{if(seat===1)move(i)}));grid.append(...buttons);
    function paint(){
      status.textContent=result===null?(seat===1?'Your turn · '+marks[1]:'Computer '+(seat-1)+' is thinking…'):result===0?'Draw.':result===1?'You win!':'Computer '+(result-1)+' wins.';
      buttons.forEach((b,i)=>{b.textContent=marks[board[i]];b.dataset.seat=board[i];b.disabled=!!board[i]||seat!==1||result!==null;b.setAttribute('aria-label','Square '+(i+1)+', '+(board[i]?(board[i]===1?'You':'Computer '+(board[i]-1))+' '+marks[board[i]]:'empty'));});
    }
    function move(i){const next=lineMove(board,size,seat,i);if(!next)return;board=next;result=lineResult(board,size);seat=seat%seats+1;paint();if(result===null&&seat!==1)later(()=>move(lineBot(board,size,seat,rng,level.lastChild.value==='easy')));}
    body.append(level,grid,details('Rules',txt(size===3?'You are X; the computer is O. Alternate placing a mark on an empty square. Three across, down or diagonally wins. Careful plays optimal moves; relaxed chooses legal moves randomly. Restart to clear the board.':'You are ●. Two computers are ◆ and ▲. Take turns placing one mark on ANY empty square. Four across, down or diagonally wins; a full board draws. Careful computers build open lines and block immediate threats; they can still lose.')));paint();
  }
  async function words(version) {
    status.textContent='Loading local word list…';
    let dictionary;
    const loadVersion=dictionaryVersion;
    try { ({dictionary}=await import('./solo-words.js?v=solo1-'+loadVersion)); }
    catch {if(dictionaryVersion===loadVersion)dictionaryVersion=Math.min(3,dictionaryVersion+1);if(!disposed&&version===generation){status.textContent='Word list unavailable. Reconnect, then retry. Other local games still work.';body.append(loadVersion<2?btn('Retry word list',restart):btn('Reload page to retry',()=>location.reload()));}return;}
    if(disposed||version!==generation)return;
    const answer=answers[Math.floor(rng()*answers.length)],human=[],computer=[];
    let thinking=false,done=false;
    const rows=el('div','','word-rows'),other=el('div','','solo-computer-words'),entry=field('guess','Five-letter word');
    const input=entry.lastChild;input.maxLength=5;input.minLength=5;input.pattern='[A-Za-z]{5}';input.autocomplete='off';input.spellcheck=false;input.autocapitalize='characters';
    const feedback=txt(''),submit=el('button','Submit guess','primary'),form=el('form'),keyboard=el('div','','word-keyboard');submit.type='submit';feedback.setAttribute('role','alert');
    form.append(entry,submit,feedback);form.className='word-input';
    function update(){input.value=input.value.replace(/[^a-z]/gi,'').slice(0,5).toUpperCase();submit.disabled=thinking||done||input.value.length!==5||human.some(r=>r.marks==='GGGGG');}
    input.addEventListener('input',update);
    for(const keys of ['QWERTYUIOP','ASDFGHJKL','ZXCVBNM⌫']){const row=el('div');for(const char of keys){const b=btn(char,()=>{if(input.disabled)return;input.value=char==='⌫'?input.value.slice(0,-1):input.value+char;update();});if(char==='⌫')b.setAttribute('aria-label','Delete letter');row.append(b);}keyboard.append(row);}
    function paint(){
      const result=wordResult(human,computer);done=result!==null;
      status.textContent=done?(result===0?'Draw.':result===1?'You win!':'Computer wins.')+' Answer · '+answer.toUpperCase():thinking?'Computer is solving from its own feedback…':'Your turn · '+human.length+'/6 guesses';
      rows.replaceChildren();const labels={G:'correct position',Y:'elsewhere','-':'absent'};
      for(let n=0;n<6;n++){const row=el('div','','word-row');for(let i=0;i<5;i++){const r=human[n],tile=el('span',r?.guess[i].toUpperCase()||'','word-tile');if(r){tile.dataset.mark=r.marks[i];tile.setAttribute('aria-label',r.guess[i].toUpperCase()+', '+labels[r.marks[i]]);}row.append(tile);}rows.append(row);}
      other.replaceChildren(txt('Computer · '+computer.length+'/6 guesses'+(computer.some(r=>r.marks==='GGGGG')?' · solved':'')));
      if(done)other.append(...computer.map(r=>txt(r.guess.toUpperCase()+' · '+r.marks.replaceAll('G','✓').replaceAll('Y','↔'))));
      input.disabled=done||thinking||human.length>=6||human.some(r=>r.marks==='GGGGG');keyboard.querySelectorAll('button').forEach(b=>b.disabled=input.disabled);form.hidden=done;keyboard.hidden=done;update();
    }
    function botTurn(){
      if(computer.length<6&&!computer.some(r=>r.marks==='GGGGG')){const guess=wordBot(computer,rng);computer.push({guess,marks:wordMarks(answer,guess)});}
      thinking=false;paint();
      if(!done&&(human.length>=6||human.some(r=>r.marks==='GGGGG'))){thinking=true;paint();later(botTurn);}
    }
    form.onsubmit=e=>{e.preventDefault();if(thinking||done||input.disabled)return;const guess=input.value.toLowerCase();if(!/^[a-z]{5}$/.test(guess)||!dictionary.has(guess)){feedback.textContent='Enter a real five-letter word from the game dictionary.';return;}if(human.some(r=>r.guess===guess)){feedback.textContent='You already tried that word.';return;}human.push({guess,marks:wordMarks(answer,guess)});input.value='';feedback.textContent='';thinking=true;paint();later(botTurn);};
    body.classList.add('word-game');body.append(rows,other,keyboard,form,details('Rules',txt('A turn-based race: both sides get up to six valid five-letter guesses at the same word. Fewest guesses wins; equal attempts draw. Green means correct position, gold elsewhere, grey absent. The computer knows the small answer pool but only uses its own feedback, never your guesses or the secret answer. Its guesses are revealed when the round ends. All play is local and inspectable; this is practice, not a secure competition. The dictionary loads only for this game (about 52 KB).')));paint();
  }
  function signal(){
    let round=0,scores=[0,0,0];
    const entry=field('number','Your number · 1–99','number'),input=entry.lastChild;input.min=1;input.max=99;input.step=1;
    const send=el('button','Reveal round','primary'),form=el('form'),results=el('div','','solo-results');send.type='submit';form.append(entry,send);
    const paint=()=>{status.textContent=round<5?'Round '+(round+1)+'/5 · You '+scores[0]+' / Computer 1 '+scores[1]+' / Computer 2 '+scores[2]:(scores[0]===Math.max(...scores)?'You '+(scores.filter(n=>n===scores[0]).length>1?'tie for first!':'win!'):'Computer '+(scores.indexOf(Math.max(...scores)))+' wins.')+' Final scores · '+scores.join(' / ');input.disabled=send.disabled=round>=5;};
    form.onsubmit=e=>{e.preventDefault();if(round>=5||!input.value.trim())return;const r=signalRound(Number(input.value),rng);if(!r)return;round++;r.winners.forEach(i=>scores[i]++);const row=el('article');row.append(el('h3','Round '+round+' · Signal '+r.target),txt(r.picks.map((n,i)=>(i===0?'You':'Computer '+i)+': '+n+(r.winners.includes(i)?' · closest +1':'')).join(' / ')));results.prepend(row);input.value='';paint();};
    body.append(form,results,details('Rules',txt('Five rounds. Pick an integer from 1 to 99, then reveal the signal and two independent computer choices. Closest gets one local point; tied closest players each get one. This is a chance game, not a prediction AI. Computers do not see your number or the target. No money, rewards or saved scores.')));paint();
  }
  function colour(){
    let state=colourStart(rng);const table=el('div','','solo-colour-table'),hand=el('div','','party-hand'),choice=field('colour','Colour for Spectrum Shift',suits),draw=btn('Draw one card',()=>move(-1));
    choice.lastChild.setAttribute('aria-label','Colour for Spectrum Shift');
    const marks={spark:'✦',leaf:'♧',wave:'≋',reverse:'↺',surge:'+2',shield:'◇',shift:'✧'};
    function face(card,action){const [s,r]=card.split(':'),b=action?btn('',action,'party-card'):el('div','','party-card');b.dataset.colour=s;b.append(el('strong',marks[r]),el('span',s==='wild'?'Spectrum':s),el('small',r));b.setAttribute('aria-label',(s==='wild'?'Spectrum Shift':s+' '+r));return b;}
    function paint(){
      const end=state.winners!==null;
      status.textContent=state.event+' '+(end?(state.winners.length>1?'Draw · lowest hands tie.':state.winners[0]===0?'You win!':'Computer '+state.winners[0]+' wins.'):(state.turn===0?'Your turn.':'Computer '+state.turn+' is thinking…'));
      table.replaceChildren(face(state.top),txt('Active colour · '+state.colour),txt(state.hands.map((h,i)=>(i===0?'You':'Computer '+i)+' · '+h.length+' cards'+(state.shield[i]?' · shield':'')).join(' / ')),txt('Move '+state.step+'/120 · '+(state.direction===1?'Forward':'Reverse')));
      hand.replaceChildren(...state.hands[0].map((c,i)=>{const b=face(c,()=>move(i));b.disabled=end||state.turn!==0||!colourLegal(c,state.colour,state.rune);return b;}));draw.disabled=choice.lastChild.disabled=end||state.turn!==0;
    }
    function apply(index,chosen){const next=colourMove(state,state.turn,index,chosen,rng);if(!next)return;state=next;paint();if(state.winners===null&&state.turn!==0)later(()=>{const m=colourBot(state.hands[state.turn],state.colour,state.rune);apply(m.index,m.colour);});}
    function move(i){if(state.turn===0)apply(i,choice.lastChild.value);}
    body.classList.add('party-page');body.append(table,choice,hand,draw,details('Card rules',txt('Three players; you and two rule-based computers. Match the active colour or symbol, or draw one and end your turn. Spark, Leaf and Wave are plain cards. Reverse changes direction. Surge makes the next player draw two (it does not skip them). Shield blocks one future Surge; shields do not stack. Spectrum Shift chooses a colour. Empty your hand to win; after 120 moves, smallest hand wins and equal smallest hands draw. A fresh shuffled pack replaces an exhausted draw pile. Computers only use their own hand and public colour/symbol. No ranked rewards.')));paint();
  }
  function emoji(){
    const deck=shuffled(emojiPuzzles,rng).slice(0,6);let index=0,score=0,resolved=false,hint=false;
    const clue=el('div','','solo-emoji'),entry=field('answer','Your answer'),form=el('form'),send=el('button','Check answer','primary'),feedback=txt(''),hintButton=btn('Hint',()=>{hint=true;feedback.textContent=deck[index][2];}),reveal=btn('Reveal answer',()=>resolve(false)),next=btn('Next puzzle',()=>{if(!resolved)return;index++;if(index===deck.length){status.textContent='Practice complete · '+score+'/6 solved before revealing.';body.replaceChildren(txt('Restart for another shuffled set.'));return;}paint();});send.type='submit';form.append(entry,send);feedback.setAttribute('role','status');
    function paint(){resolved=false;hint=false;entry.lastChild.value='';entry.lastChild.disabled=send.disabled=false;hintButton.disabled=reveal.disabled=false;next.hidden=true;clue.textContent=deck[index][0];clue.setAttribute('aria-label','Emoji clue: '+deck[index][0]);feedback.textContent='';status.textContent='Puzzle '+(index+1)+'/6 · '+score+' solved';}
    function resolve(correct){if(resolved)return;resolved=true;if(correct)score++;feedback.textContent=(correct?'Correct! ':'Answer · ')+deck[index][1][0]+(correct&&hint?' · with a hint':'');entry.lastChild.disabled=send.disabled=hintButton.disabled=reveal.disabled=true;next.hidden=false;next.textContent=index===5?'See result':'Next puzzle';}
    form.onsubmit=e=>{e.preventDefault();if(resolved)return;const value=normalizeAnswer(entry.lastChild.value);if(deck[index][1].some(a=>normalizeAnswer(a)===value))resolve(true);else feedback.textContent='Not quite. Try again, take a hint or reveal the answer.';};
    body.append(clue,form,cluster(hintButton,reveal,next),feedback,details('Practice rules',txt('Six emoji clues from a small original local set. Take a hint before revealing; guess as often as you like. Spacing, punctuation and letter case are normalized. Points are only a local practice summary, never Bits. This is a solo puzzle, not a simulated human rival.')));paint();
  }
  restart();
  return {page,dispose(){disposed=true;generation++;clearTimeout(timer);}};
}
