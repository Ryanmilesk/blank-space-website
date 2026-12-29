## Local release candidate · voice presence and profile saves

Room membership now uses renewable seats. Added protected switching, participant tiles, a compact voice panel, opt-in join/leave and mic sounds, profile save verification, draft recovery and navigation warnings. See [the test report](IMPLEMENTATION_STATUS.md).

> **Live release** — [Verification and remaining limits](ONLINE_RELEASE.md). Pages 389b289 and the Supabase expansion are live. Earlier pilot notes below describe previous checkpoints.

# Expansion · local testing

## Popular-culture collections · local

- Added founder-configurable game, genre and aesthetic topics, private interest choices, optional shop and community recommendations, and voting on founder-approved collection drafts.
- Added collection accents, private licensing records with expiry, and eight replaceable artwork slots per collection. The new entries in ASSET_GUIDE.md span twelve original concepts across entertainment categories.

## Shop and personalization update · local

- Added Featured, Decorations, Collections and Inventory to the shop, with filterable cosmetics and artwork loaded in small groups.
- Added published collections, founder draft controls, audited item assignments, and a fitting room for the existing avatar, banner, border, title, username and theme types.
- Expanded the artwork guide with original character and banner briefs for all 16 proposed collections, plus follow-on asset specifications and assignment paths.


- Added @ mentions, keyboard and touch suggestions, reply and directory shortcuts, group confirmation, opt-in selected audiences, inbox links, reporting and privacy checks. See MENTIONS.md.
- Reworked the landing page around the existing cube. Added a static poster, compact navigation, shared member display settings and seasonal campaign styling.
- Added a managed Space catalogue, 21 lessons, lesson organization, private study notes, saved lessons, moderated proposals, Switchboard, daily code tracing, weekly ranking, seven milestones and local Pairs.
- Added individual art assignments, six cosmetics, rarity and pricing controls and a private review queue for games, shop items and approved member images.
- Added six ordered migrations after the platform checkpoint, an isolated static staging script and expanded browser, permission and packaging tests. No hosted system was changed.

# Unreleased platform update

- Preserved the original static site, account recovery, profile choices, Spaces, discussions, reports and private leader chat images.
- Added a member dashboard, accessibility controls, global lookup, member profile previews, onboarding tour, rank artwork, checks for minors, blocking, appeals and limited public highlights.
- Added short assessed lessons, certificate records, daily and scheduled missions, streaks, ledger, ranks, achievements, opt-in leaderboards, weekly cosmetics, inventory and protected transfer quotes.
- Added Idea Lab, suggestion voting and statuses, project privacy and replies, scheduled publications, RSVPs and administrator-verified event awards.
- Added a server-played three-in-a-row game, local chess with chess.js, an original falling puzzle and an optional scheduled audio player.
- Added founder controls, configurable flags, staff roles, administrative history, image versioning and a private media review queue.
- Added public updates, a manifest, original rank placeholders, install icons, an offline fallback and regression tests. No production release.

## Unreleased · simpler navigation
Five primary dashboard destinations, contextual section tabs, phone bottom
navigation and desktop collapse. A calmer Home discloses rewards and
challenges, with direct project, community and voice entry points. Account
utilities and administration moved into Account/Settings. Existing routes,
uploads, permissions, games, shop and project data retained.

## Unreleased · project action access
Extended project review alerts to launch/application/task review and added
member invitation, team-join and assignment alerts through the existing bell.
Added My Projects with direct Board and Discussions links and a mobile
Community entry. All new delivery and shortcut reads enforce current access.

## Messages · bubbles and compact returning-user disclosure
Added left/right labeled chat bubbles and accessible message action menus.
Returning users can open the full safety disclosure and Terms from Message
requests & privacy; first opt-in still shows it inline. Founder tools remain in
their original locations. Safety rules, notices, reporting and audits unchanged.


## Scoped Control Center studios and reports
Added independently reviewed Shop/Lo-fi draft→publish workflows, all-category
reasoned report cases, project-message provenance and bounded private audio preview
Edge. Fresh MFA, private assignment/RLS and founder protections remain enforced.
Fixture and mobile regression checks pass; production migrations remain blocked
by expired connector confirmation, so operator access stays locked/inactive.


## Control Center production SQL repair
Qualified history/audit columns that collided with PL/pgSQL patch/action names.
Forward migration preserves active assignment, grants, MFA/RLS and all records.
Added executable authenticated database regressions for both original failures
and safe UI error-code feedback. No credentials, provider or moderation changes.


## Bounded launch readiness
Fixed authorized DM history ordering and resulting stale unread state with a
backward-compatible numeric aggregate; added executable local member/privacy
regression. Added concise founder launch/maintenance checklist and explicit suite
coverage gaps. Existing UI, roles, AI safeguards and user/project data unchanged.
