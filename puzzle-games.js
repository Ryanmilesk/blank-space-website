import { btn, card, cluster, el, h, line, txt } from './ui.js';

const directions = ['Left', 'Up', 'Down', 'Right'];

export function mergeLine(values) {
  const tiles = values.filter(Boolean);
  const result = [];
  for (let i = 0; i < tiles.length; i++) {
    if (tiles[i] === tiles[i + 1]) {
      result.push(tiles[i] * 2);
      i++;
    } else result.push(tiles[i]);
  }
  return result.concat(Array(4 - result.length).fill(0));
}

function shift(board, direction) {
  const next = board.slice();
  for (let line = 0; line < 4; line++) {
    const cells = Array.from({length:4}, (_, k) =>
      direction === 'Left' || direction === 'Right' ? line * 4 + k : k * 4 + line);
    if (direction === 'Right' || direction === 'Down') cells.reverse();
    const values = mergeLine(cells.map(i => board[i]));
    cells.forEach((cell, i) => { next[cell] = values[i]; });
  }
  return next;
}

export function mergeGrid(show, back) {
  let cells = Array(16).fill(0);
  let turns = 30;
  let finished = false;
  const board = el('div', '', 'merge-board');
  board.tabIndex = 0;
  board.setAttribute('aria-label', 'Merge Grid board. Use arrow keys to slide tiles.');
  const status = txt('');
  status.setAttribute('role', 'status');
  const controls = directions.map(d => btn(d, () => move(d)));
  function spawn() {
    const empty = cells.flatMap((n, i) => n ? [] : [i]);
    if (empty.length) cells[empty[Math.floor(Math.random() * empty.length)]] = 3;
  }
  function draw() {
    const highest = Math.max(...cells);
    const stuck = directions.every(d => shift(cells, d).every((n, i) => n === cells[i]));
    finished = highest >= 192 || turns === 0 || stuck;
    status.textContent = highest >= 192 ? 'You made 192!' :
      finished ? 'Round over. Highest tile: ' + highest : turns + ' moves left · Highest tile: ' + highest;
    board.replaceChildren(...cells.map(n => {
      const tile = el('span', n ? String(n) : '·');
      if (n) tile.dataset.level = String(Math.min(6, Math.log2(n / 3)));
      return tile;
    }));
    controls.forEach(button => { button.disabled = finished; });
  }
  function move(direction) {
    if (finished) return;
    const next = shift(cells, direction);
    if (next.every((n, i) => n === cells[i])) return;
    cells = next;
    turns--;
    spawn();
    draw();
  }
  board.addEventListener('keydown', event => {
    const direction = event.key.replace(/^Arrow/, '');
    if (event.key.startsWith('Arrow') && directions.includes(direction)) {
      event.preventDefault();
      move(direction);
    }
  });
  spawn();
  spawn();
  draw();
  show(card(line(h('Merge Grid'), back),
    txt('Slide tiles and combine equal numbers. Make 192 in 30 moves. Use the buttons or focus the board and press the arrow keys.'),
    status, board, cluster(...controls), btn('New round', () => mergeGrid(show, back))));
}

// Start from a single-solution puzzle and permute the symbols for each round.
const clues = '530070000600195000098000060800060003400803001700020006060000280000419005000080079';
const solved = '534678912672195348198342567859761423426853791713924856961537284287419635345286179';
export function sudoku(show, back) {
  const symbols = [''];
  const available = [...'123456789'];
  while (available.length) symbols.push(available.splice(Math.floor(Math.random() * available.length), 1)[0]);
  const fixed = [...clues].map(n => symbols[Number(n)]);
  const solution = [...solved].map(n => symbols[Number(n)]);
  const board = el('div', '', 'sudoku-board');
  const status = txt('Fill the empty squares.');
  status.setAttribute('role', 'status');
  const cells = fixed.map((digit, i) => {
    const input = el('input');
    input.value = digit;
    input.readOnly = !!digit;
    input.maxLength = 1;
    input.inputMode = 'numeric';
    input.setAttribute('aria-label', 'Row ' + (Math.floor(i / 9) + 1) + ', column ' + (i % 9 + 1));
    const x = i % 9, y = Math.floor(i / 9);
    if (x === 2 || x === 5) input.classList.add('block-right');
    if (y === 2 || y === 5) input.classList.add('block-bottom');
    input.oninput = () => {
      input.value = input.value.replace(/[^1-9]/g, '');
      input.removeAttribute('aria-invalid');
      status.textContent = 'Check the puzzle when you are ready.';
    };
    input.onkeydown = event => {
      const targets = { ArrowLeft: x > 0 ? i - 1 : i, ArrowRight: x < 8 ? i + 1 : i,
        ArrowUp: y > 0 ? i - 9 : i, ArrowDown: y < 8 ? i + 9 : i };
      if (!Object.hasOwn(targets, event.key)) return;
      event.preventDefault();
      cells[targets[event.key]].focus();
    };
    return input;
  });
  board.append(...cells);
  show(card(line(h('Sudoku'), back), txt('Use each number from 1 to 9 once in every row, column and outlined box.'),
    board, status, cluster(btn('Check puzzle', () => {
      let mistakes = 0;
      let empty = 0;
      cells.forEach((input, i) => {
        if (!input.value) empty++;
        else if (input.value !== solution[i]) mistakes++;
        if (input.value && input.value !== solution[i]) input.setAttribute('aria-invalid', 'true');
        else input.removeAttribute('aria-invalid');
      });
      status.textContent = mistakes ? mistakes + (mistakes === 1 ? ' square needs correction.' : ' squares need correction.') :
        empty ? empty + ' empty squares left.' : 'Puzzle solved!';
    }), btn('New round', () => sudoku(show, back)))));
}
