# Room 2 audit — The Mirror Office (hub)

## 2026-12-15 — l33b: badge detail

- The badge's footer is crisper: the name NOOR is larger with a red rule under it, and the barcode is taller and darker. It reads at 1x; earlier the red line was a smudge.

## 2026-12-15 — l33: badge on the coat stand, reader on the north door

- **Badge.** The `NOOR IS ACTIVE` ID card hangs on the coat stand at the east end of the upper walkway (hook 1164,123). Hold E (0.4 s) takes it, then Fern says "Your card still works. Nobody else's does." in the speaker box; E advances.
- **Door.** The north exit is a shutter with a wall reader (551,71). Hold E at the reader (0.5 s): red light, beep, green light, beep, shutter up. Without the badge: red and a deny beep. Both are above the depth-200 north-wall occluder.
- Fern's hologram and the desk plant are untouched.

Still weak: the reader is a small prop and the badge text is small at 1x (readable, but not at a glance). The beep and crackle sounds have not been heard by Danishpreet yet.

## 2026-11-27 — E takes, R reads; Caret-first order; card lighting

- **Keys (all rooms).** E only takes (hold) and advances dialogue. R reads: floor notes (`R READ` chip), letters, wall notes, lookables, close-ups; R closes their cards. Fern's root moved to G. No E-to-read prompt is left.
- **Hub.** The floor notes here (`h_line*`) read on R; the Caret is still taken by holding E (a take). Nothing guarded in this room yet.
- **Card (rule).** The staff ID card is lit like the body it hangs on (warm key right, cool fill left, falloff, clip occlusion); a re-printed word is heavier dark teal; the Caret beside it has a dark outline and is a touch larger; dash afterimages carry the card.

## 2026-11-26 (d) — Staff ID cards: the guard's line printed on its card

- **Rule (all rooms).** Every enemy is a staff record and wears an ID card in a fixed, big-enough spot; its line (about 4 words) is printed on that card. Config: `STAFF_RECORDS` in `game/src/staffCard.ts` (`{ line, anchor, scale, mount, name, tilt }`). Only the corridor guard is built; the hub has no guarded enemy yet, so nothing in this room changes until one is added.
- **Corridor guard.** The cream chest label is gone. Hidden = ragged ink bars on the card (no text in the display list); Caret inside = line printed in two rows with the selected word reverse-printed and the pale Caret at the card's edge; STILL = teal re-print with a short wipe, the card leaning with the slumped rig. Font: Barlow Condensed ExtraBold (OFL-1.1).
- **Stills:** `/workspace/l10-card-hidden.png`, `/workspace/l10-card-select.png`, `/workspace/l10-card-still.png`, `/workspace/l10-card-gameplay-1x.png`.

## 2026-11-26 — Deeper receding cliff strata + glass copy in front of the north occlude

- **Far cliff.** 13 irregular strata tiers plus vertical fissure ribs now run down the full-width north wall to `k ≈ 0.84` (about 75–80% of the visible shaft) before near-black. Blocks shrink and tighten toward `(640, 392, -6.4)`. Protrusion is a thin lit bevel, so the face reads as a wall dropping away rather than an overhang of shelves. Fog falloff starts later so the lower tiers stay readable.
- **Parallax fog.** Same three depths (`-956 / -952 / -944`), slightly brighter / higher alpha, still soft polygonal sheets.
- **Glass copy.** `hubNorthOcclude` (depth 200) was covering the north pane and hiding `this.refl` (was `-997`). The copy and glint now draw at `201` / `202`, still masked to `HUB_GLASS`. Mid-dash Noor stays at `-940`, behind the occlude. New check: the copy actually paints into the pane.
- **Stills:** `/workspace/l6r-hub-rift.png`, `/workspace/l6r-hub-bridge.png`, `/workspace/l6r-mirror.png`.

## 2026-11-25 (d) — Far cliff strata across the middle + parallax fog + bridge floor grain

- **Middle far cliff (`art/tools/rift12.py`).** Added fractured rock/broken-floor strata and vertical fissure ribs across the entire far cliff face (`x 80..1200`, `k 0.075..0.605`) lit from above and receding into cold fog and near-black at the bottom (`y > 350`).
- **Parallax fog (`game/src/hubRift.ts`).** Three slow-drifting low-alpha polygonal mist layers at depths `-956`, `-952`, and `-944` (`k = 0.05 / 0.11 / 0.18` in `chasmParallax`), strictly behind falling Noor (`-940`), the broken south lip (`-932`), and the bridge (`123`).
- **Polish.** Feathered `drawSouthLedgeFloor` from `y = 444..500` to remove the horizontal seam; dimmed `startPitPapers`; updated `RiftSpan` board lines to follow the hub's diagonal tile perspective (`vpX = 640, vpY = 40`).
- **Stills:** `/workspace/l5r-hub-rift.png`, `/workspace/l5r-hub-rift-close-2x.png`, `/workspace/l5r-hub-bridge.png`, `/workspace/l5r-hub-bridge-close-2x.png`.

## 2026-11-25 (c) — Pitfall perspective, lips, fast depth fade, bridge shadow

- **Perspective shaft (`art/tools/rift12.py`).** Instead of horizontal slab shelves facing the ortho camera, the north, west, and east shaft walls extrude along perspective rays from the exact screen rim (`x 80..1200, ny 248, sy 404`) toward a vanishing throat at `(640, 392, -6.4)`.
  - Vertical concrete pilasters along the far wall and recessed ribs along the side walls converge steeply inward.
  - Lighting and depth shaders fall off fast from cool room-lit top lips and upper pilasters into cold blue-slate fog (`-954` slow drifting polygonal mist ribbons) and near-black at the bottom (`pit` mean lum ~12.3 vs `cliff` ~30.5 and `northLip` ~92.5).
  - Debris is sparse (5 chunks scaled down with depth, 3 thin cables) with no slab rows.
- **Lips & occlusion.** `fg/hub_rift.png` sits at `-960`; `fg/hub_rift_south.png` (broken bevel + subtle cool rim light) sits at `-932` (code-drawn straight south lip bars hidden when rendered), so mid-drop Noor (`-940`) falls behind the near lip. North lane stub joins seamlessly to the north lip.
- **Bridge (`RiftSpan`).** Keeps the single continuous deck, now with an `11 px` structural east underside face and a two-layer drop shadow cast onto the far cliff wall and down into the pit.
- **Stills:** `/workspace/l4r-hub-rift.png`, `/workspace/l4r-hub-rift-close-2x.png`, `/workspace/l4r-hub-bridge.png`, `/workspace/l4r-hub-bridge-close-2x.png`.

## 2026-11-25 (b) — Blender chasm, solid bridge, lamp base, no door glow

- **Chasm.** `art/tools/rift12.py` renders the rift with the room camera (ortho 8.4, pitch 38, yaw -30) as an RGBA layer (`fg/hub_rift.png`, depth -960) that lands 1:1 between the lips.
  - It shows a cross-section of the building: five storeys of broken floor slab, hanging ceiling tiles, cut rebar, ducts, and recessed interior walls with holes through to darkness.
  - It all sinks into cold fog with depth. Slab chunks hang at several depths, and the far lip carries a cyan safety strip.
  - The code-drawn shafts, slabs, north underside, cables and flat face bands are hidden while the render is loaded. The south-lip bites, lane stubs and falling debris stay.
- **Bridge.** One continuous deck with no tile rows: shaded light near and dark far, grain running along the span, a lit west edge, a thickness face on the east side, and a shadow on the far face. The writing edge glows warm while it materialises.
- **Lamp.** The base is a weighted plinth with a lit top face and a brass rim (it was a black blob). After FLOOR is taken, the hole is a cracked opening with a lit rim, not a black blot.
- **Door glow.** The painted cyan floor glow below the lane (the old door spill) is patched out of `hub_open_bleed.jpg`.

## 2026-11-25 — Door removed; the rift is the puzzle; lamp redesign

- **No door.** The near-slab door, its glow and stoop are gone, and the room always uses the open plate.
- **Crossing.** The far face of the rift is a solid collider along its whole length, so a dash anywhere drops you. `HERE IS VOID` is etched on a broken stub in the south lip. Take FLOOR from under the floor lamp (hold E) and throw it at VOID (F), and a FLOOR span writes itself across that one lane. Off the span is still a fall.
- **Caret.** It blinks at the end of the etched word. You take it by holding E, the same take as everything else. F never claims it, and walking up to it doesn't either.
- **Lamp.** Standing floor lamp with a fabric shade, warm cone and a trapezoid pool, and a painted FLOOR stencil at its base. After the take it hovers over a hole and flickers.
- **Rift look.** Ragged lit edges, hanging chunks and rebar, floating slabs at several depths, uneven deep shafts, and falling debris.
- Stills: `/workspace/l2k-hub-rift-2x.png`, `/workspace/l2k-hub-take-2x.png`, `/workspace/l2k-hub-bridge-2x.png`, `/workspace/l2k-hub-lamp-2x.png`.

## 2026-11-24 — Recorded hub ambience (v2)

The hub bed is now a treated recording of a large empty hall with wind at the windows (Tonmeister88, CC0), layered with a howling corridor draft (Kinoton, CC0) that swells as Noor approaches the gap. Sparse distant slams, metal creaks, paper and a muffled murmur. Crossfades from the office HVAC bed and into the concrete corridor. Preview: `/workspace/audio-previews-v2/hub.mp3`.


## 2026-11-24 — Void edges, mid-dash occlusion, I-beam, per-room sound

- **Void edges.** The drop is clipped to the inner walls so black squares no longer poke past the side walls. The far lip is a dark recessed seam; the leftover pale pipe/duct line is gone.
- **Mid-dash.** A cropped north-wall overlay (depth 200) hides Noor's head in the door/glass until her feet land; mid-void depth is -940 so her legs stay in the shaft.
- **Hints / I-beam.** "F send the cursor" is suppressed once the Caret is parked. The parked I-beam is electric cyan (`0x1afff0`) with a hot core and dark outline.
- **Audio.** The hub has its own procedural bed: a 46 Hz drone, a glass hum that rises near the mirror, and an updraft that gets louder near the gap, plus sparse paper / ping / reversed-typing spots. It crossfades (~1.25s) from the office HVAC bed and into the corridor hush, and ducks under Fern's lines.

Stills (not in the repo): `/workspace/l2j-void-edges-2x.png`, `/workspace/l2j-gap-dash-2x.png`, `/workspace/l2j-caret-park-2x.png` (and 1x twins). Hub preview: `/workspace/audio-previews/hub.mp3`.


## 2026-11-24 — Structural chasm, no windup circle, readable I-beam

- **Gap.** The leftover `hub_partition.png` metal bar was hidden; a ~126px-tall (1x) empty shaft is overdrawn so the painted mid-band cannot read as a pipe/duct. Far face is a flat slab with a muted cap, void fading to black, near lip where the south floor ends, and dark notches into the side walls. Collision is now `80, 252, 1120×148`. Dash duration 0.24s (~216px) clears it from the south lip. The SHUT door stays on the near slab (open-then-dash).
- **Circles.** The large pink/red disc on the parked dummy was the QUICK windup `fillCircle` r=95; it is gone (corner ticks only). Other combat/UI telegraphs in the Level 1 path were switched to ticks, strokes, chevrons, or flashes. See HANDOFF for the remaining leftover circles (boss tells, lens, portraits, motes).
- **Caret.** Parked I-beam is a code-drawn dark-outline cyan I, recreated after room changes, hidden-sprite so it reads on the cream clipboard. Dummy remains at `(1110, 318)`.

## 2026-11-24 — Raised cliff, I-beam, far dummy

- **Gap.** The far (north) side is a raised deck with a lit front wall dropping into a dark void; the near lip is a shorter edge. From spawn the two floors read as detached sections, though the wall is still only mid-band tall. The SHUT door and its stoop stay on the south ledge (open, then dash). Collision unchanged.
- **Caret aim.** Parked Caret is a blinking I-beam in front of the target (no clipboard rings, no aim brackets). The corridor dummy stands further back at `(1110, 318)`. Steal and lost-line "E take" chips hide while aiming or firing. The cursor-aims hint shows once, ahead of the generic attack hint.

## 2026-11-23 — Drop, pan, slit, jump sequence

- **Gap.** The chasm now uses a taller visual shaft than the kill band: inner walls, a lit near face, a far underside with shadow, fog, motes, and camera-linked parallax. First arrival is a pan (frame Noor, pan to the gap, ease back), not a punch-in.
- **Caret slit.** Inset into the SHUT door glass with a recess and bevel.
- **Claim beat.** Jump, then Fern ("That's yours…" / "It took everything you wrote. Not that."), then the F hint after the box closes. No stacked arrival line.


## 2026-11-23 — Chasm depth, south ledge, Caret origin

- **Gap.** The well now reads as a receding shaft (layers, vanishing bottom, thicker lip faces). Hazard tape was replaced with scuffed metal and a dim cyan edge. The dark band under the south lip, where the SHUT door sits, is a tiled walkable floor whose north edge is the chasm lip.
- **Caret.** No longer an unexplained ally that fades in after the door opens with "It likes you." It is first seen blinking after Noor's opening message, left behind when the AI steals her words, then found trapped in a text-box slit in the SHUT door. Close approach (or opening the door) makes it jump to her hand. Fern: "That's yours. It's where your next word goes." / "It took everything you wrote. Not that." The Caret never speaks; Fern cannot touch.
- **Hands.** F sends it to a word plate to grab at range (OPEN can be taken from mid-south). Hold-J beams fly to wherever the Caret has been sent, after it visibly moves to the target.


## 2026-11-23 — Hint pin, chasm, E, caret note

Played after the `6b33b7a` follow-up (Playwright, stills under `/workspace/l2e-*.png`).

- **Stray south-floor icon.** Identified as Fern's stuck-hint `hintObj` (green ellipse, pink vein, down-triangle) over `h_lamp`, not a pickup/spawn. Removed the floating pin; the hint now pulses the plate and a soft floor pool. Fern's "Psst. That one." line stays.
- **Dash gap.** Redesigned as two detached platforms with a real dark chasm, lip faces, hazard edges, cables, faint lights, drifting paper, and short broken bridge stubs. Collision still matches the pit. First arrival: camera pan + a paper sheet falling into the well, then the dash hint. SHUT door and glass-copy beats kept.
- **E advances dialogue.** First press completes the typewriter line; second press advances or closes. Works in cutscenes, Fern boxes, and the intro claim-mail tab. The press does not also trigger an interact underneath. Tests added.
- **Caret (behavior unchanged this pass).** The I-beam is `caret_idle`, hidden until the hub door goes SHUT→OPEN. Fern introduces it as a cursor that "learned from every line I didn't send," then "When you type, it aims. Keep it close in the dark." Mechanically it fades in at Noor's left shoulder, follows her (`x-46, y-56`, depth `y+1`), and in the dark corridor adds a radius-90 light pool around itself (in addition to Noor's pool). The TYPE / typed-beam auto-aim does not actually move or aim the caret sprite — that line is flavor until a later pass. How Noor got it, and how it relates to Fern, still does not fully land; leave it for a dedicated story beat.


Played end-to-end on `546ab96` (Playwright, `?test=1&new=1`, 1280×720). Room 2 is the hub after the office lift. The owner's still matches the stand-still beat: Noor in the north, a cyan I-shaped caret, a cyan figure at a desk, and a bottom box with an empty name and empty portrait saying "Stand still long enough and the room starts copying you. It's flattering. It isn't."

## Story / setup

- Entry cutscene (sc3) does the right work: Noor asks where she is, Fern answers that this is "inside everything you all ever typed," then points at the door. The door puzzle (OPEN from the lamp, thrown at SHUT) and the gap/dash are clear once you start moving.
- The room's hook — that it copies you — is not set up. The stand-still line fires as an uncredited narrator box after ~6s anywhere in the room. The actual copy (a delayed, cyan-tinted Noor in the north wall glass) only appears when she is already in the north (`y < 300`). Stand still at spawn and you get the line with no copy on screen.
- The cyan figure at the pink chair in the south-east is not a copy of Noor. It is `fern_seated` (1005, 545). It reads as a ghostly person, so the empty-tag box plus the caret plus that figure all get mistaken for each other. The real plant lookable is the green pot in the south-west, which makes Fern harder to recognise.

## Dialogue

- The stand-still line is `say('floor', ...)`. `tagFor('floor')` returns `''`, and the portrait is an empty tinted circle. The box looks like Fern's chrome with a blank name plate and a blank portrait. That is exactly the owner's still.
- Other floor lines (toys, archive drain, some tutorials) use the same empty box.
- When Noor is in the lower half, this long box sits at the bottom and covers her. Floor has no speaker, so the "don't cover the speaker" flip never runs.
- Fern's entry lines do carry a FERN tag and (when they use a portrait box) a plant portrait. Short lines use world bubbles, which is fine when the hologram is next to her.

## Visible speaker

- Hub `fernSource()` always returns a `body` source at (1005, 470). `spawnHolo` for `kind === 'body'` builds an empty container (0 children), no plant, no cone.
- The only Fern in the room is the seated cyan figure at her desk, across the floor from spawn. During "Inside everything you all ever typed." the bubble sat mid-room and pointed vaguely toward that desk. From spawn she is easy to miss, and she does not look like the office hologram plant.
- No hologram rises from a lamp, desk, or screen, unlike the office.

## Unexplained UI (the caret)

- The I-shaped sprite is the Caret, a blinking cursor ally (the part of Fern that learned from unsent drafts). It is hidden until the door opens, which is right, but then it fades in on a 4.2s timer in the middle of "Only the owner of the words leaves." / "They're my words." — before Fern's line "It'll help. It likes you."
- That line never says what it is, that it is a cursor, or that it is the TYPE power (it aims when she types; it also lights a little of the dark corridor). The owner reasonably asked if the caret was Fern.

## Hint timing

- No always-on controls bar in this room (good; the progressive rule holds).
- At the north glass, `E  look` (first-time tutorial) and the lost-line `E take` chip stack on top of each other.
- The caret is not introduced with a spoken beat or a first-use hint; it just appears.
- SPACE dash is supposed to appear at the gap; that path is in place. Not re-tested as a miss here.

## Copy mechanic

- Implementation exists: a 0.4s-delayed, cyan, glass-cropped copy of Noor (`refl`), visible only for `y < 300`. In the north it does read, quietly, in the wall glass.
- It is not introduced. The line is not timed to the copy appearing, Fern is not present, and the line can play when the copy is invisible (south spawn, the usual first stand-still).

## Props, scale, lighting, overlap

- `fern_seated` at 0.75 scale looks like a cyan seated person, not a potted plant. `fg_hub_fern_desk` sits at depth 590, the sprite at 560, so the desk reads in front of her; together they look like a hologram typist.
- Standing at the desk, Noor overlaps the desk and the seated figure.
- The SHUT door is a large coral rectangle sitting in the cyan gap. It works, but it is cruder than the rest of the plate and can look like a floating bar.
- The printed denial letter is a 36×46 scrap under the office printer. At the playtest stand (140, 250) Noor stands on it. There is no way to read the letter; E only "looks" at the printer. "CLAIM #4471 / DENIED" is barely legible.
- Room card "THE MIRROR OFFICE" lands over the north door during the first line.
- The glass copy is small and low-contrast; easy to miss even when it is on.
- Lamp, clock, coat rack, floor notes, and the green pot are otherwise fine. Gap lighting (up-shaft glow) reads as a hole.

## Priority fixes

1. Never ship a dialogue box with an empty name or portrait. The hub copy line should be Fern's, with her name, portrait, and a visible hologram (rise from a lamp or desk, cone, same as the office).
2. Introduce the caret with a clear Fern beat when it first appears, or keep it hidden until then.
3. Time a short setup beat so the player sees the room start copying Noor, then hears Fern's line.
4. Cheap prop/UI: make desk-Fern read as the same plant; don't cover Noor with the floor box; let E open a full paper card for the denial letter.

## Fixed

Patched after this audit (see `docs/HANDOFF.md`, room-2 pass):

- Boxes never show an empty name or portrait. Floor is THE ROOM with a typographic mark; floor boxes flip off low Noor.
- Hub Fern speaks as the office plant hologram plus cone, rising from the nearest lamp, desk, glass, or table. Desk typist swapped to `fern_plant`.
- Caret stays hidden until the door opens, then Fern names it as a cursor that aims when you type and should be kept close in the dark. It appears as that line starts.
- Stand still in the hub: the glass copy fades in first, then Fern delivers the copy line (once per visit).
- Office denial letter: scrap offset, first-time `E  read`, paper card with the rewritten claim, close with E.

Left for later: stacked E chips at the north line, the coral SHUT plank, the room card over the north door, modest glass-copy contrast, small desk plant on a large desk.

## 2026-11-18 follow-up

Addressed after `a3eabe5` (see HANDOFF, room-2 pass):

- Exactly one Fern: desk pot or hologram, never both. Desk plant scaled to 0.38.
- South-spawn copy is larger, brighter, centered, with a pane glint. Fern's line waits until the copy has been visible ~1s (or the player is at the glass).
- `E look` no longer stacks on `E take` at the north glass, or on office look chips. Office click-attack no longer eats the J hint. Card close is `E  close`, darker.
- Coral SHUT slab replaced with a code-drawn cyan-framed door. Room title is a slim top nameplate above the glass.

Still weak: the top dialogue box can cover the glass copy while Fern talks about it from the south; the door is flatter than the painted art.

## 2026-11-18 leftovers pass

From the `55633f7` review:

- Copy-line (and other topic) boxes sit below a top-band subject instead of covering it. Asserted vs the north glass.
- Hologram shrunk to 76px and stood closer to Noor.
- Door redrawn with bevel, inset glass, handle, threshold, contact shadow, and cyan spill.
- Note/letter widow control: short last words no longer sit alone.
- Ambiguous quality tokens glow only when written as ALL-CAPS quality words.

Still weak: the mid-band box can cover the gap and the top of the SHUT door; the door glass is still graphic; Noor can overlap the door foot.

## 2026-11-18 leftovers pass (after 2caff00)

- Hub dialogue boxes are compact and tucked to one side so they do not cover the glass, the gap rails, or the SHUT door. Asserted vs glass and door.
- Glass copy is a sharp, upright, uniformly scaled portrait of Noor (subtle tint, no rotation). Fern still waits until it has been seen.
- SHUT door glass is a single frost pane (no split). Door depth is behind south-floor Noor; collision covers the real footprint so she cannot walk into the threshold.

Still weak: the painted lamp disc in the glass sits near her hair; at the closest stand her sprite still overlaps the lower door leaf (she is in front, not inside it).

## 2026-11-18 leftovers pass (after 2f70f70)

- The delayed glass copy is texture-cropped to the inner pane and scaled to fit; it no longer spills over the frame. Asserted for front- and back-facing views.
- The copy sits in the left of the pane so the baked lamp disc is to her right, not on her face. A painted-out overlay looked worse (flat holes), so the disc remains as a light in the glass.
- SHUT door contact shadow is slightly stronger.

Still weak: in the front view the lamp disc still grazes the bun; the copy is a bust, not a full-body reflection.
