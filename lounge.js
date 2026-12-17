import { directDescription, gathered } from './voice.js?v=rooms1';
import { btn, el, txt } from './ui.js';

function connectPair(db, local, person, report) {
  const row = el('div');
  const name = el('strong', '@' + person.handle);
  const status = el('small', 'Connecting…');
  const audio = el('audio');
  audio.autoplay = true;
  audio.playsInline = true;
  const volume = el('input');
  volume.type = 'range';
  volume.value = 100;
  volume.setAttribute('aria-label', 'Volume for ' + person.handle);
  volume.oninput = () => { audio.volume = Number(volume.value) / 100; };
  const play = btn('Play audio', async () => {
    try { await audio.play(); play.hidden = true; }
    catch { status.textContent = 'Playback blocked'; }
  });
  play.hidden = true;
  row.append(name, status, audio, volume, play, btn('Report', () => report('member_id', person.id)));

  const peer = new RTCPeerConnection({iceServers:[{urls:'stun:stun.cloudflare.com:3478'}]});
  local.stream.getAudioTracks().forEach(track => peer.addTrack(track, local.stream));
  const seats = [local.seat, person.seat].sort();
  const caller = seats[0] === local.seat;
  const channel = db.channel('lounge:' + seats.join(':'), {config:{private:true,broadcast:{ack:true,self:false}}});
  let closed = false, working = false, retry, pendingAnswer;
  let meter;
  if (!document.documentElement.classList.contains('lite') &&
      !matchMedia('(prefers-reduced-motion: reduce)').matches && peer.getStats) {
    meter = setInterval(async () => {
      if (document.hidden || peer.connectionState !== 'connected') return;
      const stats = await peer.getStats().catch(()=>null);
      stats?.forEach(stat => {
        if (stat.type === 'inbound-rtp' && stat.kind === 'audio') {
          name.classList.toggle('room-speaking',stat.audioLevel > 0.04);
        }
      });
    },500);
  }
  function close() {
    if (closed) return;
    closed = true;
    clearInterval(retry);
    clearInterval(meter);
    name.classList.remove('room-speaking');
    peer.close();
    audio.srcObject = null;
    db.removeChannel(channel).catch(()=>{});
  }
  function fail() {
    status.textContent = 'Disconnected · rejoin to retry';
    close();
  }
  peer.ontrack = event => {
    if (closed || event.track.kind !== 'audio') return;
    audio.srcObject = new MediaStream([event.track]);
    audio.play().catch(() => { play.hidden = false; });
  };
  peer.onconnectionstatechange = () => {
    if (closed) return;
    if (peer.connectionState === 'failed') return fail();
    status.textContent = peer.connectionState === 'connected' ? 'Connected' : 'Connecting…';
  };
  async function send(event, payload = {}) {
    if (closed || channel.state !== 'joined') return;
    await channel.send({type:'broadcast',event,payload});
  }
  async function receive(event, payload) {
    if (closed || peer.connectionState === 'connected') return;
    if (working) {
      if (caller && event === 'answer') pendingAnswer = payload;
      return;
    }
    working = true;
    try {
      if (caller && event === 'ready' && !peer.remoteDescription) {
        if (!peer.localDescription) {
          await peer.setLocalDescription(await peer.createOffer());
          await gathered(peer);
        }
        await send('offer', directDescription(peer.localDescription,'offer'));
      } else if (!caller && event === 'offer') {
        if (!peer.remoteDescription) {
          await peer.setRemoteDescription(directDescription(payload,'offer'));
          await peer.setLocalDescription(await peer.createAnswer());
          await gathered(peer);
        }
        await send('answer', directDescription(peer.localDescription,'answer'));
      } else if (caller && event === 'answer' && peer.localDescription && !peer.remoteDescription) {
        await peer.setRemoteDescription(directDescription(payload,'answer'));
      }
    } catch { fail(); }
    finally {
      working = false;
      if (pendingAnswer) {
        const answer = pendingAnswer;
        pendingAnswer = null;
        await receive('answer',answer);
      }
    }
  }
  for (const event of ['ready','offer','answer']) {
    channel.on('broadcast',{event},({payload})=>receive(event,payload));
  }
  channel.subscribe(state => {
    if (closed) return;
    if (state === 'SUBSCRIBED' && !caller) {
      clearInterval(retry);
      const ready = () => {
        if (peer.connectionState === 'connected') clearInterval(retry);
        else send('ready').catch(fail);
      };
      ready();
      retry = setInterval(ready, 2500);
    }
    if (['CHANNEL_ERROR','CLOSED','TIMED_OUT'].includes(state)) fail();
  });
  return {row, close, audio};
}

export async function mountRooms(db, report) {
  async function request(action, p={}) {
    const {data,error} = await db.rpc('bs_lounge',{action,p});
    if (error) throw error;
    return data;
  }
  const rooms = el('div');
  const panel = el('section');
  panel.className = 'room-panel';
  panel.hidden = true;
  const controls = el('div');
  const people = el('div');
  const info = txt('');
  info.setAttribute('role','status');
  const links = new Map();
  let active, joining = false, syncing = false, deafened = false, stopped = false;
  function leave(message = '') {
    const old = active;
    active = null;
    if (old) {
      old.stream.getTracks().forEach(track => track.stop());
      request('leave',{seat:old.seat}).then(refresh).catch(()=>{});
    }
    for (const link of links.values()) link.close();
    links.clear();
    people.replaceChildren();
    controls.replaceChildren();
    info.textContent = message;
    panel.hidden = !message;
    if (message) controls.append(btn('Dismiss',()=>leave()));
    deafened = false;
  }
  function reconcile(members) {
    for (const [seat,link] of links) {
      if (!members.some(m=>m.seat===seat)) {
        link.close();
        link.row.remove();
        links.delete(seat);
      }
    }
    for (const person of members) {
      if (person.seat===active.seat || links.has(person.seat)) continue;
      const link = connectPair(db,active,person,report);
      link.audio.muted = deafened;
      links.set(person.seat,link);
      people.append(link.row);
    }
    info.textContent = links.size ? '' : 'You’re first here. Others can join anytime.';
  }
  async function join(room) {
    if (joining || active) return;
    if (!confirm('Join ' + room.title + '? Current and future participants can see your username and may see your IP address and approximate location. Your microphone starts muted.')) return;
    joining = true;
    let stream, admission;
    try {
      stream = await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true},video:false});
      if (stopped) { stream.getTracks().forEach(t=>t.stop()); return; }
      const track = stream.getAudioTracks()[0];
      track.enabled = false;
      const {data:{session}} = await db.auth.getSession();
      await db.realtime.setAuth(session.access_token);
      admission = await request('join',{room:room.id,consent:true});
      active = {room:room.id,seat:admission.seat,stream,last:Date.now()};
      if (stopped) return leave();
      track.onended = () => leave('Microphone disconnected.');
      const mute = btn('Unmute',()=>{
        track.enabled = !track.enabled;
        mute.textContent = track.enabled ? 'Mute' : 'Unmute';
      });
      const deafen = btn('Deafen',()=>{
        deafened = !deafened;
        for (const link of links.values()) link.audio.muted = deafened;
        deafen.textContent = deafened ? 'Undeafen' : 'Deafen';
      });
      controls.replaceChildren(el('strong',room.title),mute,deafen,btn('Leave room',()=>leave()));
      panel.hidden = false;
      reconcile(admission.people);
      refresh();
    } catch(error) {
      stream?.getTracks().forEach(track=>track.stop());
      leave(error.name==='NotAllowedError' ? 'Allow microphone access in site settings and retry.' :
        'Could not join. Check microphone access and room availability, then retry.');
    } finally { joining = false; }
  }
  async function showAccess(error) {
    const heading = el('h3','Voice rooms');
    const retry = btn('Retry',()=>location.reload());
    rooms.replaceChildren(heading,txt('Could not load rooms.'),retry);
    if (error.message !== 'Voice is unavailable for this account' && error.message !== 'Voice unavailable') return;
    const {data:profile} = await db.rpc('bs_dashboard');
    if (!profile) return;
    if (profile.teen || profile.adult) {
      rooms.replaceChildren(heading,txt(profile.teen ? 'Voice rooms are for members aged 18 and older.' : 'Voice access is currently restricted for this account.'));
      return;
    }
    const message = txt('Your account predates the age question. Choose your age range once. This applies across blank.space. Voice rooms are for adults only.');
    message.setAttribute('role','status');
    const choose = async (selection, label) => {
      if (!confirm('Save '+label+' as your age range? You cannot change this selection yourself.')) return;
      const result = await db.rpc('bs_declare_age',{selection});
      if (result.error) {
        message.textContent = 'Could not save. Check your email verification and refresh Community.';
        return;
      }
      location.reload();
    };
    rooms.replaceChildren(heading,message,
      btn('I’m 13–17',()=>choose('teen','13–17')),
      btn('I’m 18 or older',()=>choose('adult','18 or older')));
  }
  async function refresh() {
    let list;
    try { list = await request('list'); }
    catch (error) {
      await showAccess(error);
      return false;
    }
    const search = document.querySelector('#search')?.value.trim().toLowerCase() || '';
    const buttons = list.map(room=>{
      const here = active?.room===room.id;
      const label = (here?'Connected · ':'Join · ') + room.title + '  ' + room.count + '/' + room.capacity;
      const button = btn(label,()=>join(room));
      button.hidden = !label.toLowerCase().includes(search);
      button.disabled = Boolean(active) || room.count>=room.capacity;
      return button;
    });
    rooms.replaceChildren(el('h3','Voice rooms'),...buttons);
    if (!buttons.length) rooms.append(txt('No rooms available right now.'));
    return true;
  }
  async function sync() {
    const current = active;
    if (!current) return;
    if (Date.now()-current.last>15000) return leave('Connection lost. Rejoin the room.');
    if (syncing) return;
    syncing = true;
    try {
      const data = await request('sync',{room:current.room,seat:current.seat});
      if (active!==current) return;
      current.last=Date.now();
      reconcile(data.people);
    } catch { if (active===current) leave('Room unavailable. You have been disconnected.'); }
    finally { syncing=false; }
  }
  rooms.className = 'voice-directory';
  document.querySelector('.channels').prepend(rooms);
  if (!await refresh()) return;
  panel.append(controls,info,people);
  document.querySelector('#workspace').before(panel);
  const heartbeat = setInterval(sync,3500);
  const directory = setInterval(()=>{if (!document.hidden) refresh();},12000);
  window.addEventListener('offline',()=>leave('Offline. Rejoin when connected.'));
  window.addEventListener('pagehide',()=>{
    stopped = true;
    clearInterval(heartbeat);
    clearInterval(directory);
    leave();
  },{once:true});
}
