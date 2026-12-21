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

## Navigation simplification · local review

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

Deployment awaits founder approval. Publish navigation.js and navigation.css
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
