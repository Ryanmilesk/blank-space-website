import {approvalInbox} from './quick-approvals.js?v=review2';
import {accountStrip} from './account-strip.js?v=strip1';
import {welcomeHero,homeSpaces,aiCard,spaceSurface,vector} from './dashboard-visual.js?v=direct-chat1';
import {markSpace,spaceLabel} from './space-style.js';
import {primary,groups,sectionOf,navLink,movableTalia,renderMobileNavigation} from './navigation.js?v=viewport1';
import { collectionArtKey, collectionBallot, gallery, interestPanel } from './culture-shop.js';
import { concernButton, myReports } from './concerns.js';
import {
  $,
  el,
  group,
  stack,
  grid,
  line,
  cluster,
  h,
  txt,
  label,
  pill,
  card,
  link,
  image,
  notify,
  run,
  btn,
  field,
  form,
  modal,
  details,
  progress,
  when,
  icon,
} from './ui.js';
import { loadMedia, submitMedia, myMedia } from './media.js';
import { classroom, chooseSubject } from './learning.js?v=python3';
const { appearance } = window;
const pages = {
  home: 'Home',
  community_hub:'Community',
  messages:'Messages',
  create:'Create',
  explore: 'People & interests',
  departments: 'Departments',
  learning: 'Learning',
  community: 'Community',
  voice: 'Voice',
  mentions: '@ Mentions',
  activity_feed: 'Community activity',
  workspaces: 'Project teams',
  my_projects:'My Projects',
  idea: 'Idea Lab',
  project: 'Projects',
  event: 'Events',
  suggestion: 'Suggestions',
  play: 'blank.play',
  shop: 'Bits Shop',
  inventory: 'Inventory',
  rankings: 'Leaderboards',
  radio: 'Radio',
  announcement: 'What’s New',
  settings: 'Settings',
  safety: 'Safety & appeals',
  wallet: 'My Bits',
  alerts: 'Notifications',
  tutorial: 'Welcome tour',
  admin: 'Control Centre',
  search: 'Search',
};
const gate = { messages:'direct_messages', inventory: 'shop', community: 'chat' };
let voice;
const spaces = Object.assign(Object.create(null), {
  'Code Space': 'code',
  'Game Development': 'development',
  Gaming: 'gaming',
  Anime: 'anime',
  'Animation & CGI': 'animation',
  'Artificial Intelligence': 'ai',
  Robotics: 'robotics',
  Creative: 'creative',
});
const achievements = {
  tutorial: 'First steps',
  lesson: 'Student',
  game: 'First victory',
  daily: 'Checked in',
  mission: 'Mission complete',
  streak: 'Seven in a row',
  competition: 'Competitor',
  puzzle: 'Switch operator',
  practice: 'Code tracer',
  milestone: 'Milestone maker',
};
let db,
  state,
  user,
  art = new Map(),
  page,
  revision = 0,
  dispose = () => {},
  query = '',
  focusId = '',
  stopPlayer = () => {};
const main = $('main'),
  nav = $('nav'),
  menu = $('#menu'),
  rail = $('#rail'),
  search = $('#search');
const route = (key) => (key === 'community' ? 'community.html' : '#' + key);
const available = (key) =>
  Object.hasOwn(pages, key) &&
  (!['workspaces','my_projects'].includes(key) || (state.features.workspaces && state.features.project)) &&
  (key !== 'activity_feed' || state.features.activity_feed) && (key === 'admin' ? !!state.role : key === 'voice' ? Boolean(voice && state.features.voice_private) : state.features[gate[key] || key] !== false);
const jump = (key) => link(pages[key], route(key));
const profile = () => link('Edit profile', 'profile.html');
const rankOf = (s) => s.ranks.filter((r) => r.level <= 1 + Math.floor(s.wallet.earned / 100)).at(-1);
const bits = (n) => cluster(image(art.get('bits') || 'images/favicon.svg', 18), el('span', n + ' Bits'));
const custom = (slot, size = 70) => (art.has(slot) ? image(art.get(slot), size) : null);
const rankArt = (rank) => art.get(rank.slot) || 'images/ranks/' + rank.slot + '.svg';
const rewards = () => state.rewards;
let livePage;
const homeDetails=new Set();
function homeDisclosure(name,...content){
 const panel=details(name,...content);panel.dataset.homePanel=name;panel.open=homeDetails.has(name);return panel;
}
async function request(task) {
  const { data, error } = await task;
  if (error) {
    const message =
      error.code === 'P0001'
        ? error.message
        : error.code === '23505'
          ? 'Already recorded.'
          : error.code === '23514'
            ? 'Check the field lengths and allowed values.'
            : 'Request unavailable. Check membership, network and configuration.';
    throw Object.assign(new Error(message), { publicMessage: message });
  }
  return data;
}
const rpc = (name, args = {}) => request(db.rpc('bs_' + name, args));
const call = (name, action, p = {}) => rpc(name, { action, p });
async function updateMentions(data) {
  data.tagged = data.features.mentions ? await call('tags', 'inbox') : [];
  data.notices = data.notices.filter((n) => !n.tag);
  if (data.preferences.alerts) {
    data.notices.push(
      ...data.tagged.map((t) => ({
        message: t.directed ? 'A selected audience message' : 'You were mentioned',
        stamp: t.created_at,
        tag: true,
      })),
    );
    data.notices.sort((a, b) => Date.parse(b.stamp) - Date.parse(a.stamp));
  }
}
async function refresh(message) {
  const previous = state;
  const last = state && rankOf(state);
  const [data, departments] = await Promise.all([rpc('dashboard'), rpc('spaces')]);
  state = data;
  state.spaces = departments;
  state.joinedProjects??=[];
  for (const row of departments) spaces[row.name] = row.slug;
  if (state.role === 'department leader') state.assignment = await call('studio', 'assignment');
  if (!state.features.radio) stopPlayer();
  if (!state.features.shop) state.shop = [];
  state.shop ??= [];
  state.courses ??= [];
  state.notices ??= [];
  const [, rarities] = await Promise.all([
    updateMentions(state),
    state.features.shop || state.role === 'founder' ? call('collection', 'rarities') : {},
  ]);
  state.rarities = rarities;
  state.equipped = state.shop.filter((i) => i.equipped);
  appearance.apply();
  const theme = state.equipped.find((i) => i.slot === 'theme');
  if (theme) document.documentElement.dataset.mode = theme.design;
  const current = rankOf(state);
  if (last && current.level > last.level && !(state.role === 'founder' && state.features.founder_perks))
    modal(image(rankArt(current), 150), h(current.label), txt(current.perk));
  const unlocked = Object.keys(state.awards).filter((k) => achievements[k] && !previous?.awards[k]);
  if (message || (previous && unlocked.length)) {
    notify(
      [message, ...unlocked.map((k) => 'Achievement unlocked · ' + achievements[k])]
        .filter(Boolean)
        .join(' — '),
    );
    appearance.chime(unlocked.length ? 830 : 660);
  }
  if (page && state) navigation();
  return state;
}
async function change(name, action, p, message) {
  const result = await call(name, action, p);
  if (result === false) {
    notify('Check your answer and try again.');
    return;
  }
  await refresh(message);
  await render();
}
const act = (action, p, message) => change('action', action, p, message);
$('#rail-collapse').onclick=()=>{
 const compact=document.body.classList.toggle('compact-rail');
 $('#rail-collapse').setAttribute('aria-expanded',String(!compact));
 $('#rail-collapse').setAttribute('aria-label',compact?'Expand sidebar':'Collapse sidebar');
};
function toggleMenu(open) {
 if(open&&matchMedia('(max-width:860px)').matches)document.querySelector('.account-tools')?.setAttribute('open','');

  rail.classList.toggle('open', open);
  menu.setAttribute('aria-expanded', String(open));
  if (open) rail.querySelector('a').focus();
}
menu.onclick = () => toggleMenu(!rail.classList.contains('open'));
document.addEventListener('click', (e) => {
  if ((!rail.contains(e.target) && !menu.contains(e.target)) || e.target.closest('a')) toggleMenu(false);
});
document.addEventListener('keydown', (e) => {
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();search.querySelector('input').focus()}

  if (e.key === 'Escape' && rail.classList.contains('open')) {
    toggleMenu(false);
    menu.focus();
  }
  if (e.key === 'Tab' && rail.classList.contains('open')) {
    const list = rail.querySelectorAll('a');
    if (e.shiftKey && document.activeElement === list[0]) {
      e.preventDefault();
      list[list.length - 1].focus();
    } else if (!e.shiftKey && document.activeElement === list[list.length - 1]) {
      e.preventDefault();
      list[0].focus();
    }
  }
});
let signingOut=false;
async function signOut(scope){
  if(signingOut)return;
  if(scope==='global'&&!confirm('Sign out everywhere? This will end your other blank.space sessions too.'))return;
  signingOut=true;
  try{
    await request(db.auth.signOut({scope}));
    location.replace('index.html');
  }finally{signingOut=false}
}
const founderShopping = () => state.role === 'founder' && state.features.founder_perks && state.features.shop;
function navigation() {
  nav.replaceChildren();
  const current=sectionOf(page);
  for(const [key,title,glyph] of primary){
    const a=navLink(key,title,glyph);
    if(key===current)a.setAttribute('aria-current','page');
    nav.append(a);
    if(key==='community_hub'){const shortcuts=el('div','','communication-links');if(state.features.chat)shortcuts.append(link('General chat','community.html#chat',''));if(state.features.voice_rooms)shortcuts.append(link('Voice rooms','community.html#rooms',''));nav.append(shortcuts)}
  }
  if(available('my_projects')){
    const joined=details('My Projects',jump('my_projects'),...state.joinedProjects.map(p=>stack(
      txt(p.name),projectUnread(p),cluster(link('Board','#workspaces/'+p.id+'/board'),state.features.chat&&link('Chat','#workspaces/'+p.id+'/chat'),link('Discussions','#workspaces/'+p.id+'/discussions')))));
    joined.className='my-projects-menu';nav.append(joined);
  }
  const tools=details('Account',profile(),jump('settings'),state.features.direct_messages&&jump('messages'),jump('alerts'),jump('safety'),state.role&&jump('admin'),state.role==='founder'&&link('Control Center','control-center.html'),
    btn('Sign out',()=>signOut('local')),btn('Sign out everywhere',()=>signOut('global')));
  const install=el('button','Install blank.space');install.type='button';install.id='install-app';
  tools.append(install);
  tools.className='account-tools';tools.id='account-tools';nav.append(tools);
  document.dispatchEvent(new Event('install-controls'));
  const bottom=$('#mobile-destinations');
  renderMobileNavigation(bottom,page);
  let ai=document.querySelector('#talia-launch');if(!ai){ai=link('Ask Talia · AI','ask-talia.html');ai.id='talia-launch';document.querySelector('#shell').append(ai);movableTalia(ai);}
  const u = state.member;
  const avatar = image(
    cosmeticSource(
      state.equipped.find((i) => i.slot === 'portrait'),
      art,
    ) ||
      art.get(u.avatar) ||
      (['star', 'spark', 'orbit'].includes(u.avatar)
        ? 'images/favicon.svg'
        : 'images/avatars/' + u.avatar + '.png'),
    34,
  );
  avatar.className = 'avatar';
  const identity = link('', 'profile.html', 'account-profile');
  const accountName=el('span','','account-name');accountName.append(el('strong',u.display_name||u.username),el('small','@'+u.username));
  identity.append(avatar,accountName);
  styleName(
    identity,
    state.equipped.find((i) => i.slot === 'name'),
  );

  const balance = link(founderShopping() ? '∞' : state.wallet.balance.toLocaleString(), '#shop');
  balance.prepend(image(art.get('bits') || 'images/favicon.svg', 19));
  balance.title = founderShopping() ? 'Unlimited founder shopping · ' + state.wallet.balance + ' Bits in wallet' : state.wallet.balance + ' Bits';
  balance.setAttribute('aria-label', balance.title);
  const unread = state.notices.filter(
    (n) => state.preferences.seen === '-infinity' || new Date(n.stamp) > new Date(state.preferences.seen),
  ).length;
  const alerts = link('', '#alerts', 'btn' + (unread ? ' unread' : ''));
  alerts.append(icon('alerts'));
  alerts.setAttribute('aria-label', unread + ' unread notifications');
  const ownBanner=cosmeticSource(state.equipped.find(i=>i.slot==='banner'),art);
  $('#identity').replaceChildren(accountStrip(identity,alerts,ownBanner,()=>{tools.open=!tools.open;if(tools.open){tools.scrollIntoView({block:'nearest'});tools.querySelector('a,button')?.focus()}return tools.open}));
  const quickProfile=identity.cloneNode(true);quickProfile.classList.add('quick-profile');quickProfile.setAttribute('aria-label','Open your profile');quickProfile.title='Your profile';
  $('#quick').replaceChildren(balance, alerts,quickProfile);
  menu.hidden = false;
  search.querySelector('button').disabled = false;
}
function daily() {
  const { wallet, mission, preferences, streak } = state;
  const c = card(
    line(h('Daily check-in'), pill(streak + ' day streak')),
    txt(
      'Rewards reset at 00:00 UTC. Every seventh consecutive day earns ' + rewards().streak + ' extra Bits.',
    ),
  );
  if (wallet.claimed) c.append(pill('Checked in today'));
  else
    c.append(
      btn(
        'Claim ' + rewards().daily + ' Bits',
        async () => {
          await rpc('wallet', { claim: true });
          await refresh('Daily check-in recorded');
          await render();
        },
        'primary',
      ),
    );
  if (mission) {
    const n = preferences.difficulty;
    c.append(
      line(
        el('strong', ['Easy', 'Medium', 'Hard'][n - 1] + ' mission'),
        bits(
          rewards().mission *
            (n +
              Number(
                1 + Math.floor(wallet.earned / 100) >= state.ranks.find((r) => r.slot === 'explorer').level,
              )),
        ),
      ),
      progress(mission.progress, n, 'Daily mission'),
      txt(
        Math.min(mission.progress, n) +
          ' / ' +
          n +
          ' · Check in, complete new lessons or daily challenges, or win Three in a row.',
      ),
    );
    if (mission.claimed) c.append(pill('Mission claimed'));
    else if (mission.progress >= n)
      c.append(btn('Claim mission', () => act('mission', {}, 'Mission complete')));
    else c.append(link('Change difficulty', '#settings'));
  }
  return c;
}
function rankPanel() {
  const founderRank = state.role === 'founder' && state.features.founder_perks &&
    state.ranks.find(rank => rank.slot === 'infinite');
  const r = founderRank || rankOf(state),
    earned = state.wallet.earned,
    level = 1 + Math.floor(earned / 100);
  const panel = card(
    label(founderRank ? 'Founder level ∞' : 'Level ' + level + '  /  ' + r.perk),
    h(r.label),
    founderRank ? txt(r.perk) : txt(earned + ' qualifying Bits'),
    !founderRank && progress(earned % 100, 100, 'Level progress'),
    link(founderRank ? 'View Bits wallet' : 100 - (earned % 100) + ' Bits to level ' + (level + 1), '#wallet'),
    image(rankArt(r), 320),
  );
  panel.className = 'feature';
  return panel;
}
function pythonShortcuts(){
  if(!available('learning'))return;
  const shortcuts=card(line(h('Python tools'),cluster(link('Python Workspace','python-workspace.html?v=run1','btn primary'),link('Practice Lab','python-practice.html','btn'))));
  shortcuts.classList.add('python-shortcuts');shortcuts.setAttribute('aria-label','Python learning shortcuts');return shortcuts;
}
async function home() {
  const result = stack(pythonShortcuts(),welcomeHero(state));
  if(state.preferences.goal){const goal=txt('Your goal · '+state.preferences.goal);goal.classList.add('home-goal');result.append(goal)}
  if (available('workspaces')) {
    try { const projects=await (await import('./collaboration.js?v=facts1')).projectHome(context()); if(projects)result.append(projects); }
    catch { result.append(link('View project teams','#workspaces')); }
  }
  if (state.preferences.tutorial < 5) {
    const space=state.member.primary_space;
    const first=available('learning')&&state.courses.filter(c=>c.department===space&&c.difficulty==='Beginner'&&!c.certificate)
      .sort((a,b)=>a.sequence-b.sequence)[0];
    const activity=first?link('Try '+first.title,'#learning','btn primary'):
      state.features.chat?link('Introduce yourself in '+space,'community.html#'+spaces[space],'btn primary'):
      available('idea')?link('Share your first idea','#idea','btn primary'):jump('departments');
    if(first)activity.onclick=()=>{focusId=first.id};
    result.append(card(h('Start your first activity'),
      txt(first?'Start with a beginner exercise for '+space+'.':'Share what you would like to learn or build in '+space+'.'),
      cluster(activity,link('Start tour →','#tutorial'))));
  }
  const rank=rankPanel();rank.classList.add('compact-rank');
  result.append(homeDisclosure('Your rank & daily rewards',rank,daily()));
  if (state.features.missions) {
    const campaigns = await call('campaign', 'list');
    if (campaigns.some((c) => c.seasonal) && !document.documentElement.classList.contains('lite')) {
      const current = await loadArtwork(db, ['season']);
      if (current.has('season')) art.set('season', current.get('season'));
    }
    if (campaigns.length) {
      const section = grid();
      result.append(homeDisclosure('Community challenges',section));
      for (const c of campaigns) {
        const panel = card(
          c.seasonal && custom('season', 98),
          line(label(c.department || (c.seasonal ? 'Seasonal mission' : 'Special mission')), bits(c.reward)),
          h(c.title),
          txt(
            { daily: 'Check in', lesson: 'Complete new lessons', game: 'Win a ranked round' }[c.activity] +
              ' · ' +
              c.progress +
              ' / ' +
              c.required_count +
              ' today',
          ),
          progress(c.progress, c.required_count, c.title),
          txt('Ends ' + when(c.ends)),
          c.claimed
            ? pill('Claimed today')
            : c.progress >= c.required_count
              ? btn('Claim reward', () => change('campaign', 'claim', { id: c.id }, 'Mission complete'))
              : null,
        );
        if (c.seasonal) panel.classList.add('seasonal');
        panel.dataset.expires = c.ends;
        section.append(panel);
      }
    }
  }
  const [events, news] = await Promise.all(
    ['event', 'announcement'].map((k) => (available(k) ? call('board', 'list', { kind: k }) : [])),
  );
  const upcoming = events
    .filter((e) => new Date(e.starts_at) > new Date())
    .sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at))[0];
  result.append(homeSpaces(state,slug=>custom('department-'+slug)));
  const extras=grid(aiCard(),
    state.features.voice_rooms&&card(h('Talk together'),txt('Browse rooms using the speaker menu beside your profile.'),jump('community_hub')),
    news[0]&&card(label('Latest announcement'),h(news[0].title),txt(news[0].body.slice(0,140)),jump('announcement')),
    upcoming&&card(label('Next event'),h(upcoming.title),txt(when(upcoming.starts_at)),jump('event')));
  extras.classList.add('home-extras');result.append(extras);
  if(available('activity_feed')){
    const updates=await rpc('activity_feed',{topic_filter:state.member.primary_space,before_time:null,before_id:null}).catch(()=>[]);
    result.append(card(h('Happening now'),...updates.slice(0,3).map(r=>stack(label(r.topic),txt(r.title||r.body.slice(0,100)))),
     !updates.length&&txt('No recent updates in your primary Space.'),jump('activity_feed')));
  }
  if(state.features.voice_rooms){
    const live=card(h('Live voice rooms'));
    try{
      const rooms=await call('lounge','list');
      live.append(...rooms.filter(r=>r.count>0).slice(0,3).map(r=>line(txt(r.title),pill(r.count+'/'+r.capacity))),
        btn('Browse voice rooms',()=>{const m=document.querySelector('.voice-quick');if(m){m.open=true;m.querySelector('summary')?.focus()}else notify('Voice menu is loading. Try again shortly.')}));
      if(!rooms.some(r=>r.count>0))live.append(txt('No rooms are occupied right now.'));
    }catch{live.append(txt('Voice rooms are unavailable for this account.'))}
    result.append(live);
  }
  result.classList.add('home-dashboard');
  result.querySelectorAll('article:not(.feature)').forEach(n=>n.classList.add('polish-card'));
  return result;
}
function spaceLink(s) {
  const node=state.features.chat ? link(s, 'community.html#' + spaces[s]) : pill(s);
  node.replaceChildren(spaceLabel(state.spaces.find(d=>d.name===s)||{name:s}));node.classList.add('space-link');return node;
}
function departments() {
  return grid(
    ...state.spaces.map((d) => {
      const lessons = state.courses.filter((c) => c.department === d.name);
      const open = link('View lessons', '#learning');
      open.onclick = () => chooseSubject(d.name);
      const banner=state.features.workspaces && custom('department-banner-'+d.slug,512);
      if(banner){banner.className='dept-banner';banner.alt=''}
      const departmentIcon=custom('department-'+d.slug);
      const panel = card(
        banner,departmentIcon,
        label(state.member.spaces.includes(d.name) ? 'Joined' : 'Department'),
        markSpace(h(d.name),d),
        txt(d.intro),
        lessons.length && progress(lessons.filter((x) => x.certificate).length, lessons.length, d.name),
        cluster(
          lessons.length && open,
          state.features.chat && link('Discussion', 'community.html#' + d.slug),
        ),
        profile(),
      );
      spaceSurface(panel,d);if(!departmentIcon)panel.prepend(vector(d.slug));
      panel.classList.add('polish-card','space-card');
      return panel;
    }),
  );
}
async function explore() {
  const culture = state.features.shop_collections && state.features.culture_shop ? await call('culture', 'get') : null;
  return stack(
    culture && interestPanel(culture, change, state.spaces, state.features.chat, id => { focusId = id; }),
    card(h('Find people'),txt('Search for members or browse the community directory.'),link('Member directory','community.html#members'),
     form([field('people','Member name')],'Find members',p=>{query=p.people;location.hash='search'})),
    card(h('Choose your Spaces'),txt('Interests help you find discussions you enjoy.'),jump('departments')),
  );
}
function tutorial() {
  const steps = [
    ['Use the side menu to switch between Spaces. Where can you browse them?', 'departments', 'wallet'],
    ['Learning includes practice and assessments. What verifies a lesson?', 'quiz', 'profile'],
    [
      'Daily missions and blank.play can earn Bits and achievements. Which Bits count toward ranks?',
      'earned',
      'purchased',
    ],
    ['Preview cosmetics in the Bits Shop. Where do you equip them?', 'inventory', 'events'],
    [
      'Keep personal information private in discussions. What should you do with unsafe messages?',
      'report',
      'share',
    ],
  ];
  const n = state.preferences.tutorial;
  if (n >= 5) return card(h('Tour completed'), txt('Your welcome reward has been recorded.'), jump('home'));
  const [question, a, b] = steps[n];
  return card(
    label('Step ' + (n + 1) + ' / 5'),
    progress(n, 5, 'Tutorial'),
    h(question),
    cluster(
      ...(n % 2 ? [a, b] : [b, a]).map((answer) =>
        btn(answer, () => act('tutorial', { answer }, n === 4 ? 'Welcome reward earned' : 'Correct')),
      ),
    ),
  );
}
async function learning() {
  if (focusId) chooseSubject('All');
  return classroom(context());
}
import { milestones } from './challenges.js';
async function wallet() {
  let transfer;
  if (state.features.transfers) {
    const eligibility = await call('transfer', 'eligibility');
    if (eligibility.limit)
      transfer = card(
        h('Send Bits'),
        txt(
          'Daily limit ' +
            eligibility.limit +
            ' Bits. Both accounts require individual review. Transfers never count toward rank.',
        ),
        form(
          [field('username', 'Recipient username'), field('quantity', 'Whole Bits', 'number')],
          'Review transfer',
          async (p) => {
            const quote = await call('transfer', 'quote', p);
            const d = modal(
              h('Confirm transfer'),
              txt(
                'Send ' +
                  quote.quantity +
                  ' Bits to @' +
                  quote.username +
                  '? This confirmation expires after two minutes.',
              ),
              btn('Confirm transfer', async () => {
                d.close();
                await change('transfer', 'confirm', { id: quote.id }, 'Transfer recorded');
              }),
            );
          },
        ),
      );
  }
  return stack(
    grid(
      card(
        founderShopping() && pill('∞ Unlimited founder shopping'),
        label('Available balance'),
        el('strong', state.wallet.balance + ' Bits', 'stat'),
        txt(state.wallet.earned + ' lifetime qualifying Bits'),
        link('Full wallet & artwork', 'centre.html'),
      ),
      daily(),
    ),
    transfer,
    state.features.missions && (await milestones(context())),
    h('Achievements'),
    grid(
      ...Object.entries(achievements).map(([k, title]) =>
        card(
          custom('award-' + k),
          label(k),
          h(title),
          txt(state.awards[k] ? when(state.awards[k]) : 'Locked'),
        ),
      ),
    ),
    h('Rank progression'),
    grid(
      ...state.ranks.map((r) =>
        card(image(rankArt(r), 90), h(r.label), txt('Level ' + r.level + ' · ' + r.perk)),
      ),
    ),
    h('Latest transactions'),
    ...state.history.map((x) => line(stack(el('strong', x.reason), txt(when(x.created_at))), bits(x.amount))),
  );
}
const hues = { silver: '#e8ecf4', orchid: '#d7bfff', ember: '#ffb68e', ice: '#a7e7fa' };
async function fetchExtras(keys) {
  if (document.documentElement.classList.contains('lite')) return;
  const found = await loadArtwork(db, keys);
  for (const key of keys) if (!found.has(key)) art.delete(key);
  for (const [k, v] of found) art.set(k, v);
}
function rarityLabel(key) {
  const tier = state.rarities[key];
  const node = pill(tier?.label || key);
  if (tier) node.style.borderLeft = '5px solid ' + tier.color;
  return node;
}
function preview(i, artwork = art) {
  const source = cosmeticSource(i, artwork);
  const artPanel = group(
    'art ' + i.slot,
    source
      ? image(source, 100)
      : el(
          'span',
          i.slot === 'name'
            ? '@' + state.member.username
            : i.slot === 'title'
              ? '@' + state.member.username + ' · ' + i.label
              : { badge: '✦', border: '◈', theme: '◒' }[i.slot],
        ),
  );
  artPanel.querySelector('img')?.setAttribute('loading', 'lazy');
  artPanel.style.setProperty('--hue', hues[i.design]);
  return artPanel;
}
const cosmeticCategories = {
  portrait: 'Avatar', banner: 'Banner', border: 'Border', name: 'Username style',
  title: 'Title', badge: 'Badge', theme: 'Theme', ...profileCosmeticTypes,
};
const initialShopCategory = new URLSearchParams(location.search).get('shop_category');
let shopSection = initialShopCategory ? 'Decorations' : 'Featured', shopCollection = 'All';
let shopCategory = initialShopCategory || 'All';
async function catalogue() {
  const free = founderShopping();
  const inventory = page === 'inventory';
  const items = state.shop.filter((i) => inventory ? i.serial : i.available);
  const collections = state.features.shop_collections ? await call('shop_groups', 'list') : [];
  const culture = !inventory && state.features.shop_collections && state.features.culture_shop ? await call('culture', 'get') : null;
  const memberTopics = new Set((culture?.topics || [])
    .filter(t => culture.preferences.recommendations && culture.preferences.topics.includes(t.slug)).map(t => t.slug));
  const recommended = collections.filter(c => (culture?.collections[c.id]?.topics || []).some(t => memberTopics.has(t))
    && items.some(i => i.available && !i.serial && c.items.includes(i.id))).slice(0, 4);
  const collectionByItem = new Map(collections.flatMap(c => c.items.map(id => [id, c])));
  const list = grid();
  const body = stack();
  let limit = 12, active = inventory ? 'Inventory' : shopSection;
  const slot = field('category', 'Category', [
    ['All', 'All categories'],
    ...[...new Set(items.map(i => i.slot))].map(key => [key, cosmeticCategories[key] || key]),
  ]);
  if (!inventory && [...slot.lastChild.options].some(option => option.value === shopCategory))
    slot.lastChild.value = shopCategory;
  const rarity = field('rarity', 'Rarity', [
    ['All', 'All rarities'],
    ...[...new Set(items.map((i) => i.rarity))].map((k) => [k, state.rarities[k]?.label || k]),
  ]);
  const collection = field('collection', 'Collection', [
    ['All', 'All collections'],
    ...collections.filter(c => items.some(i => c.items.includes(i.id))).map(c => [c.id, c.label]),
  ]);
  if (!inventory && [...collection.lastChild.options].some(option => option.value === shopCollection))
    collection.lastChild.value = shopCollection;
  const filters = cluster(slot, rarity, collections.length && collection);
  const shopArtwork = new Map();
  const artworkKeys = shown => [...new Set(shown.flatMap(i => [i.slot, 'item-' + i.id]))];
  async function hydrate(shown, update) {
    if (document.documentElement.classList.contains('lite')) return;
    try {
      const loaded = await loadArtwork(db, artworkKeys(shown));
      for (const [key, value] of loaded) shopArtwork.set(key, value);
      update();
    } catch {
      // The built-in previews stay usable if artwork is unavailable.
    }
  }
  function fittingRoom() {
    const choices = items.filter(i => ['portrait', 'banner', 'border', 'name', 'title', 'theme', ...Object.keys(profileCosmeticTypes)].includes(i.slot));
    const controls = Object.entries(cosmeticCategories).filter(([key]) => choices.some(i => i.slot === key))
      .map(([key, caption]) => field(key, caption, [
        ['', 'Default'], ...choices.filter(i => i.slot === key).map(i => [i.id, i.label]),
      ], choices.find(i => i.slot === key && i.equipped)?.id || '', false));
    const mock = card();
    let panel, sequence = 0;
    function drawPreview() {
      const ticket = ++sequence;
      const selected = Object.fromEntries(controls.map(c => [
        c.lastChild.name, choices.find(i => i.id === c.lastChild.value),
      ]));
      const drawLook = () => {
        const portraitSource = cosmeticSource(selected.portrait, shopArtwork) || art.get(state.member.avatar);
        const cover = selected.banner && cosmeticSource(selected.banner, shopArtwork);
        const themeArt = selected.theme && cosmeticSource(selected.theme, shopArtwork);
        const themeSwatch = themeArt && image(themeArt, 72, selected.theme.label + ' swatch');
        if (themeSwatch) themeSwatch.className = 'profile-cosmetic';
        const portrait = portraitSource ? image(portraitSource, 80) : el('span', '◈');
        const name = h('@' + state.member.username);
        styleName(name, selected.name);
        mock.className = 'fit-profile';
        mock.dataset.mode = selected.theme?.design || '';
        if (selected.border) portrait.style.border = '4px solid ' + hues[selected.border.design];
        const pieces = cosmeticProfilePieces(Object.fromEntries(Object.entries(selected)
          .map(([slot, item]) => [slot, cosmeticSource(item, shopArtwork)])));
        mock.replaceChildren(...[cover && image(cover, 340), group('fit-body',
          group('profile-cosmetic-avatar', portrait, ...pieces.filter(i => i.alt === '')),
          name, selected.title && txt(selected.title.label),
          cluster(themeSwatch, ...pieces.filter(i => i.alt !== '')))].filter(Boolean));
      };
      drawLook();
      hydrate(Object.values(selected).filter(Boolean), () => {
        if (panel?.open && ticket === sequence) drawLook();
      });
    }
    if (!controls.length) {
      modal(h('Fitting room'), txt('No compatible cosmetics in this selection.'));
      return;
    }
    for (const control of controls) control.onchange = drawPreview;
    panel = modal(h('Fitting room'), txt('Preview only. Changes here do not equip or buy items.'),
      mock, cluster(...controls));
    drawPreview();
  }
  const more = btn('Show more cosmetics', () => {
    const firstNewIndex = limit;
    limit += 12;
    draw();
    body.querySelectorAll('article')[firstNewIndex]?.querySelector('button')?.focus();
  });
  const tabs = ['Featured', 'Decorations', 'Collections', 'Inventory'].map(key => {
    if (key === 'Inventory') {
      const tab = jump('inventory');
      if (inventory) tab.setAttribute('aria-current', 'page');
      return tab;
    }
    return btn(key, () => {
      shopSection = key;
      if (inventory) { location.hash = 'shop'; return; }
      active = key;
      shopCollection = collection.lastChild.value = 'All';
      reset();
      tabs.find(tab => tab.textContent === key)?.focus();
    });
  });
  function reset() {
    limit = 12;
    draw();
  }
  function collectionsView() {
    const visibleCollections = collections
      .map(c => ({ ...c, contents: items.filter(i => c.items.includes(i.id)) }))
      .filter(c => c.contents.length);
    const covers = [];
    const shown = visibleCollections.slice(0, limit).map(c => {
      const coverItem = c.contents.find(i => i.slot === 'banner') || c.contents.find(i => i.slot === 'portrait');
      const cover = group('collection-cover', el('span', '✧'));
      const meta = culture?.collections[c.id];
      if (meta) cover.style.setProperty('--collection-accent', meta.accent);
      covers.push({ cover, item: coverItem, id: c.id });
      return card(
        cover,
        h(c.label),
        meta?.rights === 'licensed' && pill('Licensed collection'),
        culture && btn('Preview artwork', () => gallery(c, db)),
        c.description && txt(c.description),
        txt(c.contents.length + (c.contents.length === 1 ? ' available item' : ' available items')),
        btn('Browse ' + c.label, () => {
          active = shopSection = 'Decorations';
          shopCategory = slot.lastChild.value = rarity.lastChild.value = 'All';
          shopCollection = collection.lastChild.value = c.id;
          reset();
          list.querySelector('button')?.focus();
        }),
      );
    });
    more.hidden = shown.length === visibleCollections.length;
    body.replaceChildren(...[
      shown.length ? grid(...shown) : txt('No collections on display. Browse Decorations for individual items.'),
      more, culture && collectionBallot(culture, change),
    ].filter(Boolean));
    function showCovers() {
      for (const { cover, item, id } of covers) {
        const source = shopArtwork.get(collectionArtKey(id, 'banner')) || cosmeticSource(item, shopArtwork);
        if (!source) continue;
        const artwork = image(source, 340);
        artwork.loading = 'lazy';
        cover.replaceChildren(artwork);
      }
    }
    showCovers();
    hydrate(covers.map(c => c.item).filter(Boolean), showCovers);
    if (culture && covers.length && !document.documentElement.classList.contains('lite')) {
      loadArtwork(db, covers.map(c => collectionArtKey(c.id, 'banner'))).then(loaded => {
        for (const [key, value] of loaded) shopArtwork.set(key, value);
        showCovers();
      }).catch(() => {});
    }
  }
  function draw() {
    tabs.slice(0, 3).forEach(tab => tab.setAttribute('aria-pressed', String(tab.textContent === active)));
    if (active === 'Collections') { collectionsView(); return; }
    body.replaceChildren(
      active === 'Featured' ? stack(
        recommended.length && card(h('Recommended for you'), cluster(...recommended.map(c =>
          btn(c.label, () => {
            active = shopSection = 'Decorations';
            shopCategory = slot.lastChild.value = rarity.lastChild.value = 'All';
            shopCollection = collection.lastChild.value = c.id;
            reset();
            list.querySelector('button')?.focus();
          })))),
        culture && link('Manage your interests', '#explore'),
        txt('The selection follows the current shop rotation.'),
      ) : filters,
      list, more,
    );
    list.replaceChildren();
    const matches = active === 'Featured'
      ? [...items].sort((a, b) => Number(b.rotation != null) - Number(a.rotation != null))
      : items.filter(i =>
          (slot.lastChild.value === 'All' || slot.lastChild.value === i.slot) &&
          (rarity.lastChild.value === 'All' || rarity.lastChild.value === i.rarity) &&
          (collection.lastChild.value === 'All' || collectionByItem.get(i.id)?.id === collection.lastChild.value),
        );
    const visible = matches.slice(0, limit);
    const previews = [];
    for (const i of visible) {
      const c = card(
        preview(i, shopArtwork),
        line(h(i.label), rarityLabel(i.rarity)),
        i.description && txt(i.description),
        txt(
          (cosmeticCategories[i.slot] || i.slot) +
            (!free && i.minimum > 1 ? ' · Requires level ' + i.minimum : '') +
            (i.supply ? ' · ' + (i.supply - i.sold) + ' of ' + i.supply + ' left' : ''),
        ),
        collectionByItem.has(i.id) && pill(collectionByItem.get(i.id).label),
        i.closes && i.available && txt('Ends ' + when(i.closes)),
      );
      if (i.serial)
        c.append(
          pill('Owned · #' + i.serial),
          btn('Preview', () => modal(h(i.label), preview(i, shopArtwork), txt(i.equipped ? 'Currently equipped' : 'In your inventory'))),
          btn(i.equipped ? 'Unequip' : 'Equip', () =>
            act(i.equipped ? 'unequip' : 'equip', { id: i.id }, 'Appearance updated'),
          ),
        );
      else {
        const canBuy =
          (!i.supply || i.sold < i.supply) &&
          (free || (state.wallet.balance >= i.price && state.wallet.earned >= (i.minimum - 1) * 100));
        c.append(
          free ? pill('Free for founder') : bits(i.price),
          btn('Preview', () => {
            const nodes = [
              preview(i, shopArtwork),
              h(i.label),
              free ? txt('Founder benefit · 0 Bits. Your balance and rank stay the same.')
                : txt('Balance after purchase: ' + (state.wallet.balance - i.price) + ' Bits'),
            ];
            if (canBuy)
              nodes.push(
                btn(
                  free ? 'Claim for free' : 'Confirm purchase · ' + i.price + ' Bits',
                  async () => {
                    $('#modal').close();
                    if (free) await change('founder', 'claim', { id: i.id }, 'Added to inventory for free');
                    else await act('buy', { id: i.id, quote: i.price }, 'Added to inventory');
                  },
                  'primary',
                ),
              );
            else nodes[2] = txt(i.supply && i.sold >= i.supply ? 'Sold out.' : 'Check the level and balance requirements.');
            modal(...nodes);
          }),
        );
      }
      c.classList.add('shop-display');
      c.append(concernButton(call, 'item', i.id, i.label));
      list.append(c);
      previews.push(c.firstElementChild);
    }
    hydrate(visible, () => previews.forEach((node, i) => {
      if (node.isConnected) node.replaceWith(preview(visible[i], shopArtwork));
    }));
    more.hidden = matches.length <= limit;
    if (!list.children.length) list.append(txt('No matching items.'));
  }
  rarity.onchange = reset;
  slot.onchange = () => {
    if (!inventory) shopCategory = slot.lastChild.value;
    reset();
  };
  collection.onchange = () => {
    if (!inventory) shopCollection = collection.lastChild.value;
    reset();
  };
  draw();
  return stack(
    group('cluster shop-tabs', ...tabs, btn('Fitting room', fittingRoom)),
    free && !inventory && pill('∞ Unlimited founder shopping · Supply limits still apply'),
    inventory && btn('Restore defaults', () => act('reset', {}, 'Defaults restored')),
    body,
  );
}

async function rankings() {
  const panels = [];
  for (const gaming of state.features.play ? [false, true] : [false]) {
    const rows = await rpc('leaders', { gaming });
    panels.push(
      card(
        h(gaming ? 'Gaming' : 'Progression'),
        txt(
          gaming
            ? 'Up to two points per UTC day. One for winning Three in a row and one for solving Switchboard.'
            : 'Lifetime qualifying Bits. Only opted-in discoverable adults appear.',
        ),
        ...rows.map((x, i) => line(el('strong', i + 1 + ' · @' + x.username), pill(x.score))),
        !rows.length && txt('No eligible entries yet.'),
      ),
    );
  }
  if (state.features.learning) {
    const rows = await rpc('weekly');
    panels.push(
      card(
        h('Weekly code challenge'),
        txt('One point per daily trace solved since Monday UTC.'),
        ...rows.map((r, i) => line(txt(i + 1 + ' · @' + r.username), pill(r.score))),
        !rows.length && txt('No eligible entries yet.'),
      ),
    );
  }
  return grid(...panels);
}
function report(post_id, member_id) {
  const description = field('details', 'Details (optional)', 'textarea', '', false);
  description.lastChild.maxLength = 460;
  const d = modal(
    h('Private report'),
    form(
      [
        field('category', 'Reason', [
          ['', 'Select a reason'],
          'Harassment',
          'Unwanted contact',
          'Unsafe image',
          'Scam or spam',
          'Impersonation',
          'Other',
        ]),
        description,
      ],
      'Send to moderators',
      async (p) => {
        d.close();
        await request(
          db
            .from('bs_reports')
            .insert({
              post_id,
              member_id,
              reason: [p.category, p.details.trim()].filter(Boolean).join(' · '),
            }),
        );
        notify('Report sent.');
      },
    ),
  );
}
function tagField(input) {
  if (!state.features.mentions) return;
  return window.mentions.attach(input, (p) => call('tags', 'find', p));
}
function inbox() {
  const list = stack();
  for (const t of state.tagged) {
    const go = link(
      t.kind === 'chat' ? 'Open channel' : 'Open discussion',
      t.kind === 'chat' ? 'community.html#' + (t.title || 'chat') + '/' + t.id : '#' + t.kind,
    );
    if (t.kind !== 'chat')
      go.onclick = () => {
        focusId = t.parent_id || t.id;
      };
    list.append(
      card(
        line(label(t.directed ? 'Selected audience · Moderated' : t.kind), txt(when(t.created_at))),
        h(t.username ? '@' + t.username : 'Community member'),
        window.mentions.render(t.body),
        cluster(
          go,
          t.username &&
            t.kind === 'chat' &&
            link('Reply to @' + t.username, go.getAttribute('href') + '/reply'),
          btn('Report', () => report(t.id)),
          btn(
            'Block',
            () =>
              confirm('Hide this member and their posts?') &&
              change('safety', 'block', { id: t.author }, 'Blocked'),
          ),
        ),
      ),
    );
  }
  if (!state.tagged.length) list.append(txt('No mentions to show.'));
  return stack(
    line(txt('Your latest 50 mentions. Only messages you can still access appear here.'), jump('settings')),
    list,
  );
}
async function board() {
  const kind = page,
    rows = await call('board', 'list', { kind }),
    list = stack(),
    view = stack();
  if (['event', 'announcement'].includes(kind)) await fetchExtras(rows.map((r) => kind + '-' + r.id));
  const mediaPosts =
    state.features.media && ['idea', 'project'].includes(kind) ? await call('media', 'posts') : [];
  const review = kind==='idea' && available('workspaces') ? await call('collab','ideas') : null;
  if (available('workspaces') && ['idea','project'].includes(kind)) view.append(card(
    h(kind==='idea'?'From idea to team':'Member showcases'),
    txt(kind==='idea'?'Describe the outcome, skills needed and a first step. Reply to offer help. Approved ideas can become formal proposals.':'Posting here does not create a private team. Use Project teams for proposals and recruitment.'),
    jump('workspaces')));
  const writable = ['idea', 'suggestion', 'project'].includes(kind);
  const action = (a, p, message) => change('board', a, p, message);
  if (writable) {
    const fields = [
      field('title', 'Title'),
      field('topic', 'Category', ['General', ...Object.keys(spaces), 'Collaboration', 'Help', 'Resources', 'Learning circles']),
      field('body', 'Description', 'textarea'),
    ];
    const tags = tagField(fields[2].lastChild);
    if (tags) fields.push(tags.row);
    if (kind === 'project') {
      const privacy = field(
        'restricted',
        'Keep private to me and moderators. Tags will not notify anyone.',
        'checkbox',
      );
      if (tags)
        privacy.onchange = () => {
          tags.close();
          tags.row.hidden = privacy.lastChild.checked;
        };
      fields.push(privacy);
    }
    if (kind === 'idea' && state.features.project) {
      const projects = await call('board', 'list', { kind: 'project' });
      fields.push(
        field(
          'related_project',
          'Related project',
          [
            ['', 'None'],
            ...projects.filter((x) => !x.restricted && !x.parent_id).map((x) => [x.id, x.title]),
          ],
          '',
          false,
        ),
      );
    }
    view.append(
      details(
        'Publish ' + { idea: 'an idea', suggestion: 'a suggestion', project: 'a project' }[kind],
        form(fields, 'Publish', (p) => action('write', { ...p, kind }, 'Published')),
      ),
    );
  }
  const filter = field('topic', 'Category', ['All', ...new Set(rows.map((x) => x.topic))]),
    sort = field(
      'sort',
      'Show',
      kind === 'event' ? ['Upcoming', 'All', 'Attending'] : ['Recent', 'Trending', 'Bookmarked'],
    );
  if (writable) view.append(cluster(filter, sort));
  if (kind === 'event') view.append(sort);
  if (kind === 'announcement') view.append(link('Public roadmap', 'updates.html'));
  function entry(x) {
    const mine = x.mine || [];
    const author = x.username ? '@' + x.username : 'Community member';
    const c = card(
      custom(kind + '-' + x.id) || custom(kind),
      line(txt(author), txt(when(x.created_at))),
      !x.parent_id && h(x.title),
      x.starts_at && label(when(x.starts_at)),
      state.features.mentions ? window.mentions.render(x.body) : txt(x.body),
    );
    c.id = 'result-' + x.id;
    if (x.restricted) c.append(pill('Private'));
    if (x.related_project) {
      const project = link('Related project', '#project');
      project.onclick = () => {
        focusId = x.related_project;
      };
      c.append(project);
    }
    const actions = cluster(btn('Report', () => report(x.id)));
    if (x.author !== user)
      actions.append(
        btn(
          'Block',
          () =>
            confirm('Hide this member and their posts?') &&
            change('safety', 'block', { id: x.author }, 'Member blocked'),
        ),
      );
    if (x.username) actions.prepend(btn('Profile', () => memberProfile(x.author)));
    if (!x.parent_id) {
      const react = (type, off, on) =>
        btn(mine.includes(type) ? on : off, () =>
          action('react', { id: x.id, reaction: type, on: !mine.includes(type) }, 'Updated'),
        );
      if (writable) actions.prepend(pill(x.topic), react('bookmark', 'Bookmark', 'Saved ✓'));
      if (['idea', 'suggestion'].includes(kind))
        actions.prepend(
          x.author === user
            ? pill(x.votes + ' votes')
            : react('vote', 'Vote · ' + x.votes, 'Voted · ' + x.votes),
        );
      if (kind === 'event' && Date.parse(x.starts_at) > Date.now())
        actions.prepend(react('attend', 'Attend', 'Cancel RSVP'));
      if (review) {
        const status=review[x.id]||'Submitted';
        c.append(pill(status));
        if (status!=='Converted' && ['founder','administrator'].includes(state.role))
          c.append(details('Review idea',form([field('status','Stage',['Under discussion','Under review','Approved','Archived','Declined'],review[x.id])],
            'Update stage',p=>change('collab','review_idea',{id:x.id,...p},'Idea reviewed'))));
      }
      if (kind === 'suggestion') {
        c.append(pill(x.stage));
        if (['administrator', 'founder'].includes(state.role))
          c.append(
            form(
              [
                field(
                  'stage',
                  'Status',
                  ['Submitted', 'Under review', 'Planned', 'In development', 'Completed', 'Declined'],
                  x.stage,
                ),
              ],
              'Update status',
              (p) => action('stage', { id: x.id, ...p }, 'Status updated'),
            ),
          );
      }
    }
    if (state.features.media && !x.parent_id && ['idea', 'project'].includes(kind)) {
      if (mediaPosts.includes(x.id)) c.append(loadMedia(context(), 'post', { post: x.id }));
      if (x.author === user) c.append(submitMedia(context(), 'post', x.id));
    }
    if (
      kind === 'event' &&
      state.features.competitions &&
      ['administrator', 'founder'].includes(state.role) &&
      Date.parse(x.starts_at) < Date.now()
    ) {
      c.append(
        details(
          'Record verified result',
          form(
            [
              field('winner', 'Registered winner UUID'),
              field('evidence', 'Verification evidence', 'textarea'),
            ],
            'Award ' + rewards().competition + ' Bits',
            async (p) => {
              if (confirm('Verify this single winner for ' + x.title + '?')) {
                await rpc('competition', { ...p, event_id: x.id });
                notify('Competition result recorded.');
              }
            },
          ),
        ),
      );
    }
    c.append(actions);
    if (writable && !x.parent_id) {
      const replies = rows.filter((r) => r.parent_id === x.id).reverse();
      const reply = form(
        [field('body', 'Constructive feedback or collaboration request', 'textarea')],
        'Reply',
        (p) => action('write', { ...p, id: x.id }, 'Reply posted'),
      );
      const thread = details(replies.length + ' replies · Join discussion', ...replies.map(entry), reply);
      if (state.features.mentions && !x.restricted) {
        const picker = tagField(reply.elements.body);
        if (x.username && x.author !== user)
          actions.append(
            btn('Reply to @' + x.username, () => {
              thread.open = true;
              picker.insert(x.username);
            }),
          );
      }
      c.append(thread);
    }
    return c;
  }
  function draw() {
    const choice = sort.lastChild.value,
      topic = filter.lastChild.value;
    const selected = rows.filter(
      (x) =>
        !x.parent_id &&
        (topic === 'All' || topic === x.topic) &&
        (choice !== 'Bookmarked' || x.mine?.includes('bookmark')) &&
        (choice !== 'Upcoming' || Date.parse(x.starts_at) > Date.now()) &&
        (choice !== 'Attending' || x.mine?.includes('attend')),
    );
    if (choice === 'Trending') selected.sort((a, b) => b.votes - a.votes);
    if (choice === 'Upcoming') selected.sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at));
    list.replaceChildren(...selected.map(entry));
    if (!selected.length) list.append(txt('No matching posts yet.'));
  }
  sort.onchange = filter.onchange = draw;
  draw();
  view.append(list);
  return view;
}
async function settings() {
  const p = state.preferences,
    v = appearance.value;
  const display = form(
    [
      field(
        'theme',
        'Theme',
        ['system', 'dark', 'light', 'amoled', 'code', 'gaming', 'robotics', 'ai'],
        v.theme,
      ),
      field('size', 'Text size', ['100', '110', '125', '150'], v.size),
      field(
        'lightweight',
        'Lightweight mode' + (appearance.recommended ? ' · recommended' : ''),
        ['auto', 'on', 'off'],
        v.lightweight,
      ),
      field('motion', 'Reduce motion', 'checkbox', v.motion),
      field('contrast', 'High contrast', 'checkbox', v.contrast),
      field('sound', 'Enable interface sounds', 'checkbox', v.sound),
      field('voiceSounds', 'Enable call sounds', 'checkbox', v.voiceSounds),
      field('volume', 'Sound volume', 'range', v.volume),
    ],
    'Save appearance',
    (data) => {
      appearance.save(data);
      appearance.chime(520);
      notify('Display preferences saved on this device.');
    },
  );
  display.elements.theme.onchange = (e) => appearance.apply({ ...v, theme: e.target.value });
  dispose = () => {
    appearance.apply();
    const equipped = state.equipped.find((i) => i.slot === 'theme');
    if (equipped) document.documentElement.dataset.mode = equipped.design;
  };
  const prefs = form(
    [
      field(
        'home',
        'Open after sign-in',
        Object.entries(pages).filter(
          ([k]) => ['home', 'learning', 'play', 'idea', 'shop', 'departments'].includes(k) && available(k),
        ),
        p.home.replace('ideas', 'idea'),
      ),
      field('goal', 'Learning goal', 'text', p.goal, false),
      field(
        'difficulty',
        'Daily mission',
        [
          ['1', 'Easy'],
          ['2', 'Medium'],
          ['3', 'Hard'],
        ],
        p.difficulty,
      ),
      field('alerts', 'Notifications', 'checkbox', p.alerts),
      field('ranking', 'Show on leaderboards', 'checkbox', p.ranking),
    ],
    'Save member settings',
    (data) => act('preferences', { ...data, home: data.home === 'idea' ? 'ideas' : data.home }, 'Saved'),
  );
  prefs.elements.ranking.disabled = !state.adult;
  return stack(
    cluster(available('suggestion')&&jump('suggestion'),jump('safety'),jump('tutorial'),state.role&&jump('admin')),
    grid(
      card(
        h('Appearance'),
        txt('Theme changes preview immediately. Unequip shop themes in Inventory to keep your base theme.'),
        display,
      ),
      card(
        h('My account'),
        profile(),
        state.role==='founder'&&link('Control Center','control-center.html'),
        prefs,
        txt(
          'Ranking requires a discoverable adult account. Activity details and online status stay private.',
        ),
        jump('safety'),
        btn('Sign out',()=>signOut('local')),
        btn('Sign out everywhere',()=>signOut('global')),
      ),
    ),
    card(
      h('Member profile'),
      btn('Preview my profile', () => memberProfile(user)),
      form(
        [
          field('skills', 'Skills', 'text', p.skills, false),
          ...(state.adult
            ? [
                field(
                  'share_activity',
                  'Show achievements, level, projects, wins and certificates on my discoverable profile',
                  'checkbox',
                  p.share_activity,
                ),
              ]
            : []),
        ],
        'Save profile options',
        async (data) => {
          await rpc('profile_options', { skills: data.skills, share_activity: !!data.share_activity });
          await refresh('Profile options saved');
          await render();
        },
      ),
    ),
    state.features.mentions &&
      card(
        h('Tagging and audience'),
        txt(
          'Channel mentions are visible to everyone with access. Up to five people can be tagged. Private profiles do not receive tags.',
        ),
        form(
          [
            field('mentions', 'Receive @mentions', 'checkbox', p.mentions),
            ...(state.adult && state.member.discoverable && state.features.directed
              ? [field('directed', 'Allow text messages for selected adults', 'checkbox', p.directed)]
              : []),
          ],
          'Save tagging preferences',
          (data) =>
            change(
              'tags',
              'settings',
              { ...data, directed: !!data.directed && data.mentions },
              'Tagging preferences saved',
            ),
        ),
        txt(
          'Selected messages require discoverable adult accounts and opt-in from every participant. Moderators can review them. You can block and report senders.',
        ),
      ),
    state.features.media && (await myMedia(context())),
    card(
      h('Blocked accounts'),
      ...state.blocked.map((id) =>
        line(
          txt('Member · ' + id.slice(-8)),
          btn('Unblock', () => change('safety', 'unblock', { id }, 'Unblocked')),
        ),
      ),
      !state.blocked.length && txt('No blocked accounts.'),
    ),
  );
}
async function safety() {
  const cases = await call('safety', 'mine');
  return stack(
    link('Read community rules', 'guidelines.html'),
    state && (await myReports(call)),
    ...cases.map((c) =>
      card(
        line(h(c.kind), pill(c.closed ? 'Reviewed' : c.appeal ? 'Under review' : 'Recorded')),
        txt(when(c.created_at) + ' · ' + c.id),
        txt(c.reason),
        c.until_at && txt('Until ' + when(c.until_at)),
        c.appeal && txt(c.appeal),
        c.response && txt(c.response),
        !c.closed &&
          !c.appeal &&
          c.kind !== 'deletion' &&
          form([field('reason', 'Explain your appeal', 'textarea')], 'Submit private appeal', async (p) => {
            await call('safety', 'appeal', { ...p, id: c.id });
            await render();
          }),
      ),
    ),
    btn('Request account deletion', async () => {
      if (confirm('Send a private deletion request for review?')) {
        await call('safety', 'delete');
        await render();
      }
    }),
  );
}
async function memberProfile(subject) {
  const {openProfile}=await import('./profile-card.js?v=craft2');
  return openProfile({db,rpc,call,state,user,voice,report,change,context,hues,achievements},subject);
}
async function results() {
  if (!query) return txt('Enter two or more characters in the search bar.');
  const shortcuts=Object.entries(pages).filter(([key,title])=>available(key)&&(title+' '+({learning:'resources tutorials courses',create:'build collaboration',workspaces:'teams projects',settings:'preferences feedback',alerts:'notifications mentions',play:'games entertainment music',shop:'cosmetics collections'}[key]||'')).toLowerCase().includes(query.toLowerCase())).map(([key,title])=>link(title,route(key)));
  if(state.features.chat)shortcuts.push(...state.spaces.filter(d=>(d.name+' '+d.intro).toLowerCase().includes(query.toLowerCase())).map(d=>link(d.name,'community.html#'+d.slug)));
  if(available('play')&&['chess','word','snake','knockout','sudoku','pairs','colour','emoji','truth','impostor'].some(g=>query.toLowerCase().includes(g)))shortcuts.push(link('Find this game in blank.play','#play'));
  const rows = await rpc('lookup', { term: query }),
    filter = field('type', 'Filter', ['All', 'member', 'course', 'project', 'idea', 'suggestion']),
    list = stack();
  function draw() {
    const selected = rows.filter(
      (r) => filter.lastChild.value === 'All' || filter.lastChild.value === r.kind,
    );
    list.replaceChildren(
      ...selected.map((r) => {
        if (r.kind === 'member')
          return line(
            label(r.kind),
            btn('@' + r.title, () => memberProfile(r.id)),
          );
        const a = link(r.title, route(r.kind === 'course' ? 'learning' : r.kind));
        a.onclick = () => {
          focusId = r.id;
        };
        return line(label(r.kind), a);
      }),
    );
    if (!selected.length) list.append(txt('No visible matches.'));
  }
  filter.onchange = draw;
  draw();
  return stack(cluster(...shortcuts),line(h('Results for “' + query + '”'), filter), list);
}
async function radio() {
  const tracks = await rpc('radio');
  await fetchExtras(tracks.map((t) => 'track-' + t.id));
  return stack(
    txt('Approved audio · Playback continues inside the dashboard.'),
    ...tracks.map((t) =>
      card(
        custom('track-' + t.id) || custom('radio'),
        h(t.title),
        txt(t.artist),
        btn('Play', async () => {
          const { signedUrl } = await request(db.storage.from('bs-radio').createSignedUrl(t.path, 1800));
          stopPlayer();
          const audio = new Audio(signedUrl);
          audio.controls = true;
          stopPlayer = () => {
            audio.pause();
            audio.removeAttribute('src');
            $('#player').replaceChildren();
          };
          $('#player').replaceChildren(line(txt(t.title + ' · ' + t.artist), audio, btn('Stop', stopPlayer)));
          await audio.play();
        }),
      ),
    ),
    !tracks.length && txt('No active programmes.'),
  );
}
async function alerts() {
  const approvals=state.role==='founder'?await approvalInbox(db):null;
  return stack(approvals,
    state.features.mentions&&jump('mentions'),
    state.preferences.alerts
      ? btn('Mark all as read', () => act('seen', {}, 'Notifications read'))
      : jump('settings'),
    ...state.notices.map((n) => card(h(n.message), txt(when(n.stamp)), n.tag && jump('mentions'),
      /^(?:#workspaces\/[a-f0-9-]{36}(?:\/(?:task|team)\/[a-f0-9-]{36})?|#messages\/[a-f0-9-]{36})$/.test(n.href||'')&&link(n.label||'Review proposal',n.href))),
    !state.notices.length && txt('No notifications.'),
  );
}
function context() {
  return {
    state,
    report, focus: id => { focusId = id; },
    custom,
    fetchExtras,
    db,
    rpc,
    call,
    change,
    request,
    refresh,
    render,
    dispose: (callback) => {
      dispose = callback;
    },
  };
}
function sectionTabs(){
 const section=sectionOf(page);
 if(!section)return null;
 const tabs=el('nav','','section-tabs');tabs.setAttribute('aria-label',pages[section]+' sections');
 const labels={community_hub:'Overview',create:'Discover',workspaces:'Project teams',project:'Showcases',learning:'Resources',explore:'Find people',wallet:'Rewards',home:'Overview'};
 for(const key of groups[section].filter(available)){
  const a=link(labels[key]||pages[key],route(key),'');
  if(page===key)a.setAttribute('aria-current','page');
  tabs.append(a);
 }
 return tabs;
}
function guide(){
 return details('New here? Start with one thing',
  grid(card(h('Meet people'),txt('Choose a Space and join a discussion.'),jump('departments')),
   card(h('Build something'),txt('Share an idea or find a team that welcomes beginners.'),jump('create')),
   card(h('Have fun'),txt('Play a game or listen together.'),jump('play'))));
}
function createHub(){
 return stack(pythonShortcuts(),txt('Find teammates, share ideas and build at your own pace.'),guide(),
  grid(...[['workspaces','Find a team','Browse recruiting projects and open your private workspace.'],
   ['idea','Share an idea','Describe something you would like to make.'],
   ['learning','Learn together','Find practical resources and exercises.'],
   ['project','Explore showcases','See work shared by the community.']].filter(([key])=>available(key)).map(([key,title,body])=>card(h(title),txt(body),jump(key)))));
}
function communityHub(){
 const shortcuts=cluster(state.features.chat&&link('General chat','community.html#chat','btn primary'),state.features.voice_rooms&&link('Voice rooms','community.html#rooms','btn'),state.features.direct_messages&&link('Messages','#messages','btn'),state.features.chat&&link('Code Showcase','community.html#showcase','btn'));shortcuts.classList.add('community-shortcuts');shortcuts.setAttribute('aria-label','Community shortcuts');
 return stack(shortcuts,available('my_projects')&&jump('my_projects'),txt('Find your people and catch up with your Spaces.'),
  state.features.chat&&card(h('Discussions'),link('General chat','community.html#chat','btn primary'),cluster(...state.member.spaces.map(spaceLink))),
  grid(...[['activity_feed','Catch up','See recent ideas, projects and announcements.'],['departments','Find a Space','Discover departments that match your interests.'],['event','Get together','Find upcoming events.'],['explore','Find people','Discover members through their shared interests.']]
   .filter(([key])=>available(key)).map(([key,title,body])=>card(h(title),txt(body),jump(key)))),
  state.features.voice_rooms&&card(h('Voice rooms'),txt('Browse rooms and choose when to join. You will not join automatically.'),link('Browse voice rooms','community.html#rooms','btn primary'),btn('Open voice menu',()=>{const m=document.querySelector('.voice-quick');if(m){m.open=true;m.querySelector('summary')?.focus()}else notify('Voice rooms are still loading. Try again shortly.')})),
  cluster(available('suggestion')&&jump('suggestion'),jump('settings')));
}
function projectUnread(p){
 const dot=pill('●');dot.dataset.projectUnread=p.id;dot.hidden=!p.unread;
 dot.className='project-unread';dot.setAttribute('aria-label','Unread project chat');return dot;
}
async function myProjects(){
 const joined=await rpc('my_projects');
 return stack(pythonShortcuts(),txt('Your joined workspaces'),...joined.map(p=>{const panel=card(line(h(p.name),projectUnread(p)),cluster(link('Open Board','#workspaces/'+p.id+'/board','btn primary'),state.features.chat&&link('Chat','#workspaces/'+p.id+'/chat'),link('Discussions','#workspaces/'+p.id+'/discussions')));panel.classList.add('polish-card','project-card');return panel}),
  !joined.length&&txt('You have no joined workspaces.'),available('workspaces')&&link('Discover projects','#workspaces'));
}
const views = {
  messages:()=>import('./messages.js?v=polish1').then(m=>m.messages(context())),
  my_projects:myProjects,
  create:createHub,community_hub:communityHub,
  workspaces: async () => (await import('./collaboration.js?v=facts1')).directory(context(),location.hash.split('/')[1]),
  activity_feed: async () => (await import('./collaboration.js?v=facts1')).feed(context()),
  home,
  explore,
  departments,
  learning,
  shop: catalogue,
  inventory: catalogue,
  wallet,
  tutorial,
  rankings,
  settings,
  safety,
  search: results,
  alerts,
  mentions: inbox,
  radio,
  voice: () => voice.open(),
  admin: async () => (await import('./management.js?v=control-entry1')).management(context()),
  play: async () => (await import('./play.js?v=knockout-solo1')).play(context()),
};
// Only timer-driven presentation changes are local. The server decides eligibility.
function watchCampaigns() {
  let timer;
  const sync = () => {
    clearTimeout(timer);
    let next = Infinity;
    for (const node of main.querySelectorAll('[data-expires]')) {
      const left = Date.parse(node.dataset.expires) - Date.now();
      if (left <= 0) node.remove();
      else next = Math.min(next, left);
    }
    if (Number.isFinite(next)) timer = setTimeout(sync, Math.min(next, 2147483647));
  };
  sync();
  document.addEventListener('visibilitychange', sync);
  dispose = () => {
    clearTimeout(timer);
    document.removeEventListener('visibilitychange', sync);
  };
}
async function render() {
  for(const d of main.querySelectorAll('details[data-home-panel]')){
    if(d.open)homeDetails.add(d.dataset.homePanel);else homeDetails.delete(d.dataset.homePanel);
  }
  const ticket = ++revision;
  dispose();
  dispose = () => {};
  toggleMenu(false);
  page = location.hash.slice(1) || 'home';
  if (page.startsWith('workspaces/')) page='workspaces';
  if (page.startsWith('messages/')) page='messages';
  if (page === 'main') page = livePage || 'home';
  if (!state) {
    page = 'safety';
    search.hidden = true;
  } else {
    if (!available(page) || page === 'community') page = 'home';
    navigation();
  }
  livePage = page;main.dataset.view=page;
  const title =
    page === 'home' ? 'Welcome, ' + (state.member.display_name || state.member.username) + '.' : pages[page];
  document.title = pages[page] + ' · blank.space';

  main.replaceChildren(
    label(
      page === 'home'
        ? new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })
        : 'blank.space / ' + pages[page],
    ),
    el('h1', title),
    state&&sectionTabs(),
  );
  const loading = el('span', 'Loading ' + pages[page] + '…', 'scene-loader');
  loading.setAttribute('role', 'status');
  main.append(loading);
  try {
    if(state){
      state.joinedProjects=available('my_projects')?await rpc('my_projects').catch(()=>[]):[];
      if(ticket!==revision)return;
      navigation();
    }
    if(state && page==='alerts'){
      await refresh();
      if(ticket!==revision)return;
    }
    if (state?.features.mentions && page==='mentions') {
      const [, rarities] = await Promise.all([
        updateMentions(state),
        state.features.shop || state.role === 'founder' ? call('collection', 'rarities') : {},
      ]);
      state.rarities = rarities;
      if (ticket !== revision) return;
      navigation();
    }
    const extras = {
      wallet: Object.keys(achievements).map((k) => 'award-' + k),
      departments: Object.values(spaces).flatMap(k=>['department-'+k,...(state.features.workspaces?['department-banner-'+k]:[])]),
      play: ['three', 'chess', 'stack', 'switchboard', 'pairs', 'words', 'tiles', 'signal', 'sudoku', 'merge', 'activity-knockout'],
      radio: ['radio'],
      event: ['event'],
      announcement: ['announcement'],
      learning: ['lesson', ...(state?.courses || []).map((c) => 'lesson-' + c.id)],
    };
    if (state && extras[page] && !document.documentElement.classList.contains('lite')) {
      await fetchExtras(extras[page]);
      if (ticket !== revision) return;
    }
    const result = await (views[page] || board)();
    if (ticket !== revision) return;
    loading.replaceWith(result);
    if(result.mountWorkspace) dispose=result.mountWorkspace();
    if(result.mountInbox)dispose=result.mountInbox();
    if (page === 'home') watchCampaigns();
    main.focus({ preventScroll: true });
    window.scrollTo(0, 0);
    if (focusId) {
      document.getElementById('result-' + focusId)?.scrollIntoView({ block: 'center' });
      focusId = '';
    }
  } catch (error) {
    if (ticket === revision)
      loading.replaceWith(card(txt(error.publicMessage || 'Page unavailable.'), btn('Retry', render)));
  }
}
async function start() {
  const config = window.blankSpaceSupabase;
  db = window.supabase.createClient(config.url, config.publishableKey);
  const { session } = await request(db.auth.getSession());
  if (!session) {
    main.replaceChildren(card(h('Sign in to continue'), link('Join or sign in', 'index.html#join')));
    return;
  }
  user = session.user.id;
  const {signedInDestination}=await import('./operator-entry.js?v=1');
  if(await signedInDestination(db,'')==='control-center.html'){
    location.replace('control-center.html');
    return;
  }
  db.auth.onAuthStateChange((event, next) => {
    if (next?.user.id !== user) location.reload();
  });
  const member = await request(db.from('bs_members').select('suspended,username,display_name,spaces,primary_space').eq('id', user).maybeSingle());
  if (!member) {
    location.replace('profile.html');
    return;
  }
  // Use the original member hub only for a confirmed pre-feature-flags schema.
  const support=await db.from('bs_features').select('kind,enabled');
  if(['PGRST205','42P01'].includes(support.error?.code)){
    if(member.suspended){
      search.hidden=true;
      main.replaceChildren(card(h('Membership suspended'),link('Contact a moderator','guidelines.html'),profile()));
      return;
    }
    const {openPilot}=await import('./pilot.js');
    return openPilot(member,{toggleMenu});
  }
  if(support.error)throw new Error('Unable to verify site features');
  if (!member.suspended) {
    await refresh();
    if (state.features.voice_rooms && state.features.chat) {
      import('./lounge.js?v=call4').then(module=>module.mountRooms(db)).catch(()=>notify('Voice menu unavailable.'));
    }
    window.addEventListener('storage',event=>{
      if (event.key==='bs-profile-change') refresh().catch(()=>notify('Refresh to see profile changes.'));
    });
    if (state.adult && state.features.voice_private) {
      const {voiceController}=await import('./voice.js?v=call4');
      voice=voiceController({db,call,root:$('#voice-panel'),user,direct:true});
    }
    art = await loadArtwork(db, [
      'logo',
      'bits',
      state.member.avatar,
      ...state.ranks.map((r) => r.slot),
      'portrait','banner',
      ...state.equipped.filter((i) => ['portrait','banner'].includes(i.slot)).map((i) => 'item-' + i.id),
    ]);
    if (state.features.media) {
      const avatar = await call('media', 'show', { slot: 'avatar', id: user });
      if (avatar) art.set(state.member.avatar, 'data:image/png;base64,' + avatar.png);
    }
    if (art.has('logo')) $('.wordmark img').src = art.get('logo');
    if (location.search === '?start') {
      const key = state.preferences.home.replace('ideas', 'idea');
      history.replaceState(null, '', 'dashboard.html#' + (available(key) ? key : 'home'));
    }
  } else {
    $('#identity').append(profile());
    main.before(link('Return to profile', 'profile.html'));
  }
  search.onsubmit = (e) => {
    e.preventDefault();
    const input = search.querySelector('input');
    const term = input.value.trim();
    if (term.length < 2) {
      input.focus();
      notify('Enter two or more characters to search.');
      return;
    }
    query = term;
    if (page === 'search') render();
    else location.hash = 'search';
  };
  window.addEventListener('hashchange', render);
  await render();
}
start().catch(() =>
  main.replaceChildren(
    card(
      h('Dashboard unavailable'),
      txt('Check your connection, email verification and database setup.'),
      link('My profile', 'profile.html'),
      link('Community', 'community.html'),
    ),
  ),
);
