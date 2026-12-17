import { face, voiceCue, claimVoice, releaseVoice } from './voice-ui.js';
import { directDescription, gathered } from './voice.js?v=leases1';
import { btn, el, txt } from './ui.js';

function connectPair(db, local, person, report) {
  const row = el('div');
  const name = el('strong', person.name || '@' + person.handle);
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
  const mic=el('small',person.muted?'Muted':'Mic on');
  row.append(face(db,person),name,mic,status, audio, volume, play, btn('Report', () => report('member_id', person.id)));

  const peer = new RTCPeerConnection({iceServers:[{urls:'stun:stun.cloudflare.com:3478'}]});
  local.stream.getAudioTracks().forEach(track => peer.addTrack(track, local.stream));
  const seats = [local.seat, person.seat].sort();
  const caller = seats[0] === local.seat;
  const channel = db.channel('lounge:' + seats.join(':'), {config:{private:true,broadcast:{ack:true,self:false}}});
  let closed = false, working = false, retry, pendingAnswer;
  const retryButton=btn('Retry audio',()=>local.retry());
  retryButton.hidden=true;
  row.append(retryButton);
  const deadline=setTimeout(()=>{if(peer.connectionState!=='connected') fail();},20000);
  let meter;
  if (!document.documentElement.classList.contains('lite') &&
      !matchMedia('(prefers-reduced-motion: reduce)').matches && peer.getStats) {
    meter = setInterval(async () => {
      if (document.hidden || peer.connectionState !== 'connected') return;
      const stats = await peer.getStats().catch(()=>null);
      stats?.forEach(stat => {
        if (stat.type === 'inbound-rtp' && stat.kind === 'audio') {
          const speaking=stat.audioLevel>0.04;
          name.classList.toggle('room-speaking',speaking);
          document.querySelectorAll('.room-person').forEach(node=>{
            if (node.dataset.member===person.id) node.classList.toggle('room-speaking',speaking);
          });
        }
      });
    },500);
  }
  function close() {
    if (closed) return;
    closed = true;
    clearInterval(retry);
    clearTimeout(deadline);
    clearInterval(meter);
    name.classList.remove('room-speaking');
    peer.close();
    audio.srcObject = null;
    db.removeChannel(channel).catch(()=>{});
  }
  function fail() {
    status.textContent = 'Connection failed';
    retryButton.hidden=false;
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
  return {row, close, audio, mic};
}

export async function mountRooms(db, report) {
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
  const panel = el('section');
  panel.className = 'room-panel';
  panel.hidden = true;
  const controls = el('div');
  const people = el('div');
  const info = txt('');
  info.setAttribute('role','status');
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
      active.stream.getTracks().forEach(track=>track.stop());
      active=null;
    }
    for (const link of links.values()) link.close();
    links.clear();
    people.replaceChildren();
    controls.replaceChildren();
    panel.hidden=true;
    panel.classList.remove('compact');
    releaseVoice(panel);
  }
  async function retire(seat) {
    if (!seat) return;
    try {
      await request('leave',{seat});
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
      retire(old.seat);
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
    for (const person of members) {
      if (person.seat===active.seat) continue;
      if (!links.has(person.seat)) {
        const link=connectPair(db,active,person,report);
        link.audio.muted=active.deafened;
        if (active.sink) link.audio.setSinkId?.(active.sink).catch(()=>{});
        links.set(person.seat,link);
        if (!initial && !active.deafened) voiceCue('join',true);
        people.append(link.row);
      }
      const participant=links.get(person.seat);
      if (!active.deafened && participant.muted!==undefined && participant.muted!==person.muted)
        voiceCue(person.muted?'mute':'unmute',true);
      participant.muted=person.muted;
      participant.mic.textContent=person.muted?'Muted':'Mic on';
    }
    info.textContent=links.size?'':'You’re first here. Others can join anytime.';
  }
  function showCall(current, members) {
    const track=current.stream.getAudioTracks()[0];
    const self=members.find(p=>p.seat===current.seat);
    const tile=el('div');
    const mic=el('small','Muted');
    tile.append(face(db,self||{}),el('strong',self?.name||'You'),mic);
    people.prepend(tile);
    const mute=btn('Unmute',()=>{
      track.enabled=!track.enabled;
      voiceCue(track.enabled?'unmute':'mute');
      mic.textContent=track.enabled?'Mic on':'Muted';
      mute.textContent=track.enabled?'Mute':'Unmute';
      sync();
    });
    const deafen=btn('Deafen',()=>{
      current.deafened=!current.deafened;
      for(const link of links.values()) link.audio.muted=current.deafened;
      deafen.textContent=current.deafened?'Undeafen':'Deafen';
    });
    const minimize=btn('Minimize',()=>{
      minimize.textContent=panel.classList.toggle('compact')?'Expand':'Minimize';
    });
    controls.replaceChildren(el('strong',current.title),mute,deafen,minimize);
    if (navigator.mediaDevices.selectAudioOutput && HTMLMediaElement.prototype.setSinkId) {
      controls.append(btn('Output',async()=>{
        try {
          const device=await navigator.mediaDevices.selectAudioOutput();
          if (current!==active) return;
          current.sink=device.deviceId;
          await Promise.all([...links.values()].map(link=>link.audio.setSinkId(current.sink)));
        } catch {feedback('Use device settings to choose your speaker.','warning');}
      }));
    }
    controls.append(btn('Leave room',()=>leave()));
    panel.hidden=false;
    track.onended=()=>{if(active===current)leave('Microphone disconnected.');};
    reconcile(members,true);
  }
  async function join(room,retry=false) {
    if (pending || (!retry && active?.room===room.id) || stopped) return;
    if (!confirm('Join '+room.title+'? Current and future participants can see your username and may see your IP address and approximate location. Your microphone starts muted.')) return;
    if (!claimVoice(panel)) return feedback('End your other call first.','warning');
    window.appearance?.enableAudio?.();
    const operation={seat:crypto.randomUUID()};
    pending=operation;
    const prior=active;
    const streamRequest=prior ? Promise.resolve(prior.stream) : navigator.mediaDevices?.getUserMedia({
      audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true},video:false
    });
    const cancel=btn('Cancel',()=>operation.cancel());
    const wait=el('div');
    wait.append(txt('Connecting to '+room.title+'…'),cancel);
    panel.prepend(wait);
    panel.hidden=false;
    menu.open=false;
    let stream, admission, timeout;
    const cancelled=new Promise((_,reject)=>{
      operation.cancel=()=>reject(new Error('Cancelled'));
      timeout=setTimeout(()=>reject(new Error('Connection timed out')),15000);
    });
    try {
      if (!streamRequest) throw new Error('Microphone unavailable');
      stream=await Promise.race([streamRequest,cancelled]);
      if (!prior) stream.getAudioTracks()[0].enabled=false;
      const {data:{session}}=await Promise.race([db.auth.getSession(),cancelled]);
      await Promise.race([db.realtime.setAuth(session.access_token),cancelled]);
      cancel.disabled=true;
      const previous=prior?.seat || previousSeat();
      admission=request('join',{room:room.id,seat:operation.seat,consent:true,previous});
      const data=await Promise.race([admission,cancelled]);
      if (pending!==operation || stopped) throw new Error('Cancelled');
      if (prior) {
        for (const link of links.values()) link.close();
        links.clear();
        people.replaceChildren();
      }
      stream.getAudioTracks()[0].enabled=false;
      active={room:room.id,title:room.title,seat:data.seat,stream,last:Date.now(),grace:data.grace||24,retry:()=>join(room,true)};
      remember(active.seat);
      showCall(active,data.people);
      voiceCue('join');
      feedback('Joined '+room.title+' · microphone muted','success');
      refresh();
    } catch(error) {
      if (!prior) streamRequest?.then(s=>s.getTracks().forEach(t=>t.stop())).catch(()=>{});
      if (admission) {
        admission.then(data=>retire(data.seat)).catch(()=>{
          if (!error.code) retire(operation.seat);
        });
      }
      if (active && active!==prior) clearMedia();
      if (!active) {releaseVoice(panel);panel.hidden=true;}
      const message=error.name==='NotAllowedError'?'Microphone permission denied. Allow access in site settings.':
        ['NotFoundError','NotReadableError'].includes(error.name)?'Microphone unavailable. Connect one and retry.':
        error.code==='P0001'?error.message:error.message==='Cancelled'?'Join cancelled.':'Connection failed. Select the room to retry.';
      feedback(message,'error');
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
      if (version===revision && !stopped) await showAccess(error);
      return false;
    }
    if (stopped || version!==revision) return;
    const search=document.querySelector('#search')?.value?.trim().toLowerCase() || '';
    const entries=list.map(room=>{
      const here=active?.room===room.id;
      const full=room.count>=room.capacity;
      const entry=el('div','','room-entry');
      entry.classList.toggle('occupied',room.count>0);
      const label=room.locked?'🔒 Restricted':here?'Connected':full?'Full':active?'Switch':'Join';
      const button=btn(label+' · '+room.title+'  '+room.count+'/'+room.capacity,()=>join(room));
      button.dataset.room=room.id;
      button.disabled=room.locked || here || full;
      entry.hidden=!room.title.toLowerCase().includes(search);
      entry.append(button);
      for (const member of room.people||[]) {
        const line=el('div','','room-person');
        if (member.id) line.dataset.member=member.id;
        line.append(face(db,member),el('span',member.name||member.handle||'Private member'),
          el('small',member.muted?'Muted':'Mic on'));
        entry.append(line);
      }
      return entry;
    });
    const focused=rooms.contains(document.activeElement)?document.activeElement.dataset.room:null;
    rooms.replaceChildren(el('h3','Voice rooms'),...entries);
    if (focused) rooms.querySelectorAll('button').forEach(button=>{
      if (button.dataset.room===focused) button.focus({preventScroll:true});
    });
    if (!entries.length) rooms.append(txt('No rooms available right now.'));
    return true;
  }
  async function sync() {
    const current=active;
    if (!current || stopped) return;
    if (Date.now()-current.last>=current.grace*1000) return leave('Disconnected. Select a room to rejoin.');
    if (current.syncing || !navigator.onLine || pending) return;
    current.syncing=true;
    try {
      const muted=!current.stream.getAudioTracks()[0].enabled;
      const data=await request('sync',{room:current.room,seat:current.seat,muted});
      if (active!==current) return;
      current.last=Date.now();
      current.grace=data.grace||current.grace;
      reconcile(data.people);
    } catch(error) {
      if (active!==current) return;
      if (pending) return;
      if (error.code==='P0001') leave('Disconnected. Check room access and rejoin.');
      else info.textContent='Reconnecting…';
    } finally { current.syncing=false; }
  }
  function invalidate() {
    clearTimeout(refreshTimer);
    refreshTimer=setTimeout(()=>{refresh();sync();},180);
  }
  rooms.className='voice-directory';
  const channels=document.querySelector('.channels');
  const menu=el('details','','voice-quick');
  const toggle=el('summary','Voice rooms');
  menu.append(toggle);
  if (channels) {
    channels.prepend(rooms);
    const back=document.querySelector('#back');
    if (back) {
      const quick=btn('Voice',()=>{
        document.querySelector('#workspace').classList.remove('inside');
        rooms.scrollIntoView({block:'start'});
      });
      back.after(quick);
    }
  } else {
    const host=document.querySelector('#identity, .profile-header nav, main>header');
    if (!host) return;
    const link=el('a','Open Community');
    link.href='community.html';
    const popover=el('div');
    popover.append(rooms,link);
    menu.append(popover);
    if (host.id==='identity') host.after(menu);
    else host.append(menu);
    menu.ontoggle=()=>{if(menu.open)refresh();};
  }
  panel.append(controls,info,people);
  document.body.append(panel);
  if (channels && !await refresh()) return;
  if (db.channel && db.supabaseUrl) {
    directory=db.channel('room-directory',{config:{private:true}});
    directory.on('broadcast',{event:'refresh'},()=>{
      if (active || (!document.hidden && (channels || menu.open))) invalidate();
    }).subscribe();
  }
  const heartbeat=setInterval(sync,3500);
  const fallback=setInterval(()=>{
    if (!document.hidden && (channels || menu.open)) refresh();
  },document.documentElement.classList.contains('lite')?25000:12000);
  window.addEventListener('offline',()=>{if(active)info.textContent='Reconnecting…';});
  window.addEventListener('online',invalidate);
  window.addEventListener('pagehide',()=>{
    stopped=true;
    clearInterval(heartbeat);
    clearInterval(fallback);
    clearTimeout(refreshTimer);
    if (directory) db.removeChannel(directory).catch(()=>{});
    leave();
  },{once:true});
  window.addEventListener('pageshow',event=>{if(event.persisted && stopped)location.reload();});
}
