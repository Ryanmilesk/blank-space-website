import { mergeGrid, sudoku } from './puzzle-games.js';
import { concernButton } from './concerns.js';
import { challenge, pairs } from './challenges.js';
import { Chess } from './vendor/chess.js';
import { gameRoom } from './game-rooms.js';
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
export function play({ state, custom, rpc, refresh, dispose, call, localOnly = false }) {
  const { games, rewards } = state;
  let current = games;
  const area = stack(),
    menu = grid();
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
  const back = btn('Game library', () => show(menu));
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
        concernButton(call, 'game', 'three', 'Three in a row'),
      ),
    );
  menu.append(
    card(label('Local · Solo'), h('Sudoku'), txt('Complete a nine-by-nine number puzzle.'),
      btn('Play Sudoku', () => sudoku(show, back))),
    card(label('Local · Solo'), h('Merge Grid'), txt('Combine matching tiles and make 192 in 30 moves.'),
      btn('Play Merge Grid', () => mergeGrid(show, back))),
    card(
      custom('chess', 100),
      label('Local · Two players'),
      h('Chess'),
      txt('Play against the computer as White, or share a device with a friend.'),
      btn('Play chess bot', () => chess(true), 'primary'),
      btn('Play locally', () => chess()),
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
  if (!localOnly && state.features.game_rooms)
    menu.prepend(
      card(label('Online · Two players'), h('Word Relay'),
        txt('Race a friend to guess the same five-letter word. Share a room code to get started.'),
        btn('Open Word Relay', () => gameRoom('words', call, local, back), 'primary')),
      card(label('Online · Two players'), h('Three in a Row · Online'),
        txt('Play X or O against a friend in a private room.'),
        btn('Open online match', () => gameRoom('three', call, local, back))),
    );
  if (!localOnly && state.features.learning)
    menu.append(
      card(
        h('Code practice'),
        txt('Trace short programs and test your answers.'),
        link('Open exercises', '#learning'),
      ),
    );
  show(menu);
  return stack(!localOnly && stats, area, link('Safety & reporting', 'guidelines.html'));
}
