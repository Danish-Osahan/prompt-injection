# Room 5 audit — The Draft arena

## 2026-12-15 — l33b: Draft card

- The Draft's card gets the bigger footer name, red rule and barcode, the darker scratches and the dash tap like every other card. The card itself is not bigger.

## 2026-12-15 — l33: the Draft wears an ID card

- The Draft has a small `DRAFT` ID card on its front page (record `e_draft`). Revoke runs out of that card; combo hits scratch it. Damage is unchanged (the Draft's guard still modifies it).

Still weak: the card is small against the folder at game scale.

## 2026-12-14 — l32: boss music is Paranoid Truth

- **Music.** *Paranoid Truth* (Tsorthan Grove, CC0) replaces *The Final Battle*, which Danishpreet found cartoonish. It is a 114.6 s seamless loop (`music/tense.ogg`): source 37.80–152.40 s, with a 3.0 s equal-power crossfade at the seam in the quiet tails. No click, gap or level jump at the seam.
- **Level.** 0.88 (was 0.22), about -26.9 LUFS at the default slider, peak about -10.7 dBFS. Start on entry, restart each attempt, `fadeOutMusic(2.6)` on defeat: all unchanged.
- **Bed.** While the boss music plays, the paper bed is dipped 6 dB at 51.8 Hz (peaking, Q 8) so the bed's 51.8 Hz partial does not beat against the track's 51.8 Hz low tone. The dip lifts over the defeat fade. The bed is otherwise unchanged (-40.6 LUFS in game).
- **Weak spots.** The loop starts in a quiet tail, so each attempt opens softly and the first low impact comes about 0.6 s in. The track is slow and sparse (low impacts about every 9.5 s), more dread than drive. Nobody has listened to the in-game mix on the box; the checks are measurements only.

## 2026-12-09 — l31: Cabinet Walls

- **Room.** Plate repainted (`post31_arena.py`): four papers and one ball kept, pillar / bin / chair removed, room at ~0.6 with the spotlight kept. Flake loop at half strength.
- **Walls.** Six archive cabinets per side, depth-sorted, solid (`dyn` colliders), void beyond. Phase slides: floor 164..1116 → 284..996 → 394..886, 1.15 s, camera nudge, low slide + thud. Retry snaps to phase 1.
- **Word source.** One open drawer with a staff ID card printed WEAK (small warm glow). Hold E to take, F to throw (StealPlay unchanged; `r_weak` follows the drawer). Drawer shuts on take; another opens 1.1 s after the word is back, different row. Phase 1/3 left, phase 2 right.
- **Fairness.** Draft clamp follows the banks; toss landing marks stay on the floor (shorter throw, then a narrower fan).
- **Tests.** 439/439 passed (full `npm run playtest`, single run, port 4175); `tsc` and build clean.

## 2026-12-09 — l30: nothing to read, boss music back

- **No readables.** The arena has no story objects, no lost-line notes and no lamp toy (R does nothing here). Lost lines 18 → 15 in total. Other rooms unchanged.
- **Music.** *The Final Battle* (CC0, skrjablin) on the music slider for the live fight: starts on entry, restarts each attempt, fades out 2.6 s after the Draft falls. Level 0.22 (about -27 LUFS at the default slider; track -13.8 LUFS, LRA 11.1). The paper bed stays under it (-37.7 LUFS).
- **Open (design only, nothing built).** The take-the-word source is still hard to spot among the floor papers; three concepts with mock stills are in `/workspace/l30-concepts/` for Danishpreet to choose from.
- **Tests.** `tsc` and build clean. Full playtest (single run): 431/431 passed.

## 2026-12-09 — l29: smaller floor mark, see-through middle page, split clearing

- **Floor mark.** Wide page shadow under Noor: 2x → 1.35x. Still only while her body covers the spot; about the scale of the side shadows.
- **Middle page.** Falling page and flying middle sheet drop to alpha 0.45 while crossing her head / upper body, back to full near the landing spot.
- **Split.** Split mid-tell used to recreate the tell's shadows next frame. Now the split cancels the toss tell and retires in-flight sheets. Browser: 0 shadow images after split, both mid-tell and mid-flight.
- **Tests.** `tsc` and build clean. Full playtest (single run): 433/433.

## 2026-12-08 — l28: toss tell, outline removed, middle page in front of Noor

- **Mark around Noor.** The light page-edge outline drawn over Noor is removed (PNGs deleted). A larger copy of the page shadow (up to 2x, on the floor, under Noor) eases in while her body covers the spot and shows past her sides and feet.
- **Middle page.** The dropping page (tell) and the tossed middle sheet (flight) are drawn in front of Noor until they land; landed sort unchanged.
- **Clearing.** Freeze, defeat mid-tell and the double-toss second tell all leave 0 shadow images (browser check).

## 2026-12-08 — l27: toss tell, four remaining weak spots

- **Middle shadow under Noor.** A crisp page-edge outline (light core, dark rim) is drawn in front of Noor at 1.45x, only while her body covers the spot.
- **Dropping page.** It falls from above her head to its shadow by the release: behind her head, in front below the chin. No hover.
- **Sheets.** They stop exactly on their shadows, flutter 0.3 s and fade by 0.75 s. A sheet that hits Noor keeps going to its shadow.
- **Gameplay change.** Sheets no longer fly past their shadows (they used to for the rest of their 2.4 s life). A landed sheet is dangerous for 0.3 s at its spot. Same 27 px hit test.
- **Double toss.** A new tell clears the previous volley's shadows and outlines. Older-volley sheets vanish on landing.
- **Tests.** `tsc --noEmit` clean. Full `tests/playtest.mjs`: 432/433 passed. The one failure is "office11 Noor: idle is one held frame that breathes": two idle samples 700 ms apart differed by 7.9e-5 in sy (needs > 0.001). This change does not touch game.ts or Noor's idle (diff vs 933828d: boss.ts, boot.ts, three outline PNGs). Rerunning the office11 section alone passed 41/41 twice, so the check looks timing-dependent/flaky.

## 2026-12-08 — l26: Draft toss tell, page-shadow fixes

- **Warning.** Three crisp page-shaped shadows, alpha 0.34 → 0.90 over the tell, sharp edges from the first frame (no blur). The red lines are gone.
- **Dropping pages.** Warm off-white opaque page sprites in the last 45% of the tell, drawn in front of Noor. The one aimed at her hovers just above her head until the release.
- **Sheets.** Page sprites instead of cream circles, drawn on the floor plane (no −30 px lift). They reach their shadows within about one frame (2–10 px in paused captures). A non-hitting sheet is sorted behind Noor near her head.
- **Prompt.** The `J ATTACK` chip fades while toss shadows are on the floor. 0 overlaps with landing spots across 64 placements.
- **Clearing.** Shadows and dropping pages are cleared on a tell cut short, phase change, split (recreated if the tell continues), defeat and reset.
- **Pillar.** The Draft is pushed out of the left pillar's footprint (keep-off box), so it no longer draws over the pillar.
- **Tests.** `tsc --noEmit` clean. `tests/playtest.mjs`: 433/433 passed, including "arena: Crumple Toss throws 3 balls".

## 2026-12-08 — GB-11: clip-head Draft, wide floor, paper-room sound

- **Presence.** The Draft is a 166 x 161 px clipped kraft folder at 1x, 1.78x Noor's height, with a dark binder-clip head. It replaces the 40 px cream page stack, which read as floor paper.
  - Its front page is plain and unshaded, kept clear for a staff card.
  - No face and no text on the enemy.
- **Floor.** Wide rectangular floor with no round plate or teal rim. Noor walks x 60–1220. The Draft is clamped to x 130–1150. The pillar stays on the left.
- **Sound.** The orchestral *Final Battle*, the factory bed and the factory spots are gone from the arena. A quiet paper-room bed replaces them, plus six CC0 paper/metal one-shots on the boss events.
  - At the game's gains the hits sit 12.8–19.1 dB over the bed.
  - The preview mix is -23.5 LUFS, TP -6.3 dBTP.
- **Weak spots.**
  - The Draft is one fixed view: it slides and tilts, but the clip never turns toward Noor.
  - The tells use only two frames (rest and cover-flared).
  - The cover's bottom edge sits forward of the contact shadow.
  - The front page still has a faint curl seam at its top-left.
  - The guard line is still a floating plate, not a card on the folder.
  - The Freesound sources are the HQ previews. The original WAVs need a Freesound login.
  - The tell is the quietest hit (+12.8 dB). In a busy moment it is mostly the page flutter that carries.
