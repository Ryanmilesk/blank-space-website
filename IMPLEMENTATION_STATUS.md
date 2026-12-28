## Ask Talia automatic public screening · disabled release
Implemented: local PII/secret screen, strict production GPT-OSS-20B input/output
checks with fail-closed publication, 3/4-call reservations and actual counters,
founder-only daily exemption, member caps/concurrency, public-summary selector,
authored code/error preview, report/remove and exceptional review without manual
approval/publish controls. Existing private content and old public posts preserved.

202612280001 is installed per Ryan; configured key/free plan remain untouched.
NEW 202612280002_ask_talia_automatic.sql is additive and LOCAL ONLY: no production
migration/activation is authorized. Static/Edge publish disabled, independently
gated by ASK_TALIA_AUTO_ENABLED and missing/inactive v2 SQL. No keys inspected.
Local synthetic tests cover SQL grants/privacy/age/quota/concurrency and mocked
safe/denied/uncertain/malformed/failure paths; Chromium 360/1280 light/dark checks.
Actual provider classifier accuracy, real devices and live authenticated requests
remain unverified. Separate approval for SQL, synthetic safety evaluation and
provider readiness precedes any enable flags. See DEPLOYMENT_GUIDE.md.

Published/verified: e70fa303, Pages built and all seven changed runtime files
byte-matched; Edge v8 source matched with JWT on, unauthenticated HTTP401.
New migration remains unapplied and AI disabled. No live provider/account test.

## Signed-in Home and dashboard shell facelift
Noticeable navy/blue hero with original lightweight cube/orbits; compact rail,
profile shortcut, tinted geometric Space cards and distinct joined/invited project
cards. Progress reads existing authorized workspace tasks (never invented); failed
reads show unavailable. Uploaded Space art wins over SVG fallback. Ask Talia card
accurately states this disabled release. No backend/DB/AI/deploy-config changes.
Fixture browser checks: 360/390/1440 light/dark/contrast/lite/reduced/custom themes,
keyboard/community navigation, Board/invitation/Chat/unread links, real task-state
rendering and permission-error fallback. Before/after captures retained locally.

## Brighter dashboard visual pass
Synced d8bdf9b and preserved the recorded applied founder-only AI pilot unchanged.
Static CSS/SVG adds blue/cyan/violet hero art, saturated Space surfaces, geometric
project accents, vivid progress/nav/focus, and violet/cyan Ask Talia presentation.
Home accurately labels the founder-only pilot and defers availability to its page.
No migration, backend/auth/AI flags or deployment configuration changes.

## Shared vivid website layer
One reusable vivid-site.css is loaded by landing/guest, dashboard, Community,
profile, wallet, Ask Talia, policies, updates and offline entry documents.
Content styling covers project Board/Chat/Notes, learning, shop/inventory,
blank.play catalogue/frame, notifications, settings/admin, directory/profile,
DM bubbles, public sections and form controls. Existing scripts, private data,
artwork, game-state colors, AI pilot and backend remain unchanged.
Verification uses actual page shells with presentation fixtures plus existing
DM/shared-code/AI/dashboard component regressions. Real member sessions, physical
phones and live multiplayer/audio are not tested by this styling-only release.
Passed cross-page fixture matrix: 360/390/1440, dark/light, both high-contrast
modes and orchid; readable text, no horizontal overflow, keyboard and link checks.
Existing dashboard/Space, DM, shared code, safety-review and AI UI regressions
passed with the shared style. Live functional accounts/games/audio remain untested.

## Ask Talia chat + profile-first UI
Ask Talia has safe in-app Back/Home, compact branded header, one expandable
Info/Terms panel, visible public/pilot notices, timestamped human/AI bubbles,
scrollable feed and viewport-aware bottom composer. Public consent, source/code
preview, report/delete, disabled/errors and server eligibility stay enforced.
Profile now prioritizes cover/avatar/identity/bio/Space/showcase, with collapsible
Edit profile and appearance groups. All original controls and profile.js remain
unchanged; uploaded/equipped art and existing high-contrast behavior are preserved.
Only these two pages and their scoped styles/UI are changed. No backend changes.

## General/Voice navigation and profile app shell
Primary Community now opens actual General chat. Direct General/Voice links are
available in dashboard navigation/overview and profile header/sidebar; the voice
button inside chat is text-labeled. #rooms opens the authorized room directory
without joining, including same-page hash navigation. Profile uses an app-style
left rail, compact header and existing mobile bottom navigation; public footer
is hidden on this account screen. Existing account/artwork/voice protections stay.

## Founder Ask Talia readiness · diagnosed, activation blocked by one setting
Live DB flags and one eligible founder verified as booleans only. Edge v11 code
matched source. Safe startup diagnostics verified only ASK_TALIA_ENABLED fails its
exact true check; automatic/free-plan/review/model/key-presence/origin/fallback-off
checks pass. No key value was retrieved; validity was not tested via provider.
Connected tools cannot edit Function Secrets, and dashboard is signed out here.
Required owner action: set ASK_TALIA_ENABLED=true in Supabase Function Secrets.
No disabled gate was bypassed or default-enabled. Status now names the missing
setting for the authorized founder, with manual recheck; ordinary-member denial
remains. Missing/rejected-key errors direct secure input to Function Secrets.
