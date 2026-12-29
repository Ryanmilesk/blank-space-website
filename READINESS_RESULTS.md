# Bounded readiness results · 2026-12-29

All writes used local synthetic users. Live work was catalog/log/limit inspection
and the reviewed DM function deployment only. No real messages, projects,
moderation, purchases, uploads, accounts, credentials or provider calls used.

## Initial suite attempt

30 scripts executed once with a 100-second per-script budget: **21 passed,
7 blocked, 1 failed fixture, 1 timed-out matrix**. Core Control Center SQL is also
executed by control-studios-postgres.py rather than duplicated as a separate run.

| Script | Initial result |
| --- | --- |
| account-strip.cjs | passed |
| ask-consent-postgres.py | passed |
| ask-profile-ui.cjs | passed |
| ask-readiness.mjs | passed |
| ask-talia-auto-postgres.py | passed |
| ask-talia-auto.mjs | passed |
| ask-talia-postgres.py | passed |
| ask-talia-ui.cjs | timeout |
| ask-talia.mjs | passed |
| browser.cjs | blocked |
| communication-nav.cjs | passed |
| control-center-ui.cjs | passed |
| control-entry.cjs | passed |
| control-preview.mjs | passed |
| control-studios-postgres.py | passed |
| control-studios-ui.cjs | passed |
| database.mjs | blocked |
| direct-messages.mjs | blocked |
| dm-safety-layout.cjs | passed |
| messages-ui.cjs | passed |
| mobile-navigation.cjs | passed |
| mobile-tools.cjs | passed |
| project-actions.mjs | blocked |
| project-chat.mjs | blocked |
| project-plan.mjs | blocked |
| project-report-ui.cjs | passed |
| shared-code-layout.cjs | passed |
| shared-code.mjs | blocked |
| site-visual.cjs | passed |
| visual-polish.cjs | failed |

## Focused resolution / extra regression

- visual-polish.cjs: old mock omitted the now-required server assignment status.
  Corrected that test contract; recheck passed 360/390/1440 dark/light/contrast/lite,
  joined Board links, invitations and member navigation. No runtime redesign.
- ask-talia-ui.cjs: full matrix exceeded the bounded run budget. Added optional
  BS_WIDTHS/BS_MODES controls without changing default coverage;
  BS_WIDTHS=390 BS_MODES=dark node tests/ask-talia-ui.cjs passed consent, revoke,
  reporting/deletion, safe formatting, error/draft retention and keyboard clearance.
  The full six-case matrix is still inconclusive; do not relabel it passed.
- python3 tests/member-readiness-postgres.py: passed a real PostgreSQL regression
  reproducing old DM ordering/unread failures, then numeric 1–65/page boundaries,
  string IDs, requests and unread bell grouping, blocks/opt-out/age/nonparticipants,
  anonymous/direct-table access and unauthorized safety-review denial. Existing
  eligibility helpers are schema-only snapshots of live definitions, not account
  data. Uses actual migrated DM SQL with authenticated roles and strict ambiguity
  checking; notification helper runs through a server wrapper as in Dashboard.

## Blocked / unverified

- database.mjs needs the absent test-only @electric-sql/pglite package.
- direct-messages.mjs, project-actions.mjs, project-chat.mjs, project-plan.mjs and
  shared-code.mjs additionally depend on missing tests/fixture.sql.
- browser.cjs depends on missing tests/platform.mjs. No new dependencies were
  installed and those missing historical suites were not rewritten to fake passes.
- Board/notes permission and notification scenarios in those blocked suites are
  not newly verified end to end. Other passing UI and project-chat SQL fixtures
  provide partial coverage only. Rebuild isolated foundational fixtures next.
- Real signup/recovery email, account-holder MFA, real mobile OS keyboard/audio,
  cross-network calls, multiplayer and licensed media upload/playback remain owner
  verification tasks. No live user data was used to compensate for test gaps.

## Deployed change

Forward source: supabase/migrations/20261229074252_dm_numeric_history.sql.
Hosted migration: 20261229074812 dm_numeric_history. Verified deployed definition
equals the old function with only x.id → x.id::bigint in the history aggregate;
same API/string IDs, grants and authorization. One active operator and founder
remain. Existing Control Center query repair is installed. No secret reads.

## Useful focused commands

Run from the repository with Chromium/Playwright and the local PostgreSQL socket
expected by tests/ask-talia-postgres.py (never substitute production credentials):

```sh
python3 tests/control-studios-postgres.py
python3 tests/member-readiness-postgres.py
python3 tests/ask-consent-postgres.py
node tests/control-entry.cjs
node tests/messages-ui.cjs
node tests/mobile-navigation.cjs
BS_WIDTHS=390 BS_MODES=dark node tests/ask-talia-ui.cjs
```
