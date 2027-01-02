# blank.space · owner quickstart

For Ryan and the explicitly assigned operator. These are directions, **not live
health/billing diagnostics**. The deployed site runs independently of Codex/Plus. Existing hosting/provider
accounts and their limits still apply; no paid AI fallback is needed.

## This release: backend adapter awaiting confirmation

The reviewed additive migration `20270101201330_control_showcase_cases.sql` is
**not installed**: both normal Supabase confirmations expired. Existing Control
Center queues still work; Showcase is explicitly unavailable/excluded from their
counts. Existing founder/moderator path: `community.html#admin` → Code Showcase
reports. No general Community-admin access is added to the operator.

Next secure step: while Ryan is available to confirm, request a fresh normal
Supabase `apply_migration` confirmation for the exact committed `control_showcase_cases`
file. Recheck absence first, approve once, verify installed version/anonymous denial
and owner MFA entry. No SQL/CLI workaround, account activation or live test reports.

## Start on your phone

1. Sign in normally at https://ryanmilesk.github.io/blank-space-website/index.html#join.
2. Founder: **Account → Control Center** (desktop Account / mobile More), or
   https://ryanmilesk.github.io/blank-space-website/control-center.html.
   The assigned operator enters Control Center directly. Ordinary accounts do not
   become operators, even if their display name is “Talia”.
3. **Set up or verify authenticator** when requested. Enter your own OTP only in
   that verification form. Privileged access needs a fresh verification within ten
   minutes. Keep recovery access safe; never share codes/setup keys in chat.
4. Open **Start here / upkeep** for the compact operating guide. It is shown only
   to the server-recognized founder/designated operator, including setup directions
   for an inactive assignment; no privileged data is loaded before authorization.

## Ask private Talia for this guide — automatic

Open https://ryanmilesk.github.io/blank-space-website/ask-talia.html?private=1,
or public Ask Talia → **Private AI**. The existing verified adult founder gate and
private consent still apply. Once authorized, ask “Where do I approve a request?”
or “How do I run the site?” No extra setting, AI permission, activation or operator
role is needed. Talia gets a concise owner reference automatically after the private
server gate and input screening; it guides and cannot perform actions or grant rights.
The operator/member @talia account does not gain this private knowledge/context.

Reference: **owner-guide-v1**, reviewed 2027-01-02. It is maintained guidance, not a
live status probe. Showcase integration remains pending as stated above. If current
authorized UI/status differs, check that screen and update the guide; do not invent
counts, completed checks or permissions. Public/project/mention/candidate prompts
receive no owner reference. Existing history, learning notes, consent, screening,
quotas, free-only routing and no-tools boundaries are unchanged.

### Maintain the reference when workflows change

1. Update this book plus the curated server-owned
   `supabase/functions/ask-talia/owner-guide.mjs`; bump `OWNER_GUIDE_VERSION`.
   Keep it under 6,000 characters. Never load the whole book/user records on requests.
2. Recheck actual routes and labels in `ask-talia.js`, `quick-approvals.js`,
   `approval-review.js`, `control-studios.js`, `community.js` and the current
   Quick Approvals SQL. Include honest exceptions/MFA and stale-review handling.
   Keep credentials, immutable member/project IDs and release identifiers out.
3. Run `node tests/founder-owner-guide.mjs` and `node tests/ask-talia-auto.mjs`.
   For private-entry/continuity UI changes also run `node tests/private-tutor-ui.cjs`.
   All use mocks/fixtures, not real member/provider requests.
4. Deploy the existing `ask-talia` Edge Function with **all relative modules**,
   preserving JWT verification and configuration. Verify exact deployed source and
   version. Publish docs through the normal Pages flow; this needs no migration,
   activation, new permission or provider/key change. Do not retry Showcase here.

## Daily: three things

- **Approvals:** founder → **Quick Approvals**. Operator assets → Control Center →
  **Operator asset approvals → Load pending studio reviews**. Review the exact
  version, rights and suitability before approval. Approval is never automatic.
- **Reports:** active operator → **Member Moderation**. After the adapter is installed, Code Showcase is included
  in its badge/count. Founder also has the adapter status/case panel here; other
  founder workflows remain in **Existing Founder Control Centre** (`dashboard.html#admin`).
  Open one reference with a reason. Code is inert text. **Remove reviewed submission**
  withdraws its highlight; **Resolve reviewed report** resolves only that report.
  Each decision requires the exact opened revision/session and fresh authorization.
  After a change, reopen before another decision. Stale/revoked access must be
  reviewed again, never forced through. First 50 Showcase references are shown,
  oldest first; count includes all pending reports. Resolve/refresh for the next set.
- **Limits/errors:** check actual Supabase/provider dashboards yourself; the site
  does not prove storage, email, external audio or billing health. Pause affected
  work when free limits are reached; do not buy credits or enable a paid fallback.

Protected-account Showcase cases remain restricted in the adapter. Existing
founder/moderator **Community → Moderation → Code reports** is the correct existing
review path; the operator is not granted general Community-admin rights. DM and
private-project report references do not delegate transcripts/investigations.
Existing participant notices, auditing, blocking and permissions still apply.

## Shop and music

Operator: **Shop Studio** or **Lo-fi Studio** → save draft → submit for founder
review → founder reviews exact revision → explicitly publish the approved draft.
Edits invalidate approval. Use original/licensed, age-suitable assets. Preserve
existing image limits, 20 MB per audio track, private storage/signed playback and
storage/egress quotas. Do not upload samples to production for testing. Founder’s
existing Administration editors remain available without an operator role.

## Talia, projects and learning

- Public Ask Talia: `ask-talia.html`. Private founder chat/tutor is reached through
  its existing private-chat/menu action, not the human/operator @talia account.
- Founder-only adult pilot; explicit consent, screening and provider limits remain.
  Groq is primary. OpenRouter remains **disabled**: free availability/privacy and
  structured screening were not proven for an approved fixed route. Do not enable
  generic routing or buy credits. Keys belong only in Supabase server secrets;
  never place keys in GitHub, frontend code, this guide or a chat.
- History, recap and learning profile are deliberate/user-controlled. Clear/delete
  them in the existing continuity settings. Do not import other people’s messages.
- **My Projects → Stormbound → Chat → @Talia AI**: joined adult founder guidance
  needs no code-admin grant. Board/task/shared-code writes retain scoped roles/MFA;
  exact candidate/revision/diff review → **Approve & merge**. MFA alone grants no
  write rights, and this release assigns none. No autonomous code execution/merges.
- Python Workspace is unchanged. Games’ genuine local modes and limitations are
  listed in [GAME_COVERAGE.md](GAME_COVERAGE.md); bots are local rule-based rivals.

## Release and undo safely

1. Work from the latest existing repo. Preserve unrelated work. Make a small commit.
2. Run the relevant checked-in fixtures below. Do not run tests against a live URL.
3. Push reviewed passing changes to `main`; check the exact **successful** commit in
   https://github.com/Ryanmilesk/blank-space-website/actions and verify live files.
4. Static rollback: revert the release commit(s) in GitHub, then verify the new Pages
   build. A static rollback **does not undo database changes**. Prefer a reviewed
   additive forward repair. Do not replay historical migrations or blindly restore.
5. Check actual installed migration names/versions before any SQL release. The
   Showcase adapter is the additive `control_showcase_cases` migration; it adds
   one gated RPC, no tables/role assignments/backfill or historical data changes.
   If absent, the UI explicitly excludes it from other counts rather than inventing
   zero; an existing founder/moderator can still use Community Moderation.

## Re-run focused fixtures (development only)

Use an ordinary Linux/WSL development user, repo at `/workspace/site`, Python 3 +
`libpq.so.5`, installed PostgreSQL binaries and Node with Playwright 1.62.1 + Chromium.
These are developer tools, not website dependencies. Current Cloud already has them.
If needed set `BS_FIXTURE_PG_BIN` to a local bin directory containing `pg_ctl` and
`initdb`. The existing Cloud path is
`/workspace/talia-test-tools/node_modules/@embedded-postgres/linux-x64/native/bin`.
Browser tests use `/usr/bin/chromium`; provide that installed compatible binary.
Codex may require normal sandbox permission for local browser/socket operations.

```sh
cd /workspace/site
python3 tests/local-postgres.py start
python3 tests/control-showcase-postgres.py
python3 tests/code-showcase-postgres.py
node tests/owner-handover-ui.cjs
node tests/control-center-ui.cjs
node tests/control-entry.cjs
node tests/code-showcase-ui.cjs
node tests/reliability-routes.cjs
```

Run SQL fixtures **sequentially**: some share a disposable schema. The helper binds
only a fixed local Unix socket, never uses DATABASE_URL/PGHOST, and applies no
production/historical migrations. `status`/`stop` manage only that fixture cluster.
No real reports/messages, OTPs, signup, purchases, uploads or provider calls are used.

**Older broad-suite blocker:** `tests/platform.mjs` and `tests/fixture.sql` are
missing with no checked-in history; `@electric-sql/pglite` is also absent. The broad
`node tests/browser.cjs`, `node tests/project-chat.mjs`, `node tests/shared-code.mjs`,
`node tests/project-actions.mjs`, `node tests/project-plan.mjs` and
`node tests/direct-messages.mjs` are not verified clean-install/restore tests.
Commands to confirm the missing inputs without touching a database:

```sh
test -f tests/platform.mjs && test -f tests/fixture.sql
node -e "console.log(require.resolve('@electric-sql/pglite'))"
```

Do not create a fake foundation just to get green tests. Restoring this suite needs
an audited historical fixture/baseline from an authorized source plus a pinned
PGlite dev dependency, in an isolated environment. The targeted executable SQL
fixtures above are useful but do not establish a complete rebuild or restore.

## Owner checks still required before wider launch

- Your own test inbox: confirmation + **Forgot your password?** on the sign-in
  form, recovery redirect and local sign-out that leaves your second device signed in.
  Non-team email delivery/configuration has not been verified in this release.
- Fresh MFA from your actual device; authorized founder/operator report workflow.
  Lost authenticator: use Supabase account-owner recovery, never bypass MFA.
- Real Android/iOS toolbar/keyboard/safe areas; Back, notifications, clipboard,
  profile save/reload and member navigation. Fixtures are not physical devices.
- Two opted-in eligible accounts for DM delivery/request acceptance; project
  membership/tasks/notes; two independent networks for voice in **both** directions,
  minimize/navigation/leave/rejoin; actual multiplayer and authorized asset playback.
  Do not use real private conversations or Stormbound as disposable QA fixtures.
- Security advisor: leaked-password protection is currently flagged disabled.
  Review Supabase Auth password-security options and plan eligibility yourself; no
  auth setting or paid plan was changed. Existing gated function/RLS informational
  notices are not a blanket security certification. See
  https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection.
- Backups: check what the current Supabase plan actually offers; keep encrypted
  database exports and required Storage assets outside the public repo. Rehearse
  restore in isolation with reconciliation. No clean-install or restore guarantee
  is claimed while the foundation gap above remains.
