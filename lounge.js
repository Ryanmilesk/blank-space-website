import { activities } from './activities.js?v=duel1';
import { musicPlayer } from './beats.js?v=beats1';
import { face, voiceCue, claimVoice, releaseVoice, voiceIcon, voiceButton, labelVoiceControl, participantAppearance, voiceArtwork, isVoiceView } from './voice-ui.js?v=call-recovery1';
import { directDescription, gathered } from './voice.js?v=call-recovery1';
import { btn, el, txt } from './ui.js';

function connectPair(db, local, person, report, moderate) {
  const row = el('div');
  const name = el('strong', person.name || (person.handle ? '@' + person.handle : 'Private member'));
  participantAppearance(row, person);
  const status = el('small', 'Connecting…');
  const audio = el('audio');
  audio.autoplay = true;
  audio.playsInline = true;
  const volume = el('input');
  volume.type = 'range';
  volume.min = 0;
  volume.max = 100;
  volume.value = 100;
  volume.setAttribute('aria-label', 'Volume for ' + person.handle);
  volume.oninput = () => { audio.volume = Number(volume.value) / 100; };
  async function playIncoming() {
    if (!audio.srcObject) return false;
    try {
      await audio.play();
      play.hidden = true;
      if (status.textContent === 'Audio needs a tap') status.textContent = '';
      return true;
    } catch {
      if (!closed && audio.srcObject) {
        play.hidden = false;
        status.textContent = 'Audio needs a tap';
      }
      return false;
    }
  }
  const play = btn('Play audio', playIncoming);
  play.hidden = true;
  const mic = el('small', person.muted ? 'Muted' : 'Mic on');
  const title = el('small', person.title || '', 'voice-member-title');
  const portrait = face(db, person);
  const actions = el('details', '', 'voice-participant-menu');
  const summary = el('summary');
  summary.setAttribute('aria-label', 'Actions for ' + name.textContent);
  summary.append(voiceIcon('more'));
  const menu = el('div');
  const volumeLabel = el('label', 'Participant volume');
  volumeLabel.append(volume);
  let locallyMuted = false;
  const localMute = btn('Mute participant', () => {
    locallyMuted = !locallyMuted;
    updatePlayback();
    localMute.textContent = locallyMuted ? 'Unmute participant' : 'Mute participant';
  });
  function updatePlayback() {
    audio.muted = locallyMuted || local.deafened;
  }
  menu.append(volumeLabel, localMute);
  if (audio.setSinkId) menu.append(btn('Use default audio output', async () => {
    await audio.setSinkId('');
    await playIncoming();
  }));
  if (person.id) {
    if (person.name && person.handle) {
      const profile = el('a', 'View profile');
      profile.href = 'community.html#members/' + encodeURIComponent(person.id);
      profile.target = '_blank';
      profile.rel = 'noopener';
      menu.append(profile);
    }
    menu.append(btn('Report participant', () => {
      actions.open = false;
      report('member_id', person.id);
    }));
    if (moderate) menu.append(btn('Mute for 24 hours', () => moderate(person.id)));
    menu.append(btn('Block participant', async () => {
      if (!confirm('Block this member and leave the shared voice room?')) return;
      const {error} = await db.rpc('bs_safety', {action:'block', p:{id:person.id}});
      if (error) return window.memberFeedback?.('Could not block this member. Try again.', 'error');
      local.leave();
    }));
  }
  actions.append(summary, menu);
  row.append(portrait, name, title, mic, status, audio, play, actions);

  const peer = new RTCPeerConnection({iceServers:[{urls:'stun:stun.cloudflare.com:3478'}]});
  local.stream.getAudioTracks().forEach(track => peer.addTrack(track, local.stream));
  const seats = [local.seat, person.seat].sort();
  const caller = seats[0] === local.seat;
  const channel = db.channel('lounge:' + seats.join(':'), {config:{private:true,broadcast:{ack:true,self:false}}});
  let closed = false, failed = false, working = false, retry, pendingAnswer;
  const retryButton=btn('Retry audio',()=>local.retry());
  retryButton.hidden=true;
  row.append(retryButton);
  let receivingAudio = false;
  let previousEnergy = 0;
  let previousDuration = 0;
  let deadline, signalingDelayed = false;
  function waitForAudio(milliseconds) {
    clearTimeout(deadline);
    deadline = setTimeout(() => {
      if (peer.connectionState !== 'connected') {
        fail(signalingDelayed
          ? 'Call signaling timed out.'
          : 'Could not establish a direct audio connection.');
      }
    }, milliseconds);
  }
  // Each peer can spend up to ten seconds gathering candidates before negotiation.
  waitForAudio(35000);
  let meter;
  if (peer.getStats) {
    meter = setInterval(async () => {
      if (document.hidden || closed) return;
      const stats = await peer.getStats().catch(()=>null);
      const streamStats = [...(stats?.values() || [])].find(stat => stat.type === 'inbound-rtp' && stat.kind === 'audio');
      const duration = Number(streamStats?.totalSamplesDuration) || 0;
      const energy = Number(streamStats?.totalAudioEnergy) || 0;
      const elapsed = duration - previousDuration;
      const level = elapsed > 0 ? Math.sqrt(Math.max(0, energy - previousEnergy) / elapsed) : 0;
      previousDuration = duration;
      previousEnergy = energy;
      receivingAudio = elapsed > 0;
      if (receivingAudio && !audio.paused) status.textContent = '';
      const speaking = receivingAudio && !audio.muted && mic.textContent !== 'Muted' &&
        Math.max(level, streamStats?.audioLevel || 0) > local.threshold;
      row.classList.toggle('room-speaking', speaking);
      if (person.id) {
        document.querySelectorAll('.room-person').forEach(node => {
          if (node.dataset.member === person.id) node.classList.toggle('room-speaking', speaking);
        });
      }
    },document.documentElement.classList.contains('lite') ? 1000 : 350);
  }
  function close() {
    if (closed) return;
    closed = true;
    clearInterval(retry);
    clearTimeout(deadline);
    clearInterval(meter);
    row.classList.remove('room-speaking');
    peer.close();
    audio.srcObject = null;
    db.removeChannel(channel).catch(()=>{});
  }
  function fail(message = 'Connection failed') {
    if (closed) return;
    failed = true;
    status.textContent = message;
    retryButton.hidden=false;
    close();
  }
  peer.ontrack = event => {
    if (closed || event.track.kind !== 'audio') return;
    audio.srcObject = new MediaStream([event.track]);
    playIncoming();
    event.track.onunmute = () => { if (!closed && audio.paused) playIncoming(); };
  };
  peer.onconnectionstatechange = () => {
    if (closed) return;
    if (peer.connectionState === 'failed') return fail('Could not establish a direct audio connection.');
    if (peer.connectionState === 'connected') clearTimeout(deadline);
    if (peer.connectionState === 'disconnected') waitForAudio(15000);
    status.textContent = ({connected:play.hidden ? '' : 'Audio needs a tap', disconnected:'Reconnecting…'})[peer.connectionState] ?? 'Connecting…';
  };
  async function send(event, payload = {}) {
    if (closed || channel.state !== 'joined') return;
    try {
      signalingDelayed = await channel.send({type:'broadcast',event,payload}) !== 'ok';
    } catch {
      signalingDelayed = true;
    }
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
          await gathered(peer, true);
        }
        await send('offer', directDescription(peer.localDescription,'offer'));
      } else if (!caller && event === 'offer') {
        if (!peer.remoteDescription) {
          await peer.setRemoteDescription(directDescription(payload,'offer'));
          await peer.setLocalDescription(await peer.createAnswer());
          await gathered(peer, true);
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
    if (['CHANNEL_ERROR','CLOSED','TIMED_OUT'].includes(state)) {
      signalingDelayed = true;
      if (peer.connectionState !== 'connected') status.textContent = 'Reconnecting signaling…';
    }
  });
  return {row, close, audio, mic, updatePlayback, playIncoming, get speaker() { return row.classList.contains('room-speaking'); },
    get audioState() { return failed ? 'failed' : peer.connectionState; },
    async quality() {
      const stats = await peer.getStats?.().catch(() => null);
      const pair = [...(stats?.values() || [])].find(item => item.type === 'candidate-pair' && item.nominated && item.state === 'succeeded');
      return Number.isFinite(pair?.currentRoundTripTime) ? Math.round(pair.currentRoundTripTime * 1000) : null;
    },
    async replace(track) {
      await peer.getSenders().find(sender => sender.track?.kind === 'audio')?.replaceTrack(track);
    },
    updateIdentity(member) {
      const nameText = member.name || (member.handle ? '@' + member.handle : 'Private member');
      const artKey = JSON.stringify([member.avatar, member.art, member.photo, member.title, nameText]);
      if (artKey === this.artKey) return;
      const previous = row.querySelector('.voice-face');
      previous.replaceWith(face(db, member));
      name.textContent = nameText;
      title.textContent = member.title || '';
      summary.setAttribute('aria-label', 'Actions for ' + nameText);
      participantAppearance(row, member);
      this.artKey = artKey;
    },
    artKey: JSON.stringify([person.avatar, person.art, person.photo, person.title, name.textContent]),
  };
}

export async function mountRooms(db, report, moderate) {
  if (isVoiceView()) return;
  if (!report) report=async (_,member_id)=>{
    const reason=prompt('Report this voice participant. Describe the issue.');
    if (!reason?.trim()) return;
    const {error}=await db.from('bs_reports').insert({member_id,reason:reason.trim()});
    window.memberFeedback?.(error?'Report failed. Please retry.':'Report sent.',error?'error':'success');
  };
  async function request(action, p={}) {
    const {data,error} = await db.rpc('bs_lounge',{action,p});
    if (error) throw error;
    return data;
  }
  const rooms = el('div');
  const panel = el('dialog', '', 'room-panel voice-stage');
  panel.setAttribute('aria-label', 'Voice call');
  const strip = el('section', '', 'voice-strip');
  strip.hidden = true;
  strip.setAttribute('aria-label', 'Current voice call');
  const header = el('header', '', 'voice-stage-head');
  const toolbar = el('div', '', 'voice-dock');
  const inlineInvites = el('div','','party-voice-invites');
  const quickInvites = el('div','','party-quick-invites');
  let gamePanel;
  function party() {
    return gamePanel ||= activities(db, {
      modal:true,
      voice:()=>active?.room,
      invites:[inlineInvites,quickInvites],
      beforeOpen() {
        if (active) showStage(false);
        menu.open = false;
      },
      returnToCall() { if (active) showStage(true); },
      callControls() {
        return [0,1].flatMap(i=>{
          const control=active?.activityVoice?.[i];
          if (!control) return [];
          const copy=btn(control.getAttribute('aria-label'),()=>{
            control.click();
            copy.textContent=control.getAttribute('aria-label');
          });
          return [copy];
        });
      },
    });
  }
  const activityButton = () => voiceButton('activities','Activities',()=>party().open());
  const settings = el('section', '', 'voice-settings');
  settings.hidden = true;
  let micMeter, micContext;
  function showStage(open) {
    if (open && !panel.open) {
      panel.hidden = false;
      panel.showModal();
    } else if (!open && panel.open) {
      panel.close();
    }
    panel.hidden = !open;
    strip.hidden = open || !active;
    if (!open) {
      settings.hidden = true;
      toolbar.querySelector('[aria-expanded]')?.setAttribute('aria-expanded', 'false');
    }
  }
  panel.addEventListener('cancel', event => {
    event.preventDefault();
    const openActions = people.querySelector('.voice-participant-menu[open]');
    if (pending) pending.cancel();
    else if (openActions) {
      openActions.open = false;
      openActions.querySelector('summary').focus();
    } else if (!settings.hidden) {
      settings.hidden = true;
      const control = toolbar.querySelector('[aria-expanded]');
      control?.setAttribute('aria-expanded', 'false');
      control?.focus();
    } else showStage(false);
  });
  panel.hidden = true;

  const people = el('div', '', 'voice-people');
  const info = txt('');
  const stageFeedback = el('div','','voice-stage-feedback');
  stageFeedback.setAttribute('role','status');
  stageFeedback.append(info,inlineInvites);
  info.setAttribute('role','status');
  const mainMusic = el('section', '', 'beats-player');
  const quickMusic = el('section', '', 'beats-player');
  mainMusic.hidden = quickMusic.hidden = true;
  const links = new Map();
  let active, pending, directory, stopped=false, revision=0, refreshTimer;
  const sessionKey = 'bs-room-seat:' + (db.supabaseUrl || 'local');
  const feedback = (message,kind) => window.memberFeedback?.(message,kind);
  function remember(seat) {
    try {
      if (seat) sessionStorage.setItem(sessionKey,seat);
      else sessionStorage.removeItem(sessionKey);
    } catch {}
  }
  function previousSeat() {
    try {return sessionStorage.getItem(sessionKey);} catch {return null;}
  }
  function clearMedia() {
    if (active) {
      active.musicPlayer?.close();
      active.stream.getTracks().forEach(track=>track.stop());
      active=null;
    }
    for (const link of links.values()) link.close();
    links.clear();
    people.replaceChildren();
    inlineInvites.replaceChildren();
    quickInvites.replaceChildren();
    header.replaceChildren();
    toolbar.replaceChildren();
    settings.replaceChildren();
    clearInterval(micMeter);
    micContext?.close().catch(() => {});
    micContext = undefined;
    showStage(false);
    strip.hidden = true;
    releaseVoice(panel);
  }
  function sendLeave(seat, accessToken) {
    if (!accessToken || !db.supabaseUrl || !db.supabaseKey) return request('leave', {seat});
    return fetch(db.supabaseUrl.replace(/\/$/, '') + '/rest/v1/rpc/bs_lounge', {
      method:'POST', keepalive:true,
      headers:{apikey:db.supabaseKey,Authorization:'Bearer ' + accessToken,'Content-Type':'application/json'},
      body:JSON.stringify({action:'leave',p:{seat}}),
    }).then(response => {
      if (!response.ok) throw new Error('Room leave failed');
    });
  }
  async function retire(seat, accessToken) {
    if (!seat) return;
    try {
      await sendLeave(seat, accessToken);
      if (previousSeat()===seat) remember(null);
      if (!active && !pending && !stopped) feedback('Left voice room.','success');
    } catch {
      if (!active && !stopped) feedback('Disconnected. Retrying room cleanup…','warning');
      setTimeout(()=>request('leave',{seat}).then(refresh).catch(()=>{}),1500);
    }
    if (!stopped) refresh();
  }
  function leave(message='') {
    const old=active;
    const operation=pending;
    pending=null;
    if (operation) operation.cancel();
    clearMedia();
    if (old) {
      if (!stopped) voiceCue('leave');
      retire(old.seat, old.accessToken);
    }
    if (message) feedback(message,'warning');
    if (!old && !stopped) refresh();
  }
  function reconcile(members, initial=false) {
    for (const [seat,link] of links) {
      if (!members.some(m=>m.seat===seat)) {
        link.close();
        link.row.remove();
        links.delete(seat);
        if (!active.deafened) voiceCue('leave',true);
      }
    }
    if (active.music === 'music') {
      people.dataset.count = '1';
      active.count.textContent = members.length + (members.length === 1 ? ' listener' : ' listeners');
      return;
    }
    for (const person of members) {
      if (person.seat===active.seat) continue;
      if (!links.has(person.seat)) {
        const link=connectPair(db,active,person,report,moderate);
        link.updatePlayback();
        if (active.sink) link.audio.setSinkId?.(active.sink).catch(()=>{});
        links.set(person.seat,link);
        if (!initial && !active.deafened) voiceCue('join',true);
        people.append(link.row);
      }
      const participant=links.get(person.seat);
      if (!active.deafened && participant.muted!==undefined && participant.muted!==person.muted)
        voiceCue(person.muted?'mute':'unmute',true);
      participant.muted=person.muted;
      participant.updateIdentity(person);
      participant.mic.textContent=person.muted?'Muted':'Mic on';
    }
    const self = members.find(person => person.seat === active.seat);
    if (self) {
      const identity = JSON.stringify([self.name, self.avatar, self.art, self.photo, self.title]);
      if (identity !== active.identity) {
        active.identity = identity;
        active.tile.querySelector('.voice-face').replaceWith(face(db, self));
        active.tile.querySelector('strong').textContent = self.name || 'You';
        active.tile.querySelector('.voice-member-title').textContent = self.title || '';
        participantAppearance(active.tile, self);
      }
    }
    people.dataset.count = String(members.length);
    active.count.textContent = members.length + (members.length === 1 ? ' participant' : ' participants');
    info.textContent = links.size ? '' : 'You’re first here. Others can join anytime.';
  }
  function showCall(current, members) {
    clearInterval(micMeter);
    micContext?.close().catch(() => {});
    micContext = undefined;
    const self = members.find(person => person.seat === current.seat) || {};
    const tile = el('div');
    const mic = el('small', 'Muted');
    const count = el('small');
    const quality = el('small', 'Connecting audio…');
    const title = el('h2', current.title);
    const stripTitle = el('strong', current.title);
    const stripStatus = el('small', 'Connecting audio…');
    current.tile = tile;
    current.count = count;
    current.quality = quality;
    current.stripStatus = stripStatus;
    participantAppearance(tile, self);
    tile.append(face(db, self), el('strong', self.name || 'You'), el('small', self.title || '', 'voice-member-title'), mic);
    people.prepend(tile);
    if (current.music === 'music') {
      mic.textContent = 'Music only';
      const minimize = voiceButton('minimize', 'Minimize', () => showStage(false));
      const end = () => {
        const control = voiceButton('leave', 'Leave room', () => leave());
        control.classList.add('voice-end');
        return control;
      };
      const group = el('div');
      group.append(title, count);
      quality.textContent = 'Listening lounge';
      header.replaceChildren(minimize, group, quality);
      toolbar.replaceChildren(activityButton(),end());
      const opener = btn('', () => showStage(true));
      opener.setAttribute('aria-label', 'Expand');
      opener.append(voiceIcon('sound'), stripTitle, stripStatus);
      strip.replaceChildren(opener, activityButton(), end());
      showStage(true);
      reconcile(members, true);
      return;
    }
    let held = false;
    let push = false;
    let manuallyMuted = true;
    const muteControls = [];
    const deafenControls = [];
    function applyMicrophone() {
      const track = current.stream.getAudioTracks()[0];
      const enabled = !manuallyMuted && (!push || held);
      const changed = track.enabled !== enabled;
      track.enabled = enabled;
      if (enabled && micContext?.state === 'suspended') micContext.resume().catch(() => {});
      if (changed && !push) voiceCue(enabled ? 'unmute' : 'mute');
      mic.textContent = enabled ? 'Mic on' : 'Muted';
      if (!enabled) tile.classList.remove('room-speaking');
      muteControls.forEach(button => labelVoiceControl(button, manuallyMuted ? 'muted' : 'mic', manuallyMuted ? 'Unmute' : 'Mute'));
      if (changed) {
        if (!push) info.textContent = enabled ? 'Microphone unmuted' : 'Microphone muted';
        sync();
      }
    }
    for (let i = 0; i < 2; i++) {
      muteControls.push(voiceButton('muted', 'Unmute', () => {
        manuallyMuted = !manuallyMuted;
        applyMicrophone();
      }));
      deafenControls.push(voiceButton('headphones', 'Deafen', () => {
        current.deafened = !current.deafened;
        for (const link of links.values()) {
          link.updatePlayback();
          if (!current.deafened && link.audio.paused) link.playIncoming();
        }
        deafenControls.forEach(button => labelVoiceControl(button, current.deafened ? 'deafened' : 'headphones',
          current.deafened ? 'Undeafen' : 'Deafen'));
      }));
    }
    const settingsButton = voiceButton('settings', 'Audio settings', () => {
      settings.hidden = !settings.hidden;
      settingsButton.setAttribute('aria-expanded', String(!settings.hidden));
    });
    settingsButton.setAttribute('aria-expanded', 'false');
    const minimize = voiceButton('minimize', 'Minimize', () => showStage(false));
    const leaveButton = () => {
      const button = voiceButton('leave', 'Leave room', () => leave());
      button.classList.add('voice-end');
      return button;
    };
    const titleGroup = el('div');
    titleGroup.append(title, count);
    header.style.removeProperty('--room-art');
    voiceArtwork(db, 'voice-banner-' + current.room).then(url => {
      if (active === current && url) header.style.setProperty('--room-art', 'url("' + url + '")');
    });
    header.replaceChildren(minimize, titleGroup, quality);
    function playbackControl() {
      return voiceButton('sound', 'Enable incoming audio', async () => {
        if (current.deafened) {
          info.textContent = 'Turn off deafen to hear incoming audio.';
          return;
        }
        if (![...links.values()].some(link => link.audio.srcObject)) {
          info.textContent = 'Waiting for audio from another participant.';
          return;
        }
        const results = await Promise.all([...links.values()].map(link => link.playIncoming()));
        if (!results.some(Boolean)) info.textContent = 'Audio playback is blocked. Check your browser or speaker settings.';
      });
    }
    current.activityVoice = [muteControls[0],deafenControls[0]];
    toolbar.replaceChildren(muteControls[0], deafenControls[0], playbackControl(), settingsButton, activityButton(), leaveButton());
    const opener = btn('', () => showStage(true));
    opener.setAttribute('aria-label', 'Expand');
    opener.append(voiceIcon('sound'), stripTitle, stripStatus);
    strip.replaceChildren(opener, muteControls[1], deafenControls[1], activityButton(), leaveButton());
    const hold = btn('Hold to talk', () => {});
    hold.hidden = true;
    function holdMic(value) {
      held = value;
      applyMicrophone();
    }
    hold.onpointerdown = event => { hold.setPointerCapture(event.pointerId); holdMic(true); };
    hold.onpointerup = hold.onpointercancel = hold.onlostpointercapture = hold.onblur = () => holdMic(false);
    hold.onkeydown = event => {
      if (['Space', 'Enter'].includes(event.code)) { event.preventDefault(); holdMic(true); }
    };
    hold.onkeyup = event => {
      if (['Space', 'Enter'].includes(event.code)) { event.preventDefault(); holdMic(false); }
    };
    const pushLabel = el('label', 'Push to talk');
    const pushInput = el('input');
    pushInput.type = 'checkbox';
    pushInput.onchange = () => {
      push = pushInput.checked;
      hold.hidden = !push;
      holdMic(false);
    };
    pushLabel.prepend(pushInput);
    const sensitivity = el('label', 'Speaking indicator sensitivity');
    const level = el('input');
    level.type = 'range';
    level.min = '1';
    level.max = '30';
    level.value = '15';
    level.oninput = () => { current.threshold = (31 - Number(level.value)) / 400; };
    sensitivity.append(level);
    const meter = el('meter');
    meter.min = 0;
    meter.max = 0.2;
    meter.value = 0;
    meter.setAttribute('aria-label', 'Microphone input level');
    const Audio = window.AudioContext || window.webkitAudioContext;
    function monitor() {
      micContext ||= new Audio();
      micContext.resume().catch(() => {});
      const analyser = micContext.createAnalyser();
      micContext.createMediaStreamSource(current.stream).connect(analyser);
      const samples = new Uint8Array(analyser.fftSize);
      micMeter = setInterval(() => {
        if (document.hidden || active !== current) return;
        analyser.getByteTimeDomainData(samples);
        const rms = Math.sqrt(samples.reduce((sum, n) => sum + ((n - 128) / 128) ** 2, 0) / samples.length);
        meter.value = rms;
        tile.classList.toggle('room-speaking', current.stream.getAudioTracks()[0].enabled && rms > current.threshold);
      }, document.documentElement.classList.contains('lite') ? 650 : 250);
    }
    const cues = el('label', 'Call sounds');
    const cueToggle = el('input');
    cueToggle.type = 'checkbox';
    cueToggle.checked = window.appearance?.value?.voiceSounds ?? true;
    cueToggle.onchange = () => {
      window.appearance?.save({voiceSounds:cueToggle.checked});
      if (cueToggle.checked) voiceCue('join');
    };
    cues.prepend(cueToggle);
    settings.replaceChildren(el('h3', 'Audio settings'), cues, pushLabel, hold, sensitivity);
    if (Audio) {
      settings.append(el('small', 'Input level while your microphone is on'), meter);
      try { monitor(); } catch { meter.hidden = true; }
    }
    if (navigator.mediaDevices.enumerateDevices) {
      const input = el('select');
      input.setAttribute('aria-label', 'Microphone input');
      settings.append(input);
      navigator.mediaDevices.enumerateDevices().then(devices => {
        const microphones = devices.filter(device => device.kind === 'audioinput');
        for (const device of microphones) input.append(new Option(device.label || 'Microphone', device.deviceId));
        input.value = current.stream.getAudioTracks()[0].getSettings?.().deviceId || microphones[0]?.deviceId || '';
        input.hidden = !microphones.length;
      }).catch(() => { input.hidden = true; });
      input.onchange = async () => {
        input.disabled = true;
        let next;
        let replaced = [];
        const phone = current.stream.getAudioTracks()[0];
        try {
          next = (await navigator.mediaDevices.getUserMedia({audio:{
            deviceId:{exact:input.value}, echoCancellation:true, noiseSuppression:true, autoGainControl:true,
          }, video:false})).getAudioTracks()[0];
          if (current !== active) return;
          next.enabled = phone.enabled;
          for (const link of links.values()) {
            await link.replace(next);
            replaced.push(link);
          }
          if (current !== active) return;
          phone.onended = null;
          current.stream.removeTrack(phone);
          current.stream.addTrack(next);
          phone.stop();
          next.onended = () => { if (active === current) leave('Microphone disconnected.'); };
          clearInterval(micMeter);
          if (micContext) await micContext.close().catch(() => {});
          micContext = undefined;
          if (Audio && active === current) {
            try { monitor(); } catch { meter.hidden = true; }
          }
        } catch {
          await Promise.allSettled(replaced.map(link => link.replace(phone)));
          input.value = phone.getSettings?.().deviceId || '';
          info.textContent = 'Microphone could not be changed.';
        } finally {
          if (next && !current.stream.getAudioTracks().includes(next)) next.stop();
          input.disabled = false;
        }
      };
    }
    if (navigator.mediaDevices.selectAudioOutput && HTMLMediaElement.prototype.setSinkId) {
      settings.append(btn('Choose audio output', async () => {
        try {
          const device = await navigator.mediaDevices.selectAudioOutput();
          if (current !== active) return;
          current.sink = device.deviceId;
          await Promise.all([...links.values()].map(link => link.audio.setSinkId(current.sink)));
          await current.musicPlayer?.setOutput(current.sink);
        } catch { info.textContent = 'Use device settings to choose your speaker.'; }
      }));
    }
    current.stream.getAudioTracks()[0].onended = () => { if (active === current) leave('Microphone disconnected.'); };
    showStage(true);
    reconcile(members, true);
  }
  async function join(room,retry=false) {
    if (pending || (!retry && active?.room===room.id) || stopped) return;
    if (room.music !== 'music' && !confirm('Join '+room.title+'? Current and future participants can see your username and may see your IP address and approximate location. Your microphone starts muted.')) return;
    if (!claimVoice(panel)) return feedback('End your other call first.','warning');
    window.appearance?.enableAudio?.(true);
    const operation={seat:crypto.randomUUID()};
    pending=operation;
    const prior=active;
    const reusable = prior?.stream.getAudioTracks()[0];
    const streamRequest = room.music === 'music' ? Promise.resolve(new MediaStream()) :
      reusable ? Promise.resolve(prior.stream) : navigator.mediaDevices?.getUserMedia({
      audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true},video:false
    });
    const cancel=btn('Cancel',()=>operation.cancel());
    const wait=el('div', '', 'voice-joining');
    wait.append(txt('Connecting to '+room.title+'…'),cancel);
    wait.setAttribute('role', 'status');
    panel.prepend(wait);
    panel.hidden=false;
    if (!panel.open) panel.showModal();
    menu.open=false;
    let stream, admission, timeout;
    const cancelled=new Promise((_,reject)=>{
      operation.cancel=()=>reject(new Error('Cancelled'));
      timeout=setTimeout(()=>reject(new Error('Connection timed out')),15000);
    });
    try {
      if (!streamRequest) throw new Error('Microphone unavailable');
      stream=await Promise.race([streamRequest,cancelled]);
      if (!reusable && stream.getAudioTracks()[0]) stream.getAudioTracks()[0].enabled = false;
      const {data:{session}}=await Promise.race([db.auth.getSession(),cancelled]);
      await Promise.race([db.realtime.setAuth(session.access_token),cancelled]);
      cancel.disabled=true;
      const previous=prior?.seat || previousSeat();
      admission=request('join',{room:room.id,seat:operation.seat,consent:true,previous,mode:room.music});
      const data=await Promise.race([admission,cancelled]);
      if (pending!==operation || stopped) throw new Error('Cancelled');
      if (prior) {
        prior.musicPlayer?.close();
        for (const link of links.values()) link.close();
        links.clear();
        people.replaceChildren();
        if (prior.stream !== stream) prior.stream.getTracks().forEach(track => track.stop());
      }
      if (stream.getAudioTracks()[0]) stream.getAudioTracks()[0].enabled = false;
      active={room:room.id,title:room.title,seat:data.seat,stream,accessToken:session.access_token,music:data.music,last:Date.now(),grace:data.grace||24, threshold:0.04, leave, retry:()=>join(room,true)};
      remember(active.seat);
      showCall(active,data.people);
      if (active.music) {
        const current = active;
        current.musicPlayer = musicPlayer(db, current.room, current.seat, current.title, [mainMusic, quickMusic], () => current.sink);
        current.nextMusicSync = Date.now() + 30000;
      }
      party().discover();
      voiceCue('join');
      info.textContent = active.music === 'music' ? 'Joined · music only' : 'Joined · microphone muted';
      refresh();
    } catch(error) {
      streamRequest?.then(s => { if (s !== prior?.stream && s !== active?.stream) s.getTracks().forEach(t => t.stop()); }).catch(()=>{});
      if (admission) {
        admission.then(data=>retire(data.seat)).catch(()=>{
          if (!error.code) retire(operation.seat);
        });
      }
      if (active && active!==prior) clearMedia();
      if (!active) { releaseVoice(panel); showStage(false); }
      const message=error.name==='NotAllowedError'?'Microphone permission denied. Allow access in site settings.':
        ['NotFoundError','NotReadableError'].includes(error.name)?'Microphone unavailable. Connect one and retry.':
        error.code==='P0001'?error.message:error.message==='Cancelled'?'Join cancelled.':'Connection failed. Select the room to retry.';
      if (active) info.textContent = message;
      else feedback(message, 'error');
      if (!stopped) refresh();
    } finally {
      clearTimeout(timeout);
      wait.remove();
      if (pending===operation) pending=null;
    }
  }
  async function showAccess(error) {
    const heading = el('h3','Voice rooms');
    const retry = btn('Retry',()=>location.reload());
    rooms.replaceChildren(heading,txt('Could not load rooms.'),retry);
    if (error.message !== 'Voice is unavailable for this account' && error.message !== 'Voice unavailable') return;
    const version=revision;
    const {data:profile} = await db.rpc('bs_dashboard');
    if (!profile || stopped || version!==revision) return;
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
    if (stopped) return;
    const version=++revision;
    let list;
    try { list=await request('list'); }
    catch(error) {
      if (version === revision && !stopped) {
        await showAccess(error);
        if (menu.open) quickRooms.replaceChildren(txt(rooms.textContent.includes('age') ?
          'Check Community for voice eligibility.' : 'Voice rooms are unavailable right now.'));
      }
      return false;
    }
    if (stopped || version!==revision) return;
    renderDirectory(rooms, list);
    if (menu.open) renderDirectory(quickRooms, list);
    return true;
  }
  const collapsedRooms = new Set();
  function renderDirectory(container, list) {
    const search = container === rooms ? document.querySelector('.community input#search')?.value.trim().toLowerCase() || '' : '';
    const focus = container.contains(document.activeElement) ? document.activeElement.dataset.focusRoom : null;
    const entries = list.filter(room => room.title.toLowerCase().includes(search)).map(room => {
      const here = active?.room === room.id;
      const full = room.count >= room.capacity;
      const entry = el('div', '', 'room-entry');
      entry.dataset.roomTitle = room.title.toLowerCase();
      entry.classList.toggle('occupied', room.count > 0);
      entry.classList.toggle('current-room', here);
      const row = el('div', '', 'room-entry-header');
      const label = room.locked ? 'Restricted' : here ? 'Connected' : full ? 'Full' : active ? 'Switch' : 'Join';
      const occupancy = [room.count, room.capacity].map(n => String(n).padStart(2, '0')).join('/');
      const button = btn('', () => here ? showStage(true) : join(room));
      button.className = 'room-join';
      button.dataset.room = room.id;
      button.dataset.focusRoom = room.id;
      button.setAttribute('aria-label', label + ' · ' + room.title + '  ' + occupancy);
      button.title = label + ' · ' + room.title;
      button.disabled = room.locked || (!here && full);
      button.append(voiceIcon(room.locked ? 'lock' : 'sound'), el('span', room.title + (room.music ? ' · ♫' : ''), 'room-name'),
        el('span', occupancy, 'room-count'));
      if (!room.locked) {
        voiceArtwork(db, 'voice-icon-' + room.id).then(url => {
          if (!url || !button.isConnected) return;
          const icon = el('img', '', 'room-art-icon');
          icon.alt = '';
          icon.src = url;
          button.firstChild.replaceWith(icon);
        });
      }
      row.append(button);
      const roster = el('div', '', 'room-roster');
      roster.hidden = collapsedRooms.has(room.id);
      if (room.people?.length) {
        const collapse = voiceButton(roster.hidden ? 'expand' : 'minimize', 'Toggle participants in ' + room.title, () => {
          roster.hidden = !roster.hidden;
          if (roster.hidden) collapsedRooms.add(room.id);
          else collapsedRooms.delete(room.id);
          collapse.setAttribute('aria-expanded', String(!roster.hidden));
        });
        collapse.dataset.focusRoom = room.id + '-roster';
        collapse.setAttribute('aria-expanded', String(!roster.hidden));
        row.append(collapse);
      }
      entry.append(row, roster);
      for (const member of room.people || []) {
        const line = el('div', '', 'room-person');
        if (member.id) line.dataset.member = member.id;
        const mic = el('span', '', 'room-mic');
        mic.title = member.muted ? 'Muted' : 'Microphone on';
        mic.setAttribute('aria-label', mic.title);
        mic.append(voiceIcon(member.muted ? 'muted' : 'mic'));
        if ([...links.values()].some(link => link.row.dataset.member === member.id && link.speaker)) line.classList.add('room-speaking');
        line.append(face(db, member), el('span', member.name || member.handle || 'Private member', 'room-name'));
        if (member.title) line.append(el('small', member.title, 'voice-member-title'));
        if (room.music !== 'music') line.append(mic);
        roster.append(line);
      }
      return entry;
    });
    const heading = active && container === quickRooms
      ? el('p', active.title + ' · ' + active.quality.textContent, 'voice-current-summary') : null;
    container.replaceChildren(...(heading ? [heading] : []), ...entries);
    if (!entries.length) container.append(el('p', 'No rooms available.'));
    if (focus) [...container.querySelectorAll('button')].find(button => button.dataset.focusRoom === focus)?.focus({preventScroll:true});
  }
  async function sync() {
    const current=active;
    if (!current || stopped) return;
    if (Date.now()-current.last>=current.grace*1000) return leave('Disconnected. Select a room to rejoin.');
    if (current.syncing || !navigator.onLine || pending) return;
    current.syncing=true;
    try {
      const muted = !current.stream.getAudioTracks()[0]?.enabled;
      const data=await request('sync',{room:current.room,seat:current.seat,muted});
      if (active!==current) return;
      current.last=Date.now();
      current.grace=data.grace||current.grace;
      reconcile(data.people);
      if (current.musicPlayer && Date.now() >= current.nextMusicSync) {
        current.nextMusicSync = Date.now() + 30000;
        current.musicPlayer.sync();
      }
      const latency = (await Promise.all([...links.values()].map(link => link.quality()))).filter(Number.isFinite);
      if (active === current) {
        const media = [...links.values()].map(link => link.audioState);
        const state = current.music === 'music' ? 'Listening lounge' :
          !media.length ? 'Waiting for others' :
          media.every(status => status === 'connected') ? 'Voice connected' :
          media.every(status => status === 'failed') ? 'Voice unavailable' :
          media.includes('failed') ? 'Some audio unavailable' : 'Connecting audio…';
        current.quality.textContent = state === 'Voice connected' && latency.length ? Math.max(...latency) + ' ms' : state;
        current.stripStatus.textContent = state;
      }
    } catch(error) {
      if (active!==current) return;
      if (pending) return;
      if (error.code==='P0001') leave('Disconnected. Check room access and rejoin.');
      else { info.textContent='Reconnecting…'; current.stripStatus.textContent='Reconnecting…'; }
    } finally { current.syncing=false; }
  }
  function invalidate() {
    clearTimeout(refreshTimer);
    refreshTimer=setTimeout(()=>{refresh();sync();},180);
  }
  rooms.className='voice-directory';
  const channels=document.querySelector('.channels');
  const menu = el('details', '', 'voice-quick');
  const toggle = el('summary');
  toggle.setAttribute('aria-label', 'Quick voice rooms');
  toggle.title = 'Quick voice rooms';
  toggle.append(voiceIcon('sound'));
  const quickRooms = el('div', '', 'voice-directory');
  const popover = el('div');
  const link = el('a', 'Open Community');
  link.href = 'community.html#rooms';
  const close = voiceButton('minimize', 'Close voice menu', () => { menu.open = false; toggle.focus(); });
  const quickHeader = el('header');
  quickHeader.append(el('strong', 'Voice rooms'), close);
  popover.append(quickHeader, activityButton(), quickInvites, quickMusic, quickRooms, link);
  menu.append(toggle, popover);
  menu.ontoggle = () => { if (menu.open) refresh(); };
  menu.onkeydown = event => {
    if (event.key === 'Escape') { menu.open = false; toggle.focus(); }
  };
  if (channels) {
    const category = el('details', '', 'voice-category');
    category.open = true;
    category.append(el('summary', 'Voice rooms'), rooms);
    channels.prepend(category);
    if(location.hash==='#rooms'){document.querySelector('#workspace')?.classList.remove('inside');category.open=true;category.querySelector('summary').tabIndex=-1;category.querySelector('summary').focus();category.scrollIntoView({block:'nearest'})}
    document.querySelector('#search')?.addEventListener('input', event => {
      const term = event.target.value.trim().toLowerCase();
      if (term) category.open = true;
      for (const room of rooms.querySelectorAll('.room-entry')) room.hidden = !room.dataset.roomTitle.includes(term);
      refresh();
    });
    const back = document.querySelector('#back');
    if (back) {
      const quick = voiceButton('sound', 'Voice rooms', () => {
        document.querySelector('#workspace').classList.remove('inside');
        category.open = true;
        rooms.scrollIntoView({block:'nearest'});
      });
      quick.classList.add('voice-rooms-shortcut');quick.append(el('span','Voice rooms'));back.after(quick);
    }
  }
  const host = document.querySelector('#identity') || document.querySelector('.profile-header nav, main>header');
  if (host?.id === 'identity') host.after(menu);
  else host?.append(menu);
  panel.append(header, stageFeedback, people, mainMusic, settings, toolbar);
  document.body.append(panel, strip);
  if (channels && !await refresh()) return;
  if (db.channel && db.supabaseUrl) {
    directory=db.channel('room-directory',{config:{private:true}});
    directory.on('broadcast',{event:'refresh'},()=>{
      if (active || (!document.hidden && (channels || menu.open))) invalidate();
    }).on('broadcast', {event:'beats'}, () => {
      active?.musicPlayer?.sync();
      if (active || (!document.hidden && (channels || menu.open))) invalidate();
    }).subscribe();
  }
  const heartbeat=setInterval(sync,3500);
  const fallback=setInterval(()=>{
    if (!document.hidden && (channels || menu.open)) refresh();
  },document.documentElement.classList.contains('lite')?25000:12000);
  window.addEventListener('offline',()=>{if (active) { info.textContent='Reconnecting…'; active.stripStatus.textContent='Reconnecting…'; }});
  window.addEventListener('online',invalidate);
  window.addEventListener('pagehide',()=>{
    stopped=true;
    clearInterval(heartbeat);
    clearInterval(fallback);
    clearTimeout(refreshTimer);
    gamePanel?.dispose();
    if (directory) db.removeChannel(directory).catch(()=>{});
    leave();
  },{once:true});
  window.addEventListener('pageshow',event=>{if(event.persisted && stopped)location.reload();});
}
