import { btn, card, details, field, form, h, label, modal, notify, stack, txt, when } from './ui.js';

export function concernButton(call, kind, target, title, slot) {
  return btn('Report ' + kind, () => {
    const notes = field('details', 'Additional information (optional)', 'textarea', '', false);
    notes.lastChild.maxLength = 500;
    const panel = modal(
      h('Report ' + title),
      txt('Only the review team can see your report. Leave out personal details.'),
      form(
        [
          field('category', 'Concern', [
            ['', 'Choose a category'],
            'Safety',
            'Scam or spam',
            'Rights or ownership',
            'Unfair play',
            'Other',
          ]),
          notes,
        ],
        'Send private report',
        async (p) => {
          await call('concern', 'report', { kind, target, slot, ...p });
          panel.close();
          notify('Report received. See Safety for updates.');
        },
      ),
    );
  });
}
export async function myReports(call) {
  const records = await call('concern', 'mine');
  return details(
    'Game, item and image reports · ' + records.length,
    ...records.map((x) =>
      card(
        label(x.kind + ' · ' + x.category),
        h(x.label),
        txt(when(x.submitted)),
        txt(x.reviewed ? 'Reviewed · ' + x.response : 'Awaiting review'),
      ),
    ),
    !records.length && txt('No reports yet.'),
  );
}
export async function concernsQueue({ call, change }) {
  const records = await call('concern', 'queue');
  return details(
    'Game, item and image reviews · ' + records.length,
    txt('Take any required moderation action separately. Responses go to the reporter.'),
    ...records.map((x) => {
      const response = field('response', 'Review response', 'textarea');
      response.lastChild.maxLength = 500;
      response.lastChild.minLength = 3;
      return card(
        label(x.kind + ' · ' + x.category + ' · ' + when(x.submitted)),
        h(x.label),
        txt(x.target),
        txt(x.details),
        form([response], 'Respond to reporter', (p) =>
          change('concern', 'respond', { id: x.id, ...p }, 'Report reviewed'),
        ),
      );
    }),
  );
}
