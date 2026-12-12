# Manage Blank Space from a phone

Sign in, finish your profile, then open Community → Moderation. Bookmark community.html#admin. The moderation board appears only for a verified active account whose ID is in the private administrator table.

## First moderator setup
In Supabase Authentication → Users, confirm the intended operator has verified their email. Copy their user UUID. In SQL Editor run the following after replacing the placeholder and verifying the account. This role grants access to private profiles and reports.

```sql
insert into bs_private.admins (id)
select id from auth.users
where id = 'REPLACE-WITH-VERIFIED-UUID'::uuid
  and email_confirmed_at is not null
on conflict do nothing;
```

Reload Community. To revoke the role remove that UUID from bs_private.admins in SQL Editor. Enable MFA for the provider accounts used to manage GitHub and Supabase.

## Daily tasks
- Read each open report and its target. Remove a post to hide it. Resolve a report after reviewing it. Removed posts stay available to moderators for restoration.
- Use the member list to suspend or restore community access. Suspension prevents community reads and writes. The account can still sign in to see its status. For an account-level ban or deletion use Supabase Auth after verifying the request.
- Open Events or Announcements, fill in the title and message, and publish. Event times use the phone’s timezone and display in each reader’s timezone.
- For an appeal, contact the member through the published moderator address. Avoid sharing reporter identities. Confirm identity before processing data access or deletion and retain only the records your approved policy requires.
- Review Supabase project usage and auth delivery logs. Keep database backups private and periodically rehearse recovery. Account deletion cascades to the member’s community records; review the effects before confirming.
