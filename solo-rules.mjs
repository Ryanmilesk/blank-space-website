// Local, unranked rules only. No network, account state, rewards or AI provider.
export function randomSource(seed) {
  let n = seed >>> 0;
  return () => { n = (n + 0x6D2B79F5) | 0; let t = Math.imul(n ^ n >>> 15, 1 | n); t ^= t + Math.imul(t ^ t >>> 7, 61 | t); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
export function shuffled(items, rng) {
  const a = items.slice();
  for (let i=a.length-1;i>0;i--) { const j=Math.floor(rng()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; }
  return a;
}
export function lines(size) {
  return [...Array.from({length:size},(_,r)=>Array.from({length:size},(_,c)=>r*size+c)),
    ...Array.from({length:size},(_,c)=>Array.from({length:size},(_,r)=>r*size+c)),
    Array.from({length:size},(_,i)=>i*(size+1)),Array.from({length:size},(_,i)=>(i+1)*(size-1))];
}
export function lineResult(board, size) {
  for (const row of lines(size)) if (board[row[0]] && row.every(i=>board[i]===board[row[0]])) return board[row[0]];
  return board.every(Boolean) ? 0 : null;
}
export function lineMove(board, size, seat, index) {
  if (!Number.isInteger(index)||index<0||index>=board.length||board[index]||lineResult(board,size)!==null) return null;
  const next=board.slice();next[index]=seat;return next;
}
export function lineBot(board, size, seat, rng, easy=false) {
  const legal=board.flatMap((x,i)=>x?[]:[i]);
  if (!legal.length||lineResult(board,size)!==null) return null;
  if (easy) return legal[Math.floor(rng()*legal.length)];
  if (size===3) {
    function score(b,who,depth) {
      const result=lineResult(b,3);if(result!==null)return result===0?0:result===seat?10-depth:depth-10;
      const scores=b.flatMap((v,i)=>v?[]:[score(lineMove(b,3,who,i),3-who,depth+1)]);
      return who===seat?Math.max(...scores):Math.min(...scores);
    }
    return legal.map(i=>[i,score(lineMove(board,3,seat,i),3-seat,0)]).sort((a,b)=>b[1]-a[1])[0][0];
  }
  for (const i of legal) if(lineResult(lineMove(board,size,seat,i),size)===seat)return i;
  // Only the public board is inspected: block an immediate rival win, then build open lines.
  const rivals=[...new Set(board.filter(x=>x&&x!==seat))];
  for(const rival of rivals)for(const i of legal)if(lineResult(lineMove(board,size,rival,i),size)===rival)return i;
  return shuffled(legal,rng).map(i=>[i,lines(size).filter(row=>row.includes(i)&&row.every(c=>!board[c]||board[c]===seat)).reduce((n,row)=>n+1+row.filter(c=>board[c]===seat).length*3,0)]).sort((a,b)=>b[1]-a[1])[0][0];
}
export function wordMarks(answer, guess) {
  const marks=Array(5).fill('-'),rest=answer.split('');
  for(let i=0;i<5;i++)if(guess[i]===answer[i]){marks[i]='G';rest[i]=null;}
  for(let i=0;i<5;i++)if(marks[i]!=='G'){const j=rest.indexOf(guess[i]);if(j>=0){marks[i]='Y';rest[j]=null;}}
  return marks.join('');
}
export const answers='amber angle apple beach blade blank bloom board brick cable cabin candy charm chime clock cloud coral craft crane crisp crown dance depth dream drift early earth ember field flame focus frost fruit glass globe grain grape green grove heart honey house jelly laugh layer light linen lunar maple medal metal misty model music night ocean olive opera orbit paint panel paper pearl piano pixel plain plant plate plume point prism pulse quest quiet radio raven river robot round scale scene shade shape sharp shore slate slice smoke solar sonic sound space spark spice spoon stack stage steam stone storm sugar swirl table theme tiger toast token torch tower track trail train trust tulip vivid voice water wheat world yeast zebra'.split(' ');
// Receives only this computer's past guesses/feedback, NEVER the hidden answer or human guesses.
export function wordBot(history, rng) {
  const candidates=answers.filter(a=>history.every(r=>wordMarks(a,r.guess)===r.marks));
  if (!candidates.length) return null;
  const frequencies={};for(const a of candidates)for(const c of new Set(a))frequencies[c]=(frequencies[c]||0)+1;
  return shuffled(candidates,rng).map(a=>[a,[...new Set(a)].reduce((n,c)=>n+frequencies[c],0)]).sort((a,b)=>b[1]-a[1])[0][0];
}
export function wordResult(you, bot) {
  const attempts=rows=>{const n=rows.findIndex(r=>r.marks==='GGGGG');return n<0?7:n+1;};
  const a=attempts(you),b=attempts(bot);
  if((a===7&&you.length<6)||(b===7&&bot.length<6))return null;
  return a===b?0:a<b?1:2;
}
export function signalRound(number, rng) {
  if(!Number.isInteger(number)||number<1||number>99)return null;
  // All choices are independent; no computer sees the target or player's number.
  const target=1+Math.floor(rng()*99),bots=[1+Math.floor(rng()*99),1+Math.floor(rng()*99)];
  const picks=[number,...bots],distance=Math.min(...picks.map(n=>Math.abs(n-target)));
  return {target,picks,winners:picks.flatMap((n,i)=>Math.abs(n-target)===distance?[i]:[])};
}
export const suits=['coral','mint','violet','gold'];
export const runes=['spark','leaf','wave','reverse','surge','shield'];
function deck(rng) { return shuffled([...suits.flatMap(s=>runes.flatMap(r=>Array(3).fill(s+':'+r))),...Array(5).fill('wild:shift')],rng); }
export function colourStart(rng) {
  const pile=deck(rng),hands=Array.from({length:3},()=>pile.splice(0,5));
  return {hands,pile,shield:[false,false,false],turn:0,direction:1,step:0,top:'coral:spark',colour:'coral',rune:'spark',winners:null,event:'Match a colour or symbol, or draw one card.'};
}
export function colourLegal(card, colour, rune) {return card?.startsWith('wild:')||card?.split(':')[0]===colour||card?.split(':')[1]===rune;}
// Computer sees its OWN hand and public colour/rune only; never another hand or deck order.
export function colourBot(hand, colour, rune) {
  const counts=Object.fromEntries(suits.map(s=>[s,hand.filter(c=>c.startsWith(s+':')).length]));
  const choice=suits.slice().sort((a,b)=>counts[b]-counts[a])[0];
  const legal=hand.flatMap((c,i)=>colourLegal(c,colour,rune)?[[i,c.startsWith('wild:')?-1:counts[c.split(':')[0]]+(['surge','shield'].includes(c.split(':')[1])?0.25:0)]]:[]).sort((a,b)=>b[1]-a[1]);
  return {index:legal[0]?.[0]??-1,colour:choice};
}
export function colourMove(state, seat, index, chosen, rng) {
  if(state.winners!==null||seat!==state.turn||!Number.isInteger(index)||index < -1||index>=state.hands[seat].length)return null;
  const s={...state,hands:state.hands.map(a=>a.slice()),pile:state.pile.slice(),shield:state.shield.slice()};
  function draw(who,n){if(s.pile.length<n)s.pile=deck(rng);s.hands[who].push(...s.pile.splice(0,n));}
  let rune;
  if(index===-1){draw(seat,1);s.event=(seat===0?'You':'Computer '+seat)+' drew a card.';}
  else {
    const card=s.hands[seat][index],[suit,r]=card.split(':');rune=r;
    if(!colourLegal(card,s.colour,s.rune)||(suit==='wild'&&!suits.includes(chosen)))return null;
    s.hands[seat].splice(index,1);s.top=card;s.colour=suit==='wild'?chosen:suit;s.rune=r;
    if(r==='reverse')s.direction*=-1;if(r==='shield')s.shield[seat]=true;
    s.event=(seat===0?'You':'Computer '+seat)+' played '+r+'.';
    if(!s.hands[seat].length)s.winners=[seat];
  }
  const next=(seat+s.direction+3)%3;
  if(s.winners===null&&rune==='surge'){
    if(s.shield[next]){s.shield[next]=false;s.event+=' Shield blocked the surge.';}
    else{draw(next,2);s.event+=' '+(next===0?'You':'Computer '+next)+' drew two.';}
  }
  s.step++;
  if(s.winners===null&&s.step>=120){const min=Math.min(...s.hands.map(h=>h.length));s.winners=s.hands.flatMap((h,i)=>h.length===min?[i]:[]);}
  s.turn=next;return s;
}
export const emojiPuzzles=[
  ['☕ ⏸️',['coffee break'],'A short rest with a hot drink.'],['🗼 🥐 🇫🇷',['paris'],'A European capital.'],
  ['🌧️ 🐱 🐶',['raining cats and dogs','cats and dogs'],'Very heavy rain.'],['🍞 🧈',['bread and butter'],'Two breakfast staples.'],
  ['🐝 🍯',['honey bee','honeybee'],'An insect that makes something sweet.'],['🌈 🏆',['pot of gold'],'A treasure at the end of a rainbow.'],
  ['🌍 🏆 ⚽',['world cup','football world cup'],'An international football tournament.'],['🧊 ☕',['iced coffee','ice coffee'],'A cold cafe drink.'],
  ['🦁 👑',['lion king','the lion king'],'A royal animal.'],['🌙 🚶',['moonwalk','moon walk'],'A dance step that slides backwards.'],
  ['🍎 🥧',['apple pie'],'A baked fruit dessert.'],['🧠 ⛈️',['brainstorm','brainstorming','brain storm'],'Generate lots of ideas.'],
];
export const normalizeAnswer=s=>s.toLowerCase().normalize('NFKC').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
