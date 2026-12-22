# Prompt Injection (working title) - asset credits

All art below is CC0 (public domain); credit is not required, given anyway.

- Kenney (www.kenney.nl), "Furniture Kit" 2.0 - CC0 (License.txt in zip, checked 28 Oct 2026). Desk, chairDesk, computerScreen, laptop, bookcaseClosedWide, trashcan, pottedPlant, kitchenCoffeeMachine, lampRoundTable, televisionModern, doorway, coatRackStanding (+ others rendered).
- Quaternius, "Universal Base Characters", "Universal Animation Library", "Modular Character Outfits - Fantasy" - CC0 (licence files in zips). Noor, Dez (base + Peasant outfit + hair), all UAL actions.
- Quaternius, "LowPoly Animated Monsters" and "LowPoly Animated Knight" (OpenGameArt, CC0) - Autocomplete (slime), Hallucinator (dragon), Refusal Warden (knight), Sycophant (skeleton), Redactor (bat).

Pipeline: Blender 4.2.9 (/opt/tools) headless CPU renders -> pixelised in Python (build_pi.py).
Downloads: /workspace/games/_downloads/furniture-kit/, /workspace/games/_downloads/quaternius/.

## Art direction v2 (art-v2/) — added 2026-10-28

Shipping-candidate assets used in the v2 style samples (licence text checked in each downloaded pack):

| Asset | Author | Licence | Verified from |
|---|---|---|---|
| Mini Characters 1.0 (12 modern casual/office characters, 30+ animations; used for Noor, Dez, Fern) | Kenney (kenney.nl) | CC0 1.0 | `_downloads/mini-characters/License.txt` |
| Furniture Kit (desks, monitors, chairs, bookcases, boxes, cabinets, lounge set, TVs) | Kenney | CC0 1.0 | `_downloads/furniture-kit/License.txt` |
| UI Pack font "Kenney Future" / "Kenney Future Narrow" (direction C UI) | Kenney | CC0 1.0 | `_downloads/ui-pack/License.txt` |
| Pixelify Sans font (direction A/B mock UI) | Stefie Justprince, via Google Fonts | SIL OFL 1.1 (commercial OK; FLAG: keep licence file if shipped; not CC0) | Google Fonts listing; no licence file on box |

Made here (original, no third-party content): all screen/sticky-note/poster/whiteboard/rule-plate/floor
textures (`art-v2/tools/make_tex.py`), the enemy builds (Refusal Warden, Sycophant, Autocomplete keycaps,
Caret) assembled from Kenney Furniture Kit parts + primitives in `art-v2/tools/scene.py`, and all
post-processing (`art-v2/tools/post*.py`, `sheet.py`). Noor is Kenney `character-female-d` with a recoloured
copy of the colormap (cardigan, hair, skin); Fern is the same model with a hologram shader.

Researched, licence confirmed, not used yet:
- Quaternius Ultimate Modular Women / Men (casual, worker, formal, sci-fi parts) — CC0 (quaternius.com pack page; Poly Pizza "Woman Casual" listed Public Domain CC0).
- KayKit packs by Kay Lousberg — CC0 1.0 (itch.io pages and GitHub LICENSE.txt). Request: don't resell unmodified copies.

Concept frames in `art-v2/concepts/` are AI-generated mood references only. They are NOT shipping assets
and must not be traced or shipped.

Pipeline: Blender 4.2 Cycles CPU headless -> mist + object-index passes -> PIL/numpy post
(fog, bloom, palette quantisation, index-based outlines, particles, UI).

## Art direction v3: hybrid (art-v3-hybrid/), added 2026-10-28

Rule for v3: **CC0 only**. Every third-party file used is CC0 1.0:

| Asset | Author | Licence | Verified from |
|---|---|---|---|
| Mini Characters 1.0 (Noor, Dez) | Kenney | CC0 1.0 | `_downloads/mini-characters/License.txt` |
| Furniture Kit (desks, monitors, racks/bookcases, cabinets, boxes, stairs, TVs; Warden + Sycophant parts) | Kenney | CC0 1.0 | `_downloads/furniture-kit/License.txt` |
| Kenney Future / Kenney Future Narrow fonts (all UI and every in-world texture) | Kenney (UI Pack) | CC0 1.0 | `_downloads/ui-pack/License.txt` |

Changes from v2: every texture was rebuilt with Kenney fonts (`make_tex_base.py`, `make_tex_h.py`), so v3 no longer uses Pixelify Sans (OFL) or DejaVu. The unused v2 scripts that still referenced them were moved to `tools/_v2_unused/`, and they are not part of the v3 pipeline.

Original work made here, with no third-party content:
- Fern, rebuilt as a figure made of floating UI windows. The geometry is primitives and the textures are generated.
- The bigger keycap Autocomplete swarm and the I-beam Caret with eyes.
- The Refusal Warden's arcs.
- The Floor 1 Archive layout.
- The 24-colour palette.
- All post-processing (`post_H.py`, `palette_h.py`, `sheet_h.py`).

No AI-generated images are used in v3.

## Art v4: neon-noir diorama, variant (a) (art-v4/), added 2026-10-28

Rule for v4: **CC0 only, zero spend, no AI images.** v4 adds no new third-party packs. It reuses the same three Kenney packs as v3, and their licence files were re-checked for v4:

| Asset | Author | Licence | Verified from |
|---|---|---|---|
| Mini Characters 1.0: `character-female-d` mesh, rig and colormap, plus the `idle`, `walk`, `holding-both` and `holding-both-shoot` actions (Noor base, Fern base) | Kenney | CC0 1.0 | `_downloads/mini-characters/License.txt` ("License: (Creative Commons Zero, CC0)") |
| Furniture Kit: v3 props plus the new set dressing `lampRoundFloor`, `radio`, `coatRackStanding`, `speaker`, `kitchenMicrowave` | Kenney | CC0 1.0 | `_downloads/furniture-kit/License.txt` |
| Kenney Future / Kenney Future Narrow fonts (rule tiles, badge, labels, Fern fragments, UI, sheets) | Kenney (UI Pack) | CC0 1.0 | `_downloads/ui-pack/License.txt` |

Original work made here, with no third-party content:
- Noor's v4 build (`art-v4/tools/noor.py`): the oversized cardigan shell and its generated knit texture, the messy bun and pencil, flyaways and locks, round glasses, the neck headset, the lanyard and SUPPORT badge, and the hair-strand shader.
- Fern's v4 hologram (`fern.py`): holo shader, ghost copy, scanline shells, text-fragment halo, spinner ring, and projector.
- The Hallucinator and Redactor builds, and the 3D rule tiles (`scene4.py`).
- All textures (`make_tex_v4.py`), the sprite rig, the attack FX and the prompt-shard projectile (`sprites.py`), the packing (`pack.py`), all post-processing (`post4.py`), and the cast sheet (`cast4.py`).

No AI-generated images are used in v4. FLUX was not used.

## Art v5: calm neon-noir diorama (art-v5/), added 2026-10-29

Rule for v5: **CC0 only, zero spend, no AI images.** v5 adds no new third-party packs. It reuses the same three Kenney packs as v3/v4 (licence files re-checked):

| Asset | Author | Licence | Verified from |
|---|---|---|---|
| Mini Characters 1.0: `character-female-d` mesh, rig and colormap, plus the `idle`, `walk`, `holding-both` and `holding-both-shoot` actions (Noor, Fern base) | Kenney | CC0 1.0 | `_downloads/mini-characters/License.txt` |
| Furniture Kit 2.0, used for the rooms and as enemy parts: `bench`, `bookcaseClosedWide`, `books`, `chair`, `chairDesk`, `computerScreen` (Warden head), `desk`, `kitchenBar`, `kitchenCabinetDrawer` (Warden/Redactor body), `kitchenCoffeeMachine`, `kitchenFridge`, `kitchenMicrowave`, `lampRoundFloor`, `lampSquareTable`, `loungeSofa`, `plantSmall1`, `plantSmall2`, `pottedPlant`, `rugRound`, `stairsOpen`, `tableCoffee`, `tableRound`, `televisionVintage` (Sycophant body) | Kenney | CC0 1.0 | `_downloads/furniture-kit/License.txt` |
| Kenney Future / Kenney Future Narrow fonts (rule tiles, keycaps, HUD, labels, sheets) | Kenney (UI Pack) | CC0 1.0 | `_downloads/ui-pack/License.txt` |

Original work made here, with no third-party content:
- Noor v5 head and face fix, hem fix and headset (`art-v5/tools/noor.py`), and the shared light-linked actor rig (`rig5.py`).
- The calm Fern (`fern.py`).
- The procedural enemy and Caret rigs and animations: Autocomplete, Sycophant, Refusal Warden, Redactor, Hallucinator and Caret (`enemies.py`, `anim_table.py`, `enemy_sprites.py`).
- The rooms, including the new break room and the custom window (`scene5.py`).
- All v5 textures (`make_tex_v5.py`: calm floor tiles, wood floor, TV static, fake EXIT door, draft letter, window sky).
- Packing, outline and GIFs (`pack5.py`), post-processing, HUD and overlap QA (`post5.py`), and the cast sheet and palette (`cast5.py`).
- The v3 textures reused from `tex/v3/` (faces, keycaps) were also generated here.

No AI-generated images are used in v5. FLUX was not used.

## Art v6: calm diorama, full art list (art-v6/), added 2026-10-29

Rule for v6: **zero spend, CC0 or clearly commercial-OK only, no AI images (no FLUX).** Reused packs (licence files re-checked): Kenney Mini Characters 1.0, Furniture Kit 2.0 and UI Pack fonts, all CC0 1.0 (see "Art v5" above for the exact files).

| New asset | Author | Licence | Verified from | Used for |
|---|---|---|---|---|
| Permanent Marker font (`PermanentMarker-Regular.ttf`) | Font Diner (Google Fonts) | Apache License 2.0 (commercial use OK) | `_downloads/fonts/LICENSE.txt` (downloaded from github.com/google/fonts `apache/permanentmarker`) | painted lettering on the sign plates, sticky notes, the REVIEWED stamp |

(`_downloads/fonts/Kalam-Bold.ttf`, SIL OFL 1.1, was downloaded for comparison but is **not used** in any output.)

Original work made here for v6 (no third-party content): the Noor v6 readability changes (`noor.py`), the calm attack FX (`sprites.py`), the painted-sign plate set, overlays and atlas (`make_tex_v6.py`), the R8 horseshoe room and room helpers (`scene6.py`, `rooms6.py`), the v6 post/HUD/QA (`post6.py`, `rooms_cfg.py`), packing (`pack5.py`, `pack_fx6.py`).
- v6 P2/P3: Dez = Kenney Mini Characters `character-male-a`, Kabir (dawn still) = `character-male-d` (CC0). All other P2/P3 props, moths, stars, laurel, icons, textures are original procedural geometry / PIL drawing in `art-v6/tools/`. No new third-party assets.
- v6 P3 icons: DejaVu Sans Mono (Bitstream Vera / DejaVu licence: free incl. commercial use, embedding allowed; system font `/usr/share/fonts/truetype/dejavu/`). Permanent Marker plates are deprecated (UI direction B).
<!-- V6-MORE -->

## UI fonts (ui-v1, added 29 Oct 2026)
All from https://github.com/google/fonts/tree/main/ofl/ under the **SIL Open Font License 1.1**. The licence texts are kept in `ui-v1/fonts/*-OFL.txt`.
| Font | Author / copyright | Licence |
|---|---|---|
| Manrope | The Manrope Project Authors (2018) | OFL-1.1 |
| Inter | The Inter Project Authors (2020) | OFL-1.1 |
| JetBrains Mono | The JetBrains Mono Project Authors (2020) | OFL-1.1 |
| IBM Plex Mono | IBM Corp. (2017), RFN "Plex" | OFL-1.1 |
| DM Serif Display | Adobe (2014-2018), Google LLC (2019), RFN "Source" | OFL-1.1 |
| DM Sans | The DM Sans Project Authors (2014) | OFL-1.1 |
| Space Grotesk | The Space Grotesk Project Authors (2020) | OFL-1.1 |
| Space Mono | The Space Mono Project Authors (2016) | OFL-1.1 |

## UI v2 (final, direction B "Terminal Poetry", 29 Oct 2026)
Ships only **JetBrains Mono** (OFL-1.1, The JetBrains Mono Project Authors) and **IBM Plex Mono** (OFL-1.1, IBM Corp., RFN "Plex"), from https://github.com/google/fonts/tree/main/ofl/. The licences are in `ui-v2/kit/fonts/*-OFL.txt`. The icons in `ui-v2/kit/icons/` are original and generated by script. The ui-v1 fonts for directions A, C and D are not shipped.

## Session 4 (2 Nov 2026): hybrid word UI + art-v7b
No new third-party assets. Everything added is original work made here:
- `game/src/words.ts` caption bar, word chips, code vision, lens; code-vision plates generated from our own renders (`art-v7/tools/post7.py codeview()`).
- art-v7b props in `art-v7/tools/rooms7.py` (office storytelling props, cables, nook, printer; hub mirror pane, reversed clock, ghost desks, door panel; archive hinged bridge with chains) are procedural Blender geometry. New procedural textures `art-v7/tex/whiteboard.png`, `rain_light.png`, `clock_mirror.png`, `mon_mirror.png` (PIL, no text, no third-party images). Office and hub furniture reuse the already-credited Kenney Furniture Kit / Mini Characters (CC0).
- Noor dash hair secondary motion (`art-v7/tools/noor7.py`), jab/slash/hit FX (code-drawn in `game/src/game.ts`).
- `game/public/assets/sprites/fern_seated.png` is the existing Fern sheet with the baked speech text and ring masked out (same masking as the mock-words `fern_clean.png`).

## Session 5 (2 Nov 2026): art-v8 linger layer + weak-spot pass
No new third-party asset packs. Added in this session:
- `art/tex/` (made by `art/tools/make_tex_v8.py`, PIL, original): calendar_aug, phone_37, sticky_call, sticky_gm, lostline, memo, saver_00..11, chatglow_00..07, clock_blank. Their lettering uses the already-shipped OFL-1.1 fonts JetBrains Mono / IBM Plex Mono (`game/public/assets/fonts`).
- New props in `art/tools/rooms8.py` are procedural Blender geometry (phone, bucket, umbrella, tape, pipe, duck, radio, wellies, moth, drips, flakes, rim) plus Kenney Furniture Kit `chair` and `coatRackStanding` (CC0, Kenney.nl, already credited above).
- Ambient loops in `game/public/assets/rooms/amb/` and the wireframe Noor sheets `game/public/assets/sprites/noor_*_wire.*` (`art/tools/wire8.py`, edge pass over our own Noor renders) are our own Blender renders. No AI-generated imagery.

## art-v9 (office)
- Office render, close-ups, Noor reaction sheets: original Blender (Cycles) renders, `art/tools/office9.py`, `noor9.py`.
- Textures: generated procedurally with PIL (`make_tex_v9.py`); code text set in JetBrains Mono (OFL).
- Props: Kenney furniture kits (CC0), reused.
- art-v10: Noor full-body sheets and the office close-up dolly sequences are original Blender renders (noor10.py, office9.py). They use the same Kenney CC0 Mini Characters rig, with no new third-party assets.
- art-v11: old-angle office close-ups and dollies are original Blender renders of the existing Kenney CC0 office scene (office8c.py). No new third-party assets.
- art-v11 clarity office: the lift-door opening frames, the stuffed practice dummy (wood, burlap, rope), the depth overlays and the collision footprints all come from original Blender (Cycles) renders and an index pass of the same Kenney CC0 office scene (`art/tools/office11.py`, `post11.py`). The lift cabin texture `art/tex/lift_inside.png` is generated procedurally with PIL. No new third-party assets.
- art-v12 Noor attack set (preview, `mock-attack/`): original Blender (Cycles) renders of the existing Kenney CC0 Mini Characters rig (`art/tools/noor12.py`, `pack12.py`, `closeups12.py`). Mock FX and lettering are canvas code; fonts are the already-shipped IBM Plex Mono (OFL). No new third-party assets and no AI-generated imagery.

## Impact lab v13 (in-game Phaser) — 2026-11-09

| Asset | Author | Licence | Notes |
|---|---|---|---|
| Interface Sounds (whoosh/clank/snap/bounce/padlock/hum mapped from drop/scratch/glass/switch/maximize/error/close) | Kenney | CC0 1.0 | `game/public/assets/sfx/*.ogg` from `_downloads/interface-sounds/Audio/` |
| Soft particle circles + asymmetric hit-spark frames + chain_link / padlock sprites | Original (this repo) | CC0-intent / game original | `game/public/assets/fx/` — drawn for Impact Lab; not third-party |
| Physics Assets (metal/debris reference; not required at runtime) | Kenney | CC0 1.0 | `_downloads/physics-assets/` on the art box |

No Unity/Godot. Phaser 4 Matter.js for the chain. No hairline canvas strokes / grey HUD boxes / radial floor rings in the ImpactFX path.

## Impact Lab v15j (lift + desk lamp) — 2026-11-10

Original Blender 4.2.9 LTS models (no third-party meshes or AI images), rendered
headless with Cycles CPU at the office plate camera (ortho 8.4, pitch 38°, yaw −30°,
AgX Medium High Contrast). Script: `art/tools/impact_v15j.py`. Outputs live in
`game/public/assets/fx/lift_layers/` (frame, leaves, cab, spill, panel, indicator,
banker/anglepoise desk lamp). The official Linux tarball was installed on the box
at `/workspace/tools/blender-4.2.9-linux-x64/blender` (not vendored in the repo).

The full-bleed office plate `game/public/assets/rooms/office_bleed.jpg` is an inpaint
extension of `rooms/office.jpg` (same source painting; no new third-party art).

The full-bleed hub, corridor, archive, arena, and message plates
(`*_bleed.jpg` next to the originals in `game/public/assets/rooms/`) are
inpainted / edge-extended versions of the original Blender plates, same
method as the office plate. `corridor_dark_bleed.jpg` also has a midtone
lift so the unlit corridor is readable. See `game/tools/bleed_plates.py`.

## Level 1 pass 2C — music and SFX (2026-11-16)

All tracks and new one-shots below are CC0 (public domain). Zero spend. Credit is not required; given anyway.

| Asset | Author | License | Source | Shipped as |
|---|---|---|---|---|
| *Insistent* (background loop) | yd | CC0 1.0 | https://opengameart.org/content/insistent-background-loop | `game/public/assets/music/office.ogg` |
| *The Final Battle* | skrjablin | CC0 1.0 | https://opengameart.org/content/the-final-battle | not used since l32 (was `game/public/assets/music/tense.ogg`; replaced by *Paranoid Truth*, see l32 below) |
| `door_open.ogg`, `door_close_01.ogg`, `paper_01.ogg`, `switch_01.ogg` from *100 CC0 SFX* | rubberduck | CC0 1.0 | https://opengameart.org/content/100-cc0-sfx | `game/public/assets/sfx/sfx_door_open.ogg`, `sfx_door_close.ogg`, `sfx_steal.ogg`, `sfx_ui.ogg` |
| *old elevator door* | sinny | CC0 1.0 | https://opengameart.org/content/old-elevator-door | `game/public/assets/sfx/sfx_lift.ogg` (transcoded to ogg) |
| Interface Sounds (whoosh / clank / snap / bounce / padlock / hum, already shipped) | Kenney | CC0 1.0 | already logged above | throw falls back to `sfx_whoosh` |

Office / intro / rooms play the calm *Insistent* loop. The Draft arena plays *Paranoid Truth* (since l32, see below; l30–l31 it played *The Final Battle*). Music and SFX volumes are separate sliders in Settings (`pi.settings.v1`).



## Level 1 — rain ambience (2026-11-16)

| Asset | Author | License | Source | Shipped as |
|---|---|---|---|---|
| *Rain on Window Loop* | alxl | CC0 1.0 | https://opengameart.org/content/rain-on-window-loop | `game/public/assets/sfx/sfx_rain.ogg` (transcoded from the WAV) |

Available under CC0; attribution is appreciated but not necessary. Loops under the office window with the GlassRain streaks.

## Procedural audio (opening freeze bed + voice blips) — 2026-11-16

Original WebAudio, no third-party samples:

- Freeze bed in `game/src/voice.ts`: sub-boom, tape-stop (falling lowpass noise), low eerie drone, faint high ringing tone, slow heartbeat, glitchy digital crackles on the drifting DENIED word, and a reverse-noise swell into Fern's arrival. All synthesized at runtime.
- Voice blips in the same file: Noor is a warm lower sine+triangle with slight pitch variation and a lowpass; Fern is a brighter bitcrushed square chirp plus a short noise burst. They share the game's AudioContext (`game/src/sfx.ts`).

## Per-room Level 1 ambience (2026-11-24, v2 — recorded)

The first pass used only procedural WebAudio beds. Those read as synthetic, so the beds and spots were rebuilt from real CC0 field recordings, treated offline (low-pass, a short convolution IR, pitch-down on one-shots, seamless loop crossfades) and shipped as small ogg loops. A very quiet detuned pad (minor second or tritone) still sits under each recording. No AI audio, no paid packs. Files live in `game/public/assets/ambience/` (beds under ~280 KB, 24 s stereo ogg) and `.../spots/`.

| Asset | Author | License | Source | Shipped as / used for |
|---|---|---|---|---|
| *Empty Office Room Tone* | richwise | CC0 1.0 | https://freesound.org/people/richwise/sounds/456207/ | `ambience/office.ogg` (empty office HVAC bed) |
| *AMB_Wind_Howling_empty Church close to window* | Tonmeister88 | CC0 1.0 | https://freesound.org/people/Tonmeister88/sounds/557380/ | `ambience/hub.ogg` (large empty hall / atrium) |
| *Room Tone, Corridor, Howling Wind* | Kinoton | CC0 1.0 | https://freesound.org/people/Kinoton/sounds/558840/ | `ambience/hub.ogg` layer and `ambience/hub_wind.ogg` (gap updraft) |
| *Concrete Hallway with Air Conditioner* | ecfike | CC0 1.0 | https://freesound.org/people/ecfike/sounds/474458/ | `ambience/corridor.ogg` |
| *room tone quiet low ceiling cellar unfinished basement drips and light water pipe hiss* | kyles | CC0 1.0 | https://freesound.org/people/kyles/sounds/454170/ | `ambience/archive.ogg` |
| *water pipe basement delicate high pitched steady metallic trickle* | kyles | CC0 1.0 | https://freesound.org/people/kyles/sounds/451937/ | `ambience/archive.ogg` (quiet trickle layer) |
| *Factory Ambience* | JWS24 | CC0 1.0 | https://freesound.org/people/JWS24/sounds/790753/ | `ambience/arena.ogg` |
| *Factory Ambience, Rumble, Machines* | CHallSmith | CC0 1.0 | https://freesound.org/people/CHallSmith/sounds/870510/ | `ambience/arena.ogg` (low rumble layer) |
| *Analog CRT TV Electronic Static Noise* | grcekh | CC0 1.0 | https://freesound.org/people/grcekh/sounds/546047/ | `ambience/message.ogg` |
| *CRT TV Whine* | Fission9 | CC0 1.0 | https://freesound.org/people/Fission9/sounds/693863/ | `ambience/message.ogg` (quiet flyback layer) |
| *Little Basement (iR - Impulse Response)* | Uzbazur | CC0 1.0 | https://freesound.org/people/Uzbazur/sounds/382908/ | convolution IR (office, message) |
| *Small Carpeted Corridor IR* | LewisEmmott5 | CC0 1.0 | https://freesound.org/people/LewisEmmott5/sounds/732029/ | convolution IR (hub, corridor, arena, spots) |
| *Large Unfurnished Basement IR* | LewisEmmott5 | CC0 1.0 | https://freesound.org/people/LewisEmmott5/sounds/732027/ | convolution IR (archive) |
| *Creaky Steel and Wood Doors* | Breviceps | CC0 1.0 | https://freesound.org/people/Breviceps/sounds/456816/ | `ambience/spots/slam.ogg` |
| *Squeaky Metal Door* | Breviceps | CC0 1.0 | https://freesound.org/people/Breviceps/sounds/515289/ | `ambience/spots/creak.ogg` |
| *Multiple Pipe Banging Metal Hit Sound Effects* | DanJFilms | CC0 1.0 | https://freesound.org/people/DanJFilms/sounds/687242/ | `ambience/spots/pipe.ogg` |
| *elevator old buzz slight rattle ride … nice thunk in elevator shaft* | kyles | CC0 1.0 | https://freesound.org/people/kyles/sounds/452487/ | `ambience/spots/lift.ogg` |
| *Incoherent Talking* | Beetlemuse | CC0 1.0 | https://freesound.org/people/Beetlemuse/sounds/530220/ | `ambience/spots/murmur.ogg` (pitched down, heavily low-passed, unintelligible) |
| *distant explosion* | 1piemanpie | CC0 1.0 | https://freesound.org/people/1piemanpie/sounds/383220/ | `ambience/spots/boom.ogg` (pre-impact swell only, low-passed to a sub thud) |
| *Paper Rustle* | BenjaminNelan | CC0 1.0 | https://freesound.org/people/BenjaminNelan/sounds/353125/ | `ambience/spots/paper.ogg` |
| *Fluorescent Ballast Buzz - Room Tone* | Sauron974 | CC0 1.0 | https://freesound.org/people/Sauron974/sounds/273625/ | `ambience/spots/buzz.ogg` (short flicker slice) |
| Interface Sounds (UI click, already shipped) | Kenney | CC0 1.0 | already logged above | `sfx/sfx_click.ogg` is a darker, pitched-down, low-passed derivative of `sfx_ui.ogg` |

Existing CC0 loops and one-shots (Kenney Interface Sounds, alxl *Rain on Window Loop*, yd *Insistent*, skrjablin *The Final Battle*, rubberduck *100 CC0 SFX*, sinny *old elevator door*) are unchanged and already credited above. Rain stays quiet (0.15, and ducks further under dialogue). Rooms still crossfade in ~1.25 s and duck under dialogue. Combat SFX stay on the SFX bus so they read over the bed.

## Staff ID card print (game, added 26 Nov 2026)
| Font | Author / copyright | Licence |
|---|---|---|
| Barlow Condensed ExtraBold | The Barlow Project Authors (2017), https://github.com/jpt/barlow | OFL-1.1 |

Shipped unmodified as `game/public/assets/fonts/BarlowCondensed-ExtraBold.ttf`, with its licence text in `game/public/assets/fonts/BarlowCondensed-OFL.txt` (from https://github.com/google/fonts/tree/main/ofl/barlowcondensed). Used only for the line printed on enemy staff ID cards (`game/src/staffCard.ts`), because its Q has a tail that survives at 1x. The card face itself is drawn in code (canvas), with no image asset.

## GB-5 Flooded Archive (game, added 28 Nov 2026)
Art:
- Dez (asleep at his desk, awake, dialogue portrait) is a Blender render of Kenney *Mini Characters* `character-male-a` (CC0, already credited above), posed in `art/tools/archive13.py`, at a desk set from the Kenney *Furniture Kit* (CC0, already credited above). Renders: `art/render/archive13/`, shipped as `game/public/assets/archive13/dez_*.png`.
- The Keeper (stilts, drawer body, lanyard card, lamp on a pole) is procedural Blender geometry built in `art/tools/archive13.py`; no third-party models. Shipped as `game/public/assets/archive13/keeper_*.png`.
- The archive plate `rooms/archive13_bleed.jpg` / `archive13_code.jpg`, the graded foregrounds `fg/a13_*.png` and the drip / sheen / line loops `amb/archive13_*.png` are derived in `art/tools/archive13_post.py` (PIL) from the project's own earlier archive render (`archive_H_bleed.jpg`): clutter painted out, regraded, the pool repainted black-teal. No third-party images.

GB-5b additions (28 Nov 2026), all free/CC0, no AI art:
- `art/tools/archive13_props.py` renders three right-half props from the Kenney *Furniture Kit* (CC0, already credited above): `bookcaseClosedDoors` (the two records lockers, `fg/a13_shelf.png`), `lampSquareFloor` with a warm point light (`fg/a13_lamp.png`) and two stacked `cardboardBoxClosed` (`fg/a13_boxes.png`).
- Dez is re-rendered smaller (`art/tools/archive13.py`, Kenney *Mini Characters* `character-male-a`, CC0) with new asleep/awake poses and a warm rim light; the Keeper's geometry is fuller (still procedural, no third-party models).
- `rooms/archive13_warm.jpg` (the plate after the trade, cross-faded in by `archive.ts`) is relit from the project's own archive render in `art/tools/archive13_post.py`; no new third-party source.

Sound (all made by `art/tools/archive13_sound.py`, numpy + ffmpeg):
| File | Source | Licence |
|---|---|---|
| `ambience/archive13.ogg` | the CC0 cellar room tone by kyles (https://freesound.org/people/kyles/sounds/454170/, already shipped as `ambience/archive.ogg`), low-passed, plus a synthesized 49 Hz submerged hum and synthesized page turns played backwards | CC0 1.0 (base) + synthesized here |
| `sfx/sfx_keeper_clunk.ogg` | synthesized (stilt knock + muffled slosh) | project original |
| `sfx/sfx_dez_breath.ogg` | synthesized (filtered noise breath, looped while Dez sleeps, stops when he wakes) | project original |
| `sfx/sfx_dez_wake.ogg` | synthesized (short caught breath) | project original |
| `sfx/sfx_filed.ogg` | synthesized (soft stamp + paper slide) | project original |

Dez's voice blips are synthesized live in `game/src/voice.ts` (triangle wave), like the other speakers.

## GB-6 Keeper gaze and gantry bridge (game, added 2 Dec 2026)

All free / project-original, no AI art, no new third-party assets:

- The Keeper (drawer-tower body, sleeved arms and fingers, iron lantern head, asleep fold) is procedural Blender geometry built in `art/tools/keeper17.py`; no third-party models. Renders in `art/render/archive17/`; shipped as `game/public/assets/archive13/keeper17_body.png`, `keeper17_asleep.png`, and the yaw / shutter atlas `keeper17_heads.webp`. The GB-5 `keeper_awake` / `keeper_asleep` / `keeper_lantern` sprites were removed.
- The archive bridge (steel library gantry / rolling-ladder catwalk, grating deck, catalogue drawers, winch chains) is procedural Blender geometry built in `art/tools/bridge17.py`; no third-party models. Shipped as the lowering frames `game/public/assets/rooms/fg/a13_bridge_00.png`–`07.png`, replacing the GB-5 frames.
- Dez is still Kenney *Mini Characters* `character-male-a` (CC0, already credited above) at the Furniture Kit desk (CC0, already credited above), re-posed standing on the floor in `art/tools/archive13.py` and re-rendered with a shadow-catcher. Shipped as `dez_asleep.png` / `dez_awake.png`.
- `rooms/archive13_warm.jpg` was regenerated in `art/tools/archive13_post.py` from the project's own archive render, without the baked lamp-on-water spot.

Sound (all made by `art/tools/keeper17_sound.py`, numpy + ffmpeg; no third-party samples):
| File | Source | Licence |
|---|---|---|
| `sfx/sfx_keeper_hum.ogg` | synthesized (low tonal loop, plays while the Keeper is awake) | project original |
| `sfx/sfx_keeper_shutter.ogg` | synthesized (short metal clack, the lantern shutter) | project original |
| `sfx/sfx_drip.ogg` | synthesized (one water drip after the hum dies) | project original |

The GB-5 archive bed, clunk, Dez breath / wake and filed stamp are unchanged (see above).



## GB-11 Draft arena sound (2026-12-08)

All CC0 1.0 (public domain). Zero spend. No AI audio. The four new Freesound sources are the site's HQ MP3 previews: downloading the original WAVs needs a Freesound login (checked: `/download/` redirects to `/home/login/`). Everything was treated offline: slices, pitch, filters and a short procedural room tail (`/workspace/l24-draft/audio/make_audio_v2.py`).

| Asset | Author | License | Source | Used for |
|---|---|---|---|---|
| *Paper rustling 1* | HenKonen | CC0 1.0 | https://freesound.org/people/HenKonen/sounds/757230/ | `sfx_draft_tell` flutter, clip-tick flick, distant pages in `ambience/arena_paper.ogg` |
| *Paper Rustling 2* | HenKonen | CC0 1.0 | https://freesound.org/people/HenKonen/sounds/757220/ | `sfx_draft_tell` flutter, `sfx_draft_snap`, distant pages in the bed |
| *papierzerreiss* | opriema | CC0 1.0 | https://freesound.org/people/opriema/sounds/749744/ | `sfx_draft_tear` |
| *paper tear and crumpling* | loucardon | CC0 1.0 | https://freesound.org/people/loucardon/sounds/764824/ | `sfx_draft_tear` layer, `sfx_draft_crumple`, the paper slap in `sfx_draft_thup`, `sfx_draft_defeat` |
| *Multiple Pipe Banging Metal Hit Sound Effects* (already credited) | DanJFilms | CC0 1.0 | https://freesound.org/people/DanJFilms/sounds/687242/ | the binder-clip tick (one transient pitched up x2.1) in `sfx_draft_tell`, `_snap`, `_defeat` and the bed |
| *Paper Rustle* (already credited) | BenjaminNelan | CC0 1.0 | https://freesound.org/people/BenjaminNelan/sounds/353125/ | grain under `sfx_draft_thup`, `sfx_draft_defeat`, distant pages in the bed |

Original procedural parts, with no third-party content: the room air (filtered noise), the 46/51.5 Hz pulse, the 95 Hz thud body under the thup, and the room-tail impulse.

The arena no longer uses `ambience/arena.ogg` (JWS24 / CHallSmith) or the boom/pipe/creak/murmur spots. The files stay in the repo, still credited above. *The Final Battle* (skrjablin, CC0 1.0, https://opengameart.org/content/the-final-battle, `game/public/assets/music/tense.ogg`) is back as the Draft fight music from l30: it starts with the fight, restarts on every attempt, and fades out when the Draft falls. The paper-room bed still plays under it. No new third-party audio was added in l30.

The Draft art (`art/tools/draft24.py`) and the wide arena floor are original Blender primitives, with no third-party models or textures.

## l31 — Cabinet Walls (Draft arena), 2026-12-09

No new third-party files. Two one-shots are cut from a file already credited above:

| Asset | Author | License | Source | Shipped as |
|---|---|---|---|---|
| *old elevator door* (already credited) | sinny | CC0 1.0 | https://opengameart.org/content/old-elevator-door | `game/public/assets/sfx/sfx_drawer.ogg` (1.35–2.17 s, pitched up x1.55, high-passed: the drawer slide and its stop) and `sfx_wall_slide.ogg` (0.95–2.30 s, pitched down x0.78, low-passed: the cabinet banks' heavy slide ending on the door's thud) |

The arena cabinets (`game/public/assets/rooms/fg/arena_cabinet.png`) are cut from the project's own archive render (`rooms/archive_H.jpg`). The calmer arena plate (`rooms/arena*.jpg`) is the l24 render with most papers, the pillar, the bin and the chair painted out by `art/tools/post31_arena.py`. The staff ID card is drawn in code (IBM Plex Mono, OFL, already shipped).

## l32 — Boss music: Paranoid Truth (Draft arena), 2026-12-14

Danishpreet found *The Final Battle* cartoonish and picked option B from the l32 previews.

| Asset | Author | License | Source | Shipped as |
|---|---|---|---|---|
| *Paranoid Truth* | Tsorthan Grove | CC0 1.0 | https://opengameart.org/content/paranoid-truth | `game/public/assets/music/tense.ogg` (loop made from the 48 kHz FLAC download, resampled to 44.1 kHz) |

The shipped loop is 114.6 s, cut from 37.80 s to 152.40 s of the source (inside the track, past the ~18 s fade-in and before the fade-out from ~157 s). Both points sit in quiet tails between the low impacts. The last 3.0 s crossfade (equal-power) into 34.80–37.80 s, the audio just before the loop start. No other processing except resampling. The file keeps the name `tense.ogg`, so the `music_tense` key and the `playMusic('tense', ...)` path are unchanged.

*The Final Battle* (skrjablin, CC0) is no longer used anywhere in the game. Its file was replaced, and it is kept in the table above only as history.

## l33 — Noor's badge: card reader and card sounds, 2026-12-15

No new third-party files. Four one-shots are cut and mixed from Kenney's *Interface Sounds* (CC0 1.0, already credited above; source files on the art box in `_downloads/interface-sounds/Audio/`):

| Asset | Author | License | Source | Shipped as |
|---|---|---|---|---|
| `select_004` (first 0.17 s, 20 ms fade-out) | Kenney | CC0 1.0 | https://kenney.nl/assets/interface-sounds | `game/public/assets/sfx/sfx_reader_beep.ogg` (the reader's access beep; game level 0.4, peak about -8 dBFS) |
| `error_004` (as is, peak-normalised) | Kenney | CC0 1.0 | https://kenney.nl/assets/interface-sounds | `game/public/assets/sfx/sfx_reader_deny.ogg` (the reader refusing without the badge; level 0.4) |
| `glitch_001`, `glitch_004`, `glitch_002`, `glitch_003` (staggered 0 / 38 / 92 / 140 ms) plus a quiet `scratch_001`, high-passed at 300 Hz | Kenney | CC0 1.0 | https://kenney.nl/assets/interface-sounds | `game/public/assets/sfx/sfx_card_crackle.ogg` (0.16 s; the card faulting under Revoke; level 0.6, peak about -6 dBFS) |
| `scratch_002` (0.14 s, fade-out) | Kenney | CC0 1.0 | https://kenney.nl/assets/interface-sounds | `game/public/assets/sfx/sfx_card_scratch.ogg` (a combo hit scratching a card, and the badge swipe; level 0.3) |

The files were mixed with ffmpeg (mono, 44.1 kHz, peak-normalised to -1 dBFS, Vorbis q4); the in-game levels are the one-shot levels in `src/sfx.ts`, chosen so the peaks sit with the other one-shots (-3 to -8 dBFS). The reader plate, the door shutter, the badge and the card marks are drawn in code (canvas), with no asset files. No AI-generated images, video or audio.

## l33c — ENTER finisher sounds, 2026-12-15

No new third-party files. Two one-shots are cut and mixed from Kenney's *Interface Sounds* (CC0 1.0, already credited above; source files on the art box in `_downloads/interface-sounds/Audio/`):

| Asset | Author | License | Source | Shipped as |
|---|---|---|---|---|
| `drop_002` (resampled to 0.78x, 0.24 s, high-passed at 70 Hz) mixed with `switch_004` (first 0.12 s, delayed 6 ms) | Kenney | CC0 1.0 | https://kenney.nl/assets/interface-sounds | `game/public/assets/sfx/sfx_card_punch.ogg` (the finisher punching a card; level 0.5, peak about -7 dBFS in game) |
| `select_006` (first 0.11 s, 50 ms fade-out) | Kenney | CC0 1.0 | https://kenney.nl/assets/interface-sounds | `game/public/assets/sfx/sfx_combo_ready.ogg` (the soft tick when the finisher window opens; level 0.2) |

Mixed with ffmpeg (mono, 44.1 kHz, peak at -1 dBFS, Vorbis q4). The slot and the paper chips are drawn in code.

## l33d — Noor finisher pose, 2026-12-15

No new third-party files. `game/public/assets/sprites12/noor_finisher.png/.json` is a new original Blender (Cycles) render of the existing Kenney CC0 Mini Characters rig (already credited above for the art-v12 attack set), made with `art/tools/noor12.py` (`PLAN['finisher']`) and packed with `art/tools/pack14.py`. No AI-generated imagery, video or audio. The card changes are drawn in code.

## l33e — finisher N/S rows re-rendered, 2026-12-16

No new third-party files. The N and S rows of `game/public/assets/sprites12/noor_finisher.png` were re-rendered with the same original Blender (Cycles) setup on the Kenney CC0 Mini Characters rig (credited above); `art/tools/noor12.py` gained an N/S arm offset for the finisher. No AI-generated imagery, video or audio.

## Mailroom M0 (Level 2, Floor 1) — 2026-12-16

| Asset | Author | License | Source | Shipped as |
|---|---|---|---|---|
| `cardboardBoxClosed.glb` (rendered into the Dead Letter Office plate, on Noor's desk) | Kenney | CC0 1.0 | Furniture Kit 2.0, `_downloads/furniture-kit/License.txt` (credited above) | `game/public/assets/mailroom/deadletter_*.jpg` |
| Mini Characters 1.0 rig (Noor's new E/W frames, from the v2 preview's Blender side renders) | Kenney | CC0 1.0 | credited above | E and W rows of `game/public/assets/sprites/noor_idle.png` / `noor_walk.png` (+ `_wire`) |

Everything else on this floor is original: the room plates, Reply-All / copy / Unread Badge / belt-rider sprites are Blender 4.2 (Cycles) renders of primitives built in `art/tools/mailroom/*.py` (from the approved preview's scripts); the wall lettering, cubby letters A–P, signs and cards are drawn in code or in post with fonts already shipped in the repo (Barlow Condensed ExtraBold, SIL OFL 1.1, commercial OK, licence at `game/public/assets/fonts/BarlowCondensed-OFL.txt`; IBM Plex Mono and JetBrains Mono, OFL 1.1); the four ambience beds (`game/public/assets/ambience/{stairwell,sorting,deadletter,outbox}.ogg`) and six one-shots (`game/public/assets/mailroom/mr_*.ogg`) are synthesised in numpy by `art/tools/mailroom/mailroom_sound.py` and encoded with ffmpeg (Vorbis). Nothing was downloaded for this milestone. No AI-generated imagery, video or audio.

## Mailroom M1 — 2026-12-16

No new third-party files. The Stairwell and Dead Letter Office plates were re-rendered in Blender 4.2 (Cycles) from primitives in art/tools/mailroom/rooms3.py. Noor's rounded side frames were re-rendered on the same Kenney CC0 Mini Characters rig (art/tools/mailroom/noor_side.py). The Inbox boss preview stills use the same pipeline and are not shipped. No AI-generated art or audio.

## The Inbox boss — 2026-12-16

No new third-party files. The Inbox plates (full and emptied) are Blender 4.2 (Cycles) renders of primitives built in art/tools/mailroom/inbox.py, graded by post_mailroom.py. The minions and the kept envelope reuse the floor's own original sprites (mr_copy, mr_rider) at smaller sizes, with a red tab drawn in code. The room's bed reuses the original synthesised Dead Letter Office bed. No AI-generated assets.

## Inbox boss weak-spot fixes — 2026-12-22
No new third-party files. The rebuilt feed chute is a Blender 4.2 (Cycles) render of primitives in art/tools/mailroom/inbox.py. The minion sheets (ib_stack, ib_env) are Blender renders from art/tools/inbox/minions.py. Noor's reading pose (noor_read.png) is a Blender render on the Kenney CC0 Mini Characters rig (art/tools/inbox/noor_read.py). The Inbox bed (ambience/inbox.ogg) and the reading sound (mailroom/ib_read.ogg) are synthesised in numpy (art/tools/inbox/inbox_sound.py); no samples. No AI-generated assets.
