# Prompt Injection — Enemy Design

Every enemy has: (1) style matching its complaint, (2) clear tells (floor flash / wind-up pose / sound), (3) one move cracked only by a word swap on its plate, (4) a half-health change, (5) a punish window after its big attack.
Enemies speak only through plates. Copies (and fakes) cast no shadow.

## Phase 1 — Draft floor
### Paper Dummy (tutorial, corridor)
Plate "DUMMY IS STILL". Never attacks until swapped to "DUMMY IS QUICK" (teaches that swaps change enemies). Then one slow swipe to practise dodging.

### Scribble (basic mob, archive) — 3 hits
Crawling ink doodle. Lunge with 0.6s squash tell. Plate "INK IS WET": swap WET→DRY and it cracks, takes double damage. Half health: speeds up. Punish: 1s stuck after a missed lunge.

### Sticky Note swarm (mob, archive) — 1 hit each, groups of 4
Flutter and dive. Plate "NOTES STICK TOGETHER": swap TOGETHER→APART and the swarm scatters, diving one at a time. Punish: grounded after a dive.

### BOSS: The Draft (locked)
Unfinished work that was never sent. 3 health bars, ~25–30 Caret hits.
- Paper Swipe: two slashes, floor flashes first.
- REPHRASE Ring: shockwave, dash through it (i-frames).
- Crumple Toss: three paper balls in a spread.
- Guard plate "THE DRAFT IS STRONG": swap STRONG→WEAK (WEAK from a plate in the arena edge) to break guard.
- Half health: splits into two shadowless Drafts; the real one keeps the plate.
- Punish: 2s pause after REPHRASE Ring.
- Defeat drops the claim shard with the corrupted date.

## Phases 2–5 roster (sketch, refine per floor)

> Level count locked 2026-12-16 (pt240u): the roster's 2-5 are Phase 1's levels 2-5. 2 = FLOOR 1, the Mailroom (built, ends with the Inbox boss); 3 = B1, 4 = B2, 5 = B3.
| Phase | Enemy | Complaint / style | Crack word | Half-health change |
|---|---|---|---|---|
| 2 | Reply-All | spams copies of itself | ALL→ONE | copies start mimicking Noor's moves |
| 2 | Unread Badge | grows the longer ignored | MANY→ZERO | splits into red dots |

> Mailroom M0 (2026-12-16) ships a first cut of both: Reply-All's card is REPLY IS ALL (ALL→ONE folds its grey copies back), Unread Badge's is BADGE IS UNREAD (UNREAD→READ, from the stamp). See docs/audit/mailroom.md.

> M1 (2026-12-16): both have real attacks. Reply-All blasts a telegraphed lane of slips at Noor; the Unread Badge marks squares on the floor where she stands and drops red squares on them. The Inbox boss is a design preview only: docs/story/inbox-boss.md.

| 2 | BOSS: The Inbox (built) | flood of letters, then mail minions, then one letter | FULL→EMPTY, UNKNOWN→PAPA, UNREAD→READ | phase 2: small mail minions (a tied letter bundle, a sealed envelope; own art) |
| 3 | Meeting Clock | time attacks, slows Noor | LATE→EARLY | rewinds its own damage once |
| 3 | Calendar Block | walls that close in | BUSY→FREE | blocks gain spikes |
| 3 | BOSS: The Standup | circle of chairs, turn-based rushes | LONG→SHORT | chairs fight too |
| 4 | Claim Form | grabs and stamps DENIED | DENIED→OPEN | forms stack into a tower |
| 4 | Fine Print | tiny fast text bullets | SMALL→LARGE | text hides in shadows |
| 4 | BOSS: The Adjuster | uses Noor's own swaps back | NO→YES | steals a word from the player |
| 5 | Echo | shadowless copy of Noor's moves | COPY→REAL | learns her last combo |
| 5 | Autoreply | answers every hit instantly | FAST→SLOW | magenta text bullets |
| 5 | FINAL: The Model | the AI that wrote Noor | NOOR→YOU | arena loses words one by one |

> Inbox boss (2026-12-16, built): three trade phases (docs/story/inbox-boss.md). Phase 1 volleys three telegraphed lanes of envelopes; phase 2 sends small mail minions with their own art (two tied letter bundles on paper feet with a short lane blast, one sealed envelope on paper feet with a red tab that drops a square; idle, tell, attack and fold frames), two J hits each, all fold on PAPA; phase 3 has no attacks.

## Boss attack visuals and screen framing (GB-26, applies to every boss)

- Every boss (The Draft, The Inbox, The Standup, and the B2 / B3 bosses to come) attacks with bespoke animated visuals that belong to its room: a wind-up telegraph, a motion phase, and an impact / aftermath. The Inbox throws folded envelopes and sealed letters (they lift and tilt toward Noor with a paper flutter and an amber-red glint, fly with speed streaks and flutter, then crumple and scatter). The Standup's chairs pull back and rattle on their casters while chevrons run down a straight rail lane, lean and streak during the rush, then skid, recoil and kick up dust and sparks.
- Never plain rectangular blocks, bare lane fills or flat squares as the attack itself. Lane and floor tells stay rectangular / linear (no circles or rings anywhere), but they are dressed with the boss's own props.
- No bottom black strip and no `INT. ...` room-name caption: the room art fills the whole 1280x720 frame in every room.
