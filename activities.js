import { el, btn, field, form, txt } from './ui.js';

const info = {
  impostor:['Trade clues and vote to identify the impostor.','Social deduction','◉'],
  truth:['Choose a safe prompt. You can always skip.','Turn-based','✧'],
  emoji:['Decode emoji clues before the timer runs out.','Simultaneous guesses','◈'],
  sketch:['Draw a secret prompt while your friends guess.','Drawing relay','✎'],
  translation:['Pass drawings and descriptions, then reveal each chain.','Creative relay','↪'],
  agent:['Trade limited clues to uncover your team’s objectives.','Team deduction','◇'],
  colour:['Match a colour or rune, then use action cards to empty your hand.','Card battle','▱'],
  knockout:['Jump, guard and knock rivals off a floating platform.','Turn-based arena','✶'],
};

const props = {lobby:'Waiting for players',clue:'Give clues',vote:'Private vote',choose:'Choose a prompt',
  prompt:'Prompt in play',guess:'Guess the answer',cards:'Card battle',arena:'Arena round',reveal:'Round over',finished:'Game over'};
const errorText = error => error?.publicMessage || error?.message || 'Activity unavailable.';

const arenaMoves = {
  left:['Step left',-1], right:['Step right',1],
  'jump-left':['Jump left',-2], 'jump-right':['Jump right',2],
  'strike-left':['Strike left',-1], 'strike-right':['Strike right',1],
  guard:['Guard',0],
};
const arenaTiles = Array.from({length:9}, (_,i)=>i-4);

function fighterAt(fighters, x) {
  return Object.entries(fighters).find(([,fighter])=>fighter.lives>0 && fighter.x===x);
}
function arenaLegal(fighters, seat, move) {
  const fighter = fighters[seat];
  if (!fighter?.lives || !Object.hasOwn(arenaMoves,move)) return false;
  if (move==='guard') return true;
  const target = fighter.x + arenaMoves[move][1];
  const occupied = Boolean(fighterAt(fighters,target));
  return move.startsWith('strike') ? occupied : Math.abs(target)<=4 && !occupied;
}
function arenaBoard(fighters, name) {
  const stage = el('div','','party-arena');
  for (const x of arenaTiles) {
    const tile = el('div','','party-platform');
    const entry = fighterAt(fighters,x);
    if (entry) {
      const [seat,fighter] = entry;
      const mark = el('span',seat,'party-fighter');
      mark.dataset.fighter = seat;
      mark.dataset.guard = String(fighter.guard);
      mark.setAttribute('aria-label',name(seat)+', '+fighter.lives+' lives'+(fighter.guard?', guarding':''));
      tile.append(mark);
    } else tile.append(el('span','·'));
    stage.append(tile);
  }
  const lives = Object.entries(fighters).map(([seat,fighter])=>name(seat)+' · '+fighter.lives+' lives');
  const board = el('div');
  board.append(stage,txt(lives.join(' / ')));
  return board;
}
function arenaControls(fighters, seat, disabled, onMove) {
  const controls = el('div','','party-actions');
  for (const [move,[label]] of Object.entries(arenaMoves)) {
    const control = btn(label,()=>onMove(move));
    control.disabled = disabled || !arenaLegal(fighters,seat,move);
    controls.append(control);
  }
  return controls;
}
function arenaRules() {
  const rules=el('details');
  rules.append(el('summary','Arena rules'),txt('Step one tile or jump two. Strike an adjacent rival to knock them back two tiles. Guard blocks one strike until your next action. A ring-out costs one life. The last fighter standing wins. After 72 turns, the fighter with more lives wins. Equal lives draw.'));
  return rules;
}

export function soloKnockout(back) {
  const page = el('section','','party-page');
  const arena = el('div','','party-body');
  const status = el('p');
  status.setAttribute('role','status');
  const name = seat => Number(seat)===1 ? 'You' : 'Bot';
  let fighters, turn, moves, timer;

  function paint(event='') {
    const finished = !turn;
    const result = fighters[1].lives === fighters[2].lives ? 'Draw.' :
      fighters[1].lives > fighters[2].lives ? 'You win!' : 'The bot wins.';
    status.textContent = [event,finished?result:turn===1?'Your turn.':'Bot’s turn.'].filter(Boolean).join(' ');
    arena.replaceChildren(arenaBoard(fighters,name));
    if (!finished) arena.append(arenaControls(fighters,1,turn!==1,playMove));
  }
  function playMove(move) {
    if (!turn || !arenaLegal(fighters,turn,move)) return;
    const actor = fighters[turn], otherSeat = 3-turn, rival = fighters[otherSeat];
    const offset = arenaMoves[move][1];
    const actorName = turn===1?'You':'The bot';
    let event = turn===1?'You moved.':'The bot moved.';
    actor.guard = move==='guard';
    if (actor.guard) {
      event = actorName+' guarded.';
    } else if (!move.startsWith('strike')) {
      actor.x += offset;
    } else if (rival.guard) {
      rival.guard = false;
      event = otherSeat===1?'You blocked the strike.':'The bot blocked the strike.';
    } else {
      rival.x += 2*offset;
      if (Math.abs(rival.x)>4) {
        rival.lives--;
        rival.x = actor.x===0 ? -1 : 0;
        event = otherSeat===1?'You lost a life.':'The bot lost a life.';
      } else {
        event = actorName+' landed a strike.';
      }
    }
    moves++;
    turn = !rival.lives || moves>=72 ? 0 : otherSeat;
    paint(event);
    if (turn===2) timer = setTimeout(botMove,360);
  }
  function botMove() {
    const bot = fighters[2], player = fighters[1];
    const legal = Object.keys(arenaMoves).filter(move=>arenaLegal(fighters,2,move));
    const strike = legal.find(move=>move.startsWith('strike'));
    if (strike) {
      playMove(strike);
      return;
    }
    const distance = move => Math.abs(bot.x+arenaMoves[move][1]-player.x);
    const approach = legal.filter(move=>distance(move)<distance('guard')).sort((a,b)=>distance(a)-distance(b));
    playMove(approach[0] || 'guard');
  }
  function restart() {
    clearTimeout(timer);
    fighters = {1:{x:-3,lives:3,guard:false},2:{x:3,lives:3,guard:false}};
    turn = 1;
    moves = 0;
    paint();
  }
  const header = el('header');
  header.append(el('h2','Knockout · Solo'),back,btn('Restart',restart));
  page.append(header,status,arena,arenaRules());
  restart();
  return {page,dispose:()=>clearTimeout(timer)};
}

export function activities(db, options = {}) {
  const page = el('section', '', 'party-page');
  const heading = el('h2', 'Activities');
  const feedback = el('p');
  feedback.setAttribute('role','status');
  const content = el('div','','party-body');
  const dynamic = el('div','','party-clock');
  const callControls = el('div','','party-call-controls');
  const modal = options.modal ? el('dialog','','party-dialog') : null;
  const inviteHosts = options.invites || [];
  let games, game, signature, busy = false, disposed = false, timer, lastDiscovery = 0;
  const declined = new Set();
  const memoryKey = 'bs-last-activity';
  let savedCode;
  try { savedCode = sessionStorage.getItem(memoryKey); } catch {}
  if (modal) {
    modal.setAttribute('aria-label','Activities');
    modal.append(page);
    document.body.append(modal);
    modal.addEventListener('cancel',event => { event.preventDefault(); close(false); });
  }
  const header = el('header');
  let returnButton;
  header.append(heading);
  if (modal) {
    header.append(btn('Minimize',()=>close(false)));
    returnButton = btn('Return to call',()=>close(true));
    header.append(returnButton);
  }
  page.append(header,feedback,callControls,dynamic,content);
  const call = async (action,p={}) => {
    const {data,error} = await db.rpc('bs_activity',{action,p});
    if (error) throw error;
    return data;
  };
  function close(returnToCall) {
    modal?.close();
    if (returnToCall) options.returnToCall?.();
  }
  function setGame(next) {
    game = next;
    savedCode = next?.code || null;
    try {
      if (savedCode) sessionStorage.setItem(memoryKey,savedCode);
      else sessionStorage.removeItem(memoryKey);
    } catch {}
    if (game) options.active?.(game.title);
    const state = JSON.stringify(next);
    if (state !== signature) {
      signature = state;
      draw();
    }
  }
  async function request(action, data = {}) {
    if (busy || disposed) return;
    busy = true;
    try {
      const result = await call(action,{code:game?.code,...data});
      if (disposed) return;
      feedback.textContent = action === 'report' ? 'Private report sent.' : '';
      if (action === 'report') return;
      if (action === 'leave') {
        setGame(null);
        options.active?.('');
        await catalog();
      } else if (result?.code) setGame(result);
    } catch (error) {
      if (disposed) return;
      if (action === 'state' && /unavailable|expired|eligible/i.test(errorText(error))) {
        setGame(null);
        options.active?.('');
        await catalog().catch(()=>{});
      }
      feedback.textContent = errorText(error);
    } finally { busy = false; }
  }
  function cover(key) {
    const node = el('span',info[key]?.[2] || '◈','party-cover');
    node.dataset.game = key;
    node.setAttribute('aria-hidden','true');
    if (window.loadArtwork) window.loadArtwork(db,['activity-'+key]).then(images => {
      const url = images.get('activity-'+key);
      if (!url || disposed) return;
      const image = el('img');
      image.alt = '';
      image.src = url;
      node.replaceChildren(image);
    }).catch(()=>{});
    return node;
  }
  async function catalog() {
    try {
      games ||= await call('catalog');
      if (!disposed && !game) draw();
    } catch (error) {
      feedback.textContent = errorText(error);
    }
  }
  async function discovery() {
    const voice = options.voice?.();
    if (!inviteHosts.length && !modal?.open && options.modal) return;
    if (options.modal && !voice) return;
    if (Date.now()-lastDiscovery<5500 || disposed) return;
    lastDiscovery = Date.now();
    try {
      const list = (await call('discover',{voice})).filter(invite=>!declined.has(invite.code));
      if (disposed || options.voice?.() !== voice) return;
      const renderInvites = host => {
        const invitationList = el('div','','party-invites');
        for (const invitation of list) {
        const row = el('div','','party-invite');
        const description = invitation.title + ' · ' + invitation.host + ' · ' + invitation.players + '/' + invitation.capacity;
        row.append(txt(description), btn('Join activity', async () => {
          await open();
          if (!game) await request('join',{code:invitation.code});
        }), btn('Decline', () => { declined.add(invitation.code); row.remove(); }));
        invitationList.append(row);
        }
        host.replaceChildren(invitationList);
      };
      const inline = content.querySelector('.party-discovery');
      for (const host of inviteHosts) renderInvites(host);
      if (inline && !inviteHosts.length) renderInvites(inline);
    } catch { /* Discovery does not interrupt calls or games. */ }
  }
  function drawLobby() {
    const gameCards = el('div','','party-cards');
    for (const item of games || []) {
      const [desc,mode] = info[item.game] || [];
      const card = el('article');
      card.append(cover(item.game),el('h3',item.title),el('small',item.minimum+'–'+item.maximum+' players · '+mode),
        txt(desc),btn('Start activity',()=>request('create',{game:item.game,voice:options.voice?.(),visibility:'code'}),'primary'));
      gameCards.append(card);
    }
    content.replaceChildren(
      form([field('code','Paste game code','text',savedCode || '')], 'Join by code', p=>request('join',{code:p.code.trim().toLowerCase()})),
      el('div','','party-discovery'), gameCards,
    );
    if (!games?.length) content.append(txt('No party games are available for this account.'));
  }
  function players() {
    const list = el('ul','','party-roster');
    for (const person of game.players) {
      const row = el('li');
      if (['cube','prism','robot','knight','ghost','cat','hood','astronaut','coder','animator'].includes(person.avatar)) {
        const image = el('img');
        image.alt = '';
        image.src = 'images/avatars/'+person.avatar+'.png';
        row.append(image);
      }
      row.append(el('strong',person.name),el('small',[person.host?'Host':'',!person.connected?'Away':'',
        game.stage==='lobby'?(person.ready?'Ready':'Waiting'):person.score+' pts',
        game.game==='colour' && game.stage!=='lobby' ? person.cards+' cards' : ''].filter(Boolean).join(' · ')));
      list.append(row);
    }
    return list;
  }
  function settings() {
    return form([
      field('rounds','Rounds','number',game.rounds),
      field('seconds','Time per turn (seconds)','number',game.seconds),
      field('capacity','Player capacity','number',game.capacity),
      field('category','Category',[['','Any category'],...game.categories.map(name=>[name,name])],game.category || '',false),
      ...(game.game==='impostor' ? [field('impostors','Impostors',[['1','One'],['2','Two (6+ players)']],String(game.impostors))]:[]),
    ],'Save settings',p=>request('settings',p));
  }
  function draw() {
    heading.textContent = game?.title || 'Activities';
    if (!game) {
      dynamic.textContent='';
      drawLobby();
      return;
    }
    const status = el('p',props[game.stage] || game.stage);
    const buttons = el('div','','party-actions');
    buttons.append(btn('Leave game',()=>request('leave')));
    buttons.append(btn('Report activity',async()=>{
      const reason = prompt('Describe the issue. Moderators will review this report.')?.trim();
      if (reason) await request('report',{value:reason});
    }));
    content.replaceChildren(status,players(),buttons);
    if (game.stage==='lobby') {
      const host = game.players.find(p=>p.host);
      content.prepend(txt('Host · '+(host?.name || 'Player')+' · '+game.players.length+'/'+game.capacity),
        lineCode());
      const you = game.players.find(p=>p.seat===game.seat);
      content.append(btn(you?.ready?'Not ready':'Ready',()=>request('ready',{ready:!you?.ready})));
      if (game.isHost) {
        const config=el('details');
        config.append(el('summary','Lobby settings'),settings());
        const start = btn('Start match',()=>request('start'),'primary');
        start.disabled=game.players.length<game.minimum || game.players.some(person=>!person.host && !person.ready);
        content.append(config,start);
      }
      return;
    }
    if (game.board.ended) content.append(txt('A participant left the match.'));
    if (game.board.prompt) content.append(el('h3',game.board.prompt));
    if (game.board.answer) content.append(txt('Answer · '+game.board.answer));
    if (game.board.winner) content.append(txt('Round winner · Player '+game.board.winner));
    if (game.board.draw) content.append(txt('Round drawn.'));
    if (game.game==='colour') drawCards();
    if (game.game==='knockout') drawArena();
    if (game.game==='impostor') drawImpostor();
    if (game.game==='truth' && game.turn===game.seat) {
      if (game.stage==='choose') addActions([['Truth','truth'],['Dare','dare'],['Skip','skip']]);
      if (game.stage==='prompt') addActions([['Done','done'],['Skip','skip']]);
    }
    if (game.game==='emoji' && game.stage==='guess') {
      if (game.mine.solved) content.append(txt('Solved! Waiting for the other players.'));
      else content.append(form([field('value','Your answer')],'Guess',p=>request('play',p)),
        txt((game.mine.tries || 0)+' / 8 incorrect guesses'));
    }
    if (game.stage==='reveal' && game.isHost) content.append(btn('Next round',()=>request('next'),'primary'));
    if (game.stage==='finished' && game.isHost) content.append(btn('Rematch',()=>request('rematch'),'primary'));
  }
  const marks = {spark:'✦',leaf:'❧',wave:'≈',reverse:'↶',surge:'⚡',shield:'⬡',shift:'✧'};
  const colours = ['coral','mint','violet','gold'];
  function cardFace(card, onClick) {
    const [colour,rune] = card.split(':');
    const face = onClick ? btn('',onClick,'party-card') : el('div','','party-card');
    face.dataset.colour = colour;
    face.append(el('strong',marks[rune] || '✦'),el('span',colour === 'wild' ? 'Spectrum' : colour),el('small',rune));
    if (onClick) face.setAttribute('aria-label',[colour,rune].join(' '));
    return face;
  }
  function turnMove(value, data={}) {
    return request('play',{value,step:game.board.step,roundKey:game.board.roundKey,...data});
  }
  function drawCards() {
    if (!game.board.top) return;
    const choice = field('colour','Colour for Spectrum Shift',colours,game.board.colour);
    const yourTurn = game.stage==='cards' && game.turn===game.seat;
    const table = el('div','','party-card-table');
    table.append(cardFace(game.board.top),txt('Active colour · '+game.board.colour),
      txt(game.stage==='cards' ? (yourTurn?'Your turn':'Player '+game.turn+'’s turn'):'Round complete'),
      txt(game.board.event));
    content.append(table);
    if (game.stage==='cards') {
      const hand = el('div','','party-hand');
      for (const [i,card] of (game.mine.hand || []).entries()) {
        const [colour,rune] = card.split(':');
        const face = cardFace(card,()=>turnMove('play:'+i,{colour:choice.lastChild.value}));
        face.disabled = !yourTurn || (colour!=='wild' && colour!==game.board.colour && rune!==game.board.rune);
        hand.append(face);
      }
      const draw = btn('Draw one and pass',()=>turnMove('draw'),'primary');
      draw.disabled = !yourTurn;
      if (game.mine.shield) content.append(txt('Shield armed · blocks one Surge.'));
      content.append(hand,choice,draw);
    }
    const rules = el('details');
    rules.append(el('summary','Card rules'),txt('Match the active colour or rune. Spark, Leaf and Wave have no extra effect. Reverse changes turn direction. Surge makes the next player draw two cards. Shield blocks a future Surge. Spectrum Shift changes the active colour. Empty your hand to win. If the round reaches 120 moves, the smallest hand wins. Equal smallest hands draw.'));
    content.append(rules);
  }
  function drawArena() {
    if (!game.board.fighters) return;
    const active = game.stage==='arena';
    content.append(arenaBoard(game.board.fighters, seat=>'Player '+seat),txt(game.board.event));
    if (active) {
      const yourTurn = game.turn===game.seat;
      content.append(txt(yourTurn?'Your turn':'Player '+game.turn+'’s turn'),
        arenaControls(game.board.fighters,game.seat,!yourTurn,turnMove));
    }
    content.append(arenaRules());
  }
  function lineCode() {
    const row = el('div','','party-actions');
    const codeText = el('code',game.code.toUpperCase());
    row.append(txt('Room code'),codeText,btn('Copy code',async()=>{
      await navigator.clipboard.writeText(codeText.textContent);
      feedback.textContent = 'Code copied.';
    }));
    return row;
  }
  function addActions(pairs) {
    const controls = el('div','','party-actions');
    for (const [label,value] of pairs) controls.append(btn(label,()=>request('play',{value})));
    content.append(controls);
  }
  function drawImpostor() {
    for (const [index,clue] of Object.entries(game.board)) {
      if (/^\d+$/.test(index)) content.append(txt('Player '+index+' · '+clue));
    }
    if (game.board.word) content.append(txt('Word · '+game.board.word),
      txt('Impostors · '+game.board.impostors?.join(', ')));
    if (game.stage==='clue' || game.stage==='vote') content.append(txt(game.mine.impostor?'You are an impostor.': 'Secret word · '+game.mine.word));
    if (game.stage==='clue' && game.turn===game.seat) content.append(form([field('value','Short clue')],'Send clue',p=>request('play',p)));
    if (game.stage==='vote') {
      if (game.mine.vote) content.append(txt('Vote submitted.'));
      else addActions(game.players.filter(p=>p.seat!==game.seat).map(p=>['Vote for '+p.name,String(p.seat)]));
    }
  }
  async function open() {
    if (disposed) return;
    options.beforeOpen?.();
    if (returnButton) returnButton.hidden = !options.voice?.();
    if (modal && !modal.open) modal.showModal();
    callControls.replaceChildren(...(options.callControls?.() || []));
    if (game) await request('state');
    else {
      await catalog();
      if (savedCode) await request('state',{code:savedCode});
      await discovery();
    }
  }
  let lastSync = 0;
  function tick() {
    if (disposed) return;
    if (game) {
      const seconds = game.deadline ? Math.max(0,Math.ceil((Date.parse(game.deadline)-Date.now())/1000)) : null;
      dynamic.textContent = (game.round ? 'Round '+game.round+'/'+game.rounds : '') + (seconds===null?'':' · '+seconds+'s');
    }
    if (document.hidden || Date.now()-lastSync<3000) return;
    lastSync = Date.now();
    if (game) request('state');
    else discovery();
  }
  timer=setInterval(tick,1000);
  if (!modal) open();
  return {page,open,discover:discovery,dispose() {
    disposed=true; clearInterval(timer); modal?.remove();
    inviteHosts.forEach(host=>host.replaceChildren());
  }};
}
