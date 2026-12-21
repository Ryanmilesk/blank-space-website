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

## Project action alerts and My Projects · local only

Assumed project workflows for this small follow-up. An optional scope question
about site-wide queues was sent. This change does not publish anything.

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
