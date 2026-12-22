# Audit: Floor 1 — the Mailroom (Level 2, milestone M0)

*2026-12-16. Built from /workspace/next-level/PROPOSAL.md (Option 1) and the approved v2 preview, after Danishpreet's "trim the clutter and build it into the game" (pt230u).*

## Rooms and flow
| Room | Path | What happens | Exit |
|---|---|---|---|
| Message Room (Level 1, now FLOOR 2) | `~/floor-2/messages/` | Unchanged cutscene, then the LEVEL 1 COMPLETE card. New button **Take the stairs down** (640, 600). After Level 1 is complete the room's stairs (866..920, 290..380) also lead down. | stairwell |
| Stairwell | `~/floor-1/stairwell/` | Six steps down (collider), one hanging tube light, a dead pneumatic tube, a painted **1**. Fern: "Floor 1 sorts everything that was ever sent." Noor: "Including what I didn't." | SORTING door (905..985, top wall) |
| Sorting Hall | `~/floor-1/sorting/` | Two conveyor belts over an open chute (x 564..716, nobody stands in it). Reply-All on the east side; the lit cubby D2; the EXIT card by the east door. | east door → Dead Letter Office |
| Dead Letter Office | `~/floor-1/dead-letters/` | Shelves of tied bundles, Noor's cleared desk (sealed box, green banker's lamp), the clerk's stamp table, the Unread Badge pile on a pallet. Fern: "Your desk was cleared in August." Noor: "I didn't leave. I was—". | OUTBOX door (shut until READ) |
| Outbox | `~/floor-1/outbox/` | A long hall, runner carpet, two dim pendants, a reader gate, the Outbox terminal behind glass typing by itself ("> Love you too, Papa."). It goes quiet when Noor comes near. At the gate: Noor "That's my name on it." → end card **FLOOR 1 — THE MAILROOM / THE OUTBOX / To be continued.** | — |

## Cards (all hide their line until the Caret is inside; same rules as docs/caret.md)
| Card | Line | Pairs with | Effect of the trade |
|---|---|---|---|
| m_slot (cubby D2) | SLOT IS **ONE** | m_reply | gives ONE |
| m_reply (on Reply-All) | REPLY IS **ALL** | m_slot | REPLY IS ONE: every copy folds like a letter and slides back along the belts into the stack; no more copies |
| m_exit (east door) | EXIT IS **EAST** | m_beltA, m_beltB | gives EAST (taken from across the chute) |
| m_beltA / m_beltB | BELT RUNS **WEST** | m_exit | BELT RUNS EAST: that belt carries Noor east over the chute (240 px/s, faster than her 230 px/s walk, so walking against a belt gets nowhere) |
| m_stamp (stamp rack) | STAMP IS **READ** | m_badge | gives READ |
| m_badge (on the Unread pile) | BADGE IS **UNREAD** | m_stamp | BADGE IS READ: the pile fans open, the Outbox door unlocks |

## Enemies (M0 scope)
- **Reply-All**: a stack of letters on a cart. While ALL it spits a grey, shadowless loose-letter copy every 4 s (max 3) onto a west-running belt; the copies ride to the end and walk at Noor (64 px/s). Contact hurts (1 HP) and knocks her back. One J hit tears a copy. Reply-All itself is not fought in M0.
- **Unread Badge**: grows a stage every 6 s while UNREAD (sound + squash); READ is its only state change in M0. It does not attack.

## Caret on this floor
- **Reach**: 620 px to a card's centre (the chute is 152 px wide). A card straight ahead (within ~25°) is picked at any reach; otherwise nearest plus facing.
- **Holding indicator**: the carried word on a paper slip above the Caret, a short cyan stem down to it, a cyan foot bar; the Caret is tinted pale cyan. No circles or rings.
- A write is one atomic trade between two cards. A carried word is view state: Q / recall / death / leaving the room put it back. A card that does not pair with the carried word never shows the open-line sign.

## Art and sound
- Plates: `art/tools/mailroom/hall3.py` (the trimmed Sorting Hall, generated from the preview's hall2.py by `_mk_hall3.py`), `rooms3.py` (stairwell, dead letter office base/open, outbox), rendered with Blender 4.2 Cycles at 2x (`run_sorting.sh`, `run_rooms2.sh`), finished by `post_mailroom.py` (projected wall text, warm pools, grade, bloom, vignette, code-view plates, belt strip, sprite sheets, `game/src/mailroomart.ts`).
- **Trim** (Sorting Hall vs the v2 preview): cut the bay paint lines, rug, pallet, drain, pneumatic capsule, notice board, route chart, conduits, junction boxes, vent, sorting frame, banker's table, east mail cart, sacks, box, floor envelopes and the SE pendant; fewer envelopes in the cubbies. Kept the clock, pigeonholes, lit cubby, belts, chute, west cart, two pendants.
- **Lamps**: an opal skirt that glows (emission), an enamel crown, a hot rim and the bulb visible below, so they read as lit pendants, not umbrellas.
- **Cubby labels**: one large cream label per column on the bottom shelf, letters A–P, drawn crisp in post.
- **Noor E/W**: `art/tools/mailroom/noor_ew.py` puts the preview's side renders into the E and W rows of `noor_idle` / `noor_walk` (shadow removed, 1x, feet on the shipped baseline 172, colour matched to her N/S frames' mean) and re-runs the wire8 code-view pass on those two sheets. It always reads the untouched originals (`/workspace/mailroom-m0/noor_before`, = commit a820d81), so it never processes Noor twice.
- **Sound**: `art/tools/mailroom/mailroom_sound.py` (numpy synthesis + ffmpeg Vorbis): a bed per room (stairwell shaft air + far phone; sorting motor hum + roller ticks + far stamp + capsule hiss; dead letter clock + paper + ballast buzz; outbox low drone + air) and six one-shots. The sorting bed's bass is down from ~80% of its energy under 150 Hz (preview) to ~44%.

## Tests
`game/tests/mailroom.mjs` (`ONLY_MAILROOM=1 node tests/playtest.mjs`, also part of the full run): 40 checks — the stairs down from the Level 1 card, ~/floor-1/ paths, each room's own bed and no load errors, copies spit / grey / shadowless / no letters / no drawn card (measured from the scene), one hit tears a copy, the Caret takes EAST across the chute, the slip, Q puts it back, EAST turns belt A, the belt carries Noor over the chute, Noor can't stand in the chute, ONE over ALL folds and slides the copies back and stops the spitting, the shut door blocks, the badge grows, death while carrying puts READ back, READ opens the door, the terminal typing and its quiet, the gate end card, leaving a room while carrying, a belt never takes ONE, zero console errors in both runs. `MAIL_SHOTS=<dir>` saves review stills.

## Known gaps (M0)
See docs/HANDOFF.md (2026-12-16, Mailroom M0) "Weak spots".

## M1 polish (2026-12-16)
- Stairwell re-dressed (bulkhead lamp and warm pool, handrail, building mail chute, mail trolley, painted lane, dropped letter). Dead Letter Office brighter; desk lamp soft, no white burn-out. OUTBOX sign moved beside its door, clear of the top-right HUD.
- Reply-All attack: telegraphed lane blast (0.8 s), 1 hp, dodged by stepping out or dashing; stops on ONE.
- Unread Badge attack: marked squares on the floor (0.9 s), one per growth stage, then red squares drop; stops on READ.
- Belts: after the exit's EAST is used once, belt A and belt B can pass EAST between them.
- Idle lines for all four rooms. UB sheet packed at 1x (3913 x 718). Noor's side head rounded (noor_side.py).
- Touch controls for the Caret: tap card = send / write, tap word = pick, tap slot again = write, tap away = recall; hold READ = take.
- Checks: game/tests/mailroom.mjs now 57 (the puzzle runs use mail('calm') so the attacks do not interfere).

## The Inbox boss (2026-12-16)
- The Outbox reader gate opens onto a new room, the Inbox (`~/floor-1/inbox/`), instead of ending the level. No way back.
- Cards (only the current phase's are out): m_inbox INBOX IS **FULL** <-> m_bin BIN IS **EMPTY** (phase 1); m_sender SENDER IS **UNKNOWN** <-> m_env ENVELOPE SAYS **PAPA** (phase 2); m_message MESSAGE IS **UNREAD** <-> m_kept ENVELOPE IS **READ** (phase 3). The phase is read from the plates.
- Attacks: phase 1 volley (three lanes from the spill, 0.9 s tell, 1 hp, cool 3.4 s); phase 2 minions (letter stacks: 0.75 s lane tell, 330 px; envelope: 0.9 s square mark). Minions take two J hits; one is resent 8 s after a tear while the phase lasts. Phase 3: none. mail('calm') turns all of it off for the puzzle checks.
- Plates: art/tools/mailroom/inbox.py (base = full, open = emptied; the feed chute's open mouth tipped toward the camera, dark inside, steel lip), post_mailroom.py inbox. The unread counter is drawn by the game and ticks with the fight.
- End: Noor reads the letter (text off-screen), then the Level 2 end card: FLOOR 1 — THE MAILROOM / THE INBOX / Time / The stairs lead down to B1. / To be continued.
- Dev level select: The Inbox (boss), phase 2, phase 3, Level 2 end card.
- Checks: game/tests/mailroom.mjs gained the boss run (phases, trades, minions, tear, fold, no letter text, end card) and an attack run (volley hit/dodge, minion tells, death mid-fight keeps the phase).

## Weak-spot fixes (2026-12-22)
- Feed chute rebuilt as a square brass chute fully in frame (hatch, wall run with joint bands, elbow, spout, open rimmed mouth left of the trays, a letter sliding out in the full room). Plates re-rendered and re-graded.
- Minions: own Blender art (ib_stack tied letter bundle on paper feet; ib_env sealed envelope on paper feet with flap and red tab), 18 frames each: idle, tell, attack, fold.
- Phase 3 ending: quiet staged beat, Noor sitting with the letter (noor_read.png), warm pool, slow pause, soft paper sound. Words off-screen.
- Own ambience inbox.ogg (synthesised). Kept envelope and its cards moved up to y 486, clear of the bottom HUD.
- Noor's side head rounded further (cast factor 90).
- Still open: the spout's front reads a little flat; the optional Mailroom story objects were not added.
