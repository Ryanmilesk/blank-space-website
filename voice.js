import { face, voiceCue, claimVoice, releaseVoice, voiceButton, voiceIcon, participantAppearance, isVoiceView } from './voice-ui.js?v=call-recovery1';
import { btn, card, cluster, el, field, form, h, link, stack, txt, when } from './ui.js';

function audioDescription(description, expected) {
  if (description?.type !== expected || typeof description.sdp !== 'string' || description.sdp.length > 14000) {
    throw new Error('Invalid voice connection description.');
  }
  const lines = description.sdp.split(/\r?\n/);
  if (lines.some(line => /^m=(?!audio )/.test(line))) throw new Error('The call only supports audio.');
  return lines;
}

export function directDescription(description, expected) {
  const lines = audioDescription(description, expected);
  if (!lines.some(line => line.startsWith('a=candidate:'))) throw new Error('No direct route.');
  return { type:expected, sdp:lines.join('\r\n') };
}

export function relayDescription(description, expected) {
  const lines = audioDescription(description, expected);
  const safe = lines.filter(line => !line.startsWith('a=remote-candidates:') &&
    (!line.startsWith('a=candidate:') || /(?:^| )typ relay(?: |$)/i.test(line)));
  if (!safe.some(line => line.startsWith('a=candidate:'))) throw new Error('No relay candidate. Check your connection.');
  return { type:expected, sdp:safe.map(line => {
    if (line.startsWith('a=candidate:')) return line.replace(/ raddr \S+(?: rport \d+)?/ig,' raddr 0.0.0.0 rport 0');
    if (line.startsWith('c=')) return 'c=IN IP4 0.0.0.0';
    if (line.startsWith('o=')) return line.replace(/ IN IP[46] \S+$/,' IN IP4 0.0.0.0');
    if (line.startsWith('a=rtcp:')) return line.replace(/ IN IP[46] \S+$/,' IN IP4 0.0.0.0');
    return line;
  }).join('\r\n') };
}

export async function gathered(peer, allowPartial = false) {
  if (peer.iceGatheringState === 'complete') return;
  await new Promise((resolve,reject) => {
    const finish = (error) => {
      clearTimeout(timer);
      peer.removeEventListener('icegatheringstatechange', check);
      if (error) reject(error); else resolve();
    };
    const check = () => { if (peer.iceGatheringState === 'complete') finish(); };
    const timer = setTimeout(() => {
      const hasRoute = /^a=candidate:/m.test(peer.localDescription?.sdp || '');
      finish(allowPartial && hasRoute ? undefined : new Error('The voice connection timed out.'));
    }, 10000);
    peer.addEventListener('icegatheringstatechange',check);
    check();
  });
}

// This controller stays alive across hash navigation in the dashboard.
export function voiceController({ db, call, root, direct = false }) {
  if (isVoiceView()) return null;
  const describe = direct ? directDescription : relayDescription;
  const disclosure = 'Direct calls can reveal your IP address and approximate location to the other person. Only connect with someone you trust.';
  const pane = card();
  pane.className = 'voice-pane';
  pane.hidden = true;
  const media = el('audio');
  media.autoplay = true;
  media.playsInline = true;
  media.hidden = true;
  let playbackBlocked = false;
  async function playIncoming() {
    if (!media.srcObject) return false;
    const source = media.srcObject;
    try {
      await media.play();
      if (source !== media.srcObject) return false;
      const wasBlocked = playbackBlocked;
      playbackBlocked = false;
      status.textContent = lastStatus;
      if (wasBlocked) renderPane();
      return true;
    } catch {
      if (source === media.srcObject) {
        const newlyBlocked = !playbackBlocked;
        playbackBlocked = true;
        status.textContent = 'Tap Enable incoming audio to hear the call.';
        if (newlyBlocked) renderPane();
      }
      return false;
    }
  }
  root.append(pane, media);
  const stage = el('dialog', '', 'voice-stage private-voice-stage');
  stage.setAttribute('aria-label', 'Private voice call');
  document.body.append(stage);
  stage.addEventListener('cancel', event => {
    event.preventDefault();
    if (settingsOpen) settingsOpen = false;
    else if (pane.querySelector('.voice-participant-menu[open]')) {
      pane.querySelector('.voice-participant-menu[open]').open = false;
      return;
    } else expanded = false;
    renderPane();
  });
  let settingsOpen = false;
  const info = txt('');
  info.setAttribute('role','status');
  const status = txt('');
  status.setAttribute('role','status');
  let list = { calls:[], incoming:false };
  let view, session, peer, room, stream, checkTimer, signalTimer, deadline, lastOk = Date.now();
  let sounded=false;
  let faces=[], remoteMuted=null, publishMic, connectTimer;
  let muted=false, deafened=false, push=false, pressed=false, expanded=false, busy=false;
  let selectedDevice='', lastStatus='', phase='', stopped=false;
  let lowBandwidth=false, speakerThreshold=45, recentQuality='';
  let meterContext, meter, speakerNode, meterTimer, micTestStop;
  function audioRate() {
    const sender=peer?.getSenders?.().find(sender=>sender.track?.kind==='audio');
    const params=sender?.getParameters();
    if(params?.encodings?.length) {
      params.encodings[0].maxBitrate=lowBandwidth?16000:24000;
      sender.setParameters(params).catch(()=>{});
    }
  }
  function attachMeter(incoming) {
    const Audio=window.AudioContext || window.webkitAudioContext;
    if (!Audio || document.documentElement.classList.contains('lite')) return;
    try {
      meterContext ||= new Audio();
      meterContext.resume().catch(()=>{});
      speakerNode?.disconnect();
      speakerNode=meterContext.createMediaStreamSource(incoming);
      meter=meterContext.createAnalyser();
      speakerNode.connect(meter);
      const samples=new Uint8Array(meter.fftSize);
      clearInterval(meterTimer);
      meterTimer=setInterval(()=>{
        if (!meter || document.hidden) return;
        meter.getByteTimeDomainData(samples);
        const power=samples.reduce((sum,n)=>sum+Math.pow((n-128)/128,2),0)/samples.length;
        pane.dataset.speaking=String(!deafened && Math.sqrt(power) > (speakerThreshold+5)/1000);
      },200);
    } catch { /* Meter support is optional. Playback is independent. */ }
  }

  function reason(error, fallback) {
    return error?.name === 'NotAllowedError' ? 'Microphone access was denied. Allow it in your browser’s site settings and reconnect.' :
      error?.publicMessage || fallback;
  }
  function setStatus(message) {
    lastStatus=message;
    status.textContent=message;
  }
  function trackState() {
    const transmitting=!muted && (!push || pressed);
    stream?.getAudioTracks().forEach(track => { track.enabled = transmitting; });
    publishMic?.(!transmitting);
    const label=pane.querySelector('[data-local-mic]');
    if (label) label.textContent=transmitting?'Mic on':'Muted';
  }
  function savePress(active) {
    pressed=active;
    trackState();
  }
  function stopMedia() {
    if (sounded) voiceCue('leave');
    sounded=false;
    releaseVoice(pane);
    clearTimeout(connectTimer);
    publishMic=null;
    faces=[];
    remoteMuted=null;
    expanded=false;
    settingsOpen=false;
    clearInterval(signalTimer);
    clearTimeout(deadline);
    clearInterval(meterTimer);
    speakerNode?.disconnect();
    meterContext?.close().catch(()=>{});
    meterContext=meter=speakerNode=null;
    delete pane.dataset.speaking;
    recentQuality='';
    window.removeEventListener('blur',releasePress);
    peer?.close();
    if (room) db.removeChannel(room).catch(()=>{});
    stream?.getTracks().forEach(track => track.stop());
    playbackBlocked=false;
    media.srcObject=null;
    peer=room=stream=null;
    session=null;
    muted=deafened=push=pressed=false;
    phase='';
  }
  function releasePress() { savePress(false); }
  function renderPane() {
    const active = list.calls.find(row => ['ringing','accepted'].includes(row.status));
    const inStage = Boolean(active?.status === 'accepted' && stream && expanded);
    if (inStage && !stage.open) {
      stage.append(pane);
      stage.showModal();
    } else if (!inStage && stage.open) {
      stage.close();
      root.prepend(pane);
    }
    pane.classList.toggle('private-voice-compact', Boolean(stream && !expanded));
    pane.hidden=!active && !lastStatus;
    const contents = [];
    if (active) {
      const label = active.handle ? '@'+active.handle : 'Voice call';
      const title = h(active.status === 'ringing' ? (active.outgoing ? 'Calling ' + label : 'Incoming call from ' + label) : label);
      if (inStage) {
        const heading = el('header', '', 'voice-stage-head');
        const titleGroup = el('div');
        titleGroup.append(title, el('small', '2 participants'));
        heading.append(voiceButton('minimize', 'Minimize', () => { expanded = false; renderPane(); }), titleGroup);
        contents.push(heading);
      } else contents.push(title);
      if (active.status==='ringing') {
        contents.push(cluster(
          !active.outgoing && btn('Accept',()=>act('accept',{id:active.id}),'primary'),
          btn(active.outgoing?'Cancel':'Decline',()=>act(active.outgoing?'end':'decline',{id:active.id})),
        ));
      } else {
        const minutes = Math.max(0, Math.floor((Date.now()-Date.parse(active.accepted_at))/1000));
        const duration=txt(phase==='connected' ? 'Connected · '+Math.floor(minutes/60)+':'+String(minutes%60).padStart(2,'0') : '');
        duration.dataset.voiceDuration='';
        contents.push(duration);
        if (expanded && stream) {
          const tiles=el('div','','voice-tiles');
          for (const own of [true,false]) {
            const person=faces.find(item=>item.own===own)||{};
            const tile=el('div');
            participantAppearance(tile, {...person, name:person.name || (own ? 'You' : label)});
            const mic=el('small',own?(stream.getAudioTracks()[0].enabled?'Mic on':'Muted'):
              remoteMuted===null?'Connecting…':remoteMuted?'Muted':'Mic on');
            if (own) mic.dataset.localMic='';
            else { mic.dataset.remoteMic='';tile.className='remote-voice'; }
            tile.append(face(db,person),el('strong',person.name||(own?'You':label)));
            if (person.title) tile.append(el('small', person.title, 'voice-member-title'));
            tile.append(mic);
            if (!own) {
              const actions = el('details', '', 'voice-participant-menu');
              const summary = el('summary');
              summary.setAttribute('aria-label', 'Participant actions');
              summary.append(voiceIcon('more'));
              const options = el('div');
              const volume = field('volume', 'Participant volume', 'range', String(Math.round(media.volume * 100)));
              volume.lastChild.oninput = () => { media.volume = Number(volume.lastChild.value) / 100; };
              options.append(volume);
              if (person.id && person.handle) {
                const profile = link('View profile', 'community.html#members/' + encodeURIComponent(person.id));
                profile.target = '_blank';
                profile.rel = 'noopener';
                options.append(profile);
              }
              options.append(btn('Report call', () => {
                const reason = prompt('Describe what happened. Your report goes to moderators.')?.trim();
                if (reason) act('report', {id:active.id, reason});
              }));
              actions.append(summary, options);
              tile.append(actions);
            }
            tiles.append(tile);
          }
          contents.push(tiles);
        }
        const quality=txt(recentQuality);
        quality.dataset.voiceQuality='';
        contents.push(quality);
        if (!stream) {
          if (direct) contents.push(txt(disclosure));
          contents.push(btn(direct ? 'Agree and connect microphone' : 'Connect microphone',()=>connect(active),'primary'));
        }
        else {
          const dock = el('div', '', 'voice-dock');
          const end = voiceButton('leave', 'End call', () => act('end', {id:active.id}));
          end.classList.add('voice-end');
          dock.append(voiceButton(muted ? 'muted' : 'mic', muted ? 'Unmute' : 'Mute', () => {
            muted = !muted;
            trackState();
            voiceCue(muted ? 'mute' : 'unmute');
            renderPane();
          }), voiceButton(deafened ? 'deafened' : 'headphones', deafened ? 'Undeafen' : 'Deafen', () => {
            deafened = !deafened;
            media.muted = deafened;
            if (!deafened && media.paused) playIncoming();
            renderPane();
          }));
          if (inStage) {
            const audioSettings = voiceButton('settings', 'Audio settings', () => {
              settingsOpen = !settingsOpen;
              renderPane();
            });
            audioSettings.setAttribute('aria-expanded', String(settingsOpen));
            dock.append(audioSettings);
          } else dock.append(voiceButton('expand', 'Expand controls', () => { expanded = true; renderPane(); }));
          if (!inStage || playbackBlocked) dock.append(voiceButton('sound','Enable incoming audio',async () => {
            if (deafened) return setStatus('Turn off deafen to hear incoming audio.');
            if (!media.srcObject) return setStatus('Waiting for audio from the other caller.');
            await playIncoming();
          }));
          dock.append(end);
          if (playbackBlocked) status.textContent = 'Tap Enable incoming audio to hear the call.';
          contents.push(dock);
          if (inStage && settingsOpen) {
            const sheet = controls();
            sheet.classList.add('voice-settings');
            contents.push(sheet);
          }
        }
        if (!stream) contents.push(btn('End call', () => act('end', {id:active.id})));
      }
    }
    const focusLabel = pane.contains(document.activeElement) ? document.activeElement.getAttribute('aria-label') : null;
    pane.replaceChildren(...contents, status);
    if (focusLabel) {
      const buttons=[...pane.querySelectorAll('button')];
      const alternate={Mute:'Unmute',Unmute:'Mute',Deafen:'Undeafen',Undeafen:'Deafen','Enable incoming audio':'Audio settings'};
      (buttons.find(button=>button.getAttribute('aria-label')===focusLabel)||buttons.find(button=>button.getAttribute('aria-label')===alternate[focusLabel]))?.focus({preventScroll:true});
    }
  }
  function controls() {
    const volume = field('volume','Participant volume','range',String(Math.round(media.volume*100)));
    volume.lastChild.addEventListener('input', e=>{media.volume=Number(e.target.value)/100});
    const startAudio=btn('Play call sound',playIncoming);
    const defaultOutput=typeof media.setSinkId === 'function' && btn('Use default audio output',async()=>{
      await media.setSinkId('');
      await playIncoming();
    });
    const ptt=btn('Hold to talk',()=>{});
    ptt.disabled=!push;
    ptt.onpointerdown=e=>{ptt.setPointerCapture(e.pointerId);savePress(true)};
    ptt.onpointerup=ptt.onpointercancel=releasePress;
    ptt.onblur=releasePress;
    ptt.onkeydown=e=>{if(e.code==='Space'){e.preventDefault();savePress(true)}};
    ptt.onkeyup=e=>{if(e.code==='Space'){e.preventDefault();releasePress()}};
    const toggle=field('ptt','Push to talk','checkbox',push);
    toggle.onchange=()=>{push=toggle.lastChild.checked;releasePress();ptt.disabled=!push};
    const bandwidth=field('low_bandwidth','Low bandwidth audio','checkbox',lowBandwidth);
    bandwidth.onchange=()=>{lowBandwidth=bandwidth.lastChild.checked;audioRate()};
    const sensitivity=field('sensitivity','Speaking indicator threshold','range',String(speakerThreshold));
    sensitivity.lastChild.oninput=()=>{speakerThreshold=Number(sensitivity.lastChild.value)};
    const chooseOutput=typeof media.setSinkId==='function' && typeof navigator.mediaDevices?.selectAudioOutput==='function'
      && btn('Choose audio output',async()=>{
        try {
          const output=await navigator.mediaDevices.selectAudioOutput();
          await media.setSinkId(output.deviceId);
        } catch {
          setStatus('Audio output selection is unavailable. Use your device settings.');
        }
      });
    const sounds = field('voiceSounds', 'Call sounds', 'checkbox', window.appearance?.value?.voiceSounds ?? true);
    sounds.onchange = () => {
      const enabled = sounds.lastChild.checked;
      window.appearance?.save?.({voiceSounds:enabled});
      if (enabled) voiceCue('join');
    };
    return stack(volume, toggle, ptt, bandwidth, sensitivity, sounds, chooseOutput, defaultOutput, startAudio);
  }
  async function act(action,data) {
    setStatus('');
    try {
      if (action==='end') stopMedia();
      await call('voice',action,data);
      await poll(true);
    } catch(error) {
      setStatus(reason(error,'Voice request unavailable. Check your connection.'));
      renderPane();
    }
  }
  async function poll(force=false) {
    if (stopped || (busy && !force)) return;
    busy=true;
    try {
      const next=await call('voice','list');
      if (stopped) return;
      if(next.calls.some(c=>c.status==='ringing' && !c.outgoing) &&
         !list.calls.some(c=>c.status==='ringing' && !c.outgoing)) {
        info.textContent='Incoming voice call. Review it in the call panel.';
      }
      const changed=JSON.stringify(list)!==JSON.stringify(next);
      list=next;
      lastOk=Date.now();
      if (session && !list.calls.some(c=>c.id===session && c.status==='accepted')) stopMedia();
      const currentCall=next.calls.find(c=>c.id===session && c.status==='accepted');
      const timer=pane.querySelector('[data-voice-duration]');
      if (timer && currentCall && phase==='connected') {
        const elapsed=Math.max(0,Math.floor((Date.now()-Date.parse(currentCall.accepted_at))/1000));
        timer.textContent='Connected · '+Math.floor(elapsed/60)+':'+String(elapsed%60).padStart(2,'0');
      }
      if (peer?.connectionState==='connected' && typeof peer.getStats==='function') {
        const stats=await peer.getStats().catch(()=>null);
        let rtt;
        stats?.forEach(row=>{if(row.type==='candidate-pair' && row.nominated)rtt=row.currentRoundTripTime});
        recentQuality=Number.isFinite(rtt) ? 'Round trip · '+Math.round(rtt*1000)+' ms' : '';
        const quality=pane.querySelector('[data-voice-quality]');
        if (quality) quality.textContent=recentQuality;
      }
      if (changed || force) {
        renderPane();
        if (view?.isConnected) renderView();
      }
    } catch(error) {
      if(session && Date.now()-lastOk>=10000) {
        stopMedia();
        setStatus('Call ended because its connection or authorization could not be checked.');
        renderPane();
      }
      if(force) throw error;
    } finally { busy=false; }
  }

  async function connect(active) {
    if (session || stopped) return;
    if (!claimVoice(pane)) {
      setStatus('Leave the group room before connecting this call.');
      renderPane();
      return;
    }
    window.appearance?.enableAudio?.(true);
    session=active.id;
    expanded=true;
    connectTimer=setTimeout(()=>{
      if (session!==active.id || phase==='connected') return;
      stopMedia();
      setStatus('Connection timed out. Retry or end the call.');
      renderPane();
    },30000);
    if (db.rpc) db.rpc('bs_voice_faces',{session_id:active.id}).then(({data})=>{
      if (session===active.id && Array.isArray(data)) { faces=data;renderPane(); }
    }).catch(()=>{});
    deadline=setTimeout(()=>{
      stopMedia();
      setStatus('This five-minute voice call has ended.');
      renderPane();
    },Math.max(0,Date.parse(active.expires_at)-Date.now()));
    const current=()=>session===active.id && !stopped;
    setStatus(direct ? 'Preparing direct audio…' : 'Checking relay access…');
    try {
      if (!navigator.mediaDevices?.getUserMedia || !window.RTCPeerConnection)
        throw new Error('Unsupported browser');
      const capture=await navigator.mediaDevices.getUserMedia({audio:{
        echoCancellation:true,noiseSuppression:true,autoGainControl:true,channelCount:1,
        ...(selectedDevice?{deviceId:{exact:selectedDevice}}:{}),
      },video:false});
      if (!current()) { capture.getTracks().forEach(t=>t.stop());return; }
      stream=capture;
      trackState();
      if (direct) {
        peer = new RTCPeerConnection({iceServers:[{urls:'stun:stun.cloudflare.com:3478'}]});
      } else {
        const grant=await db.functions.invoke('voice-turn',{body:{id:active.id}});
        if (!current()) return;
        if (grant.error || !grant.data?.iceServers?.length) throw new Error('Relay unavailable');
        if (!grant.data.iceServers.every(server=>Array.isArray(server.urls) && server.urls.length &&
          server.urls.every(url=>typeof url==='string' && /^turns?:/i.test(url))))
          throw new Error('Invalid relay response');
        peer=new RTCPeerConnection({iceServers:grant.data.iceServers,iceTransportPolicy:'relay'});
      }
      for(const track of stream.getAudioTracks()) peer.addTrack(track,stream);
      audioRate();
      peer.ontrack=e=>{
        if (!current() || e.track.kind !== 'audio') return;
        media.srcObject = new MediaStream([e.track]);
        attachMeter(media.srcObject);
        media.muted = deafened;
        playIncoming();
        e.track.onunmute = () => { if (current() && media.paused) playIncoming(); };
      };
      peer.onconnectionstatechange=()=>{
        if(!current())return;
        phase=peer.connectionState;
        if (phase==='connected') {
          clearTimeout(connectTimer);
          if (!sounded) voiceCue('join');
          sounded=true;
          trackState();
        }
        setStatus({connected:'',disconnected:'Connection interrupted. Waiting for audio to return.',
          failed:'Voice connection failed. End this call and try again.',connecting:'Connecting audio…'}[phase]||'');
        renderPane();
      };
      const sessionPeer=peer;
      const {data:{session:authSession}}=await db.auth.getSession();
      if(!current() || !authSession) return;
      await db.realtime.setAuth(authSession.access_token);
      if(!current())return;
      const topic = db.channel('voice:'+active.id,{config:{private:true,broadcast:{self:false,ack:true}}});
      room=topic;
      const signal=async (event,payload={})=>{
        if(!current())return;
        if (topic.state && topic.state !== 'joined') return;
        const outcome=await topic.send({type:'broadcast',event,payload});
        if(outcome!=='ok' && current())setStatus('Waiting for a voice signaling connection…');
      };
      publishMic=value=>signal('mic',{muted:value}).catch(()=>{});
      topic.on('broadcast',{event:'mic'},({payload})=>{
        if (!current() || typeof payload?.muted!=='boolean') return;
        if (sounded && !deafened && remoteMuted!==null && remoteMuted!==payload.muted)
          voiceCue(payload.muted?'mute':'unmute',true);
        remoteMuted=payload.muted;
        const label=pane.querySelector('[data-remote-mic]');
        if (label) label.textContent=remoteMuted?'Muted':'Mic on';
      });
      let negotiating=false, queuedAnswer;
      async function received(action,payload) {
        if (!current()) return;
        if (negotiating) {
          if (active.outgoing && action==='answer' && !sessionPeer.remoteDescription) queuedAnswer=payload;
          return;
        }
        negotiating=true;
        try {
          if (active.outgoing && action==='ready' && !sessionPeer.remoteDescription) {
            if(!sessionPeer.localDescription){
              await sessionPeer.setLocalDescription(await sessionPeer.createOffer());
              await gathered(sessionPeer);
            }
            await signal('offer',describe(sessionPeer.localDescription,'offer'));
          } else if (!active.outgoing && action==='offer') {
            if (!sessionPeer.remoteDescription) {
              await sessionPeer.setRemoteDescription(describe(payload,'offer'));
              await sessionPeer.setLocalDescription(await sessionPeer.createAnswer());
              await gathered(sessionPeer);
            }
            await signal('answer',describe(sessionPeer.localDescription,'answer'));
          } else if (active.outgoing && action==='answer' && sessionPeer.localDescription && !sessionPeer.remoteDescription) {
            await sessionPeer.setRemoteDescription(describe(payload,'answer'));
          }
        } catch {
          if (current()) setStatus('Could not connect audio. End the call and try another network.');
        } finally {
          negotiating=false;
          if (queuedAnswer) {
            const answer=queuedAnswer;
            queuedAnswer=null;
            await received('answer',answer);
          }
        }
      }
      for(const event of ['ready','offer','answer'])topic.on('broadcast',{event},({payload})=>received(event,payload));
      topic.subscribe(state=>{
        if(!current())return;
        if(state==='SUBSCRIBED'&&!active.outgoing){
          clearInterval(signalTimer);
          signal('ready').catch(()=>{});
          signalTimer=setInterval(()=>{
            if (sessionPeer.connectionState==='connected') clearInterval(signalTimer);
            else signal('ready').catch(()=>{});
          },2500);
        }else if(['CHANNEL_ERROR','TIMED_OUT','CLOSED'].includes(state)){
          setStatus('Private signaling is unavailable. End the call and retry.');
        }
      });
      window.addEventListener('blur',releasePress);
      setStatus('Waiting for the other microphone…');
      renderPane();
    } catch(error) {
      if (!current()) return;
      stopMedia();
      setStatus(reason(error,'Could not connect audio. End this call and try again.'));
      renderPane();
    }
  }

  async function micTest() {
    if(!navigator.mediaDevices?.getUserMedia){setStatus('Microphone access requires a supported browser on HTTPS.');renderPane();return;}
    const device=await navigator.mediaDevices.getUserMedia({audio:true,video:false}).catch(error=>{
      setStatus(reason(error,'This browser could not open a microphone.'));
      renderPane();
      return null;
    });
    if(!device)return;
    const choices=await navigator.mediaDevices.enumerateDevices().catch(()=>[]);
    micTestStop?.();
    setStatus('Microphone permission granted. No audio was sent.');
    const Audio=window.AudioContext || window.webkitAudioContext;
    let localContext, localSource, interval;
    function finish(){
      clearInterval(interval);
      localSource?.disconnect();
      localContext?.close().catch(()=>{});
      device.getTracks().forEach(t=>t.stop());
      micTestStop=null;
    }
    micTestStop=finish;
    const level=el('meter');
    level.min=0;level.max=100;level.value=0;
    level.setAttribute('aria-label','Microphone signal level');
    if(Audio && view?.isConnected){
      try {
        localContext=new Audio();
        localContext.resume().catch(()=>{});
        localSource=localContext.createMediaStreamSource(device);
        const analyzer=localContext.createAnalyser();
        localSource.connect(analyzer);
        const samples=new Uint8Array(analyzer.fftSize);
        const until=Date.now()+4000;
        view.append(txt('Speak now to check your microphone level.'),level);
        interval=setInterval(()=>{
          if(Date.now()>until || !level.isConnected){finish();return;}
          analyzer.getByteTimeDomainData(samples);
          level.value=Math.min(100,samples.reduce((peak,n)=>Math.max(peak,Math.abs(n-128)),0));
        },125);
      } catch { finish(); }
    } else finish();
    renderPane();
    if(view?.isConnected){
      const mic=field('microphone','Microphone', [['','Default'],...choices.filter(d=>d.kind==='audioinput')
        .map((d,i)=>[d.deviceId,d.label||'Microphone '+(i+1)])],selectedDevice,false);
      mic.onchange=()=>{selectedDevice=mic.lastChild.value};
      view.append(mic);
    }
  }
  function renderView() {
    const set=field('incoming','Allow eligible adults to call me','checkbox',list.incoming);
    view.replaceChildren(card(h('Voice settings'),direct && txt(disclosure + ' Calls last up to five minutes.'),form([set],'Save voice settings',p=>act('preferences',p)),
      btn('Test microphone permission',micTest),info),
    card(h('Private call history'), ...(list.calls.length ? list.calls.map(row=>card(
      txt((row.outgoing?'Outgoing':'Incoming')+(row.handle?' · @'+row.handle:'')+' · '+row.status),
      txt(when(row.created_at)),
      form([field('reason','Report this call','textarea')],'Send private report',
        p=>act('report',{id:row.id,reason:p.reason})),
    )) : [txt('No recent calls.')])));
  }
  async function open() {
    view=stack();
    try { await poll(true);renderView(); }
    catch(error) {view.replaceChildren(card(txt(reason(error,'Voice settings are unavailable.'))));}
    return view;
  }
  function invite(handle) { return act('invite',{handle}); }
  checkTimer=setInterval(()=>poll(),4000);
  const onOffline=()=>{
    if(!session)return;
    stopMedia();
    setStatus('Connection lost. Start a new call when you are back online.');
    renderPane();
  };
  window.addEventListener('offline',onOffline);
  window.addEventListener('pagehide',()=>{
    stopped=true;
    clearInterval(checkTimer);
    micTestStop?.();
    stopMedia();
    window.removeEventListener('offline',onOffline);
  },{once:true});
  poll();
  return { open,invite,link:()=>link('Voice settings','#voice') };
}
