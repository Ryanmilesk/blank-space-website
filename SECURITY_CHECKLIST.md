## Pending hosted checks for voice leases

- [ ] Verify two eligible signed-in clients receive private room-directory invalidations without membership payloads. Confirm anonymous, blocked, underage and expired seats cannot signal or join restricted rooms.
- [ ] Test stale Realtime channel authorization after revocation, real network interruption, switching into a full room, mobile suspension and hardware microphone denial.
- [ ] Check the optional Cron job and confirm cleanup without client unload. Review direct peer IP consent. No live audio is recorded.
- [ ] Verify profile changes with hosted RLS, existing approved uploads and equipped inventory. Test partial failure before showing any save confirmation.

> **Direct voice pilot** — [Current production settings and privacy limitations](ONLINE_RELEASE.md#private-voice-pilot). The dashboard uses opt-in direct audio. Relay setup instructions apply to relay deployments.

# Security and launch checklist

## Checked locally
- [x] New registrations require a supported self-declared age band. Teen profiles remain private.
- [x] Blocked account, private project and opt-in activity restrictions in isolated SQL tests.
- [x] Privileged role restrictions, disabled feature tests, member-specific appeals and audit protections.
- [x] Repeat tutorial, streak, mission and game claim protection. Spending and transfers preserve progression.
- [x] Three separate PostgreSQL clients purchasing a single limited edition. Only one received a serial and debit.
- [x] Media rejection, review and private visibility predicates. Only four public files cached in Chromium.

- [x] Selected chat confirmations, third-party isolation, blocked participants, opt-outs, private project suppression and mention caps in local SQL. Browser tests covered autocomplete and replying from the inbox.
- [x] Unreleased shop art, stale quotes, fixed supply after purchase and private product reports in local SQL.

## Before any public release
- [ ] Rehearse backup and restore of real schema, Auth, private data and objects. Verify actual Supabase grants, RLS, bucket policies, HTTP routes, function permissions, MFA, redirect allowlist and session expiry.
- [ ] Test old accounts, all registration routes, reset links, invited accounts and unverified identities against staging. The age trigger affects all new Auth records. A declaration is not independent age verification. Establish guardian consent, retention, account deletion and child-safety procedures.
- [ ] Keep unrestricted private messaging disabled. Disable the directed flag outside controlled tests until independent age and safety review. Verify direct reads and replies across unrelated real staging sessions. Establish human review, anti-spam monitoring, bot and collusion controls and handling for abuse of voting and account creation. Review blocked users on all moderator and legacy surfaces.
- [ ] PNG envelope checks do not fully decode files on the server. Require hardened server-side decoding, metadata stripping, decompression limits, malware checks and additional quotas before broad media use. Test signed URLs, removals, expired access, abandoned uploads and audio licensing. Existing chat and founder artwork depend on trusted operators.
- [ ] Keep transfers off until adult verification, operational monitoring, dispute procedures and fraud protections are reviewed. Verify concurrent actions and reversal recovery against the provider database.
- [ ] Review the existing external Supabase script dependency, version pinning, CSP, HTTPS hosting and cache headers. Test keyboard-only use, screen readers, enlarged text, real low-end devices and PWA installation.
- [ ] Review the drafts in guidelines.html with qualified counsel. No claim of legal compliance is made. Never activate live payments without separate explicit founder approval.

## Voice release checks

- [x] Default-off feature and default-zero reservation capacity in the migration.
- [x] Account eligibility, adult-only opt-in, mutual block checks, mutes, voice restrictions and invitation throttling are enforced by the backend. A call must be accepted before TURN authorization.
- [x] Participant-only private Realtime authorization, expiry, role grants and isolated moderator reports. Staff do not have a listening or signaling override.
- [x] Relay-only ICE, host-candidate filtering, stripped related addresses, a per-participant credential issuance guard and no recorded audio. Do not add signaling payloads to logs.
- [ ] Test Supabase's hosted Realtime authorization and disconnect behavior with separate accounts. Realtime may cache channel authorization until reconnect. The active dashboard rechecks authorization, and call/relay deadlines are short. Treat relay key revocation as the emergency control.
- [ ] Verify actual TURN egress, provider account requirements, credential expiry behavior, monitoring and financial limits before public activation.
- [ ] Confirm cross-network audio, mobile device behavior and moderation escalation in staging. Mixed-age, group and public calling still await their own launch checks.

## Drop-in voice pilot

Verify consent before microphone access on every join, initially muted capture, both block directions, restricted accounts, room capacity and unrelated signaling topics. Participants can learn each other’s IP addresses, including when new people enter. Supabase authorizes private pair channels on subscription. Normal clients close sessions on removal or failed checks. The server cannot forcibly disconnect two modified direct clients. Avoid using this pilot for sensitive conversations.

### Direct member inbox
Separate private DM tables have RLS and no direct client grants. RPCs derive
identity from Supabase Auth. Opt-in, recipient acceptance, adult eligibility,
blocking and participant access are checked server-side. Finder results contain
only necessary identity fields. Review is founder-only and scoped to one
reported message or an exact documented case/window, with a mandatory reason,
immutable client-side audit boundary and participant transparency notices.
Local fixtures verified nonparticipant/moderator denial and case closure.
No real-member safety read was performed. Service-role/database operators
retain infrastructure authority. Policy drafts still need legal review.

### Shared project code
Fixture checks cover membership on each read/save/history request, explicit
lead/code-admin authorization, founder without bypass, removed-member denial,
editor permission reset on removal, archived read-only, direct-table/anonymous
denial, stale-revision rejection and exact UTF-8/indentation. Code renders as
textContent, clipboard text and a local download Blob; there is no execution,
public object URL service or storage endpoint. Project row locks serialize
saves and membership changes. Previously authorized text/downloads cannot be
recalled; workspace polling clears revoked online views on its existing cycle.
Existing Supabase advisory: leaked-password protection is disabled (unrelated
to this release); see https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection.

### Ask Talia automatic public AI · disabled v2
- Service-only v2 gate rechecks verified active adult server age band/consent.
  Unknown/teen deny; bands remain self-declared, not independently verified.
- Private tables retain RLS/no client reads. Public RPC exposes five approved
  fields only. Existing manually published data is preserved. New pairs require
  BOTH v2 screening markers; legacy manual mutator grants revoked by migration.
- Conservative local PII/secret/injection screen before providers; strict Groq
  production GPT-OSS-20B classifier for input/output; no classifier fallback.
  Any ambiguous/malformed/error/refusal fails closed. No safety guarantee: live
  model classification/adversarial evaluation remains a preactivation blocker.
- Versioned public consent; explicitly selected guest-safe summary or authored
  snippet only. No private task/DM/project fetch, code execution or autonomous edit.
- Atomic 3/4-unit reservation plus actual-call counters, per-author advisory locks
  across UTC midnight, separate founder/member totals, 10s spacing, 90s run lease,
  max2 concurrent globally. Stale/deleted/disabled runs cannot publish.
- Only existing server founder role exempts daily caps, never client/all admins.
  Free-only provider guards, no paid fallback or retries; key values never read,
  logged or committed. New automatic enable switch defaults off.
- Local synthetic SQL, concurrent connections, mocked provider errors and mobile/
  desktop Chromium checks only. No production test DDL/member-data/provider access.
  New SQL not applied; flags not enabled. Existing chats/safety rules unchanged.


## Operator release verification / pending activation
- [x] Local fixtures: ordinary/anonymous/AAL1/stale-factor/session/AMR and revoked
  operator denied; founder unchanged; no direct table/self-promotion access.
- [x] Settings conflict/CAS, rollback, parallel publication and epoch invalidation.
- [x] All report-source metadata, audited case reads, restricted DM/project and
  protected-member denials; membership/removed-member project report checks.
- [x] Rights/age review independent of author, exact revision+epoch review leases,
  private MP3 quota reservations and concurrent admission; no direct signed URLs.
- [x] Edge mocks: user authorization before signing, fixed60s, scoped unused-file
  deletion, malformed/denied errors closed, no secret values returned/logged.
- [ ] Production migrations/advisors, inactive assignment and genuine account-holder
  TOTP/Storage verification: blocked by connector migration confirmation expiry.
- [ ] Physical phone testing; browser fixtures cover 360/390/1440 only.
Existing trusted-operator PNG/MP3 envelope/metadata checks are not hardened media
malware scanning. Founder must review actual content/rights before publication.
Do not broaden upload or private-message authority based on these fixture tests.

### Stormbound AI / project-admin pilot
- Fixed verified project/founder IDs, current adult membership and blocks enforced by server.
- Separate project/policy consent; revoke rechecked before every provider stage/publication.
- RLS + no direct grants on all new private tables; service-only scoped AI gate; authenticated project/member APIs.
- Existing free screened quota engine reused with null-content ledger only; no private Q/A in public AI storage or moderator feed.
- Generic restricted report references reuse existing queue; detailed reasons remain private, no delegated transcript read.
- Role self-grant is founder + existing fresh MFA only, audited; deployment grants nothing. Lead, global roles and @talia assignment unchanged.
- Model output is inert suggestions; existing human task/code APIs enforce writes and revision conflicts.
- Executable local RPC fixtures and mocked Edge/UI tests; real auth/MFA/provider/physical-device behavior not exercised.

Pilot post-deploy advisors: four private deny-by-default tables intentionally
have [RLS without policies](https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy);
two new [authenticated definer RPCs](https://supabase.com/docs/guides/database/database-linter?lint=0029_authenticated_security_definer_function_executable)
are gated internally and covered by executable denial fixtures. Anonymous
definer warning count unchanged (9). Existing
[leaked-password protection warning](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection)
remains an owner configuration follow-up; this release does not change Auth.

### Founder private AI
- Immutable owner + live founder role + verified adult eligibility gate every read/mutation; no operator/admin bypass.
- Dedicated private RLS tables; direct anon/authenticated/service table grants revoked. Service gate not callable by member JWTs.
- Separate consent and private epoch lock; clear/delete/revoke cancel only private runs and block late publication/context reuse.
- Same screened free-provider path, quota accounting/concurrency unchanged; no client history, tools, paid fallback or cross-scope retrieval.
- Public ledger contains null transcript only; public submissions exclude private IDs. Audits contain fixed operations/IDs only.
- Log parameter/error and ordinary-query settings checked as booleans; no private text or credentials inspected.
- Fixtures cover denial and deletion races; real-account/provider/device checks remain owner-only.

Private-chat advisor deltas are two intentional private
[RLS/no-policy tables](https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy)
and one [authenticated definer API](https://supabase.com/docs/guides/database/database-linter?lint=0029_authenticated_security_definer_function_executable)
with exact owner/role/age authorization tested in executable fixtures.
No new anonymous definer function; existing password-protection follow-up unchanged.

### Stormbound code candidate approval
- Exact founder identity + verified adult/member eligibility, active scoped grant,
  joined code-admin role and feature gates checked server-side; no operator bypass.
- Fresh existing MFA for prepare/merge/restore; project consent checked at prepare,
  provider gate and merge. Revoked/deleted source submissions cannot merge.
- RLS/no direct candidate table grants. Member approval RPC rejects client body or
  arbitrary filename. Service generation gate cannot be called with member JWTs.
- Immutable candidate bound to existing main.py base revision. Existing project
  lock + optimistic revision save makes approval atomic/idempotent under concurrency.
  Human author/audit attributed; restore is a new revision, no loss of later edits.
- Explicit own-line preview only; unchanged code assembled server-side, not sent to
  provider. Strict output shape/bounds, existing fail-closed input/output screening,
  provider limits and no code execution/tools/task side effects preserved.
- Static help reads only roles/membership/features; public scope excludes private
  project links; no raw documents, private messages/files or credentials read.
- Executable local SQL and actual-page UI fixtures passed. Live device/MFA/provider
  and actual live merge intentionally untested; no real code/provider calls used.

Advisor delta: one intentional private [RLS/no-policy table](https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy)
and two guarded [authenticated definer APIs](https://supabase.com/docs/guides/database/database-linter?lint=0029_authenticated_security_definer_function_executable).
No new anonymous definer or password warning; no direct grants on candidate data.


### Founder Quick Approvals
- Active verified server-owned founder role gates queue and presentation claim;
  no username, client claims, operator inheritance or new decision authority.
- Existing private project alert recipient, block, age/membership and feature
  checks filter current pending state; FYI assignments excluded. Studio reference
  reads additionally require fresh MFA/active operator epoch and expose no draft
  payload, artwork, license text or private media. Code metadata requires live
  consent, scoped code rights and exact current base revision; never source code.
- Private RLS receipt table has no anon/member/service direct grants. Atomic
  presentation claim is idempotent across tabs, cannot claim stale/other events,
  and never approves. Later leaves authoritative pending state and bell badge.
- All decisions remain existing authenticated APIs; exact review/deep link retains
  MFA, reason, rights/age, revision, diff, confirmation and audited human decision.
  No blanket action, provider call, private message read or automatic publication.
- Notification preferences, visibility pause, auth cleanup, safe local-link whitelist,
  inert labels, touch/keyboard controls and text-input/nav/Talia clearance checked.

Advisor delta: one private [RLS/no-policy receipt table](https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy)
and one [guarded authenticated API](https://supabase.com/docs/guides/database/database-linter?lint=0029_authenticated_security_definer_function_executable).
No new anonymous definer or password-security warning. Existing decision RPC sources,
AI settings and operator assignment count were verified unchanged after migration.


### Explicit chat AI mentions
- Exact founder ID + verified adult eligibility and server-owned role; existing
  active project grant/membership required. No operator inheritance or new rights.
- Only General/null project and Stormbound/project scopes; no DMs, arbitrary
  channels, client history or attachments. Reads and each processing stage are
  scope/permission checked; current membership/consent checked before publishing.
- Private RLS tables deny direct anon/member/service access. Member API cannot
  invoke generation stages; gate is service-only and bound to author/request/scope.
- Input visible only to author until screened; output published only after both
  existing checks. Placeholder ledger contains no transcript and is excluded from
  public submissions. Reports hold contextual reasons privately; queue has metadata.
- Shared core preserves counted provider calls, founder site-cap exemption, abuse,
  single-flight, bounds and free-only behavior. No new provider/models/fallbacks.
- Exact explicit preview and per-policy consent; retry ID cannot change text/scope;
  completed IDs cannot rerun, deleted/revoked requests cannot publish late answers.
- Rendered AI labels and code are inert; no human impersonation, autonomous writes,
  automatic self-mentions or privileged tools. Existing code-approval MFA unchanged.

Advisor delta: three private [RLS/no-policy tables](https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy)
and one [guarded authenticated definer API](https://supabase.com/docs/guides/database/database-linter?lint=0029_authenticated_security_definer_function_executable).
No new anonymous definer; existing password-security owner follow-up remains.


### Private tutor/context v2 and provider routing
- Immutable adult founder only; existing role/MFA/project/code approval guards kept.
  Manual notes only, no Dot/DM/project imports or autonomous profile updates.
- Context max 3 bounded pairs + enabled 1,000-char notes. Disabled notes are excluded
  server-side. Deletion/clear resets cutoff, disables notes and cancels in-flight
  epoch; explicit profile/recap deletion removes text. No new private retention purge.
- Private provider tables RLS-on/no direct member/anon/service grants. Service route
  tied to exact ledger author/run/scope; no project/chat/candidate fallback authority.
- Per-scope OpenRouter consent, remembered and revocable; any OR-used response
  requires the same live consent epoch at atomic publication. New public/private
  provenance labels; no private text in routing metadata, diagnostics or logs.
- Live zero-price/schema/privacy eligibility + exact model, no generic free router,
  max-price zero/ZDR/no data collection/no paid/add-ons, ≤6 counted attempts. Unsafe,
  malformed/refused/auth failures never trigger fallback. Keep inactive until verified.
- Public metadata research found pinned free model absent and terms/privacy access
  unavailable. No inference calls or alternate model substitutions used for validation.

Tutor v2 hosted verification: RLS/grants, anonymous 401 and unchanged owner/MFA/project/code hashes verified. Security advisor delta: +2 intentionally closed private tables, +1 guarded authenticated RPC, no new anonymous definer exposure. Existing leaked-password protection warning remains; see https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection .
