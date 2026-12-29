## Current publishing guidance
Follow Ryan's standing instruction in DEPLOYMENT_GUIDE.md. Publish authorized updates after required checks pass unless he expressly asks to hold. The hold for fbc9996 has been superseded. Historical hold statements below describe prior checkpoints.

# Community and creation · local branch

Baseline f87e317. GitHub Pages serves plain modules. Supabase Auth, bs_spaces,
bs_board, bs_dashboard, bs_features, private RPC helpers, artwork slots and
guest catalogue already exist. Posts support replies, votes, bookmarks, reports,
tags, moderated media and private author drafts. None establish team access.
Do not use public post attachments for private files. Voice room policies do
not model project membership. No AI provider approved.

Sequence: extend Spaces and discovery, add gated project membership and private
tasks, connect dashboard and chronological feed, prepare TALIA, test locally.

## Local collaboration pilot

- Dashboard, collaboration.js and ui.js provide project discovery, skills and
  availability, voluntary talent search, applications, invites, team roles,
  GitHub links, a board/list, dated agenda, meeting entries, discussions,
  progress posts, notes, UTF-8 imports and private reviewed contribution history.
  Team data is fetched per visit or Refresh, without a new live channel.
- Idea Lab reuses moderated posts, replies, votes and attachments. Help,
  Resources and Learning circles are topics. Formal proposals need a separate
  permission. A showcase post never creates a team. For the community game,
  submit ideas under Game Development and discuss them before review.
- Community activity pages through authorized board updates. Guest.js and
  index.html show approved announcements and separately published launches.
  Approval alone never publishes workspace content.
- Existing eight Spaces keep their identifiers. Code Space, Animation & CGI
  and Robotics continue to cover software, film and engineering. The first
  migration adds design, photography, business and audio where names and slugs
  are unused. Existing discussion and profile selectors read the catalogue.
  Review these additions before applying. No artwork required. Optional 512px
  square icons in centre.js and centre-cropped banners in learning.js use
  existing artwork storage. Keep key details in the middle third.
- Dashboard, management.js, learning.js and media.js reuse existing roles and
  upload normalization. Member images and shop inventory are unchanged.
- talia.js and supabase/functions/talia are an off-by-default dashboard adapter.
  It only sends explicitly submitted conversation text externally. No tools
  or automatic access to team data. Plan drafts require lead authorization
  and manual copying. No provider, external AI calls or charges in this pilot.

## Operating the pilot

1. Use an isolated test project with the existing schema. Apply
   202612210001_collaboration.sql then 202612210002_talia.sql. Never reset
   live data. Use the staging variables from .env.example and run
   `node scripts/stage.mjs` into a new directory, then
   `python3 -m http.server 8000 --bind 127.0.0.1 --directory site-deployment`.
   Use verified fixture accounts only. The tracked config may target production.
2. In centre.html enable workspaces with project, and activity_feed. Keep
   talia off. Private teams and talent search require active, unmuted,
   verified adult-band accounts. The age band is self-declared.
3. Project teams → Skills, availability & permissions → Proposal permissions
   grants or revokes proposal access for a username. Review ideas in Idea Lab.
   Propose a project from an approved idea or independently. Administrators
   use the Review filter to approve proposals and launches. The lead invites
   discoverable adults or selects Open, Apply or Closed. Role labels confer
   no permissions. Claim a task, move it to Done and ask a different lead
   to verify it. Verification never credits Bits.
4. For a published project, an admin uses Public gallery on its listing to
   publish or withdraw a separately reviewed summary and optional image.
   Review the name too. No repository URLs or private notes are included.
   Department appearance and banners are in the dashboard Control Centre.
5. For a later approved AI pilot only, configure Edge Function secrets as
   listed in .env.example and supply the Supabase runtime keys server-side.
   Use a reviewed HTTPS chat-completions endpoint with a hard provider spending
   cap, deploy talia separately and then enable the flag. Limits are reserved
   before generation, including failed calls. Caps reset at UTC midnight.
   No prompts are saved by the usage table. Assess provider retention first.

## Release safety and priorities

For future releases, snapshot the target DB and check migration
history before release. Publish staged static files only after authorization.
Rollback by disabling the three flags and restoring the previous static build
(f87e317 locally). New department rows persist to preserve memberships. Keep
the additive tables. No extra always-on service. Watch database and transfer
quotas for artwork and workspace reads. Limit per team is 500 entries and
512,000 text bytes, each body at most 12,000 bytes.

1. Before wider release, test hosted auth, storage and concurrency with
   independent accounts. Improve conflict handling, membership handover,
   reminders, moderation of individual team entries and realtime refresh.
   Project voice rooms and private binary uploads including PDF need separate
   access/review policies. Current meetings use dates only. Do not share
   private documents via public post media.
2. Extend onboarding, dashboard presence, structured learning circles,
   project-specific feed filters, project capacity and paginated discovery
   (currently 200 projects). Launch gallery lists 24 most recent releases.
3. Public portfolios, peer endorsements, opportunity listings, project Bits,
   new analytics and professional workflows remain deferred. No new economy
   permissions. TALIA requires provider and hosted Edge verification. No
   commercial features or new games activated.

## Local test results before release
Passed node tests/collab.mjs, tests/talia.mjs (simulated HTTP), tests/browser.cjs
(Chromium with PGlite and local account fixtures), tests/landing.cjs,
tests/guest-access.mjs, tests/voice.mjs (SQL only), tests/stage.mjs,
JS syntax and diff checks. No live provider, device mic or hosted-account test.

## Production checkpoint
Founder authorized publishing the current pilot. Applied collaboration to live
Blank-Space, enabled workspaces and activity_feed, verified 12 Spaces, anonymous
team RPC denial by grant inspection and empty launch gallery. Pages 40d597a
matched all 12 static files in 15cad52. No live member session exercised.
TALIA flag off. Quota migration and Edge Function remain local. Prior Pages
commit 963f326. Do not replay the collaboration migration.

## Workspace follow-up · published

Apply 202612210003_workspace_sync.sql after collaboration and before serving
the updated dashboard. It adds a private change counter and a member-only
revision check independent of the optional TALIA migration. Only visible,
open workspaces check every 25 seconds (60 in lightweight mode), on reconnect
or when the tab becomes visible. This is polling, not push delivery. A failed
network check retries without clearing edits. Confirmed loss of access clears
the view, including unsaved work. An offline browser cannot detect revocation
until it reconnects. Backend reads still require current membership.

My tasks sorts open assignments by date, with overdue and today labels in
local time. The selected tab survives refresh. Changes during editing show a
refresh notice. Finish drafts before manually refreshing. No draft content is
saved to browser storage. For rollback restore the prior dashboard.html,
dashboard.js and collaboration.js together. Leave the additive schema in place.

Passed node tests/collab.mjs, node tests/browser.cjs, node tests/stage.mjs,
module syntax and diff checks. Local SQL accounts tested revision changes and
denials. Chromium exercised tab persistence, draft preservation on a simulated
online event and clearing a disabled workspace. No live member-session test.

Published workspace_sync and Pages 1a160cd with founder approval. Verified three active triggers, RPC grants and byte matches for all three files from 3a43008. Previous Pages release 40d597a.

## Navigation simplification · published

Primary desktop destinations are Home, Community, Create, blank.play and Bits
Shop. navigation.js supplies the grouping and shared profile/community links.
navigation.css contains shared section tabs and phone bottom navigation.
Desktop sidebar collapse is temporary and does not change account preferences.

- Home prioritizes projects, Spaces, approved announcements and events, with
  authorized activity and room occupancy from existing RPCs. Rewards and
  challenges are disclosed on demand. Their open state survives reward claims.
  An optional guide introduces Meet people, Build something and Have fun.
- Community includes discussions, activity, departments, events, people and
  the existing voice menu. Create links to the existing team directory, ideas,
  learning and showcases. No second project database or duplicate directory.
- blank.play exposes radio alongside existing games. Shop tabs expose
  inventory, rewards and rankings. The visible balance opens the shop.
- Notifications includes mentions. Settings links to suggestions, safety,
  the optional tour and role-authorized administration. Profile remains in
  the sidebar and mobile bar. Existing hash URLs remain usable.
- Mobile uses Home, Community, Create, Play and Profile at the bottom.
  Voice strips and voice menus sit above the bottom bar. Account utilities
  remain in the top menu. Shared navigation also appears on profile and
  community pages. Desktop Ctrl/Cmd K focuses the existing search.
- Search adds page and department shortcuts while preserving authorized
  member/content search. Game name queries link to the existing searchable
  game library.

No new friends system, opportunities board or AI activation. These were not
operational in the baseline. No backend changes, migrations or artwork changes.
Existing uploads and moderation use their existing pages and permissions.
Private project voice and PDF uploads remain deferred.

Within dashboard hash routes the existing shared voice manager stays mounted.
Community and profile remain separate HTML documents. Navigation across those
documents has the existing browser/session limitations and is not claimed to
preserve live audio seamlessly. No cross-network audio testing in this update.
Voice presence and authorization policies are unchanged.

Founder approved publication. Release includes navigation.js and navigation.css
together with dashboard.js/css/html, community.html, profile.html and ui.js.
Rollback these files to 88e78fd together. No database rollback needed.

Navigation verification passed:
- node tests/browser.cjs — local PGlite transport plus Chromium, including
  five desktop links, sidebar collapse, team workflows, purchases/equipping,
  mentions, community and 360px routes. Fixed disclosure state after rewards.
- node tests/navigation-shell.cjs — profile/community shared navigation at
  360px and 1280px, with page logic isolated. This checks layout and links,
  not real authentication or media upload.
- node tests/stage.mjs, module syntax and git diff --check passed.
Mobile screenshot inspected. Profile save/upload backend unchanged; no new
live profile upload, cross-network call or independent hosted account test.

Published Pages 1e7c47cc8f7ced6f15e9c6ee25efd7f12e59a524. All eight public files matched the tested local commit 2653e85. No database changes. Prior release 1a160cd. Live member-session testing remains outstanding.

## Create tab spacing fix · production release
Reproduced tab text overflowing at 320px. The shared section links now keep
their natural width and scroll horizontally instead of shrinking under text.
Added a stylesheet version to dashboard, community and profile HTML.
Regression coverage checks text bounds, tab separation, page overflow and
keyboard activation at 320/360/390/1280px and 100/150% text sizes.

Founder authorized publication and requested automatic publication of future completed, tested website updates. This supersedes the earlier per-release approval preference for routine website updates. Paid services and destructive actions still need specific approval.

Pages 6b6dd189e4486c164cc89968ec30cd3b5c686365 verified against all four files in 6bbcc09. Layout tests passed at four widths with larger text before publication. No database changes.

## Public install and Community profile shortcuts
One footer install control uses the current manifest/icons. Captures the
browser install event and offers Android Chrome, iPhone Safari and Windows
Chrome/Edge steps when no prompt is available. Hides after installation.
Native events tested through browser simulation, not real device installation.

Community names and portraits for discoverable members invoke profile-card.js,
the extracted existing dashboard card, via the same bs_member_card RPC.
Backend privacy/block/age policies unchanged. Legacy schema stays unchanged.
No migrations or new dependencies. Profile, media, report and block actions
reuse existing services. New CSS/control code and HTML version strings only.
Passed tests/install.cjs (simulated install events), tests/browser.cjs
(local PGlite privacy checks and Community directory profile interaction),
JS syntax and diff checks. No real-device OS install or live account test.

Published only eight runtime files as Pages a7a34f817277082218f8143d8abb2f90dd47cd43. All eight matched fc80510 on the live site. No database or manifest changes.

## Install follow-up
Public install control matches navigation link typography, spacing and
hover/focus styles. Account contains the same action on desktop and mobile.
install.js uses delegated handling and an installed-state refresh when the
dashboard rebuilds navigation. Both pages use the same platform instructions.
Passed tests/install.cjs and BS_INSTALL_ONLY=1 node tests/browser.cjs,
syntax and diff checks. Real OS installation remains unverified.

Published only the five install follow-up runtime files as Pages abf7223ab4716c5c34a64c57ef1d7ebca452ee20. All five verified against d559e5f.

## Home first activity and proposal review notifications
Home now has one Start your first activity card for incomplete onboarding.
It picks an incomplete published Beginner exercise in the chosen Space, or an
introduction in that Space's existing discussion channel. The tour is secondary.
Project summaries no longer add a second beginner prompt on Home.

202612210004_proposal_notifications.sql adds private per-reviewer delivery
records with a unique recipient/project key. Successful creation or transition
into Review queues an alert atomically, without backfilling old proposals.
Recipients match the current admin and adult account eligibility used by the
workspace review flow, excluding blocked relationships. Reads recheck role,
membership, feature flags, account restrictions, notification preferences and
project Review status. Alerts carry a generic message and an exact workspace
link, not titles or proposal details. They merge into the existing dashboard
notification centre and existing read/unread preferences. Opening Notifications
refreshes delivery data without needing a browser reload.

Local tests include deduplication after failed proposals/repeated reads,
reviewer role revocation, regular/department-leader/minor exclusion, blocking,
feature shutdown, direct table denial, exact links and the single Home card.
No new paid services or notification sounds.
Passed node tests/collab.mjs and BS_FIRST_REVIEW_ONLY=1 node tests/browser.cjs,
module syntax and diff checks. Browser uses local authenticated fixtures.
Verified new alert retrieval without reload and direct proposal navigation.
No real-member or cross-device notification test performed.

Published proposal_notifications on live Blank-Space. Verified trigger, dashboard integration and denied direct reads without creating production test proposals. Pages 48705d80683e3deb0c0cc9bfcf923e7b1d4a684c matches all three runtime files in 909cc28. Previous release abf7223.

## Project action alerts and My Projects · published

Assumed project workflows for this small follow-up. An optional scope question
about site-wide queues was sent. The original hold was superseded by Ryan’s later publishing instruction.

Audit of project requests:
- Proposal Review already alerted authorized admins. The existing delivery
  table and dashboard bell aggregation are retained.
- Launch review had no alert. It now targets eligible founder/admin reviewers.
- Team applications had no alert. They now target the responsible project lead.
- Invitations and joining/approval into a team had no member alert. Both now
  notify the affected member. Automatic creator membership during initial
  proposal creation does not generate a redundant joined-team alert.
- Task assignment/reassignment now notifies the new assignee and notifies
  the previous assignee when their assignment changes.
- Completing another member's task now requests verification from its lead.
  The pending review alert hides after verification or reopening the task.

202612210005_project_action_alerts.sql extends proposal_alerts in place. Existing
proposal rows retain event_key=proposal. Meaningful row transitions generate
an event key shared by that event's recipients. Repeated same-state mutations
do not generate alerts. A genuine new reassignment/review cycle is a new event.
No new public endpoint sends alerts. Delivery happens inside authorized action
transactions. Reads recheck current role, joined/invited membership, flags,
blocking and account eligibility, notification preference and pending status.
Messages contain no project names or private submission/task content.

New links open the exact project, application member or task. Board and
Discussions have separate URLs. A private bs_my_projects RPC supplies joined,
accessible workspace names/IDs only. The sidebar has a My Projects disclosure
and the mobile Community overview links to the same joined-workspace page.
The text Community channel list also links there. Discovery remains separate.
Workspace access checks and browser manager cleanup remain in place.

Other audited queues remain uncovered by these new alerts:
- Idea Lab and suggestion lifecycle review is administrator-managed.
- Media uploads use independent administrator review.
- Course submissions use independent administrator review.
- Member reports, content concerns and moderation appeals have existing
  authorized review queues and member-facing status. No new reviewer alerts
  were added for those queues in this project-scoped pass.
No functioning marketplace/community-game submission approval flow was found
in this scope. No placeholder workflow was introduced. Approval/rejection
result notifications are not expanded beyond the requested team events.

Verification passed:
- node tests/project-actions.mjs — founder/admin proposal and launch review,
  project-lead application/task review, invitations, joins, assignment and
  reassignment, retry deduplication, removal, flags and nonmember/teen exclusion.
- node tests/collab.mjs — existing collaboration and proposal alert regression.
- BS_ACTIONS_ONLY=1 node tests/browser.cjs — sidebar and mobile Community
  access, Board/Discussions links, task bell link and nonmember exclusion at
  desktop and phone widths, using local SQL and authenticated account fixtures.
- Module syntax and git diff --check.
No real-member, hosted Realtime or device test. No live DB or site changes.

Before a future approved release, apply the new additive migration to staging
then serve dashboard.js/html/css, collaboration.js, community.js/html and
navigation.js together. Rollback can restore proposal_notices and alert_reviewers
from 202612210004, remove only the new team/task triggers, and restore the prior
runtime files. Preserve the extended inbox records and columns.


## Verified project actions release
Ryan superseded the fbc9996 hold. Applied project_action_alerts to live
Blank-Space and published reviewed runtime, migration, test and guidance files
as GitHub Pages 70b68e748b3af6442b7468624d3f29f9125a0239.
All seven runtime files matched abdd8d6. Verified three live alert triggers,
inbox RLS, denied direct inbox/delivery access and empty results without identity.
Anonymous HTTP access to My Projects returned 401. No production test
notifications or member records were created. Real-member notification delivery,
cross-device behavior and live role changes remain unverified. Other
media/course/moderation queue alerts remain outside this project release.
Standing instruction is recorded in DEPLOYMENT_GUIDE.md and linked from README.

## Empty call panel over mobile navigation
Reproduced private voice pane rendered empty while the initial list request was
pending. Failed idle polls did not render the pane, leaving it visible.
voice.js now initializes it hidden. Real call controls still render from the
existing state manager. Dashboard mobile CSS positions visible private controls
above bottom navigation. No call, permission or database logic changed.
Passed tests/voice-bar.cjs at 360/390/1280px for pending/failed/empty state,
incoming controls and nonoverlapping navigation, using simulated call state.
Module syntax and diff checks passed. Real-device audio not tested.

Published blank-panel fix as Pages 7d50ec72c24f11fb31c615a7bcdca4f7ec64e4f0. All four live files matched 7f596bb. No backend changes.

## Explicit sign-out scopes
Dashboard Account/Settings and Profile normal sign-out use Supabase
signOut({scope:'local'}). A separately labeled Sign out everywhere control
confirms first, then uses scope:'global'. Both controls prevent concurrent
requests and preserve failure feedback/retry. Profile retains its unsaved-edit
guard. Redirect destinations remain dashboard → index.html and profile →
index.html#join. Suspended profiles retain both exit choices. Recovery and
server-side account-security code is unchanged. No database migration.
Verification uses mocked Auth only. No Ryan or Talia session is signed out.
Passed BS_SIGNOUT_ONLY=1 node tests/browser.cjs on desktop/mobile for both
Account and Profile, including local/global options, cancellation, error
results, thrown errors, retry/redirects and no horizontal overflow. Module
syntax and diff checks passed. Actual Supabase token revocation, Auth change
events and behavior across real devices/sessions remain untested.

Published only four sign-out runtime files as Pages ad0bf51c00ce255e113b2bd3f7bb5a61df7c7fde. All four matched cc5a503. No live Auth calls, backend changes or real session sign-outs were performed.

## Private project Chat
One text stream per project; no new rooms or voice. Chat sits next to Board,
while Discussions remains the existing longer-update workspace view.
202612210006_project_chat.sql adds private message and read-cursor tables.
The RPC checks current joined membership, verified adult eligibility, project
and chat flags, blocking and project access on each list/send/seen call.
Project-row locking serializes chat operations with membership changes.
Removed/nonmembers and guests cannot read, post or mark messages read.
Archived chats are read-only. No chat is exposed through public posts/search.

Plain-text messages have 1200-character and per-project 10000-message limits,
a two-second send throttle and idempotent retry IDs. Recent messages load 60
at a time. Earlier history can be paged; polling pauses while reading history.
Visible active Chat checks every 8 seconds (20 in lightweight mode). Workspace
access checks still run while history is open. No new Realtime channels.
Leaving Chat clears its timers/listeners. Failed or revoked reads clear visible
messages. Previous authorized content may remain visible until the next check
or while offline. No promise of instantaneous offline revocation.

My Projects adds Chat links and an unread dot. Unread state is server-derived,
ignores own/blocked messages, and clears only after visible messages are fetched
and their cursor acknowledged while the tab is visible. Opening another
workspace tab does not mark Chat as read. Updated cursor writes avoid repeats.

Founder DM blocker:
No dedicated Messages service, conversation tables, connections/friends store
or Messages UI was found in this repo or the live schema. Current selected-
audience Community posts require discoverability/opt-in and allow moderator
review, so they cannot satisfy participant-only founder DMs by adding a picker.
No founder privacy bypass, picker or new DM system was shipped. A clarification
asks whether to build a dedicated private Messages system or hold the DM part.
Existing founder/ordinary selected-message permissions remain unchanged.
This is a partial delivery of the request, not a completed founder-DM feature.

Passed node tests/project-chat.mjs, node tests/project-actions.mjs and
BS_PROJECT_CHAT_ONLY=1 node tests/browser.cjs plus syntax/diff checks. Local
fixtures tested member/teen/nonmember/removed-member denial, direct table
denial, duplicate sends, unread clearing, feature flags and desktop/mobile
Chat/Discussions separation. Browser Auth and database transport are isolated.
No real devices or live-member messages were used.

Published project Chat as Pages af3e96c475396cab236cc4d07ed7a0fca397dd09 after applying project_chat to live Blank-Space. All five runtime files matched 1dbb9d5. Verified inbox RLS/grants, protected message writes and anonymous Chat HTTP 401. No live-member test messages were created. Founder DM remains blocked as documented above.

## Opt-in direct member inbox
This supersedes the earlier founder-DM blocker. New Messages are separate from
project Chat and all existing posts/selected-audience messages. No access policy
for older content changed. 202612210007_direct_messages.sql adds private tables,
two authenticated RPCs and direct_messages (initially false).

Entry points are Community (including its phone view and text-channel list),
Account, and Message actions on discoverable member directory profiles/cards.
A profile Message action opens an accepted conversation, a pending request,
or the request screen. Hidden profiles remain inaccessible via bs_member_card.
The founder's server-gated picker can find opted-in private members by UUID,
username and display name only. Ordinary finders require discoverability.
Neither sender nor founder can send text before explicit recipient acceptance.

Requests are opt-in after the exact inline safety note is acknowledged.
The first release is for verified, unrestricted adults only. Messages are
plain text (1200 chars), with send idempotency, two-second throttling,
200 sends/day and 10 new requests/day. Declined/closed pairs cannot be
re-requested. Opt-out stops requests, sends and DM contact alerts; participant
history can remain readable. Either-direction blocking denies contact and
conversation reads. Received messages can be reported to the founder.
Closing retains history. No new image, file, audio or voice support.

Default reads are strictly participant-only, including for administrators and
moderators. Safety review is a separate founder-only RPC/tool in Control Centre.
The report queue shows reference IDs/times only. A report authorizes reading
one exact reported message. An investigation requires a case reference, reason,
exact conversation, at most a 24-hour content window and expires after 7 days.
Each read requires a reason, is limited to one specified message and creates
a private review record plus an existing administrative audit reference.
Reads are throttled to ten seconds and 20/day. Cases can be closed with a
recorded reason. There is no safety transcript search, bulk read or export UI.
DM access records cannot be modified by client roles.
Participants see access notices in the inbox even after opt-out or blocking.
The bell also groups eligible safety notices. This does not prevent a database
operator with server credentials from accessing storage outside application
controls. The app grants no such credentials.

The bell derives one incoming request alert and one unread group per
conversation for the intended recipient, without bodies. Exact conversation
links are checked again on read. Marking visible messages read clears the
unread group. Polling occurs only in the active visible conversation (10s,
20s lightweight), and stops on navigation. Earlier-message browsing pauses
polling until refresh. Read failures clear rendered messages. Offline browsers
cannot immediately learn of revocation. Lists show 100 recent conversations
and 50 messages per page. No promised background push or offline delivery.

Terms & Conditions and Privacy start with Direct messages and safety review.
The exact note is shown inline, with opt-in and links, without an onboarding
popup. Policy remains a draft for legal review.

Checks passed:
- node tests/direct-messages.mjs using isolated SQL fixtures. Covers opt-in,
  no pre-accept text, founder/private recipient lookup, hidden-profile refusal,
  ordinary/moderator/admin nonparticipant denial, teen exclusion, opt-out,
  blocking, grouped recipient-only alerts, read clearing, reports, narrow
  safety reasons/scope/closure, participant transparency and protected audits.
- BS_DM_ONLY=1 node tests/browser.cjs. Covers inline acknowledgement, founder
  outreach without discovery, request/accept/write, bell links, Community
  Messages entry and Message controls on profiles/cards at 360px and 1280px.
  Checks policy first sections and phone overflow. Auth/transport are fixtures.
- node tests/dm-safety-layout.cjs with mock report data. Covers required
  report/reason fields, safe text rendering, phone/desktop layout and absence
  of export controls.
- Module syntax and git diff --check.
No real-member messages or live sessions were inspected or changed by tests.
Actual device behavior, live multi-account delivery and legal review remain
unverified. Existing static/SQL fixture regressions ran during browser setup.

Release order: apply the additive migration with direct_messages disabled,
publish matching runtime and policy files, verify grants/RLS and anonymous
denial, then enable direct_messages with a release reason. Existing users
remain opted out. Rollback disables the flag and restores prior runtime files;
preserve inbox/review/audit records. No new paid service or provider key.

## Verified inbox release
Applied direct_messages on live Blank-Space and published ce824878d5c204aebd6775f70615afafe8334b16.
All eleven runtime/policy files matched a8eb8bf. Verified seven RLS-protected
tables, denied direct message/audit writes/reads for client roles, anonymous
inbox/review HTTP 401 and the server founder gate. Then enabled direct_messages.
At verification there were zero opted-in accounts, conversations, messages and
safety reads. No real-member messages or sessions were used for testing.
Actual member/device delivery and legal review remain unverified.

## Shared project Python file
Implemented one canonical main.py under each joined workspace's Notes & files.
The lead and explicitly designated project code admins can create/save;
founder status alone grants no access or editing. Current joined eligible
members read/copy/download. Archived projects are read-only. Team removal
resets explicit editor permission. Snippets continue through Chat/Discussions
for manual merges. No execution, auto-merge, service, public file link or cost.

Additive 202612210008_shared_project_code.sql adds private immutable revisions,
team.code_admin, and authenticated bs_project_code. Every read/save/role change
checks current membership, eligibility, blocking and feature switches. Locked
project rows and expected_revision reject stale saves without overwriting.
Revisions retain author/time, bounded to 64 KiB each and 500 per project;
the UI lists the latest 50. Source is textContent and exact UTF-8 clipboard/
local Blob download. Copy/download reauthorize. Failed saves retain the draft.

Passed node tests/shared-code.mjs (SQL authorization/revision fixtures),
node tests/shared-code-layout.cjs (360/1280px mocked component tests),
BS_SHARED_CODE_ONLY=1 node tests/browser.cjs (actual workspace + local fixture
RPC integration, including existing SQL regressions), node tests/project-chat.mjs,
module syntax checks and git diff --check. Initial fixture rejoin attempted an
unsupported direct join after removal; corrected fixture membership setup.
Chromium needs execution outside the sandbox; no real sessions were used.
No live Stormbound project data was read, modified or unarchived.

Real devices, live multi-account Auth, and simultaneous separate database
clients remain untested. Conflict behavior is tested with stale revisions.
Previously authorized copies remain on the recipient's device. Navigating
away from this simple editor can discard unsaved text; copy drafts before
switching workspace tabs. No offline editor or automatic merge is promised.

Published shared_project_code to live Blank-Space and scoped Pages commit
 aeeed5c9f46e19c10c6d913674acfab69449d01c. All five live runtime files match
ba48f68. Verified RLS enabled, direct table reads denied to member/guest roles,
RPC denied to anon and granted to authenticated, revision trigger present,
code_admin defaults false, and anonymous HTTP request returns 401. No live
project records, team permissions or member sessions were changed for testing.
Supabase advisory flags the intentional RPC-only definer and deny-by-default
private table pattern; existing leaked-password protection warning remains.

## Messages bubbles and disclosure cleanup · separate UI release
Ryan clarified that repeated disclosure was the clutter. Founder lookup remains
in its original inbox location and safety review remains in Control Centre.
Returning threads show a compact Message requests & privacy control; the full
safety note and Terms link remain inside it. First opt-in expands the note.
A per-account local presentation marker remembers confirmed acknowledgement;
existing opt-in or conversation history also establishes prior acknowledgement.
The marker grants no access. Clearing browser storage can show the note again
for an opted-out account with no conversation history. Actual safety-access
notices remain unchanged and visible through the existing notice flow.

Own messages align right with theme accent tint; received messages align left
with neutral tint. Text labels supplement alignment/color. Quiet semantic times,
keyboard-accessible per-message reference/report menus, inert multiline text,
indentation and mobile wrapping are preserved. Backend, dmSafety implementation,
report operations, blocks, opt-in requirements, audit logs, Terms and notification
logic are unchanged. No migration, service, dependency or cost was introduced.

Passed node tests/messages-ui.cjs with founder/regular fixtures at 360/1280px
in light/dark modes: first use, returning opted-out history, remembered confirmed
acknowledgement, Terms access, unchanged finder placement, actual safety notices,
4.5:1 body/time contrast, bubble alignment/labels, inert Unicode/indented text,
keyboard reporting and no overflow. Passed BS_DM_ONLY=1 node tests/browser.cjs:
request/accept/send, existing notification links, profile actions and mobile/
desktop access with isolated Auth/RPC fixtures, plus existing SQL regressions.
Syntax and diff checks passed. Earlier runs used an interim Founder tools label;
final fixture and integration runs passed after restoring the original tools.
No real-member messages were read. Real phones and live multi-account Auth
remain untested. Release is separate from the shared Python-file update.

Published the separate Messages UI release as Pages
02d67a2de8a9beeaa3da2b6326e12b94ba2940da. All four live runtime files match
00408ad. Verified the live Terms still begins with Direct messages and safety
review. No database, live session or member-content changes were made.

## Project phased Board and decision polls
Reused workspace/task/notification systems. Board replaces redundant List and
My tasks tabs with ordered phases and an assignments/unassigned filter. Existing
tasks read as Phase 1 through a column default, with no task UPDATE or backfill.
Task assignments, completion, history and alert triggers remain intact. Overall
and per-phase progress derive from task states; current phase expands, others
collapse except task deep links. Project status/phase controls are secondary.
Discussions contains lightweight private decision polls with 2–6 options and one
changeable vote/member. No new tab, chat system, dependency, service or cost.

202612210010_project_plan.sql adds private phase/poll/vote tables and a guarded
RPC. Joined eligible leads/site admins manage phases and assignment. Plain role
labels and code-editor grants do not elevate rights. Members can vote and read;
nonmembers/removed members are denied. Archived projects are read-only. Removed
members' retained votes do not count. Same-choice voting is idempotent; changes
are throttled. Existing workspace revision polling refreshes the view.

Passed tests/project-plan.mjs for pre-migration record preservation, Phase 1,
phase order, admin assignment alerts, membership, private voting and archive.
Passed BS_PLAN_ONLY=1 node tests/browser.cjs at 360/1280px: phased board, filters,
unassigned visibility, poll creation/results, automatic completion/current phase
and no overflow. Fixed explicit select labels and fixture cooldown handling.
Passed project-chat.mjs, shared-code.mjs and project-actions.mjs regressions,
module syntax and diff checks. No real project/task/message content was read or
edited for testing. Real phones and live multi-account behavior remain untested.
Old default browser assertions were updated for the intentionally consolidated
Board; the focused branch ran, not the entire browser suite. Polls live in
Discussions; there is no separate poll room or new background subscription.
Also passed BS_PROJECT_CHAT_ONLY=1 node tests/browser.cjs after the new plan
migration, covering Chat/Discussions separation, unread clearing and removal
revocation on desktop/mobile. No shared-code or notification API was replaced.

## Small Home/project/Space visual polish
Scoped neutral card spacing, hierarchy, borders and subtle static depth. Reused
existing palette values as display tokens for Code blue, AI violet and Game Dev
orange; other Space accents still use configured colours. Only small labelled
markers are coloured. Stored Space configuration, logo, navigation, permissions,
notifications and all database data are unchanged. Home/My Projects now label
joined links Open Board, with separate pending-invitation/application actions.

Captured and visually compared settled before/after Home and Spaces at 360px
and 1440px using synthetic signed-in fixtures. Passed node tests/visual-polish.cjs
for dark/light/contrast/lite/OS-reduced-motion modes: no horizontal overflow,
4.5:1 card text contrast, keyboard focus, touch target, retained colours, neutral
backgrounds, Board/invitation destinations, My Projects/Chat unread link and
Space discussion navigation. Syntax and diff checks passed. No new dependency,
font, artwork, animation or database migration. Shadows disable in lightweight,
quiet/reduced-motion and high-contrast modes. Real devices/auth sessions remain
untested. This fresh public checkout lacks tests/platform.mjs, so the historical
DB/browser suite could not run; the focused UI fixture test is self-contained.

Published visual polish as Pages 3d9cdfc8abe44c4d8bfddb15d60523938f19585b.
All five live runtime files byte-match reviewed local commit 2f51274. No backend
writes, configuration changes or real member-session tests were performed.

## Ask Talia · public correction · disabled candidate
Supersedes the initial private-AI design before it was shipped. One shared public
feed with random aliases; signed-in adults submit after explicit public/provider
consent. Guests read only pairs published after question review and AI-answer
review. Existing Talia member and DMs are untouched. Human moderation uses a
narrow new queue, audited approvals/removals, author deletion and member reports.
Task help only navigates to the public summary form; no private text/ID is copied.
Authenticated native-fetch Edge Function supports Groq and guarded optional
OpenRouter :free fallback; no Gemini, paid routes, tools or auto posting.
DB/server flags default off; missing keys are safe disabled states. No activation.

Tests use fake content and mock providers; PostgreSQL 17.12 runs locally on a
private Unix socket for real concurrent quota tests. The temporary test binary
is outside the repository and is not a runtime/application dependency. Automatic
review rejected adding a production fixture schema; that operation did not run.
No production test infrastructure or real-member test data is created.

Passed node tests/ask-talia.mjs with mock Auth/providers, including unsupported
models/paid/Gemini rejection, consent and age errors, disabled states, zero-price
fallback guards, bounded outputs and no fallback on safety/network/auth failures.
Passed python3 tests/ask-talia-postgres.py against local PostgreSQL 17.12: real
concurrent global/user submit and generation budgets, two-unit fallback reservation,
role/RLS/age/unknown/unverified denial, dual review, public field allowlist,
reports/audits, author deletion, expiry and stale-run protection. Passed
node tests/ask-talia-ui.cjs at 360/1280px light/dark including moderator controls,
public preview/consent, inert rendering and no-copy task navigation. Passed the
existing visual-polish dashboard/navigation fixtures. Syntax/diff checks passed.
No real accounts, private member text or provider credentials were used in tests.
Live model quality, real provider calls, real-device/Auth sessions and provider
policy acceptance remain unverified. Some legal pages were inaccessible; Groq
free-account eligibility is NOT asserted. See deployment guide before activation.

Deployment limitation: apply_migration did not complete on three attempts; each
exec runtime lost the outstanding result. Read-only checks confirmed feature
tables/functions and migration entry are absent, and no matching DDL is running.
No alternative SQL write path was used. The authenticated ask-talia Edge Function
was deployed with verify_jwt=true, but the new database API is not installed.
The public page therefore has an explicitly tested setup-incomplete/disabled
state. Keys/AI/provider processing and publication remain unavailable. The tested
migration must still be applied before any future activation. This is a partial
backend deployment, not an operational public chatbot.

Published source/disabled UI as Pages 8e596b303d67ed282910cc23408460f8368a2690.
All ten live runtime/policy files match bb718f1. Retrieved deployed ask-talia
Edge source matches reviewed index.ts/handler.mjs; JWT verification is true.
Anonymous Edge request returned 401. New public database RPC returned the
expected 404, confirming the migration is still NOT installed. No provider,
secret or enable-switch activation occurred. UI explicitly says setup incomplete
and requests disabled. Production migration is the remaining deployment blocker.
Temporary local PostgreSQL server stopped after successful fixture tests.


## Founder daily-cap exemption · static-only revision
Revised the existing UNAPPLIED Ask Talia migration. Founder identity uses only
bs_private.admins.is_leader for the request author, not all admins or the
moderator generating someone else's answer. Only site daily-cap checks skip;
all safety, rate/concurrency, age/consent, moderation and free-provider guards
remain. Founder usage counts separately in daily founder_submissions/requests;
member aggregates never reset/decrement or gain capacity from founder activity.
Per-author counts include all activity. Public disclosure clarifies the limits.
Local PostgreSQL fixtures passed founder/member/admin/forged-claim, distinct
counters, full-member-aggregate, role revocation, concurrent/rate, age/consent and
disabled/moderation tests. Mock provider/claim rejection and rate-limit fallback
guards passed. No production SQL/test DDL, provider/key activation or Edge
redeployment is authorized/performed. Only tested static/source changes publish.
Public AI UI fixtures passed at 360/1280px light/dark, including the quota notice
and disabled/setup-incomplete behavior. Mock provider tests retain fail-closed
rate-limit behavior without fallback and reject client founder/role claims.
Published static/source revision aa3d527c2d3a4a9aa407e3e160874eaf536ec9e5.
Both live public-AI static files byte-match cebffea. No Supabase write, production
migration, Edge redeployment, secret update or provider activation was performed.
The exemption is prepared/tested only; Ask Talia remains disabled.

## Automatic Ask Talia v2 · local checks complete, disabled release
Replaced routine human approvals with production GPT-OSS-20B strict input/output
classifiers and pre-provider local secret/PII screening. Both allows are required
for publication; uncertainty, malformed JSON, errors and safety denials fail closed.
Every model attempt is counted; 3/4 units reserved atomically, founder-only daily
exemption preserved with separate member aggregate, single-flight/rate/global slots.
Public project summaries and authored sanitized code/error use an exact public
preview; no private project/task/DM reads or autonomous actions. Exceptional
report/remove remains audited; no manual publish bypass after the v2 migration.

Existing 202612280001 installed per Ryan. New 202612280002_ask_talia_automatic.sql
is additive/local-only, with default-off automatic_enabled. Edge also requires
new ASK_TALIA_AUTO_ENABLED (absent/false). Saved keys/config not read or changed.
No production SQL/test DDL, real-member data or live provider requests performed.
Passed: node tests/ask-talia.mjs; python3 tests/ask-talia-auto-postgres.py (local
PostgreSQL incl six independent concurrent connections and direct-role denial);
node tests/ask-talia-ui.cjs (360/1280 light/dark); node tests/visual-polish.cjs
(existing Home/project/mobile/nav/access fixtures incl contrast/lite/reduced motion);
node --check modified runtime modules and git diff --check. Initial test-only
RLS assertion/selector issues corrected. No outstanding observed test failures.
Deployment: scoped static/Edge may ship disabled; migration/activation separately
held. Real classifier accuracy/adversarial evaluation, physical phones and live
authenticated behavior unverified. Production-model/strict-schema docs verified;
actual safety readiness is not inferred from model availability.

Release verified: e70fa30341d832b6f203cbfc2dc9d45115d83ea4, GitHub Pages build
built. Live ask-talia.html/js, talia.js, management.js, dashboard.html/js and
guidelines.html byte-match local tested tree 828a73329cfce73cc9ef89e698f0705b774b432c.
Supabase ask-talia Edge v8 readback matches all three tested source files;
verify_jwt=true, unauthenticated endpoint HTTP401. AI remains disabled: no v2
production migration, secret changes, provider calls or enable flags performed.
Local PostgreSQL fixture server stopped. Remaining: separate SQL/activation
approval, real classifier safety evaluation and physical-device validation.

## Home + shell facelift · verified for release
Changed dashboard HTML/CSS/JS, new dashboard-visual.js (original SVG only), and
projectHome presentation using existing authorized open RPC. No database/backend,
AI, public landing, PWA or deployment configuration changes. Existing uploaded
Space icons, all Spaces/actions, conditional navigation and mobile bottom bar
preserved. No counts fabricated. Static disabled Ask Talia card matches release.
Checks: node tests/visual-polish.cjs at 360/390/1440 across light/dark/contrast,
custom orchid, lite/reduced-motion; keyboard focus/Enter, sidebar Escape, joined
Board, pending invitation, My Projects/Chat/unread and Space links; task progress
from fixtures and denied-read fallback. Final narrowed recapture/check after
spacing/art fallback. Screenshots /workspace/facelift-review/before/after-*.png.
Syntax checks and git diff --check passed. No real-member sessions or physical
phone tests. Deployment result to be recorded after live-file verification.

## Brighter Home + shared shell · scoped visual revision
Based on main d8bdf9b; founder-only pilot migration preserved, never reapplied.
Changed CSS, original hero SVG gradient, cache versions, and pilot card wording
only; existing real content/actions and authorized project progress are unchanged.
Before/after fixture captures: /workspace/vivid-review. Contrast checks include
worst gradient highlights; amber/custom-theme tint adjusted to retain >=4.5:1.
High contrast removes decorative gradients; low-perf/reduced motion keeps effects
static and omits depth shadows. No dependencies, image batches or backend calls.
Passed node tests/visual-polish.cjs: 360/390/1440, dark/light/high contrast,
custom orchid, lightweight/reduced motion, keyboard Enter/focus, sidebar Escape,
Board/invitation/Chat/unread/Space links, overflow, and gradient text contrast.
Syntax and git diff --check passed. Physical-device/member-session behavior was
not tested; all visual data came from fixtures. Release verification follows.

## Shared site visual system · styling only
Synced main 8c2059b (retains d8bdf9b founder pilot). Shared vivid-site.css and
body/link integration across all nine HTML entry points. No application JS,
Supabase, auth, AI, migrations, data, dependencies or deploy config changes.
Route-specific content tokens/corners/buttons/tabs/progress for workspaces,
learning, shop/play, alerts/settings/admin; Community feed/composer/directory;
profile summary/editor; DM own/other bubbles; Ask Talia public page; public
landing/guest sections, wallet, policies/updates/offline. Uploaded art and
state-dependent game tiles retain precedence; gameplay palette is not rewritten.
Fixed discovered legacy light-mode notice/bio/public-section text contrast and
light-high-contrast Community labels in the shared layer. Test artifacts and
before/after fixture captures: /workspace/site-visual-review.
Passed focused fixtures: tests/site-visual.cjs at 360/390/1440 in dark/light,
dark and light high contrast, orchid; reading-text contrast >=4.5:1, overflow,
keyboard controls and existing links. Actual component regressions passed:
tests/messages-ui.cjs, shared-code-layout.cjs, dm-safety-layout.cjs,
ask-talia-ui.cjs and visual-polish.cjs (incl lightweight/reduced motion).
All nine HTML documents preserve script contents/sources. No live member sessions,
physical devices, multiplayer/audio or backend writes were exercised. Production
verification will compare static files after the normal Pages build.

## Ask Talia + profile presentation · focused revision
Synced df344c1; founder pilot/migrations/backend untouched. Ask-only CSS and JS
presentation add whitelisted same-app return navigation (query stripping, safe
Home fallback), compact public chat, chronological approved pairs, explicit sender
labels/times, compact consent and expandable unchanged policy details. Optional
public source/code stays available; no private context fetch or provider calls.
Profile-only layout CSS and semantic grouping retain every input/button attribute,
original profile.js, save/readback, privacy/age, local/global sign-out and unsaved
handlers. Equipped artwork sources/colors are not overridden; high-contrast
cover suppression remains the prior user preference behavior.
Mocks passed at 360/390/1440 dark/light/contrast: back/fallback/unsafe destinations,
feed scroll/keyboard, viewport resize, enabled and disabled composer without submit,
profile preview/save/readback, unsaved guard, local/global sign-out errors and
with/without cosmetic sources. Existing ask-talia-ui fixtures passed consent,
report/removal, public source preview, safe rendering and no private task copying.
Screenshots /workspace/ask-profile-review. Physical phones/mobile keyboards and
live accounts/providers untested. HTML control comparison and diff/syntax checks
passed. No application JS outside Ask Talia modified.

## Communication navigation fix · not another color-only pass
Cause: primary Community led to an overview, General was not explicit, Voice
relied on a speaker menu, and Profile retained a public header/footer shell.
Changed destinations to community.html#chat and added community.html#rooms deep
link handling (initial and same-page), while preserving backend feature/access
checks and requiring explicit room join. Existing voice button now has text.
Profile navigation reuses primary definitions in an app rail/header/mobile menu;
existing profile form, save, guard, cosmetics and sign-out logic unchanged (only
voice module import cache version updated). Cache versions bumped for changed
modules/entry styles. No service-worker/account cache workaround: existing worker
already fetches page navigations from network and does not cache account pages.
Runtime fixtures passed actual General/voice directory/profile navigation at
360/390/1440 without joining or mic access. Dashboard/Space/project regressions
passed; profile real-script mocked save/readback/unsaved/sign-out/artwork checks
passed mobile/desktop. No production accounts or real audio tests performed.

## Readiness mismatch (alongside preserved navigation checkpoint 6a1d67b)
User authorized non-secret readiness correction, no model requests/test posts.
SQL read returned enabled/moderation_ready/automatic_enabled/founder_only=true
and exactly one eligible founder. Edge v11 readback matched local sources.
Connected tools lack secret editing; dashboard browser reaches sign-in (no
credentials entered). Deployed boolean-only status diagnostics with JWT ON.
One anonymous public-JWT status invocation returned401 before member gate/model;
startup log filtered by exact prefix returned enabled=false, all other checks=true
(automatic,freePlan,reviewed,keyPresent,modelMatches,originMatches,fallbackOff).
Only secret PRESENCE was evaluated in backend; no secret values/digests/lengths,
member content or model text printed/logged. No provider call or test post made.
ASK_TALIA_ENABLED must be set to exact true by owner in Function Secrets; cannot
change it with current connector access. Never override the disabled interlock.
New founder-authorized status returns fixed issue codes, UI shows exact next step
and recheck button; key missing/auth errors request secure input, never chat keys.
Passed tests/ask-readiness.mjs, ask-talia-auto.mjs, ask-profile-ui.cjs (360/390/1440
incl enabled typing/consent taps, disabled states, simulated keyboard resize),
ask-talia-ui.cjs. Ordinary-member denial/moderation/quota/free-only guards retained.
No SQL writes, secret updates, provider calls, test questions or migration changes.

## Verified communication/readiness release
Published scoped release f9c967f7caeb05712b95225bbd2d2ff350bc40de through existing
GitHub Pages workflow; build reported built at that exact commit. All 12 changed
runtime files matched local tested bytes, plus normal unversioned Community,
dashboard, profile and Ask Talia page URLs. Edge v13 JWT enforcement and deployed
source readback verified. Founder requests remain unavailable until the owner
sets ASK_TALIA_ENABLED=true in Function Secrets; all other readiness comparisons
passed. No provider requests, production test posts, member-session changes or
database migrations applied. Real-device keyboard/audio/provider-key validity
remain untested; mobile touch/keyboard sizing was checked using browser fixtures.

## Compact mobile navigation + remembered AI consent
Replaced mobile primary destinations with Home, Community, My Projects and More.
Community's tall Spaces rail is desktop-only; More & Spaces contains all Space
labels, board destinations, General/Voice/Messages and existing account/founder
actions. Drawer uses native modal focus/Escape, scrolling and deduplicated links.
Ask Talia shortcut now supports thresholded touch drag, saved/clamped position,
keyboard arrows/Enter, avoidance of composers/navigation and hiding under dialogs.
Desktop layout, voice manager, project data and provider secrets are unchanged.
Consent is explicit once per account/public-policy version, stored privately with
RLS, revocable in AI consent & privacy; the existing service gate is wrapped with
additional saved-consent checks before begin, every provider authorization and
publication. Revocation cannot recall text already sent. Existing moderation,
founder/age gate, quotas, duplicate/rate protections and free-only routing remain.
Migration: 202612280004_ask_talia_remembered_consent.sql (CLI unavailable; applied
via existing migration connector only after local SQL fixture validation).
Mentions remain INACTIVE: the existing provider pipeline publishes to the public
AI feed. Same-chat replies need separately authorized scoped storage, scoped
consent and project membership rechecks; redirecting team questions there would
leak scope. No chat/DM history or files are fetched or sent.
Checks passed: mobile-tools.cjs (360/390/1440 dark/light/contrast; real browser touch
input), communication-nav.cjs (actual General/room/Space/drawer entry points),
ask-talia-ui.cjs (first/return/revoke and unavailable consent), ask-profile-ui.cjs
(phone/desktop themes, consent taps and simulated keyboard resize), visual-polish.cjs
(Home/Space/project navigation), ask-talia-auto.mjs, ask-readiness.mjs, local
ask-consent-postgres.py and ask-talia-auto-postgres.py (permissions, founder/member
caps, concurrency, duplicates and in-flight revocation). Syntax/diff checks passed.
Existing security advisor notices: intentionally private RLS tables with no
policies and gated public definer RPCs; existing leaked-password protection warning
is outside this scoped change. No provider calls, production member fixtures,
public test posts, account sign-outs or API-key changes. Real phones untested.
ASK_TALIA_ENABLED=true remains required in server secrets; not changed here.

Verified release 709cd234dfc0f0727c9983d88de31df00e901430: Pages built exact commit; all 11 runtime files and four normal entry URLs match tested bytes. Production consent RLS/grants, no core bypass, service-only gate and unchanged founder pilot flags verified as booleans. No provider calls or key changes.

## Separate Messages/account-strip visual pass
Private Messages now uses a compact header, name search, request filter, existing
new-chat/founder finder, full-width keyboard/touch conversation rows, quiet actual
activity timestamps, existing unread labels and selected accents. Desktop keeps
list plus conversation; mobile opens the thread with a clear Back link. Existing
bubbles, first-use/return disclosure, request/accept/decline, report/block, safety
notices, polling/seen and notification authorization stay on their original RPCs.
No presence is invented. The inbox API does not supply avatar/last-message fields;
neutral initials are used when authorized artwork is absent. Only an existing
authorized read populates a per-account in-memory snippet, cleared on account
change/removal from inbox; unopened conversations are not fetched or marked read
to fill previews. Last-message metadata/artwork require a separately scoped backend
change and are not claimed complete here. No body is saved to localStorage.
Signed-in sidebar Account strip reuses own equipped banner/avatar/name style,
existing bell and account controls; quiet overlay/rounded shape and overlapping
avatar. No fake status; mobile strip remains inside the navigation drawer above
the existing safe-area bottom nav, not over the composer.
Focused checks passed: messages-ui.cjs founder/regular 360/390/1440 light/dark
(search/request/new-chat/accept/decline, no unopened reads, successful-seen unread
clear, inert multiline/code, reports, disclosure/Terms, simulated phone resize,
no overflow); account-strip.cjs 360/390/1440 light/dark/contrast with/without art;
visual-polish.cjs Home/Space/project regressions and communication-nav.cjs. Syntax
and diff checks passed. Fixture screenshots inspected in /workspace/inbox-review.
No database, AI, permissions or provider changes in this pass. Existing full
SQL DM suite could not run because optional PGlite is absent; no dependency added.
Real devices and real private conversations were not used.

Verified separate UI release 2aeb7f38c8a2c70f910e4c082648cb10ded8ccbf: Pages built exact commit; changed runtime files and normal dashboard URL match tested bytes. Navigation/mobile helper and Ask Talia HTML/JS also match the preserved prior release. No second-pass database/provider/permission changes.

## Shared five-tab mobile navigation fix
One renderer now supplies Home | Community | My Projects | blank.play | More on
dashboard routes, Community/General/Voice, Profile and Ask Talia. Mobile-only scoped
ID styles reset inherited public nav pills, circles, borders, sizing and wrapping;
consistent icons, active marker and safe-area height. Desktop nav/routes unchanged.
Mobile Community opens existing #community_hub with obvious General/Voice/Messages
shortcuts. More removes those duplicate destinations and blank.play, retaining
secondary Spaces and existing founder/account actions with deduplicated URLs.
Community's flex height and fixed nav track the visual viewport on keyboard resize;
composer/Send stay above the bar. Existing consent, drag shortcut, call managers
and all backend/AI behavior are untouched.
Passed tests/mobile-navigation.cjs at 360/390 dark/light across actual Home, hub,
General, Voice, Create, My Projects, Board, Messages, Profile, Ask Talia and play
entry HTML/runtime, with identical rendered nav metrics, no failed views, touch hub
path, founder/dedup checks and a visual-viewport-only keyboard simulation. Existing
communication-nav, visual-polish (360/1440 dark/light), ask-profile UI and movable
shortcut tests passed. Syntax/diff checks passed. Fixture screenshots inspected.
No real-phone keyboards, live calls or provider requests tested; no test posts.

Verified navigation release cfb74e5860bf9ebb626782b2f986efb8896bdbf3: Pages built exact commit; eight runtime files and normal dashboard/Community/Profile/Ask Talia entry URLs matched the tested checkpoint.

## Compact Ask Talia chat UI (separate, no backend changes)
Compact Back/Talia AI/Public notice/header settings menu, chronological readable
question/AI bubbles, pinned rounded +/textarea/send composer above the shared bar.
Reports are inside per-message action menus. My submissions/delete, full Info &
Terms, consent/revoke and readiness controls are in header settings; ready status
is quiet, actionable errors remain inline. Native first-use consent sheet uses
the same server account/policy record and only accepts after an affirmative click.
Optional public project/authored snippet context is explicitly chosen in a sheet
and fully previewed before sending; no private tasks/files/DM/history retrieval.
One busy guard/unchanged nonce path prevents overlapping submissions; errors keep
the draft. Safe DOM-only bold/inline/fenced code rendering preserves indentation
and treats HTML as text. No microphone/voice placeholders or libraries added.
Specific grid/form rules prevent inherited layout styles from enlarging the
composer, including when quiet status is hidden.
Passed actual-page ask-talia-ui.cjs 360/390/1440 light/dark: compact measured ready
view, consent cancel/persistence/revoke/version mismatch, public context preview,
exact payload, report/delete rights, inert HTML and code, disabled/founder-denied/
guest states, failures retaining drafts and simulated visual-keyboard clearance.
Ask/profile regression fixtures passed all three widths dark/light/high contrast;
shared mobile navigation route fixtures and existing automatic Edge/readiness
fixtures passed. Syntax/diff checks passed. Fixture phone/desktop screenshots
inspected in /workspace/talia-compact-review. No actual provider requests, real
member messages, public test posts, backend/DB/auth/permission/provider/secrets or
AI eligibility/limits changes. Real-device keyboard/live provider behavior not
tested; existing live Ready configuration is not altered.

Verified compact Talia UI release e441dd3572ba4e907dfb3123deb41b46e4d569fa: Pages built exact commit. Ten runtime files and four normal entry URLs match tested bytes, including preserved five-tab navigation. No backend or secret changes; no live model requests made for verification.

## Control Center core · verified, operator inactive pending human activation
Dedicated control-center.html, separate from member navigation and Ask Talia AI.
Immutable operator assignment is private and separate from admins/founder/staff.
Every privileged RPC read/write checks active verified assignment plus JWT AAL2,
matching live auth session/factor, verified TOTP and server/JWT AMR freshness within
10 minutes. Founder activation/revocation requires founder role and fresh MFA;
operator cannot retarget or promote itself. Existing founder endpoints unchanged.
Core supports aggregate site/AI counts, database health, all existing report-source
references/count badges, audited reasoned public-case reads, protected/private
content denial, scoped Space accent/intro and feature preview/publish/versioned
rollback. Drafts are session/assignment-epoch bound and reject stale conflicts.
No DM/project private content, investigations, account edits, keys or SQL access.
Reports continue through existing routes; gated polling updates operator badges
without modifying founder notifications. Project member reports remain Profiles
references because the existing route does not retain project-chat provenance.
Local control-center-postgres.py and control-center-ui.cjs passed, including
anonymous/ordinary/AAL1/stale MFA denial, immutable capability, conflicts, parallel
publish, revocation, case/privacy checks and 360/390/1440 layouts with mocked MFA.
No actual OTPs/member messages/uploads/purchases/provider calls used. Real MFA and
Storage integrations remain for authorized account-holder verification.
Studios initially unavailable in this core checkpoint; next additive migration
will add scoped reviewed Shop and Lo-fi draft/upload/publication flows.

## Resumed Control Center release checkpoint
Production inspection confirmed core schema absent. Two apply_migration calls
returned Supabase confirmation-expired responses; no DDL was applied and no
operator assignment was inserted. This is an external confirmation blocker, not
a failed migration test. Static UI now fails closed with an explicit missing
database setup message. Core SQL and 360/390/1440 UI fixtures passed again; the
interrupted UI error was a fixture collision with browser window.history.
Owner must approve migrations before backend activation. No MFA codes were read,
no member records/roles changed, and founder tools are untouched. Studio work
continues locally in a separate additive migration.


## Control Center resumed checkpoint
Core static release e5bf382 published safely locked. Studios/report follow-up code
now verified locally (Shop/Lo-fi genuine draft-review-publish forms, nine-category
case routing, safe project report fallback). control-preview Edge v1 deployed with
JWT verification. Production core/studio/report migrations remain absent after
confirmation expiry; operator inactive/unassigned, founder roles untouched. Exact
remaining activation steps and test commands are in CONTROL_CENTER_PLAN.md.
