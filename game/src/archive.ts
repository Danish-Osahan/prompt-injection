// GB-5: the Flooded Archive. Records come here when nobody reads them.
//
// One idea on top of the corridor's: cards give words too, and a swap between two people is a trade.
//   F near Dez's desk sends the Caret into his card (DEZ IS ASLEEP). Left/right select, E (hold) takes ASLEEP;
//   the Caret comes home carrying it. Near the water the Keeper's shut card shows the open-line sign (print
//   readable under a grey wash, a pale cyan edge): only then will it take the word. F sends the Caret, word and
//   all, into KEEPER IS AWAKE; left/right to AWAKE, F writes ASLEEP. AWAKE goes back to Dez: DEZ IS AWAKE.
//   The Keeper's shutter clacks shut and its head bows; after a beat of silence Dez wakes and lowers the bridge.
// Shut lines still bounce (the corridor rule): F with a word and no sign showing sends the Caret at the card,
// it bounces off, and the word goes home to Dez.
// GB-6: the Keeper is the last reader, an old lamp grown a body of filing drawers. Its lamp-face is its eye: the beam
// always points where the head faces. The head drifts when idle, turns slowly (about 2.4 s) toward noise and movement
// (Noor stepping onto the shore, or moving in the open where it can see), and holds on her once it notices. About a
// second in its light files Noor: a soft fade back to the doorway, no damage, any carried word goes home.
// The doorway column and the shadow behind Dez's desk are always dark.
// Soft-lock safety: the plates only ever change in one atomic trade; a carried word is a view state (Dez's slot
// shows a blank) that snaps home on recall, bounce, filing or leaving; input during the Caret's flight is held.
import Phaser from 'phaser';
import type { GameScene } from './game';
import { StaffCard, STAFF_RECORDS, CARD_H } from './staffCard';
import { A13 } from './archive13art';
import { sfx, getMasterVolume } from './sfx';
import { writeSave, logSwap } from './save';
import { InteractChip } from './ui/InteractChip';
import { K17 } from './keeper17art';
import { hushAmbience } from './ambience';

export const A13_POS = {
  dez: { x: 300, y: 390 },        // desk front centre on the floor (sprite anchor)
  keeper: { x: 676, y: 612 },     // the Keeper's feet at the waterline
  door: { x: 100, y: 420 },       // where filing puts Noor back
};
const KS = 0.92;                   // the Keeper at 0.92 of its render: the hooked tower stands about 2.5x Noor's height
const DEZ_REACH = 165;             // F sends the Caret into Dez's card from this close (to the card)
const KEEPER_REACH = 320;          // a carried word opens the Keeper's line from this close (to the card)
const TAKE_HOLD = 0.4;
const LIGHT_FILE = 0.7;            // GB-9: seconds in the lamp's light before Noor is filed (was 1.0); the slit narrows and the hum climbs as it focuses
const TELEGRAPH = 0.5;             // GB-9: seconds of head turn before the light on her starts to count
const DRAWERS = { x: 690, y: 425 };  // GB-9: where lifted file-card fragments drift (the Keeper's drawer stack)
const HALF = 0.17;                 // the beam's half-width (radians); Noor is lit inside 0.85 of it
const RANGE = 560;                 // how far the beam reaches (px from the lamp-face)
const HEAR = 600;                  // movement within this range (and in sight) or on the shore draws its head
const SEE = 50;                    // degrees either side of its gaze it can see movement
const SHORE_X = 405;               // stepping past this onto the shore strip is always heard
const TURN_MAX = 2.0, TURN_MIN = 1.2;   // GB-9: a big turn takes about 2 s (smoothstep; was 2.6), small ones 1.2 s: the head always moves first and never snaps
const HOLD_RATE = 46;              // deg/s it can follow Noor once it holds on her
const LOSE_T = 1.2;                // seconds out of sight (in the dark / out of range) before it lets go
const FLOOR = { x0: 60, x1: 860, y0: 180, y1: 700 };   // where the beam can land (land and water)
const FAR_X = 150;                 // the light dies out before the doorway column (x < 160 is always dark)
const H17 = K17.heads;
const SLEEP_DY = -30;               // the folded Keeper sits a little up the water so it fills the space under the bridge without touching it
const PSI_MAX: number = H17.psiMin + (H17.n - 1) * H17.psiStep;
type GazeMode = 'drift' | 'turn' | 'hold' | 'linger' | 'sleep' | 'asleep';
const DESK = { x0: 238, y0: 344, x1: 362, y1: 392 };   // Dez's desk on screen (the shadow it throws from the lamp)
const SLOT = 2;
const CH = CARD_H * 1.35;           // the archive's cards are 1.35x (84 x 57 px) so the line reads at 1x

type Frag = { sx: number; sy: number; tx: number; ty: number; t: number; delay: number; dur: number; arc: number; rot: number; vr: number; w: number; h: number; c: number; toDrawer: boolean };
type Phase = 'idle' | 'toDez' | 'inDez' | 'home' | 'carry' | 'toKeeper' | 'inKeeper' | 'bounce' | 'done';

export class ArchiveRoom {
  phase: Phase = 'idle';
  carried: string | null = null;           // the word riding on the Caret (view state; plates are unchanged)
  holdBridge = false;
  private dezRig: Phaser.GameObjects.Container;
  private keeperRig: Phaser.GameObjects.Container;
  private dez: Phaser.GameObjects.Image;
  private keeper: Phaser.GameObjects.Image;          // the awake body + neck
  private headA: Phaser.GameObjects.Image;           // the lantern head: the pose at or below the current yaw...
  private headB: Phaser.GameObjects.Image;           // ...and the next pose, blended in by the fraction (smooth turn)
  private keeperSleep: Phaser.GameObjects.Image;     // the folded, asleep Keeper
  private slitGlow: Phaser.GameObjects.Graphics;
  private beam: Phaser.GameObjects.Graphics;
  private beamMaskG: Phaser.GameObjects.Graphics;
  private waterLine: Phaser.GameObjects.Graphics;
  private warm?: Phaser.GameObjects.Image;   // the relit plate (cross-faded in after the trade)
  private lampGlow: Phaser.GameObjects.Graphics;
  private fragG: Phaser.GameObjects.Graphics;      // GB-9: file-card fragments lifting off Noor toward the Keeper's drawers
  private drawerG: Phaser.GameObjects.Graphics;    // the drawer light that takes them in
  private frags: Frag[] = [];
  private fragAcc = 0;
  private drawerPulse = 0;
  private focusK = 0;                              // 0..1: how far the lamp has focused on Noor (drives the slit, the hum, the fragments)
  private chip: InteractChip;
  private wordChip: Phaser.GameObjects.Container;
  private wordChipText: Phaser.GameObjects.Text;
  dezCard: StaffCard;
  keeperCard: StaffCard;
  private keyF?: Phaser.Input.Keyboard.Key;
  private keyL?: Phaser.Input.Keyboard.Key;
  private keyR?: Phaser.Input.Keyboard.Key;
  private keyQ?: Phaser.Input.Keyboard.Key;
  private sel = 0;
  private takeT = 0;
  private landedAt = -9;
  private recallQueued = false;
  private psi = 20;                          // head yaw, degrees (0 faces the camera, +90 screen-left)
  private gazeMode: GazeMode = 'drift';
  private driftT = 0;
  private turnFrom = 0; private turnT = 0; private turnDur = 2.4;
  private noise = { x: 0, y: 0 };
  private lostT = 0; private lingerT = 0; private blendT = 0; private blendFrom = 0;
  private beamK = 1;                         // 1 = full beam; the sleep narrows it to 0
  private sleepT = -1;
  private prevNoor = { x: 0, y: 0 }; private noorSpeed = 0;
  private hum?: Phaser.Sound.BaseSound;
  noticedN = 0;
  private lightT = 0;
  private graceT = 0;
  private filing = false;
  frozen: number | null = null;              // test hook: a fixed head yaw (degrees), or null to let it look around
  private breath?: Phaser.Sound.BaseSound;
  private wrongSaidAt = -9;
  filedN = 0;
  bounces = 0;
  tradedAt = -1;

  constructor(private s: GameScene) {
    const P = A13_POS;
    // Dez at his desk: the desk and Dez are one render (asleep / awake), his card hangs off the desk's front lip
    this.dezRig = s.add.container(P.dez.x, P.dez.y).setDepth(P.dez.y);
    const da = A13.dez_asleep;
    this.dez = s.add.image(0, 0, 'a13_dez_asleep').setOrigin(da.desk_front[0] / da.w, da.desk_front[1] / da.h).setScale(0.5);
    this.dezRig.add(this.dez);
    STAFF_RECORDS.a_dez.anchor = { x: -30, y: -51.6 + CH };   // hung over the desk's front lip, left of Dez
    this.dezCard = new StaffCard(s, this.dezRig, STAFF_RECORDS.a_dez, 'card_a_dez');
    this.dezCard.setAwake(false);
    // The Keeper (GB-6): heron legs in the water, a hooked tower of filing drawers, a neck of index-tab blocks and a
    // shuttered iron lantern for a face. The body is one render; the head is drawn on top from a yaw atlas.
    this.keeperRig = s.add.container(P.keeper.x, P.keeper.y).setDepth(P.keeper.y);
    const kb17 = K17.body, ksl = K17.asleep;
    this.keeper = s.add.image(0, 0, 'a13_k17_body').setOrigin(kb17.foot[0] / kb17.w, kb17.foot[1] / kb17.h).setScale(0.5 * KS);
    const tex = s.textures.get('a13_k17_heads');
    if (!tex.has('h0')) for (let i = 0; i < H17.n + 4; i++) tex.add('h' + i, 0, (i % H17.cols) * H17.fw * 2, Math.floor(i / H17.cols) * H17.fh * 2, H17.fw * 2, H17.fh * 2);
    this.headA = s.add.image(H17.origin[0] * KS, H17.origin[1] * KS, 'a13_k17_heads', 'h0').setOrigin(0).setScale(0.5 * KS);
    this.headB = s.add.image(H17.origin[0] * KS, H17.origin[1] * KS, 'a13_k17_heads', 'h1').setOrigin(0).setScale(0.5 * KS).setAlpha(0);
    this.keeperSleep = s.add.image(0, 0, 'a13_k17_asleep').setOrigin(ksl.foot[0] / ksl.w, ksl.foot[1] / ksl.h).setScale(0.5 * KS).setAlpha(0);
    this.keeperRig.add([this.keeper, this.headA, this.headB, this.keeperSleep]);
    STAFF_RECORDS.a_keeper.anchor = { x: (kb17.card[0] - kb17.foot[0]) * KS, y: (kb17.card[1] - kb17.foot[1]) * KS + CH };
    STAFF_RECORDS.a_keeper.tilt = 0;
    this.keeperCard = new StaffCard(s, this.keeperRig, STAFF_RECORDS.a_keeper, 'card_a_keeper');
    this.waterLine = s.add.graphics().setDepth(P.keeper.y + 1);
    this.slitGlow = s.add.graphics().setDepth(P.keeper.y + 2).setBlendMode(Phaser.BlendModes.ADD);
    // the lamp's light (additive), on the floor and the water; it never reaches the doorway column
    this.beam = s.add.graphics().setDepth(-990).setBlendMode(Phaser.BlendModes.ADD);
    this.beamMaskG = s.make.graphics({}, false); this.beamMaskG.fillStyle(0xffffff, 1).fillRect(FAR_X, FLOOR.y0, FLOOR.x1 - FAR_X, FLOOR.y1 - FLOOR.y0);
    this.beam.setMask(this.beamMaskG.createGeometryMask());
    this.lampGlow = s.add.graphics().setDepth(P.keeper.y - 2).setBlendMode(Phaser.BlendModes.ADD);
    this.fragG = s.add.graphics().setDepth(3300); this.drawerG = s.add.graphics().setDepth(P.keeper.y + 3).setBlendMode(Phaser.BlendModes.ADD);
    this.warm = s.bg.warm;   // art plate 'warm': Dez's lamp up, the Keeper's lamp on the water, the left floor lit
    this.chip = new InteractChip(s, 9004);
    // the word riding on the Caret: a torn slip of card with the word printed on it
    this.wordChip = s.add.container(0, 0).setDepth(3610).setVisible(false);
    const slip = s.add.graphics(); slip.fillStyle(0x0a0e14, 0.5).fillRect(-26, -7, 54, 17); slip.fillStyle(0xe8e0cc, 1).fillRect(-27, -9, 54, 17); slip.lineStyle(1, 0x3a3226, 1).strokeRect(-27, -9, 54, 17);
    this.wordChipText = s.add.text(0, -1, '', { fontFamily: '"Barlow Condensed", "Arial Narrow", sans-serif', fontSize: '13px', fontStyle: '800', color: '#12161f' }).setOrigin(0.5);
    this.wordChip.add([slip, this.wordChipText]);
    s.objs.push(this.dezRig, this.keeperRig, this.waterLine, this.slitGlow, this.fragG, this.drawerG, this.beam, this.beamMaskG, this.lampGlow, this.chip.root, this.wordChip);
    this.prevNoor = { x: s.x, y: s.y };
    s.dyn.a13desk = { x: DESK.x0 + 2, y: 356, w: DESK.x1 - DESK.x0 - 4, h: 34 };
    const kb = s.input.keyboard;
    if (kb) { this.keyF = kb.addKey('F'); this.keyL = kb.addKey('LEFT'); this.keyR = kb.addKey('RIGHT'); this.keyQ = kb.addKey('Q'); }
    if (this.traded()) this.setTradedLook(true);
    else { this.startBreath(); this.startHum(); }
    this.refreshCards();
    this.update(0);
  }

  destroy() {
    try { this.breath?.stop(); this.breath?.destroy(); } catch { /* */ } this.breath = undefined;
    try { this.hum?.stop(); this.hum?.destroy(); } catch { /* */ } this.hum = undefined;
  }

  // ------------------------------------------------------------------ state
  private w(id: string) { return this.s.plateById(id)?.slotWord ?? null; }
  traded() { return this.w('a_keeper') === 'ASLEEP' && this.w('a_dez') === 'AWAKE'; }
  inLine() { return this.phase === 'inDez' || this.phase === 'inKeeper'; }
  busyFlight() { return this.phase === 'toDez' || this.phase === 'toKeeper' || this.phase === 'home' || this.phase === 'bounce'; }
  dezSpot() { return this.traded() ? { x: A13_POS.dez.x - 132, y: A13_POS.dez.y - 84 } : { x: A13_POS.dez.x + 18, y: A13_POS.dez.y - 66 }; }
  private cardCentre(c: StaffCard) { const b = c.bounds(0); return { x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2 }; }
  private distTo(c: StaffCard) { const p = this.cardCentre(c); return Math.hypot(p.x - this.s.x, p.y - (this.s.y - 40)); }
  nearDez() { return this.distTo(this.dezCard) < DEZ_REACH; }
  keeperReady() { return this.carried !== null && this.phase === 'carry' && this.distTo(this.keeperCard) < KEEPER_REACH && !this.traded(); }
  cardBounds() { return [this.dezCard.bounds(6), this.keeperCard.bounds(6)].map(b => ({ ...b, x1: b.x1 + 26 })); }
  holding() { return this.carried !== null; }

  /** cards show what the room is doing: Dez's line opens with the Caret in it, the Keeper's shows the sign */
  private refreshCards() {
    const dw = this.s.plateById('a_dez')?.words ?? ['DEZ', 'IS', 'ASLEEP'];
    const kw = this.s.plateById('a_keeper')?.words ?? ['KEEPER', 'IS', 'AWAKE'];
    const done = this.traded();
    const dState = done ? 'still' : this.phase === 'inDez' ? 'open' : 'hidden';
    const kState = done ? 'still' : this.phase === 'inKeeper' ? 'open' : this.keeperReady() ? 'ready' : 'hidden';
    if (this.dezCard.state !== dState || this.dezCard.words.join(' ') !== dw.join(' ')) this.dezCard.show(dw, dState);
    if (this.keeperCard.state !== kState || this.keeperCard.words.join(' ') !== kw.join(' ')) this.keeperCard.show(kw, kState);
    // while a line is open the card is never hidden by Noor standing in front of it
    this.dezRig.setDepth(this.phase === 'inDez' ? 3590 : A13_POS.dez.y);
    this.keeperRig.setDepth(this.phase === 'inKeeper' ? 3590 : A13_POS.keeper.y);
    this.dezCard.setBlank(this.carried && !done ? SLOT : -1);
    this.dezCard.setSel(this.phase === 'inDez' ? this.sel : -1);
    this.keeperCard.setSel(this.phase === 'inKeeper' ? this.sel : -1);
    this.keeperCard.setAwake(!done);
    this.dezCard.setAwake(done);   // GB-6: Dez's card takes the awake grade after the trade
  }

  // ------------------------------------------------------------------ input
  /** called from GameScene.update after movement: F / arrows / Q / E-hold for the archive */
  input(dt: number, control: boolean, eHeld: boolean) {
    const s = this.s, J = Phaser.Input.Keyboard.JustDown;
    const f = !!this.keyF && J(this.keyF), l = !!this.keyL && J(this.keyL), r = !!this.keyR && J(this.keyR), q = !!this.keyQ && J(this.keyQ);
    if (!control || this.filing || !s.caretOwned) { this.takeT = 0; return; }
    if (this.busyFlight()) { if (q) this.recallQueued = true; this.takeT = 0; return; }   // mashing during a flight is held, a recall waits for landing
    if (this.inLine()) {
      const n = (this.phase === 'inDez' ? this.dezCard : this.keeperCard).words.length;
      if (l) this.select(this.sel - 1, n); if (r) this.select(this.sel + 1, n);
      if (q) { this.recall(); return; }
    }
    if (this.phase === 'inDez') {
      if (f) { this.recall(); return; }   // empty hands: F calls the Caret home
      if (eHeld) {
        this.takeT += dt;
        if (this.takeT >= TAKE_HOLD) { this.takeT = 0; this.tryTake(); }
      } else this.takeT = Math.max(0, this.takeT - dt * 2);
      return;
    }
    this.takeT = 0;
    if (this.phase === 'inKeeper') {
      if (f && s.t - this.landedAt > 0.35) this.write();
      return;
    }
    if (q && this.phase === 'carry') { this.recall(); return; }   // Q with a word on the Caret: it goes back to Dez
    if (!f || this.traded()) return;
    if (this.phase === 'carry') { if (this.keeperReady()) this.sendToKeeper(); else this.bounceOffShut(); return; }
    if (this.phase === 'idle') { if (this.nearDez()) this.sendToDez(); else if (this.distTo(this.keeperCard) < KEEPER_REACH) this.bounceOffShut(); }
  }

  private select(i: number, n: number) {
    const k = Phaser.Math.Clamp(i, 0, n - 1);
    if (k !== this.sel) { this.sel = k; sfx('impact_whoosh', 0.2); this.refreshCards(); }   // the highlight moves on this very press
    if (k === SLOT) this.s.caretPickedQuick = true;
  }

  // ------------------------------------------------------------------ the Caret's trips
  private fly(to: { x: number; y: number }, ms: number, done: () => void) {
    const c = this.s.caret; this.s.tweens.killTweensOf(c);
    c.setVisible(true).setAlpha(1); this.s.caretMode = 'travel';
    this.s.tweens.add({ targets: c, x: to.x, y: to.y, duration: ms, ease: 'Cubic.easeOut', onUpdate: () => c.setDepth(3600), onComplete: done });
  }
  private spot(card: StaffCard, i: number) { return card.caretSpot(i) ?? this.cardCentre(card); }

  sendToDez() {
    this.phase = 'toDez'; this.sel = 0; this.recallQueued = false;
    sfx('impact_whoosh', 0.4);
    this.fly(this.spot(this.dezCard, 0), 300, () => {
      this.phase = 'inDez'; this.landedAt = this.s.t; this.s.caretMode = 'sent'; this.s.caretWriting = 'a_dez'; this.s.caretSendOnce = true;
      sfx('swap'); this.refreshCards();
      if (!this.s.save.seen.includes('a13take')) { this.s.save.seen.push('a13take'); writeSave(this.s.save); this.s.say('fern', 'Cards give words too. Take his.', 2600, { box: true }); }
      if (this.recallQueued) this.recall();
    });
  }

  private tryTake() {
    const words = this.dezCard.words, wd = words[this.sel];
    if (this.sel !== SLOT || wd !== 'ASLEEP') {
      this.bounces++;
      if (this.s.t - this.wrongSaidAt > 1.2) { this.wrongSaidAt = this.s.t; const c = this.cardCentre(this.dezCard); this.s.floorText(c.x, c.y - 40, this.sel === 0 ? 'A NAME STAYS PUT' : 'IS HOLDS THE LINE', '#e8e2d0', 13, 1200); sfx('block'); }
      return;
    }
    this.carried = 'ASLEEP'; sfx('steal'); this.s.markTut('take');
    this.refreshCards();
    // the Caret comes home with the word on it
    this.phase = 'home'; this.s.caretWriting = undefined;
    this.fly({ x: this.s.x - 46, y: this.s.y - 56 }, 260, () => { this.phase = 'carry'; this.s.caretMode = 'follow'; this.refreshCards(); this.recallQueued = false; });
  }

  sendToKeeper() {
    this.phase = 'toKeeper'; this.sel = 0; this.recallQueued = false;
    sfx('impact_whoosh', 0.5);
    this.fly(this.spot(this.keeperCard, 0), 340, () => {
      this.phase = 'inKeeper'; this.landedAt = this.s.t; this.s.caretMode = 'sent'; this.s.caretWriting = 'a_keeper';
      sfx('swap'); this.s.cameras.main.shake(100, 0.002); this.refreshCards();
      if (this.recallQueued) this.recall();
    });
  }

  /** F at a shut line (no sign): the Caret flies at it and bounces off; a carried word goes home to Dez */
  bounceOffShut() {
    const c = this.s.caret, from = { x: c.x, y: c.y }, tgt = this.cardCentre(this.keeperCard);
    const mid = { x: from.x + (tgt.x - from.x) * 0.45, y: from.y + (tgt.y - from.y) * 0.45 };
    this.phase = 'bounce'; this.bounces++; sfx('impact_bounce', 0.6);
    const word = this.carried;
    this.fly(mid, 200, () => {
      this.s.floorText(mid.x, mid.y - 18, 'SHUT', '#e8e2d0', 13, 900);
      if (word) this.wordHome();
      this.fly({ x: this.s.x - 46, y: this.s.y - 56 }, 240, () => { this.phase = 'idle'; this.s.caretMode = 'follow'; this.refreshCards(); this.recallQueued = false; });
    });
  }

  private write() {
    if (!this.carried) { this.recall(); return; }   // empty Caret in the Keeper's line: F calls it home
    const kw = this.keeperCard.words;
    if (this.sel !== SLOT || kw[SLOT] !== 'AWAKE') {
      // wrong slot: the word won't sit there; it bounces and goes home to Dez. The Caret stays in the line.
      const b = this.keeperCard.wordBox(this.sel); this.bounces++; sfx('impact_bounce', 0.6);
      if (b) this.s.floorText(b.x, b.y - 26, "WON'T FIT THERE", '#e8e2d0', 13, 1100);
      this.wordHome();
      this.refreshCards();
      return;
    }
    this.trade();
  }

  /** the one atomic change: KEEPER IS ASLEEP and DEZ IS AWAKE together */
  private trade() {
    const s = this.s;
    this.setPlate('a_keeper', 'ASLEEP'); this.setPlate('a_dez', 'AWAKE');
    logSwap(s.save, { placed: 'ASLEEP', removed: 'AWAKE', room: 'archive', plate: 'a_keeper', t: Date.now() });
    logSwap(s.save, { placed: 'AWAKE', removed: 'ASLEEP', room: 'archive', plate: 'a_dez', t: Date.now() });
    try { writeSave(s.save); } catch { /* */ }
    this.carried = null; this.tradedAt = s.t; this.phase = 'done';
    s.caretWriting = undefined; s.caretMode = 'follow'; s.caret.setAlpha(1);
    sfx('swap'); s.cameras.main.shake(140, 0.003);
    // AWAKE flies from the Keeper's card to Dez's
    const a = this.keeperCard.wordBox(SLOT), d = this.dezCard.wordBox(SLOT);
    if (a && d) {
      const t = s.add.text(a.x, a.y, 'AWAKE', { fontFamily: '"Barlow Condensed", "Arial Narrow", sans-serif', fontSize: '13px', fontStyle: '800', color: '#12161f', backgroundColor: '#e8e0cc', padding: { x: 3, y: 1 } }).setOrigin(0.5).setDepth(3620);
      s.objs.push(t); s.tweens.add({ targets: t, x: d.x, y: d.y, duration: 620, ease: 'Sine.easeInOut', onComplete: () => t.destroy() });
    }
    this.holdBridge = true;
    s.evaluate(false);
    this.setTradedLook(false);
    // the last light goes out (shutter, hum, a second of silence, the drip: see setTradedLook), then Dez wakes
    s.time.delayedCall(2700, () => {
      s.say('noor', 'Sorry. Someone should have come sooner.', 1800, { box: true });
      s.say('dez', 'Monday came. Nobody read it.', 2400, { box: true });
      s.say('dez', "The winch. I've got it.", 1900, { box: true, onStart: () => { s.time.delayedCall(450, () => { this.holdBridge = false; s.evaluate(false); }); } });
    });
    // never leave the bridge held if the dialogue is skipped or cleared
    s.time.delayedCall(10500, () => { if (this.holdBridge) { this.holdBridge = false; s.evaluate(false); } });
  }

  private setPlate(id: string, word: string) {
    const p = this.s.plateById(id); if (!p || p.def.slot < 0) return;
    p.setSlotWord(word); this.s.save.plates[id] = word;
    try { writeSave(this.s.save); } catch { /* */ }
  }

  /** a carried word goes back into Dez's card (blank fills) */
  private wordHome() {
    if (!this.carried) return;
    const from = { x: this.wordChip.x, y: this.wordChip.y }, d = this.dezCard.wordBox(SLOT);
    this.carried = null;
    if (d) {
      const t = this.s.add.text(from.x, from.y, 'ASLEEP', { fontFamily: '"Barlow Condensed", "Arial Narrow", sans-serif', fontSize: '13px', fontStyle: '800', color: '#12161f', backgroundColor: '#e8e0cc', padding: { x: 3, y: 1 } }).setOrigin(0.5).setDepth(3620);
      this.s.objs.push(t); this.s.tweens.add({ targets: t, x: d.x, y: d.y, alpha: 0.6, duration: 420, ease: 'Sine.easeIn', onComplete: () => t.destroy() });
    }
    this.refreshCards();
  }

  /** Q / Esc / F with empty hands (and recall from GameScene): the Caret comes home; a carried word goes to Dez */
  recall(): boolean {
    if (this.busyFlight()) { this.recallQueued = true; return true; }
    if (this.phase === 'idle' || this.phase === 'done') return false;
    if (this.carried) this.wordHome();
    this.phase = 'idle'; this.recallQueued = false;
    this.s.caretWriting = undefined; this.s.caretMode = 'follow'; this.s.caret.setAlpha(1);
    sfx('impact_whoosh', 0.35);
    this.refreshCards();
    return true;
  }

  /** hard reset of every transient (filing, leaving the room): no tween left mid-air, word home, Caret at Noor */
  snapAll() {
    const s = this.s;
    s.tweens.killTweensOf(s.caret);
    this.carried = null; this.recallQueued = false; this.takeT = 0;
    if (this.phase !== 'done') this.phase = 'idle';
    s.caretWriting = undefined; if (s.caretOwned) { s.caretMode = 'follow'; s.caret.setAlpha(1).setPosition(s.x - 46, s.y - 56); }
    this.refreshCards();
  }

  // ------------------------------------------------------------------ the lamp-face (the Keeper's gaze)
  /** screen direction the lamp-face throws its light for head yaw psi (degrees): the head's facing with a slight downward pitch */
  static gaze(psi: number) {
    const r = psi * Math.PI / 180, dx = -Math.sin(r), dy = 0.616 * Math.cos(r) + 0.10, n = Math.hypot(dx, dy);
    return { x: dx / n, y: dy / n };
  }
  private static screenAng(psi: number) { const g = ArchiveRoom.gaze(psi); let a = Math.atan2(g.y, g.x) * 180 / Math.PI; if (a < -90) a += 360; return a; }
  /** the head yaw that faces a screen direction (inverse of gaze, clamped to the rendered poses) */
  static psiFor(dx: number, dy: number) {
    let a = Math.atan2(dy, dx) * 180 / Math.PI; if (a < -90) a += 360;
    let lo: number = H17.psiMin, hi: number = PSI_MAX;
    if (a <= ArchiveRoom.screenAng(lo)) return lo; if (a >= ArchiveRoom.screenAng(hi)) return hi;
    for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (ArchiveRoom.screenAng(m) < a) lo = m; else hi = m; }
    return (lo + hi) / 2;
  }
  /** pose index (fractional) for a yaw */
  private poseF(psi: number) { return Phaser.Math.Clamp((psi - H17.psiMin) / H17.psiStep, 0, H17.n - 1); }
  /** the lamp-face's slit on screen (where the light leaves the head) */
  lampPoint(psi = this.psi) {
    const P = A13_POS.keeper, f = this.poseF(psi), i0 = Math.floor(f), i1 = Math.min(H17.n - 1, i0 + 1), w = f - i0;
    const a = H17.slits[i0], b = H17.slits[i1];
    return { x: P.x + (a[0] + (b[0] - a[0]) * w) * KS, y: P.y + (a[1] + (b[1] - a[1]) * w) * KS };
  }
  private lampPoints() { return { L: this.lampPoint() }; }
  /** the yaw that puts the beam's axis on a floor point (the slit moves with the head: settle in a few passes) */
  private psiToward(x: number, y: number) {
    let p = this.psi;
    for (let i = 0; i < 10; i++) { const L = this.lampPoint(p), q = ArchiveRoom.psiFor(x - L.x, y - L.y); if (Math.abs(q - p) < 0.05) return q; p = p + (q - p) * (i < 4 ? 1 : 0.6); }
    return p;
  }
  private deskArc(L: { x: number; y: number }) {
    const cs = [[DESK.x0, DESK.y0], [DESK.x1, DESK.y0], [DESK.x0, DESK.y1], [DESK.x1, DESK.y1]].map(([x, y]) => Math.atan2(y - L.y, x - L.x));
    const ds = [[DESK.x0, DESK.y0], [DESK.x1, DESK.y0], [DESK.x0, DESK.y1], [DESK.x1, DESK.y1]].map(([x, y]) => Math.hypot(x - L.x, y - L.y));
    return { a0: Math.min(...cs), a1: Math.max(...cs), r: Math.min(...ds) };
  }
  /** always dark: the doorway column and the shadow Dez's desk throws from the lamp */
  inDark(x: number, y: number) {
    if (x < FAR_X + 10) return true;
    const L = this.lampPoint(), d = this.deskArc(L), a = Math.atan2(y - L.y, x - L.x);
    return a > d.a0 && a < d.a1 && Math.hypot(x - L.x, y - L.y) > d.r + 6 && x < DESK.x1;
  }
  /** is the floor point in the lamp's light right now */
  litAt(x: number, y: number) {
    if (this.traded() || this.beamK < 0.5 || this.inDark(x, y)) return false;
    const L = this.lampPoint(), g = ArchiveRoom.gaze(this.psi), dx = x - L.x, dy = y - L.y, r = Math.hypot(dx, dy);
    if (r > RANGE || r < 8) return false;
    const off = Math.acos(Phaser.Math.Clamp((dx * g.x + dy * g.y) / r, -1, 1));
    return off < HALF * 0.85;
  }
  /** can it see (and so notice) movement at this point: in range, in its field of view, not in the dark */
  private canSee(x: number, y: number) {
    if (this.inDark(x, y)) return false;
    const L = this.lampPoint(), g = ArchiveRoom.gaze(this.psi), dx = x - L.x, dy = y - L.y, r = Math.hypot(dx, dy);
    if (r > HEAR) return false;
    return Math.acos(Phaser.Math.Clamp((dx * g.x + dy * g.y) / Math.max(1, r), -1, 1)) < SEE * Math.PI / 180;
  }
  private drawBeam() {
    const g = this.beam; g.clear();
    if (this.beamK <= 0.01) return;
    const L = this.lampPoint(), d = this.deskArc(L), ga = Math.atan2(ArchiveRoom.gaze(this.psi).y, ArchiveRoom.gaze(this.psi).x);
    const n = 16, r0 = 14, k = this.beamK;
    const layers: [number, number][] = [[HALF * 1.4, 0.03], [HALF * 1.15, 0.04], [HALF * 0.9, 0.055], [HALF * 0.65, 0.065], [HALF * 0.4, 0.06]];
    const at = (a: number, r: number) => ({ x: L.x + Math.cos(a) * r, y: L.y + Math.sin(a) * r });
    for (const [hw0, al] of layers) {
      const hw = hw0 * (0.25 + 0.75 * k) * (1 - 0.32 * this.focusK), sub = 6;   // GB-9: the beam tightens as it focuses on her
      for (let j = 0; j < sub; j++) {
        const p0 = ga - hw + (2 * hw) * j / sub, p1 = ga - hw + (2 * hw) * (j + 1) / sub, pm = (p0 + p1) / 2;
        const shaded = pm > d.a0 && pm < d.a1;
        for (let i = 0; i < n; i++) {
          let ra = r0 + (RANGE - r0) * i / n, rb = r0 + (RANGE - r0) * (i + 1) / n;
          if (shaded) { if (ra > d.r) continue; rb = Math.min(rb, d.r); }
          const t = (i + 0.5) / n, kk = Math.min(1, 1.15 - t * t * 1.05);
          g.fillStyle(0xffc98a, al * kk * k * (1 + 1.1 * this.focusK)); g.fillPoints([at(p0, ra), at(p1, ra), at(p1, rb), at(p0, rb)] as unknown as Phaser.Math.Vector2[], true);
        }
      }
    }
  }
  /** put the head on screen at the current yaw: two neighbouring poses, the upper one blended in by the fraction */
  private placeHead() {
    if (this.gazeMode === 'asleep') return;
    const f = this.poseF(this.psi), i0 = Math.floor(f), w = f - i0;
    if (this.sleepT >= 0.6) return;   // the shutter frames own the head during the sleep
    this.headA.setFrame('h' + i0);
    if (i0 + 1 < H17.n && w > 0.02) this.headB.setFrame('h' + (i0 + 1)).setAlpha(w * this.headA.alpha); else this.headB.setAlpha(0);
  }
  private drawKeeperBits() {
    const done = this.traded(), P = A13_POS.keeper;
    const wl = this.waterLine; wl.clear();
    // the waterline at the stilts: two short flat strokes (no rings)
    const k = this.gazeMode === 'asleep' ? K17.asleep : K17.body;
    const wy = P.y + (this.gazeMode === 'asleep' ? SLEEP_DY : 0);
    const sl = { x: P.x + (k.stiltL[0] - k.foot[0]) * KS, y: wy }, sr = { x: P.x + (k.stiltR[0] - k.foot[0]) * KS, y: wy };
    wl.lineStyle(1.5, 0x5a8a96, 0.55); wl.lineBetween(sl.x - 9, sl.y, sl.x + 9, sl.y); wl.lineBetween(sr.x - 9, sr.y, sr.x + 9, sr.y);
    wl.lineStyle(1, 0x2a4a54, 0.5); wl.lineBetween(sl.x - 5, sl.y + 4, sr.x + 5, sr.y + 4);
    const sg = this.slitGlow; sg.clear();
    const lg = this.lampGlow; lg.clear();
    if (done && this.beamK <= 0.01) return;
    const L = this.lampPoint(), gz = ArchiveRoom.gaze(this.psi), k2 = this.beamK;
    // the slit's glow: a few flat warm bars just off the face, toward where it looks (no discs)
    const fx = L.x + gz.x * 4, fy = L.y + gz.y * 3;
    const fk = this.focusK;   // GB-9: focusing, the slit gets narrower (thinner bars) and brighter, and a hot core line appears
    for (let i = 0; i < 3; i++) { sg.fillStyle(0xffc070, Math.min(0.5, (0.10 - i * 0.03) * k2 * (1 + 2.6 * fk))); sg.fillRect(fx - 9 - i * 5, fy - 2 - i * 1.5, 18 + i * 10, (4 + i * 3) * (1 - 0.55 * fk)); }
    if (fk > 0.05) { sg.fillStyle(0xfff0d0, 0.55 * fk); sg.fillRect(fx - 11, fy - 1, 22, 2); }
    // its reflection: a vertical warm streak on the black water under the head
    const rx = L.x, ry = Math.max(L.y + 34, 470);
    if (rx > 450) for (let i = 0; i < 6; i++) { lg.fillStyle(0xffb870, 0.035 * k2); lg.fillRect(rx - 3 + i * 0.3, ry, 6 - i * 0.6, 84 - i * 13); }
  }

  // ------------------------------------------------------------------ the gaze: drift, notice, turn, hold, let go
  private driftPsi(t: number) { return 5 + 45 * Math.sin(t * Math.PI * 2 / 12) + 12 * Math.sin(t * Math.PI * 2 / 4.7 + 1); }
  private notice(x: number, y: number) {
    const s = this.s;
    this.noise = { x, y };
    if (this.gazeMode === 'turn') return;   // already turning: it turns toward the newest sound
    const to = this.psiToward(x, y);
    if (this.gazeMode === 'hold' && Math.abs(to - this.psi) < 15) return;   // already looking there
    this.turnFrom = this.psi; this.turnT = 0;
    this.turnDur = Phaser.Math.Clamp(0.8 + Math.abs(to - this.psi) / 70, TURN_MIN, TURN_MAX);
    this.gazeMode = 'turn'; this.lostT = 0; this.noticedN++;
    // the shutter stops with a clack, its stilts shift toward her
    this.playSample('sfx_keeper_shutter', 0.35 * Math.max(0.4, this.near(A13_POS.keeper, 900)));
    this.playSample('sfx_keeper_clunk', 0.3 * this.near(A13_POS.keeper, 900));
    s.tweens.add({ targets: this.keeper, y: 2, duration: 160, yoyo: true, ease: 'Sine.easeOut' });
  }
  private updateGaze(dt: number) {
    const s = this.s;
    if (this.gazeMode === 'sleep' || this.gazeMode === 'asleep') return;
    if (this.frozen !== null) { this.psi = this.frozen; return; }
    this.driftT += dt;
    const N = { x: s.x, y: s.y - 30 };   // her torso
    const able = !this.filing && s.caretOwned && !s.dying && this.graceT <= 0;
    const moving = this.noorSpeed > 25;
    const seen = able && (this.canSee(s.x, s.y) || this.litAt(s.x, s.y));   // it only follows what it can see
    // noise and movement: stepping onto the shore is always heard; moving in the open is noticed where it can see; being lit is being seen
    const heard = able && moving && (s.x > SHORE_X || this.canSee(s.x, s.y));
    if (able && (heard || this.litAt(s.x, s.y))) this.notice(N.x, N.y);
    if (this.gazeMode === 'turn') {
      if (seen) this.noise = N;   // it keeps turning toward where she is while it can see her
      this.turnT += dt;
      const u = Math.min(1, this.turnT / this.turnDur), e = u * u * (3 - 2 * u);
      const to = this.psiToward(this.noise.x, this.noise.y);
      this.psi = this.turnFrom + (to - this.turnFrom) * e;
      if (u >= 1) { this.gazeMode = 'hold'; this.lostT = 0; }
    } else if (this.gazeMode === 'hold') {
      if (seen) { this.noise = N; this.lostT = 0; } else this.lostT += dt;
      const to = this.psiToward(this.noise.x, this.noise.y);
      const step = Phaser.Math.Clamp((to - this.psi) * Math.min(1, dt * 3.2), -HOLD_RATE * dt, HOLD_RATE * dt);
      this.psi += step;
      if (this.lostT > LOSE_T) { this.gazeMode = 'linger'; this.lingerT = 0; }
    } else if (this.gazeMode === 'linger') {
      this.lingerT += dt;
      if (this.lingerT > 0.8) { this.gazeMode = 'drift'; this.blendT = 0; this.blendFrom = this.psi; }
    } else {
      // drift: slow looks over the water and the near shore; after letting go it eases back into the drift
      const d = this.driftPsi(this.driftT);
      if (this.blendT < 2.2) { this.blendT += dt; const u = Math.min(1, this.blendT / 2.2), e = u * u * (3 - 2 * u); this.psi = this.blendFrom + (d - this.blendFrom) * e; }
      else this.psi = d;
    }
    this.psi = Phaser.Math.Clamp(this.psi, H17.psiMin, PSI_MAX);
  }

  private file() {
    const s = this.s; this.filing = true; this.filedN++; this.lightT = 0;
    s.floorText(s.x, s.y - 110, 'FILED', '#f0d8b0', 18, 900);
    this.playSample('sfx_filed', 0.7);
    // Fern's one hint, after the first filing; a second, plainer one after the next
    if (!s.save.seen.includes('a13filed')) { s.save.seen.push('a13filed'); writeSave(s.save); s.say('fern', "It reads everything. Don't be read.", 2600, { box: true }); }
    else if (!s.save.seen.includes('a13filed2')) { s.save.seen.push('a13filed2'); writeSave(s.save); s.say('fern', 'Its light files you. Keep to the dark.', 2600, { box: true }); }
    this.snapAll();
    s.busy = true;
    // GB-9: a burst of file-card fragments lifts off her toward the Keeper's drawers while she dissolves into the light (0.3 s),
    // then she reappears at the doorway as the last fragments settle on her (0.3 s): control is back after about 0.6 s (was 0.76 + 0.07)
    this.burst(s.x, s.y - 40, 16, true, 0.5);
    s.tweens.add({ targets: [s.noor, s.caret], alpha: 0, duration: 300, ease: 'Sine.easeIn', onComplete: () => {
      s.x = A13_POS.door.x; s.y = A13_POS.door.y; s.noor.setPosition(s.x, s.y); s.caret.setPosition(s.x - 46, s.y - 56);
      this.burst(s.x, s.y - 110, 7, false, 0.34, s.x, s.y - 38);
      s.tweens.add({ targets: [s.noor, s.caret], alpha: 1, duration: 300, ease: 'Sine.easeOut', onComplete: () => { s.busy = false; this.filing = false; this.graceT = 1.2; s.noor.clearTint(); this.prevNoor = { x: s.x, y: s.y }; } });
      // it lets go: the head lingers on the empty spot, then drifts away
      if (this.gazeMode === 'turn' || this.gazeMode === 'hold') { this.gazeMode = 'linger'; this.lingerT = 0; }
    } });
  }

  /** GB-9: small flat file-card fragments (no discs): toward the drawers, or settling onto a point */
  private burst(x: number, y: number, n: number, toDrawer: boolean, dur: number, tx = DRAWERS.x, ty = DRAWERS.y) {
    for (let i = 0; i < n; i++) {
      const r = Math.random;
      this.frags.push({ sx: x + (r() - 0.5) * 30, sy: y + (r() - 0.5) * 56, tx: tx + (r() - 0.5) * 22, ty: ty + (r() - 0.5) * 30, t: 0, delay: r() * 0.12, dur: dur * (0.8 + r() * 0.4), arc: 18 + r() * 26,
        rot: r() * 3, vr: (r() - 0.5) * 9, w: 5 + r() * 4, h: 3 + r() * 2.4, c: r() < 0.55 ? 0xe8e0cc : r() < 0.5 ? 0xd2c39a : 0xf2d9a8, toDrawer });
    }
    if (this.frags.length > 70) this.frags.splice(0, this.frags.length - 70);
  }
  private updateFrags(dt: number) {
    const g = this.fragG, s = this.s; g.clear();
    // while the lamp focuses, pieces lift off her: a few at first, then a stream
    if (!this.filing && this.focusK > 0.12 && !this.traded()) {
      this.fragAcc += dt * (6 + 26 * this.focusK);
      while (this.fragAcc >= 1) { this.fragAcc -= 1; this.burst(s.x, s.y - 40, 1, true, 0.75); }
    } else this.fragAcc = 0;
    const gl = this.drawerG; gl.clear();
    this.drawerPulse = Math.max(0, this.drawerPulse - dt * 3.2);
    for (let i = this.frags.length - 1; i >= 0; i--) {
      const f = this.frags[i]; f.t += dt;
      const u = Math.min(1, Math.max(0, (f.t - f.delay) / f.dur)); if (f.t < f.delay) continue;
      const e = f.toDrawer ? u * u * (3 - 2 * u) * (0.55 + 0.45 * u) : 1 - (1 - u) * (1 - u);
      const x = f.sx + (f.tx - f.sx) * e + Math.sin(f.t * 9 + f.rot) * 3 * (1 - u), y = f.sy + (f.ty - f.sy) * e - f.arc * Math.sin(Math.PI * Math.min(1, u * 1.15));
      const al = Math.min(1, u * 6) * (u > 0.82 ? Math.max(0, (1 - u) / 0.18) : 1), a = f.rot + f.vr * f.t, c = Math.cos(a), sn = Math.sin(a), hw = f.w / 2, hh = f.h / 2;
      g.fillStyle(f.c, 0.9 * al);
      g.fillPoints([{ x: x - hw * c + hh * sn, y: y - hw * sn - hh * c }, { x: x + hw * c + hh * sn, y: y + hw * sn - hh * c }, { x: x + hw * c - hh * sn, y: y + hw * sn + hh * c }, { x: x - hw * c - hh * sn, y: y - hw * sn + hh * c }] as unknown as Phaser.Math.Vector2[], true);
      if (u >= 1) { if (f.toDrawer) this.drawerPulse = Math.min(1, this.drawerPulse + 0.18); this.frags.splice(i, 1); }
    }
    // the drawers take them in: a flat warm slit of light on the stack
    const dp = Math.max(this.drawerPulse, this.focusK * 0.25);
    if (dp > 0.02 && !this.traded()) for (let i = 0; i < 3; i++) { gl.fillStyle(0xffc070, 0.16 * dp * (1 - i * 0.28)); gl.fillRect(DRAWERS.x - 22 - i * 4, DRAWERS.y - 3 - i * 2, 44 + i * 8, 6 + i * 4); }
  }

  // ------------------------------------------------------------------ sound
  private playSample(key: string, vol: number) {
    try { if (this.s.cache.audio.exists(key)) this.s.sound.play(key, { volume: vol * getMasterVolume() }); } catch { /* */ }
  }
  private startBreath() {
    try { if (this.s.cache.audio.exists('sfx_dez_breath')) { this.breath = this.s.sound.add('sfx_dez_breath', { loop: true, volume: 0 }); this.breath.play(); } } catch { /* */ }
  }

  private startHum() {
    try { if (this.s.cache.audio.exists('sfx_keeper_hum')) { this.hum = this.s.sound.add('sfx_keeper_hum', { loop: true, volume: 0 }); this.hum.play(); } } catch { /* */ }
  }
  private setHum(vol: number, rate = 1) {
    if (!this.hum) return;
    try { const h = this.hum as Phaser.Sound.WebAudioSound; h.setVolume(Math.max(0, vol) * getMasterVolume()); h.setRate(rate); } catch { /* */ }
  }

  /** after the trade: the shutter clacks shut, the beam narrows and goes out, the head bows, the hum stops; a second of
   *  silence, then the drip. Dez wakes after that (the room's warm plate comes up with him). */
  private setTradedLook(initial: boolean) {
    const s = this.s, ks = K17.asleep;
    const anc = { x: (ks.card[0] - ks.foot[0]) * KS, y: (ks.card[1] - ks.foot[1]) * KS + CH + SLEEP_DY };
    STAFF_RECORDS.a_keeper.anchor = anc; STAFF_RECORDS.a_keeper.tilt = 0.1;
    const wakeDez = () => {
      const aw = A13.dez_awake; this.dez.setTexture('a13_dez_awake').setOrigin(aw.desk_front[0] / aw.w, aw.desk_front[1] / aw.h);
      try { this.breath?.stop(); } catch { /* */ }
    };
    if (initial) {
      this.gazeMode = 'asleep'; this.beamK = 0; this.sleepT = 99;
      this.keeper.setAlpha(0); this.headA.setAlpha(0); this.headB.setAlpha(0); this.keeperSleep.setAlpha(1).setY(SLEEP_DY);
      this.keeperCard.setLean(0); this.warm?.setAlpha(1); wakeDez(); this.refreshCards();
      return;
    }
    this.gazeMode = 'sleep'; this.sleepT = 0; this.turnFrom = this.psi;
    s.tweens.add({ targets: this.keeperCard.root, x: anc.x, y: anc.y, rotation: 0.1, duration: 900, delay: 1400, ease: 'Sine.easeInOut' });
    // the shutter: six clacks, slowing, as the slats drop over the slit
    [0.6, 0.72, 0.86, 1.02, 1.2, 1.42].forEach((t, i) => s.time.delayedCall(t * 1000, () => this.playSample('sfx_keeper_shutter', 0.55 - i * 0.06)));
    s.time.delayedCall(1500, () => this.playSample('sfx_keeper_clunk', 0.55));
    // a second of silence (the hum is gone, the room bed hushes), then one drip
    s.time.delayedCall(1550, () => hushAmbience(1.0));
    s.time.delayedCall(2550, () => {
      this.playSample('sfx_drip', 0.6);
      wakeDez(); this.playSample('sfx_dez_wake', 0.8);
      if (this.warm) s.tweens.add({ targets: this.warm, alpha: 1, duration: 2200, ease: 'Sine.easeInOut' });
      this.refreshCards();
    });
    this.refreshCards();
  }
  private updateSleep(dt: number) {
    if (this.gazeMode !== 'sleep') return;
    this.sleepT += dt; const t = this.sleepT;
    // 0..0.6 s: the head comes round to its resting yaw; the beam starts to narrow
    if (t < 0.6) { const u = t / 0.6, e = u * u * (3 - 2 * u); this.psi = this.turnFrom + (H17.sleepPsi - this.turnFrom) * e; this.placeHead(); }
    else {
      this.psi = H17.sleepPsi;
      // 0.6..1.1 s: the shutter frames, slat by slat
      const k = Math.min(4, 1 + Math.floor((t - 0.6) / 0.13));
      this.headA.setFrame('h' + (H17.shutFirst + k - 1)); this.headB.setAlpha(0);
    }
    this.beamK = t < 1.1 ? 1 - Math.min(1, t / 1.1) : 0;
    this.setHum(0.22 * Math.max(0, 1 - Math.max(0, t - 0.6) / 0.9) * this.near(A13_POS.keeper, 1000), 1 - 0.18 * Math.min(1, t / 1.5));
    // 1.4..2.3 s: it folds down into the water, head bowed
    if (t >= 1.4) {
      const u = Math.min(1, (t - 1.4) / 0.9), e = u * u * (3 - 2 * u);
      this.keeper.setAlpha(1 - e); this.headA.setAlpha(1 - e); this.keeperSleep.setAlpha(e).setY(SLEEP_DY - 8 * (1 - e));
      if (u >= 1) { this.gazeMode = 'asleep'; try { this.hum?.stop(); } catch { /* */ } }
    }
  }

  // ------------------------------------------------------------------ per frame
  update(dt: number) {
    const s = this.s, done = this.traded();
    // how fast Noor is moving (teleports and filing fades don't count as footsteps)
    const mv = Math.hypot(s.x - this.prevNoor.x, s.y - this.prevNoor.y);
    this.noorSpeed = dt > 0 && mv < 60 ? mv / dt : 0; this.prevNoor = { x: s.x, y: s.y };
    // the gaze, and the head that carries it
    this.graceT = Math.max(0, this.graceT - dt);
    if (!done) {
      this.updateGaze(dt); this.placeHead();
      const hold = this.gazeMode === 'hold' || this.gazeMode === 'turn';
      this.setHum(((hold ? 0.3 : 0.2) + 0.16 * this.focusK) * Math.max(0.15, this.near(A13_POS.keeper, 1000)), (hold ? 1.06 : 1) + 0.34 * this.focusK);
    } else this.updateSleep(dt);
    this.drawBeam(); this.drawKeeperBits();
    // the light on Noor
    // GB-9 fairness: the head moves first. While it is still swinging round to her the light does not count for the first 0.5 s of the turn,
    // so the earliest a filing can land is 0.5 + LIGHT_FILE = 1.2 s after the head starts to move (the old floor was 1.0 s)
    const telegraphed = this.gazeMode !== 'turn' || this.turnT >= TELEGRAPH;
    const lit = !done && !this.filing && this.graceT <= 0 && s.caretOwned && !s.dying && telegraphed && (this.litAt(s.x, s.y) || this.litAt(s.x, s.y - 30));   // GB-9: the head aims at her torso, so a beam centred on her counts even when her feet fall just outside it (this used to make the light flicker on and off and the dwell drag on)
    if (lit) this.lightT += dt; else this.lightT = Math.max(0, this.lightT - dt * 0.5);
    if (!this.filing) { if (this.lightT > 0.02) { const k = Math.min(1, this.lightT / LIGHT_FILE); const c = Phaser.Display.Color.Interpolate.ColorWithColor(new Phaser.Display.Color(255, 255, 255), new Phaser.Display.Color(255, 206, 140), 100, Math.round(k * 100)); s.noor.setTint(Phaser.Display.Color.GetColor(c.r, c.g, c.b)); } else s.noor.clearTint(); }
    this.focusK = this.filing ? 1 : Math.min(1, this.lightT / LIGHT_FILE);
    this.focusK = this.focusK * this.focusK * (3 - 2 * this.focusK);
    if (this.lightT >= LIGHT_FILE && !this.filing) this.file();
    this.updateFrags(dt);
    // breath gets louder as Noor comes close to Dez
    if (this.breath && !done) { try { (this.breath as Phaser.Sound.WebAudioSound).setVolume(0.5 * getMasterVolume() * this.near(A13_POS.dez, 520)); } catch { /* */ } }
    // the carried word rides on the Caret
    const ride = !!this.carried && (this.phase === 'carry' || this.phase === 'home' || this.phase === 'toKeeper' || this.phase === 'inKeeper' || this.phase === 'bounce');
    this.wordChip.setVisible(ride);
    if (ride) { this.wordChipText.setText(this.carried!); this.wordChip.setPosition(s.caret.x + 2, s.caret.y - 44 + Math.sin(s.t * 4) * 1.5); }
    if (this.phase === 'carry' || this.phase === 'idle') this.refreshCards();
    this.keeperCard.setGlow(0.55 + 0.45 * Math.sin(s.t * 4));
    this.updateChip();
  }
  private near(p: { x: number; y: number }, r: number) { return Math.max(0, 1 - Math.hypot(p.x - this.s.x, p.y - this.s.y) / r); }

  /** the Caret sits in a line: on the selected word, just past the card's edge */
  updateCaretSent(dt: number) {
    const card = this.phase === 'inDez' ? this.dezCard : this.phase === 'inKeeper' ? this.keeperCard : null;
    const c = this.s.caret;
    if (!card) return;
    c.setDepth(3600).setAlpha(0.7 + 0.3 * (Math.sin(this.s.t * 7) > -0.3 ? 1 : 0)).setScale(0.5);
    const sp = card.caretSpot(this.sel); if (!sp) return;
    c.x += (sp.x - c.x) * Math.min(1, dt * 18); c.y += (sp.y + Math.sin(this.s.t * 5) * 1.2 - c.y) * Math.min(1, dt * 18);
  }

  private updateChip() {
    const s = this.s; let show: [number, number, string, number, string] | null = null;
    const top = (c: StaffCard) => { const b = c.bounds(0); return { x: (b.x0 + b.x1) / 2, y: b.y0 - 18 }; };
    // GB-6: the Keeper's chip sits off the card's left edge, clear of its OPEN stripe and lanyard clip
    const side = (c: StaffCard) => { const b = c.bounds(0); return { x: b.x0 - 34, y: (b.y0 + b.y1) / 2 - 4 }; };
    if (!this.traded() && !this.filing && !s.dialogue?.busy) {
      if (this.phase === 'inDez' && this.sel === SLOT && !this.carried) { const p = top(this.dezCard); show = [p.x, p.y, 'take', this.takeT / TAKE_HOLD, 'E']; }
      else if (this.phase === 'idle' && this.nearDez() && s.caretMode === 'follow') { const p = top(this.dezCard); show = [p.x, p.y, 'send', 0, 'F']; }
      else if (this.keeperReady()) { const p = side(this.keeperCard); show = [p.x, p.y, 'send', 0, 'F']; }
      else if (this.phase === 'inKeeper' && this.carried && this.sel === SLOT) { const p = side(this.keeperCard); show = [p.x, p.y, 'write', 0, 'F']; }
    }
    if (show) this.chip.show(show[0], show[1], show[2], show[3], show[4]); else this.chip.hide();
  }

  state() {
    return {
      focus: this.focusK, frags: this.frags.length, drawerPulse: this.drawerPulse, phase: this.phase, carried: this.carried, sel: this.sel, theta: Math.atan2(ArchiveRoom.gaze(this.psi).y, ArchiveRoom.gaze(this.psi).x), psi: this.psi, gaze: this.gazeMode, noticed: this.noticedN, beamK: this.beamK, lightT: this.lightT, filing: this.filing, filedN: this.filedN, bounces: this.bounces,
      ready: this.keeperReady(), nearDez: this.nearDez(), traded: this.traded(), holdBridge: this.holdBridge, frozen: this.frozen, litNoor: this.litAt(this.s.x, this.s.y),
      dezCard: { ...this.dezCard.testState(), bounds: this.dezCard.bounds(0) }, keeperCard: { ...this.keeperCard.testState(), bounds: this.keeperCard.bounds(0) },
      chip: { visible: this.chip.isShown(), key: this.chip.currentKey(), verb: this.chip.currentVerb() }, wordChip: this.wordChip.visible ? this.wordChipText.text : null,
      lamp: this.lampPoints().L, keeper: this.traded() ? 'a13_keeper_asleep' : 'a13_keeper_awake', dez: this.dez.texture.key, keeperView: { body: this.keeper.alpha, head: this.headA.alpha, asleep: this.keeperSleep.alpha, frame: this.headA.frame.name, blend: this.headB.alpha },
      dark: this.inDark(this.s.x, this.s.y), dezAwakeGrade: this.dezCard.awake, humOn: !!this.hum && this.hum.isPlaying, sleepTop: Math.round(this.keeperSleep.getBounds().y), sleepCardTop: Math.round(this.keeperCard.bounds(0).y0),
    };
  }
  /** test hook: hold the head on a floor point (frozen) or let it look around again */
  aim(x: number | null, y = 0) {
    if (x === null) { this.frozen = null; this.gazeMode = this.traded() ? this.gazeMode : 'drift'; this.blendT = 0; this.blendFrom = this.psi; return; }
    this.frozen = this.psiToward(x, y); this.psi = this.frozen;
    if (!this.traded()) this.gazeMode = 'drift';
  }
  /** test hook: make a noise at a point (the head turns toward it) */
  noiseAt(x: number, y: number) { if (!this.traded()) { this.frozen = null; this.gazeMode = 'drift'; this.notice(x, y); } }
}
