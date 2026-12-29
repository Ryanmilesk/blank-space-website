import { btn, details, el, field, form, link, txt } from './ui.js';

export async function duration(file) {
  const audio = new Audio();
  const source = URL.createObjectURL(file);
  try {
    return await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('Could not read MP3 duration.')), 8000);
      audio.onloadedmetadata = () => { clearTimeout(timeout); resolve(audio.duration); };
      audio.onerror = () => { clearTimeout(timeout); reject(new Error('Could not read this MP3.')); };
      audio.src = source;
    });
  } finally {
    audio.removeAttribute('src');
    URL.revokeObjectURL(source);
  }
}

export async function beatsAdmin({ db, request, change }) {
  const { data, error } = await db.rpc('bs_beats', {action:'admin', p:{}});
  if (error) return null;
  const tracks = new Map(data.tracks.map(track => [track.id, track]));
  const changeBeats = (action, p) => change('beats', action, p, 'blank.beats saved');
  function roomForm(room = {}) {
    const queue = [...(room.queue || [])];
    const list = el('ol');
    function draw() {
      list.replaceChildren(...queue.map((id, index) => {
        const row = el('li');
        row.append(el('span', tracks.get(id)?.title || 'Unavailable track'));
        function move(delta) {
          const other = index + delta;
          [queue[index],queue[other]] = [queue[other],queue[index]];
          draw();
          list.children[other]?.querySelector(delta < 0 ? '.beats-up' : '.beats-down')?.focus();
        }
        const up = btn('↑', () => move(-1), 'beats-up');
        const down = btn('↓', () => move(1), 'beats-down');
        up.disabled = index === 0;
        down.disabled = index === queue.length - 1;
        up.setAttribute('aria-label', 'Move track up');
        down.setAttribute('aria-label', 'Move track down');
        row.append(up, down, btn('Remove', () => { queue.splice(index,1); draw(); }));
        return row;
      }));
    }
    draw();
    const picker = field('add', 'Track to add', [['','Choose an approved track'],
      ...data.tracks.map(track => [track.id, track.title + ' · ' + track.artist])], '', false);
    const add = btn('Add track', () => {
      const id = picker.lastChild.value;
      if (id && !queue.includes(id) && queue.length < 32) { queue.push(id); draw(); }
    });
    return form([
      field('title','Lounge name','text',room.title),
      field('mode','Mode',[['social','Social music lounge'],['music','Music only']],room.mode || 'social'),
      field('enabled','Enable lounge','checkbox',room.enabled),
      list, picker, add,
    ], room.room ? 'Save lounge' : 'Create lounge', p => changeBeats('room', {
      title:p.title, mode:p.mode, enabled:p.enabled, room:room.room, queue,
    }));
  }
  const trackFields = (track = {}) => [
    field('title','Track title','text',track.title),
    field('artist','Artist or creator credit','text',track.artist),
    field('license','Shared streaming license, source and attribution','textarea',track.beats_license),
  ];
  const upload = form([
    ...trackFields(),
    field('audio','Approved MP3','file'),
    field('approved','I verified shared streaming rights and age-appropriate content','checkbox'),
  ], 'Upload approved track', async p => {
    const file = p.audio;
    if (!p.approved || !file?.size || file.type !== 'audio/mpeg' || file.size > 20971520)
      throw new Error('Confirm approval and select an MP3 up to 20 MiB.');
    if (p.license.trim().length < 8 || p.license.trim().length > 1000)
      throw new Error('Record the source and permission for shared streaming.');
    if (data.bytes + file.size > data.quota_mib * 1048576) throw new Error('Music library quota reached.');
    const seconds = await duration(file);
    if (!(seconds >= 2 && seconds <= 1200)) throw new Error('Track length must be between 2 seconds and 20 minutes.');
    const path = crypto.randomUUID() + '.mp3';
    await request(db.storage.from('bs-radio').upload(path, file));
    await changeBeats('track', { title:p.title, artist:p.artist, license:p.license, path, seconds });
  });
  upload.elements.audio.accept = '.mp3,audio/mpeg';
  return details('blank.beats',
    txt('Registered music storage · ' + (data.bytes / 1048576).toFixed(1) + ' / ' + data.quota_mib + ' MiB'),
    link('Assign room and track artwork','centre.html'),
    form([field('mib','Library quota (MiB)','number',data.quota_mib)], 'Save quota', p => changeBeats('quota', p)),
    details('Upload music', upload),
    ...data.tracks.map(track => details(track.title,
      form(trackFields(track), 'Save track information', p => changeBeats('track', {...p, track:track.id})),
      ...('guest_listening' in track ? [form([
        field('enabled','I approve this track for public guest listening','checkbox',track.guest_listening),
      ], 'Save guest listening', p => change('guest_publish','music',{id:track.id,enabled:p.enabled},'Guest listening saved'))] : []))),
    ...data.rooms.map(room => details(room.title, roomForm(room))),
    details('Create a lounge', roomForm()));
}
