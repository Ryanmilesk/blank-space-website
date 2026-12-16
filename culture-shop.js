import { btn, card, cluster, details, el, field, form, grid, h, image, link, modal, pill, stack, txt } from './ui.js';

const categories = { game: 'Favourite games', genre: 'Entertainment genres', aesthetic: 'Aesthetic preferences' };
const artKinds = {
  avatar: 'Avatar', banner: 'Banner', decoration: 'Avatar decoration', effect: 'Animated effect poster',
  sticker: 'Sticker', companion: 'Profile companion', collectible: 'Collectible', theme: 'Theme',
};
export const collectionArtKey = (id, kind) => 'collection-' + id + '-' + kind;

function topicChoices(topics, selected = []) {
  return Object.entries(categories).map(([kind, name]) => {
    const set = el('fieldset', '', 'culture-topics');
    set.append(el('legend', name));
    const options = topics.filter(t => t.kind === kind && t.enabled).map(t =>
      field('topic:' + t.slug, t.label, 'checkbox', selected.includes(t.slug)));
    set.append(cluster(...options));
    return set;
  });
}
const selection = p => Object.keys(p).filter(k => k.startsWith('topic:') && p[k]).map(k => k.slice(6));

export function interestPanel(data, change, spaces, chatEnabled, follow) {
  const { preferences, topics } = data;
  const matches = new Set(topics
    .filter(t => preferences.recommendations && t.space && preferences.topics.includes(t.slug))
    .map(t => t.space));
  const channels = chatEnabled ? spaces.filter(s => matches.has(s.slug)) : [];
  return card(
    h('Your interests'),
    txt('Choose up to 20 interests. These choices are private. Recommendations are optional.'),
    form([
      ...topicChoices(topics, preferences.topics),
      field('recommendations', 'Use my interests to recommend shop collections and Spaces', 'checkbox', preferences.recommendations),
    ], 'Save interests', p => change('culture', 'preferences', {
      topics: selection(p), recommendations: p.recommendations,
    }, 'Interests saved')),
    preferences.recommendations && !!data.discovery.length && stack(
      h('Community picks'),
      cluster(...data.discovery.map(post => {
        const target = link(post.title, '#' + post.kind);
        target.onclick = () => follow(post.id);
        return target;
      })),
    ),
    preferences.recommendations && chatEnabled && stack(
      h('Spaces you might enjoy'),
      channels.length ? cluster(...channels.map(s => link(s.name, 'community.html#' + s.slug))) :
        txt('Choose an interest with a matching Space to get suggestions.'),
    ),
  );
}

export function collectionBallot(data, change) {
  if (!data.ballot.length) return null;
  return card(
    h('Vote on future collections'),
    txt('You can cast one vote per idea and remove it while voting is open.'),
    grid(...data.ballot.map(entry => card(
      h(entry.label), txt(entry.description),
      pill(String(entry.votes) + (entry.votes === 1 ? ' vote' : ' votes')),
      btn(entry.voted ? 'Remove vote' : 'Vote', () =>
        change('culture', 'vote', { id: entry.id, on: !entry.voted }, 'Vote updated')),
    ))),
  );
}

export async function gallery(collection, db) {
  const panel = modal(h(collection.label), txt('Loading artwork…'));
  let art = new Map();
  if (!document.documentElement.classList.contains('lite')) {
    try {
      art = await loadArtwork(db, Object.keys(artKinds).map(kind => collectionArtKey(collection.id, kind)));
    } catch {
      // The collection still has a labelled preview for each destination.
    }
  }
  if (!panel.open || panel.firstElementChild.querySelector('h2')?.textContent !== collection.label) return;
  modal(h(collection.label), txt('Collection artwork previews. Animated effects display a still poster.'), grid(
    ...Object.entries(artKinds).map(([kind, name]) => {
      const source = art.get(collectionArtKey(collection.id, kind));
      return card(h(name), source ? groupImage(source, name) : groupPlaceholder());
    }),
  ));
}

function groupImage(source, name) {
  const picture = image(source, 256, name);
  picture.className = 'collection-gallery-image';
  picture.loading = 'lazy';
  return picture;
}
function groupPlaceholder() {
  return el('p', 'Artwork preview pending', 'collection-cover');
}

export async function cultureAdmin(ctx, collections) {
  const { state, call, change } = ctx;
  const settings = await call('culture', 'manage');
  const posts = (await Promise.all(['idea', 'project', 'announcement', 'event'].filter(kind => state.features[kind])
    .map(kind => call('board', 'list', { kind })))).flat().filter(post => !post.restricted && !post.removed);
  const topicBySlug = new Map(settings.topics.map(t => [t.slug, t]));
  const existing = field('existing_pick', 'Topic to edit', [
    ['', 'New topic'], ...settings.topics.map(t => [t.slug, t.label]),
  ], '', false);
  const slug = field('slug', 'Topic key (letters, digits, or hyphens)');
  slug.lastChild.pattern = '[a-z0-9][a-z0-9\\-]{1,39}';
  const name = field('label', 'Topic label');
  const kind = field('kind', 'Topic group', Object.entries(categories));
  const space = field('space', 'Recommend this Space', [['', 'None'], ...state.spaces.map(s => [s.slug, s.name])], '', false);
  const post = field('featured_post', 'Recommend a shared post', [
    ['', 'None'], ...posts.map(p => [p.id, p.title + ' · ' + p.kind]),
  ], '', false);
  const enabled = field('enabled', 'Show topic to members', 'checkbox', true);
  existing.lastChild.onchange = () => {
    const t = topicBySlug.get(existing.lastChild.value);
    slug.lastChild.value = t?.slug || '';
    slug.lastChild.readOnly = !!t;
    name.lastChild.value = t?.label || '';
    kind.lastChild.value = t?.kind || 'game';
    space.lastChild.value = t?.space || '';
    const currentPost = t?.featured_post || '';
    if (currentPost && !Array.from(post.lastChild.options).some(option => option.value === currentPost)) {
      post.lastChild.add(new Option('Current pick (not in the recent list)', currentPost));
    }
    post.lastChild.value = currentPost;
    enabled.lastChild.checked = t?.enabled ?? true;
  };
  return stack(
    details('Manage interest topics', form([existing, slug, name, kind, space, post, enabled], 'Save topic',
      p => change('culture', 'topic', p, 'Topic saved'))),
    details('Collection style, voting and rights', ...collections.map(entry => {
      const current = settings.collections[entry.id] || {};
      const rights = field('rights', 'Art rights', [['original', 'Original or appropriate open license'], ['licensed', 'Officially licensed']], current.rights);
      const reference = field('permission_ref', 'Private licensing record reference', 'text', current.permission_ref, false);
      const local = current.permission_until ? new Date(
        Date.parse(current.permission_until) - new Date(current.permission_until).getTimezoneOffset() * 60000
      ).toISOString().slice(0, 16) : '';
      const expires = field('permission_until', 'Permission expires (local time)', 'datetime-local', local, false);
      const sync = () => {
        const licensed = rights.lastChild.value === 'licensed';
        reference.hidden = expires.hidden = !licensed;
        reference.lastChild.required = expires.lastChild.required = licensed;
      };
      rights.lastChild.onchange = sync;
      sync();
      return details(entry.label, form([
        field('accent', 'Collection accent', 'color', current.accent || '#c4b5fd'),
        field('voting', 'Open voting while the collection is a draft', 'checkbox', current.voting),
        rights, reference, expires,
        ...topicChoices(settings.topics, current.topics),
      ], 'Save collection settings', p => change('culture', 'configure', {
        ...p, id: entry.id, topics: selection(p),
        permission_until: p.rights === 'licensed' && p.permission_until ? new Date(p.permission_until).toISOString() : '',
      }, 'Collection settings saved')));
    })),
  );
}
