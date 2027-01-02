## Founder-private Talia owner reference

Private AI (`ask-talia.html?private=1`) automatically receives the concise versioned
server-owned `owner-guide.mjs` reference only after its existing founder/adult/
consent gates and screening. No new permission or setting is needed. It guides,
not acts; sensitive actions retain exact review/MFA. Other AI scopes receive none.
Maintenance and tests: [OWNER_QUICKSTART.md](OWNER_QUICKSTART.md). This does not
install or retry the pending Showcase adapter or alter any existing access.

## Daily owner upkeep

See [OWNER_QUICKSTART.md](OWNER_QUICKSTART.md), or authorized Control Center →
**Start here / upkeep**. Member Moderation now includes the scoped Code Showcase
adapter after its additive migration. Reasoned exact-revision review and fresh MFA
are required; protected cases retain the existing Community moderation path.
No broad Community-admin role or private transcript access is delegated.

## blank.beats

After applying the beats migration in a test environment, open **Dashboard → Administration → blank.beats** as founder. Upload a rights-cleared MP3 with its title, artist, source and permission for shared streaming. Review the audio for age suitability. In **Lo-fi Café**, add tracks, arrange their order, choose **Social music lounge** or **Music only**, enable the lounge and save. Change audio mode while the room is empty. The existing Community voice feature must be enabled. Create other lounges in this same section.

Use the artwork library for room icons, room banners and track covers. The registered library defaults to 64 MiB with a 20 MiB per-track limit. Check Supabase Storage usage and egress separately. Each listener streams an independent copy from the private radio bucket. Only enable tracks within the project's free allowance. If storage upload succeeds and catalogue registration fails, review the unused object in Supabase Storage before retrying.

## Premium voice workspace · local release candidate

After applying 202612190004_voice_workspace_assets.sql, open **My Bits → Artwork** as founder. **Voice room artwork** lists each room’s icon and banner. Upload an image, save the draft, then assign the version. **Voice participant artwork** provides the optional fallback portrait. Existing department artwork appears in the Spaces rail. The library optimizes uploads to 512×512 PNG. Keep key banner elements near the center because the call header crops the image.

**Call sounds** are enabled by default after a member interacts with a call. Members can change the setting in the room’s **Audio settings** or **Dashboard → Settings**. **Sound volume** applies to both interface and call cues. These cues are synthesized locally.

Dashboard routes keep the same connection when a call is minimized. Supported Community, dashboard, profile and artwork links reuse the existing voice host while the destination opens in the site navigation view. Closing the host tab or browser, or OS background suspension, can end audio. The existing adult-only pilot, direct peer disclosure and room capacity limits still apply.

## Voice and profile update · local candidate

Keep the four-person direct audio pilot limited to eligible adults who agree to possible IP disclosure. Existing room configuration and feature gates remain in effect. Department listings marked restricted cannot be joined. Empty public rooms remain available. Do not delete a room to clear a stale seat. Check its expiry and the client connection first.

In Dashboard → Settings, enable interface sounds, set Sound volume and choose Save appearance on each device. Ascending tones signal joining or unmuting, descending tones signal muting or leaving. Remote changes are coalesced and suppressed when deafened. Sounds are synthesized locally. Existing uploads, reviewed photos, inventory and audio assets remain separate. A profile save confirms only the profile fields. A reviewed image or equipped cosmetic may override the selected base portrait or cover.

> **Direct voice pilot** — [Current production settings and privacy limitations](ONLINE_RELEASE.md#private-voice-pilot). The dashboard uses opt-in direct audio. Relay setup instructions apply to relay deployments.

# Founder and moderation guide

## Provision the founder
Use a staging account with confirmed email, a saved profile and strong operator security. Verify its UUID in Supabase Authentication. Existing leaders retain founder rights. For an initial verified administrator only, run the following in SQL Editor after substituting their UUID.

```sql
insert into bs_private.admins(id)
select id from auth.users where id='REPLACE-WITH-VERIFIED-UUID'::uuid
 and email_confirmed_at is not null on conflict do nothing;
```

Use the leader assignment query in CHAT-SETUP.md only after checking the operator identity. There can be only one leader. This grants extensive control. Do not assign untrusted moderators to the admins table. Protect Supabase, repository and operator accounts with MFA.

## Dashboard → Control Centre
- Founder can grant one delegated role per member, manage administrators, set reward values and ranks, schedule campaigns and items, review transactions, reverse verified participation fraud, manage radio and inspect recent logs. The leader cannot be replaced by a browser request.
- Administrators can review member content, reports, images, cases, suspensions, suggestion statuses, course and publication submissions made directly by authorized staff, and verified competition results. General moderation is also available through Community → Moderation.
- Moderators see private reports and relevant cases. Use a temporary 24-hour mute first when appropriate. They can remove reported discussion, idea, project or suggestion content and resolve reports. Administrators handle serious cases. The API supports mutes from 1 to 168 hours.
- Organizers publish events. Designers can publish member announcements and projects. Instructors publish learning materials. Department leaders can publish lessons for the exact assigned department. Only administrators and the founder can publish highlights on the public landing page. Use rights-cleared text without identifying member information.

## Daily operation
Open Reports, inspect the target, record a reason and resolve the report. Under Cases and appeals, review submissions privately. Apply a separate account reinstatement or post restoration when appropriate before closing. Closing a mute ends it. The member can review decisions in Safety & appeals even if suspended. Deletion cases require an operator to handle retention and removal. Closing the request does not delete any account. Permanent account bans remain a Supabase operator action.

For events, choose local publication and event times. The client converts them to UTC. Obtain an RSVP before the event starts. After the start, independently verify the result and submit the registered winner's UUID and evidence under Events. One winner per event is supported. A judge cannot award themselves. Keep the event visible until results are recorded.

Publish short lessons with a plain text exercise, question and single accepted answer. Verify that the short answer is unambiguous. Check the staging preview before confirming. The assessment is a learning check, not an accredited examination.

Set the reward code, amount and rank thresholds carefully. Keep thresholds in ascending order and align any matching shop minimums. Weekly A/B collections alternate on Mondays. Use opening and optional closing dates, optional supply and one of the supported finishes. Retirement preserves purchased copies. Reversals reject duplicate or overdrawn debits.

## Feature controls
Open centre.html. The feature switches require an explanation. Reload open pages to see changes. Moderator review access survives disabled boards. Disabled APIs do not recall cached copies, downloads or short-lived signed links. Inspect the most recent actions from the founder screen or use SQL Editor.

```sql
select * from bs_private.audit order by id desc limit 50;
```

An operator using SQL Editor can have a null actor. Keep operator records separately. The audit is protected from member writes, not from database owners.

## Sensitive features
- Media starts off. Before enabling, assign at least two trusted reviewers, verify a moderation and escalation process and test image withdrawal. Review Media in the Control Centre. A reviewer cannot approve their own submission.
- Radio starts off. The founder can upload an approved MP3 up to 20 MiB, supply the title and artist, confirm rights and schedule it. Test listening in staging. Playback uses a 30-minute signed URL. The mini-player stays within dashboard navigation. The service does not provide music licensing.
- Transfers start off. The switch alone grants no eligibility. A trusted database operator must separately review and authorize both adult accounts in bs_private.transfer_clearance. Keep the table empty until identity, fraud, age, dispute and jurisdiction controls have been reviewed. Both accounts must be discoverable, active, unmuted and have at least seven days of check-in history. The default cap is 100 Bits per direction daily, adjustable per approval. Quotes last two minutes. Reverse flows within 24 hours are rejected. There are no payments, cash conversions or withdrawals.

## Expansion controls
- **Tagging** uses the mentions and directed switches. Read MENTIONS.md before testing. Selected messages have no attachment support and require opt-in from each discoverable adult. Administrators retain read access. Community moderators can review reported content. Avoid copying any message bodies into public notes.
- **Reports** now include categories on profile and post reports. Game, item and approved image reports have a separate queue. Review the referenced content. Take any action such as removing the image or retiring a shop item separately. Enter a response for the member and close the concern. A reporter cannot review their own concern.
- **Department appearance** lets the founder add a Space. An assigned leader can update their Space’s public introduction and accent. The founder can set its icon in the artwork library. Reload pages after changes.
- **Lesson proposals** require a different administrator to review the text, question and accepted answer. Approval publishes the lesson immediately. Send feedback on either outcome. Use **Organize learning paths** to set the path, order, language and difficulty.
- **Create a milestone** sets the verified activity, target, bonus and optional dates. An empty start uses the creation time. Existing qualifying activity only counts if it falls within the period. Daily challenges allow three attempts. Use the reward editor to change daily values.
- **Seasonal missions** use the existing seasonal checkbox and date range. Members see the special card while eligible. The dashboard removes expired cards on a timer or when the tab returns. Reload to see newly published campaigns. This changes dashboard decoration only.
- **Shop editor** supports category and individual artwork, rarity names and colors, price and minimum level edits. Supply locks at the first sale. Retire an item to stop future purchases. A portrait or banner takes visual priority on the profile. Unequip it to show the underlying profile choice.

## Founder shop access and gifts

The verified leader sees ∞ in the dashboard when both shop and founder_perks are enabled. In Bits Shop choose Preview and Claim for free. The founder can collect any available cosmetic regardless of price or level. Limited supply is consumed once. No Bits change hands. Open My Bits to see the actual finite wallet and earned rank.

In Control Centre open Give Bits, select the member, enter 1–1,000 whole Bits, review the @username and amount, then choose Send gift. Gifts are final. A recipient must be an active, verified, discoverable adult with no block in either direction. Legacy accounts without an age declaration are ineligible. The limit is 5,000 Bits per UTC day with a five-second interval. If the connection fails check Recent transactions or Administrative history before starting a new gift.

The founder_gifts switch is independent from member transfers. Gifts are credited as non-qualifying incoming Bits with the reason Founder gift and a founder/ reference. They do not count toward rank. The founder’s own balance stays unchanged. Each gift and free claim is audited. Disable either privilege in the feature controls at centre.html. No username in application code grants access.

## Manage shop collections

After the local shop migration, open **Control Centre → Shop collections**. Enter a name and optional description, then create the draft with visibility unchecked. Use **Assign item** to place each existing cosmetic in the collection. An item belongs to one collection at a time. Choose **No collection** to remove the grouping while preserving the item and its owners. The first available banner supplies the cover, followed by an available portrait. The artwork library assigns both through the original individual item slots.

When ready, open the collection and check the visibility box. Members can browse scheduled items during their normal shop windows. An existing owner can filter their inventory by the published collection after an item rotates out. Unchecking visibility hides the grouping while item availability and ownership continue under the existing shop rules. The feature flag `shop_collections` disables the collection API. Entries are audited. Bundles and collection completion rewards are pending.

## Manage popular-culture collections

In **Control Centre → Shop collections**, create a draft. Under **Manage interest topics**, enter a unique lowercase key, member-facing name and a group. Optionally choose a Space and one shared post to recommend. Disable an old topic to remove it from member choices. Under **Collection style, voting and rights**, choose relevant topics, an accent and whether voting is open. Votes are available while the collection is a draft and close when it is published.

Use **Collection artwork** in the founder library to upload and assign each preview. The banner slot supplies the cover when assigned. All eight slots have a still preview and keep the normal artwork version history. Existing product artwork and equipment remain managed through individual item slots. For licensed art, store a private permission reference and the expiry date before assigning or publishing items. Licensing checks run on existing purchases and founder claims. Confirm the permission covers continued use for existing owners before release. Keep supporting evidence in private records.

Members edit their private choices in **Explore → Your interests**. Recommendations start off. When enabled, the shop uses matching collection topics and Explore can show associated Space channels and visible shared posts. Disable the culture shop feature to remove the controls and gallery access. License expiry remains enforced in shop availability.

## Review and replace the generated collection artwork

The isolated artwork review imports the 12 collections and their item listings from catalogue.json in the artwork ZIP. The listed starter prices and rarities are editable. The review uses test membership and inventory.

1. Open **Control Centre → Shop editor** to find a listing and edit its price or description. The rarity controls and original purchase, stock and ownership rules still apply.
2. In the founder library, search for the collection or item name. Assign the collection version to update the collection gallery and the individual item version to update its product and equipped preview.
3. Open the item preview and fitting room to check the result before applying an appearance change. The artwork library accepts the 512 × 512 PNGs. The widescreen banners and animated WebP loops are masters for future editing.
4. A profile sticker is displayed as profile art in this build. Effects use the PNG with gentle motion that respects reduced-motion and lightweight settings.

This review uses migration `202612180011_cosmetic_art_items.sql` locally. The artwork importer uses only the disposable review database. Production publication needs a separate release and inventory plan.

## Voice management

The founder can review the feature switch, accepted call counts, reservation warning threshold and limits under **Control Centre → Voice management**. Set both concurrent and daily call limits to zero to block new calls. Turning off `voice_private` stops authorization checks for new calls and signals and causes the dashboard to close current media after its next failed authorization poll. An operator can revoke the isolated TURN key if immediate provider-level containment is needed.

Administrators can review private voice reports, apply one-hour to seven-day temporary restrictions and resolve reports. The prune action deletes history older than seven days while retaining cases with open reports. Admins can create, update and archive room drafts with public, department or invitation-only access and capacity up to eight. Those drafts do not accept participants.

Adults can opt in under **Voice**, call from eligible member profiles, accept or decline, and choose when to connect their microphone. An accepted call has a five-minute initial limit. The panel stays available during dashboard navigation. It closes when the dashboard page is left. Voice usage, room appearances and group or community joining depend on later staging and infrastructure steps.

## Community voice rooms

Under Voice management, set a room to Public or archive it to withdraw it. The pilot admits up to four people, even when a larger future capacity is configured. Enable both chat and voice_rooms in the feature controls. Department and invitation rooms remain drafts. Members can report a participant from their room to the Community report queue. A temporary mute or voice restriction ends access at the next membership check.

### Navigation update awaiting publication
Open Account → Control Centre, or Settings → Control Centre. Role checks remain
on the existing backend. Artwork uploads remain in centre.html and the existing
department appearance tools. Notifications contains mentions. Feedback and
safety are linked from Settings. Existing direct administration links still work.

### Project actions · local follow-up
My Projects contains only joined workspaces, with Board and Discussions links.
Community's mobile overview also links to My Projects. Discovery remains under
Create. The bell now links pending project reviews to their responsible
founder/admin or project lead, and notifies members about invitations, team
joins and task changes. Opening a link rechecks current access. No private
workspace access is granted by receiving an invitation or notification.

### Direct Messages
Community → Messages is an optional text inbox for eligible verified adults.
Read the inline notice and enable requests. The recipient must accept before
either participant can write. Message on a discoverable profile/card uses the
same checks. The founder can search opted-in private members in Messages using
only username/display name. This does not grant access to their private profile.

Founder Control Centre → Direct message safety review lists report references.
Read a single report with a specific reason. For another safety investigation,
document a case reference, exact conversation and a window of at most 24 hours.
Use a specific message reference supplied by a participant, and a reason for
each read. The case expires after seven days and can be closed earlier.
Every read creates an audit reference and participant-visible notice.
There is no transcript browsing/export tool. Ordinary admins and moderators
cannot access this tool or other people's message content.

### Shared project code
Open a joined project → Notes & files → Shared code file. The lead can create
main.py and designate joined Project code admins in that card. Descriptive team
job labels do not grant this permission. The founder needs existing project
access and either the lead or explicit code-admin role, with no global bypass.
Members can view revisions, copy or download exact UTF-8 source. Submit snippets
through existing Chat or Discussions for manual merging by an editor.
Archived projects are read-only. Removal clears code-admin permission. A save
from an older revision fails and keeps the draft; copy it before loading latest.
Limits: 64 KiB per revision, 500 revisions per project; latest 50 revision
entries in the interface. Code is inert text and is never run.

### Project roadmap and decisions
Board is the single task view. Existing tasks appear in Phase 1; use the Tasks
filter for personal assignments and unassigned work. Completed/total progress
comes from task state. The current incomplete phase expands automatically.
Joined project leads or existing site administrators use Roadmap settings,
Manage phase, Task phase and Assignment controls. Role labels and shared-code
editor permission do not grant these management rights. Phase names/order can
change; phases cannot be deleted in this minimal release. New tasks start in
Phase 1 and can then be moved. Discussions → Team decisions supports a question,
2–6 options and one changeable vote per current member. Results show counts,
not voter identities. Archived projects are read-only.

### Ask Talia · automatic public AI (disabled)
Guests read published pairs. Only verified active adults may request a reply with
explicit public/provider consent v2. Select an already-public project summary or
write a sanitized summary/code/error; inspect the exact public preview first.
Private tasks, projects and DMs are never fetched. No tools or task edits exist.
Two automatic Groq checks must allow input and output; uncertainty/errors block
publication. No routine manual approval is required or offered. The selected
production GPT-OSS-20B classifier still needs synthetic safety evaluation before
activation; automatic filtering is not a safety guarantee.

Control Centre → Ask Talia public-chat moderation → Load review queue retains
reported/exceptional cases and audited rejection/removal with a reason. It cannot
publish or override screening. Legacy pending items remain private; no automatic
migration/publication. Authors may delete their own requests at any stage.

Only server-owned founder is exempt from site daily caps. Other admins stay
capped. All users retain age/consent, abuse/single-flight, provider hard limits and
screening. Separate founder counters do not consume/reset the member aggregate.
See DEPLOYMENT_GUIDE.md: new additive v2 migration and activation require separate
approval. Existing production key/configuration is preserved and not inspected.

## Dedicated operator Control Center
Open control-center.html while signed in. This is not the Talia AI assistant.
The designated account enrolls and verifies a TOTP authenticator **on that page**,
never in chat. Its assignment remains inactive until the founder signs into the
same page separately, verifies their own MFA, and explicitly activates it with
a reason. Founder can revoke there; ordinary founder tools remain unchanged.
Re-verify at least every 10 minutes for operator operations. Do not share QR/setup
keys or one-time codes. Review draft changes before Save & Publish.


## Operator studios and report inbox
Shop Studio and Lo-fi Studio are private draft systems: save → independent founder
rights/age review → preview → explicit operator publication. Founder approvals are
under Operator asset approvals on control-center.html after fresh MFA. Editing
invalidates approval; a new revision must be reviewed. Existing founder artwork
replacement and blank.beats tools stay unchanged. Member Moderation includes all
nine report categories; DM/private project content and founder investigations are
not delegated. See CONTROL_CENTER_PLAN.md for the current missing-database blocker
and exact inactive assignment/enrollment/activation steps. Do not share OTPs.


## Dedicated Control Center entry
Founder: Account → Control Center (mobile More), or Administration → Control Center.
Back to site returns without signing out. The server-assigned operator's normal
sign-in/dashboard entry routes to its dedicated Control Center. Inactive assignment
shows private authenticator setup/activation instructions only, without privileged
data. Sign out is local-scope. Existing founder experience and all server activation,
fresh MFA, report privacy and audit gates remain unchanged. Direct legacy member
permissions are preserved; this is not a global membership revocation.

### Stormbound assistant pilot and Ryan's project rights
Sign in as the existing @star_boy; open **My Projects → Stormbound → Board**
(or dashboard.html#workspaces/d3f5be8d-84a4-4b3a-a7f2-8c9781f5473a/board).
Expand **Talia AI · Stormbound assistant**. This is an advisory AI panel, not
@talia, not a new login and not a replacement human project owner.

For independent task assignment and manual code merges: expand **Ryan’s project
permissions**. Open **Control Center for MFA → Set up or verify authenticator**
(or Verify MFA again), personally verify, return using the project link within
10 minutes, then select **Enable my Stormbound board/code rights**. Do not share
codes. The server checks the verified immutable founder, current membership,
project eligibility and fresh MFA; it audits the grant. Deployment itself leaves
this grant inactive. Existing lead remains; no global role is changed.

Accept the separate project AI disclosure, type only your own non-sensitive code
or question, **Preview text to send**, then **Confirm & ask Talia AI**. Groq gets
only that exact text, never project/chat/file history. Current authorized project
members can read screened replies; only Ryan can request them. Public Ask Talia
consent and posts remain separate. **Project AI consent & privacy** revokes
future/in-flight requests. Author deletion removes the question and reply.

AI guidance proposes tasks/patches only. Review and create/assign tasks through
Board. The approved-code pilot below can merge an exact screened candidate after
Ryan explicitly approves; ordinary guidance never edits files or tasks. Reported replies enter
the AI moderation inbox as restricted metadata; detailed private reasons remain
project-scoped. This release adds no delegated private-report browsing tool; Ryan
can delete a reported project reply through its existing author control.
Provider free capacity, screening refusal and network failures may prevent a reply.
No production generation, purchases, project edits or account changes were used
for release testing. Real MFA/phone/provider behavior remains to verify personally.

### Ryan's private Talia AI
On **Ask Talia**, choose the visible **Private AI** header button, or open
ask-talia.html?private=1 while signed in as the verified adult @star_boy.
It is an AI mode, not the @talia member/operator. No new account or MFA change
is needed; the backend restricts access to this one existing founder identity.
Accept the private provider disclosure before first sending. Only typed text
and a truncated previous exchange from this private chat go to Groq. Public
Ask Talia and Stormbound text are never automatically imported.
Use each exchange's **⋯ → Delete private exchange**, or header **⋯ → Clear
private chat** (confirmation required). Clear removes all stored private text,
not just the latest 60 visible exchanges, and cancels pending private replies.
**⋯ → Private AI privacy & consent → Revoke private AI consent** stops further
processing; existing history remains until deleted. Provider-processed text
cannot be recalled. The same safety screening/free capacity limits apply.
**← Public** returns to the public page. No live private conversation/provider
call was used for testing; Ryan should personally verify first consent/send.


### Stormbound: approve a Talia AI code candidate
Open **My Projects → Stormbound → Notes & files → Shared code file → Talia AI code changes · approval required**.
Direct link: `dashboard.html#workspaces/d3f5be8d-84a4-4b3a-a7f2-8c9781f5473a/code`.
This pilot edits the existing `main.py` only. It requires Ryan's verified adult founder
identity, current project membership, active scoped board/code grant and joined
code-admin role. If absent, use **Board → Talia AI → Ryan’s project permissions**
after founder MFA verification in Control Center. Existing project AI consent is
also required. Deployment grants no permissions and changes no project code.

Select the first/last lines of **your own non-sensitive code**, confirm ownership,
and give a short instruction. **Prepare exact provider preview** shows precisely
the selected code and instruction; only **Send previewed selection to Talia AI**
sends it to Groq, with the small static navigation guide. Nothing else from the
file, other files, history, tasks or conversations is sent. Edit the selection to
invalidate a preview. Total request ≤2,000 UTF-8 bytes, selection ≤1,200 characters;
use smaller selections if necessary. An empty file needs a human-saved starter.

Generation stores an unexecuted candidate, not a file revision. Review filename,
base/current revision, and full exact before/after. Check the review box and select
**Approve & merge**: a server transaction saves the immutable candidate once through
the existing code-history API, attributed to Ryan with an audit reference. Fresh
MFA (existing 10-minute policy) is required to prepare, approve or restore. Changed
base revisions, expired candidates (24 hours), deleted source AI submissions,
revoked consent/access and duplicate approval are rejected. Generation must start
within 10 minutes of preview; no automatic retries. **Reject candidate** changes no
code. **Restore before as a new revision** is explicit and succeeds only while the
merged revision is still latest; history is retained. This is not execution, a
syntax guarantee, an auto-merge or automatic task completion. Replacement is
bounded to 1,800 characters; whole file remains within existing 64 KiB limit.

### Talia navigation help maintenance
**Navigation help · where to find things** is available in Ask Talia's menu,
private AI menu and the code-candidate panel. Public guide: **Guidelines → Talia
navigation help** (`guidelines.html#ai-navigation`). Catalogue version
`navigation-v1-20261229` contains reviewed routes and short current workflows
only, selected server-side by feature flags, identity and scope/membership. It
covers project proposals/reviews, task assignment, Board/Chat/Notes, code approval,
private AI, Community/Messages and eligible Control Center entry. Private project
links are excluded from public AI scope. Update the versioned SQL catalogue when
routes change; never ingest raw ADMIN_GUIDE, private records or credentials into
model context. Links confer no access and AI cannot perform these actions.


### Founder Quick Approvals
On signed-in Home, Community, Profile, Ask Talia, Control Center, artwork pages
and the public homepage while signed in, eligible founder requests show a compact
**Review request / Later** toast. Nothing steals typing focus. **Approvals · N**
and the existing bell link back to **Notifications → Quick Approvals**. Notifications
must be enabled in Settings. Later suppresses repeat presentation of that event,
not the pending request or its badge. Presentation receipts are server-stored and
atomic across refresh/tabs; no OS push permission is requested. Foreground checks
run every 45 seconds, pause when hidden and clean up on sign-out/page exit.
Resolved actions in this UI refresh the queue immediately; other tabs update on
the next foreground check. Only the first 100 current references are listed, with
the full pending total; resolving them reveals later items.

Covered: project proposals and launch reviews; applications only to teams Ryan
actually leads and can manage; his own eligible invitations; completed task
verification where he is responsible; active-operator studio reviews; ready,
current, consented Stormbound code candidates with his active scoped rights.
Assignments/team-join updates and moderation reports are FYI, not approval buttons.
Other media/course/publication/safety queues retain their existing administration
flows; no unsupported action is presented as functional.

Select **Review request** in the toast or **Notifications → Quick Approvals**.
The in-place card shows the exact requester, project, current details and effect.
Proposal/launch, eligible team applications, your own invitations and completed
assigned-review tasks have exact Approve/Decline operations. Launch approval
changes the existing project status only; it does not publish a gallery entry.
Task decline returns it to In progress without losing assignments/history.
Material changes invalidate the preview; refresh before retrying. A failed or
lost response never causes an automatic retry. Other devices refresh pending
state at the next foreground check; presentation receipts do not dismiss items.

Code candidates show the complete inert before/after, filename and revisions;
**Approve & merge** requires the review checkbox, current scoped editor rights,
consent, unchanged revision and fresh MFA. Verification approves nothing and does
not activate a write grant; review again afterwards. Existing code history retains
restore. Operator draft review reuses the reasoned exact revision/lease and
rights/age confirmations. It requires fresh founder MFA even to read the draft;
approval permits later explicit operator publication and does not publish it.
The card can verify an already-enrolled authenticator in place. Setup links return
to `dashboard.html#alerts/approval/<request-key>` after verification. Never share
an authenticator code in chat. Expired/revoked/resolved requests cannot be replayed.

**Open exact review** remains available. Generic role/access grants, moderation,
media/course/publication/safety queues without an existing supported decision
contract keep their original authorized screens; there is no universal Allow
button. Assignments and team-join updates are FYI. No new rights or grants are
activated by this release. Read-only AI guidance is separate from actual writes.


### Explicit @Talia in chat · founder adult pilot
In **Community → General chat** or **My Projects → Stormbound → Chat**, choose the
compact **@Talia AI** chip or start your message exactly with `@Talia ` (capital T,
at the beginning, followed by a space). It is the built-in AI, not the human
@talia or Control Center account. Incidental/quoted mentions, lowercase human
mentions and ordinary sends keep their existing behavior. No DMs or other Spaces
are AI destinations. General does not accept images or selected-audience requests.

Before every AI request, review the exact question/code preview and the audience.
Send only your own non-sensitive text. Groq receives that question and the small
role-aware navigation guide, never history, other members’ messages, files or
attachments. First use asks explicit provider/sharing consent, remembered on the
server for General policy `general-ai-v1`. Stormbound uses its separate existing
`stormbound-ai-v1` consent. The preview offers **Revoke this chat’s AI consent**;
project consent can also be revoked on Board. Consent does not authorize actions.
General requests/replies are visible to authorized signed-in General readers,
including teens after screening; they do not enter public Ask Talia. Stormbound
requests/replies stay with current authorized project readers. Public/private AI
and shared-code candidates keep their existing scopes and policies.

Only the immutable verified adult founder can ask. Stormbound additionally needs
current active joined membership, but **chat guidance needs no code-admin grant**.
Open **My Projects → Stormbound → Chat → @Talia AI**, preview your own question and
accept the separate project consent. The redundant floating AI shortcut is hidden
on narrow chat screens when this inline control exists; it remains elsewhere.
Actual code/task changes still require their existing scoped human permissions;
code merges retain exact candidate review and fresh MFA. The optional Board
editing-permissions control never runs automatically. Navigation catalogue is
`navigation-v4-20261230` in production, with corrected guidance wording; broader live
site-facts work is separate.

The question and reply form one linked chat thread. Only its author sees the queue
before input screening; authorized readers see the question once screening passes.
Answers appear only after output screening and another permission/consent check.
Queued, processing, failed and reported states are explicit. **Retry queued request**
requires another preview and reuses the same ID; **Edit & ask again** creates a new
request. No automatic processing on page load, retry loops or paid fallback.
Owner **Delete question & AI reply** cancels pending output. **Report AI reply**
hides the answer and sends a reference to the existing AI report inbox; reason is
kept privately in scope. No new global private-report transcript review tool is
added. Do not infer that removal from the UI recalls text already sent to Groq.
Latest 60 scoped threads from the last 30 days are shown; older records are cleaned on the next new request. This pilot reuses chat
foreground refresh and does not add AI-specific unread/push alerts.


### Private Python tutor and continuity · v2
Open **Ask Talia → Private AI → ⋯ → Python tutor & continuity** as the existing
verified adult founder. Turn on **Python tutor** for simple English, one new
fact/question at a time, a chance to try, then small hints/answers and review of
code he deliberately submits. It is optional and has no tools or write authority.
Enter an optional profile and concise recap yourself (≤1,000 characters each),
choose whether to include each, then **Review & save learning settings**. Nothing
is imported from Dot, public/project chats, DMs or files; no automatic summarizer.

Up to three recent private exchanges are used when enabled, each truncated to
600 question / 900 answer characters. **Review next request context** shows that
bounded selection and enabled notes. The server snapshots it once; any permitted
provider retry uses that exact snapshot. Existing private history remains stored;
private exchanges and notes are not subject to the separate chat-tag 30-day cleanup.
V2 provider consent is required again because context handling materially changed.

**Start fresh future context** retains history/notes but stops using earlier
exchanges and disables notes. Deleting an exchange or clearing private history
also cancels in-flight replies and resets future context; profile/recap text stays
stored but disabled until reviewed/re-enabled. **Delete saved learning profile**
and **Delete saved recap** remove those texts explicitly. This avoids deleted
context resurfacing through older replies or an enabled recap. **Export settings
+ latest 60 exchanges** downloads local UTF-8 JSON; the export states if older
history exists. It is not a full account archive or public download URL. Conflicting
saves are rejected; entered edits remain available for review/retry.

### Provider fallback: prepared, NOT activated
Groq remains `openai/gpt-oss-20b`. Public and private AI each have a separate
**Optional free provider fallback** consent in their menu. Accepting it only
records consent for that scope; it never sets secrets/flags or activates a provider.
Project, chat-tag and code-candidate flows remain Groq-only, preserving their
existing consent, membership, MFA and exact merge-approval requirements.

The new path can retry a Groq 429/503 once at each of input screening, generation
and output screening (≤6 counted provider calls). It never retries a safety denial,
malformed classifier, refusal or auth error. OpenRouter must be the exact pinned
`openai/gpt-oss-20b:free`, still absent from the public catalogue; its exact
endpoint returned 404 in the **2026-12-31 UTC recheck**. Current terms/privacy were
readable this time. That resolves the earlier document-access problem, not the
missing model, privacy-route or screening-capability blockers below.
**Do not enable fallback or change models/keys now.**

Before any future activation, verify a production-capable pinned model is actually
listed, strict schema support, zero values for every price, explicit no-collection/
zero-retention endpoint metadata and provider terms. Runtime checks are repeated per
request; routing enforces max prompt/completion price zero, required parameters,
zero retention, data_collection deny and no provider fallback/add-ons. Missing
proof fails closed. Generation/screening provider labels are stored with new public
and private replies; older replies are not given invented provenance.

If all genuine blockers are resolved, the owner uses **Supabase → Blank-Space →
Edge Functions → Secrets** (not chat) for `ASK_TALIA_OPENROUTER_API_KEY`.
Required non-secret server settings are `ASK_TALIA_OPENROUTER_MODEL` (the pinned
free ID), `ASK_TALIA_OPENROUTER_PROVIDER_REVIEWED=true`,
`ASK_TALIA_OPENROUTER_FREE_PLAN_CONFIRMED=true` and only then
`ASK_TALIA_OPENROUTER_FALLBACK=true`. Existing Groq secret/model/flags are unchanged.
Disable auto top-ups/billing in the provider account; the application never calls
billing APIs. Do not paste keys into chat or GitHub. Never set review/plan flags
without verifying them. A different model needs a reviewed allowlist/capability
change, not a browser setting or generic `:free` router.


### Talia live facts · read-only first milestone
Ask in the existing composer: **How many projects are currently running in the website?**
Public Ask Talia and General return the number of current **public-visible project
listings** in the exact guest catalogue, not a total of private workspaces or a
claim about all running projects. The catalogue’s existing display cap applies; exhibition-only entries are excluded
just as they are in the public Projects section.
Private founder chat returns the active joined projects Ryan can currently open,
excluding Archived/Review/Declined. In authorized Stormbound Chat the same question
returns only that project’s phase and tasks marked Done/total; no site-wide count
is retrieved there. **Project status** and **Project progress** also work there.
Ask **Where are approvals?**, **Where is shared code?** or **Where is Community?**
for existing role-aware source links/instructions. These explain actions; they
never perform an approval, grant, merge or task change.

Results open as timestamped **Talia · live lookup** cards for the requester only.
They are not posted, stored in chat history or sent to a provider; Close preserves
the draft. Open exact source closes the card and opens the relevant current UI.
No background refresh/import occurs. The server rechecks immutable founder/adult
pilot eligibility, configuration, current scope consent and membership. A revoked
scope or failed/malformed/stale response shows unavailable/unknown, never zero.
Only whole-question allowlisted requests enter this path; attached snippets and
other questions retain existing preview, moderation, free-only provider and scope
publication checks. No new provider, secret, permission or write grant is enabled.

Limits: these live lookups are deliberately not persistent/shared AI replies and
do not enrich arbitrary model answers with live data. No project titles, private
text, member lists, chats/DMs, code files, moderation records or global private
project totals are fetched. Any future model-bound private summaries need separate
explicit context preview and rechecked publication authorization; not implemented.

### Call controls · Phase 4
Open **Community → Voice rooms**, select an eligible room, review its existing
privacy/microphone notice and join. The room microphone still starts muted.
Mic/deafen/leave are the primary dock controls. **Audio settings → Enable incoming
audio** is the global room playback recovery; a blocked participant also keeps
its own **Play audio/Retry audio** control. Private-call recovery appears when
browser autoplay needs a tap; audio settings retain the normal playback action.
Minimize/Escape preserves the connection; Leave/End performs the existing cleanup.
Participant ⋯ retains volume, allowed profile, report/block and authorized actions.
Speaking rings come only from existing audio signal measurements, never animation.
No voice permissions, routing, recording, paid relay or backend configuration changed.
Community audio still uses the existing direct WebRTC/STUN path; restrictive
networks can fail. Real Android/iOS cross-network audio remains an owner/device test.

### Community Code Showcase
Open **Community → Code Showcase** (also in Community's signed-in hub shortcuts).
Choose **Post code**, add title/language/description/code, confirm your sharing
rights/no secrets, then post. Code is member-only inert text: no execution, private
project import, AI judging, rewards or guest publication. Copy keeps tabs/spaces;
if Clipboard is unavailable, a read-only field selects the exact text for manual
copying. The existing floating AI shortcut is only hidden while this composer is
open; its saved position/behavior elsewhere is unchanged.

Dates and daily highlights use **UTC**. New submissions use the server's current
UTC day; edits keep the original day. Authors use ⋯ → Edit/Delete. Posting follows
existing verified membership/chat/mute rules; 10 submissions per member per UTC day,
12,000 code characters (48KB UTF-8 maximum), bounded pages and existing throttles.
Known credential patterns are rejected; this is not a guarantee that code is safe
or rights-cleared. Share only your own/authorized non-sensitive work.

Existing founder/moderators use ⋯ → **Feature for YYYY-MM-DD UTC**. Review the full
exact code/revision and confirm, then feature. One persisted selection per date;
only a submission from that UTC date can be selected. Stale revisions/selections
are rejected. Edit/remove/delete withdraws a highlight; restoring never silently
re-features it. Clear daily highlight requires an explicit confirmation.

Report uses the existing report dialog. Staff review **Community → Moderation →
Code Showcase reports** (or **Review reports** on the board), then open the exact
submission; Remove/Restore requires a reason. Resolve after review. Existing block
rules and undiscoverable-profile fallback apply; no hidden profile/contact fields
are exposed. This first release does not add Code Showcase cases to Control Center
or its notification counters; that integration needs the existing scoped MFA/review
contract in a separate pass. Other reporting/moderation flows remain unchanged.

### OpenRouter final bounded recheck — 2026-12-31 UTC

**Outcome: no activation, no model substitution, no key/flag changes, no Edge or
SQL deployment.** Groq remains the primary path. Tutor history/profile/recap and
all scope consent, owner/adult/MFA/approval boundaries are unchanged.

Read-only production metadata: `ask-talia` ACTIVE v19 with JWT verification;
all five deployed source files exactly match checked-in source. The four database
AI enabled/moderation/automatic/founder-only booleans remain true. No member rows,
chat/history, consent records, secrets or secret-name inventory were queried.
Secret-based fallback flags/key presence were intentionally **not inspected**;
this is not an independent attestation of their current values. Existing exact
allowlist would reject the current missing model before OpenRouter inference.

Live unauthenticated catalogue: HTTP 200, 491 models, 14 fixed `:free` entries at
review time. Exact pinned `openai/gpt-oss-20b:free` absent; its endpoint HTTP 404.
Five non-alias free candidates advertise both `response_format` and
`structured_outputs`, zero prompt/completion prices and endpoint HTTP 200:

| Model | Public endpoint provider | Strict privacy proof |
| --- | --- | --- |
| `prime-intellect/intellect-4:free` | PrimeIntellect | Not supplied |
| `liquid/lfm-3-1.7b:free` | Liquid | Not supplied |
| `particle-ai/particle-1:free` | Particle AI | Not supplied |
| `nvidia/nemotron-3.5-super-vl:free` | Nvidia | Not supplied |
| `z-ai/glm-5.3:free` | Decart | Not supplied |

Their full endpoint responses contain no ZDR/retention/training/data-collection
policy fields, including nested objects. HTTP 200 is a **listing**, not a working
inference/capacity test. Schema support is not proof that a model reliably performs
13+ safety classification. No alternative was vetted, added or tried. The dynamic
`~z-ai/glm-latest:free` alias was excluded; no random/free router was substituted.

Current official policy findings (all six requested pages returned HTTP 200):
- [Free variant](https://openrouter.ai/docs/guides/routing/model-variants/free):
  only listed free variants/free endpoints are free. Paid endpoints/fallbacks or
  paid add-ons can incur charges; no search/moderation plugins are enabled here.
- [Provider logging](https://openrouter.ai/docs/guides/privacy/provider-logging)
  and [ZDR](https://openrouter.ai/docs/guides/features/zdr): training and retention
  are separate. `zdr:true` inherits account/guardrail Safety Retention choices;
  unconfigured self-serve accounts allow Safety Retention. It is not by itself a
  strict no-retention guarantee. ZDR also has legal/CSAM safety exceptions.
- [Pricing](https://openrouter.ai/pricing): Free lists 50 requests/day and **No**
  Data Policy-Based Routing. We did not prove that a no-spend Free account can
  enforce this pilot's required privacy controls. Do not buy credits/upgrade to
  bypass the blocker. A fallback turn can use three OpenRouter requests (input
  check, generation, output check), not one; provider caps are not founder-exempt.
- [Terms](https://openrouter.ai/terms/) and [Privacy](https://openrouter.ai/privacy):
  minimum age is 18, consistent with the existing requester gate. Customers must
  review applicable model/provider terms. OpenRouter says it does not train on
  Inputs/Outputs; selected providers have their own practices. This is not a
  provider-by-provider legal/safety approval or absolute zero-retention promise.

**Concrete next steps, only if genuine free availability/privacy proof changes:**
1. Obtain a fixed production-capable free model + exact provider whose endpoint,
   current terms, structured schema, zero prices and no-training/no-routine-retention
   routing are verifiable on the no-spend plan. Review any safety/legal exceptions.
2. A reviewed server change must pin **both model and provider** (`provider.only`),
   fail closed on unavailable/unhealthy/privacy-unknown endpoints and preserve all
   price/schema/screening/rate guards. The prepared `routerPolicy()` currently has
   zero prices/ZDR/deny/no fallback, but no exact provider allowlist; do not enable
   it merely because the old model reappears. Update material scope consent before
   sending to a newly reviewed route; don't assume old optional consent suffices.
3. Keep mocks and fixture isolation tests passing, then arrange an expressly
   authorized synthetic test through existing authenticated server controls—no
   private chat or key export, no bypass/test production DDL. Only after that may
   the owner explicitly approve activation. No live inference was attempted here.
4. No secure input is needed **now**. If all blockers are resolved and a key is
   actually required, Ryan enters `ASK_TALIA_OPENROUTER_API_KEY` only in **Supabase →
   Blank-Space → Edge Functions → Secrets**. Never chat/GitHub/browser storage.
   Do not set `ASK_TALIA_OPENROUTER_FALLBACK`, `_MODEL`, `_PROVIDER_REVIEWED` or
   `_FREE_PLAN_CONFIRMED` as a workaround. Groq settings stay unchanged.

Verification: existing Edge mocks pass 429/503, bounded identical cross-provider
context, strict malformed/safety/auth rejection, no paid/add-on requests and
revoked consent. Executable local SQL fixtures pass owner/age/RLS, optimistic
learning notes, three bounded same-chat exchanges, delete/clear/revoke preventing
old context, export limits and scope/provenance isolation. Actual public snapshot
is rejected by `eligibleFree`. These tests do not prove a live model's safety or
capacity; no completion, billing, real user data or provider authentication used.
