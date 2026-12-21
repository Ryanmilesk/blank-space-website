import {concernButton} from './concerns.js';
import { card, h, stack, txt, field, form, btn, image, notify, details } from './ui.js';
export async function normalize(file) {
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 4194304)
    throw Object.assign(Error(), { publicMessage: 'Select a JPEG, PNG or WebP file up to 4 MiB.' });
  const bitmap = await createImageBitmap(file);
  try {
    if (bitmap.width > 4096 || bitmap.height > 4096)
      throw Object.assign(Error(), { publicMessage: 'Maximum image dimensions are 4096 × 4096.' });
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 512;
    const ratio = Math.min(512 / bitmap.width, 512 / bitmap.height),
      w = ratio * bitmap.width,
      ht = ratio * bitmap.height;
    canvas.getContext('2d').drawImage(bitmap, (512 - w) / 2, (512 - ht) / 2, w, ht);
    const data = canvas.toDataURL('image/png').split(',')[1];
    if (data.length > 524288)
      throw Object.assign(Error(), {
        publicMessage: 'Normalized image exceeds 384 KiB. Try a simpler image.',
      });
    return data;
  } finally {
    bitmap.close();
  }
}
export function submitMedia({ call }, slot, post) {
  const upload = form(
    [field('photo', 'Image up to 4 MiB', 'file'), field('caption', 'Short image description')],
    'Submit for manual review',
    async ({ photo, caption }, f) => {
      await call('media', 'submit', { slot, post, caption, png: await normalize(photo) });
      f.reset();
      notify('Awaiting independent review. Manage uploads in Settings.');
    },
  );
  upload.elements.photo.accept = 'image/png,image/jpeg,image/webp';
  return details(
    'Upload ' + (slot === 'post' ? 'screenshot' : slot),
    txt('Only upload your own safe, non-identifying artwork. One submission every 30 seconds.'),
    upload,
  );
}
export async function myMedia(ctx) {
  const rows = await ctx.call('media', 'mine');
  return card(
    h('My uploads'),
    submitMedia(ctx, 'avatar'),
    submitMedia(ctx, 'cover'),
    ...rows.map((x) =>
      card(
        txt([x.slot, x.caption, x.approved ? 'Approved' : 'Pending'].join(' · ')),
        btn('Withdraw', async () => {
          if (confirm('Withdraw this image?')) await ctx.change('media', 'withdraw', { id: x.id }, 'Removed');
        }),
      ),
    ),
  );
}
export function loadMedia({ call }, slot, target) {
  const box = stack();
  box.append(
    btn('View ' + (slot === 'post' ? 'screenshot' : slot), async () => {
      const data = await call('media', 'show', { slot, ...target });
      if (!data) {
        box.replaceChildren(txt('No approved image.'));
        return;
      }
      const img = image('data:image/png;base64,' + data.png, 240, data.caption);
      img.style.maxWidth = '100%';
      img.style.height = 'auto';
      box.replaceChildren(img,concernButton(call,'image',target.post||target.id,data.caption,slot));
    }),
  );
  return box;
}
export async function reviewMedia(ctx) {
  const rows = await ctx.call('media', 'queue');
  return details(
    'Media review · ' + rows.length,
    txt(
      'Check ownership, age suitability, identifying details and rights. Approval re-encodes the reviewed image.',
    ),
    ...rows.map((x) => {
      const src = 'data:image/png;base64,' + x.png;
      return card(
        image(src, 180, x.caption),
        txt(x.caption),
        txt(x.slot + ' · ' + x.owner),
        btn('Approve', async () => {
          const file = await (await fetch(src)).blob();
          await ctx.change('media', 'approve', { id: x.id, png: await normalize(file) }, 'Image approved');
        }),
        btn('Reject', () => ctx.change('media', 'reject', { id: x.id }, 'Rejected')),
      );
    }),
  );
}
