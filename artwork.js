// Keep the packaged artwork available during migration or network failures.
async function loadArtwork(client, slots) {
  const wanted = [...new Set(slots.filter(Boolean))];
  const result = new Map();
  // Bound the length of the PostgREST URL even for a large catalogue.
  for (let start = 0; start < wanted.length; start += 32) {
    const { data } = await client
      .from('bs_art')
      .select('slot,png')
      .eq('active', true)
      .in('slot', wanted.slice(start, start + 32));
    for (const row of data || []) result.set(row.slot, 'data:image/png;base64,' + row.png);
  }
  return result;
}
// Only constant shapes and an allowlisted palette are used in these local defaults.
const finishes = { silver: '#e8ecf4', ice: '#a7e7fa', orchid: '#d7bfff', ember: '#ffb68e' };
function cosmeticSource(item, art, category) {
  if (!item) return null;
  const key = category || item.slot;
  const upload = art.get('item-' + item.id) || art.get(key);
  if (upload) return upload;
  if (key !== 'portrait' && key !== 'banner') return null;
  const wide = key === 'banner';
  const lines = Array.from({ length: wide ? 17 : 7 }, (_, i) =>
    wide
      ? '<path d="M-10 ' + (25 + i * 4) + 'Q50 ' + (90 - i * 2) + ' 149 50 T310 ' + (20 + i * 4) + '"/>'
      : '<ellipse cx="50" cy="50" rx="40" ry="14" transform="rotate(' +
        (item.design === 'orchid' ? 25 : 12) * i +
        ' 50 50)"/>',
  );
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' +
    (wide ? 300 : 100) +
    ' 100"><rect width="100%" height="100%" fill="#101216"/><g fill="none" stroke="' +
    (finishes[item.design] || finishes.silver) +
    '">' +
    lines.join('') +
    '</g></svg>';
  return 'data:image/svg+xml,' + encodeURIComponent(svg);
}
function styleName(node, item) {
  if (!item) return;
  node.style.color = finishes[item.design];
  node.style.background = '#15161b';
  node.style.borderRadius = '.45rem';
  node.style.padding = '.18em .4em';
}

// The portrait stays readable and interactive beneath its decorative art.
const profileCosmeticTypes = {
  decoration: 'Avatar decoration', effect: 'Profile effect', sticker: 'Profile sticker',
  companion: 'Profile companion', collectible: 'Displayed collectible',
};
function cosmeticProfilePieces(artwork) {
  return Object.entries(profileCosmeticTypes).flatMap(([kind, label]) => {
    const source = artwork[kind];
    if (!source) return [];
    const art = new Image(96, 96);
    art.className = 'profile-cosmetic profile-cosmetic-' + kind;
    art.alt = kind === 'decoration' || kind === 'effect' ? '' : label;
    art.src = source;
    return [art];
  });
}
