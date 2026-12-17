import { el, h, txt, card, btn, field, form, line, stack } from './ui.js';
import { Chess } from './vendor/chess.js';

const games = {
  words:['Word Relay','Race a friend to solve the same five-letter word in six guesses.'],
  three:['Three in a Row · Online','Take turns and make a line of three.'],
  chess:['Chess · Online','Take turns with a friend in a private room.'],
  tiles:['Fourline','Three or four players take turns. Claim four tiles in a line.'],
  signal:['Number Signal','Three or four players secretly choose a number from 1 to 99. Closest to the signal wins.'],
};

export function gameRoom(mode, call, mount, back, submitChess) {
  const root = card(line(h(games[mode][0]), back));
  root.classList.add('online-game');
  const stage = stack();
  const status = txt('');
  status.setAttribute('role', 'status');
  root.append(status, stage);
  let stopped = false, pending = false, code, game, selected, presented = '';
  const memoryKey = 'bs-game-room:' + mode;
  let lastCode;
  try { lastCode = sessionStorage.getItem(memoryKey); } catch {}
  stage.append(
    txt(games[mode][1]),
    lastCode && btn('Reopen room ' + lastCode.toUpperCase(), () => request('state', {code:lastCode})),
    btn('Create room', () => request('create', { mode })),
    form([field('code', 'Room code')], 'Join room', p => request('join', { code: p.code.trim().toLowerCase() })),
  );

  async function request(action, data = {}) {
    if (pending || stopped) return;
    pending = true;
    try {
      if (action === 'chessMove') {
        await submitChess(data);
        selected = undefined;
      }
      const next = await call('game_room', action === 'chessMove' ? 'state' : action,
        action === 'chessMove' ? {code} : data);
      if (stopped) return;
      code = next.code;
      try { sessionStorage.setItem('bs-game-room:' + next.mode, code); } catch {}
      game = next;
      const snapshot = JSON.stringify(next);
      if (action !== 'state' || snapshot !== presented) {
        presented = snapshot;
        draw(action === 'guess');
      }
      if (action !== 'state') root.querySelector('.room-error')?.remove();
    } catch (error) {
      if (stopped) return;
      if (action === 'state' && /unavailable|not active|feature unavailable/i.test(error.publicMessage || '')) {
        status.textContent = 'This room is unavailable. Return to the game library to start another round.';
        stage.replaceChildren();
        code = null;
      } else {
        let notice = root.querySelector('.room-error');
        if (!notice) {
          notice = el('p', '', 'room-error');
          notice.setAttribute('role', 'alert');
          root.append(notice);
        }
        notice.textContent = error.publicMessage || 'Connection interrupted. Try again.';
      }
    } finally {
      pending = false;
    }
  }

  function draw(focusGuess = false) {
    const done = game.result !== null;
    const previousInput = stage.querySelector('input[name=guess]');
    const draft = focusGuess ? '' : previousInput?.value || '';
    const restoreFocus = focusGuess || document.activeElement === previousInput;
    root.querySelector('h2').textContent = games[game.mode][0];
    root.classList.toggle('word-game',game.mode === 'words');
    const party = game.mode === 'tiles' || game.mode === 'signal';
    status.textContent = !game.ready ? (party ? game.players + ' / 4 players · Waiting for the host' : 'Waiting for a second player')
      : done ? (game.result === 0 ? 'Draw' : game.result === game.player ? 'You won' : 'Player ' + game.result + ' won')
        : game.mode === 'words' ? 'Race in progress' : game.mode === 'signal' ? 'Choose your signal'
          : game.turn === game.player ? 'Your turn' : 'Player ' + game.turn + '’s turn';
    stage.replaceChildren(
      line(txt('Room code · ' + code.toUpperCase()), btn('Copy code', async () => {
        await navigator.clipboard.writeText(code.toUpperCase());
        status.textContent = 'Room code copied';
      })),
    );
    if (!game.ready) {
      stage.append(txt('Share this code with friends. Rooms expire two hours after creation.'));
      if (party && game.player === 1) {
        const start = btn('Start game', () => request('start', {code}), 'primary');
        start.disabled = game.players < 3;
        stage.append(start);
      }
      return;
    }

    if (game.mode === 'three' || game.mode === 'tiles') {
      const group = game.mode === 'tiles';
      const board = el('div', '', 'boardgame');
      board.style.setProperty('--count', group ? 4 : 3);
      const marks = group ? ['●','◆','▲','■'] : ['X','O'];
      [...game.board].forEach((mark, i) => {
        const symbol = group && mark !== '.' ? marks[Number(mark)-1] : mark;
        const square = btn(symbol === '.' ? '' : symbol, () => request('move', { code, cell:i+1 }));
        square.disabled = mark !== '.' || done || game.turn !== game.player;
        square.setAttribute('aria-label', 'Square ' + (i + 1) + ', ' + (mark === '.' ? 'empty' : symbol));
        board.append(square);
      });
      stage.append(txt('You play ' + marks[game.player-1] + '.'), board);
    } else if (game.mode === 'signal') {
      if (done) stage.append(h('Signal · ' + game.target), ...game.guesses.map((guess,i)=>txt('Player '+(i+1)+' guessed '+guess)));
      else {
        stage.append(txt(game.submitted + ' of ' + game.players + ' players submitted a number.'));
        if (game.own) stage.append(txt('Your number · '+game.own));
        else stage.append(form([field('number','Number from 1 to 99','number')], 'Submit number', p => request('number',{code,number:p.number})));
      }
    } else if (game.mode === 'chess') drawChess(done);
    else drawWords(done,draft,restoreFocus);
  }

  function drawChess(done) {
    const chess = new Chess();
    for (const move of game.moves) chess.move({from:move.slice(0,2),to:move.slice(2,4),promotion:move[4]});
    const board = el('div', '', 'boardgame online-chess');
    board.style.setProperty('--count',8);
    const promotion = field('promotion','Promote to',[['q','Queen'],['r','Rook'],['b','Bishop'],['n','Knight']]);
    const symbols = {w:'♔♕♖♗♘♙',b:'♚♛♜♝♞♟'};
    const pieces = {k:'king',q:'queen',r:'rook',b:'bishop',n:'knight',p:'pawn'};
    const yourTurn = !done && game.turn === game.player;
    const squares = chess.board().flat();
    function renderBoard() {
      const targets = selected ? chess.moves({square:selected,verbose:true}) : [];
      board.replaceChildren();
      for (let index=0;index<64;index++) {
        const i = game.player === 2 ? 63-index : index;
        const piece = squares[i];
        const name = 'abcdefgh'[i%8] + (8-Math.floor(i/8));
        const candidates = targets.filter(move => move.to === name);
        const cell = btn(piece ? symbols[piece.color]['kqrbnp'.indexOf(piece.type)] : candidates.length ? '·' : '', () => {
          if (candidates.length) {
            const move = candidates.find(m => !m.promotion || m.promotion === promotion.lastChild.value);
            if (move) return request('chessMove',{code,move:move.from+move.to+(move.promotion||''),ply:game.moves.length});
          } else {
            selected = piece?.color === chess.turn() ? name : undefined;
            renderBoard();
            board.querySelector('[data-square="'+name+'"]')?.focus();
          }
        }, ((i%8+Math.floor(i/8))%2 ? 'alt ' : '') + (selected===name ? 'selected' : ''));
        cell.dataset.square = name;
        cell.disabled = !yourTurn || !submitChess;
        cell.setAttribute('aria-label',name + (piece ? ' '+(piece.color==='w'?'white':'black')+' '+pieces[piece.type] : '') + (candidates.length?' legal move':''));
        board.append(cell);
      }
    }
    if (!yourTurn) selected = undefined;
    renderBoard();
    stage.append(txt('You play ' + (game.player === 1 ? 'White' : 'Black') + (chess.inCheck() ? ' · Check' : '')), board);
    if (!done) stage.append(promotion);
  }

  function drawWords(done, draft, restoreFocus) {
    const rows = el('div', '', 'word-rows');
    const names = {G:'correct position',Y:'different position','-':'absent'};
    const marks = new Map();
    const activeTiles = [];
    const canGuess = !done && game.rows.length < 6;
    for (let n=0;n<6;n++) {
      const row = el('div', '', 'word-row');
      const submitted = game.rows[n];
      for (let i=0;i<5;i++) {
        const letter = submitted?.guess[i].toUpperCase() || '';
        const tile = el('span', letter, 'word-tile');
        const mark = submitted?.marks[i];
        if (mark) {
          tile.dataset.mark = mark;
          tile.setAttribute('aria-label', letter + ', ' + names[mark]);
          if (!marks.has(letter) || mark === 'G' || (mark === 'Y' && marks.get(letter) === '-')) marks.set(letter,mark);
        } else if (canGuess && n===game.rows.length) activeTiles.push(tile);
        row.append(tile);
      }
      rows.append(row);
    }
    stage.append(txt('Guesses used · You ' + game.rows.length + '/6 · Opponent ' + game.opponentAttempts + '/6'),
      rows, txt('Green · correct spot   /   Gold · elsewhere   /   Grey · absent'));
    if (done) stage.append(txt('Answer · ' + game.answer.toUpperCase()));
    else if (!canGuess) stage.append(txt('You’re out of guesses. Your opponent can finish their round.'));
    else {
      const keyRows = el('div', '', 'word-keyboard');
      const guess = field('guess', 'Five letters', 'text', draft);
      const input = guess.lastChild;
      input.maxLength = 5;
      input.minLength = 5;
      input.pattern = '[A-Za-z]{5}';
      input.autocomplete = 'off';
      input.spellcheck = false;
      input.autocapitalize = 'characters';
      const submission = form([guess], 'Submit guess', p => request('guess', {code,guess:p.guess}));
      const submit = submission.querySelector('button');
      function update() {
        input.value = input.value.replace(/[^a-z]/gi,'').slice(0,5).toUpperCase();
        activeTiles.forEach((tile,index) => { tile.textContent = input.value[index] || ''; });
        submit.disabled = input.value.length !== 5;
      }
      input.oninput = update;
      for (const keys of ['QWERTYUIOP','ASDFGHJKL','ZXCVBNM⌫']) {
        const row = el('div');
        for (const letter of keys) {
          const key = btn(letter, () => {
            input.value = letter === '⌫' ? input.value.slice(0,-1) : input.value + letter;
            update();
          });
          if (letter === '⌫') key.setAttribute('aria-label','Delete letter');
          if (marks.has(letter)) key.dataset.mark = marks.get(letter);
          row.append(key);
        }
        keyRows.append(row);
      }
      submission.classList.add('word-input');
      stage.append(keyRows, submission);
      update();
      if (restoreFocus) input.focus();
    }
  }

  mount(root, () => { stopped = true; clearInterval(timer); });
  const timer = setInterval(() => {
    if (code && game.result === null && !document.hidden) request('state', {code});
  }, 3000);
}
