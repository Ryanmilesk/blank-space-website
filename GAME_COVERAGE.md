# blank.play coverage — Phase 5 first tranche, 2026-12-30

Entry: signed-in **blank.play** (`dashboard.html#play`). New local buttons are in
existing game cards; Colour Chaos and Emoji Mystery have direct library cards.
No new navigation tab. Local computers are original rule-based programs, not
Talia AI, humans, or ranked opponents. No provider, keys, writes, Bits or saved
results. Existing server reward paths remain separate and unchanged.

This is a source/entry-point audit, not certification of production multiplayer
availability. Online modes still depend on existing feature flags, permissions,
age restrictions and server catalogue. No live games or roles were changed.

| Existing game/activity | Solo/practice or local computer | Online / actual limit |
| --- | --- | --- |
| Word Relay | **New:** six-guess turn-based computer race, real five-letter dictionary, correct repeated-letter feedback | Existing 2-player race retained; local bot knows curated answer pool and only its own feedback; not a speed race |
| Three in a Row | **New:** unranked X vs O, careful optimal or relaxed random bot | Existing ranked server bot/rewards and 2-player rooms unchanged |
| Fourline | **New:** you vs 2 computers; 4×4 free placement, win/block/open-line logic | Existing 3–4-player rooms; this is not a gravity/drop game |
| Number Signal | **New:** 5 rounds vs 2 independent random choices, nearest/ties | Existing 3–4-player rooms; chance exercise, not a predictive AI |
| Colour Chaos | **New:** you vs 2 own-hand-only computers, original reverse/surge/shield/spectrum rules | Existing 2–8-player activity unchanged; local 120-move cap, lowest hand wins/ties |
| Emoji Mystery | **New:** 6 user-paced puzzles from a 12-puzzle original set, hints/reveal/result | Existing 2–8-player timed activity unchanged; practice is not a fake rival |
| Chess | Existing local bot or 2 people on one device | Existing 2-player online legal-move service retained; bot is a lightweight heuristic, not expert chess |
| Knockout | Existing local bot | Existing 2–4-player turn-based platform arena; not real-time physics fighting |
| Sudoku | Existing local solo puzzle | No multiplayer |
| Merge Grid | Existing local solo puzzle | No multiplayer; target 192 in 30 moves |
| Stack | Existing local solo falling puzzle | No multiplayer; keyboard/touch, Pause/Restart |
| Pairs | Existing local solo memory game | No multiplayer or ranked rewards |
| Switchboard | Existing solo daily puzzle | Authenticated server/network required; original reward checks unchanged |
| Code practice / trace exercises | Existing individual Classroom exercises | Existing learning/server flows; Python Workspace/runtime untouched |
| The Impostor | **No solo adaptation yet** | Existing 3–12-player adult social game. Do not simulate secret social knowledge with fake participants |
| Truth or Dare | **No solo adaptation yet** | Existing 2–12-player safe prompt/skip activity; not a bot contest |
| Sketch Battle | **Not a working game yet** | Catalogue concept disabled by default; backend explicitly rejects unsupported activity start. No drawing relay shipped |
| Lost in Translation | **Not a working game yet** | Catalogue concept disabled by default; backend start unsupported. Requires genuine creative relay |
| Secret Agent | **Not a working game yet** | Catalogue concept disabled by default; backend start unsupported. No hidden-board team engine |
| Snake Arena | **Not a working game yet** | Disabled concept; no tested movement authority/transport. Do not enable online |
| Turbo Circuit | **Not a working game yet** | Disabled concept; no tested race/checkpoint authority/transport. Do not enable online |

## Implementation and boundaries

`solo-rules.mjs` holds pure bounded rules and a per-round seeded generator;
`solo-games.js` holds scoped interfaces, explicit restart and timer disposal.
Computers get their own/public information only. All state is browser-local and
inspectable; these games must never be used to grant competitive rewards.

`solo-words.js` lazily loads ~52 KB only when Word Relay starts. It is the same
8,636 public-domain ENABLE1 five-letter subset already committed in migration
202612190006_online_games.sql, not a new external dictionary/service. Curated
answers are the existing safe online answer pool. Some legitimate words may be
absent from this finite dictionary. No submitted words leave the page.

No service-worker additions, install/offline promise or private caching. After
static modules and word dictionary load, rounds need no network. Opening the
site/game afresh without cached static assets can still require Internet; retry
copy is provided if the word list fails. Context, timers and drafts are not saved.
Voice and online activities are separate: local play does not create a lobby,
invite friends, start a microphone, or tear down the shared voice manager. No new
local-mode controls were added to voice activity invitations in this tranche.

## Verification / precise continuation

Executable rules tests cover every line, illegal moves, exhaustive careful Three
(no losses), seeded 3-seat Fourline, all curated answers/dictionary, repeated
letters, independent signal choices/ties, card effects and 300 complete seeded
matches (legal moves, win/ties, draw refill, 120-turn termination). Actual signed-in
Home→blank.play fixtures exercise phone/desktop controls, wrong/short word,
computer turn lock, restart/pending-timer disposal, hint/reveal, complete signal
rounds, one full card match, theme/overflow, existing chess/Knockout and online
lobby entry. No real user game, reward, message or provider request is made.

Next scoped work, **not shipped**: meaningful Truth solo prompts and drawing
practice before attempting social deduction adaptations; genuine Sketch,
Translation and Secret Agent engines; optional original disk-flip strategy or
reaction duel only if independently polished/tested. Snake/racing require an
appropriate authoritative transport before online enablement. No need to add
more catalogue placeholders. Physical-phone keyboard/touch and cross-account
multiplayer/voice sessions remain real-device checks, not claims from fixtures.
