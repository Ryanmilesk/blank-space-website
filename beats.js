import { btn, el } from './ui.js';
import { voiceArtwork } from './voice-ui.js?v=voice-workspace1';

export function nowPlaying(snapshot, time) {
  const { tracks, epoch } = snapshot;
  const total = tracks.reduce((sum, track) => sum + track.seconds, 0);
  if (!(total > 0)) return null;
  const elapsed = Math.max(0, (time - Date.parse(epoch)) / 1000);
  let offset = elapsed % total;
  for (const [index, track] of tracks.entries()) {
    if (offset < track.seconds) return { track, offset, next:tracks[(index + 1) % tracks.length] };
    offset -= track.seconds;
  }
  return null;
}

export function musicPlayer(db, room, seat, name, hosts, output) {
  const audio = new Audio();
  audio.preload = 'none';
  audio.playsInline = true;
  let enabled = false, stopped = false, busy = false, snapshot, anchor, generation = 0, path;
  const signed = new Map();
  let volume = 0.35;
  try {
    const saved = localStorage.getItem('bs-music-volume');
    if (saved !== null) volume = Math.max(0, Math.min(1, Number(saved) || 0));
  } catch {}
  let muted = false;
  const views = hosts.map(host => {
    const cover = el('img', '', 'beats-cover');
    cover.alt = '';
    cover.hidden = true;
    const title = el('strong', 'blank.beats · ' + name);
    const meta = el('small', 'Enable music to join the shared playlist');
    meta.setAttribute('aria-live', 'polite');
    const bar = el('progress');
    bar.setAttribute('aria-label', 'Track progress');
    const enable = btn('Enable music', async () => {
      if (enabled) {
        enabled = false;
        generation++;
        audio.pause();
        audio.removeAttribute('src');
        audio.load();
        path = undefined;
        signed.clear();
        showAction('Enable music');
        return;
      }
      enabled = true;
      showAction('Stop music');
      if (!snapshot) await sync();
      else await tick();
    });
    const mute = btn('Mute music', () => {
      muted = !muted;
      applyVolume();
    });
    const slider = el('input');
    slider.type = 'range';
    slider.min = '0';
    slider.max = '100';
    slider.value = String(Math.round(volume * 100));
    slider.setAttribute('aria-label', 'Music volume');
    slider.oninput = () => {
      volume = Number(slider.value) / 100;
      try { localStorage.setItem('bs-music-volume', String(volume)); } catch {}
      applyVolume();
    };
    const text = el('div', '', 'beats-track');
    text.append(title, meta, bar);
    const controls = el('div', '', 'beats-controls');
    controls.append(enable, mute, slider);
    host.replaceChildren(cover, text, controls);
    host.hidden = false;
    return { cover, title, meta, bar, enable, mute, slider };
  });
  function showAction(text) {
    views.forEach(view => { view.enable.textContent = text; });
  }
  function applyVolume() {
    try { audio.volume = volume; } catch { /* Some mobile browsers use hardware volume only. */ }
    audio.muted = muted || volume === 0;
    for (const view of views) {
      view.mute.textContent = muted ? 'Unmute music' : 'Mute music';
      view.slider.value = String(Math.round(volume * 100));
    }
  }
  applyVolume();

  async function sync() {
    if (stopped || busy) return;
    busy = true;
    const sent = performance.now();
    try {
      const { data, error } = await db.rpc('bs_beats', {action:'snapshot', p:{room,seat}});
      if (stopped) return;
      if (error) {
        if (error.code === 'P0001') {
          snapshot = undefined;
          audio.pause();
          views.forEach(view => { view.meta.textContent = 'Music is unavailable in this lounge.'; });
        }
        return;
      }
      snapshot = data;
      anchor = (sent + performance.now()) / 2;
      await tick();
    } catch { /* The next heartbeat retries. */ }
    finally { busy = false; }
  }

  function position() {
    return snapshot && nowPlaying(snapshot, Date.parse(snapshot.server_time) + performance.now() - anchor);
  }

  let shown;
  async function tick() {
    if (stopped || !snapshot) return;
    const playing = position();
    if (!playing) return;
    const {track, offset, next} = playing;
    audio.loop = snapshot.tracks.length === 1;
    if (shown !== track.id) {
      shown = track.id;
      for (const view of views) {
        view.title.textContent = track.title;
        view.meta.textContent = track.artist + (next.id !== track.id ? ' · Next: ' + next.title : '');
        view.cover.hidden = true;
      }
      voiceArtwork(db, 'track-' + track.id).then(url => {
        if (stopped || shown !== track.id || !url) return;
        for (const view of views) {
          view.cover.src = url;
          view.cover.hidden = false;
        }
      });
    }
    for (const view of views) {
      view.bar.max = track.seconds;
      view.bar.value = offset;
    }
    if (!enabled) return;
    if (path === track.path) {
      if (audio.readyState && Math.abs(audio.currentTime - offset) > 1.5) audio.currentTime = offset;
      return;
    }

    path = track.path;
    audio.pause();
    const token = ++generation;
    try {
      let entry = signed.get(path);
      if (!entry || entry.until < Date.now()) {
        const {data,error} = await db.storage.from('bs-radio').createSignedUrl(track.path, 1800);
        if (error || !data?.signedUrl) throw error || new Error('Audio unavailable');
        entry = { url:data.signedUrl, until:Date.now()+1500000 };
        if (!stopped && enabled && token === generation) {
          if (signed.size >= 3) signed.delete(signed.keys().next().value);
          signed.set(track.path, entry);
        }
      }
      if (!enabled || stopped || token !== generation) return;
      if (audio.src !== entry.url) audio.src = entry.url;
      const requested = output?.();
      if (requested && audio.setSinkId) audio.setSinkId(requested).catch(() => {});
      await audio.play();
      if (!enabled || stopped || token !== generation) return;
      const current = position();
      if (current?.track.id === track.id) audio.currentTime = current.offset;
    } catch {
      if (stopped || !enabled || token !== generation) return;
      enabled = false;
      path = undefined;
      showAction('Play music');
      for (const view of views) view.meta.textContent = 'Tap Play music to retry playback.';
    }
  }
  audio.addEventListener('error', () => {
    if (!enabled || stopped) return;
    enabled = false;
    signed.delete(path);
    path = undefined;
    showAction('Play music');
    for (const view of views) view.meta.textContent = 'Audio could not load. Try Play music.';
  });
  const timer = setInterval(tick, 650);
  sync();
  return {
    sync,
    setOutput(deviceId) {
      if (audio.setSinkId) return audio.setSinkId(deviceId);
    },
    close() {
      stopped = true;
      generation++;
      clearInterval(timer);
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
      signed.clear();
      hosts.forEach(host => { host.hidden = true; host.replaceChildren(); });
    },
  };
}
