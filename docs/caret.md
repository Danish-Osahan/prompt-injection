# The Caret: one job

**What it is.** Noor's stolen write-cursor. It's the rendered pale I-beam with small eyes (`assets/sprites/caret_idle.png` / `caret_move.png`, from the first commit). It is the only cursor on screen. The cyan code-drawn I-beam (added in 11dacf0) is gone, and `drawCaretMark` now always hides.

**Its job.** Some things hide their words. The Caret goes inside one, and only there can Noor see the line and choose which word to change.
- Ordinary things show their words. Noor takes and throws them without the Caret: hold E to take a word, press F to throw it. Reading (floor notes, letters, wall notes, lookables) is R, never E.
- A guarded thing shows no words until the Caret is inside. Its line is printed on its staff ID card, and while hidden the card carries only ragged ink bars where the words would be (no letters exist anywhere in the display list). There are no rings.
- While the Caret is inside, the full line prints on the card. The selected word is reverse-printed (a block of ink with the word knocked out), and the Caret stands just past the card's right edge on that word's row, so it never covers the word.
- Only the selected word can be replaced, and only if it's the word that can change. Any other selection bounces the throw with a short reason, and the word goes home to where it came from.
- When the Caret leaves, the line hides again, unless it's solved.

**Controls (corridor guard).**
| Input | Effect |
|---|---|
| F, empty hands, guard in range (460px) | The Caret flies in. `GUARD IS QUICK` prints on the guard's ID card (rows `GUARD IS` / `QUICK`). The Caret lands on GUARD, the first word. |
| F, holding a word, line shut | The Caret goes in first and the word stays in hand. |
| Hold E at the clock, Caret inside | Takes STILL. The Caret stays in the guard on the word it was on. Both orders work: take first then send, or send first then take. The clock's reach is 190px (other sources 130px), so the end of the left hall under the clock counts. Holding E out of reach with the Caret inside shows `STILL IS ON THE CLOCK` and cues the clock. |
| ← / → (or mouse hover over a word, or tap on touch) | Move the Caret word to word. ← / → don't move Noor while the Caret is inside; ↑ / ↓ and WASD still walk, so an arrow-key player can reach the clock. |
| Hints near the guard | The one HUD hint chip (`← → MOVE CURSOR`, `F THROW`, …) is placed off the guard's ID card and the parked Caret: below Noor first, else shifted left/right, further below, or above. The clock hangs above the top of the walkable floor, so Noor never covers its face or word. |
| F, holding a word, Caret inside | Throw (never a recall while a word is in hand). If QUICK is selected, it becomes `GUARD IS STILL`: STILL re-prints in teal on the card with a short print-head wipe (260 ms). If GUARD or IS is selected, the throw bounces, Fern gives the reason, and STILL returns to the clock. |
| F (empty hands) / Q / Esc, Caret inside | Recall: the Caret comes home and the line hides again. Esc recalls instead of opening the menu while the Caret is inside. |
| SPACE while the Caret is out | No dash. A `CURSOR OUT` tag shows, and Fern explains once. Walking still works. |

**Cost.** While the Caret is out (flying in, or inside a line), Noor can't dash. To keep that fair, the guard's repeat swipe wind-up goes from 0.20s to 0.5s while the Caret is out, so you can walk out of the reach of a readable tell. The first swipe was already 0.95s.

**Soft-lock protections (unchanged).** F mashed while the Caret is in flight is ignored and the word stays in hand. A throw at the open line can't be dodged or missed from any range. A missed or bounced word returns to the clock. If the clock shows QUICK while nothing is held and the guard isn't STILL, it resets to STILL after 1.6s. Wrong-word bounces use the same return path, so they can't strand STILL.

**Fern's teaching lines (named boxes with portraits).**
1. Near the guard: "That guard blocks the exit. It hides its words." / "Press F. Send your cursor in."
2. Caret lands: Noor: "My cursor's in it. I can see its line." / Fern: "← → move your cursor. Put it on QUICK." / "Hold E at the clock for STILL. F throws it in." (or "You have STILL. F throws it in." if it is already in hand)
3. Wrong word (once per word): "GUARD is what it is. Can't cut that." or "IS just joins words. Can't cut that." / "Move onto QUICK. STILL is back on the clock."
4. First blocked dash: "No dashing while your cursor's out. F with empty hands calls it back."
5. Hitting the QUICK guard: "It's quicker than you. Hitting it won't work." / "Send your cursor in first." (line shut) or "Put your cursor on QUICK. Throw STILL." (Caret inside)
6. STILL lands: "It's STILL now. Still paper tears." / "J to strike." Then after the tear: "It tore. The exit is open."

**The staff ID card (`game/src/staffCard.ts`).** World rule: every enemy is a staff record and wears an ID card in a fixed, big-enough spot; its line (about 4 words, two rows) is printed on it. The card face is a 4x canvas texture shown at 1x (62 x 42 px). It is lit like the paper body it is clipped to (tones sampled from `sentinel.png`): the warm lamp keys it from the right like the body's lit faces, a cool fill from the left matches the shaded faces, the lower edge falls off toward the chest, the clip occludes the face above it, and the thickness edge is lamp-lit on the right and shaded on the left. On it: magstripe, the line in Barlow Condensed ExtraBold (Q tail printed a little heavier so it reads at 1x; a re-printed word is dark teal `rgb(0,60,72)` with a darker `rgb(0,38,48)` stroke and underline so it holds at 1x), a footer with the name (red while it guards, grey once stopped) and a barcode, a faint diagonal sheen, a contact shadow and the mount. The card is a child of the enemy's rig container, so it inherits position, lean and rotation (`setLean`). Dash afterimages are the whole rig: the stand plus a copy of the live card (`card.ghostImage()`), so the ghosts carry the line too.
- The Caret beside the card is the original pale sprite at scale 0.5 (0.45 in hand), with a dark outline: four `0x05080c`-tinted copies of the same frame offset by 1.2–1.6 px (`syncCaretEdge`), so it reads on the pale card at 1x.
- Config: `STAFF_RECORDS[id] = { line, anchor, scale, mount, name, tilt }`. `mount` is `clip | tape | holder | lanyard`; built: the guard (`c_dummy`, `clip`, anchor `(0, -158)`) and the archive's `a_dez` / `a_keeper` (`lanyard`).
- States: `hidden` (ink bars, `printed === ''`), `open` (line printed, `sel` reverse-printed), `still` (changed word re-printed in teal with a wipe), `ready` (the open-line sign: print under thinned bars, cyan wash and glowing edge). `setBlank(word)` draws a dashed gap where a taken word was.
- Hooks: `card.wordBox(i)` (world box per word: mouse hover and floor tags use it), `card.caretSpot(i)` (where the Caret stands), `card.edge()`. Test state: `__pi.state().card` (`state`, `printed`, `selWord`, `fresh`, `wipe`, `rot`, `lean`, `parented`, `rigText` = Text objects inside the guard's rig, must be 0).

**What it never does.** It never takes words (E does). It never aims bolts or melee. It never sticks to things as a marker. Sending it at anything that isn't guarded does nothing (`GUARDED = ['c_dummy']`).

## Word selection must be visible (every StaffCard, GB-5b)

With the Caret inside any card (guard, Dez, Keeper), the selected word is drawn as a **reverse-print block** (near-black, word in paper colour) with a **cyan underline and end ticks**, a short cyan flash on each move, and the other words in the open line dimmed. It redraws on every ←/→ press (`StaffCard.setSel` draws immediately; the archive's `select()` also calls `refreshCards()`), including the first press from the landing word. The player never needs the E chip to know which word is selected. No circles, rings or overlay text. In the open-line (ready) state each word gets a cyan underline and the card carries a cyan `OPEN` magstripe (GB-6: a wider dark-edged band with bigger centred print, so it reads at 1x). Tests: `corridor_softlock.mjs` O, `archive_softlock.mjs` E (pixel probe per word, `selMoves` per press). Archive cards (Dez, Keeper) are drawn at 1.35x so they read at 1x; DEZ_REACH is 165px.

## R looks and reads, E takes (GB-7 note)
In the office every plain lookable answers R: the explore spots (photo, calendar, whiteboard, phones, mug, printer) with Noor + Fern lines, and the older close-up objects (Dez's desk, the lower mug, Kabir's note, the monitor, the whiteboard's sticky note) with the object's own line, logged as looked / lore. The HUD hint `R look` only shows where R will answer. E never looks or reads. Test: `playtest.mjs` office section (GB-7).


## The filing moment (GB-9 note)

Filing is a lamp event, not the Caret's: the beam is the head's sight, and the lamp must first turn toward Noor (>= 1.2 s, telegraphed by the shutter clack and the head moving). While it focuses on her (0.7 s) the slit narrows, the hum climbs and file-card fragments lift toward the Keeper's drawers; she dissolves into the drawer light and is back at the doorway after about 0.6 s with no damage. Carried words and the Caret still snap home as before (`snapAll`).

## Room 3, the Flooded Archive (GB-5 / GB-6): cards give words too

Two staff records, both on lanyard cards, both hidden: **DEZ IS ASLEEP** (Dez, asleep at his desk) and **KEEPER IS AWAKE** (the Keeper in the black water: a drawer-tower body and an iron lantern for a head). The whole room is one trade. Code: `game/src/archive.ts` (`ArchiveRoom`), cards from `staffCard.ts` (`a_dez`, `a_keeper`, mount `lanyard`). GB-6 rebuilt the Keeper and its light; the trade itself is the same.

New rule taught here: **a card can give a word, and the Caret carries it.** In the corridor the word came from the world (the clock); here it comes from another card, so it rides on the Caret instead of in Noor's hand.

| Input | Effect |
|---|---|
| F near Dez (165px from his card) | The Caret flies into his card; `DEZ IS / ASLEEP` prints; it lands on DEZ. First time, Fern: "Cards give words too. Take his." |
| ← / → inside a card | Select a word (the archive owns F / ← / → / Q in this room; the generic Caret blocks are skipped while `scene.archive` exists). |
| Hold E (0.4s) on ASLEEP | Takes it. Dez's card shows a dashed gap where ASLEEP was; the Caret comes home with the word on a small chip. The plates do **not** change yet (the carried word is view state). |
| Hold E on DEZ / IS | Nothing comes off: `A NAME STAYS PUT` / `IS HOLDS THE LINE`. |
| Carrying, within 320px of the Keeper | **Open-line sign:** the Keeper's card print shows through its ink bars and the card edge glows pale cyan (`CardState 'ready'`). Only a shut line showing this will take the Caret. |
| F, carrying, sign showing | The Caret flies into the Keeper's card (`KEEPER IS / AWAKE`), lands on KEEPER. A 0.35s grace after landing ignores mashed F. |
| F on AWAKE | **The trade, atomic:** `a_keeper` becomes KEEPER IS ASLEEP and `a_dez` DEZ IS AWAKE in one `setPlate` pair; AWAKE visibly flies back to Dez's card. The Keeper's shutter clacks shut, the beam dies, the hum stops, a second of silence, one drip; Dez wakes standing on the floor. Noor: "Sorry. Someone should have come sooner." Dez: "Monday came. Nobody read it." / "The winch. I've got it." The room warms; the bridge (a steel library gantry) lowers 450 ms into Dez's last line (10.5s fallback). |
| F on KEEPER / IS | `WON'T FIT THERE`; ASLEEP goes home to Dez; the Caret stays in the line. |
| F, carrying, no sign (out of range) or F with an empty Caret near the Keeper | Bounces off the shut line (`SHUT`), same rule as the corridor; a carried word goes home to Dez. |
| Q (or Esc) in a card, Q while carrying | Recall: Caret home, a carried word goes back to Dez, both cards hide. Q during a flight is queued and runs on landing. |

**The gaze-light (GB-6).** The beam is drawn from the lantern slit and always points where the head faces (additive polar bands, desk shadow, masked to the land; no discs or rings). The head drifts while idle, then turns slowly (about 1.2–2.6s) toward noise and toward movement — stepping onto the shore, or moving in the open inside its hear range and see cone — and holds on Noor. About 1s in the light files her: card fragments fly to the drawers (no text), soft fade back to the doorway, no damage, everything snaps home (Caret recalled, carried word returned, cards hidden); the head lingers on the empty spot. First filing, Fern: "It reads everything. Don't be read." The doorway column (x < 160) and the shadow behind Dez's desk are always dark. 1.2s grace after a filing. A thrown word or a Caret click pulling its gaze is not built (follow-up). The F SEND chip sits off the left edge of the Keeper's card so it does not cover the print.

**Soft-lock guarantees (tested with real keys in `tests/archive_softlock.mjs`):** mashing F at Dez, in flight and in the Keeper line; recall in each phase including mid-flight; filed while carrying and while inside the Keeper line; wrong-word takes, wrong-slot writes, out-of-range and empty-Caret bounces; the gaze (section F: beam matches the head, sneaking where it is not looking is safe, the shore is noticed, a filing does no damage, the hum and the sleep sequence, the folded Keeper stays clear of the gantry, `dezCard.awake` is true after the trade). Every case ends with the trade landing, the bridge down and (A, D) the east exit reached.

## How this scales to multi-word lines (design only, not built)

A guarded line is a sentence, and the Caret's selection is the verb's object. The thrown word replaces whatever word is selected, and each word slot decides what happens when it's replaced:

```
DOOR IS LOCKED AND LOUD
 0   1    2     3   4
```
- Each slot is marked as `name` (DOOR: never replaceable, same reason as GUARD), `joint` (IS, AND: never replaceable, "just joins words"), or `state` (LOCKED, LOUD: replaceable).
- Different cuts give different results. Throwing QUIET onto LOUD gives `DOOR IS LOCKED AND QUIET`: the door stays locked, but you can sneak past the room's listener. Throwing OPEN onto LOCKED gives `DOOR IS OPEN AND LOUD`: the door opens, but it alarms and wakes the room. The player picks the outcome by picking the word.
- Data shape: plate `words[]` plus `slots: { [i]: 'name' | 'joint' | 'state' }` and per-slot `STICKS` (which words each state slot accepts). The current single `def.slot` is the one-state-slot case of this. `compatible(word, dest)` would check `slots[caretSel] === 'state' && sticksAt(dest, caretSel).includes(word)`. `evaluate()` reads each slot by index.
- Bounce reasons come from the slot kind (name/joint/state-but-wrong-word), so new rooms get readable failures for free.
- Selection stays one word at a time (←/→). Longer lines don't need any new input.
- The cost (no dash while out) and the recall rule (F empty / Q / Esc) carry over unchanged. In later rooms, recalling to dodge and then re-sending becomes part of the fight rhythm.

**Revoke (l33).** Hold J is Revoke, not a beam: a thin circuit trace runs out of the target's own ID card (see `docs/story/power-rewrite.md`). It is short, square-cornered, with no rings. A QUICK guard slides out of it like a combo hit. Combo hits scratch the card, Fern's root is a sticky note on it, backspace wipes the print and paste lays a second sheet over it.

**l33b.** Scratches are scored grooves (7 strokes for a full 1-2-3 at l33b; 4 since l33d: 1 + 1 + 2). Dashing past a record taps its card (a hairline reads out along the magstripe once), because her badge still has access. No gameplay effect.

**l33c.** J, J, J, J: the fourth press after a landed third hit punches a slot through the card (3 damage). The card shows a pale edge while the window is open.

## Floor 1 — the Mailroom (M0, 2026-12-16)
The same card rules, with two new things (PROPOSAL.md 2.2):
- **The Caret reaches across gaps.** Reach is 620 px to a card's centre (the Sorting Hall chute is 152 px). F with empty hands goes to the live card Noor faces: a card within about 25° of her facing wins at any reach, otherwise the nearest one counts her facing. Holding E on the slot word takes it at that range; F carries it to a card that pairs with it (that card shows the open-line sign), and F on the slot writes it. A write is one atomic trade. A card that does not pair says "WON'T FIT THERE" and the word goes home; with no partner in reach the floor says "NO LINE TAKES IT HERE".
- **A clearer holding indicator.** While a word is carried it rides on a paper slip above the Caret, joined by a short cyan stem, with a cyan foot bar under the Caret, and the Caret turns pale cyan. No circles or rings.
- Soft-lock rules are the archive's: Q / F recall, death and leaving the room all put a carried word back; input during the Caret's flight is held.
Code: `game/src/mailroom.ts`; checks: `game/tests/mailroom.mjs`.

### Mailroom M1 (2026-12-16)
- **Belt-to-belt trades.** Once the exit's EAST sits on a belt, belt A and belt B pair with each other: take EAST from one and write it into the other. A belt that can still pass EAST on stays awake (its line is shown).
- **Touch.** Tap a card in reach to send the Caret (carrying: to write into it). Inside a card, tap a word to pick it; tap the slot again to write. Tap anywhere else to call the Caret home. Holding READ takes the picked slot word.

### The Inbox boss (2026-12-16)
The boss is three trades on the same rules. A card can belong to a phase: it is only out (seen, reachable, live, tappable) while its phase is current, so each phase shows exactly two cards. The kept envelope's card changes between phases (ENVELOPE SAYS PAPA, then ENVELOPE IS READ) because each phase has its own card on that spot. Code: mailroom.ts (CardDef.phase, cardOn) and inboxboss.ts.
The kept envelope's cards (ENVELOPE SAYS PAPA, then ENVELOPE IS READ) hang at (290, 486), above the bottom HUD. After MESSAGE IS READ the reading beat is quiet and wordless apart from Noor's and Fern's two lines; the letter is never shown (2026-12-22).
