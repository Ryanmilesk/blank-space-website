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

## Existing site maintenance

Start with [OWNER_QUICKSTART.md](OWNER_QUICKSTART.md). Historical installation
counts/recipes below are not a verified clean-install or backup-restore procedure:
the broad fixture foundation is incomplete. Never replay old migrations against
the live site. Inspect installed versions and apply only a separately reviewed
missing additive change after isolated tests. Pages rollback does not undo SQL.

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

## Ask Talia · automatic public AI · disabled v2
Ryan reports 202612280001_ask_talia.sql installed (aa3d527), enabled=false and
moderation_ready=false; Groq key/model/free confirmation saved, fallback=false.
This session does not read keys or change those settings. The NEW additive
202612280002_ask_talia_automatic.sql is checked in and locally tested ONLY.
Do not apply it to production or enable any flags without separate approval.

Deploy ask-talia index.ts, handler.mjs and screening.mjs with JWT verification ON.
New ASK_TALIA_AUTO_ENABLED defaults absent/false: the new Edge cannot run unless
that flag AND the existing enable/free/provider-review flags are true AND the v2
SQL gate reports enabled. Missing v2 APIs show a disabled/setup-incomplete UI.
Edge ACTIVE means deployed code, not AI activation. Publish matching static files.
No production test DDL, fixtures, member data or provider calls are needed.

Activation (separate approval): apply only migration 202612280002; check v2 RPC
permissions; evaluate real classifier safety against a curated synthetic 13+
corpus, including obfuscation, injection, PII, code/error privacy and false negatives.
Confirm provider terms/privacy and actual account free-plan hard limits/no billing;
Ryan has confirmed Free, but this release makes no account/billing inspection.
Then separately authorize cfg enabled/moderation_ready/automatic_enabled and
ASK_TALIA_AUTO_ENABLED/ASK_TALIA_ENABLED. Keep all off until readiness is verified.
No routine input/output human approvals remain; exceptional report/remove stays.
Legacy manual publishing/generation grants are revoked by v2, preserving old posts.

Exact secret names remain in supabase/functions/ask-talia/secrets.example:
ASK_TALIA_ENABLED, ASK_TALIA_AUTO_ENABLED, ASK_TALIA_FREE_PLAN_CONFIRMED,
ASK_TALIA_PROVIDER_REVIEWED, ASK_TALIA_GROQ_API_KEY, ASK_TALIA_GROQ_MODEL,
ASK_TALIA_OPENROUTER_FALLBACK, ASK_TALIA_OPENROUTER_API_KEY,
ASK_TALIA_OPENROUTER_MODEL, ASK_TALIA_ALLOWED_ORIGIN.
Supabase supplies SUPABASE_URL/SUPABASE_ANON_KEY/SUPABASE_SERVICE_ROLE_KEY.
Keys are server-only. Do not send keys through chat or copy them to client config.
Only configured openai/gpt-oss-20b is accepted for generation/classification.
Groq production catalogue and structured-output docs verify production status and
strict json_schema support; safeguard-20b is preview and prohibited here. Model
support does not establish classifier accuracy; real safety evaluation remains.
Sources: https://console.groq.com/docs/models and /docs/structured-outputs.

Before providers: conservative server PII/secret/injection screening. Input and
output use separate strict Groq-only JSON allow/deny calls. Allow requires exact
policy/decision/reason; uncertainty/errors/refusals/truncation deny. No classifier
fallback. Generation fallback remains optional/off, only after Groq 429/503 with
no safety denial. It requires explicit :free (no Google/Gemini), live all-zero
catalogue pricing, max_price 0, no provider fallback, ZDR/no collection; any failed
guard denies. No retries, paid model or auto billing. Provider hard limits apply.

Reserve 3 calls/request (4 if free generation fallback configured), no refunds;
every actual call also increments attempt counters before network access. Member
caps: 8 reserved units/day/user, 60 aggregate (existing configurable bounds).
Founder exemption uses ONLY server-owned admins.is_leader and skips daily site
caps; separate founder counters never alter/unblock member aggregate. Founder
still has one active run, 10-second spacing, two global concurrent requests,
90-second expiring lease, age/consent/safety/bounds/provider limits. This is not
an unlimited provider allowance or a billing circuit breaker.

Public consent v2; total preview ≤2000 chars/8000 bytes, request ≤10000 bytes.
Generation ≤1536 tokens and 3000 chars, classifiers ≤512 tokens, no tools/history.
Per-call timeout10s, RPC5s; lease expires safely before stale completion. Feed30,
my metadata10, exceptional queue30. Random aliases only; no author IDs/email.
Public source picker reads only bs_guest_catalogue project summaries, not private
tasks, projects or DMs. Code/error snippets are explicitly authored and rendered
inert, never executed. Authors delete; members report; removals retain audit.
Old posts/counters pruned opportunistically after30 days, not scheduled offline.
Tests use local PostgreSQL/Chromium and mocked providers; real-device/provider
classification and cross-browser real-account behavior remain unverified.


## Control Center studios (backend not yet installed)
Static Control Center is safe to publish locked. Three reviewed additive migrations
005_control_center, 006_control_studios, 007_control_report_cases dated 20261228 are
NOT applied in production: connector confirmation expired. Inspect history before
applying with approved apply_migration; never bypass its gate. Exact order and
inactive immutable-ID staging are in CONTROL_CENTER_PLAN.md. New control-preview
Edge v1 is deployed with verify_jwt=true; built-in SUPABASE_URL, SUPABASE_ANON_KEY
and SUPABASE_SERVICE_ROLE_KEY stay server-side, no frontend/new key input. It gates
all signing/deletion through user-JWT RPCs and fixes private playback URLs at 60s.
No broad Storage SELECT grant, paid infrastructure or operator activation. Real
account-holder MFA/upload tests remain; no production test messages/media used.

### Stormbound assistant pilot
Apply committed 20261229103000_stormbound_assistant.sql once through the normal
Supabase migration connector after checking installed versions. Deploy reviewed
ask-talia index.ts/handler.mjs/screening.mjs with verify_jwt=true, preserving all
existing server secrets/flags. Publish scoped static files through Pages. No
new service, key or paid fallback; project requests use Groq only. Runtime
readiness and both moderation checks remain mandatory. Migration adds private
RLS tables and two authenticated RPCs plus one service-only gate, and patches
only task-management predicates in the current bs_collab contract with exact
match guards. No role/data grant executes in the migration.
Rollback: revert static/Edge to the prior reviewed commit; retain additive tables
and history. Ryan may revoke the project-only grant through bs_stormbound_access
('revoke', project) with his fresh-MFA session. Never drop existing project data
or restore old broad permissions to recover access. No secret changes needed.

Installed pilot receipt: 20261229104204_stormbound_assistant corresponds to the
committed 20261229103000_stormbound_assistant.sql file; do not reapply under its
local filename. Edge v15 verified JWT-on. Founder self-grant remains inactive.

### Founder private AI release
Apply 20261229113700_founder_private_ai.sql once using normal apply_migration,
after checking installed versions. Deploy existing ask-talia Edge files with
JWT verification on; do not change secrets/flags/quotas. Publish scoped static
changes via Pages. No new provider or infrastructure is needed. Migration adds
private deny-by-default tables, owner/member API + service gate, and an exact
contract-guarded filter keeping private accounting IDs out of public submissions.
Public posts and all project RPCs/roles remain unchanged. Roll back static/Edge
files to the prior reviewed release if needed; retain additive private storage
and deletion history. Never expose its tables or relax owner checks to recover.

Installed receipt: 20261229115247_founder_private_ai maps to the committed
20261229113700 file; do not reapply by its local timestamp. Edge v16, JWT-on.
No secret/configuration changes or live private messages/provider tests.

### Stormbound code approval + navigation help
Check installed versions before applying `20261229183000_ai_code_approval.sql`
once with normal apply_migration. It is additive, contains no member/project
updates or flag changes. Deploy `ask-talia` with JWT verification on and all four
relative files: `index.ts`, `handler.mjs`, `screening.mjs`, `candidate.mjs`.
No new secret, provider, quota or paid infrastructure is required. Existing
Groq production model/free-plan flags remain untouched. Publish reviewed static
modules and entry cache versions through existing Pages branch workflow.
Verify RPC grants/RLS, migration status, Edge source/version and deployed bytes;
never generate a production test proposal or read live source code for smoke tests.

Rollback static/Edge to previous reviewed release if necessary; retain additive
candidate storage/history and permissions. Human restore creates a new code
revision only when the merged candidate is still latest; never overwrite later
work or remove project data. Existing project grant revocation remains available.

Deployment receipt: installed once as `20261229184612_ai_code_approval` (committed
file `20261229183000_ai_code_approval.sql`); do not reapply the local timestamp.
Edge v17 ACTIVE/JWT-on, exact four-file source and all seven new SQL function
source hashes verified. Candidate table is RLS-on, no direct anon/member/service
access, zero rows. Authenticated-only member APIs and service-only provider gates
verified; configuration fingerprint and one active operator unchanged; scoped
Stormbound grant remains inactive pending Ryan’s own MFA/self-grant. Security
advisors add one intentional private RLS/no-policy table and two guarded member
APIs; no new anonymous-definer or password-protection warning. No live project
content was inspected or mutated and no provider calls were used.


### Founder Quick Approvals
Apply `20261229193000_quick_approvals.sql` once through normal apply_migration,
after checking installed versions. This adds private presentation receipts,
metadata-only queue/claim APIs and a contract-checked navigation catalogue v2.
It performs no decisions, project edits, account changes, role assignments,
notification preference changes or provider calls. No new secrets, services or
Edge deployment; existing ask-talia v17 stays unchanged. Publish scoped static
entry points/modules/styles through the existing Pages branch workflow.
Verify new SQL source/grants/RLS and Pages bytes; unauthenticated RPC access must
fail. Never approve real requests for a smoke test. Roll back static files if
needed; retain the additive presentation table and existing pending requests.

Quick Approvals deployment receipt: migration installed once as
`20261229194236_quick_approvals` (source file `20261229193000_quick_approvals.sql`).
Both new function sources and the navigation-v2 hash match committed SQL. Private
receipt RLS is on with zero rows and no anon/member/service direct grants; the
public queue API is authenticated-only and its helper has no direct client grant.
Existing collaboration, studio-review and code-approval function hashes unchanged.
Ask Talia stays Edge v17 ACTIVE/JWT-on; AI configuration fingerprint and one active
operator unchanged. Advisors add one intentional private RLS/no-policy table and
one guarded authenticated definer API; no new anonymous-definer/password warning.
No production request was approved or claimed during deployment verification.


### Explicit chat AI mentions
Check migration history, then apply `20261229210000_chat_talia_mentions.sql` once
through normal confirmation. Adds private chat AI settings/messages/reports and
authenticated scope API/service-only gate, excludes ledger references from public
submissions and updates only the reviewed navigation catalogue. No member, role,
provider secret or flag edits. Deploy ask-talia with JWT on and all four files:
index.ts, handler.mjs, screening.mjs, candidate.mjs. Publish reviewed Pages files.
Verify migration/function source/grants/RLS, Edge version/source and Pages bytes;
use no production test posts or provider calls. Roll back static/Edge to the prior
reviewed release if necessary, retaining additive storage. Never grant scoped
rights, relax moderation or expose a private table to recover an unavailable UI.

Deployment receipt: installed `20261230065930_chat_talia_mentions` and the minimal
expired-run deletion fix `20261230070304_chat_talia_cleanup` (source files
20261229210000 and 20261230071500). No installed migration was repeated. The first
connector confirmation expired; a fresh normal confirmation succeeded, without a
SQL/CLI workaround. Edge v18 ACTIVE/JWT-on and all four files match tested source.
Three new tables are RLS-on with no direct anon/member/service grants; member API
is authenticated-only, generation gate service-only. Source hashes confirm
existing project chat/assistant/code-approval, eligibility, quota core and MFA
functions unchanged. Public submissions filter and navigation v3 are the intended
existing-function updates. AI configuration fingerprint/flags, one operator and
inactive scoped grant unchanged; zero new production requests/consents/reports.
Advisors add three intentional private RLS/no-policy tables and one guarded member
API; no new anonymous-definer/password warning. No real provider, chat or account
test used. Local SQL also verifies deletion after an expired generation; mobile
fixtures verify failed initial eligibility never creates an unintended normal post.


### Private tutor/continuity v2
Apply `20261230110000_private_tutor_continuity.sql` once through normal migration
confirmation after checking versions. Adds private settings columns and private
provider-consent/provenance tables; no account data, roles or enable flags changed.
Preserves private history against shared-ledger expiry. Deploy ask-talia JWT-on
with index.ts, handler.mjs, screening.mjs, candidate.mjs **and free-router.mjs**.
Publish only reviewed private UI/helper/public provider-label files. V1 private
consent becomes insufficient; history/deletion remain available while V2 is requested.
No secret or paid activation is required for tutor/context; OpenRouter stays off.
Rollback static/Edge only to a compatible reviewed V2 release; do not restore a V1
private client against V2 consent without a forward compatibility fix. Never drop
private data, restore unsafe generic free-model routing or relax owner guards.

### Hosted tutor backend receipt — 2026-12-30
Installed migration `20261230073547 private_tutor_continuity` (source
`20261230110000_private_tutor_continuity.sql`) once; Edge ask-talia v19 ACTIVE,
JWT-on, all five source files byte-matched. Live anonymous API/Edge probes denied
401. Private tables RLS-on with no direct anon/member/service grants; route RPC
service-only, consent RPC authenticated-only. Existing chat/project/code/MFA/owner
function hashes unchanged; config fingerprint and one active operator unchanged.
Advisors: two intentional private RLS/no-policy tables and one guarded authenticated
RPC added; no new anonymous definer exposure; existing leaked-password warning
remains. No private content queried. Startup aggregate contained no new diagnostic
record, so OpenRouter key presence remains unverified; no secret was read/changed.
Fallback activation remains blocked by missing pinned free model and unverified
terms/privacy. Static release verification follows GitHub Pages publication.
