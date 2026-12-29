# Control Center release / activation handover

## Implemented and locally verified
- Dedicated phone-friendly operator mode: Overview, Member Moderation with all nine
  report categories/badges, scoped Settings Studio with preview/version/rollback.
- Shop Studio: new Portrait avatars/banners and existing supported categories;
  name, rarity, Bits price, description, schedule; square PNG/JPEG/WebP ≤4 MiB
  decoded and normalized through existing media.js to 512 PNG ≤384 KiB; private
  drafts/edit revisions → independent fresh-MFA founder review → operator preview
  and explicit publication into existing shop/artwork tables. Existing founder
  replace/assign tools remain available. No live cosmetic created by tests.
- Lo-fi Studio: original/licensed device MP3 ≤20 MiB, 2 seconds–20 minutes, rights,
  source, permission and age checks, optional normalized cover; private bs-radio
  upload, reviewed track publication, reorder approved playlist tracks and assign
  to existing nonarchived Lo-fi rooms. Room permissions/modes/capacities unchanged.
- Every privileged read/write uses active verified scoped assignment + live AAL2
  session, verified TOTP factor and server/JWT AMR freshness within 10 minutes.
  Operator is never inserted into founder/admin/staff. Founder tools unchanged.
- Private DM/project reports are case references only. No global transcript read,
  secret/SQL access, self-promotion or protected-account management. Case reads,
  decisions, settings and asset review/publication are audited.

## Production installation and account-holder activation
Release 596da5d's reviewed migrations were installed sequentially through normal
Supabase connector confirmations and verified in production:
- 005 control_center → 20261229020408
- 006 control_studios → 20261229020444
- 007 control_report_cases → 20261229020505
All ten private tables have RLS and no direct member grants; six public APIs deny
anonymous execution. Existing five backup tables remain. Security advisors report
expected locked-private-table and guarded authenticated-RPC notices; existing
leaked-password-protection warning unchanged. Do not repeat installed migrations.

The verified immutable @talia auth ID is staged in the private assignment table,
with its original staging audit record. Ryan subsequently verified and activated
the account; aggregate checks now show exactly one active assignment. The query
repair does not modify assignment, roles, MFA, credentials or project/member data.
control-preview Edge v1 remains deployed with JWT verification ON.

1. Founder: signed-in Dashboard → Account → Control Center, or Administration →
   Control Center. Mobile More includes the same Account link. No sign-out needed;
   Back to site preserves the normal founder experience.
2. Operator: ordinary sign-in and dashboard entry query server-owned assignment
   status and route directly to control-center.html, even while inactive. Username,
   local storage and client role claims do not determine assignment. The interface
   has no ordinary member/game/shop-purchase/social/XP navigation.
3. Account holder privately enrolls/verifies their own TOTP on that page. Never
   send QR/setup key/OTP in chat. An inactive assignment has no privileged reads.
4. Only when Ryan chooses: founder opens the same page in their own session,
   verifies fresh MFA, enters a reason and activates the existing fixed assignment.
   Operator privileged endpoints still require active assignment and fresh MFA.
5. Real account-holder TOTP/Storage/upload/review playback remains unverified;
   fixtures used no real accounts, uploads, purchases or provider calls.

Routing is NOT a server-side revocation of existing membership. Direct profile,
Community and existing member APIs retain prior membership/age/block/privacy
checks. Existing projects (including Stormbound), membership, history and cosmetics
are not deleted or rewritten. This release intentionally changes entry/interface
only; it does not claim to prohibit every legacy member API for the operator.

## Remaining limits (intentional)
- No arbitrary account edits, private transcript inspection, security/AI/payment
  switches, SQL, role escalation or generalized navigation editor. Existing safe
  delegated content flags and Space color/intro only; founder retains wider tools.
- New project reports aggregate onto the existing per-reporter/member case to
  preserve its uniqueness/history. Older reports cannot be reclassified without
  evidence. Case escalations are recorded in the existing founder audit workflow,
  not claimed as new push/email notifications. Latest 100 references are displayed;
  counts include every stored report. No report category is silently omitted.
- Audio stays private; backend signs exactly 60 seconds. Revocation prevents new
  URLs; issued URLs/previously downloaded bytes cannot be instantly recalled.
- Upload reservation expires after 15 minutes; pending uploads reserve the full
  20 MiB, actual stored bytes count toward existing quota afterward. Unused current
  epoch uploads can be explicitly discarded. Old-epoch orphan media needs founder
  Storage maintenance; automatic deletion of user media is not introduced.
- Existing 20 MiB/private MP3 bucket restrictions and storage/egress configuration
  are preserved. This dashboard measures stored bytes, NOT real provider egress
  or billing. No new paid infrastructure, model calls or billing activation.
- Test PNG and silent MP3 are generated locally only. Real independent account
  TOTP/Storage/signed playback and physical Android/iPhone behavior unverified.

## Checks
Run from repository root. Local PostgreSQL must be running on the documented
fixture Unix socket (tests/ask-talia-postgres.py); never point it to production.
- python3 tests/control-studios-postgres.py (includes full core SQL and all-category
  reports; auth/AAL1/revocation, self-escalation, private data, conflicts/concurrency)
- node tests/control-preview.mjs
- node tests/control-center-ui.cjs
- node tests/control-studios-ui.cjs (uses Chromium + ffmpeg generated silence)
- node tests/project-report-ui.cjs
- node tests/mobile-navigation.cjs
- node --check on changed runtime JavaScript; git diff --check
No new dependencies installed. Reviewed screenshots: /workspace/control-review/.


## Deployed query repair
20261229063850 control_query_qualification qualifies history v.patch and audit
a.action to prevent PL/pgSQL name collisions. The checked-in forward migration is
20261229063517_control_query_qualification.sql; do not reapply it. Runtime source
comparison confirms only those two queries changed; all permission/MFA configuration
and related RPC definitions are preserved. See IMPLEMENTATION_STATUS.md for tests
and live-session limits.
