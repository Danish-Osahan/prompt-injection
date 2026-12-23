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

### 4. Boss: The Standup (three trades)
- A large conference room: one long table down the middle, empty office chairs along both sides, and straight floor lanes marked between and around the table as rectangular strips.
- The boss is not a monster: it is the meeting. Empty chairs take turns rushing Noor **along the marked rectangular lanes**, one chair at a time, in turn order (a small amber bar lights over the chair whose turn it is, and its lane fills as a straight amber strip for 0.8 s before it rolls).
- **Phase 1 — STANDUP IS LONG.** Chairs rush in turn along the lanes; the meeting never ends. A wall agenda card reads AGENDA IS SHORT: take SHORT and write it over LONG. **STANDUP IS LONG -> SHORT**: the rush turns slow and the turn order breaks.
- **Phase 2 — CHAIRS ARE BUSY** (proposal; "calming the chairs"). The chairs leave their places and close lanes like small Calendar Blocks. A partner card from phase 1's agenda reads ROOM IS FREE; FREE written over BUSY calms them: the chairs roll back to the table and tuck in.
- **Phase 3 — LOG IS SEALED** (proposal; "clearing the log"). No attacks. The meeting log lies on the head of the table, sealed. A card from the calmed chairs reads LOG IS OPEN; OPEN written over SEALED clears the log, and the page shows the same pre-dated timestamp, confirmed. The floor settles; the stairs down to B2 light up.
- Only the current phase's cards are out; the phase is read from the room state, so death, a reload or a dev jump lands in the right phase. A carried word snaps home on death.
- End card: **B1 — THE SCHEDULE / THE STANDUP / The stairs lead down to B2. / To be continued.**
- Names of the phase 2 and 3 cards are proposals; phase 1 (STANDUP IS LONG -> SHORT) is from the approved design.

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
- Standup: chair castors on concrete, one chair at a time; a short tone for each turn.
- Reveal: the tick stops; silence; one key click as the line finishes typing.

## Dev level select (plan)

New **B1** column: "B1 Landing", "Calendar Hall", "Calendar Hall: FREE", "The Log Room", "The Log Room: the reveal", "The Standup (boss)", "The Standup: phase 2", "The Standup: phase 3", "Level 3 end card". Every jump must land Noor on valid floor with full HP and a short arrival grace where enemies are active (the dev-jump checks added in GB-22/GB-23).

## Open questions for Danishpreet

1. Phase 2 and 3 card lines for the Standup (CHAIRS ARE BUSY <- FREE, LOG IS SEALED <- OPEN) are proposals.
2. The exact pre-fire date printed on the rejection is not fixed in the lore; the doc only says it is dated before the fire.
3. Preview look: Calendar Hall stills and clip are for review before any build.
