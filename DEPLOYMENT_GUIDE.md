## Standing blank.space publishing instruction

Ryan authorizes publishing scoped website updates through the existing GitHub
Pages and Supabase release workflow as soon as their required checks pass,
unless he expressly asks to hold that update. A separate upload confirmation
is unnecessary. This overrides older per-release approval language in project
documents. It does not authorize bypassing checks, unrelated deployments,
destructive changes, paid services or new costs. Verify the live site and
backend after publishing and report what shipped and anything unverified.

Ryan explicitly superseded the hold on fbc9996 and authorized publishing its
reviewed project alerts and My Projects changes.

## Online game rollout

Apply 202612190006_online_games.sql following the blank.beats migration, then serve the matching static files, including images/game-covers.webp. A clean installation now uses 30 migrations in order. Fourline, Number Signal, and Word Relay use the existing Play and Game Rooms flags.

For online chess, deploy supabase/functions/chess-move with its two sibling modules to the same Supabase project. Set GAME_ALLOWED_ORIGINS to the allowed site origins, without paths. For the existing Pages deployment, use https://ryanmilesk.github.io. The function uses the Supabase-provided project URL and server environment keys. Keep its service-role key out of published assets. Test a move and a rejected move across independent signed-in browsers before enabling online_chess in Control Centre.

## blank.beats candidate

Apply 202612190005_beats.sql after the voice workspace assets migration, then serve the matching site bundle. A clean installation uses 29 migrations in filename order. No extra service or credentials are needed. Lo-fi Café is disabled until the founder approves and assigns audio.

## Premium voice workspace release candidate

The existing room lease migration must already be installed. Apply 202612190004_voice_workspace_assets.sql to staging before releasing the matching site files if room artwork and equipped titles are required. The migration extends the asset library and membership responses. It leaves the existing leases, feature flags and WebRTC signaling unchanged. Run scripts/prepare-upgrade.mjs only for an installation on the original Community schema. A clean installation uses all 28 migrations in order.

## Pending voice/profile release

No hosted changes applied. On a backed-up staging copy current through 202612190002, apply supabase/migrations/202612190003_room_leases.sql before serving the matching static bundle. For a clean installation apply all 27 migrations in filename order. These counts supersede historical instructions below. Check Realtime private channel authorization, optional Cron cleanup and the SECURITY_CHECKLIST.md tests on staging. No new environment variables or paid services. Obtain approval before production. For rollback disable voice_rooms and restore the prior static build from 74ef216. Keep the additive schema and review RPC compatibility before re-enabling rooms.

> **Direct voice pilot** — [Current production settings and privacy limitations](ONLINE_RELEASE.md#private-voice-pilot). The dashboard uses opt-in direct audio. Relay setup instructions apply to relay deployments.

> **Online update** — [Current release and verification](ONLINE_RELEASE.md). The GitHub Pages pilot is live at commit 193d813. Database-backed expansion features are available in the isolated test preview. Earlier development notes below describe the pre-deployment checkpoint.

# Deployment and recovery

1. The baseline is 9cd4395. Earlier local checkpoints are c56c5ca and 63f7324. Back up Git, Supabase Auth, all database schemas and all private buckets. Restore backups into an isolated environment before attempting an upgrade.
2. Follow DATABASE_GUIDE.md. A fresh project needs 17 files. An original chat installation needs both 20261216 files, the seven 20261217 files and all six 20261218 files. A completed foundation needs the latter 13. A database matching 63f7324 needs just the six 20261218 files. Verify baseline column and constraint names and all prior grants. Keep existing signup off during the coordinated change. The age trigger rejects new registrations missing the band. Old moderation clients cannot update state directly after the safety migration.
3. Set the isolated public URL and publishable key in supabase-config.js. The static host does not read .env files. Never include privileged keys in static assets. Disable anonymous sign-ins, require confirmed email, configure Auth Site URL and exact profile.html and index.html redirect URLs. Use a verified SMTP sender for non-team inboxes. No external OAuth provider is displayed.
4. Serve the root under an HTTPS origin or localhost. Preserve relative paths, JavaScript module MIME types, the manifest and sw.js. Use short cache lifetimes or revalidation for HTML, configuration and sw.js. Never put secrets, database dumps, .git or .env on the public server. Publish only the HTML, styles, runtime scripts, licensed vendor files, icons, manifest and images. The downloadable development archive also contains documentation, tests and migrations.
5. Follow ADMIN_GUIDE.md to provision a staging operator. Test an existing member, a new teen, an adult, staff, moderator and founder on desktop and mobile. Verify real confirmation, reset, legacy metadata, privacy, role changes, board flags, approved images, signed links, radio, two concurrent sessions, game results and offline behavior. Verify PWA installation and updates on supported devices. No real accounts or production transactions should be used for QA.
6. Resolve SECURITY_CHECKLIST.md and obtain explicit founder authorization before production changes. GitHub Pages may publish from main. Do not merge or push there prematurely. The pilot hosting notes in DEPLOYMENT.md describe limitations for sensitive password workflows.
7. For rollback disable affected features, pause new signups and restore a compatible static release. A static rollback does not undo SQL. The new age trigger and moderation restrictions require compatible clients. Restore data only from a rehearsed backup with an approved reconciliation plan. Prefer corrective migrations.

## Prepare a static staging folder
Set SUPABASE_URL to an isolated hosted project URL and SUPABASE_PUBLISHABLE_KEY to its public sb_publishable_ key in the environment. Use Node 22 or newer and run `node scripts/stage.mjs` from the project root. The script creates site-deployment, refuses to overwrite an existing directory, and writes a staging configuration with publicRegistration false. You can supply another fresh destination as its first argument. It does not migrate the database, create an account, change Auth settings or publish the site. Inspect the folder before hosting. Serve it with `python3 -m http.server 8000 --bind 127.0.0.1 --directory site-deployment`.

On staging, test a shared tag, a restricted group, unrelated readers, a blocked recipient, screenshots, staff moderation and both switches. Keep directed disabled outside controlled testing until age and abuse controls are reviewed. Use only the preview environment to test new accounts.

## External dependencies and cost
No paid service was activated. Supabase usage may exceed free quotas, especially private MP3 traffic, base64 images and repeated database reads. Estimate approved hosting, backups, SMTP and media screening from measured traffic and provider rates. Live payments, code execution, marketplace, external games, AI and online matchmaking are absent. They require separate implementation, provider configuration, review and approval.

## Private voice staging setup

Voice ships disabled with zero concurrent and daily reservations. Provision a separate Supabase staging project and use test accounts. Keep production and billing changes under the founder's explicit approval.

1. Apply the normal migrations, ending with `202612180013_voice_private.sql`. Use a project with Supabase Realtime and its `realtime.messages` authorization table. Verify that private Broadcast is available and disable public channel access in the Realtime settings for the staging project. Check the existing Realtime policies before applying the migration. The voice policies restrict the `voice:` topic prefix to the two accepted participants.
2. Register or sign in to Cloudflare and open **Realtime → TURN**. Review the account's billing and free allowance, then create an isolated TURN key for staging. Cloudflare provides a key ID and key secret. The [Cloudflare TURN setup](https://developers.cloudflare.com/realtime/turn/generate-credentials/) documents this procedure and the credential API.
3. Configure the Supabase Edge Function secrets `CLOUDFLARE_TURN_KEY_ID`, `CLOUDFLARE_TURN_KEY_SECRET`, `VOICE_TURN_ENABLED` and `VOICE_ALLOWED_ORIGINS`. Set the switch to `true` only after setup. Allowed origins are exact comma-separated origins, such as `https://preview.example.com`, without paths or trailing slashes. Use a local untracked secrets file outside the repository with `supabase secrets set --env-file /path/to/private.env --project-ref <staging-ref>`. Supabase provides `SUPABASE_URL` and `SUPABASE_ANON_KEY` to the function. Never use a service-role key in the site or add it to the calling endpoint.
4. Deploy `supabase/functions/voice-turn` with `supabase functions deploy voice-turn --project-ref <staging-ref>`. Keep JWT gateway verification enabled on compatible projects. The endpoint also checks the caller's authenticated JWT and participant permissions through PostgREST. Confirm a signed-out request and a signed-in nonparticipant request are denied before enabling the flag.
5. Serve the updated static frontend over HTTPS with the staging Supabase URL and public key. In **Control Centre → Voice management**, set concurrent calls to 1, daily calls to 4 and warning calls to 3 for initial tests. Enable **voice_private** from the founder's feature controls. Two verified adults should opt in under **Voice**, then open a member profile and call. Both click **Connect microphone** after acceptance.
6. Confirm relay candidates and actual audio from separate internet connections, desktop to Android, then try permission denial, mute, deafen, Bluetooth output, restrictions, and network interruption. Confirm navigation within the dashboard keeps the call panel mounted. Leaving dashboard.html, closing the browser, or an OS suspending the page can disconnect calls. Disable the feature after testing if the results or cost controls are uncertain.
7. Configure a daily Supabase Cron SQL job for voice history retention in staging. Execute `delete from bs_private.voice_sessions s where s.created_at < now() - interval '7 days' and not exists (select 1 from bs_private.voice_reports r where r.session = s.id and not r.resolved);` under the operator database role. Voice Management also has a manual prune control. History preserves sessions with unresolved reports.
8. Monitor Cloudflare egress and errors and Supabase Realtime and Edge Function usage. The [Cloudflare pricing page](https://developers.cloudflare.com/realtime/sfu/platform/pricing/) lists 1,000 GB of monthly shared free egress for TURN and SFU, then $0.05 per GB when checked on 2026-12-16. Confirm current prices, any account-specific requirements, and other workloads that share the allowance. The application's call reservation caps and short-lived credentials limit normal use. They do not meter actual bytes or guarantee zero charges. At a usage anomaly, switch off voice, set capacity to zero and revoke the isolated TURN key if needed. Group calling requires an approved SFU design, operations plan and separate test.

The Edge Function is the only component that needs Cloudflare credentials. WebRTC sends voice through TURN, and Supabase Realtime carries transient signaling on private channels. Supabase stores no live audio.

## Drop-in Community rooms

Apply 202612190001_community_voice_rooms.sql after the private voice migration. Deploy the Community and dashboard HTML, CSS and scripts together with lounge.js, voice.js and management.js. Switch voice_rooms on only after reviewing the public room list. Disable it to roll back. Test with three verified adults on separate networks. Each participant must confirm the disclosure and select Unmute to speak. Both direct modes use Cloudflare STUN and can fail behind restrictive firewalls.

### Direct Messages release
Apply 202612210007_direct_messages.sql after project_chat. Publish messages.js
and matching dashboard, community, profile-card, management, navigation, UI,
CSS and guidelines files. Verify new RPC grants, inbox RLS and anonymous denial
before enabling direct_messages. Do not opt real members in or inspect their
messages for testing. Rollback by disabling that flag and restoring the prior
runtime. Preserve messages and access-audit records. No new secret or service.

### Shared code release
Apply 202612210008_shared_project_code.sql after direct_messages, then publish
shared-code.js with collaboration.js, dashboard.js/html/css. No new service,
secret, storage bucket or feature flag. Existing project/workspaces switches
also gate this RPC. The additive migration creates an RLS-protected private
revision table and an explicit team editor flag. It does not update existing
projects or unarchive Stormbound. Rollback restores the previous static files;
preserve revisions and editor permissions. Do not test on live projects.

## Ask Talia · shared public AI · disabled launch
Apply 202612280001_ask_talia.sql, deploy ask-talia (index.ts + handler.mjs) with
JWT verification ON, then publish ask-talia.html/js, talia.js, matching dashboard,
collaboration, management, landing and policy files. Keep the new private config
row enabled=false AND moderation_ready=false. No private chat or real-member
seed content is created. The deployed page reads only approved public pairs.

Future activation requires explicit founder approval and secure Supabase
Dashboard → Edge Functions → Secrets configuration. Do not send keys through chat.
Exact server variables are in supabase/functions/ask-talia/secrets.example:
ASK_TALIA_GROQ_API_KEY, ASK_TALIA_GROQ_MODEL, ASK_TALIA_ENABLED,
ASK_TALIA_FREE_PLAN_CONFIRMED, ASK_TALIA_PROVIDER_REVIEWED,
ASK_TALIA_OPENROUTER_FALLBACK, ASK_TALIA_OPENROUTER_API_KEY,
ASK_TALIA_OPENROUTER_MODEL, ASK_TALIA_ALLOWED_ORIGIN.
Supabase provides SUPABASE_URL, SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY;
never copy its service key into frontend config. No model/key is set by this release.

Before activating: verify the provider accepts this 13+ site with adult-only
requesters; verify the selected model is free on the actual account, with no
billing/top-up, and review privacy/model licensing. Groq IDs currently allowlisted
from its production catalogue: openai/gpt-oss-20b and openai/gpt-oss-120b. They are
NOT asserted to be free on every plan. No model defaults automatically. Then set
the three server flags ENABLED/FREE_PLAN_CONFIRMED/PROVIDER_REVIEWED to true using
their full ASK_TALIA_ names, and only after trained adult moderators are ready,
authorized founder SQL may set bs_private.ask_talia_config.enabled and
moderation_ready to true. This release does NOT perform these steps.

OpenRouter is optional and off. Its model must be a specific catalogue :free
entry, never openrouter/free or a paid ID; Google/Gemini IDs are rejected. Each
fallback checks every reported price is zero, requires max_price prompt=0 and
completion=0, disables provider fallbacks and paid add-ons, and requires ZDR/no
provider data collection. If no compatible free endpoint exists, fail closed.
Fallback is only after Groq HTTP 429/503 without safety-denial indicators, never
for content/safety denial, auth, malformed response, timeout or unknown failures.
No retry loop, auto billing or paid alternative exists.

Ordinary member caps: 8 submissions and 8 reserved provider-attempt units per
member/UTC day, 60 of each in the separate member aggregate; one or two units reserved per generation depending on whether
fallback is configured. Unused reserved units are not refunded. At most one
in-flight generation/author, 10 seconds between requests, 60-second lease; expired
generations become failed when an authorized moderator reloads the queue.
Questions ≤2000 characters/8000 bytes; 10000-byte request body; single-question
model context; output ≤384 tokens and 3000 characters; provider JSON ≤32000 bytes.
Public feed returns 30 pairs, own metadata 10, review queue 30. Old post rows are
pruned on new submission after 30 days; quota rows are pruned opportunistically.
There is no claim of scheduled deletion while disabled. Authors can delete at
any stage. Deleted/rejected/removed content cannot be published by a stale run.

Sources checked 2026-12-28: console.groq.com/docs/models.md and rate-limits.md;
groq.com/privacy-policy (under-18 restriction); openrouter.ai/docs/guides/routing/
model-variants/free.md and provider-selection.md; public /api/v1/models zero-price
:free entries. Groq docs show Developer/Enterprise pricing, so current free
account/model eligibility is unverified. Some OpenRouter legal/privacy pages
returned 403. Founder legal/provider review remains mandatory; do NOT activate
based solely on the presence of a key. Human moderation is the implemented path;
no automatic moderation service is claimed. Account billing changes outside the
app cannot be detected reliably, so recheck the free account before operation.

Current hosted exception: migration tool calls were interrupted and no new SQL
objects were created. Edge code and the disabled public UI can be shipped safely;
missing database APIs fail closed with a clear setup-incomplete message. Applying
the checked-in migration remains the first activation prerequisite. No secrets
or enable switches were set. Do not interpret Edge status ACTIVE as AI enabled.


### Founder-only site daily-cap exemption (unapplied migration revision)
Only bs_private.admins.is_leader=true for the request AUTHOR bypasses site daily
submission/attempt-unit checks. Other admins remain capped; a founder generating
another member's reviewed question does not exempt that member. No client claim
or profile field grants this exemption. Role revocation takes effect on new
requests. Age/consent, disabled gates, two reviews, free-only routing, 10-second
rate limits, single-flight lease, payload/output bounds and provider hard limits
are unchanged. Founder access is not a promise of unlimited free-provider capacity.

ask_talia_days.submissions/requests count only capped member usage. New
founder_submissions/founder_requests count exempt usage separately; individual
ask_talia_users counters still count all author usage. Requests are reserved
provider-attempt units, not a billing/token measurement. Sum member + founder
columns for monitoring; never decrement/reset member counters to grant the
founder exception. This change does not apply the production migration, redeploy
Edge code, set secrets, change billing or enable the provider. Production SQL
and activation still require separate approval.
