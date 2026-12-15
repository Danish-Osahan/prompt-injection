# Room 4 audit — The Flooded Archive

## 2026-12-15 — l33: no change to the room

- The archive has no enemies, so no cards. The "Dez lowers the bridge" test wait went from 13 s to 25 s, because it timed out once in a full run under load (it passed 2/2 alone).

## 2026-12-02 — GB-9: awake Dez beside his desk; faster, more readable filing

- Awake Dez was drawn at the desk's right end, which put him on the lowered bridge's left approach. Now the awake render puts him at the desk's LEFT end (same model, same lighting, wider 400x320 sheet). The bridge approach and deck are empty; his card is unchanged on the desk lip.
- The filing dwell was 1.0 s but flickered (aim point = torso, lit test = feet) and the turn could take 2.6 s. Now: dwell 0.7 s on torso-or-feet, turn 1.2-2.0 s, 0.5 s telegraph before the light counts. Measured: near, head-turns-to-FILED 2.00 s -> 1.36 s; far (one swing) 2.94 s -> 2.19 s; FILED-to-control 0.83 s -> 0.69 s. Fade 0.30 + 0.30 s. The `FILED` floor text was removed in GB-10 (fragments, fade and sound carry the moment).
- Weak spots: the gain is modest in the near case (2.2 s -> 1.9 s); the far-case run is a scripted scenario; fragments are small at 1x; the dissolve is alpha plus fragments, not a custom sprite.

## 2026-12-02 — GB-6: the Keeper's gaze, a gantry bridge, Dez on the floor

Danishpreet approved the l16 combined preview (drawer-tower body, iron lantern head, gaze-light) and asked to fix the weak spots and to make the bridge read as part of a flooded records archive.

**The Keeper.** New figure (`art/tools/keeper17.py`, procedural Blender, no third-party models): a warm steel / brass / olive drawer tower on thicker sleeved arms and fingers, with an iron lantern for a head. The head is an 85-pose yaw atlas (3° steps, `keeper17_heads.webp`) plus four shutter frames; adjacent poses are blended so the turn is as smooth as a still atlas allows. The old `keeper_awake` / `keeper_asleep` / `keeper_lantern` sprites are gone. Card anchors, lamp points, reach and colliders were reworked from the new renders; the F SEND chip sits off the left edge of the Keeper's card (`x0 - 34`, mid-height) so it no longer crowds the top.

**Gaze-light.** The beam is drawn from the lantern slit along `gaze(ψ)` — it always points where the head faces (additive polar bands, desk shadow, masked to the land; no discs or rings). Idle, the head drifts. It turns slowly (about 1.2–2.6 s, smoothstep) toward noise and toward movement: stepping onto the shore (`x > 405`), or moving in the open inside its hear range and see cone. It holds on Noor (rate-limited), lets go after 1.2 s out of sight, lingers, then blends back to the drift. About 1 s in the beam files her: fragments to the drawers, fade to the doorway (no text), no damage, everything snaps home, the head lingers on the empty spot. The doorway column (`x < 160`) and the shadow behind Dez's desk are always dark. First filing, Fern: "It reads everything. Don't be read." Second: "Its light files you. Keep to the dark."

**Sleep sequence (the ASLEEP / AWAKE trade is unchanged).** After the trade: the head turns to its rest yaw (0–0.6 s), the shutter clacks shut (0.6–1.1 s, six slowing clacks), the beam narrows and goes out, the hum fades, the head bows and the body folds into the water (1.4–2.3 s). At 1.55 s the room bed hushes; at 2.55 s one drip, Dez wakes standing on the floor in front of the desk, the warm plate fades in. Then the lines: Noor "Sorry. Someone should have come sooner."; Dez "Monday came. Nobody read it."; Dez "The winch. I've got it." (the bridge releases 450 ms after that line starts). A 10.5 s safety release still drops the bridge if the dialogue is skipped. The folded Keeper sits under the gantry (`SLEEP_DY -30`) and stays clear of the walkable path (tested: `sleepTop` / `sleepCardTop` > 470).

**Dez.** Re-posed in `archive13.py` standing on the floor in front of the desk's right end, with a shadow-catcher; `dezCard.setAwake(true)` after the trade so his card takes the awake grade (this was staying false).

**Open-line sign.** The `OPEN` magstripe is a wider dark-edged cyan band with bigger centred print, so it reads at 1x (`staffCard.ts`).

**The bridge.** Rebuilt in `art/tools/bridge17.py` as a lowered steel library gantry / rolling-ladder catwalk: grating deck, channel stringers, a lit edge, archive-catalogue drawers with a few labels, two boxes, a steel mast and two rectangular-link winch chains. The lowering frames `fg/a13_bridge_00`–`07` were replaced (00 raised, 07 down). The warm plate no longer bakes the Keeper's lamp onto the water (`archive13_post.py`).

**Sound.** New loops and one-shots synthesized in `art/tools/keeper17_sound.py`: `sfx_keeper_hum` (awake bed, rises slightly when it holds), `sfx_keeper_shutter`, `sfx_drip`. The existing clunk, Dez breath / wake, and filed stamp stay.

**Not built (follow-up).** A thrown word, or a Caret click, pulling the Keeper's gaze. The test hook `archiveNoise` / `noiseAt` is in place; the tools themselves didn't fit cleanly next to F-to-card.

**Tests.** `archive_softlock.mjs` F covers: the doorway is dark; the drawn head pose matches the beam yaw; walking where it isn't looking is not noticed; stepping onto the shore is, the turn is slow, then a filing with no damage back at the doorway, and Fern's hint; the hum is on while awake; after the trade the beam is out, the Keeper is asleep and clear of the bridge, the hum is off, `dezAwakeGrade` is true, nothing is lit. Bridge-down waits are 13 s (the sad beat is longer). The desktop playtest waits 8 s for "Monday came" and 13 s for the bridge, and still checks `archive.dez === 'a13_dez_awake'`. Results: `ONLY_ARCHIVE=1` 62/62, `ONLY_SOFTLOCK=1` 149/149, full `npm run playtest` 422/423 (one pre-existing office11 idle-breath timing flake; `ONLY_V11=1` 41/41 on retry).

**Stills (not in the repo, `/workspace/l17-archive/`):** `l17_1x_1_overview.png`, `l17_1x_2_keeper_noticing_noor.png`, `l17_1x_3_beam_away_sneaking.png`, `l17_1x_4_open_line_sign.png`, `l17_1x_5_asleep_keeper_bridge_down.png`, `l17_1x_6_dez_awake_on_floor.png`, and `l17_keeper_gaze_filing.mp4` (the head turning and filing).

**Weak spots.** The head is yaw-only; the 3° blend can ghost slightly between poses. The asleep card covers a lot of the folded body. Dez is the Kenney mini-character, so his standing proportions are still short-legged. The near winch chain crosses the lowered deck, and the raised gantry reads tall beside Dez. The beam is flat additive polygons. The player tools above are not built. The sad beat delays the bridge by about eight seconds (covered by the 10.5 s fallback and the longer test waits).

## 2026-11-28 — GB-5b: playtest fixes (Dez's size, visible word selection, weak spots)

Danishpreet playtested `19e419e`: Dez was far too big next to the desk and Noor; with the Caret inside a card, ←/→ only played a sound and the highlight never moved.

- **Root cause of the dead highlight.** `ArchiveRoom.select()` changed the index but never redrew the cards; only the guard path redrew every frame. `select()` now calls `refreshCards()`, and `StaffCard.setSel()` itself redraws immediately (so every card, guard included, is covered).
- **Highlight.** The selected word is reverse-printed: a near-black block with the word in paper colour and a cyan underline with end ticks, plus a short cyan flash on every move. Unselected words in an open line are dimmed. Ready (open-line) state prints a cyan underline under each word. No circles, rings or floating text.
- **Dez.** Re-rendered at 1.12 scale (about Noor's height, desk about 123px wide); card anchor, desk collider (`DESK`) and speaker spot follow. While a line is open the speaker's rig is lifted above Noor so she cannot cover the card.
- **Cards.** Dez's and the Keeper's cards are 1.35x (`STAFF_RECORDS` scale, `CH`), same spot, same ~4-word lines.
- **Keeper.** Fuller geometry (drawer body, head scale 1.25, index cards), still a stilted box-man.
- **Asleep Dez.** New head/arm pose, warm rim light, so the silhouette reads against the monitor glow.
- **Open-line sign.** Cyan magstripe with `OPEN`, cyan wash scaled by the pulse, bold glowing edge (2.2px, blur 13), cyan underlines under each word.
- **Right half.** Two records lockers on the back wall, one warm floor lamp by the exit (a quiet pool of light baked into the plate), a stack of boxes; all have colliders (`rooms.ts`, GB-5b comment).
- **Warm-up.** The plate after the trade is a baked, relit `archive13_warm.jpg` cross-faded in over 2.2s (instead of the multiply rectangle).
- **Reach.** `DEZ_REACH` 175 -> 165 so the Keeper's side of the floor (walkable floor ends about x 460) is outside Dez's reach with the bigger card; test spot for the Keeper is now (480,470).
- **Tests.** `archive_softlock.mjs` E and `corridor_softlock.mjs` O press real ←/→ and check, within 60ms, that the card's drawn selection equals the new word, `selMoves` increments (not at the clamp), and a pixel probe (`StaffCard.probe`, exposed as `probes` in `testState`) finds the dark block and cyan underline on that word only.

## 2026-11-28 — GB-5: one trade, the Keeper's lamp (built from the approved plan)

Plan: `/workspace/l12-next/PROPOSAL.md` (approved as proposed, with the lamp sweep). Code: `game/src/archive.ts`; rules in `docs/caret.md` (Room 3 section).

**Story.** Records come here when nobody reads them. Dez, from the office (`DEZ: BACK MONDAY :)`), was filed down here asleep at his desk. Lines, every one in a named box with a portrait (Dez has his own, a render of his model):
- On entry: Fern "Records come here when nobody reads them." / Noor "That's Dez's desk."
- First time the Caret opens Dez's card: Fern "Cards give words too. Take his."
- First filing: Fern "Its light files you. Keep to the dark."
- After the trade: Dez "Monday came. Nobody read it." / "The winch. I've got it."

**Puzzle (the only one).** DEZ IS ASLEEP (Dez's lanyard card) and KEEPER IS AWAKE (the Keeper's lanyard card). Caret into Dez's card, select ASLEEP, hold E: the Caret carries it. Near the Keeper the card shows the open-line sign (print through the bars, cyan edge); F sends the Caret in; select AWAKE, F: ASLEEP is written and AWAKE flies back to Dez in the same step. The Keeper slumps on its stilts and sets the lamp on the water; the room warms; Dez wakes and lowers the bridge on the winch. Walk east to the arena.

**Removed.** LOW/DOWN chain (drawer, water, stairs, bridge plates), cooler/WET, books/APART, towel/DRY, ink, the sticky-note swarm and the Scribble, the duck, boots, cooler, ink, books, notes, towel art, the ripple rings and the bright cyan pool. Plates in the room: 2. No enemies.

**Look.** Same archive plate with the clutter painted out and regraded colder (`art/tools/archive13_post.py`); the pool is black-teal with five faint sheen lines; three lights only: Dez's desk lamp (warm), the high window slit (cold), the Keeper's lamp (warm strip). Drip and slow sheen loops only.

**The Keeper.** Its own Blender figure (`art/tools/archive13.py`): two tall stilts, a filing-drawer body with index cards, a tilted head, lanyard card, lamp on a pole. It stands in the water; its lamp sweeps a narrow angled strip across the near floor on a 10 s cycle (no discs, no rings). About 1 s in the light files Noor (fragments, fade to the doorway, no damage, everything snaps home). The doorway column and the shadow behind Dez's desk are always safe.

**Sound.** `ambience/archive13.ogg` (the CC0 cellar tone, low-passed, + a synthesized 49 Hz submerged hum + reversed page turns); Keeper stilt clunks on its sweep turn; Dez's sleeping breath louder as Noor nears, which stops on the wake; a filed stamp. All synthesized except the CC0 base (CREDITS.md).

**Soft-lock safety.** Plates change only in the atomic trade; the carried word is view state, so any interruption (recall, filing, bounce) sends it home to Dez. Flights hold input; Q during a flight is queued; 0.35 s grace on landing in the Keeper line; filing snaps every phase home; the bridge falls back after 6.5 s if Dez's line is skipped. `tests/archive_softlock.mjs` (real keys): A mash F, B recall in every phase, C filed while carrying and while inside the Keeper line, D wrong-word take / wrong-slot write / out-of-range and empty-Caret bounces. Each ends with the trade, the bridge down, and A and D cross the bridge to the arena.
