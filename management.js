import { cultureAdmin } from './culture-shop.js';
import { concernsQueue } from './concerns.js';
import { studioTools } from './learning.js?v=workspace1';
import { beatsAdmin } from './beats-admin.js?v=guest1';
import { reviewMedia } from './media.js';
import {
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
  notify,
  btn,
  field,
  form,
  modal,
  details,
  when,
} from './ui.js';
export async function management(ctx) {
  const { state, call, change, request, db } = ctx;
  const role = state.role,
    founder = role === 'founder',
    admin = founder || role === 'administrator';
  const root = stack(label(role), link('Community & members', 'community.html#admin'));
  if(founder)root.append(link('Control Center','control-center.html'));
  if(['founder','administrator','moderator','community moderator'].includes(role)&&state.adult)root.append(await (await import('./talia.js?v=auto2')).publicAIModeration(ctx));
  if(admin && state.features.workspaces && state.features.project)
    root.append(card(h('Project review'),txt('Manage proposal permissions under Skills, availability & permissions. Choose Review to approve teams and launches.'),cluster(link('Manage teams','#workspaces'),state.features.idea&&link('Review ideas','#idea'))));
  root.append(await studioTools(ctx));
  if(founder&&state.features.direct_messages)root.append(await (await import('./messages.js')).dmSafety(ctx));
  if (founder) {
    const music = await beatsAdmin(ctx);
    if (music) root.append(music);
    const {data:exhibitions} = await db.rpc('bs_guest_publish',{action:'exhibitions',p:{}});
    if (Array.isArray(exhibitions)) root.append(details('Public exhibitions',
      txt('Feature a project or announcement publicly before selecting it for the exhibition gallery.'),
      ...exhibitions.map(post=>form([
        field('enabled',post.title,'checkbox',post.guest_exhibition),
      ], 'Save exhibition', p=>change('guest_publish','exhibition',{id:post.id,enabled:p.enabled},'Exhibition saved'))),
    ));
  }
  const manage = (action, p) => change('manage', action, p, 'Change saved');
  const safety = (action, id) => {
    const reason = prompt('Reason for this action (3–500 characters)')?.trim();
    if (reason) return change('safety', action, { id, reason, hours: 24 }, 'Decision recorded');
  };
  if (admin && Object.hasOwn(state.features,'voice_private')) {
    const voice = await call('voice','admin');
    const roomForm = (room={}) => form([
      field('title','Voice room name','text',room.title),
      field('visibility','Access',[['public','Public'],['department','Department'],['invitation','Invitation only']],room.visibility),
      field('department','Department for department rooms',[['','None'],...state.spaces.map(s=>[s.slug,s.name])],room.department||'',false),
      field('capacity','Participant limit (2–8)','number',room.capacity||8),
    ],room.id?'Save room':'Create room',p=>change('voice','room_save',{
      ...p,id:room.id,department:p.visibility==='department'?p.department:'',
    },'Voice room saved'));

    root.append(details('Voice management',
      txt(voice.enabled ? 'Private calling enabled' : 'Private calling disabled'),
      txt(voice.active+' accepted calls in progress · '+voice.daily+' accepted today'),
      voice.limits.warning_calls > 0 && voice.daily >= voice.limits.warning_calls && txt('Voice is approaching its daily reservation limit.'),
      founder && form([
        field('concurrent','Concurrent calls (0–8)','number',voice.limits.concurrent),
        field('daily','Daily accepted calls (0–48)','number',voice.limits.daily_calls),
        field('warning','Warn at this many calls','number',voice.limits.warning_calls),
      ],'Save voice limits',p=>change('voice','limits',p,'Voice limits saved')),
      founder && link('Voice feature switch','centre.html'),
      details('Voice rooms',
        txt('Public rooms appear in Community when voice_rooms is on. The direct audio pilot allows up to four adults. Other room types stay private drafts.'),
        roomForm(), ...voice.rooms.map(room=>details(room.title,roomForm(room),
          btn('Archive room',()=>change('voice','room_archive',{id:room.id},'Room archived'))))),
      ...voice.reports.map(r=>card(h('@'+r.member),txt(r.reason),txt('Report by @'+r.reporter),
        form([field('hours','Restriction hours','number',24),field('reason','Reason for restriction')],
          'Restrict voice',p=>change('voice','restrict',{...p,id:r.subject},'Voice access restricted')),
        btn('Resolve report',()=>change('voice','resolve',{id:r.id},'Voice report resolved')))),
      btn('Remove expired call history',()=>change('voice','prune',{},'Old call history pruned')),
    ));
  }
  const schedule = () => [
    field('starts', 'Publish from · local time', 'datetime-local', '', false),
    field('ends', 'End · optional', 'datetime-local', '', false),
  ];
  function dates(p) {
    for (const k of ['starts', 'ends', 'event']) if (p[k]) p[k] = new Date(p[k]).toISOString();
    return p;
  }
  function review(action, p) {
    const panel = modal(
      h('Review before saving'),
      ...Object.entries(p)
        .filter(([, v]) => v !== '')
        .map(([k, v]) => line(label(k), txt(String(v)))),
      btn(
        'Confirm',
        async () => {
          panel.close();
          await manage(action, p);
        },
        'primary',
      ),
    );
  }
  if (admin || role === 'moderator') {
    root.append(await concernsQueue(ctx));
    const reports = await call('safety', 'reports'),
      cases = await call('safety', 'queue');
    root.append(
      details(
        'Reports · ' + reports.length,
        ...reports.map((r) =>
          card(
            h('@' + r.username),
            txt(r.reason),
            txt(r.body),
            cluster(
              btn('Mute 24 hours', () => safety('mute', r.member)),
              r.post && btn('Remove', () => safety('remove', r.post)),
              btn('Resolve', () => safety('resolve', r.id)),
            ),
          ),
        ),
      ),
      details(
        'Cases and appeals · ' + cases.length,
        txt(
          'Review and apply any separate restoration or account action before closing the case. Closing a mute lifts it.',
        ),
        ...cases.map((c) =>
          card(
            h(c.kind),
            txt(c.member),
            txt(c.reason),
            txt(c.appeal || 'No appeal submitted'),
            btn('Respond and close', () => safety('respond', c.id)),
          ),
        ),
      ),
    );
  }
  if (admin || ['designer', 'organizer'].includes(role)) {
    const publish = form(
      [
        field(
          'kind',
          'Publication',
          admin
            ? ['announcement', 'event', 'project']
            : role === 'organizer'
              ? ['event']
              : ['announcement', 'project'],
        ),
        field('title', 'Title'),
        field('body', 'Body', 'textarea'),
        field('event', 'Event time', 'datetime-local', '', false),
        ...schedule(),
        ...(admin ? [field('featured', 'Publish this text publicly on the landing page', 'checkbox')] : []),
      ],
      'Preview publication',
      (p) => review('publish', dates(p)),
    );
    const update = () => {
      const on = publish.elements.kind.value === 'event';
      publish.elements.event.parentElement.hidden = !on;
      publish.elements.event.required = on;
    };
    publish.elements.kind.onchange = update;
    update();
    root.append(details('Schedule a publication', publish));
  }
  if (state.features.learning && (admin || ['instructor', 'department leader'].includes(role)))
    root.append(
      details(
        'Create a lesson',
        form(
          [
            field(
              'department',
              'Department',
              state.spaces
                .filter((x) => role !== 'department leader' || x.name === state.assignment)
                .map((x) => x.name),
            ),
            field('title', 'Title'),
            field('content', 'Lesson and exercise', 'textarea'),
            field('question', 'Assessment question'),
            field('answer', 'Accepted short answer'),
            schedule()[0],
          ],
          'Preview lesson',
          (p) => review('lesson', dates(p)),
        ),
      ),
    );
  if (admin && state.features.media) {
    root.append(await reviewMedia(ctx));
    const approved = await call('media', 'approved');
    root.append(
      details(
        'Approved images',
        ...approved.map((x) =>
          line(
            txt([x.caption, x.id, x.slot, x.owner].join(' · ')),
            btn(
              'Remove image',
              () => confirm('Remove this image?') && change('media', 'remove', { id: x.id }, 'Removed'),
            ),
          ),
        ),
      ),
    );
  }
  if (!founder) return root;
  root.append(
    details(
      'Create a milestone',
      txt('Counts qualifying rewards from the start time. Leave the start blank to count from now.'),
      form(
        [
          field('title', 'Name'),
          field('category', 'Activity', [
            'daily',
            'lesson',
            'practice',
            'game',
            'puzzle',
            'mission',
            'streak',
            'competition',
          ]),
          field('target', 'Number required', 'number', 3),
          field('bonus', 'Bonus Bits', 'number', 20),
          ...schedule(),
        ],
        'Create milestone',
        (p) => change('badges', 'create', dates(p), 'Milestone created'),
      ),
    ),
  );
  const campaigns = await call('campaign', 'schedule');
  root.append(
    details(
      'Daily campaigns and seasonal artwork',
      form(
        [
          field('title', 'Mission title'),
          field('activity', 'Verified activity', ['daily', 'lesson', 'game']),
          field('department', 'Optional lesson department', 'text', '', false),
          field('required', 'Daily target (1 for games or check-in)', 'number', 1),
          field('reward', 'Bits', 'number', 10),
          field('level', 'Minimum level', 'number', 1),
          field('starts', 'Starts', 'datetime-local'),
          field('ends', 'Ends', 'datetime-local'),
          field('seasonal', 'Display seasonal artwork', 'checkbox'),
        ],
        'Schedule mission',
        (p) => change('campaign', 'create', dates(p), 'Mission scheduled'),
      ),
      ...campaigns.map((c) =>
        line(
          txt(c.title + ' · ' + when(c.starts) + ' – ' + when(c.ends)),
          Date.parse(c.ends) <= Date.now()
            ? pill('Ended')
            : btn(
                Date.parse(c.starts) > Date.now() ? 'Cancel scheduled mission' : 'End active mission',
                () =>
                  confirm('End this mission?') && change('campaign', 'cancel', { id: c.id }, 'Mission ended'),
              ),
        ),
      ),
    ),
  );
  const info = await call('manage', 'overview');
  if (state.features.shop_collections) {
    const collections = await call('shop_groups', 'manage');
    const collectionForm = (entry = {}) => form([
      field('label', 'Collection name', 'text', entry.label),
      field('description', 'Description', 'textarea', entry.description, false),
      field('published', 'Visible to members when items are available', 'checkbox', entry.published),
    ], entry.id ? 'Save collection' : 'Create collection', p =>
      change('shop_groups', 'save', { ...p, id: entry.id }, 'Collection saved'));
    const groups = [['', 'No collection'], ...collections.map(c => [c.id, c.label])];
    const mapping = new Map(collections.flatMap(c => c.items.map(id => [id, c.id])));
    const selectedGroup = field('collection', 'Collection', groups, '', false);
    const item = field('item', 'Shop item', [['', 'Choose an item'], ...info.items.map(i => [i.id, i.label + ' · ' + i.slot])]);
    item.lastChild.onchange = () => { selectedGroup.lastChild.value = mapping.get(item.lastChild.value) || ''; };
    root.append(details('Shop collections',
      txt('Save a draft, assign existing items, then publish. Item availability still follows the shop schedule.'),
      collectionForm(),
      ...collections.map(c => details(c.label + (c.published ? ' · Published' : ' · Draft'), collectionForm(c))),
      form([item, selectedGroup], 'Assign item', p => change('shop_groups', 'assign', p, 'Item assignment saved')),
      state.features.culture_shop && await cultureAdmin(ctx, collections),
    ));
  }

  if (state.features.founder_gifts) {
    const amount = field('amount', 'Bits to give', 'number', 25);
    amount.lastChild.min = 1;
    amount.lastChild.max = 1000;
    const recipients = info.members.filter(m => m.id !== state.member.id);
    root.prepend(details('Give Bits',
      txt('Send a gift to an active, verified adult with a discoverable profile. Gifts can be spent without changing rank.'),
      txt('Up to 1,000 Bits per gift and 5,000 per UTC day. Your own wallet stays unchanged.'),
      recipients.length ? form([
        field('recipient', 'Recipient', [['', 'Choose a member'], ...recipients.map(m => [m.id, '@' + m.username])]),
        amount,
      ], 'Review gift', (p) => {
        const target = recipients.find(m => m.id === p.recipient);
        if (!target) return;
        const gift = { id: target.id, username: target.username, amount: Number(p.amount), request: crypto.randomUUID() };
        const panel = modal(h('Give ' + gift.amount + ' Bits to @' + gift.username + '?'),
          txt('Confirm the username before sending. This gift is final.'),
          btn('Send gift', async () => {
            panel.close();
            await change('founder', 'gift', gift, 'Gift sent to @' + gift.username);
          }, 'primary'));
      }) : txt('No other members yet.')));
  }
  root.prepend(
    link('Feature flags and artwork library', 'centre.html', 'btn primary'),
    grid(...Object.entries(info.stats).map(([k, v]) => card(label(k === 'Purchases' ? 'Items collected' : k), h(v)))),
  );
  root.append(
    details(
      'Primary departments',
      ...Object.entries(info.spaces || {}).map(([k, v]) => line(txt(k), pill(v))),
    ),
    details(
      'Members and roles',
      form(
        [
          field(
            'id',
            'Member',
            info.members
              .filter((m) => m.role !== 'founder')
              .map((m) => [m.id, m.username + ' · ' + (m.role || 'member')]),
          ),
          field('role', 'Role', [
            'member',
            'moderator',
            'organizer',
            'instructor',
            'department leader',
            'designer',
            'administrator',
          ]),
          field(
            'department',
            'Department for leadership',
            state.spaces.map((x) => x.name),
          ),
          field('reason', 'Reason'),
        ],
        'Review role',
        (p) => review('staff', p),
      ),
    ),
    details(
      'Reward values',
      ...Object.entries(state.rewards).map(([code, value]) =>
        form([field('value', code + ' · 1 to 1000 Bits', 'number', value)], 'Save ' + code, (p) =>
          manage('reward', { code, ...p }),
        ),
      ),
    ),
    details(
      'Ranks',
      ...state.ranks.map((r) =>
        form(
          [
            field('label', 'Name', 'text', r.label),
            field('level', 'First level', 'number', r.level),
            field('perk', 'Description', 'text', r.perk),
          ],
          'Save ' + r.label,
          (p) => manage('rank', { slot: r.slot, ...p }),
        ),
      ),
    ),
    details(
      'Shop editor',
      form(
        [
          field('label', 'Item name'),
          field('slot', 'Category', ['badge', 'border', 'theme', 'title', 'portrait', 'banner', 'name', ...Object.keys(profileCosmeticTypes)]),
          field('design', 'Finish', ['silver', 'ice', 'orchid', 'ember']),
          field(
            'rarity',
            'Rarity',
            Object.entries(state.rarities).map(([k, t]) => [k, t.label]),
          ),
          field('price', 'Price in Bits', 'number'),
          field('supply', 'Optional supply', 'number', '', false),
          field(
            'rotation',
            'Weekly rotation',
            [
              ['', 'Every week'],
              ['0', 'Week A'],
              ['1', 'Week B'],
            ],
            '',
            false,
          ),
          ...schedule(),
        ],
        'Preview item',
        (p) => review('item', dates(p)),
      ),
      details(
        'Rarity labels and colors',
        ...Object.values(state.rarities).map((r) =>
          form(
            [field('label', r.code + ' label', 'text', r.label), field('color', 'Accent', 'color', r.color)],
            'Save rarity',
            (p) => change('collection', 'rarity', { ...p, code: r.code }, 'Rarity updated'),
          ),
        ),
      ),
      ...info.items.map((i) =>
        details(
          i.label + ' · ' + i.price + ' Bits',
          form(
            [
              field('price', 'Price in Bits', 'number', i.price),
              field('minimum', 'Minimum level', 'number', i.minimum),
              ...(Object.hasOwn(i, 'description') ? [
                field('description', 'Description', 'textarea', i.description || '', false),
                field('rarity', 'Item rarity', Object.entries(state.rarities).map(([k, t]) => [k, t.label]), i.rarity),
              ] : []),
              ...(i.sold ? [] : [field('supply', 'Optional supply', 'number', i.supply || '', false)]),
            ],
            'Update item',
            (p) =>
              change(
                'collection',
                'edit',
                { ...p, id: i.id, previous: i.price, supply: i.sold ? i.supply : p.supply },
                'Shop item saved',
              ),
          ),
          i.sold > 0 && txt('Fixed supply · ' + (i.supply || 'Unlimited')),
          txt(i.label + ' · ' + i.price + ' Bits · ' + i.sold + ' sold · ' + when(i.opens)),
          i.closes && Date.parse(i.closes) < Date.now()
            ? pill('Ended')
            : btn('Retire', () => review('retire', { id: i.id })),
        ),
      ),
    ),
    details(
      'Scheduled and public posts',
      ...(info.scheduled || []).map((x) =>
        line(
          txt(x.title + ' · ' + when(x.publish_at) + (x.featured ? ' · Public' : '')),
          btn('Remove', () => safety('remove', x.id)),
        ),
      ),
    ),
    details(
      'Radio & podcasts',
      txt('Use only rights-cleared MP3 files up to 20 MiB. Enable Radio after scheduling.'),
      form(
        [
          field('title', 'Programme'),
          field('artist', 'Artist or host'),
          field('audio', 'MP3', 'file'),
          field('licensed', 'I have verified the content and publication rights', 'checkbox'),
          ...schedule(),
        ],
        'Upload and schedule',
        async (p) => {
          const file = p.audio;
          if (!p.licensed || file.size > 20971520 || file.type !== 'audio/mpeg')
            return notify('Confirm rights and select an MP3 up to 20 MiB.');
          const bytes = new Uint8Array(await file.slice(0, 3).arrayBuffer());
          if (String.fromCharCode(...bytes) !== 'ID3' && !(bytes[0] === 255 && (bytes[1] & 224) === 224))
            return notify('MP3 header not found.');
          p.path = crypto.randomUUID() + '.mp3';
          delete p.audio;
          await request(db.storage.from('bs-radio').upload(p.path, file));
          await manage('track', dates(p));
        },
      ),
    ),
    details(
      'Recent transactions',
      ...(info.ledger || []).map((x) =>
        card(
          h(x.reason + ' · ' + x.amount),
          txt(x.id + ' · ' + when(x.created_at)),
          txt(x.member_id),
          x.amount > 0 &&
            x.category !== 'transfer_in' &&
            btn('Reverse fraudulent reward', () => {
              const reason = prompt('Explain the verified fraud');
              if (reason) review('reverse', { id: x.id, reason });
            }),
        ),
      ),
    ),
    details(
      'Administrative history',
      ...(info.audit || []).map((x) =>
        card(
          h(x.action),
          txt(when(x.occurred_at) + ' · ' + (x.actor || 'SQL operator')),
          txt(x.target),
          txt(JSON.stringify(x.details)),
        ),
      ),
    ),
  );
  return root;
}
