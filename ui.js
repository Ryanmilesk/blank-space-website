export const $ = (s) => document.querySelector(s);
export function el(tag, text = '', cls = '') {
  const node = document.createElement(tag);
  node.textContent = text;
  node.className = cls;
  return node;
}
export function group(cls, ...children) {
  const n = el('div', '', cls);
  n.append(...children.filter(Boolean));
  return n;
}
export const stack = (...nodes) => group('stack', ...nodes),
  grid = (...nodes) => group('grid', ...nodes),
  line = (...nodes) => group('line', ...nodes),
  cluster = (...nodes) => group('cluster', ...nodes);
export const h = (t) => el('h2', t),
  txt = (t) => el('p', t),
  label = (t) => el('small', t, 'label'),
  pill = (t) => el('span', t, 'pill');
export function card(...nodes) {
  const c = el('article');
  c.append(...nodes.filter(Boolean));
  return c;
}
export function link(text, href, cls = 'btn') {
  const a = el('a', text, cls);
  a.href = href;
  return a;
}
export function image(src, size = 32, alt = '') {
  const i = new Image(size, size);
  i.alt = alt;
  i.src = src;
  return i;
}
let timer;
export function notify(text) {
  clearTimeout(timer);
  if (!$('#status')) return window.memberFeedback?.(text,'error');
  $('#status').textContent = text;
  timer = setTimeout(() => ($('#status').textContent = ''), 5500);
}
export async function run(node, action) {
  if (node.disabled) return;
  node.disabled = true;
  try {
    await action();
  } catch (e) {
    notify(e.publicMessage || 'Could not complete this request. Check your connection and permissions.');
  } finally {
    node.disabled = false;
  }
}
export function btn(text, action, cls = '') {
  const b = el('button', text, cls);
  b.type = 'button';
  b.onclick = () => run(b, action);
  return b;
}
export function field(name, title, type = 'text', initial = '', required = true) {
  const wrapper = el('label', title),
    n = el(Array.isArray(type) ? 'select' : type === 'textarea' ? 'textarea' : 'input');
  if (Array.isArray(type))
    for (const v of type) n.append(Array.isArray(v) ? new Option(v[1], v[0]) : new Option(v, v));
  else if (type !== 'textarea') n.type = type;
  n.name = name;
  if (type === 'checkbox') n.checked = !!initial;
  else if (initial !== '' && initial != null) n.value = initial;
  n.required = required && type !== 'checkbox';
  if (type === 'textarea') n.maxLength = 1200;
  if (type === 'text') n.maxLength = 100;
  wrapper.append(n);
  return wrapper;
}
export function form(fields, caption, callback) {
  const f = el('form'),
    send = el('button', caption, 'primary');
  f.append(...fields, send);
  f.onsubmit = (e) => {
    e.preventDefault();
    run(send, async () => {
      const data = Object.fromEntries(new FormData(f));
      for (const checkbox of f.querySelectorAll('[type=checkbox]')) data[checkbox.name] = checkbox.checked;
      await callback(data, f);
    });
  };
  return f;
}
export function modal(...nodes) {
  const d = $('#modal');
  d.firstElementChild.replaceChildren(...nodes);
  if (!d.open) d.showModal();
  return d;
}
export function details(title, ...nodes) {
  const n = el('details');
  n.append(el('summary', title), stack(...nodes));
  return n;
}
export function progress(value, max, name) {
  const bar = el('progress');
  bar.max = max;
  bar.value = value;
  bar.setAttribute('aria-label', name);
  return bar;
}
export const when = (v) => new Date(v).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
const paths = {
  messages:'M3 4H21V17H8L3 21Z M7 8H17 M7 12H14',
  profile:'M12 12A5 5 0 1 0 12 2A5 5 0 1 0 12 12 M3 22Q3 14 12 14Q21 14 21 22',
  workspaces:'M3 5H21V19H3Z M9 5V19 M15 5V19',
  activity_feed:'M2 12H7L10 5L14 19L17 12H22',
  home: 'M3 10 12 3 21 10V21H15V14H9V21H3Z',
  explore: 'M12 2A10 10 0 1 0 12.01 2 M16 8 10 10 8 16 14 14Z',
  departments: 'M3 3H10V10H3Z M14 3H21V10H14Z M3 14H10V21H3Z M14 14H21V21H14Z',
  learning: 'M12 6Q7 3 2 5V19Q7 17 12 20Q17 17 22 19V5Q17 3 12 6V20',
  mentions:'M16 8V14Q16 18 20 15A9 9 0 1 0 16 20 M16 12A4 4 0 1 1 8 12A4 4 0 1 1 16 12Z',
  community: 'M3 4H21V17H10L5 21V17H3Z M7 9H17 M7 13H13',
  idea: 'M9 18Q9 16 7 14A7 7 0 1 1 17 14Q15 16 15 18Z M10 21H14',
  project: 'M2 5H10L12 8H22V20H2Z',
  event: 'M4 5H20V21H4Z M8 3V7 M16 3V7 M4 10H20',
  play: 'M7 6H17Q20 6 21 12L22 18Q21 21 16 16H8Q3 21 2 18L3 12Q4 6 7 6Z M6 11H10 M8 9V13 M15 12H15.2 M18 10H18.2',
  shop: 'M4 7H20L21 21H3Z M9 9V5A3 3 0 0 1 15 5V9',
  inventory: 'M12 2 22 7 12 12 2 7Z M2 7V17L12 22 22 17V7 M12 12V22',
  settings:
    'M3 6H7 M11 6H21 M3 12H14 M18 12H21 M3 18H9 M13 18H21 M7 4H11V8H7Z M14 10H18V14H14Z M9 16H13V20H9Z',
  rankings: 'M3 21V11H9V21 M9 21V4H15V21 M15 21V14H21V21Z',
  alerts: 'M5 10A7 7 0 0 1 19 10V14L21 18H3L5 14Z M10 21H14',
  announcement: 'M3 10 19 4V18L3 13Z M7 15 9 21',
  radio: 'M3 10V14 M8 6V18 M13 2V22 M18 6V18 M23 10V14',
  safety: 'M12 2 21 6V12Q20 18 12 22Q4 18 3 12V6Z M8 12 11 15 16 9',
  suggestion: 'M12 2V22 M2 12H22 M5 5L19 19 M19 5L5 19',
};
export function icon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'),
    path = document.createElementNS(svg.namespaceURI, 'path');
  for (const [key, v] of Object.entries({
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    'stroke-width': '1.6',
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
    'aria-hidden': 'true',
  }))
    svg.setAttribute(key, v);
  path.setAttribute('d', paths[name] || paths.departments);
  svg.append(path);
  return svg;
}
