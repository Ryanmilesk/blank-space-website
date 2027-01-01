## Owner handover / scoped Showcase reports — 2027-01-01

- **Deployment blocker:** two normal Supabase confirmations expired. The reviewed
  `control_showcase_cases` migration remains absent (read-only catalog verified).
  Publish upkeep + safe unavailable UI only; existing moderation continues.
  Ryan must approve a fresh normal connector confirmation while available, after
  rechecking absence. No alternate SQL/CLI application, role or data changes made.

- Entry: founder Account/More → Control Center; designated operator → existing
  direct Control Center. **Start here / upkeep** is inside authorized access/setup,
  not member navigation. [OWNER_QUICKSTART.md](OWNER_QUICKSTART.md) has exact daily
  paths, limits, release/rollback, recovery, backups and real-phone checks.
- Prepared/tested Code Showcase adapter uses additive `20270101201330_control_showcase_cases.sql`: one
  authenticated RPC, existing founder + fresh MFA or active assigned operator +
  existing fresh-MFA/epoch guard. No role/table/policy/grant-to-private-table change.
  Once installed, exact pending count + oldest 50 references merge into operator Member Moderation.
  Founder has the same scoped Showcase panel without becoming an operator.
- Reasoned/audited case read; no reporter identity/private profile fields. Only
  deliberately published member code, as inert text. Protected/suspended/blocked
  authors are restricted. Decisions require an opened exact revision/session/epoch
  lease; stale/duplicate/revoked/expired access fails. Removal invokes the existing
  highlight-withdrawal trigger. Resolving one report is separate; no bulk actions.
- Executed local SQL: existing Control Center (including actual action/patch
  ambiguity regression), existing Showcase and Studios/reports, plus new adapter
  positive/negative/concurrent/bounded-count tests. No live fixture DDL or data.
  Actual rendered 360/390/1440 founder/operator/ordinary UI, MFA expiry, missing
  adapter, reasoned open, confirmation cancel, stale/remove/resolve, navigation,
  public guest/install and member routes passed. Screenshots:
  `/workspace/owner-handover-review/`; logs `/workspace/handover-*.log`.
- Restored a checked-in local-only fixture start/status/stop helper:
  `python3 tests/local-postgres.py start`. Unix socket only; no remote URL fallback;
  documented required installed binaries/libpq/browser tools. SQL tests sequential.
- **Still blocked:** old `tests/platform.mjs` + `tests/fixture.sql` have no checked-in
  history; PGlite dev dependency is absent. Do not invent a fake foundation, replay
  incomplete historical migrations or claim clean-install/restore. Exact preflight
  and affected commands are in OWNER_QUICKSTART. Targeted fixtures are independent.
- Existing advisor warnings remain: intentional gated SECURITY DEFINER surfaces and
  private RLS-without-policies; leaked-password protection is disabled and needs an
  owner/plan review (no auth/paid-plan change made here). New adapter is auth-only,
  empty search_path, server-verified role/MFA and narrow case authorization.
- Physical Android/iOS, actual owner/operator MFA and real report decisions remain
  owner checks. No real signup, message, report, approval, upload, provider call or
  account change used. Python/fonts/directory, AI, retention and normal roles intact.

## Font 01 + flat directory A — 2027-01-01

- Supersedes the earlier two-column launcher: `index.html#spaces` now has a single
  compact icon directory at every width (960px section maximum). Eight original
  public names, native radios/keyboard/focus, favorite-field sync, one shared action,
  guest registration gate and signed-in `dashboard.html#departments` route preserved.
- Signed-in Home → Your Spaces and Browse all Spaces use one shared flat surface,
  aligned vivid icons and quiet row separators. Real membership/favourite labels,
  lesson progress, discussion routes and uploaded icons/banners remain; repeated
  Edit profile links consolidate to one existing profile action below the directory.
- Shared UI: Space Grotesk headings + Manrope body, official unmodified Google Fonts
  variable WOFF2 served locally with OFL notices/hashes in `fonts/README.md`.
  Latin pair ~45.7 KiB; optional Latin Extended adds ~33.3 KiB only when needed.
  Swap/system fallback; no font CDN, new dependency or service-worker change.
  Code stays monospace. Removed obsolete card styling/Inter and decorative code/AI
  left bars; required warning/consent/MFA/status/focus affordances remain.
- Executed fixtures: public/Home/member directory at 360/390/1024/1440 dark/light/
  contrast/lite, plus 390 AMOLED/custom/light-contrast variants. Loaded font ranges,
  demand-loaded Extended, blocked-font fallback, long labels, 150% type, contrast,
  keyboard/forced-colors and routing passed. Existing public selection/retry and
  member Home/Board/invitation/My Projects/discussion regressions, profile privacy/
  cosmetics and DM/project/General chat regressions passed with synthetic data.
- Evidence: `/workspace/flat-directory/{before,after}/`. Test entry points:
  `tests/font-directory.cjs`, `tests/font-guards.cjs`, `tests/landing-launch.cjs`,
  `tests/visual-polish.cjs`, `tests/reliability-routes.cjs`,
  `tests/profile-craft.cjs`, `tests/messaging-polish.cjs`.
- HTML changes outside the directory are changed-asset cache revisions only. Python
  Workspace/Practice files, backend/data/auth/provider/roles/route structure unchanged.
  No real account, post, provider or purchase tests. Physical Android/DeX/iOS font
  rendering, keyboard/toolbar and installed-PWA checks remain owner testing; signup/
  recovery delivery remains the next launch check. Release/rollback uses existing
  main → Pages workflow/revert; no migration or activation step.

## Jan 1 launch polish — public Spaces and recovery

- Entry: `index.html#spaces`. Eight original Spaces now use a two-column phone
  launcher / flat wider-screen directory, original vector icons, short descriptions
  and one shared action. Optional logo morph previews remain under Details. Hero,
  cube/slogan, account form, age/consent fields and guest registration prompt unchanged.
- Selection only prefills the existing favourite-Space signup field in this page;
  it does not join/save a Space or accept consent. Signed-in visitors continue to
  `dashboard.html#departments`, retaining existing operator routing/authorization.
- Public previews now have one actionable failure/offline state and explicit Retry;
  pending retries are single-flight, reconnect never auto-sends, missing SDK offers
  Reload. Corrected Fourline/Number Signal preview descriptions to their actual rules.
- Passed real rendered synthetic fixtures: 360/390/1024/1440 dark/light/contrast;
  radio/keyboard, touch-size controls, text contrast, links, catalogue metadata
  escaping, offline/failure/retry/loading/recovery, no overflow or auth writes.
  Existing route regression passed guest/install/Home/Community/General/My Projects/
  blank.play at 360/390/1440; founder/operator/ordinary Account entry boundaries and
  sign-out failures passed; service-worker privacy fixtures passed unchanged.
- Same-fixture Spaces section: 360px 3096→1104px, 390px 3014→1101px,
  desktop 1440px 1343→873px. Before/after evidence: `/workspace/jan1-launch/`;
  focused tests: `tests/landing-launch.cjs`, `tests/landing-access.cjs`,
  `tests/reliability-routes.cjs`, `tests/control-entry.cjs`, `tests/sw-privacy.cjs`.
- **Next owner launch check:** verify a non-team signup confirmation and account
  recovery email end-to-end before inviting broadly; current pilot delivery notice
  remains. Delivery/service configuration was not inspected or changed here.
- Still requires actual Android/DeX/iOS toolbar/keyboard/install and account-delivery
  checks. No physical device, real sessions/messages, multiplayer/audio or provider
  tests claimed. Existing game/free-provider/Showcase moderation limitations remain.
- No backend/migration, roles, data, provider, Python/runtime, bottom-nav, theme-wide
  or service-worker changes. Existing release workflow: reviewed commit → push main
  → exact successful Pages commit and deployed asset byte verification; rollback by
  reverting this frontend commit and redeploying through the same workflow.

# Founder maintenance / launch checklist

This is a bounded readiness record, not a certification of every feature. Older
pilot/count statements in other documents are historical. Keep test writes local.

## Exact entry points
- Member: public **Sign in** → Home. **Account → Sign out** ends this browser's
  session only; **Sign out everywhere** is separate and requires confirmation.
- Phone navigation: **Home | Community | My Projects | blank.play | More**.
  Community hub has **General chat**, **Voice rooms**, **Messages** at the top.
- Private DMs: Community → Messages. Both eligible adults must opt in; recipient
  accepts the request before sending. Profile Message uses the same checks.
- Joined work: My Projects → project → Board/Roadmap, Chat, Discussions, Notes &
  files. Discovery is separate from private workspaces. Shared main.py stays inert;
  member read / lead or designated-editor write; archives remain read-only.
- Profile: More → My profile; Edit profile/customization. Bits Shop/Inventory are
  in More on phones. Lo-fi lounges are in Community → Voice rooms.
- Founder: Account / mobile More / Administration → **Control Center**. Back to
  site keeps the normal founder experience, without signing out.
- Assigned operator: sign-in/dashboard routes to control-center.html. Active
  assignment AND fresh MFA (10 minutes) gate privileged reads/actions. No username
  privilege, global admin promotion or private transcript browsing. Direct legacy
  member permissions were not globally revoked; original rules still apply.

## Verified in this pass
- Read-only live checks: expected member/project/DM/voice/music/operator RPC
  signatures exist and reject anonymous execution; one active operator and founder
  retained. Control query-qualification migration is installed; no new ambiguous
  SQL errors in the inspected post-repair log window.
- Existing fixture suite was attempted once with bounded per-script timeouts.
  See READINESS_RESULTS.md for exact pass/blocked/timeout counts and limits.
  Actual SQL fixtures cover Control Center MFA/roles/revocation/query collisions,
  AI founder/adult/consent/moderation/quota failures and project-chat membership.
- New executable DM regression uses authenticated local users: reproduces text-ID
  misordering/unread failure, fixes numeric ordering across 1–65, checks pagination,
  request acceptance, blocks/opt-out/age/nonparticipants, private table access and
  safety-review denial. No real inbox was read or written.
- Phone/desktop fixtures exercise navigation, Home/profile, Messages, shared-code
  copy/download, studios and Control Center. These do not prove real-device audio,
  email delivery, online multiplayer or provider responses.

## Before inviting a wider audience (priority order)
1. **P1 — owner smoke test:** real email confirmation/recovery; two independent
   opted-in adult DM sessions; project invite/join, task and note save, profile
   reload; local sign-out without ending the other device. Do not use Stormbound
   as a disposable test project. No account-holder MFA codes go into chat.
2. **P1 — coverage gap:** restore missing tests/platform.mjs and tests/fixture.sql
   plus the documented test-only PGlite dependency before relying on the older
   broad database/browser suite or claiming clean-install/backup restoration.
   Existing checked-in migrations lack portions of the historical foundation;
   do not point a fresh deployment at production or blindly reapply migrations.
3. **P1 — external/device validation:** two-account cross-network voice in both
   directions, join/leave/rejoin/navigation cleanup, Bluetooth and phone suspension;
   genuine multiplayer/rejoin; authorized media upload/playback and founder/operator
   MFA. Fixture UI success is not proof of these integrations. Keep unavailable
   modes disabled and preserve adult/blocked-member/IP-disclosure safeguards.
4. **Security/operations:** review existing Supabase advisors, especially leaked
   password protection; verify SMTP delivery, redirect allowlist and HTTPS. Confirm
   backups include Auth, database and private Storage, and rehearse restoration in
   isolation. This pass neither inspected secrets nor restored real data.

## Free limits and weekly maintenance
- No new paid service/model/fallback. Ask Talia remains a founder-only adult pilot;
  explicit versioned consent, public disclosure, screening/reporting and provider
  hard limits remain. Founder site-cap exemption is not unlimited provider usage.
- Live music metadata: private MP3 bucket, 20 MiB/track, existing 64 MiB app storage
  quota. This is NOT an egress/billing hard cap. Review Storage/Realtime/database
  usage and provider free allowances in their dashboards before increasing traffic.
- Review reports via authorized case tools, pending asset rights/age approvals,
  errors and orphan media. Do not bulk-browse private messages or remove uploads
  without following existing ownership/review and retention workflows.

## Deployment and rollback
- Serve locally with python3 -m http.server 8000 --bind 127.0.0.1. Normal Pages
  release uses main and the existing managed build; no bundler/runtime dependencies.
- Inspect production migration history first; apply only missing reviewed forward
  migrations using normal Supabase confirmations. Never use live fixture writes.
- Verify the Pages build commit and deployed runtime bytes. Record SQL version
  separately: source filenames and hosted migration timestamps can differ.
- Last compatible pre-pass static checkpoint: 290e872. Restore its reviewed tree
  with a normal new commit if needed; never force-reset user work. Static rollback
  does not undo SQL or user records. The DM ordering fix preserves the API and can
  stay installed. Prefer corrective migrations; do not drop/recreate data tables.


## Short handover after chat AI pilot · 2026-12-30
1. **Owner activation/verification:** Ryan’s Stormbound scoped grant remains
   inactive. Verify his own MFA in Control Center, then Board → Talia AI → Ryan’s
   project permissions → Enable my Stormbound board/code rights. Personally verify
   one harmless General AI request, separate project consent and exact-project
   reply. No real provider/account/MFA testing was performed by Codex.
2. **Physical Android and audio:** verify keyboard/toolbars, call navigation and
   two independent cross-network listeners on real phones. Prior one-way/failed
   audio reports require genuine audio verification; synthetic UI tests cannot
   establish TURN reachability or background calling. Do not raise room limits.
3. **Security/usage:** existing leaked-password-protection advisor requires owner
   review in Auth settings; verify plan/cost before changing it. Monitor actual
   Storage/Realtime/provider free allowance; app quotas/alerts are not billing caps.
4. **Known pilot limits:** latest 60/30-day chat AI threads; no dedicated AI unread
   alerts. Contextual AI report reasons remain private, with metadata in the
   existing report inbox; no global project transcript review tool. Other approval
   queues retain their existing screens. Keep founder-only adult AI pilot intact.

Legacy PGlite project-chat test package is unavailable in this workspace; actual
PostgreSQL permission fixtures and browser regressions were executed instead.
Stop here: no redesign, widening AI access or unrelated game/features work.


## Private tutor follow-up · 2026-12-30
- Owner: Private AI → accept V2 disclosure → ⋯ → Python tutor & continuity; supply
  only own non-sensitive notes, preview/save and verify one harmless lesson personally.
- OpenRouter is blocked, not active. Pinned free model unavailable and current terms/
  privacy not verified. Do not enable flags or add billing; exact secure secret/setup
  conditions are in ADMIN_GUIDE. Existing Groq configuration/model stays unchanged.
- Physical phone/provider/account behavior remains owner verification. Private notes
  and history are retained until explicit user deletion; export is latest 60 only.


## Mobile / low-data reliability pass · 2026-12-30
- Reproduced and fixed a private Talia race: Refresh history during generation
  invalidated the response ticket and left the composer permanently disabled.
  Pending refresh now preserves the request/composer; completion unlocks normally.
- Private AI drafts stay only in this page's memory, including failed readiness
  checks and connection loss. Readiness has a 10-second timeout; typing stays
  available while Send remains gated by server readiness. Reconnect never sends.
  After an uncertain response use **Check private reply** before retrying; it reads
  history without generation. A manual unchanged retry retains the same request ID.
  Session change/page exit clears local draft references. Reload/navigation does
  not promise draft recovery; no draft is written to browser storage or the SW.
- Focused synthetic browser checks: 360/390/1440px guest/install, Home, Community/
  General, joined projects, blank.play and private AI; no clipping or blocked Send.
  Existing viewport regression covers scroll down/up, restored 60px toolbar gap,
  keyboard pan/dismiss and emulated safe areas. No navigation styling changed.
- Executed SW privacy fixture: only offline.html and the three public app icons
  are cached. Authenticated/API/config/POST/external responses are never cached;
  offline private navigation gets generic public help, no saved private history.
- Owner phone check: Android Chrome/custom tab, scroll down/up with toolbar return;
  focus a multiline private draft, toggle airplane mode, reconnect, check history
  and retry deliberately. Test real keyboard and Bluetooth/audio separately.
  Synthetic viewport/transport success does not establish physical Android,
  carrier connectivity or live provider behavior. OpenRouter remains inactive.


## Python Practice Lab · 2026-12-30
- Classroom/Resources → **Open Python Practice Lab**; public standalone route
  `python-practice.html`. Twelve original deterministic exercises, no Python/eval
  runtime, account requirement, AI/provider/network API, Bits or certificates.
- ~24 KB self-contained HTML/CSS/JS. Download HTML while connected, then open the
  saved file in a browser; downloading uses data. Pydroid is optional for the inert
  receipt starter. The page never runs that Python or accesses device files.
- Default progress is current-page memory only. Explicit device opt-in stores only
  completed exercise IDs in `bs-python-practice-v1`; turn off or Clear to remove.
  No answers, code, names, accounts or private tutoring context are stored/imported.
- Independent stdlib Python checks verified all 12 answers, safe-path/UTF-8/JSON
  reasoning and starter assertions (stub/incorrect implementation fail, independent
  reference passes). Browser fixtures verified Classroom preserves lessons/filters,
  correct/wrong answers, staged hints, reset/storage, copy fallback and downloads at
  360/390/1440, dark/light/forced colors, keyboard focus and no root overflow.
- Exact downloaded HTML bytes also worked offline. This managed Chromium blocks
  file:// opening; fixtures respected that policy and rendered those bytes in a
  fresh offline document. Ryan must verify Android Downloads → browser opening and
  the starter in his own Pydroid install. No physical-device/Pydroid claim is made.
- Existing focused Home/My Projects/blank.play navigation regression passed at
  360/390. No backend, permissions, service-worker cache, provider or nav changes.


## Messaging polish Phase 1 · 2026-12-30
- Entry points unchanged: Community → General / Messages; My Projects → workspace
  → Chat; Ask Talia → public / verified founder Private AI. No new navigation tab.
- Real-data grouping/dates/timestamps, compact contexts and arrow composers; message
  menus retain reports and permitted actions. DM thread menu contains earlier
  history, Close and Block. Privacy/first-use and actual safety-review notices stay.
- Refresh/new arrivals preserve earlier reading; Jump to latest resumes updates.
  Loaded project history is reauthorized on refresh (membership/author filters).
  Same-page report drafts survive unchanged polls. Access denial clears the thread
  and stale preview; archived/closed/server-disabled composers stay unavailable.
- Inbox previews use only messages already read through the authorized thread API;
  unopened conversations are not fetched to manufacture snippets. No fake typing,
  read ticks, presence, message counts, or persistent/offline private cache added.
- Focused fixtures exercised 360/390/1440, light/dark/contrast, keyboard focus,
  long code/text, nested scrolling, new-arrival/earlier history, offline reconnect,
  pending/double clicks, same-id retry, conversation isolation, reports/requests,
  hidden composers and private/public/project AI consent/approval regressions.
  All writes/generation were synthetic; no real member content was read.
- Owner smoke test still needed: real Android Chrome/custom-tab keyboard, toolbar
  expansion, safe-area and font-size settings; one genuine two-account DM/request
  flow and reconnect. Verify old-message reading and latest-button behavior on the
  physical phone. Browser metrics/fixture transport are not real-device/network
  verification. AI remains the same founder-only adult/free-screened pilot.

## GUI polish Phase 2
- Review Home, Community, Create → joined Board, Classroom → Practice Lab,
  blank.play, Bits Shop, Ask Talia, Profile and Control Center. Shared materials
  and primary/secondary actions are coherent; original branding/assets remain.
- Profile owner: **Edit profile** opens the existing guarded editor; **Your
  projects** contains only that session's joined workspaces. Other-member cards
  retain the existing discoverability/block/age/DM-request checks and authorized
  showcase. Equipped banner/avatar/decorations remain authoritative.
- Focused synthetic UI regressions passed for profile save/readback/unsaved edits,
  local/global sign-out, cosmetics, member-card eligibility, messaging anchoring/
  reconnect/no duplicate sends, keyboard/navigation/safe areas, code approvals,
  operator MFA gates and Practice Lab offline downloaded bytes. Theme text-token
  contrast tested at least 4.5:1. This is not a full accessibility certification.
- Before/after screenshots are local release artifacts; no real conversations,
  purchases, moderation, uploads, provider calls or private content used.
- Owner phone check: scroll down/up with browser toolbar; open a keyboard in
  General/DM/Talia; view a purchased profile banner/frame; open/edit/cancel profile;
  inspect light/AMOLED/high contrast on the actual screen. Managed browser blocks
  file:// opening; Practice Lab downloaded bytes were tested offline instead.

## Python Workspace editing milestone
- Classroom → **Open Python Workspace**, beside Practice Lab; direct
  `python-workspace.html`. Editing/templates/downloads work; **Run/Stop/Test are
  disabled**. Reference output is never presented as an executed result.
- Own practice code only, memory-only page edits, no auth/AI/backend/runtime
  requests. Copy/download before closing. Downloaded empty HTML excludes edits.
- Workspace UI/content and existing Practice Lab regressions passed on synthetic
  360/390/1440 dark/light/contrast fixtures. Offline downloaded bytes were tested;
  managed policy blocks actual file://. Ryan should verify file opening and
  .py copy/download in Android/Pydroid; external execution belongs to that app.
- Next runner work and official source integrity/license research are in
  PYTHON_WORKSPACE_CHECKPOINT.md and PYTHON_RUNTIME_RESEARCH.json. Do not enable
  execution before real sandbox/resource/isolation tests pass.

## Python Workspace real local runner continuation
- Exact phone entry: **Home → Python Workspace** near the top; also **My Projects
  → Python Workspace** or **Create → Python Workspace**. Course/project content
  may be empty. Existing Learning availability still controls shortcuts.
- **Run** executes the current source in a new opaque-frame worker. **Test**
  first opens the assertion template for review, then executes source + template.
  **Stop** cancels loading/execution. No automatic rerun. Output/errors are plain
  text next to the controls; editing and UTF-8 downloads remain available.
- Compatible Chromium fixtures prove real MicroPython, raw output/memory/time
  caps, Stop/restart, actual opaque storage/cookie/parent/network denial, no host
  bridge, strict messages and integrity failure before execution. No project or
  backend/provider writes. This is not full CPython or a formal security audit.
- First launch ~402 KiB. WASM 8 MiB maximum + Python heap 2 MiB; other browser
  overhead is separate. 2.5s run, 16 KiB output, 28 KB source including tests.
  No input(), host files, devices, network or packages. Downloaded HTML edits
  offline; runtime offline is not promised.
- Owner phone check: tap the Home shortcut; Run print(1+1), repair/fail an
  assertion, Stop an infinite loop, run again, copy/download to Pydroid. Check
  keyboard, browser toolbar and actual file opening. Other browsers may fail
  closed on sandbox/worker/CSP support; no insecure fallback is provided.


### Project AI / Quick Approvals follow-up
- Stormbound Chat → @Talia AI: joined eligible founder guidance needs no write grant.
- Bell → Quick Approvals → Review request: exact routine decisions in place; code
  uses full revision/before-after review, existing scoped rights and fresh MFA.
- MFA verifies identity only, never activates editing or approves a request.
- Unsupported role/access requests keep their existing exact authorized workflow.
- Real-phone/account checks pending: enroll/verify and return, toolbar/keyboard,
  second-device pending refresh. Do not use production approvals as test fixtures.


### Talia live lookup
- Existing Talia composer: “How many projects are currently running in the website?”
  Public/General: guest catalogue listings; private: active joined accessible only;
  Stormbound Chat: exact project phase/progress. “Where are approvals?” gives links.
- Result is a requester-only timestamped lookup, not a saved/shared AI post. No
  provider calls or history import. Use source to inspect current UI; ask again
  to refresh. Failed/unknown is not zero. Richer live model context is not enabled.
- Physical Android clock/keyboard/source-return and real-founder consent remain
  owner checks; never use production messages/provider calls as test fixtures.

### Phase 4 calls UI
- Community → Voice rooms → select room → review disclosure → join muted.
- Primary mic/deafen/leave; Audio settings holds global room playback recovery;
  per-person Play audio and retry/report/block stay available.
- Minimize/reopen preserves seat; failed leave still stops local tracks and retries
  authoritative cleanup. Private toggle focus/autoplay recovery and expanded dock
  placement have synthetic regression coverage.
- Owner checks pending: actual Android/iOS autoplay/output permissions, background
  suspension, safe areas/browser chrome and independent cross-network audio.
- Code Showcase and the first local-games tranche are now live; see below. Python Workspace unchanged.

### Code Showcase
- Community hub → Code Showcase / community.html#showcase. Signed-in members only.
- Post deliberately with rights/no-secrets confirmation; all code remains text.
- UTC date picker; moderator reviews exact revision → Feature for that date.
  Edits/removal/deletion withdraw the highlight; stale selections cannot overwrite.
- ⋯ report/block; staff Code reports remain in Community → Moderation; the scoped
  Control Center adapter is tested but awaits migration confirmation. Operator scopes/MFA remain enforced.
- Real-account/phone clipboard and moderator flow remain owner checks. No public
  guest code, AI judging, votes/rewards, project import or Python runtime changes.

### Phase 5 local games

- Entry: blank.play → local buttons on Word Relay/Fourline/Number Signal,
  Three in a Row → Practice locally · no rewards, Colour Chaos / Emoji Mystery.
- Local computers are rule-based, not Talia AI or online people. No ranked/Bits
  results. See GAME_COVERAGE.md for all modes and explicitly unimplemented games.
- Owner check: actual phone keyboard/touch/scroll, return to library and navigation
  while on voice; existing multiplayer still needs real independent sessions.
- No offline installation promise: first load/static dictionary may need network.
  Python Workspace and all provider/role/reward/backend configuration unchanged.

## Final bounded entry-point cleanup — 2026-12-30

- Home keeps the visible Python shortcuts, real project progress, pending invitations,
  Space accents and current AI restriction. One direct **Browse voice rooms** link
  replaces duplicate voice entry cards/menu hunting; it never joins automatically.
- Community has four obvious shortcuts: **General chat / Voice rooms / Messages /
  Code Showcase**. Space discussions follow; discovery links are flat. Secondary
  My Projects/Suggestions/Settings remain under **Community options** (My Projects
  also keeps its primary navigation tab). No duplicate Community section tabs.
- General audience notice stays upfront; **Message options → Tagging settings**
  contains persistent help. Reports/block and selected-audience controls unchanged.
- DM first-use safety disclosure, Terms and actual safety-access notices remain.
  Normal accepted threads omit a redundant status badge; pending/closed states stay.
  Founder tools remain in their existing positions and ordinary accounts gain none.
- Profile: **Edit profile** remains primary, **Profile settings** contains the existing
  editor, community/inventory links are secondary. Purchased artwork, fields and
  unsaved-change guard unchanged. Talia public notice/consent/menu remain intact.
- Showcase reports have the prepared/tested scoped Control Center adapter above,
  pending normal migration confirmation; live access stays in Community → Moderation.
  Protected-account cases stay with existing authorized Community moderation; no
  broad Community-admin grant was added.

### Ryan's remaining real-account / phone checks

1. Android Chrome toolbar down/up, keyboard show/hide, Back, text selection and
   bottom-nav clearance in General, DMs, project Chat and public/private Talia;
   iPhone safe areas, physical clipboard and actual notification taps. Fixtures
   are not physical devices, real message delivery or cross-device acceptance.
2. Voice with two eligible independent devices/networks: hear both directions,
   permission denial/retry, minimize/navigation, leave/rejoin and stale cleanup.
   Synthetic media tests cannot prove real cross-network audio connectivity.
3. Stormbound learner: **My Projects → Stormbound → Chat → @Talia AI**, deliberate
   own non-sensitive question, preview and scope consent. Joined eligible adult
   founder guidance needs no code-admin grant. No private history is auto-read.
4. Stormbound administration: open **Board → Talia AI → Ryan’s project permissions**
   only through the existing founder verification/MFA flow if scoped write rights
   are missing. This cleanup grants nothing. Assign tasks through Board; shared
   `main.py` changes require existing scoped editor rights + fresh MFA and exact
   immutable candidate/revision/diff review → **Approve & merge**. A stale candidate
   must be refreshed; MFA alone approves nothing. No real grant/merge used in tests.
5. Games: see GAME_COVERAGE.md. Twelve actual local/practice games include six new
   modes; social/drawing solo adaptations remain unfinished. Sketch/Translation/
   Secret Agent/Snake/Turbo are not shipped playable engines. New local modes award
   no Bits. Multiplayer still requires real independent sessions and existing gates.
6. Existing broader launch issues (email sender/non-team signup/recovery, free-tier
   limits, moderation operations and owner policy review) remain in earlier sections.
   No promise of 100% launch readiness. OpenRouter feasibility is separate and was
   not checked or activated; Python Workspace/runtime remains unchanged.

## OpenRouter free-only final recheck — 2026-12-31 UTC

- **Blocked / not activated.** Exact `openai/gpt-oss-20b:free` absent from live
  catalogue and endpoints 404. Five fixed zero-price structured-output alternatives
  were listed, but endpoint privacy metadata was absent and classifier suitability
  unproved; none substituted. See ADMIN_GUIDE final recheck for exact models/URLs.
- Current Free pricing lists no policy-based routing. `zdr:true` can inherit Safety
  Retention defaults; it alone cannot prove strict privacy on the free plan.
  Terms/privacy now readable, 18+ requester age matches; provider terms still need
  route-specific review. No payment, new key or activation is requested now.
- Edge v19 source matches repo; production nonsecret AI/founder flags unchanged.
  No secret values/presence/flags or real chat/consent rows inspected. No inference,
  live synthetic provider test, billing, migration or Edge configuration change.
- Existing mock fallback + executable local tutor continuity/privacy SQL tests pass.
  Same-chat history/notes remain on current Groq path; no import/deletion/retention
  change. If later genuinely supportable: pin provider AND fixed free model, verify
  strict privacy/terms/capability, refresh material consent, run authorized synthetic
  server tests without key export, then obtain explicit owner activation approval.
- Secure future key path only if needed: Supabase → Blank-Space → Edge Functions →
  Secrets → `ASK_TALIA_OPENROUTER_API_KEY`. Never paste it in chat. Do not buy credits,
  change primary model or enable generic/random routing to make a green status.

### Community drawer alignment
- Community → Voice rooms, or General → Back: shared black/vivid index styling,
  compact account/volume strip, subtle selected fill; original sticky search and
  independent scroll unchanged. Every channel/room/permission remains server-owned.
- Owner phone check: actual Chrome scrolling/toolbar and keyboard, first/last row,
  long names, custom artwork/appearance and voice-menu position. Synthetic tests
  cover 360/390/1440, short viewport and five theme variants; no physical-device
  reproduction or real multi-account/audio claim. Public landing Spaces untouched.
