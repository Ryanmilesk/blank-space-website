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

### Ask Talia public AI
New private tables deny direct client reads; guest RPC exposes only approved
id/alias/question/answer/publication time. Two server-authorized human approvals
are mandatory. Service-only quota/generation gate rechecks verified active adult
eligibility against existing server age bands, including unknown-age denial.
This is self-declared age, not independent age verification. Signups unchanged.
Public consent is versioned; no private history/task/project fields are accepted.
Provider text is never logged or returned raw to submitters before review.
No model tools, posting actions, DM retrieval or member impersonation exists.
Keys stay only in server environment. Atomic PostgreSQL locks enforce local and
global budgets; run tokens protect retries/deletion and stale completions.
Existing DM/privacy/access controls remain untouched. Disabled until verified
free-account/provider review, keys, operator approval and moderation availability.
Founder-only Ask Talia daily exemption (unapplied): server-owned admins.is_leader
for the request author skips only site daily caps. Other admins remain capped.
Founder counters are separate from the unchanged member aggregate; rate/lease,
adult/consent, moderation, output bounds and free-provider guards remain enforced.
