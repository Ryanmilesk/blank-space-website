import {
  stack,
  link,
  card,
  h,
  txt,
  label,
  cluster,
  line,
  btn,
  progress,
  field,
  form,
  modal,
  when,
  details,
  pill,
  notify,
  grid,
} from './ui.js';
const difficulty = ['Beginner', 'Intermediate', 'Advanced'];
let subject = 'All';
export function chooseSubject(value) {
  subject = value;
}
import { challenge } from './challenges.js';
export async function classroom(ctx) {
  const { state, call, change, custom } = ctx;
  const [study, proposals] = await Promise.all(['study', 'mine'].map((a) => call('studio', a)));
  const courses = state.courses
    .slice()
    .sort(
      (a, b) =>
        a.department.localeCompare(b.department) || a.path.localeCompare(b.path) || a.sequence - b.sequence,
    );
  const list = stack();
  const depts = field(
    'subject',
    'Department',
    ['All', ...new Set(courses.map((c) => c.department))],
    subject,
  );
  const level = field('difficulty', 'Difficulty', ['All', ...difficulty]);
  const lang = field('language', 'Language', [
    'All',
    ...new Set(courses.map((c) => c.language).filter(Boolean)),
  ]);
  const filter = field('show', 'Show', ['All', 'In progress', 'Completed', 'Saved']);
  const search = field('find', 'Search lessons', 'search', '', false);
  function lesson(c) {
    const cert = () =>
      modal(
        label('blank.space • Assessment certificate'),
        h(c.title),
        txt('Awarded to @' + state.member.username + ' on ' + when(c.earned)),
        txt('Reference ' + c.certificate),
        btn('Print', () => window.print()),
      );
    const notes = form(
      [
        field('saved', 'Save to reading list', 'checkbox', study[c.id]?.saved),
        field('notes', 'Private study notes', 'textarea', study[c.id]?.notes, false),
      ],
      'Save notes',
      async (p) => {
        await call('studio', 'note', { ...p, id: c.id });
        study[c.id] = p;
        notify('Saved to your account.');
      },
    );
    const panel = card(
      line(
        label(c.difficulty + (c.language ? ' / ' + c.language : '')),
        pill(c.certificate ? 'Completed' : state.rewards.lesson + ' Bits'),
      ),
      custom('lesson-' + c.id) || custom('lesson'),
      h(c.title),
      txt(c.content),
      c.certificate
        ? btn('View certificate', cert)
        : form([field('answer', c.question)], 'Submit answer', (p) =>
            change('action', 'answer', { ...p, id: c.id }, 'Lesson complete · Certificate earned'),
          ),
      details('Notes & bookmark', notes),
    );
    panel.id = 'result-' + c.id;
    return panel;
  }
  function draw() {
    subject = depts.lastChild.value;
    list.replaceChildren();
    const match = (control, key) => control.lastChild.value === 'All' || control.lastChild.value === key;
    const paths = new Map();
    for (const c of courses) {
      if (!match(depts, c.department)) continue;
      const title = c.department + ' / ' + c.path;
      if (!paths.has(title)) paths.set(title, []);
      paths.get(title).push(c);
    }
    for (const [title, items] of paths) {
      const selected = items.filter(
        (c) =>
          match(level, c.difficulty) &&
          match(lang, c.language) &&
          (title + ' ' + c.title + ' ' + c.content)
            .toLowerCase()
            .includes(search.lastChild.value.trim().toLowerCase()) &&
          { All: true, 'In progress': !c.certificate, Completed: c.certificate, Saved: study[c.id]?.saved }[
            filter.lastChild.value
          ],
      );
      if (!selected.length) continue;
      const done = items.filter((x) => x.certificate).length;
      list.append(
        line(h(title), pill(done + ' / ' + items.length)),
        progress(done, items.length, title),
        grid(...selected.map(lesson)),
      );
    }
    if (!list.children.length) list.append(txt('No matching lessons.'));
  }
  const controls = cluster(depts, level, lang, filter, search);
  controls.oninput = draw;
  draw();
  const contribute = details(
    'Propose a lesson',
    txt(
      'Write an original exercise. An independent administrator checks the material before publication. One submission per hour.',
    ),
    form(
      [
        field(
          'department',
          'Department',
          state.spaces.map((x) => x.name),
        ),
        field('title', 'Title'),
        field('content', 'Explanation and exercise (at least 30 characters)', 'textarea'),
        field('question', 'Assessment question'),
        field('answer', 'Expected answer'),
      ],
      'Submit for review',
      (p) => change('studio', 'submit', p, 'Submitted for review'),
    ),
    ...proposals.map((x) =>
      card(
        h(x.title),
        txt(x.lesson ? 'Approved' : x.reviewed_at ? 'Declined' : 'Awaiting review'),
        txt(x.feedback || ''),
      ),
    ),
  );
  const practice=card(label('Code Space / self-paced'),h('Python Practice Lab'),
    txt('12 short exercises, optional hints and a receipt challenge. Public, low-data and downloadable for offline practice. Progress stays on your device; no Bits or account changes.'),cluster(link('Open Python Practice Lab','python-practice.html','btn'),link('Open Python Workspace','python-workspace.html?v=run1','btn')),txt('Workspace: write, run and test your own small Python examples locally in isolated MicroPython. No servers or package installs.'));practice.classList.add('practice-feature');
  return stack(
    practice,
    controls,
    details('Daily coding challenge · ' + state.rewards.practice + ' Bits', await challenge(ctx, 'practice')),
    contribute,
    list,
  );
}
export async function studioTools(ctx) {
  const { state, call, change } = ctx;
  const root = stack(),
    admin = ['administrator', 'founder'].includes(state.role);
  if(state.features.workspaces && (admin || state.role==='department leader')){
    const options=state.spaces.filter(d=>d.slug.length<=25&&(admin||d.name===state.assignment)).map(d=>[d.slug,d.name]);
    if(options.length){
      const select=field('slug','Space',options);
      const file=field('banner','Centre-cropped banner · PNG, JPEG or WebP up to 4 MB','file');
      file.lastChild.accept='image/png,image/jpeg,image/webp';
      const preview=stack();
      const publish=async artwork=>{
        await ctx.rpc('department_banner',{space_slug:select.lastChild.value,artwork});
        notify('Department banner updated.');
        preview.replaceChildren();file.lastChild.value='';
      };
      const upload=form([select,file],'Preview banner',async({banner,slug})=>{
        const {normalize}=await import('./media.js?v=teams1');
        const png=await normalize(banner);
        if(select.lastChild.value!==slug)return;
        const img=new Image();img.src='data:image/png;base64,'+png;img.alt='Banner preview';img.className='dept-banner';
        preview.replaceChildren(img,btn('Publish banner',()=>select.lastChild.value===slug&&publish(png)));
      });
      upload.onchange=()=>preview.replaceChildren();
      root.append(details('Department banners',upload,preview,btn('Remove active banner',()=>confirm('Remove this banner?')&&publish(null))));
    }
  }
  if (state.role === 'founder' || state.role === 'department leader') {
    const spaces = state.spaces.filter((x) => state.role === 'founder' || x.name === state.assignment);
    if (state.role === 'founder') spaces.push({ slug: 'new', name: '', intro: '', accent: '#c1c6dd' });
    const select = field(
      'slug',
      'Department',
      spaces.map((x) => [x.slug, x.name || 'Create a department']),
    );
    const edit = stack();
    function draw() {
      const d = spaces.find((x) => x.slug === select.lastChild.value);
      if (!d) return;
      const preview = card(h(d.name), txt(d.intro));
      const f = form(
        [
          field('department', 'Name', 'text', d.name),
          field('intro', 'Public description', 'textarea', d.intro),
          field('accent', 'Accent', 'color', d.accent),
        ],
        'Save department',
        (p) => change('studio', 'department', p, 'Department updated. Reload open community tabs.'),
      );
      f.elements.department.readOnly = !!d.name;
      f.oninput = () => {
        preview.style.borderLeft = '5px solid ' + f.elements.accent.value;
        preview.replaceChildren(h(f.elements.department.value), txt(f.elements.intro.value));
      };
      f.oninput();
      edit.replaceChildren(preview, f);
    }
    select.onchange = draw;
    draw();
    root.append(details('Department appearance', select, edit));
  }
  if (admin && state.features.learning) {
    const queue = await call('studio', 'queue');
    root.append(
      details(
        'Lesson proposals · ' + queue.length,
        ...queue.map((x) =>
          card(
            label(x.department),
            h(x.title),
            txt(x.content),
            txt(x.question),
            txt('Answer · ' + x.answer),
            form(
              [
                field('decision', 'Decision', [
                  ['approve', 'Approve and publish'],
                  ['decline', 'Decline'],
                ]),
                field('feedback', 'Feedback to the author'),
              ],
              'Record review',
              (p) => change('studio', p.decision, { ...p, id: x.id }, 'Review recorded'),
            ),
          ),
        ),
      ),
    );
    const select = field(
        'lesson',
        'Lesson',
        state.courses.map((c) => [c.id, c.department + ' / ' + c.title]),
      ),
      edit = stack();
    const update = () => {
      const c = state.courses.find((x) => x.id === select.lastChild.value);
      if (c)
        edit.replaceChildren(
          form(
            [
              field('path', 'Path', 'text', c.path),
              field('sequence', 'Position', 'number', c.sequence),
              field('difficulty', 'Difficulty', difficulty, c.difficulty),
              field('language', 'Language', 'text', c.language, false),
            ],
            'Save learning path',
            (p) => change('studio', 'organize', { ...p, id: c.id }, 'Learning path saved'),
          ),
        );
    };
    select.onchange = update;
    update();
    root.append(details('Organize learning paths', select, edit));
  }
  return root;
}
