import { soloGame } from './solo-games.js?v=solo1';
import { activities, soloKnockout } from './activities.js?v=knockout-solo1';
import { mergeGrid, sudoku } from './puzzle-games.js';
import { concernButton } from './concerns.js';
import { challenge, pairs } from './challenges.js';
import { Chess } from './vendor/chess.js';
import { gameRoom } from './game-rooms.js?v=online1';
import {
  el,
  stack,
  grid,
  line,
  cluster,
  h,
  txt,
  label,
  pill,
  card,
  link,
  notify,
  btn,
  field,
  progress,
} from './ui.js';
export function play({ state, custom, rpc, refresh, dispose, call, db, localOnly = false }) {
  const { games, rewards } = state;
  let current = games;
  const area = stack(),
    menu = grid();
  menu.classList.add('play-catalogue-grid');
  let stop = () => {};
  dispose(() => stop());
  function show(...children) {
    stop();
    stop = () => {};
    area.replaceChildren(...children);
  }
  const local = (node, end) => {
    show(node);
    stop = end;
  };
  const back = btn('Game library', () => show(catalogue));
  async function submitChess(move) {
    const {data,error} = await db.functions.invoke('chess-move',{body:move});
    if (!error && data?.ok) return;
    let message;
    try { message = (await error.context.json()).error; } catch {}
    throw Object.assign(new Error('Online chess move failed'), {publicMessage:message || 'Chess could not save that move. The board will refresh.'});
  }
  const solo = mode => { const game = soloGame(mode,back); local(game.page,game.dispose); };
  const online = mode => gameRoom(mode, call, local, back, db?.functions ? submitChess : null);
  async function ranked() {
    let game = await rpc('game');
    const board = el('div', '', 'boardgame'),
      result = txt('You play X. The computer plays O.');
    show(card(line(h('Three in a row'), back), result, board));
    let busy = false;
    function draw() {
      board.replaceChildren();
      Array.from(game.board).forEach((symbol, i) => {
        const cell = btn(symbol === '.' ? '' : symbol, async () => {
          if (busy) return;
          busy = true;
          try {
            game = await rpc('game', { match_id: game.id, cell: i + 1 });
            draw();
            if (game.result) {
              result.textContent = 'Result · ' + game.result;
              window.appearance.chime(game.result === 'win' ? 830 : 330);
              board.after(btn('Next round', ranked));
              current = (await refresh()).games;
              update();
            }
          } finally {
            busy = false;
          }
        });
        cell.setAttribute('aria-label', 'Cell ' + (i + 1) + ' ' + (symbol === '.' ? 'empty' : symbol));
        cell.disabled = symbol !== '.' || !!game.result;
        board.append(cell);
      });
    }
    draw();
  }
  function chess(computer = false) {
    const game = new Chess(),
      board = el('div', '', 'boardgame'),
      status = txt('White to move'),
      promote = field('promotion', 'Promote to', [
        ['q', 'Queen'],
        ['r', 'Rook'],
        ['b', 'Bishop'],
        ['n', 'Knight'],
      ]);
    board.style.setProperty('--count', 8);
    let from = null, timer;
    const symbols = { w: '♔♕♖♗♘♙', b: '♚♛♜♝♞♟' };
    function computerMove() {
      const values = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
      let best, bestScore = -Infinity;
      for (const move of game.moves({ verbose: true })) {
        game.move(move);
        const piece = move.promotion || move.piece;
        const centre = 7 - Math.abs(move.to.charCodeAt(0) - 100.5) - Math.abs(Number(move.to[1]) - 4.5);
        const score = (move.san.endsWith('#') ? 100 : 0) + (values[move.captured] || 0)
          + (move.promotion ? values[piece] - 1 : 0)
          + (move.san.endsWith('+') ? 0.25 : 0) + centre / 24
          - (game.isAttacked(move.to, 'w') ? values[piece] * 0.9 : 0);
        game.undo();
        if (score > bestScore) {
          best = move;
          bestScore = score;
        }
      }
      if (best) game.move(best);
      draw();
    }
    function draw() {
      const computerTurn = computer && game.turn() === 'b' && !game.isGameOver();
      board.replaceChildren();
      status.textContent = game.isCheckmate()
        ? 'Checkmate · ' + (game.turn() === 'w' ? 'Black' : 'White') + ' wins'
        : game.isDraw()
          ? 'Draw'
          : computerTurn ? 'Computer is thinking…'
            : (game.turn() === 'w' ? 'White' : 'Black') + ' to move' + (game.inCheck() ? ' · check' : '');
      const moves = from ? game.moves({ square: from, verbose: true }) : [];
      game
        .board()
        .flat()
        .forEach((piece, i) => {
          const square = 'abcdefgh'[i % 8] + (8 - Math.floor(i / 8)),
            legal = moves.some((m) => m.to === square);
          const cell = btn(
            piece ? symbols[piece.color]['kqrbnp'.indexOf(piece.type)] : legal ? '·' : '',
            () => {
              if (computerTurn || game.isGameOver()) return;
              if (legal) {
                game.move({ from, to: square, promotion: promote.lastChild.value });
                from = null;
              } else from = piece?.color === game.turn() ? square : null;
              draw();
            },
            (((i % 8) + Math.floor(i / 8)) % 2 ? 'alt ' : '') + (from === square ? 'selected' : ''),
          );
          cell.setAttribute(
            'aria-label',
            square +
              (piece
                ? ' ' +
                  (piece.color === 'w' ? 'white ' : 'black ') +
                  { p: 'pawn', k: 'king', q: 'queen', n: 'knight', b: 'bishop', r: 'rook' }[piece.type]
                : '') +
              (legal ? ' legal move' : ''),
          );
          cell.disabled = computerTurn || game.isGameOver();
          board.append(cell);
        });
      if (computerTurn) timer = setTimeout(computerMove, 160);
    }
    status.setAttribute('role', 'status');
    local(card(line(h(computer ? 'Chess · Computer' : 'Chess · Local'), back), status, board,
      promote, btn('New game', () => chess(computer))), () => clearTimeout(timer));
    draw();
  }
  function falling() {
    const canvas = el('canvas');
    canvas.width = 240;
    canvas.height = 384;
    canvas.setAttribute('aria-label', 'Falling tiles. Fit pieces together to clear full rows.');
    const ctx = canvas.getContext('2d'),
      score = txt('Rows cleared · 0'),
      empty = () => Array(10).fill(0);
    let cells = Array.from({ length: 16 }, empty),
      piece,
      x,
      y,
      rows = 0,
      paused = false,
      end = false;
    function spawn() {
      piece = [
        [[1, 1, 1]],
        [
          [1, 0],
          [1, 1],
        ],
        [
          [1, 1],
          [1, 1],
        ],
        [
          [1, 1, 1],
          [0, 1, 0],
        ],
        [
          [1, 1, 0],
          [0, 1, 1],
        ],
      ][Math.floor(Math.random() * 5)];
      x = 4;
      y = 0;
    }
    function fits(dx, dy, shape) {
      return shape.every((r, j) => r.every((v, i) => !v || cells[dy + j]?.[dx + i] === 0));
    }
    function paint() {
      ctx.fillStyle = '#101214';
      ctx.fillRect(0, 0, 240, 384);
      function draw(shape, x, y, color) {
        ctx.fillStyle = color;
        shape.forEach((r, j) =>
          r.forEach((v, i) => {
            if (v) ctx.fillRect((i + x) * 24 + 1, (j + y) * 24 + 1, 22, 22);
          }),
        );
      }
      draw(cells, 0, 0, '#939ba8');
      if (!end) draw(piece, x, y, '#fff');
      score.textContent = (end ? 'Game over · ' : paused ? 'Paused · ' : '') + 'Rows cleared · ' + rows;
    }
    function move(dx = 0, dy = 0, rotate = false) {
      if (paused || end) return;
      const shape = rotate ? piece[0].map((_, i) => piece.map((r) => r[i]).reverse()) : piece;
      if (fits(x + dx, y + dy, shape)) {
        x += dx;
        y += dy;
        piece = shape;
      } else if (dy) {
        piece.forEach((r, j) =>
          r.forEach((v, i) => {
            if (v) cells[y + j][x + i] = 1;
          }),
        );
        cells = cells.filter((r) => !r.every(Boolean));
        rows += 16 - cells.length;
        while (cells.length < 16) cells.unshift(empty());
        spawn();
        if (!fits(x, y, piece)) {
          end = true;
          clearInterval(timer);
          window.appearance.chime(290);
        }
      }
      paint();
    }
    const controls = {
      ArrowLeft: () => move(-1),
      ArrowRight: () => move(1),
      ArrowUp: () => move(0, 0, true),
      ArrowDown: () => move(0, 1),
    };
    const key = (e) => {
      if (controls[e.key] && !e.target.matches('input,select,textarea')) {
        e.preventDefault();
        controls[e.key]();
      }
    };
    const pause = btn('Pause', () => {
      paused = !paused;
      pause.textContent = paused ? 'Resume' : 'Pause';
      paint();
    });
    show(
      card(
        line(h('Stack · Local'), back),
        score,
        canvas,
        cluster(
          ...['Left', 'Right', 'Rotate', 'Down'].map((t, i) => btn(t, Object.values(controls)[i])),
          pause,
          btn('Restart', falling),
        ),
      ),
    );
    spawn();
    paint();
    const timer = setInterval(() => {
      if (!document.hidden) move(0, 1);
    }, 550);
    window.addEventListener('keydown', key);
    stop = () => {
      window.removeEventListener('keydown', key);
      clearInterval(timer);
    };
  }
  const stats = txt('');
  stats.classList.add('play-ranked-stats');
  function update() {
    const g = current;
    stats.textContent =
      'Three in a row · ' +
      g.played +
      ' rounds · ' +
      g.wins +
      ' wins · ' +
      g.losses +
      ' losses · ' +
      g.draws +
      ' draws';
  }
  if (!localOnly) update();
  if (!localOnly)
    menu.append(
      card(
        custom('three', 100),
        label('Ranked · Solo'),
        h('Three in a row'),
        txt('Place three Xs in a line. First verified win each UTC day earns ' + rewards.game + ' Bits.'),
        btn('Play computer', ranked, 'primary'),
        btn('Practice locally · no rewards', () => solo('three')),
        concernButton(call, 'game', 'three', 'Three in a row'),
      ),
    );
  menu.append(
    card(label('Local · Solo'),h('Knockout'),
      txt('Jump, guard and knock the bot off the arena. Each fighter has three lives.'),
      btn('Play against bot', () => {
        const solo = soloKnockout(back);
        local(solo.page,solo.dispose);
      }, 'primary')),
    card(label('Local · Solo'), h('Sudoku'), txt('Complete a nine-by-nine number puzzle.'),
      btn('Play Sudoku', () => sudoku(show, back))),
    card(label('Local · Solo'), h('Merge Grid'), txt('Combine matching tiles and make 192 in 30 moves.'),
      btn('Play Merge Grid', () => mergeGrid(show, back))),
    card(
      custom('chess', 100),
      label(!localOnly && state.features.game_rooms && state.features.online_chess ? 'Online or local · Solo / Two players' : 'Local · Solo / Two players'),
      h('Chess'),
      txt('Play against the computer as White, or share a device with a friend.'),
      btn('Play chess bot', () => chess(true), 'primary'),
      btn('Play locally', () => chess()),
      !localOnly && state.features.game_rooms && state.features.online_chess &&
        btn('Play chess online', () => online('chess')),
      !localOnly && concernButton(call, 'game', 'chess', 'Chess'),
    ),
    card(
      custom('stack', 100),
      label('Local · Solo'),
      h('Stack'),
      txt('Rotate falling shapes and fill rows. Use the arrow keys or touch controls.'),
      btn('Play Stack', falling),
      !localOnly && concernButton(call, 'game', 'stack', 'Stack'),
    ),
  );
  if (!localOnly)
    menu.prepend(
      card(
        custom('switchboard', 100),
        label('Ranked · Daily'),
        h('Switchboard'),
        txt(
          'Build a number from eight switches. Earn ' +
            state.rewards.puzzle +
            ' Bits for one solved round each UTC day.',
        ),
        btn('Play daily puzzle', async () => show(back, await challenge({ state, rpc, refresh }, 'puzzle'))),
        concernButton(call, 'game', 'switchboard', 'Switchboard'),
      ),
    );
  menu.append(
    card(
      custom('pairs', 100),
      label('Local · Solo'),
      h('Pairs'),
      txt('Match eight pairs in as few turns as possible. No ranked rewards.'),
      btn('Play Pairs', () => pairs(local, back)),
      !localOnly && concernButton(call, 'game', 'pairs', 'Pairs'),
    ),
  );
  const rooms = !localOnly && state.features.game_rooms;
  menu.prepend(
    card(label(rooms ? 'Online or local · Solo / Two players' : 'Local · Solo'), h('Word Relay'),
      txt('Solve a real five-letter word in six guesses. Race a local computer or a friend online.'),
      btn('Play Word Relay locally', () => solo('words'), 'primary'),
      rooms && btn('Open Word Relay', () => online('words'))),
    card(label(rooms ? 'Online or local · Solo / 3–4 players' : 'Local · Solo'), h('Fourline'),
      txt('Claim four tiles in a line. Practice against two local computers.'),
      btn('Play Fourline locally', () => solo('tiles'), 'primary'),
      rooms && btn('Open Fourline', () => online('tiles'))),
    card(label(rooms ? 'Online or local · Solo / 3–4 players' : 'Local · Solo'), h('Number Signal'),
      txt('Five chance rounds: choose a number and see who is closest to the signal.'),
      btn('Play Number Signal locally', () => solo('signal'), 'primary'),
      rooms && btn('Open Number Signal', () => online('signal'))),
  );
  if (rooms) menu.append(card(label('Online · Two players'), h('Three in a Row · Online'),
    txt('Play X or O against a friend in a private room.'), btn('Open online match', () => online('three'))));
  if (localOnly) menu.append(card(label('Local · Solo'),h('Three in a Row'),txt('Play X against a local computer. No rewards.'),btn('Practice locally · no rewards',()=>solo('three'))));
  menu.append(
    card(label('Local · Solo'),h('Colour Chaos'),txt('Match colours and symbols against two rule-based computers. Original action cards; no rewards.'),btn('Play Colour Chaos locally',()=>solo('colour'),'primary')),
    card(label('Local · Solo'),h('Emoji Mystery'),txt('Six emoji puzzles, optional hints and answers. A small original practice set.'),btn('Play Emoji Mystery locally',()=>solo('emoji'),'primary')),
  );
  if (!localOnly && state.features.learning)
    menu.append(
      card(
        h('Code practice'),
        txt('Trace short programs and test your answers.'),
        link('Open exercises', '#learning'),
      ),
    );
  const covers = {
    'Chess':'chess','Word Relay':'words','Three in a Row · Online':'three','Three in a row':'three',
    'Three in a Row':'three','Colour Chaos':'activity-colour','Emoji Mystery':'activity-emoji','Fourline':'tiles','Number Signal':'signal','Stack':'stack','Sudoku':'sudoku',
    'Merge Grid':'merge','Knockout':'activity-knockout','Pairs':'pairs','Switchboard':'switchboard','Code practice':'code',
  };
  const search = el('input');
  search.type = 'search';
  search.placeholder = 'Find a game';
  search.setAttribute('aria-label','Search games');
  const filter = el('select');
  filter.setAttribute('aria-label','Filter games');
  for (const [value,title] of [['all','All modes'],['online','Online rooms'],['local','Local play'],['ranked','Ranked']])
    filter.append(new Option(title,value));
  for (const entry of menu.children) {
    const name = entry.querySelector('h2')?.textContent || '';
    const mode = entry.querySelector('.label')?.textContent || '';
    const availableModes = mode.startsWith('Online or local') ? ['online','local'] : mode.startsWith('Online') ? ['online'] : mode.startsWith('Ranked') ? ['ranked'] : ['local'];
    if (name === 'Three in a row') availableModes.push('local');
    if (name === 'Chess' && !localOnly && state.features.game_rooms && state.features.online_chess) availableModes.push('online');
    entry.dataset.modes = availableModes.join(' ');
    entry.dataset.search = [name,mode,entry.querySelector('p')?.textContent].join(' ').toLowerCase();
    const cover = el('div','','play-cover');
    cover.dataset.cover = covers[name] || 'merge';
    const existing = entry.querySelector(':scope > img') || custom(covers[name], 512);
    if (existing) {
      existing.alt = name + ' artwork';
      existing.loading = 'lazy';
      cover.append(existing);
    } else {
      cover.setAttribute('aria-hidden','true');
      if (cover.dataset.cover.startsWith('activity-')) {
        cover.classList.add('party-cover');
        cover.dataset.game = cover.dataset.cover.slice(9);
        cover.append(el('span', {'knockout':'✶','colour':'▱','emoji':'◈'}[cover.dataset.game] || '✧'));
      }
      if (cover.dataset.cover === 'switchboard' || cover.dataset.cover === 'code') {
        cover.append(el('span', cover.dataset.cover === 'code' ? '</>' : '0 1 0 1'));
      }
    }
    entry.prepend(cover);
  }
  const empty = txt('No games match your search.');
  empty.hidden = true;
  empty.setAttribute('role','status');
  function filterGames() {
    const query = search.value.trim().toLowerCase();
    let count = 0;
    for (const entry of menu.children) {
      const modes = entry.dataset.modes.split(' ');
      entry.hidden = !entry.dataset.search.includes(query) || (filter.value !== 'all' && !modes.includes(filter.value));
      if (!entry.hidden) count++;
    }
    empty.hidden = count > 0;
  }
  search.addEventListener('input',filterGames);
  filter.addEventListener('change',filterGames);
  const partyButton = !localOnly && state.features.game_rooms && db && btn('Party activities', () => {
    const launcher = activities(db);
    local(stack(back,launcher.page),launcher.dispose);
  }, 'primary');
  const catalogue = stack(partyButton,line(search,filter),menu,empty);
  catalogue.classList.add('play-catalogue');
  show(catalogue);
  return stack(!localOnly && stats, area, link('Safety & reporting', 'guidelines.html'));
}
