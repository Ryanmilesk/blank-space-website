import {stack,line,group,cluster,pill,h,txt,image,card,label,btn,modal,$,link} from './ui.js';
import {loadMedia} from './media.js';
export async function openProfile({db,rpc,call,state,user,voice,report,change,context,hues={},achievements={}},subject) {
  const m = await rpc('member_card', { subject });
  const cosmetics = m.cosmetics || {};
  const userArt = await loadArtwork(db, [
    m.avatar,
    'portrait',
    'banner',
    ...Object.values(cosmetics).map((i) => 'item-' + i.id),
  ]);
  const banner = cosmeticSource(cosmetics.banner, userArt, 'banner');
  const name = h(m.display || '@' + m.username);
  styleName(name, cosmetics.name);
  const cover=banner?image(banner,340):group('');cover.className='profile-member-cover';cover.setAttribute('aria-hidden','true');
  const source =
    cosmeticSource(cosmetics.portrait, userArt, 'portrait') ||
    userArt.get(m.avatar) ||
    (['star', 'spark', 'orbit'].includes(m.avatar)
      ? 'images/favicon.svg'
      : 'images/avatars/' + m.avatar + '.png');
  const avatar = image(source, 94);
  avatar.className = 'avatar';
  const activity = m.activity;
  if (cosmetics.border) avatar.style.border = '4px double ' + hues[cosmetics.border.design];
  const pieces = cosmeticProfilePieces(Object.fromEntries(Object.entries(cosmetics)
    .map(([slot, item]) => [slot, cosmeticSource(item, userArt, slot)])));
  const hero=line(group('profile-cosmetic-avatar',avatar,...pieces.filter(i=>i.alt==='')),pill(m.primary));hero.classList.add('member-profile-hero');
  const identity=stack(name,txt('@'+m.username),cluster(...Object.values(cosmetics).map(i=>pill(i.label))));identity.classList.add('member-profile-identity');
  const bio=txt(m.bio);bio.classList.add('member-profile-bio');
  const view=stack(cover,hero,cluster(...pieces.filter(i=>i.alt!=='')),identity,bio,m.interests&&txt(m.interests),m.skills&&txt('Skills · '+m.skills),txt(m.spaces.join(' · ')));view.classList.add('member-profile-card');
  if (state.features.media)
    view.append(
      loadMedia(context(), 'avatar', { id: subject }),
      loadMedia(context(), 'cover', { id: subject }),
    );
  if(activity){
    const projects=stack(...(activity.projects||[]).map(txt));projects.classList.add('member-profile-projects');
    const activityView=card(label(activity.rank+' · Level '+activity.level),activity.wins!=null&&txt(activity.wins+' verified wins'),...(activity.certificates||[]).map(txt),projects,cluster(...(activity.achievements||[]).map(k=>pill(achievements[k]||k))));activityView.classList.add('member-profile-activity');view.append(activityView);
  }
  if(subject===user){const edit=link('Edit my profile','profile.html','btn primary');edit.addEventListener('click',()=>$('#modal')?.close());view.append(edit)}
  const voiceEligible = subject !== user && voice && state.features.voice_private &&
    await call('voice','eligible',{handle:m.username}).catch(()=>false);
  if(subject!==user&&state.features.direct_messages){
    const action=await (await import('./messages.js')).messageAction({call},subject);
    if(action){action.classList.add('btn','primary','member-message-action');action.addEventListener('click',()=>$('#modal')?.close());view.append(action);}
  }
  if (subject !== user)
    view.append(
      cluster(
        voiceEligible && btn('Start voice call', async () => {
          $('#modal').close();
          await voice.invite(m.username);
        }),
        btn('Report account', () => report(undefined, subject)),
        btn('Block member', async () => {
          if (confirm('Hide this member and their posts?')) {
            $('#modal').close();
            await change('safety', 'block', { id: subject }, 'Blocked');
          }
        }),
      ),
    );
  modal(view);
}
