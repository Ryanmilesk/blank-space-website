// Compatibility hub for installations still on the original verified community schema.
// No wallet, eligibility or delivery state is computed in the browser.
import {
  $,
  el,
  stack,
  grid,
  line,
  cluster,
  card,
  h,
  label,
  txt,
  link,
  field,
  form,
  notify,
  details,
  image,
  icon,
} from './ui.js';
import { practice } from './practice.js';

const spaces = {
  'Code Space': 'code',
  'Game Development': 'development',
  Gaming: 'gaming',
  Anime: 'anime',
  'Animation & CGI': 'animation',
  'Artificial Intelligence': 'ai',
  Robotics: 'robotics',
  Creative: 'creative',
};
const names = {
  home: 'Home',
  learning: 'Learning',
  community: 'Community',
  project: 'Projects',
  event: 'Events',
  play: 'blank.play',
  settings: 'Appearance',
  announcement: 'Announcements',
};
const href = (key) =>
  ['community', 'project', 'event', 'announcement'].includes(key)
    ? 'community.html#' + (key === 'community' ? 'chat' : key)
    : '#' + key;

function library() {
  const department = field('subject', 'Department', ['All', ...Object.keys(spaces)]);
  const search = field('query', 'Find a lesson', 'search', '', false);
  const list = stack();
  const draw = () => {
    const selected = department.lastChild.value;
    const term = search.lastChild.value.trim().toLowerCase();
    const result = practice.filter(
      (c) =>
        (selected === 'All' || c.department === selected) &&
        [c.path, c.department, c.title, c.content].join(' ').toLowerCase().includes(term),
    );
    list.replaceChildren(
      ...result.map((c) =>
        card(
          label(c.department + ' · ' + c.difficulty),
          h(c.title),
          txt(c.content),
          details('Practice question', txt(c.question)),
        ),
      ),
    );
    if (!result.length) list.append(txt('No matching lessons.'));
  };
  department.onchange = search.oninput = draw;
  draw();
  return stack(
    txt(
      'Study at your own pace. These exercises are for practice. Grading, certificates and Bits are pending the database update.',
    ),
    cluster(department, search),
    list,
  );
}
function display() {
  const p = window.appearance.value;
  return card(
    h('Display preferences'),
    txt('Saved on this device.'),
    form(
      [
        field(
          'theme',
          'Theme',
          ['dark', 'light', 'system', 'amoled', 'code', 'gaming', 'robotics', 'ai'],
          p.theme,
        ),
        field(
          'size',
          'Text size',
          ['100', '110', '125', '150'].map((v) => [v, v + '%']),
          String(p.size),
        ),
        field('lightweight', 'Lightweight mode', ['auto', 'on', 'off'], p.lightweight),
        field('motion', 'Reduce motion', 'checkbox', p.motion),
        field('contrast', 'High contrast', 'checkbox', p.contrast),
      ],
      'Save appearance',
      (values) => {
        window.appearance.save({ ...values, size: Number(values.size) });
        notify('Saved on this device.');
      },
    ),
  );
}
function home(member) {
  const hero = card(
    label('Your primary Space'),
    h(member.primary_space),
    txt('Join the discussion or work through a practice lesson.'),
    link('Open channel', 'community.html#' + (spaces[member.primary_space] || 'chat')),
    image('images/ranks/origin.svg', 320),
  );
  hero.className = 'feature';
  return stack(
    hero,
    grid(
      card(
        label('Learning'),
        h(practice.length + ' practice lessons'),
        txt('Explore code, strategy, robotics and more.'),
        link('Browse lessons', '#learning'),
      ),
      card(
        label('Community'),
        h('Tag someone'),
        txt(
          'Use @ in a channel or choose Reply on a message. All messages here are shared. No private delivery or alerts.',
        ),
        link('Open community', 'community.html#chat'),
      ),
      card(
        label('blank.play'),
        h('Play locally'),
        txt('Try Pairs, Stack or a game of chess with someone nearby.'),
        link('Game library', '#play'),
      ),
    ),
    card(
      h('Your Spaces'),
      cluster(...member.spaces.map((name) => link(name, 'community.html#' + (spaces[name] || 'chat')))),
    ),
    cluster(
      link('Projects', href('project')),
      link('Events', href('event')),
      link('Community guidelines', 'guidelines.html'),
    ),
  );
}
export function openPilot(member, { toggleMenu }) {
  const main = $('main'),
    nav = $('nav');
  $('#search').hidden = true;
  $('#menu').hidden = false;
  $('#quick').append(link('Edit profile', 'profile.html'));
  $('#identity').append(link('@' + member.username, 'profile.html'));
  for (const [key, title] of Object.entries(names)) {
    const a = link(title, href(key), '');
    a.prepend(icon(key));
    nav.append(a);
  }
  let cleanup = () => {},
    revision = 0;
  async function draw() {
    const ticket = ++revision;
    cleanup();
    cleanup = () => {};
    toggleMenu(false);
    const key = location.hash.slice(1) || 'home';
    for (const a of nav.children)
      if (a.getAttribute('href') === '#' + key) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    const title =
      key === 'home'
        ? 'Welcome, ' + (member.display_name || member.username) + '.'
        : Object.hasOwn(names, key)
          ? names[key]
          : 'Member update';
    main.replaceChildren(label('blank.space / Community pilot'), el('h1', title));
    document.title = title + ' · blank.space';
    if (key === 'play') {
      const { play } = await import('./play.js');
      if (ticket !== revision) return;
      main.append(
        play({
          state: {},
          localOnly: true,
          custom: () => null,
          dispose: (f) => {
            cleanup = f;
          },
        }),
      );
    } else if (key === 'settings') main.append(display());
    else if (key === 'learning') main.append(library());
    else if (key === 'home') main.append(home(member));
    else if (key === 'safety')
      main.append(
        card(
          txt(
            'Use Report in Community to flag a message or account. Contact the moderator for account decisions.',
          ),
          link('Rules and contact', 'guidelines.html'),
        ),
      );
    else if (['event', 'project', 'announcement', 'community'].includes(key)) location.replace(href(key));
    else
      main.append(
        card(txt('This feature is waiting for the database update.'), link('Return home', '#home')),
      );
    main.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }
  window.addEventListener('hashchange', draw);
  return draw();
}
