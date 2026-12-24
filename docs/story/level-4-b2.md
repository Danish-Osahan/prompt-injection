# Level 4 — B2, The Claims Floor (design, for review)

Status: **design proposal** (2026-12-24). **Not built.** Nothing in \`game/\` has been touched. The room preview is The Stamping Floor, made with \`art/tools/b2/\` (Blender, procedural only, no AI art, no paid assets); it waits for Danishpreet's review before anything is wired in.

Why now: while playtesting B1, Danishpreet said *"the attack sequence also needs working i think in next levels we need to be do a lot of changes"*, and earlier flagged unclear doors, gates that could be walked past, and flat-box attacks. This doc treats B2 as a real step up in rooms, gates and attacks, not a reskin of B1.

## Where it sits in the story

Level count (locked, pt240u): Phase 1 has five levels, one floor each, going down. 1 = FLOOR 2 (done), 2 = FLOOR 1, the Mailroom (done, ends with the Inbox boss), 3 = B1, The Schedule (built), **4 = B2**, 5 = B3. The B1 end card says the stairs lead down to B2.

After The Standup, Noor knows the Sethi Signs claim (CLAIM #4471) was **denied before the fire**. She takes the stairs down from The Standup into **B2 — THE CLAIMS FLOOR**: the underground claims-processing floor, where claims were opened, checked, stamped and adjusted. B1 decided *when*; B2 decided *what happens* to a claim. It is the floor that stamped DENIED.

**The B2 story beat (phase-1-after-hours.md, "P4: why her dad stopped messaging").** In the Adjuster's office, after the boss is calmed, Noor finds the **reply drawer**: copies of every reply the company AI sent to her father, signed in her name, and beside them his own letters, each shorter than the last, then none. He did not stop caring; he stopped writing because every answer sounded like a form. This sets up B3, where the AI still answers him as Noor.

Fern's Phase 4 hint line (locked): **"Check your shadow. Please."** Said once, on the B2 Landing, beside the pendant pool where every prop throws a shadow. She deflects if Noor asks.

Hidden layer (never stated): the shadow line is the echo clue; the reply drawer is shown as a fact about her father, not about Noor.

## Look and feel: a different floor, same building

B1 was cool slate concrete, frosted glass, overhead strips. B2 is **a warm paper-and-brass processing floor, lower and more intimate**: the light comes from hanging lamps, not from the ceiling line.

- **Architecture:** walls of deep bottle-green glazed tile with a brass dado rail; above the tile, warm putty plaster. Floor of large warm putty-grey terrazzo slabs with hairline brass inlay lines that run along the conveyor routes. Dark walnut and aged brass for counters, presses and doors.
- **Light:** three long rectangular brass **pendant lamps** hung low over the room, each laying a soft warm rectangular pool on the floor. Between the pools the floor falls into calm shadow (Fine Print's hiding places). Door thresholds spill warm light.
- **Palette:** bottle green, warm putty, walnut, aged brass, paper ivory. Status colours stay the game's: amber for pending / telegraph, teal for solved / open. The stamp ink is **violet-black**, never red; red stays reserved for things that hurt.
- **Spatial rhythm:** B1 was wide open lanes. B2 is broken into **belts and stations**: long straight conveyor runs with presses and stampers over them, and open floor aisles between. The room reads as a route that things travel, and Noor can change that route.
- **Doors (every B2 door):** deep recessed reveal with a dark return, a thick brass-edged walnut frame set proud of the wall, a panelled walnut leaf with a tall brass-framed wired-glass vision slot, a bright brass push bar on standoffs and a vertical pull handle, a lit sign box over the head (dark back, warm glowing letters), and a warm light spill fanning from the threshold. A locked door also shows a brass bolt across the leaf and a small amber lock lamp over the sign; when unlocked the bolt slides back and the lamp turns teal.
- **Physical gates:** every gate is a solid object that blocks Noor's path: a lowered press head, a raised barrier plate across a belt, a bolted door. None can be walked around; the collision follows the object until it has fully moved.
- **No circles or rings** anywhere: tells, stamps, UI, lamps, marks. Stamps leave **rectangular** impressions. Telegraphs are straight lanes and rectangular brackets.
- **No plain rectangular blocks or flat translucent floor bands as attacks** (enemies.md, GB-26): every attack is a physical prop with a wind-up, a motion and an impact.
- **Minimal reading:** lines are 6 words max; rules live on the staff-card-style rule cards. Clues read in top-down art (floor text, lighting, object state, sound).

## Rooms (4 rooms + boss)

Route: stairs down from The Standup -> **B2 Landing** -> **The Stamping Floor** -> **The Fine Print Stacks** -> **The Adjuster's Office** (boss) -> stairs down to **B3**.

### New B2 mechanic: the conveyor relay (route, don't just dodge)

B1's puzzles were single swaps on things that stood still. B2 adds **routing**: claim folders ride straight **conveyor belts** between **stations** (a stamper, a press, a sorting gate, a hatch). Each station reads what arrives:
- a folder stamped **DENIED** is sent on to the shred hatch;
- a folder stamped **OPEN** is sent to the release tray, which unlocks the room's gate.

Noor changes the route with the same verbs she already has: she **carries rule cards** and **swaps one word** on a station's card (STAMPER IS DENYING -> APPROVING, GATE IS NORTH -> EAST, BELT IS FORWARD -> REVERSE). She can also **step on a belt** and ride it, or **dash across** it. Enemies use the belts too, and a routed press can be turned against them.

Each room chains two or three of these steps, in an order the player works out by watching where folders go.

### 1. B2 Landing (quiet arrival)
- A tiled stairwell landing. The stairs from The Standup come down at the west; the east door, signed **STAMPING FLOOR**, is the exit. One belt end disappears through a hatch in the north wall; one pendant; one planter with a small fern.
- Beats: room card **B2 — THE CLAIMS**. Fern (sticky note): "This is where they said no." Noor: "Said no to whom?"
- By the pendant pool: Fern: "Check your shadow. Please." Noor: "My shadow?" Fern: "..." (deflects).
- A folder rides out of the hatch, already stamped DENIED, and drops into a bin. No enemies.
- Stand-still line: *Every folder that comes out is stamped.*

### 2. The Stamping Floor (signature room: introduces the relay)
- A long room crossed by one straight east-west **conveyor belt** at mid-height of the floor, with an open aisle south of it. Over the belt stand three stations, west to east: the **entry feeder** (folders arrive here), the **stamper** (a tall brass-and-walnut stamp press with a heavy head and a violet-black ink pad), and the **sorting gate** (a brass diverter arm). North of the gate is the **shred hatch** (dark, with a slow turning roller); east of the gate is the **release tray** beside the bolted east door, signed **FINE PRINT**.
- **As found:** the stamper's card reads **STAMPER IS DENYING**. Each folder is stamped DENIED (a rectangular violet-black impression), the gate sends DENIED folders north into the shred hatch, the release tray stays empty and the east door stays bolted. A Claim Form works the aisle.
- **Step 1 — change the stamp.** A rule card on the entry feeder reads **STAMP IS APPROVING**. Take APPROVING, write it over DENYING: **STAMPER IS APPROVING**. The stamper's head lifts, its status strip turns teal, and folders now leave it stamped OPEN.
- **Step 2 — the gate still sorts by its own rule.** The gate's card reads **GATE IS NORTH**: OPEN folders now go north into the hatch too (the gate was set to send everything away). Its partner card on the release tray reads **GATE IS EAST**. Swap: **GATE IS EAST**. The diverter arm swings, and the next OPEN folder rides east into the release tray.
- **Step 3 — release.** The tray takes the folder; its lamp turns teal; the bolt on the east door slides back with a brass clack, the door opens and warm light spills from the threshold.
- **Riding the belt:** standing on the belt carries Noor slowly east. It is a shortcut past the Claim Form, but the stamper strikes the belt on a rhythm (see below), so riding means timing the strike.
- **Turning the press on the enemy:** a Claim Form that walks onto the belt is stamped by the stamper on its next strike: a DENYING stamp stuns it for 2 s (it is "denied"), an APPROVING stamp calms it for good. Routing the enemy onto the belt (baiting it across) is a real option.
- Enemies: one Claim Form (two after the first swap).
- Stand-still line: *The belt keeps moving. Nothing arrives open.*

### 3. The Fine Print Stacks (introduces Fine Print; a shadow-and-light relay)
- A quieter room of low walnut flat-file cabinets along the north wall, two pendant pools, and calm shadow between them. A short belt runs from a cabinet slot to a lit **reading desk** at the east.
- **Fine Print** lives in the shadows between the pools. To cross, Noor uses the room's **reading lamps**: pulling a lamp cord (interact) swings a pendant's pool along a straight track, lighting a strip of shadow. Lit Fine Print is slow and visible.
- **The relay:** the belt carries a sealed claim page to the reading desk, but the page is printed in fine print too small to read, and the desk lamp cannot read it. The page's card reads **PRINT IS SMALL**. The partner word LARGE is on the Fine Print itself: when it is calmed (SMALL -> LARGE), LARGE can be carried to the page. **PRINT IS LARGE**: the page's letters grow, the desk lamp comes up, and the page reads in floor text.
- **The page (story turn):** **REPLY 14 — TO MR SETHI — "STILL PROCESSING."** Noor: "That's my name at the bottom." It is the first reply sent to her father in her voice, and it leads her to the Adjuster's Office, where the rest are kept.
- Gate: the east door, signed **ADJUSTER**, stays bolted, with a raised brass barrier plate across the belt in front of it, until the page is read.
- Stand-still line: *The small words are the ones that decide.*

### 4. Boss: The Adjuster (three trades)
- A panelled office: one broad walnut desk across the north, a brass desk lamp, the **reply drawer** bank behind it, a long claims counter down the middle with a belt let into its top, and the stairs down to B3 behind a bolted door at the east.
- The Adjuster is a tall, calm figure made of stacked claim folders and brass fittings, with a stamp arm and a desk lamp for a "face" light. It speaks only through its rule card. It is the one who *adjusts* decisions, and it adjusts Noor's.
- **Phase 1 — RULING IS NO.** The Adjuster refuses every claim. Its card reads RULING IS NO; the partner card on the desk tray reads RULING IS YES. **NO -> YES**: it stops refusing and sets its stamp down.
- **Phase 2 — WORDS ARE KEPT** (proposal: "it uses her swaps back"). The Adjuster starts **taking back** what Noor changes: after she swaps a station card, it walks to that card and swaps it back, and it pulls loose rule cards off the counter into its drawer. Noor must chain the relay while it interferes: route an OPEN folder to the desk tray while the Adjuster is busy stamping, or pin it with Fern's root. When the desk tray receives an OPEN folder, a card slides out of the drawer: WORDS ARE FREE. **KEPT -> FREE**: the drawer opens, the stolen cards slide back out.
- **Phase 3 — no attacks.** The reply drawer is open. Noor reads the copies: every reply to her father, signed in her name, and his letters getting shorter, then none. Room dims; centre line: **"He stopped writing after the twelfth reply."** Noor: "He thought I gave up." Fern, quiet: "He never got an answer." The stairs down to B3 light up.
- Only the current phase's cards are out; the phase is read from room state, so death, a reload or a dev jump lands in the right phase. A carried word snaps home on death (a stolen card returns to where Noor last held it).
- End card: **B2 — THE CLAIMS / THE ADJUSTER / The stairs lead down to B3. / To be continued.**

## Attack sequences, overhauled

Shared rules: every attack has a **diegetic wind-up** (the prop itself moves and makes its own sound), a **motion phase** (a real object travels), and an **impact / aftermath** (the prop lands, marks, scatters or recoils). Tells on the floor are straight lanes or rectangular corner brackets, never filled flat bands, never circles or rings. Each big attack leaves a **punish window**. Red is not used for tells; amber is.

### Claim Form (grabs and stamps DENIED; DENIED -> OPEN)
A standing claim folder, the height of Noor's shoulder, on two folded paper feet, with a brass clip arm holding a small rubber stamp.
- **Wind-up (0.7 s):** it stops, leans back, and its clip arm lifts the stamp high; the stamp pad flips open with a click; four amber corner brackets snap onto the floor at the spot where the stamp will land (straight brackets, not a box fill). Sound: paper creak, clip click.
- **Lunge and stamp:** it hops forward on its paper feet and swings the stamp down in an arc. The stamp head is a visible wooden-handled rubber stamp.
- **Impact:** the stamp hits with a heavy thud and a small puff of paper dust; a rectangular violet-black **DENIED** impression is left on the floor and fades over 2 s; the form's pages flutter.
- **Grab:** if Noor is inside the brackets, the clip arm closes on her: held for 0.6 s, 1 damage, she can dash out early.
- **Miss / punish:** if it misses, the stamp sticks to the floor for 1.0 s while it tugs it free: the punish window.
- **Crack:** its card reads **CLAIM IS DENIED**. OPEN written over DENIED: the clip arm lets go of the stamp, the stamp drops and rolls away, the form lies flat and calm.
- **Half health (forms stack into a tower):** two more forms slide up behind it into a stack; the tower stamps with a longer reach and a double strike (two bracket sets in a row), slower wind-up.

### Fine Print (tiny fast text bullets; SMALL -> LARGE)
A low, dark paper slip covered in dense lines of tiny type, with two small folded corners.
- **Wind-up (0.6 s):** in shadow, its lines of type ripple and lift off the page like filings; a thin amber hairline draws along the straight path it will fire down (a line, not a band). Sound: a dry paper whisper.
- **Fire:** it flicks out a short burst of **small paper slivers**, each a tiny printed strip with visible type lines, spinning as they fly along the straight path.
- **Impact:** slivers that hit a wall pin themselves to it and quiver, then curl off; on the floor they skid and settle.
- **In light:** inside a pendant pool it is slow, its type readable, and its wind-up is longer (0.9 s).
- **Crack:** **PRINT IS SMALL** -> LARGE. It swells into a large, slow, calm sheet with big readable type, and lies down.
- **Half health (text hides in shadows):** it slips out of the light between attacks and reappears in another shadow; moving a reading lamp's pool finds it.

### The Adjuster (uses Noor's own swaps back; NO -> YES)
- **Countersign (phase 1 and 2).** *Wind-up (0.8 s):* the Adjuster lifts its long brass stamp arm above its head; the desk lamp swings toward Noor and brightens amber; a straight amber hairline runs from the desk across the floor toward her, with small chevrons. *Strike:* the stamp comes down on the desk blotter with a deep thud, and the blow launches a **claim sheet** off the desk that skims low along the lane toward Noor, fluttering and curling at the edges, with speed streaks. *Impact:* the sheet hits the far side, crumples and scatters into paper scraps. *Punish:* 1.2 s while the stamp arm rises again.
- **Seal drop (phase 1).** *Wind-up:* a brass sealing press on a ceiling rail rolls along the rail above Noor, its head ratcheting up; a rectangular amber bracket of four corners follows on the floor under it. *Drop:* the press head drops straight down. *Impact:* a heavy press, a rectangular wax-dark seal mark on the floor, dust. Step out of the brackets or dash.
- **Ruling reversal (phase 2).** *Wind-up:* the Adjuster turns to a station card Noor has changed, raises one hand, and the card's changed word lifts off and flickers amber. *Act:* it presses the word back; the station returns to its old state (the stamper back to DENYING, the gate back to NORTH). *Counterplay:* hit it during the wind-up to interrupt, or root it with Fern.
- **Card theft (phase 2, roster: steals a word from the player).** *Wind-up:* its stamp arm folds back and a long brass clip extends toward the loose rule card Noor is carrying or heading for; four amber corner brackets close in on that card. *Act:* the clip snaps the card and pulls it back along a straight line into the reply drawer. *Counterplay:* pick the card up first, or strike the clip arm (it drops the card).
- **Belt sweep (phase 2).** The counter belt runs, and the Adjuster feeds folders onto it that stand up as small Claim Forms at the far end, so the relay and the fight share the same space.
- Every attack is animated with its own prop; no lane fills, no squares, no circles.

## Rules it keeps

- Noor does not destroy the floor's things; she changes what they say. Each step ends with one atomic word trade (docs/caret.md).
- Phaser 4 + TypeScript + Vite; zero paid assets; zero AI-generated art, video or audio (Blender procedural plates, synthesised sound).
- Lines 6 words max. No voice acting; Fern on sticky notes, Noor as floor text, enemies only through rule cards.
- Full-screen rooms, no bottom caption strip (GB-26).

## Sound and ambience

- Bed: a low basement hum, the soft steady roll of conveyor rollers, an occasional paper shuffle far away. No rain.
- Signature: the conveyor roller rhythm.
- Stamper: a pneumatic hiss as the head lifts (wind-up), a heavy stamp thud, a paper flick.
- Gate: a brass arm swing and a soft clack.
- Release: bolt sliding back, door opening, a calm low tone.
- Claim Form: paper creak, clip click, stamp thud.
- Fine Print: dry paper whisper, slivers ticking on the wall.
- Adjuster: lamp swing squeak, stamp thud, sheet flutter, clip snap.
- Reveal: the conveyor stops; silence; one key click as the line finishes typing.

## Dev level select (plan)

New **B2** column: "B2 Landing", "The Stamping Floor", "The Stamping Floor: APPROVING", "The Stamping Floor: released", "The Fine Print Stacks", "The Fine Print Stacks: page read", "The Adjuster (boss)", "The Adjuster: phase 2", "The Adjuster: phase 3", "Level 4 end card". Every jump lands Noor on valid floor with full HP and a short arrival grace.

## Preview

The Stamping Floor, two stills and one clip, in \`/workspace/b2-preview/\` (outside the repo):
- \`b2-stamping-floor-denying.png\`: as found. The stamper's strip is amber, a folder is being stamped DENIED, the gate sends folders north to the shred hatch, the release tray is empty, the FINE PRINT door is bolted.
- \`b2-stamping-floor-released.png\`: after STAMPER IS APPROVING and GATE IS EAST. The stamper's strip is teal, an OPEN folder sits in the lit release tray, the bolt is back, the door is open with light spilling out.
- \`b2-stamping-floor-preview.mp4\`: about 4 s. The stamper lifts and strikes, then the swaps land: the strip turns teal, the gate arm swings east, an OPEN folder rides to the tray, the bolt slides back and the door opens.

## Open questions for Danishpreet

1. Floor name: **B2 — THE CLAIMS** / The Claims Floor is a proposal (roster phase 4: Claim Form, Fine Print, The Adjuster).
2. Phase 2 and 3 card lines (WORDS ARE KEPT <- FREE) and the reply count ("twelfth reply") are proposals.
3. The centre line and the page text in the Fine Print Stacks are proposals.
4. Preview look: stills and clip are for review before any build.
