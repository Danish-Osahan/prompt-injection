# Room 3 audit — The Dark Corridor

## 2026-12-16 — l33e: finisher slot

- The slot is punched through the footer (the barcode band) instead of the print, so "GUARD IS STILL" stays fully readable.

Still weak: the footer name sits next to the slot and is a little busy at 1x.

## 2026-12-15 — l33d: guard card after the combo (on main)

- A full 1-2-3 leaves 4 strokes (1 + 1 + 2, was 7). Once the finisher's slot is punched they drop to 38 % alpha, thinner and without the pale lip, so the slot is the clear mark. The dash read-out is wider, sweeps then stays lit, and ends with a small square tick.

Still weak: the slot covers part of "GUARD IS" on the second row.

## 2026-12-15 — l33c: finisher on the guard card

- A STILL guard can take 1 + 1 + 2 + 3: the finisher punches a slot through its card. A QUICK guard dodges the third hit, so the window never opens.

## 2026-12-15 — l33b: guard card readouts

- Scratches are scored grooves (bare card, dark cut, pale lip), thicker than before. A real 1-2-3 left 7 strokes (4 since l33d).
- The Revoke trace is brighter and thicker with a short flickering afterimage; nothing pale is left behind the guard when it fades after a lethal Revoke (the old hit-flash box was removed).
- Dashing past the guard taps its card: the magstripe reads out cyan, once.

Still weak: the guard stands behind a wall pillar that hides the right edge of its card at 1x.

## 2026-12-15 — l33: the guard is a record on a card

- On the guard card: combo hits scratch it, backspace wipes it, Fern's root is a sticky note on it, and Revoke (hold J) runs a thin circuit out of it. A QUICK guard slides out of Revoke like a combo hit.
- The guard's old white hit-flash rectangle is much fainter (alpha 0.16).

Still weak: scratches are subtle at 1x; a pale panel is visible behind the guard while it fades after a lethal Revoke.

## 2026-11-28 — GB-4: clock clear of Noor, hint clear of the card

- **Clock.** Right bay walk starts at y 300; the time recorder hangs 40px higher (word line 168, patch over the baked clock unchanged). Standing at the clock, Noor's head stays under `STILL`; the face and `11:47` are always readable.
- **Hint.** The HUD hint chip avoids the guard card (plus the parked Caret beside it): below Noor, else shifted left/right, further below, or above. The steal lure's `F THROW` chip at the guard uses the same keep-out. `F THROW` sits under the card, never on it.

## 2026-11-27 — E takes, R reads; Caret-first order; card lighting

- **Keys (all rooms).** E only takes (hold) and advances dialogue. R reads: floor notes (`R READ` chip), letters, wall notes, lookables, close-ups; R closes their cards. Fern's root moved to G. No E-to-read prompt is left.
- **Corridor.** Caret first now works for arrow-key players: ↑ / ↓ walk while the Caret is in (← / → steer it), the clock's take reach is 190px so the end of the left hall counts, and holding E out of reach says `STILL IS ON THE CLOCK`. The floor note beside the switch (`c_line`) reads on R, so holding E at the switch only takes ON. Fern's note on the wall now reads on R (it was unreadable in this steal room).
- **Card (rule).** The staff ID card is lit like the body it hangs on (warm key right, cool fill left, falloff, clip occlusion); a re-printed word is heavier dark teal; the Caret beside it has a dark outline and is a touch larger; dash afterimages carry the card.

## 2026-11-26 (d) — Staff ID cards: the guard's line printed on its card

- **Rule (all rooms).** Every enemy is a staff record and wears an ID card in a fixed, big-enough spot; its line (about 4 words) is printed on that card. Config: `STAFF_RECORDS` in `game/src/staffCard.ts` (`{ line, anchor, scale, mount, name, tilt }`). Only the corridor guard is built; the hub has no guarded enemy yet, so nothing in this room changes until one is added.
- **Corridor guard.** The cream chest label is gone. Hidden = ragged ink bars on the card (no text in the display list); Caret inside = line printed in two rows with the selected word reverse-printed and the pale Caret at the card's edge; STILL = teal re-print with a short wipe, the card leaning with the slumped rig. Font: Barlow Condensed ExtraBold (OFL-1.1).
- **Stills:** `/workspace/l10-card-hidden.png`, `/workspace/l10-card-select.png`, `/workspace/l10-card-still.png`, `/workspace/l10-card-gameplay-1x.png`.

## 2026-11-26 (c) — The Caret picks the word; old Caret sprite back

Playtest of `3d1a220`: "I took the word, pressed F and the word swap happened, the Caret was not used at all."

- **Selection.** The guard shows a faint redacted strip until the Caret is inside. F sends the Caret in and `GUARD IS QUICK` types out, with the Caret standing on GUARD. ←/→ (or mouse hover) moves the Caret word to word, and the selected word is highlighted. Only QUICK takes STILL. GUARD and IS bounce with a one-line reason from Fern, and STILL goes back to the clock.
- **Recall.** F with empty hands, Q or Esc brings the Caret home, and the line hides again.
- **Cost.** No dash while the Caret is out (`CURSOR OUT` tag, plus one Fern line). Walking still works. The guard's repeat wind-up is 0.5s while the Caret is out (it was 0.20s) so it stays fair.
- **Visual.** The cyan code-drawn I-beam is retired. The original rendered Caret sprite (`caret_idle`/`caret_move`, commit 951d156, visible until 6bba1d2 hid it) is the one cursor again. The open-line flash is pale, not cyan.
- **Playtest.** `tests/corridor_softlock.mjs` now covers ten orders: A–G updated to pick QUICK, plus H (GUARD and IS bounce, then retry), I (recall with F, Q and Esc, then resend) and J (no dash while out, walking works, dash back after recall). Each order ends with the exit open. The main playtest checks that the Caret starts on GUARD and that the arrows select QUICK without moving Noor.
- **Stills (not in the repo):** `/workspace/l9c-guard-hidden.png`, `/workspace/l9c-caret-select.png`, `/workspace/l9c-guard-still.png`, `/workspace/l9c-fern-teach.png` (and `-2x`).

## 2026-11-26 (b) — Soft lock fixed, time recorder, freeze pose

- **Soft lock.** F pressed twice quickly while the Caret was still flying in sent STILL at the guard *enemy*; the QUICK dodge ate it, the clock stayed on QUICK and nothing could retake the word. QUICK/STILL no longer target the dummy; F during the Caret flight is ignored; a throw at an open line always lands (any range); a throw at a shut line bounces back to the clock with a Fern line; a clock stuck on QUICK with nothing in hand resets to STILL after 1.6 s. The clock only shows QUICK once STILL has landed on the guard.
- **Clock.** The round wall clock is covered by a staff time recorder (flap digits frozen on `11:47` while STILL, racing while QUICK). `STILL` is etched centred beneath it, left of the EXIT sign.
- **Guard.** QUICK: whole-body afterimages, shiver. STILL: snap flash, squash, forward sag as one piece, grey card, falling paper flecks and cyan hold lines. No rings.
- **Playtest.** `tests/corridor_softlock.mjs`, real keys, seven orders, each ends with the exit open.
- **Stills:** `/workspace/l8c-guard-quick.png`, `/workspace/l8c-guard-still.png`, `/workspace/l8c-clock.png`.

## 2026-11-26 — Fern names STILL on the clock; QUICK actually feels quick

Playtest of `dfbd5de`: Fern said to type a slower word, but there is no SLOW in the room, and the guard did not feel QUICK — hits were easy to walk around.

- **Hint.** Fern now names the word that is actually in the room, says where it is, and how to use it. After the Caret opens the line: "GUARD IS QUICK. The clock has STILL." Then: "Hold E on the clock. Then F to throw STILL at it." The clock word cues a brief flicker (no rings). Hitting the closed line: "Send your cursor in first." Hitting the open line: "Take STILL from the clock." Intro is "Press F. Send your cursor in." No line tells the player to type, or mentions SLOW.
- **Clock word.** `CLOCK IS STILL` is etched on the alcove wall under the stopped clock, same family as the rift VOID and the hub FLOOR stencil (JetBrains Mono, letter-spaced, cyan while STILL, gold once it reads QUICK). It is a world glyph, not a mounted plate.
- **QUICK.** While the line is QUICK the guard smear-dashes, sidesteps hits and bolts with afterimages, and makes short lunges that are hard to walk around. It still blocks the exit. After STILL lands it eases home, drops its head, greys the NOOR card, and stands hittable. The chest strip is shifted left of the alcove door so `GUARD IS QUICK` / `GUARD IS STILL` and the parked Caret stay fully readable.
- **Playtest.** The QUICK guard must dodge hits; Fern's hint must name STILL on the clock and must not say SLOW; STILL must freeze the guard (`flags.still`, idle, full hp).
- **Stills (not in the repo):** `/workspace/l7c-fern-hint.png`, `/workspace/l7c-clock-word.png`, `/workspace/l7c-guard-quick.png`, `/workspace/l7c-guard-still.png` (and `-2x`).

## 2026-11-25 — The guard, the Caret's first use, re-rendered props

- **Purpose.** The Sentinel is the system's guard. It stands in front of the only exit. It is the Caret's teaching encounter; see `docs/caret.md`.
- **Puzzle.**
  - Light: ON goes from the switch into the lamp.
  - Send the Caret into the guard (F) to open its hidden line, `GUARD IS QUICK`.
  - Take STILL from the stopped clock (it now reads QUICK) and throw it into the line.
  - The guard freezes, the TYPE combo tears it, and the exit opens.
  - While the guard is QUICK it swipes when Noor comes close, and hits do nothing.
- **Dialogue.** Every corridor line is spoken by Fern or Noor in a named box with a portrait, one idea per line. The floating "IT ISN'T AWAKE." text is gone.
- **Sentinel.** Rendered in Blender (`art/tools/sentinel12.py`, 2x, room camera angle): a tailor's form stacked from blank claim sheets, with sleeve sheets, an iron stand on a four-foot base, and a blank ID-card head. In game it is about 150 px tall. The game prints NOOR on the card (red while it guards, grey once STILL) and the line on a chest strip. When hit while STILL it staggers on its stand and flashes white.
- **Props.** Re-rendered in the original Blender corridor scene (`rooms7.py` `P_corridor`, `rooms8.py` `L_corridor`), then graded and merged into both bleed plates:
  - The cone lamp is now a wall-mounted fluorescent fitting with a steel housing and opal diffuser, grey when off and warm when lit.
  - The umbrella (a cone with a ring), the bucket and its drip ring, the floor tape, the grey mat and both cardboard boxes are removed.
  - Fern's note is now an off-white index card held up by two strips of tape.
  - New: three blank staff portraits whose name plates read `[NAME]`, and an EXIT sign over the alcove. The sign buzzes as an ambient loop cut from the plate.
  - The linger objects follow the props: moth↔exit toy pair, portraits, door, scuffs.
- Stills:
  - `/workspace/l3c-corridor-full(-2x).png`
  - `/workspace/l3c-corridor-guard-intro(-2x).png`
  - `/workspace/l3c-corridor-caret-first(-2x).png`
  - `/workspace/l3c-corridor-still(-2x).png`
