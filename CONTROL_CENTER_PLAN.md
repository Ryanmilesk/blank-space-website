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

## Production blocker and exact order
The Supabase apply_migration confirmation expired twice for core 005. Inspection
confirmed ALL three tables/migration groups absent; no migrations or assignment
were applied. Do not rerun blindly or use execute_sql/CLI to bypass confirmation.
The static page is deployed but locked with an explicit missing-setup message.
control-preview Edge v1 is deployed, JWT verification ON; missing RPCs deny access.

1. Reinspect production migration history/schema; obtain the connector's actual
   migration confirmation and apply each missing reviewed file in order:
   - 202612280005_control_center.sql
   - 202612280006_control_studios.sql
   - 202612280007_control_report_cases.sql
   Do not reapply installed versions. Retain backup/recovery and run Supabase
   security advisors after application. No production fixture DDL is needed.
2. Trusted database operator stages ONLY the previously verified immutable auth
   UUID for @talia in bs_private.control_operator(member,active), active=false.
   Revalidate verified account identity and absence from admins/staff. Do not
   retarget an existing singleton or grant admin/founder. No username/client-flag
   role lookup is permitted. Account ID was verified this session but is not
   embedded in public frontend/source. No staging row has been written yet.
3. Ryan/account holder signs into that account normally, opens control-center.html,
   privately enrolls and verifies TOTP there. Never send QR/setup key/OTP in chat.
   Normal member sessions remain ordinary and the assignment remains inactive.
4. Only when Ryan chooses activation: sign into the existing founder separately,
   open the same page, verify fresh MFA, expand Operator activation & revocation,
   enter a reason and Activate designated operator. Founder can revoke there.
   This session deliberately did NOT activate it or enroll anyone's MFA.
5. Account holders verify real MFA/Storage upload, founder review and short signed
   preview on rights-cleared material when ready. No real upload/purchase was used
   for this release's tests. New drafts never self-approve or overwrite originals.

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
