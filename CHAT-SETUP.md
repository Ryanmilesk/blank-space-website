# Blankspace chat update

1. In the existing Blankspace Supabase project, run supabase/migrations/202612150001_chat_images.sql once in SQL Editor after the original community migration. This creates a private Storage bucket and leaves uploads disabled until a leader is selected.
2. In Authentication → Users, copy your verified administrator account's user UUID. Replace the placeholder below and run this in SQL Editor.

```sql
update bs_private.admins a set is_leader=true
from auth.users u
where u.id=a.id and u.email_confirmed_at is not null
and u.id='YOUR-UUID'::uuid
returning a.id;
```

Confirm it returns your UUID. If no row returns, check your verified administrator membership using ADMIN_GUIDE.md. Only one administrator can be leader. To revoke uploads, set is_leader=false for that account.

3. Replace community.html, community.js and community.css in the website root. Keep existing style.css, images and Supabase configuration. Publish via the usual website deployment process.
4. Sign in as leader and use + in General or a Space. Check with a second member that images appear and + is hidden. Check that removed posts are hidden from ordinary members. Signed image links expire after five minutes. Review existing storage policies for broad access to all buckets before going live.

The composer accepts one JPEG, PNG, WebP or GIF up to 5 MB per chat message. Text is optional with an image. The existing post cooldown still applies.
