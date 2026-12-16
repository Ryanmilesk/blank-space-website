import { el, h, txt, card, btn, field, form, line, stack } from './ui.js';

export function gameRoom(mode, call, mount, back) {
  const title = mode === 'words' ? 'Word Relay' : 'Three in a Row · Online';
  const root = card(line(h(title), back));
  const stage = stack();
  const status = txt('');
  status.setAttribute('role', 'status');
  root.append(status, stage);
  let stopped = false;
  let pending = false;
  let code;
  let game;
  let presented = '';
  const rules = mode === 'words'
    ? 'Both players get the same five-letter answer. Use up to six guesses. The first to solve wins.'
    : 'Invite a friend and take turns. Make a line of three to win.';
  stage.append(
    txt(rules),
    btn('Create room', () => request('create', { mode })),
    form([field('code', 'Room code')], 'Join room', p => request('join', { code: p.code.trim().toLowerCase() })),
  );

  async function request(action, data = {}) {
    if (pending || stopped) return;
    pending = true;
    try {
      const next = await call('game_room', action, data);
      if (stopped) return;
      code = next.code;
      game = next;
      if (action !== 'state' || JSON.stringify(next) !== presented) {
        presented = JSON.stringify(next);
        draw(action === 'guess');
      }
      root.querySelector('.room-error')?.remove();
    } catch (error) {
      if (stopped) return;
      if (action === 'state' && /unavailable|not active/i.test(error.publicMessage || '')) {
        status.textContent = 'This room is unavailable. Return to the game library to start another round.';
        stage.replaceChildren();
        code = null;
      } else if (!root.querySelector('.room-error')) {
        const notice = txt(error.publicMessage || 'Connection interrupted. Try again.');
        notice.className = 'room-error';
        notice.setAttribute('role', 'alert');
        root.append(notice);
      } else if (action !== 'state') {
        root.querySelector('.room-error').textContent = error.publicMessage || 'Try again.';
      }
    } finally {
      pending = false;
    }
  }

  function draw(focusGuess) {
    const done = game.result !== null;
    const previousInput = stage.querySelector('input[name=guess]');
    const draft = focusGuess ? '' : previousInput?.value || '';
    const restoreFocus = focusGuess || document.activeElement === previousInput;
    root.querySelector('h2').textContent = game.mode === 'words' ? 'Word Relay' : 'Three in a Row · Online';
    status.textContent = !game.ready ? 'Waiting for a second player'
      : done ? (game.result === 0 ? 'Draw' : game.result === game.player ? 'You won' : 'Your opponent won')
        : game.mode === 'three' ? (game.turn === game.player ? 'Your turn' : 'Opponent’s turn') : 'Race in progress';
    stage.replaceChildren(
      line(txt('Room code · ' + game.code.toUpperCase()), btn('Copy code', async () => {
        await navigator.clipboard.writeText(game.code.toUpperCase());
        status.textContent = 'Room code copied';
      })),
    );
    if (!game.ready) {
      stage.append(txt('Send the code to a friend. They can join from either online game card. Rooms expire two hours after creation.'));
      return;
    }
    if (game.mode === 'three') {
      const board = el('div', '', 'boardgame');
      board.style.setProperty('--count', 3);
      [...game.board].forEach((mark, i) => {
        const square = btn(mark === '.' ? '' : mark, () => request('move', { code, cell: i + 1 }));
        square.disabled = mark !== '.' || done || game.turn !== game.player;
        square.setAttribute('aria-label', 'Square ' + (i + 1) + ', ' + (mark === '.' ? 'empty' : mark));
        board.append(square);
      });
      stage.append(txt('You play ' + (game.player === 1 ? 'X' : 'O') + '.'), board);
      return;
    }
    const rows = el('div', '', 'word-rows');
    const names = { G: 'correct position', Y: 'different position', '-': 'absent' };
    for (const { guess, marks } of game.rows) {
      const row = el('div', '', 'word-row');
      Array.from(guess).forEach((letter, i) => {
        const mark = marks[i];
        const tile = el('span', letter.toUpperCase(), 'word-tile');
        tile.dataset.mark = mark;
        tile.setAttribute('aria-label', letter.toUpperCase() + ', ' + names[mark]);
        tile.append(el('small', { G: '✓', Y: '↔', '-': '−' }[mark]));
        row.append(tile);
      });
      rows.append(row);
    }
    stage.append(txt('Guesses used · You ' + game.rows.length + '/6 · Opponent ' + game.opponentAttempts + '/6'),
      txt('✓ Correct spot · ↔ Elsewhere · − Absent'), rows);
    if (done) stage.append(txt('Answer · ' + game.answer.toUpperCase()));
    else if (game.rows.length === 6) stage.append(txt('You’re out of guesses. Your opponent can finish their round.'));
    else {
      const guess = field('guess', 'Five letters', 'text', draft);
      guess.lastChild.maxLength = 5;
      guess.lastChild.pattern = '[A-Za-z]{5}';
      guess.lastChild.autocomplete = 'off';
      guess.lastChild.spellcheck = false;
      stage.append(form([guess], 'Submit guess', p => request('guess', { code, guess: p.guess })));
      if (restoreFocus) guess.lastChild.focus();
    }
  }

  mount(root, () => {
    stopped = true;
    clearInterval(timer);
  });
  const timer = setInterval(() => {
    if (code && game.result === null && !document.hidden) request('state', { code });
  }, 4000);
}
