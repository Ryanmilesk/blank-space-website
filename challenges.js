import {
  el,
  stack,
  grid,
  card,
  h,
  txt,
  btn,
  line,
  cluster,
  pill,
  field,
  form,
  progress,
  label,
  when,
} from './ui.js';
export async function challenge({ rpc, refresh, state }, kind) {
  const node = stack(),
    puzzle = kind === 'puzzle';
  let data = await rpc('daily', { kind_name: kind });
  const selection = Array(8).fill(0);
  let busy = false;
  async function check(guess) {
    if (busy) return;
    busy = true;
    try {
      data = await rpc('daily', { kind_name: kind, guess, round_day: data.day });
      draw();
      window.appearance.chime(data.solved ? 740 : 220);
      if (data.solved) await refresh('Daily challenge complete');
    } finally {
      busy = false;
    }
  }
  function draw() {
    const record = data.record;
    const panel = card(
      line(label('Daily challenge · ' + data.day), pill(state.rewards[kind] + ' Bits')),
      h(puzzle ? 'Switchboard' : 'Trace the program'),
      txt(data.task),
    );
    if (puzzle) {
      const tiles = cluster();
      tiles.className = 'switches';
      const solution = data.target.toString(2).padStart(8, '0');
      selection.forEach((v, i) => {
        const b = btn(String(128 >> i), () => {
          selection[i] = 1 - selection[i];
          b.setAttribute('aria-pressed', String(!!selection[i]));
        });
        b.setAttribute('aria-pressed', data.answer != null ? String(solution[i] === '1') : String(!!v));
        b.disabled = data.answer != null;
        tiles.append(b);
      });
      panel.append(line(h('Target ' + data.target), label('Binary / 8 bits')), tiles);
      if (data.answer == null)
        panel.append(btn('Check switches', () => check(selection.join('')), 'primary'));
    } else if (data.answer == null)
      panel.append(
        form([field('guess', 'Whole number result', 'number')], 'Check trace', (p) => check(String(p.guess))),
      );
    const feedback = txt(
      data.solved
        ? 'Solved · Reward recorded'
        : data.attempts === 3
          ? 'Round over · Answer ' + data.answer
          : (data.attempts ? 'Try again · ' : '') +
            (3 - data.attempts) +
            ' attempts left. Resets at midnight UTC.',
    );
    feedback.setAttribute('role', 'status');
    panel.append(
      feedback,
      txt(record.won + ' solved · ' + record.lost + ' missed · ' + record.perfect + ' first try'),
    );
    node.replaceChildren(panel);
  }
  draw();
  return node;
}
export async function milestones({ call, change, custom, fetchExtras }) {
  const values = await call('badges', 'list');
  await fetchExtras(values.map((m) => 'milestone-' + m.id));
  return stack(
    h('Milestones'),
    grid(
      ...values.map((m) =>
        card(
          custom('milestone-' + m.id),
          label(m.category),
          h(m.title),
          progress(m.count, m.target, m.title),
          txt(m.count + ' / ' + m.target + ' verified rewards · ' + m.bonus + ' Bits'),
          m.ends && txt('Ends ' + when(m.ends)),
          m.claimed
            ? pill('Claimed ' + when(m.claimed))
            : m.count >= m.target &&
                btn('Claim bonus', () => change('badges', 'claim', { id: m.id }, 'Milestone claimed')),
        ),
      ),
    ),
  );
}
// No score submitted to the server in this local game.
export function pairs(show, back) {
  const deck = ['◇', '◉', '♧', '△', '✦', '✚', '◌', '✳'].flatMap((x) => [x, x]);
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  const board = el('div', '', 'boardgame'),
    status = txt('Find eight pairs.');
  status.setAttribute('role', 'status');
  board.style.setProperty('--count', 4);
  let first = null,
    turns = 0,
    matched = 0,
    lock = false,
    timeout;
  function flip(i, visible) {
    const b = board.children[i];
    b.textContent = visible ? deck[i] : '?';
    b.classList.toggle('selected', visible);
    b.setAttribute(
      'aria-label',
      'Tile ' +
        (i + 1) +
        (visible
          ? ' ' +
            ['diamond', 'circle', 'club', 'triangle', 'star', 'plus', 'ring', 'spark'][
              ['◇', '◉', '♧', '△', '✦', '✚', '◌', '✳'].indexOf(deck[i])
            ]
          : ' hidden'),
    );
  }
  deck.forEach((symbol, i) => {
    const b = btn('', () => {
      if (lock || first === i) return;
      flip(i, true);
      if (first === null) {
        first = i;
        return;
      }
      turns++;
      const prev = first;
      first = null;
      if (deck[prev] === symbol) {
        b.disabled = board.children[prev].disabled = true;
        matched++;
        window.appearance.chime(540 + matched * 30);
      } else {
        lock = true;
        timeout = setTimeout(() => {
          flip(i, false);
          flip(prev, false);
          lock = false;
        }, 850);
      }
      status.textContent =
        (matched === 8 ? 'Completed' : 'Matched ' + matched + '/8') + ' · ' + turns + ' turns';
    });
    board.append(b);
    flip(i, false);
  });
  show(
    card(
      line(h('Pairs · Local'), back),
      status,
      board,
      btn('Shuffle and restart', () => pairs(show, back)),
    ),
    () => clearTimeout(timeout),
  );
}
