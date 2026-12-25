# Level 3 — B1, The Schedule Floor (design, approved)

Status: **design approved** (2026-12-23: Danishpreet approved the Level 3 direction and asked for the story doc and a Blender room preview). **Not built.** No game code has been touched. The room preview is Calendar Hall, made with `art/tools/b1/b1_preview.py` (Blender, procedural only, no AI art); it waits for Danishpreet's review before anything is wired in.

## Where it sits in the story

Level count (locked, pt240u): Phase 1 has five levels, one floor each, going down. 1 = FLOOR 2 (done), 2 = FLOOR 1, the Mailroom (done, ends with the Inbox boss), **3 = B1**, 4 = B2, 5 = B3. The Level 2 end card says the stairs lead down to B1.

After reading Papa's letter in the Inbox, Noor goes down to **B1 — THE SCHEDULE**, the underground conference and scheduling floor where the company logs time and meetings. Everything here is a record of *when*: calendars, bookings, clocks, the minutes of meetings. The floor is calm and orderly, and that order is the problem: B1 decided things in advance.

**The mid-game reveal (locked lore, phase-1-after-hours.md).** In the Log Room, on the log table, Noor finds the timestamped rejection of her father's Sethi Signs claim (CLAIM #4471). Its timestamp is **dated BEFORE the fire**. The decision was logged before the thing it claims to judge ever happened; the claim was never going to be read. This pays off the corrupted timestamp on the Draft's claim shard from Level 1.

Fern's B1 hint line (Phase 3, locked): **"I only grow where someone remembers."** As always, she deflects if Noor asks.

Hidden layer (never stated on this floor): the pre-dated rejection is also a clue to the final-floor twist. It is shown as a fact about the claim, not about Noor.

## Look and feel

Calm, clean, uncluttered underground conference floor. Atmosphere comes from architectural light and a few well-placed props, never clutter.

- **Palette, distinct from the floors above:** Floor 2 is deep navy office; Floor 1 is the warm brass Mailroom. B1 is **cool slate-concrete**: smooth poured slate floor with subtle recessed brass/steel guide tracks, frosted-glass conference partitions in dark anodized aluminum frames, matte-stone back walls, soft cool-white ceiling light strips that lay calm rectangular pools on the floor.
- **Accents:** warm amber for **BUSY** / booked / late (muted coral-amber), calm seafoam-teal for **FREE** / open / early. Red stays reserved for things that hurt (the Inbox rule).
- **Time stuck in August:** every clock and calendar on B1 reads an August date; the signature clock reads `AUG 14 · 11:47` (11:47 is the corridor time recorder's frozen time).
- **Telegraphs are rectangular or linear only.** No circles or rings anywhere, including the Standup's chairs and lanes.
- **Minimal reading:** lines are 6 words max; rules live on the small staff-card-style rule cards (62 x 42 px, Mailroom cards 1.2x), crisp in world space.
- Clue rule: clues must read in low-detail top-down art (floor-text lines, lighting, desk state, sound), never tiny texture detail.

## Rooms (4 rooms + boss, the Mailroom's clean flow)

Route: stairs down from the Inbox -> **B1 Landing** -> **Calendar Hall** -> **The Log Room** -> **The Standup** (boss) -> stairs down to **B2**.

### 1. B1 Landing (quiet arrival)
- A concrete-and-frosted-glass stairwell landing. The stairs from Floor 1 come down at the west; a frosted door east leads to Calendar Hall.
- One wall calendar, frozen on August, and one planter with a small fern (Fern is with Noor, as on every floor).
- Beats: room card **B1 — THE SCHEDULE**. Fern (sticky note): "Down here, everything is booked." Noor: "Who books a basement?"
- Fern's hint line, after Noor looks at the August calendar: "I only grow where someone remembers." Noor: "Remembers what?" Fern: "..." (deflects).
- No enemies. Teaches nothing new; sets the tone and the hint.
- Stand-still line: *The calendar has not turned since August.*

### 2. Calendar Hall (introduces the Calendar Blocks)
- A wide, open hall split into two east-west lanes by a low frosted-glass divider line. Frosted **Calendar Blocks**: schedule partitions (frosted glass in dark anodized frames) that ride recessed floor rails across the lanes.
- Entry card at the west door: **ROOM IS FREE** (the source of FREE). Each Calendar Block carries its own rule card, **SLOT IS BUSY**.
- **Calendar Block** (enemies.md: walls that close in, BUSY -> FREE):
  - Idle/BUSY: the block sits across a lane, its top status bar lit muted coral-amber; the lane is shut.
  - Closing in: the block slides along its rail toward Noor. **Tell:** a rectangular amber band lights on the floor along the rail ahead of it (a straight bar, the width of the lane), plus a soft rail hum rising in pitch. Step out of the lane or dash past before it closes.
  - Contact pushes Noor back along the lane (a shove, 1 damage at most per close); it never traps her: every lane has a way round once a block is FREE, and blocks retract after a close.
  - Crack: take FREE from ROOM IS FREE and write it over BUSY. **SLOT IS FREE**: the block slides open along its rail, its status bar turns calm teal, and a teal rectangular floor-lane highlight runs through the opened gap toward the next doorway. A FREE block stops moving.
  - Half "health" (roster: blocks gain spikes): the second block closes faster and its edge shows thin amber fins along the frame. No new shape language; still rectangular.
- Two blocks, one lane each: the first teaches the tell, the second teaches swapping while a block is moving.
- Exit east opens when both blocks are FREE (or when Noor finds the side route the second FREE block leaves). Door to the Log Room.
- Stand-still line: *Every slot on the board says BUSY. Nobody is here.*

### 3. The Log Room (introduces the Meeting Clock; the reveal)
- A quiet records room: one long log table under a cool light strip, low shelving of bound logs, the wall clock `AUG 14 · 11:47`.
- **Meeting Clock** (enemies.md: time attacks, slows Noor, LATE -> EARLY): a tall, narrow floor-standing schedule clock (a rectangular slab with a split-flap face), not a round clock face.
  - Attack: it marks a **rectangular slow-time zone** on the floor, a straight-edged band that fills amber over 0.9 s (the tell), with a clock-tick cue that slows down. Inside the band Noor walks and dashes slower (about half speed) for a short time. Step out of the band or dash across it before it fills.
  - Its card reads **MEETING IS LATE**. A partner card on the log shelf reads **CLOCK IS EARLY**; take EARLY and write it over LATE. **MEETING IS EARLY**: the clock stops, the bands fade, the room's time settles.
  - Half health (roster: rewinds its own damage once): once, it rewinds one hit (a short reverse flicker on its face), so it takes one extra hit.
  - J hits work as usual; the crack word makes it stop attacking.
- **The reveal:** once the clock is calm, the log table's light comes up on one open log. Its page is a floor-text line (readable, not texture): **CLAIM #4471 — DENIED**, with the timestamp under it. Noor reads the date, then the August calendar date beside it. The room dims and the line types large in the centre: **"It was denied before the fire."** Noor: "Before it even happened." Fern says nothing for a beat, then: "Some dates are written early."
- The east door opens to the Standup.
- Stand-still line: *The logs are in order. That is the worst part.*

### 4. Boss: The Standup, redesigned as The Agenda (design, awaiting Danishpreet's approval)

Status: **design, awaiting Danishpreet's approval** (2026-12-25). Danishpreet rejected the chair-rush Standup ("the battle mechanic is not looking good") and picked **The Agenda**. Nothing in `game/` has been changed. Preview: `art/tools/b1/standup_agenda_preview.py` renders `/workspace/standup-agenda-preview/agenda-idle.png`, `agenda-attack.png` and `agenda-preview.mp4` (not committed). It replaces the chair-rush Standup (empty chairs rushing along marked lanes in turn order) once approved.

**Idea.** The boss is still the meeting, but now the meeting runs on its agenda. A big wall agenda board ticks down item by item; when an item's countdown strip empties, that item happens, as a prop attack aimed at Noor. Noor never breaks the meeting. She edits its agenda: she swaps the order words to decide what comes next, writes defusing words to cancel an item, and writes the minutes book's word onto an item so the meeting's own attack lands on its own minutes. Strategy (what fires next, and at whom) plus dodging (getting out of the telegraphed bands).

#### Room layout
- The long conference table stays down the middle, with the six chairs tucked in on both sides. The chairs are props now, not the boss; the old lane markings on the floor go.
- **The AGENDA board** is the focus: a wide dark board in an anodized frame, centred on the back wall (about 3.3 x 1.3 units), headed `AGENDA` with `AUG 14` at the right. Four rows, each one a rule card line: an order tab, the item, `IS`, its order word, and a countdown strip of six small rectangles at the right.
- The `AUG 14 · 11:47` clock stays on the wall left of the board; the walnut `LOG ROOM` door is at the west.
- **The minutes book** lies open at the west end of the table, titled `MINUTES`, with three small rectangular binding tabs on its near edge (its "health"). It is the thing that takes damage.
- Parked props, kept few so the room stays calm: a low shelf of file boxes by the west wall (BUDGET), a frosted sliding partition parked flat against the east wall (DEADLINE), two neat paper stacks on the table (PAPERS). The stairs down to B2 stay at the east.
- Word sources sit on small taped cards at the room edges: the file shelf, the clock, the partition, the paper stack.

#### How the agenda ticks
- Each row has a **countdown strip**: six small rectangles in a row. Lit segments are amber; spent ones go dark. Rectangular only.
- The **live item** is the row whose order word is `NEXT`: its tab, text and strip light bright amber; the other rows are dim.
- The live strip loses one segment per beat (about 0.8 s a segment, with the floor's tick). When it empties, the item fires.
- After an item fires there is a short gap (about 1.2 s), then the agenda moves on: the fired item goes to the bottom as `LAST`, and every other item moves up one step (`SOON` -> `NEXT`, `LATER` -> `SOON`, `LAST` -> `LATER`). The rows slide to their new places, so the next item is always readable before its strip starts.
- A defused item still comes up, but its strip drains teal and nothing fires: a free breather.
- A redirected item keeps its strip, but the strip is drawn with a teal edge and a small teal rectangular marker points from the row to the minutes book.

#### Item attacks (all prop-animated, telegraphed with straight-edged amber floor bands, dodgeable)
Every attack has a wind-up, a motion and an aftermath. Bands show for about 0.9 s before the hit. A hit is 1 HP. No circles or rings.

1. **BUDGET** (`BUDGET IS NEXT`): file boxes drop. Five cells of a 3 x 2 rectangular grid on the open floor light as amber rectangular bands; the sixth cell stays dark and safe, and the safe cell moves between drops. After the tell, kraft file boxes with lids and labels drop onto the banded cells, staggered, land with a heavy thud and a small paper puff, sit for a beat, then are pulled back up out of frame. Stand in the dark cell, or off the grid.
2. **DEADLINE** (`DEADLINE IS SOON`): the partition wall closes in. The frosted sliding partition leaves the east wall and runs west along a floor rail, pushing a straight amber band ahead of it that fills as it comes. It sweeps most of the room but stops short of the west side, leaving one clear strip; it never traps Noor. Contact shoves her along and costs 1 HP. Then it slides back and parks.
3. **ROLL CALL** (`ROLL CALL IS LATER`): the chairs answer. The six tucked chairs push back from the table in straight lines, three north and three south, each along its own short straight lane marked by an amber rectangular band, then roll back and tuck in. The lanes leave gaps between chairs and along the table ends. Chair castors on concrete, one clack per chair.
4. **PAPERS** (`PAPERS ARE LAST`): paper stacks slide. Two tall paper stacks on the table slide off its south edge and skate across the floor in straight lines, each line shown first as a long amber rectangular band; loose sheets flutter off behind them. They stop at the south wall and slide back. Step out of the line or dash across it.
5. **RECESS** (phase 2 and 3 only, `RECESS IS ...`): the lights dip. Two wide amber rectangular bands cover the north and south aisles for a moment, then the ceiling strips dim over them and the aisles go dark for 1.5 s; anything standing there is shoved out. It is the meeting's pause, and it changes where it is safe to stand rather than throwing a prop.

#### Rule cards and word trades
All lines are 6 words max. A trade is atomic: the word Noor writes in swaps with the word it replaces, which goes back to the card she took it from.

Agenda rows (each row is a card):
| Row | Start line |
|---|---|
| 1 | `BUDGET IS NEXT` |
| 2 | `DEADLINE IS SOON` |
| 3 | `ROLL CALL IS LATER` |
| 4 | `PAPERS ARE LAST` |

Other cards:
| Card | Where | Line |
|---|---|---|
| Minutes book | west end of the table | `MINUTES ARE TARGET` |
| File shelf | west wall | `SHELF IS CUT` |
| Clock | back wall | `CLOCK IS MET` |
| Chair row | south side of the table | `SEATS ARE ABSENT` |
| Paper stack | table | `STACK IS FILED` |
| Phase 3 card | the file shelf, from phase 3 | `SHELF IS SIGNED` |

**Reorder.** Swap order words between rows. Take `LAST` from `PAPERS ARE LAST` and write it over `NEXT` on `BUDGET IS NEXT`: `BUDGET IS LAST`, `PAPERS ARE NEXT`. PAPERS now fires next and BUDGET goes to the end. Use it to bring up an item you have defused or redirected, or to push a dangerous one back.

**Defuse.** Each item has one defusing word. Writing it over the item's order word cancels that item; the order word goes back to the source card, so the item loses its place in the order and is skipped when it would come up.
| Item | Defusing word, from | Result |
|---|---|---|
| BUDGET | `CUT`, from `SHELF IS CUT` | `BUDGET IS CUT`: no boxes drop |
| DEADLINE | `MET`, from `CLOCK IS MET` | `DEADLINE IS MET`: the partition stays parked |
| ROLL CALL | `ABSENT`, from `SEATS ARE ABSENT` | `ROLL CALL IS ABSENT`: the chairs stay tucked in |
| PAPERS | `FILED`, from `STACK IS FILED` | `PAPERS ARE FILED`: the stacks stay on the table |
A defusing word written on the wrong item bounces, and the word goes home.

**Redirect.** Take `TARGET` from `MINUTES ARE TARGET` and write it over an item's order word: `BUDGET IS TARGET`, and the book becomes `MINUTES ARE NEXT`. When that item fires, its attack turns on the book instead of Noor: the boxes drop on the book, the partition slides into the table's end, the chairs roll into the table, or the paper stacks slide onto the book. The book takes 1 damage and loses one binding tab. The item stays redirected until Noor swaps `TARGET` out again.

**Undo is always possible.** Every trade can be reversed by trading back, so no trade can soft-lock the fight.

#### Three phases (each changes the rules)
- **Phase 1: one item at a time.** Four rows, one live strip. Teaches the tick, the tells, reordering and the first redirect. Ends when the minutes book has taken **1** redirected hit: its first tab goes, and the book jolts open a little.
- **Phase 2: two at once.** The rule changes: the agenda now runs **two live items**, the `NEXT` row and the `SOON` row, whose strips drain together, so two attacks overlap. `RECESS` joins as a fifth row (`RECESS IS LAST`, and the others shift). A redirect on either live item sends that one attack to the book. Ends when the book has taken **2** more redirected hits.
- **Phase 3: the book is sealed.** The rule changes again: the book reads `MINUTES ARE SEALED` (it has no `TARGET` to give), and redirected attacks bounce off it. The two live items keep running. Noor takes `SIGNED` from `SHELF IS SIGNED` and writes it over `SEALED`: `MINUTES ARE SIGNED`. The signed book then turns its own line back to `MINUTES ARE TARGET`, so it can be aimed again. Then one more redirected hit lands, and the book falls open.

Book health: 3 binding tabs. Phase 1 takes the first, phase 2 the next two. The phase 3 hit does not need a tab: it opens the book.

Unpredictable but readable: in phase 2 the two live items are always both shown as live before they fire; the safe cell of BUDGET and the clear strip of DEADLINE move, but only between attacks, never during a tell; the agenda never fires the same item twice in a row unless Noor ordered it that way.

#### How the minutes book takes damage
Only a redirected item hurts it. When a redirected item's strip empties, its props travel to the book instead of to Noor, the book's page flashes a teal rectangular frame on impact, and one binding tab goes dark. J hits do nothing to the book: Noor does not destroy it, the meeting's own agenda does.

#### Ending: the pre-dated claim
When the last hit opens the book, all attacks stop and the agenda strips go dark. The open page is shown as a readable floor-text line: `CLAIM #4471 — DENIED`, with its timestamp, the same date as the Log Room log, **before the fire**. The agenda board's rows rewrite themselves one by one to `CLAIM IS DENIED`. Noor: "They wrote it down before." Fern, on a sticky note: "Before anyone asked." The stairs to B2 light teal.
End card: **B1 — THE SCHEDULE / THE STANDUP / The stairs lead down to B2. / To be continued.**

#### Death, reload and dev jumps
- The phase is read from the cards: book tabs lost and whether the book is `SEALED` / `SIGNED`, so death, reload and dev jumps land in the right phase.
- On death, a carried word snaps home. The agenda resets to that phase's starting order, countdowns refill, defused and redirected items from the current phase are restored, and props return to their places. Book damage from earlier phases stays.
- Reload: same as death, from the saved cards.
- Dev jumps: "The Standup (boss)" (phase 1), "The Standup: phase 2", "The Standup: phase 3", "Level 3 end card". Each lands Noor on open floor south of the table, full HP, with the 3.5 s arrival grace.

#### Open questions for Danishpreet
1. Is `TARGET` the right redirect word, and is `MINUTES ARE TARGET` a good line for the book?
2. Should RECESS be in, or are four attacks enough?
3. Three or four binding tabs on the book.

## Rules it keeps

- Noor does not destroy the floor's things; she changes what they say. Each step ends with one atomic word trade (docs/caret.md).
- Attack language: telegraphed rectangular bands and straight lanes; step out or dash (i-frames).
- Red only for things that hurt. Amber = busy/late/telegraph, teal = free/early/solved.
- No circles or rings in tells, UI, clock faces or floor marks.
- Lines 6 words max. No voice acting; Fern on sticky notes, Noor as floor text, enemies only through rule cards.

## Sound and ambience

- Bed: low air-handling hum, a faint cool electrical tone from the light strips, and a soft distant tick (the floor's signature). No rain down here.
- Calendar Block: rail hum rising as it slides; a soft magnetic clack when it seats; a calm teal chime-free glide when it goes FREE.
- Meeting Clock: a tick that slows down as its band fills (distinct wind-up cue); a reverse whir on its one rewind.
- Standup (Agenda, proposed): the agenda tick, a heavy thud for each file box, the partition rail hum, chair castors, paper sliding; a teal page flick when the book is hit.
- Reveal: the tick stops; silence; one key click as the line finishes typing.

## Dev level select (plan)

New **B1** column: "B1 Landing", "Calendar Hall", "Calendar Hall: FREE", "The Log Room", "The Log Room: the reveal", "The Standup (boss)", "The Standup: phase 2", "The Standup: phase 3", "Level 3 end card". Every jump must land Noor on valid floor with full HP and a short arrival grace where enemies are active (the dev-jump checks added in GB-22/GB-23).

## Open questions for Danishpreet

1. Phase 2 and 3 card lines for the Standup (CHAIRS ARE BUSY <- FREE, LOG IS SEALED <- OPEN) are proposals.
2. The exact pre-fire date printed on the rejection is not fixed in the lore; the doc only says it is dated before the fire.
3. Preview look: Calendar Hall stills and clip are for review before any build.
