// Level 3 — B1, THE SCHEDULE (docs/story/level-3-b1.md). B1 Landing -> Calendar Hall -> The Log Room -> The Standup (boss).
//
// The cards work like the Mailroom's (mailroom.ts): F sends the Caret to a card in reach, hold E on the one word that can
// change takes it, F writes it into the partner card. A write is one atomic trade, so nothing is lost. A carried word snaps
// home on recall, death or leaving.
//
// Calendar Hall: the frosted Calendar Block (SLOT IS BUSY) sits across the lane on its floor rail. It slides along the rail
//   toward Noor when she comes near: a straight amber band lights on the floor ahead of it first. FREE comes from the west
//   door's card (ROOM IS FREE); written over BUSY, the block slides west along its rail, its bar and the lane turn teal, and
//   the door to the Log Room opens.
// The Log Room: the Meeting Clock (MEETING IS LATE) marks rectangular slow-time bands on the floor (they fill amber over
//   0.9 s; inside, Noor is slowed). EARLY comes from the log shelf (CLOCK IS EARLY). MEETING IS EARLY: the clock stops and
//   the light comes up on the open log: CLAIM #4471 — DENIED, dated before the fire. Reading it opens the Standup door.
// The Standup: empty chairs rush Noor along the marked rectangular lanes, one at a time. Three trades:
//   STANDUP IS LONG <- SHORT (AGENDA IS SHORT), CHAIRS ARE BUSY <- FREE (ROOM IS FREE), LOG IS SEALED <- OPEN (LOG IS OPEN).
//   Then the stairs down to B2 light up and the Level 3 end card follows.
// Every phase and solved state is read from the plates (save.plates), so death, reload and dev jumps land right.
import Phaser from 'phaser';
import type { GameScene } from './game';
import type { RoomId } from './save';
import { StaffCard } from './staffCard';
import type { StaffRecord } from './staffCard';
import { sfx, getMasterVolume } from './sfx';
import { writeSave, logSwap } from './save';
import { InteractChip } from './ui/InteractChip';
import { showB1End } from './flow';
import { takeDevB1Grace } from './devflag';

export const B1_ROOMS: RoomId[] = ['b1landing', 'calendar', 'logroom', 'standup'];
export const isB1Room = (id: string) => (B1_ROOMS as string[]).includes(id);

const REACH = 620, TAKE_HOLD = 0.4, SLOT = 2, CS = 1.2;
const AMBER = 0xe89660, TEAL = 0x6ed6c8;
const SWEEP_TELL = 0.75, SWEEP_HOLD = 1.9;   // GB-30: Meeting Clock wind-up, then the snap and a short hold

// cut-out placement (game/public/assets/b1/b1_meta.json): top-left of each cropped cut-out in the 1280x720 render
const CUT = {
  block_busy: { x: 309, y: 202 },
  block_free: { x: 0, y: 203 },
  chair: { x: 487, y: 197 },
};
const BLOCK_BUSY_X = 640, BLOCK_FREE_X = 345, RAIL_Y = 470;
const BLOCK_HALF_W = 132;
// chair cut-out rendered at world origin: its foot (screen) is where the anchor says
const CHAIR_REF = { x: 640, y: 416.3 };
const CHAIR_HALF = { x: 303 / 2, y: 202 / 2 };   // GB-26: chairs pivot at their centre (lean / recoil)

export const B1 = {
  landing: { calendar: { x: 470, y: 300 }, doorE: { x: 1130, y: 262 }, stairs: { x: 150, y: 420 } },
  calendar: { doorE: { x: 1062, y: 262 }, doorW: { x: 150, y: 262 } },
  log: { clock: { x: 905, y: 470 }, openLog: { x: 608, y: 470 }, doorE: { x: 1130, y: 262 } },
  standup: { stairs: { x: 1140, y: 560 }, log: { x: 821, y: 400 },
    chairs: [[432, 393, 'N'], [600, 393, 'N'], [768, 393, 'N'], [432, 547, 'S'], [600, 547, 'S'], [768, 547, 'S']] as [number, number, string][] },
};

type CardId = 'b_room' | 'b_slot' | 'b_early' | 'b_late' | 'b_short' | 'b_long' | 'b_free2' | 'b_busy' | 'b_open' | 'b_sealed';
interface CardDef { id: CardId; rec: StaffRecord; at: { x: number; y: number }; phase?: number; onBlock?: boolean }
const rec = (line: string, name: string, mount: StaffRecord['mount'], tilt = 0): StaffRecord => ({ line, anchor: { x: 0, y: 0 }, scale: CS, mount, name, tilt });
const CARDS: Partial<Record<RoomId, CardDef[]>> = {
  calendar: [
    { id: 'b_room', rec: rec('ROOM IS FREE', 'LANDING DOOR', 'tape', -0.02), at: { x: 172, y: 318 } },
    { id: 'b_slot', rec: rec('SLOT IS BUSY', 'CALENDAR BLOCK', 'clip', 0.02), at: { x: 84, y: -150 }, onBlock: true },
  ],
  logroom: [
    { id: 'b_early', rec: rec('CLOCK IS EARLY', 'LOG SHELF', 'tape', -0.02), at: { x: 372, y: 322 } },
    { id: 'b_late', rec: rec('MEETING IS LATE', 'MEETING CLOCK', 'clip', 0.02), at: { x: 905, y: 262 } },
  ],
  standup: [
    { id: 'b_short', rec: rec('AGENDA IS SHORT', 'AGENDA', 'tape', -0.02), at: { x: 800, y: 214 } },
    { id: 'b_long', rec: rec('STANDUP IS LONG', 'THE STANDUP', 'clip', 0.02), at: { x: 600, y: 318 } },
    { id: 'b_free2', rec: rec('ROOM IS FREE', 'AGENDA', 'tape', -0.02), at: { x: 800, y: 214 } },
    { id: 'b_busy', rec: rec('CHAIRS ARE BUSY', 'THE CHAIRS', 'clip', 0.02), at: { x: 600, y: 318 } },
    { id: 'b_open', rec: rec('LOG IS OPEN', 'THE CHAIRS', 'tape', -0.02), at: { x: 372, y: 600 } },
    { id: 'b_sealed', rec: rec('LOG IS SEALED', 'MEETING LOG', 'clip', 0.02), at: { x: 821, y: 318 } },
  ],
};
const PAIRS: [CardId, CardId][] = [['b_room', 'b_slot'], ['b_early', 'b_late'], ['b_short', 'b_long'], ['b_free2', 'b_busy'], ['b_open', 'b_sealed']];
const DEFAULT: Record<CardId, string> = { b_room: 'FREE', b_slot: 'BUSY', b_early: 'EARLY', b_late: 'LATE', b_short: 'SHORT', b_long: 'LONG', b_free2: 'FREE', b_busy: 'BUSY', b_open: 'OPEN', b_sealed: 'SEALED' };
let CALM = false;   // test hook b1('calm'): attacks off

type Phase = 'idle' | 'to' | 'in' | 'home' | 'carry' | 'toW' | 'inW' | 'bounce';

interface Chair { spr: Phaser.GameObjects.Image; hx: number; hy: number; x: number; y: number; side: string; i: number }

export class B1Room {
  phase: Phase = 'idle';
  carried: { word: string; from: CardId } | null = null;
  cards: Partial<Record<CardId, StaffCard>> = {};
  private rigs: Partial<Record<CardId, Phaser.GameObjects.Container>> = {};
  private defs: CardDef[];
  private inCard: CardId | null = null;
  private sel = 0;
  private takeT = 0;
  private landedAt = -9;
  private recallQueued = false;
  private chip: InteractChip;
  private slip: Phaser.GameObjects.Container;
  private slipText: Phaser.GameObjects.Text;
  private slipG: Phaser.GameObjects.Graphics;
  private keyF?: Phaser.Input.Keyboard.Key; private keyL?: Phaser.Input.Keyboard.Key; private keyR?: Phaser.Input.Keyboard.Key; private keyQ?: Phaser.Input.Keyboard.Key;
  private wrongSaidAt = -9;
  bounces = 0; trades = 0;
  ended = false;
  private g: Phaser.GameObjects.Graphics; private top: Phaser.GameObjects.Graphics;
  private graceT = 0;
  get calm() { return CALM; }

  // landing
  calendarRead = false;
  // calendar hall
  private imgBusy?: Phaser.GameObjects.Image; private imgFree?: Phaser.GameObjects.Image;
  private blockX = BLOCK_BUSY_X; private slide = 0; private slideFrom = 0; private slideT = -1;
  private cbState: 'idle' | 'tell' | 'close' | 'hold' | 'return' = 'idle';
  private cbT = 0; private cbCool = 1.6; private cbDir = 1; private cbFrom = BLOCK_BUSY_X; private cbTo = BLOCK_BUSY_X; private cbHit = false;
  cbCloses = 0; cbHits = 0;
  // log room
  private bands: { x: number; y: number; w: number; h: number; t: number; life: number; snapped?: boolean; snapT?: number; tick2?: boolean }[] = [];
  private slowT = 0; sweepHits = 0;
  private bandCool = 1.8;
  bandsMade = 0; slowHits = 0;
  revealed = false; private revealRunning = false;
  private doorShut?: Phaser.GameObjects.Image; private doorLockG?: Phaser.GameObjects.Graphics; private doorUnlockT = -1;
  /** GB-30: STANDUP door art follows exitOpen(): shut + amber lock bar while locked, teal once the log is read */
  standupDoorShown: 'shut' | 'open' = 'shut';
  private syncLogDoor(instant = false) {
    if (this.id !== 'logroom') return;
    const open = this.clockEarly() && this.revealed;
    this.standupDoorShown = open ? 'open' : 'shut';
    const shut = this.doorShut;
    if (shut) {
      if (open) {
        if (instant) shut.setAlpha(0).setVisible(false);
        else if (shut.visible && shut.alpha > 0 && this.doorUnlockT < 0) { this.doorUnlockT = 0; }
      } else { this.s.tweens.killTweensOf(shut); shut.setVisible(true).setAlpha(1); this.doorUnlockT = -1; }
    }
  }
  // standup
  chairs: Chair[] = [];
  private turn = 0; private chState: 'idle' | 'tell' | 'rush' | 'back' = 'idle'; private chT = 0; private chCool = 2.0;
  private rushFrom = { x: 0, y: 0 }; private rushTo = { x: 0, y: 0 }; private rushHit = false; private rushLane: { x: number; y: number; w: number; h: number } | null = null;
  rushes = 0; rushHits = 0;
  private bossPhase = 1;
  private finishT = -1;

  constructor(private s: GameScene, readonly id: RoomId) {
    this.defs = CARDS[id] ?? [];
    this.chip = new InteractChip(s, 9004);
    this.slip = s.add.container(0, 0).setDepth(3610).setVisible(false);
    this.slipG = s.add.graphics();
    this.slipText = s.add.text(0, -1, '', { fontFamily: '"Barlow Condensed", "Arial Narrow", sans-serif', fontSize: '15px', fontStyle: '800', color: '#12161f' }).setOrigin(0.5);
    this.slip.add([this.slipG, this.slipText]);
    s.objs.push(this.chip.root, this.slip);
    this.g = s.add.graphics().setDepth(-900); this.top = s.add.graphics().setDepth(3000);
    s.objs.push(this.g, this.top);
    const kb = s.input.keyboard;
    if (kb) { this.keyF = kb.addKey('F'); this.keyL = kb.addKey('LEFT'); this.keyR = kb.addKey('RIGHT'); this.keyQ = kb.addKey('Q'); }
    s.input.on('pointerdown', this.onTap);
    if (takeDevB1Grace()) this.graceT = 3.5;
    if (id === 'b1landing') this.buildLanding();
    if (id === 'calendar') this.buildCalendar();
    if (id === 'logroom') this.buildLog();
    if (id === 'standup') this.buildStandup();
    for (const d of this.defs) {
      const parent = s.add.container(d.at.x, d.at.y).setDepth(2500);
      s.objs.push(parent);
      this.cards[d.id] = new StaffCard(s, parent, { ...d.rec, anchor: { x: 0, y: 0 } }, 'card_' + d.id);
      this.rigs[d.id] = parent;
    }
    this.refreshCards();
    this.update(0);
  }

  destroy() {
    this.s.input.off('pointerdown', this.onTap); this.s.b1Slow = 1;
    // cards (and their face canvases) go with the room: stop any wipe/flash tween still redrawing them
    for (const c of Object.values(this.cards)) if (c) this.s.tweens.killTweensOf(c);
  }

  // ---------------------------------------------------------------- state from plates
  private w(id: CardId) { return this.s.plateById(id)?.slotWord ?? DEFAULT[id]; }
  blockFree() { return this.w('b_slot') === 'FREE'; }
  clockEarly() { return this.w('b_late') === 'EARLY'; }
  readBossPhase() {
    if (this.w('b_long') === 'LONG') return 1;
    if (this.w('b_busy') === 'BUSY') return 2;
    if (this.w('b_sealed') === 'SEALED') return 3;
    return 4;
  }
  private phaseOf(d: CardDef) {
    if (d.phase !== undefined) return d.phase;
    if (this.id === 'standup') { const p = PAIRS.find(q => q.includes(d.id)); return p ? PAIRS.indexOf(p) - 1 : undefined; }
    return undefined;
  }
  private cardOn(c: CardId) { const d = this.defs.find(q => q.id === c); const ph = d ? this.phaseOf(d) : undefined; return ph === undefined || this.readBossPhase() === ph; }
  private pairDone(a: CardId, b: CardId) { return this.w(a) !== DEFAULT[a] || this.w(b) !== DEFAULT[b]; }
  private partners(c: CardId): CardId[] { if (!this.cardOn(c)) return []; return PAIRS.filter(p => p.includes(c) && !this.pairDone(p[0], p[1]) && this.cardOn(p[0]) && this.cardOn(p[1])).map(p => p[0] === c ? p[1] : p[0]); }
  private live(c: CardId) { return this.partners(c).length > 0; }
  private solved(c: CardId) { return !this.live(c); }
  inLine() { return this.phase === 'in' || this.phase === 'inW'; }
  busyFlight() { return this.phase === 'to' || this.phase === 'toW' || this.phase === 'home' || this.phase === 'bounce'; }
  holding() { return this.carried !== null; }
  private centre(c: StaffCard) { const b = c.bounds(0); return { x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2 }; }
  private dist(c: StaffCard) { const p = this.centre(c); return Math.hypot(p.x - this.s.x, p.y - (this.s.y - 40)); }
  cardBounds() { return Object.entries(this.cards).filter(([id]) => this.cardOn(id as CardId)).map(([, c]) => { const b = c!.bounds(6); return { ...b, x1: b.x1 + 26 }; }); }
  private pickTarget(list: CardId[]): CardId | null {
    const DIRS = ['E', 'SE', 'S', 'SW', 'W', 'NW', 'N', 'NE'];
    const a = DIRS.indexOf(this.s.dir) * Math.PI / 4, fx = Math.cos(a), fy = Math.sin(a);
    let best: CardId | null = null, bs = Infinity;
    for (const id of list) {
      const c = this.cards[id]; if (!c) continue; const d = this.dist(c); if (d > REACH) continue;
      const p = this.centre(c), dx = p.x - this.s.x, dy = p.y - (this.s.y - 40), l = Math.hypot(dx, dy) || 1;
      const dot = (dx * fx + dy * fy) / l;
      const sc = (dot > 0.9 ? -10000 : 0) + d - 220 * dot;
      if (sc < bs) { bs = sc; best = id; }
    }
    return best;
  }
  sendTarget() { return this.pickTarget(this.defs.map(d => d.id).filter(id => this.live(id))); }
  writeTarget() { return this.carried ? this.pickTarget(this.partners(this.carried.from)) : null; }

  private refreshCards() {
    const wt = this.phase === 'carry' ? this.writeTarget() : null;
    for (const d of this.defs) {
      const c = this.cards[d.id]!; const words = this.s.plateById(d.id)?.words ?? d.rec.line.split(' ');
      const st = !this.live(d.id) && this.w(d.id) !== DEFAULT[d.id] ? 'still' : this.inCard === d.id && this.inLine() ? 'open' : wt === d.id ? 'ready' : this.live(d.id) ? 'hidden' : 'still';
      if (c.state !== st || c.words.join(' ') !== words.join(' ')) c.show(words, st);
      c.setBlank(this.carried && this.carried.from === d.id ? SLOT : -1);
      c.setSel(this.inCard === d.id && this.inLine() ? this.sel : -1);
      c.setAwake(this.live(d.id));
      const rig = this.rigs[d.id]!;
      rig.setVisible(this.cardOn(d.id));
      if (d.onBlock) rig.setPosition(this.blockX + d.at.x, RAIL_Y + d.at.y);
      rig.setDepth(this.inCard === d.id && this.inLine() ? 3590 : 2500);
    }
    void this.solved;
  }

  // ---------------------------------------------------------------- input
  input(dt: number, control: boolean, eHeld: boolean) {
    const s = this.s, J = Phaser.Input.Keyboard.JustDown;
    const f = !!this.keyF && J(this.keyF), l = !!this.keyL && J(this.keyL), r = !!this.keyR && J(this.keyR), q = !!this.keyQ && J(this.keyQ);
    if (!control || !s.caretOwned || this.ended) { this.takeT = 0; return; }
    if (this.busyFlight()) { if (q) this.recallQueued = true; this.takeT = 0; return; }
    if (this.inLine()) {
      if (l) this.select(this.sel - 1); if (r) this.select(this.sel + 1);
      if (q) { this.recall(); return; }
    }
    if (this.phase === 'in') {
      if (f) { this.recall(); return; }
      if (eHeld) { this.takeT += dt; if (this.takeT >= TAKE_HOLD) { this.takeT = 0; this.tryTake(); } }
      else this.takeT = Math.max(0, this.takeT - dt * 2);
      return;
    }
    this.takeT = 0;
    if (this.phase === 'inW') { if (f && s.t - this.landedAt > 0.35) this.write(); return; }
    if (q && this.phase === 'carry') { this.recall(); return; }
    if (!f) return;
    if (this.phase === 'carry') { const t = this.writeTarget(); if (t) this.sendTo(t, true); else this.tooFar(); return; }
    if (this.phase === 'idle') { const t = this.sendTarget(); if (t) this.sendTo(t, false); }
  }
  taps = 0;
  private onTap = (p: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]) => {
    const s = this.s;
    if (!p.wasTouch || over.length || !s.caretOwned || this.ended || s.dying || s.busy || s.transitioning) return;
    if (this.busyFlight()) return;
    const hit = (id: CardId) => { const b = this.cards[id]!.bounds(12); return p.x >= b.x0 && p.x <= b.x1 && p.y >= b.y0 && p.y <= b.y1; };
    const reach = (id: CardId) => this.dist(this.cards[id]!) <= REACH;
    this.taps++;
    if (this.inLine() && this.inCard) {
      if (!hit(this.inCard)) { this.recall(); return; }
      const c = this.cards[this.inCard]!;
      let best = -1, bd = Infinity;
      for (let i = 0; i < 3; i++) {
        const w = c.wordBox(i); if (!w) continue;
        const dx = Math.max(0, Math.abs(p.x - w.x) - w.w / 2), dy = Math.abs(p.y - w.y), d = dx * dx + dy * dy * 2;
        if (d < bd && dx < 24 && dy < 22) { bd = d; best = i; }
      }
      if (best < 0) return;
      if (this.phase === 'inW' && best === SLOT && this.sel === SLOT && s.t - this.landedAt > 0.35) this.write(); else this.select(best);
      return;
    }
    if (this.phase === 'idle') { const id = this.defs.map(d => d.id).find(id => this.live(id) && hit(id) && reach(id)); if (id) this.sendTo(id, false); else if (this.defs.some(d => this.cardOn(d.id) && hit(d.id))) this.tooFar(); return; }
    if (this.phase === 'carry' && this.carried) {
      const id = this.partners(this.carried.from).find(id => hit(id) && reach(id));
      if (id) this.sendTo(id, true); else if (hit(this.carried.from)) this.recall(); else if (this.defs.some(d => this.cardOn(d.id) && hit(d.id))) this.tooFar();
    }
  };
  private select(i: number) {
    const k = Phaser.Math.Clamp(i, 0, 2);
    if (k !== this.sel) { this.sel = k; sfx('impact_whoosh', 0.2); this.refreshCards(); }
  }
  private fly(to: { x: number; y: number }, ms: number, done: () => void) {
    const c = this.s.caret; this.s.tweens.killTweensOf(c);
    c.setVisible(true).setAlpha(1); this.s.caretMode = 'travel';
    this.s.tweens.add({ targets: c, x: to.x, y: to.y, duration: ms, ease: 'Cubic.easeOut', onUpdate: () => c.setDepth(3600), onComplete: done });
  }
  private spot(id: CardId, i: number) { const c = this.cards[id]!; return c.caretSpot(i) ?? this.centre(c); }
  private flightMs(id: CardId) { return Math.round(Phaser.Math.Clamp(220 + this.dist(this.cards[id]!) * 0.45, 260, 520)); }
  sendTo(id: CardId, writing: boolean) {
    this.phase = writing ? 'toW' : 'to'; this.sel = 0; this.recallQueued = false; this.inCard = id;
    sfx('impact_whoosh', writing ? 0.5 : 0.4);
    this.fly(this.spot(id, 0), this.flightMs(id), () => {
      this.phase = writing ? 'inW' : 'in'; this.landedAt = this.s.t; this.s.caretMode = 'sent'; this.s.caretWriting = id; this.s.caretSendOnce = true;
      sfx('swap'); this.refreshCards();
      if (this.recallQueued) this.recall();
    });
  }
  private tryTake() {
    const id = this.inCard!; const c = this.cards[id]!; const wd = c.words[this.sel];
    if (this.sel !== SLOT) {
      this.bounces++;
      if (this.s.t - this.wrongSaidAt > 1.2) { this.wrongSaidAt = this.s.t; const p = this.centre(c); this.s.floorText(p.x, p.y - 44, this.sel === 0 ? 'A NAME STAYS PUT' : wd + ' HOLDS THE LINE', '#e8e2d0', 13, 1200); sfx('block'); }
      return;
    }
    this.carried = { word: wd, from: id }; sfx('steal'); this.s.markTut('take');
    this.phase = 'home'; this.s.caretWriting = undefined; this.refreshCards();
    this.fly({ x: this.s.x - 46, y: this.s.y - 56 }, Math.round(Phaser.Math.Clamp(200 + this.dist(c) * 0.4, 240, 460)), () => { this.phase = 'carry'; this.inCard = null; this.s.caretMode = 'follow'; this.refreshCards(); this.recallQueued = false; });
  }
  private tooFar() {
    if (this.s.t - this.wrongSaidAt < 1.0) return; this.wrongSaidAt = this.s.t; this.bounces++;
    this.s.floorText(this.s.x, this.s.y - 120, 'NO LINE TAKES IT HERE', '#e8e2d0', 13, 1000); sfx('block');
  }
  private write() {
    const id = this.inCard!; const c = this.cards[id]!;
    if (!this.carried) { this.recall(); return; }
    if (this.sel !== SLOT) {
      const b = c.wordBox(this.sel); this.bounces++; sfx('impact_bounce', 0.6);
      if (b) this.s.floorText(b.x, b.y - 26, "WON'T FIT THERE", '#e8e2d0', 13, 1100);
      this.wordHome(); this.refreshCards(); return;
    }
    this.trade(this.carried.from, id, this.carried.word, c.words[SLOT]);
  }
  private trade(from: CardId, to: CardId, word: string, back: string) {
    const s = this.s;
    this.setPlate(to, word); this.setPlate(from, back);
    logSwap(s.save, { placed: word, removed: back, room: this.id, plate: to, t: Date.now() });
    logSwap(s.save, { placed: back, removed: word, room: this.id, plate: from, t: Date.now() });
    try { writeSave(s.save); } catch { /* */ }
    this.carried = null; this.phase = 'idle'; this.inCard = null; this.trades++;
    s.caretWriting = undefined; s.caretMode = 'follow'; s.caret.setAlpha(1);
    sfx('swap'); s.cameras.main.shake(120, 0.0025);
    const a = this.cards[to]!.wordBox(SLOT), d = this.cards[from]!.wordBox(SLOT);
    if (a && d) {
      const t = s.add.text(a.x, a.y, back, { fontFamily: '"Barlow Condensed", "Arial Narrow", sans-serif', fontSize: '14px', fontStyle: '800', color: '#12161f', backgroundColor: '#e8e0cc', padding: { x: 3, y: 1 } }).setOrigin(0.5).setDepth(3620);
      s.objs.push(t); s.tweens.add({ targets: t, x: d.x, y: d.y, duration: Math.round(Phaser.Math.Clamp(Math.hypot(d.x - a.x, d.y - a.y) * 0.9, 420, 900)), ease: 'Sine.easeInOut', onComplete: () => t.destroy() });
    }
    this.refreshCards();
    this.onTrade();
  }
  private setPlate(id: CardId, word: string) {
    const p = this.s.plateById(id); if (!p || p.def.slot < 0) return;
    p.setSlotWord(word); this.s.save.plates[id] = word;
  }
  private wordHome() {
    if (!this.carried) return;
    const from = { x: this.slip.x, y: this.slip.y }, d = this.cards[this.carried.from]?.wordBox(SLOT), word = this.carried.word;
    this.carried = null;
    if (d) {
      const t = this.s.add.text(from.x, from.y, word, { fontFamily: '"Barlow Condensed", "Arial Narrow", sans-serif', fontSize: '14px', fontStyle: '800', color: '#12161f', backgroundColor: '#e8e0cc', padding: { x: 3, y: 1 } }).setOrigin(0.5).setDepth(3620);
      this.s.objs.push(t); this.s.tweens.add({ targets: t, x: d.x, y: d.y, alpha: 0.6, duration: 460, ease: 'Sine.easeIn', onComplete: () => t.destroy() });
    }
    this.refreshCards();
  }
  recall(): boolean {
    if (this.busyFlight()) { this.recallQueued = true; return true; }
    if (this.phase === 'idle') return false;
    if (this.carried) this.wordHome();
    this.phase = 'idle'; this.inCard = null; this.recallQueued = false;
    this.s.caretWriting = undefined; this.s.caretMode = 'follow'; this.s.caret.setAlpha(1);
    sfx('impact_whoosh', 0.35); this.refreshCards();
    return true;
  }
  snapAll() {
    const s = this.s; s.tweens.killTweensOf(s.caret);
    this.carried = null; this.recallQueued = false; this.takeT = 0; this.phase = 'idle'; this.inCard = null;
    s.caretWriting = undefined; if (s.caretOwned) { s.caretMode = 'follow'; s.caret.setAlpha(1).setPosition(s.x - 46, s.y - 56); }
    this.refreshCards();
  }
  updateCaretSent(dt: number) {
    const c = this.s.caret; if (!this.inCard || !this.inLine()) return;
    c.setDepth(3600).setAlpha(0.7 + 0.3 * (Math.sin(this.s.t * 7) > -0.3 ? 1 : 0)).setScale(0.5);
    const sp = this.cards[this.inCard]!.caretSpot(this.sel); if (!sp) return;
    c.x += (sp.x - c.x) * Math.min(1, dt * 18); c.y += (sp.y + Math.sin(this.s.t * 5) * 1.2 - c.y) * Math.min(1, dt * 18);
  }

  // ---------------------------------------------------------------- exits
  exitOpen() {
    if (this.ended) return false;
    if (this.id === 'calendar') return this.blockFree() && this.slide >= 1;   // GB-27: opens only once the block has slid away
    if (this.id === 'logroom') return this.clockEarly() && this.s.save.seen.includes('b1_reveal');
    if (this.id === 'standup') return false;
    return true;
  }
  exitTo(): RoomId | null {
    if (this.id === 'b1landing') return 'calendar';
    if (this.id === 'calendar') return 'logroom';
    if (this.id === 'logroom') return 'standup';
    return null;
  }
  /** called by game.ts when Noor steps into this room's exit rect */
  tryExit() {
    const to = this.exitTo(); if (!to) return;
    if (!this.exitOpen()) {
      if (this.s.t - this.wrongSaidAt > 1.6) {
        this.wrongSaidAt = this.s.t;
        this.s.floorText(this.s.x, this.s.y - 110, this.id === 'calendar' ? 'SLOT IS BUSY' : 'NOT YET', '#e8e2d0', 14, 1200); sfx('block', 0.5);
      }
      return;
    }
    this.s.goRoom(to);
  }

  private play(key: string, vol: number) { try { if (this.s.cache.audio.exists(key)) this.s.sound.play(key, { volume: vol * getMasterVolume() }); } catch { /* */ } }

  // ---------------------------------------------------------------- B1 Landing
  private buildLanding() {
    const s = this.s;
    s.dyn.b1Stairs = { x: 20, y: 250, w: 250, h: 250 };
    s.dyn.b1Plant = { x: 940, y: 290, w: 80, h: 40 };
    this.calendarRead = s.save.looked.includes('b1_calendar');
    if (!s.save.seen.includes('b1_in')) {
      s.save.seen.push('b1_in'); writeSave(s.save);
      s.time.delayedCall(900, () => { s.say('fern', 'Down here, everything is booked.', 2600, { box: true }); s.say('noor', 'Who books a basement?', 2000, { box: true }); });
    }
  }
  /** R near the August wall calendar */
  nearCalendar() { const c = B1.landing.calendar; return this.id === 'b1landing' && Math.hypot(this.s.x - c.x, this.s.y - c.y) < 150; }
  readCalendar() {
    const s = this.s;
    if (!s.save.looked.includes('b1_calendar')) s.save.looked.push('b1_calendar');
    this.calendarRead = true; writeSave(s.save);
    s.floorText(B1.landing.calendar.x, 330, 'AUGUST', '#d8e6e6', 18, 1800);
    if (!s.save.seen.includes('b1_fern')) {
      s.save.seen.push('b1_fern'); writeSave(s.save);
      s.time.delayedCall(500, () => { s.say('fern', 'I only grow where someone remembers.', 2800, { box: true }); s.say('noor', 'Remembers what?', 1800, { box: true }); s.say('fern', '...', 1400, { box: true }); });
    }
    return true;
  }

  // ---------------------------------------------------------------- Calendar Hall
  private buildCalendar() {
    const s = this.s;
    s.dyn.b1Table = { x: 80, y: 560, w: 340, h: 110 };
    s.dyn.b1Chair = { x: 440, y: 590, w: 70, h: 60 };
    s.dyn.b1Plant = { x: 870, y: 290, w: 76, h: 36 };
    this.imgBusy = s.add.image(CUT.block_busy.x, CUT.block_busy.y, 'b1_block_busy').setOrigin(0).setDepth(RAIL_Y);
    this.imgFree = s.add.image(CUT.block_free.x + (BLOCK_BUSY_X - BLOCK_FREE_X), CUT.block_free.y, 'b1_block_free').setOrigin(0).setDepth(RAIL_Y);
    s.objs.push(this.imgBusy, this.imgFree);
    const free = this.blockFree();
    this.slide = free ? 1 : 0;
    this.blockX = free ? BLOCK_FREE_X : BLOCK_BUSY_X;
    if (free && s.bg.free) s.bg.free.setAlpha(1);
    if (!s.save.seen.includes('b1_hall')) {
      s.save.seen.push('b1_hall'); writeSave(s.save);
      s.time.delayedCall(900, () => s.say('fern', 'That block holds the slot. It says BUSY.', 2800, { box: true }));
    }
  }
  private placeBlock() {
    const dx = this.blockX - BLOCK_BUSY_X;
    this.imgBusy?.setX(CUT.block_busy.x + dx).setAlpha(1 - this.slide);
    this.imgFree?.setX(CUT.block_free.x + (BLOCK_BUSY_X - BLOCK_FREE_X) + dx).setAlpha(this.slide);
    // the collider: the block's footprint on the rail line (thin in depth, so it reads as a partition across the lane)
    this.s.dyn.b1Block = { x: this.blockX - BLOCK_HALF_W, y: RAIL_Y - 26, w: BLOCK_HALF_W * 2, h: 30 };
    // GB-27: while SLOT IS BUSY the Calendar Block gates the whole room: an invisible full-height barrier from the back
    // wall to the south edge at the block's parked-BUSY span, so Noor cannot walk round its top or bottom to the Log Room
    // door. It lifts once SLOT IS FREE and the block has slid fully west.
    const gate = !this.blockFree() || this.slide < 1;
    // (a slim 40 px strip: wide enough that a dash cannot tunnel it, slim enough that unstick() can free anyone dropped inside)
    this.s.dyn.b1Gate = gate ? { x: BLOCK_BUSY_X - 20, y: 0, w: 40, h: 720 } : null;
  }
  private updateCalendar(dt: number) {
    const s = this.s;
    const free = this.blockFree();
    if (free && this.slideT < 0 && this.slide < 1) { this.slideT = 0; this.slideFrom = this.blockX; }
    if (this.slideT >= 0 && this.slide < 1) {
      this.slideT += dt;
      const k = Math.min(1, this.slideT / 2.2), e = k * k * (3 - 2 * k);
      this.blockX = this.slideFrom + (BLOCK_FREE_X - this.slideFrom) * e;
      this.slide = k >= 1 ? 1 : Math.max(this.slide, e);
      if (s.bg.free) s.bg.free.setAlpha(e);
      if (k >= 1) { this.slideT = -2; this.play('b1_clack', 0.6); this.unlockCue(); }
    }
    if (!free) {
      // push Noor out if she stands inside the block footprint
      const b = s.dyn.b1Block;
      if (b && s.x > b.x - 6 && s.x < b.x + b.w + 6 && s.y > b.y - 4 && s.y < b.y + b.h + 4) s.slide(0, s.y < RAIL_Y - 10 ? -12 : 12);
      this.updateBlockClose(dt);
    } else { this.cbState = 'idle'; }
    this.placeBlock();
    // tells and lane marks
    const g = this.g; g.clear();
    this.drawGateBarrier();
    if (!free && (this.cbState === 'tell' || this.cbState === 'close')) {
      const x0 = Math.min(this.cbFrom, this.cbTo) - BLOCK_HALF_W, x1 = Math.max(this.cbFrom, this.cbTo) + BLOCK_HALF_W;
      const k = this.cbState === 'tell' ? Math.min(1, this.cbT / 0.9) : 1;
      g.fillStyle(AMBER, 0.10 + 0.12 * k); g.fillRect(x0, RAIL_Y - 40, (x1 - x0) * k, 84);
      g.lineStyle(2, AMBER, 0.55 + 0.3 * Math.sin(s.t * 10)); g.strokeRect(x0, RAIL_Y - 40, x1 - x0, 84);
    }
  }
  // GB-29: the Calendar Block gate, drawn. While SLOT IS BUSY a visible floor barrier drops south from the block's base
  // across the whole south aisle, centred on the b1Gate collision strip (x 620-660): an anodized dark floor channel with a
  // slender amber beam, short rectangular posts and BUSY tick marks. A faint rail track runs west along the block's base
  // line to where the block parks, so the barrier reads as something that slides left with the block. Once SLOT IS FREE the
  // barrier rides west with the block, turns teal and retracts up into its base, gone exactly when b1Gate lifts (slide >= 1).
  private gateBusy?: Phaser.GameObjects.Text; private gateFree?: Phaser.GameObjects.Text;
  private drawGateBarrier() {
    const s = this.s, g = this.g;
    const free = this.blockFree();
    const k = free ? Math.min(1, this.slide) : 0;
    if (!this.gateBusy) {
      const st = { fontFamily: 'IBM Plex Mono', fontSize: '13px', fontStyle: 'bold', color: '#ffc27a', letterSpacing: 2, backgroundColor: 'rgba(6,10,14,0.82)', padding: { x: 6, y: 2 }, stroke: '#05080b', strokeThickness: 2 } as Phaser.Types.GameObjects.Text.TextStyle;
      this.gateBusy = s.add.text(0, 0, 'BUSY', st).setOrigin(0.5).setDepth(-895);
      this.gateFree = s.add.text(0, 0, 'FREE', { ...st, color: '#a8fff2' }).setOrigin(0.5).setDepth(-895);
      s.objs.push(this.gateBusy, this.gateFree);
    }
    const tb = this.gateBusy!, tf = this.gateFree!;
    if (k >= 1) { tb.setVisible(false); tf.setVisible(false); return; }
    const cx = free ? this.blockX : BLOCK_BUSY_X;
    const mix = (a: number, b: number) => {
      const ch = (sh: number) => Math.round(((a >> sh) & 255) + (((b >> sh) & 255) - ((a >> sh) & 255)) * k);
      return (ch(16) << 16) | (ch(8) << 8) | ch(0);
    };
    const col = mix(AMBER, TEAL);
    const y0 = 478;                          // right under the block's feet (the feet end at ~476)
    const yEnd = 692;                        // bottom of the walkable floor (walk rect ends at 690)
    const y1 = y0 + (yEnd - y0) * (1 - k);    // retracts up into the base as the block slides
    const a = 1 - 0.35 * k;
    // west rail track: a faint recessed channel along the base line, from the parked-west spot to the barrier
    const tx0 = BLOCK_FREE_X - 6, tx1 = cx;
    if (tx1 - tx0 > 8) {
      const ty = RAIL_Y;   // the block's own floor rail line, so the track continues it west
      g.fillStyle(0x0d1216, 0.55 * a); g.fillRect(tx0, ty - 5, tx1 - tx0, 10);
      g.lineStyle(1, 0x9aaab4, 0.40 * a); g.lineBetween(tx0, ty - 5, tx1, ty - 5); g.lineBetween(tx0, ty + 5, tx1, ty + 5);
      g.fillStyle(0x9aaab4, 0.45 * a); g.fillRect(tx0, ty - 9, 2, 18);
      if (!free) { g.fillStyle(AMBER, 0.5); for (let x = tx0 + 26; x < tx1 - 22; x += 34) g.fillRect(x, ty - 1, 12, 2); }
    }
    if (y1 - y0 > 3) {
      const len = y1 - y0;
      // faint amber/teal floor wash either side of the channel, so the line reads across the aisle
      g.fillStyle(col, 0.07 * a); g.fillRect(cx - 20, y0, 40, len);
      // anodized dark channel
      g.fillStyle(0x0c1014, 0.88 * a); g.fillRect(cx - 9, y0, 18, len);
      g.fillStyle(0x2a343c, 0.9 * a); g.fillRect(cx - 9, y0, 2, len); g.fillRect(cx + 7, y0, 2, len);
      // slender lit beam
      g.fillStyle(col, 0.85 * a); g.fillRect(cx - 1.5, y0 + 2, 3, len - 4);
      g.fillStyle(0xfff1dc, 0.35 * a); g.fillRect(cx - 0.5, y0 + 2, 1, len - 4);
      // rectangular posts straddling the channel, and BUSY tick marks reaching out to the collision strip edges
      for (let y = y0 + 26; y < y1 - 8; y += 38) {
        // posts: short raised blocks set into the channel either side of the beam (not cross-rungs)
        g.fillStyle(0x232d35, 0.95 * a); g.fillRect(cx - 7, y - 6, 5, 12); g.fillRect(cx + 2, y - 6, 5, 12);
        g.lineStyle(1, 0x55636d, 0.9 * a); g.strokeRect(cx - 7, y - 6, 5, 12); g.strokeRect(cx + 2, y - 6, 5, 12);
        g.fillStyle(col, 0.9 * a); g.fillRect(cx - 6, y - 1, 3, 2); g.fillRect(cx + 3, y - 1, 3, 2);
        // BUSY tick marks out to the edges of the collision strip
        g.fillStyle(col, 0.7 * a); g.fillRect(cx - 20, y - 1, 10, 2); g.fillRect(cx + 10, y - 1, 10, 2);
      }
      // end shoe at the south end of the barrier
      if (len > 20) { g.fillStyle(0x1b232a, 0.95 * a); g.fillRect(cx - 14, y1 - 7, 28, 7); g.fillStyle(col, 0.9 * a); g.fillRect(cx - 14, y1 - 7, 28, 2); }
    }
    // base plate where the barrier meets the block, with the BUSY / FREE tag beside it
    g.fillStyle(0x1b232a, 0.95); g.fillRect(cx - 16, y0 - 7, 32, 12);
    g.lineStyle(1, 0x4a5862, 0.9); g.strokeRect(cx - 16, y0 - 7, 32, 12);
    g.fillStyle(col, 0.9); g.fillRect(cx - 12, y0 - 2, 24, 3);
    tb.setPosition(cx + 42, y0 + 12).setVisible(k < 0.5).setAlpha(1 - k * 2);
    tf.setPosition(cx + 42, y0 + 12).setVisible(k >= 0.5).setAlpha((k - 0.5) * 2 * a);
  }

  /** GB-27: the Log Room door unlocks: a teal light strip runs down both jambs of the doorway, a teal threshold line
   *  lights, and the door chime plays. Rectangular shapes only. */
  doorUnlocked = false;
  private unlockCue() {
    const s = this.s; this.doorUnlocked = true;
    this.play('b1_turn', 0.7);
    const dx = B1.calendar.doorE.x;
    const g = s.add.graphics().setDepth(2400); s.objs.push(g);
    const st = { k: 0, a: 1 };
    const draw = () => {
      g.clear();
      const h = 200 * st.k;
      g.fillStyle(TEAL, 0.95 * st.a); g.fillRect(dx - 66, 262 - h, 5, h); g.fillRect(dx + 61, 262 - h, 5, h);
      g.fillStyle(TEAL, 0.8 * st.a); g.fillRect(dx - 66, 262, 132 * st.k, 4);
      g.fillStyle(TEAL, 0.10 * st.a * st.k); g.fillRect(dx - 80, 262, 160, 60);
    };
    s.tweens.add({ targets: st, k: 1, duration: 520, ease: 'Cubic.easeOut', onUpdate: draw });
    s.tweens.add({ targets: st, a: 0.35, duration: 900, delay: 700, yoyo: true, repeat: 1, onUpdate: draw });
    s.tweens.add({ targets: st, a: 0, duration: 1200, delay: 2600, onUpdate: draw, onComplete: () => g.destroy() });
    s.floorText(dx, 318, 'LOG ROOM OPEN', '#8fe6da', 15, 1800);
  }
  private updateBlockClose(dt: number) {
    const s = this.s;
    const armed = this.graceT <= 0 && !this.calm && !s.dying && !s.busy;
    const near = Math.abs(s.y - RAIL_Y) < 150 && Math.abs(s.x - this.blockX) < 380;
    if (this.cbState === 'idle') {
      this.blockX = BLOCK_BUSY_X;
      this.cbCool -= dt;
      if (armed && near && this.cbCool <= 0) {
        this.cbState = 'tell'; this.cbT = 0; this.cbHit = false;
        this.cbDir = s.x < BLOCK_BUSY_X ? -1 : 1;
        this.cbFrom = BLOCK_BUSY_X; this.cbTo = Phaser.Math.Clamp(s.x, BLOCK_BUSY_X - 230, BLOCK_BUSY_X + 230);
        if (Math.abs(this.cbTo - BLOCK_BUSY_X) < 90) this.cbTo = BLOCK_BUSY_X + this.cbDir * 90;
        this.play('b1_rail', 0.5);
      }
      return;
    }
    this.cbT += dt;
    if (this.cbState === 'tell') { if (this.cbT >= 0.9) { this.cbState = 'close'; this.cbT = 0; this.cbCloses++; } return; }
    if (this.cbState === 'close') {
      const k = Math.min(1, this.cbT / 0.75), e = k * k * (3 - 2 * k);
      this.blockX = this.cbFrom + (this.cbTo - this.cbFrom) * e;
      const b = s.dyn.b1Block;
      if (b && !this.cbHit && Math.abs(s.x - this.blockX) < BLOCK_HALF_W + 14 && Math.abs(s.y - (RAIL_Y - 11)) < 34) {
        this.cbHit = true;
        s.slide(this.cbDir * 70, 0);
        if (s.hurtNoor('calendar block')) this.cbHits++;
      } else if (b && Math.abs(s.x - this.blockX) < BLOCK_HALF_W + 10 && Math.abs(s.y - (RAIL_Y - 11)) < 30) s.slide(this.cbDir * 40 * dt * 10, 0);
      if (k >= 1) { this.cbState = 'hold'; this.cbT = 0; this.play('b1_clack', 0.5); }
      return;
    }
    if (this.cbState === 'hold') { if (this.cbT > 0.7) { this.cbState = 'return'; this.cbT = 0; } return; }
    if (this.cbState === 'return') {
      const k = Math.min(1, this.cbT / 0.9), e = k * k * (3 - 2 * k);
      this.blockX = this.cbTo + (BLOCK_BUSY_X - this.cbTo) * e;
      // returning: push Noor along, never trap her
      if (Math.abs(s.x - this.blockX) < BLOCK_HALF_W + 10 && Math.abs(s.y - (RAIL_Y - 11)) < 30) s.slide(-this.cbDir * 6, 0);
      if (k >= 1) { this.cbState = 'idle'; this.cbCool = 2.6; }
    }
  }

  // GB-30: Calendar Hall clue. If Noor bumps the BUSY barrier twice while carrying nothing, a small Fern sticky note
  // slides in by the barrier with an arrow pointing west to the LANDING DOOR card (ROOM IS FREE), and that card pulses.
  private bumpN = 0; private bumpTouch = false; private bumpNote?: Phaser.GameObjects.Container; private bumpPulse = 0;
  barrierHints = 0;
  private updateBarrierBump() {
    const s = this.s;
    this.bumpPulse = Math.max(0, this.bumpPulse - 0.016);
    if (this.blockFree()) { this.bumpN = 0; this.bumpTouch = false; return; }
    const touching = s.x > BLOCK_BUSY_X - 20 - 26 && s.x <= BLOCK_BUSY_X - 20 + 2;
    if (touching && !this.bumpTouch) {
      this.bumpTouch = true;
      if (!this.carried) this.bumpN++;
      this.bumpPulse = 0.5;
      if (this.bumpN >= 2 && !this.carried) { this.bumpN = 0; this.showBarrierHint(); }
    } else if (!touching && s.x < BLOCK_BUSY_X - 60) this.bumpTouch = false;
    if (this.bumpPulse > 0) {
      const g = this.g;
      g.fillStyle(0xfff1dc, 0.35 * Math.min(1, this.bumpPulse / 0.5)); g.fillRect(BLOCK_BUSY_X - 9, 478, 18, 214);
    }
  }
  private showBarrierHint() {
    const s = this.s; this.barrierHints++;
    this.bumpNote?.destroy();
    const c = s.add.container(BLOCK_BUSY_X - 40, 520).setDepth(3200).setAlpha(0);
    const g = s.add.graphics();
    const t1 = s.add.text(-8, -12, 'The door on the left holds FREE.', { fontFamily: '"Barlow Condensed", "Arial Narrow", sans-serif', fontSize: '17px', fontStyle: '700', color: '#2a2416' }).setOrigin(1, 0.5);
    const t2 = s.add.text(-8, 10, 'Take it, write it on the block.', { fontFamily: '"Barlow Condensed", "Arial Narrow", sans-serif', fontSize: '15px', fontStyle: '600', color: '#4a3e28' }).setOrigin(1, 0.5);
    const w = Math.max(t1.width, t2.width) + 50;
    g.fillStyle(0x000000, 0.3); g.fillRect(-w + 4, -28, w, 58);
    g.fillStyle(0xf3e3a6, 1); g.fillRect(-w, -32, w, 58);
    g.fillStyle(0xd9c47e, 1); g.fillRect(-w, 20, w, 6);
    g.fillStyle(0x2a2416, 0.9); g.fillRect(-w + 22, -3, 18, 4);
    g.fillTriangle(-w + 12, -1, -w + 24, -9, -w + 24, 7);
    c.add([g, t1, t2]); s.objs.push(c); this.bumpNote = c;
    s.tweens.add({ targets: c, alpha: 1, x: BLOCK_BUSY_X - 52, duration: 350, ease: 'Cubic.easeOut' });
    s.tweens.add({ targets: c, alpha: 0, duration: 500, delay: 4800, onComplete: () => { if (this.bumpNote === c) this.bumpNote = undefined; c.destroy(); } });
    this.bumpPulse = 3.5;
    s.say('fern', 'It won\u2019t move while it says BUSY. The left door says FREE.', 3000, { box: true });
  }
  private sweepTexts: Phaser.GameObjects.Text[] = []; private sweepTextN = 0;
  private sweepText(_g: Phaser.GameObjects.Graphics, str: string, x: number, y: number, alpha: number) {
    const s = this.s;
    let t = this.sweepTexts[this.sweepTextN];
    if (!t || !t.active) {
      t = s.add.text(0, 0, str, { fontFamily: 'IBM Plex Mono', fontSize: '13px', fontStyle: 'bold', color: '#ffc27a', backgroundColor: 'rgba(6,10,14,0.82)', padding: { x: 5, y: 2 }, stroke: '#05080b', strokeThickness: 2 }).setOrigin(0.5).setDepth(-895);
      s.objs.push(t); this.sweepTexts[this.sweepTextN] = t;
    }
    this.sweepTextN++;
    t.setText(str).setPosition(x, y).setAlpha(alpha).setVisible(true);
  }
  private hideSweepTexts(from = 0) { for (let i = from; i < this.sweepTexts.length; i++) this.sweepTexts[i]?.setVisible(false); }
  /** rectangular corner brackets at the lane ends (and, while retracting, at the receding ends) */
  private sweepBrackets(g: Phaser.GameObjects.Graphics, b: { x: number; y: number; w: number; h: number }, horiz: boolean, alpha: number, ext: number, srcX = 0, srcY = 0) {
    if (alpha <= 0.01) return;
    const L = 16;
    let x0 = b.x, x1 = b.x + b.w, y0 = b.y, y1 = b.y + b.h;
    if (horiz && ext < 1) { x0 = Math.min(srcX, srcX + (b.x - srcX) * ext, srcX + (b.x + b.w - srcX) * ext); x1 = Math.max(srcX, srcX + (b.x - srcX) * ext, srcX + (b.x + b.w - srcX) * ext); }
    if (!horiz && ext < 1) { y0 = Math.min(srcY, srcY + (b.y - srcY) * ext, srcY + (b.y + b.h - srcY) * ext); y1 = Math.max(srcY, srcY + (b.y - srcY) * ext, srcY + (b.y + b.h - srcY) * ext); }
    g.lineStyle(2, AMBER, alpha);
    for (const [cx, sx] of [[x0, 1], [x1, -1]] as [number, number][]) for (const [cy, sy] of [[y0, 1], [y1, -1]] as [number, number][]) {
      g.lineBetween(cx, cy, cx + sx * L, cy); g.lineBetween(cx, cy, cx, cy + sy * L);
    }
  }
  private slowFx?: Phaser.GameObjects.Graphics; private slowTag?: Phaser.GameObjects.Text;
  slowShown = false;
  private drawSlowFx(on: boolean) {
    const s = this.s;
    if (!this.slowFx) { this.slowFx = s.add.graphics().setDepth(3002); s.objs.push(this.slowFx);
      this.slowTag = s.add.text(0, 0, 'LATE', { fontFamily: '"Barlow Condensed", "Arial Narrow", sans-serif', fontSize: '16px', fontStyle: '800', color: '#ffb347', letterSpacing: 2, backgroundColor: 'rgba(6,10,14,0.84)', padding: { x: 7, y: 2 }, stroke: '#05080b', strokeThickness: 3 } as Phaser.Types.GameObjects.Text.TextStyle).setOrigin(0.5).setDepth(3002); s.objs.push(this.slowTag); }
    const g = this.slowFx; g.clear();
    this.slowShown = on;
    if (!on) { this.slowTag!.setVisible(false); if (this.slowTinted) { s.noor.clearTint(); this.slowTinted = false; } return; }
    const x = s.x, y = s.y, w = 30, top = y - 92, bot = y + 6, L = 9;
    const a = 0.65 + 0.3 * Math.sin(s.t * 6);
    g.lineStyle(2, AMBER, a);
    for (const [cx, sxx] of [[x - w, 1], [x + w, -1]] as [number, number][]) for (const [cy, syy] of [[top, 1], [bot, -1]] as [number, number][]) {
      g.lineBetween(cx, cy, cx + sxx * L, cy); g.lineBetween(cx, cy, cx, cy + syy * L);
    }
    // slow "afterimage" ticks trailing behind her feet
    g.fillStyle(AMBER, 0.35); g.fillRect(x - 18, y + 9, 36, 2);
    this.slowTag!.setVisible(true).setPosition(x, top - 10).setAlpha(a);
    if (!s.dying) { s.noor.setTint(0xf2c49a); this.slowTinted = true; }
  }
  private slowTinted = false;

  // ---------------------------------------------------------------- The Log Room
  private buildLog() {
    const s = this.s;
    s.dyn.b1Table = { x: 370, y: 440, w: 460, h: 110 };
    s.dyn.b1Clock = { x: 858, y: 420, w: 96, h: 56 };
    s.dyn.b1Plant = { x: 56, y: 530, w: 70, h: 40 };
    const calm = this.clockEarly();
    if (calm && s.bg.calm) s.bg.calm.setAlpha(1);
    this.revealed = s.save.seen.includes('b1_reveal');
    // GB-30: the calm plate also lights the STANDUP door teal, but the door only opens once the log has been read.
    // Until then the shut door from the base plate is laid back over it, so the door never looks open while it says NOT YET.
    if (s.textures.exists('bg_logroom_base')) {
      this.doorShut = s.add.image(0, 0, 'bg_logroom_base').setOrigin(0).setDepth(-999.5);
      this.doorShut.setCrop(1004, 40, 246, 384);
      s.objs.push(this.doorShut);
    }
    this.doorLockG = s.add.graphics().setDepth(-999.4); s.objs.push(this.doorLockG);
    this.syncLogDoor(true);
    if (!s.save.seen.includes('b1_log')) {
      s.save.seen.push('b1_log'); writeSave(s.save);
      s.time.delayedCall(900, () => s.say('fern', 'The clock keeps every meeting late.', 2600, { box: true }));
    }
    if (calm && !this.revealed) s.time.delayedCall(600, () => { /* the log waits to be read */ });
  }
  nearLog() { const c = B1.log.openLog; return this.id === 'logroom' && this.clockEarly() && !this.revealed && Math.hypot(this.s.x - c.x, this.s.y - c.y) < 130; }
  private updateLog(dt: number) {
    const s = this.s;
    const calm = this.clockEarly();
    this.slowT = Math.max(0, this.slowT - dt);
    s.b1Slow = this.slowT > 0 && !calm ? 0.55 : 1;
    const g = this.g; g.clear();
    this.sweepTextN = 0;
    if (calm) { this.bands = []; this.hideSweepTexts(); this.drawSlowFx(false); s.b1Slow = 1; return; }
    const armed = this.graceT <= 0 && !this.calm && !s.dying && !s.busy;
    this.bandCool -= dt;
    if (armed && this.bandCool <= 0 && Math.hypot(s.x - B1.log.clock.x, s.y - B1.log.clock.y) < 620) {
      this.bandCool = 3.1 + Math.random() * 0.6; this.bandsMade++;
      // GB-30: a straight lane across the floor through Noor's quadrant: horizontal or vertical, alternating, slightly
      // offset so it is aimed near her rather than always exactly on her
      const horiz = this.bandsMade % 2 === 1;
      const off = (Math.random() - 0.5) * 36;
      const band = horiz ? { x: 60, y: Phaser.Math.Clamp(s.y + off, 330, 650) - 46, w: 1160, h: 92 }
        : { x: Phaser.Math.Clamp(s.x + off, 120, 1160) - 60, y: 280, w: 120, h: 420 };
      this.bands.push({ ...band, t: 0, life: SWEEP_HOLD, snapped: false });
      this.play('b1_tick', 0.55);
    }
    // GB-30: the Meeting Clock sweep is a 2-stage attack:
    //   1. wind-up (0.75 s): an amber glint runs down the clock face, guide ticks snap out along the lane edges, crisp ticks
    //   2. snap: a sharp amber pulse runs the length of the lane; Noor still inside takes 1 HP + knockback out of the lane
    //      + a brief slow (dash i-frames and post-hit invulnerability are respected by hurtNoor)
    //   then the beam holds briefly, retracts into the monolith and dissipates.
    const ck = B1.log.clock;
    let slowNow = this.slowT > 0;
    for (const b of this.bands) {
      b.t += dt;
      const horiz = b.w > b.h;
      const life = SWEEP_TELL + b.life, out = 0.55;
      const active = b.t >= SWEEP_TELL;
      const fade = b.t > life - out ? Math.max(0, (life - b.t) / out) : 1;
      const srcX = horiz ? ck.x : Math.max(b.x, Math.min(b.x + b.w, ck.x));
      const srcY = horiz ? Math.max(b.y, Math.min(b.y + b.h, ck.y + 20)) : ck.y + 30;
      if (!active) {
        const k = Math.min(1, b.t / SWEEP_TELL);
        const gy = ck.y - 70 + 110 * k;
        g.fillStyle(0xffd9a0, 0.85 * (1 - k * 0.3)); g.fillRect(ck.x - 26, gy, 52, 3);
        g.fillStyle(AMBER, 0.25); g.fillRect(ck.x - 26, gy - 8, 52, 8);
        const N = 14;
        for (let i = 0; i < N; i++) {
          const on = k * (N + 2) > i;
          if (!on) continue;
          const pop = Math.min(1, (k * (N + 2) - i) / 1.5);
          if (horiz) {
            const span = b.w, x = b.x + (i + 0.5) * span / N;
            for (const ey of [b.y, b.y + b.h]) { g.fillStyle(AMBER, 0.35 + 0.5 * pop); g.fillRect(x - 5, ey - 1.5, 10 * pop + 1, 3); }
          } else {
            const span = b.h, y = b.y + (i + 0.5) * span / N;
            for (const ex of [b.x, b.x + b.w]) { g.fillStyle(AMBER, 0.35 + 0.5 * pop); g.fillRect(ex - 1.5, y - 5, 3, 10 * pop + 1); }
          }
        }
        this.sweepBrackets(g, b, horiz, 0.8 * k, 1);
        if (k > 0.6) {
          const fl = Math.sin(b.t * 40) > 0 ? 0.8 : 0.3;
          g.lineStyle(2, 0xffd9a0, fl);
          if (horiz) { g.lineBetween(b.x, b.y, b.x + b.w, b.y); g.lineBetween(b.x, b.y + b.h, b.x + b.w, b.y + b.h); }
          else { g.lineBetween(b.x, b.y, b.x, b.y + b.h); g.lineBetween(b.x + b.w, b.y, b.x + b.w, b.y + b.h); }
        }
        g.fillStyle(0xffc890, 0.5 * k);
        if (horiz) { const x0 = srcX + (b.x - srcX) * k, x1 = srcX + (b.x + b.w - srcX) * k; g.fillRect(Math.min(x0, x1), srcY - 1, Math.abs(x1 - x0), 2); }
        else { const y0 = srcY + (b.y - srcY) * k, y1 = srcY + (b.y + b.h - srcY) * k; g.fillRect(srcX - 1, Math.min(y0, y1), 2, Math.abs(y1 - y0)); }
        if (!b.tick2 && k > 0.5) { b.tick2 = true; this.play('b1_tick', 0.4); }
        continue;
      }
      if (!b.snapped) {
        b.snapped = true; b.snapT = 0;
        this.play('b1_clack', 0.7); sfx('impact_whoosh', 0.35);
        const inside = s.x > b.x && s.x < b.x + b.w && s.y > b.y && s.y < b.y + b.h;
        if (inside && armed) {
          if (s.hurtNoor('meeting clock')) {
            this.sweepHits++;
            if (horiz) s.slide(0, (s.y < b.y + b.h / 2 ? -1 : 1) * 70); else s.slide((s.x < b.x + b.w / 2 ? -1 : 1) * 70, 0);
            this.slowT = 1.0;
          }
        }
      }
      b.snapT = (b.snapT ?? 0) + dt;
      const snapFlash = Math.max(0, 1 - b.snapT / 0.28);
      const ext = fade;
      const lx0 = horiz ? srcX + (b.x - srcX) * ext : b.x, lx1 = horiz ? srcX + (b.x + b.w - srcX) * ext : b.x + b.w;
      const ly0 = horiz ? b.y : srcY + (b.y - srcY) * ext, ly1 = horiz ? b.y + b.h : srcY + (b.y + b.h - srcY) * ext;
      const X0 = Math.min(lx0, lx1), X1 = Math.max(lx0, lx1), Y0 = Math.min(ly0, ly1), Y1 = Math.max(ly0, ly1);
      const steps = 6;
      for (let i = 0; i < steps; i++) {
        const f = (i + 1) / steps, al = (0.07 + 0.16 * snapFlash) * (1 - i / steps) * fade + 0.015 * fade;
        if (horiz) { const cy = (b.y + b.y + b.h) / 2, hh = b.h * f; g.fillStyle(AMBER, al); g.fillRect(X0, cy - hh / 2, X1 - X0, hh); }
        else { const cx = (b.x + b.x + b.w) / 2, ww = b.w * f; g.fillStyle(AMBER, al); g.fillRect(cx - ww / 2, Y0, ww, Y1 - Y0); }
      }
      if (snapFlash > 0) {
        g.fillStyle(0xfff4dc, 0.7 * snapFlash);
        if (horiz) g.fillRect(X0, b.y + 4, X1 - X0, b.h - 8); else g.fillRect(b.x + 4, Y0, b.w - 8, Y1 - Y0);
        g.fillStyle(0xffffff, 0.5 * snapFlash);
        if (horiz) g.fillRect(X0, (b.y + b.h) / 2 - 3, X1 - X0, 6); else g.fillRect((b.x + b.w) / 2 - 3, Y0, 6, Y1 - Y0);
      }
      const pulse = 0.55 + 0.25 * Math.sin(s.t * 9);
      g.fillStyle(0xffd9a0, pulse * fade);
      if (horiz) g.fillRect(X0, srcY - 1, X1 - X0, 2); else g.fillRect(srcX - 1, Y0, 2, Y1 - Y0);
      const gap = 26;
      if (horiz) {
        for (let row = 0; row < 3; row++) {
          const yy = b.y + 14 + row * ((b.h - 28) / 2);
          const off = ((s.t * (70 + row * 25) + row * 9) % gap);
          for (let x = X0 + off - gap; x < X1; x += gap) {
            const xa = Math.max(X0, x), xb = Math.min(X1, x + 13);
            if (xb > xa) { g.fillStyle(0xffc890, (0.55 - row * 0.12) * fade); g.fillRect(xa, yy, xb - xa, 2); }
          }
        }
      } else {
        for (let col = 0; col < 3; col++) {
          const xx = b.x + 16 + col * ((b.w - 32) / 2);
          const off = ((s.t * (70 + col * 25) + col * 9) % gap);
          for (let y = Y0 + off - gap; y < Y1; y += gap) {
            const ya = Math.max(Y0, y), yb = Math.min(Y1, y + 13);
            if (yb > ya) { g.fillStyle(0xffc890, (0.55 - col * 0.12) * fade); g.fillRect(xx, ya, 2, yb - ya); }
          }
        }
      }
      const marks = ['11:47', '|', '11:48', '|', 'LATE', '|'];
      const drift = (s.t * 40) % 120;
      for (let i = 0; i < 10; i++) {
        const m = marks[i % marks.length];
        if (horiz) {
          const x = X0 + ((i * 120 + drift) % Math.max(1, X1 - X0));
          const yy = i % 2 ? b.y + b.h - 12 : b.y + 4;
          if (m === '|') { g.fillStyle(0xffe2b8, 0.7 * fade); g.fillRect(x, yy, 2, 8); }
          else this.sweepText(g, m, x, yy + 4, 0.75 * fade);
        } else {
          const y = Y0 + ((i * 120 + drift) % Math.max(1, Y1 - Y0));
          const xx = i % 2 ? b.x + b.w - 4 : b.x + 4;
          if (m === '|') { g.fillStyle(0xffe2b8, 0.7 * fade); g.fillRect(xx - 4, y, 8, 2); }
          else this.sweepText(g, m, xx + (i % 2 ? -22 : 22), y, 0.75 * fade);
        }
      }
      this.sweepBrackets(g, b, horiz, 0.9 * fade, ext, srcX, srcY);
      if (s.x > b.x && s.x < b.x + b.w && s.y > b.y && s.y < b.y + b.h && fade > 0.2) { s.b1Slow = 0.5; slowNow = true; }
    }
    this.drawSlowFx(slowNow); this.hideSweepTexts(this.sweepTextN);
    this.bands = this.bands.filter(b => b.t < SWEEP_TELL + b.life);
  }
  private updateLogDoor(dt: number) {
    const s = this.s, g = this.doorLockG;
    if (this.doorUnlockT >= 0 && this.doorShut) {
      this.doorUnlockT += dt;
      const k = Math.min(1, this.doorUnlockT / 1.1);
      this.doorShut.setAlpha(1 - k);
      if (k >= 1) { this.doorShut.setVisible(false); this.doorUnlockT = -2; this.play('b1_turn', 0.6); }
    }
    if (!g) return;
    g.clear();
    const locked = !(this.clockEarly() && this.revealed);
    if (!locked) return;
    // amber lock bar across the shut leaf + a small amber lock indicator by the handle (rectangular shapes only)
    const a = 0.75 + 0.2 * Math.sin(s.t * 3);
    g.fillStyle(0x1a1208, 0.55); g.fillRect(1066, 164, 128, 9);
    g.fillStyle(AMBER, a); g.fillRect(1068, 166, 124, 5);
    g.fillStyle(0xffd9a0, 0.6 * a); g.fillRect(1070, 167, 120, 1.5);
    g.fillStyle(0x1a1208, 0.8); g.fillRect(1122, 150, 16, 14);
    g.fillStyle(AMBER, a); g.fillRect(1124, 152, 12, 10);
    g.fillStyle(0x1a1208, 1); g.fillRect(1128, 155, 4, 4);
  }
  /** the open log can be read while the clock is calm and it has not been read yet */
  logReadable() { return this.id === 'logroom' && this.clockEarly() && !this.revealed && !this.revealRunning; }
  private readChip?: InteractChip; private bookGlow?: Phaser.GameObjects.Graphics;
  readPromptShown = false;
  private updateReadPrompt() {
    const s = this.s;
    if (!this.readChip) {
      this.readChip = new InteractChip(s, 9006, true); s.objs.push(this.readChip.root);
      this.bookGlow = s.add.graphics().setDepth(-880); s.objs.push(this.bookGlow);
    }
    const on = this.logReadable() && !s.busy && !s.dying && !this.ended;
    this.readPromptShown = on;
    const g = this.bookGlow!; g.clear();
    if (!on) { this.readChip.hide(); return; }
    const c = B1.log.openLog;
    // warm beacon on the open book: a soft pool under it and pulsing corner brackets around the pages
    const p = 0.5 + 0.5 * Math.sin(s.t * 3.2);
    g.fillStyle(0xffd9a0, 0.10 + 0.08 * p); g.fillRect(c.x - 62, 392, 124, 36);
    g.fillStyle(0xfff1d0, 0.10 + 0.10 * p); g.fillRect(c.x - 44, 398, 88, 24);
    const L = 10, x0 = c.x - 66, x1 = c.x + 66, y0 = 386, y1 = 432;
    g.lineStyle(2.5, 0xffd9a0, 0.55 + 0.4 * p);
    for (const [cx, sx] of [[x0, 1], [x1, -1]] as [number, number][]) for (const [cy, sy] of [[y0, 1], [y1, -1]] as [number, number][]) {
      g.lineBetween(cx, cy, cx + sx * L, cy); g.lineBetween(cx, cy, cx, cy + sy * L);
    }
    // thin beacon line rising from the book to the chip
    g.fillStyle(0xffd9a0, 0.25 + 0.25 * p); g.fillRect(c.x - 1, 330, 2, 56);
    const touch = s.ctl.last === 'touch';
    this.readChip.show(c.x, 318 + Math.sin(s.t * 3.2) * 2, 'read', 0, touch ? 'TAP' : 'R / E');
  }

  private reveal() {
    const s = this.s; if (this.revealRunning || this.revealed) return;
    this.revealRunning = true; s.busy = true;
    const veil = s.add.rectangle(640, 360, 1280, 720, 0x04080c, 0).setDepth(3500); s.objs.push(veil);
    s.tweens.add({ targets: veil, alpha: 0.62, duration: 1600, ease: 'Sine.easeInOut' });
    // GB-31: readable over the bright table and the book glow: one dark translucent plate with padding behind both lines,
    // near-white main line, saturated amber date line, dark stroke + shadow, slightly larger.
    const claim = s.add.text(608, 388, 'CLAIM #4471 — DENIED', { fontFamily: '"Barlow Condensed", "Arial Narrow", sans-serif', fontSize: '26px', fontStyle: '800', color: '#fbf7ee', letterSpacing: 2, stroke: '#05080b', strokeThickness: 4 } as Phaser.Types.GameObjects.Text.TextStyle).setOrigin(0.5).setDepth(3601).setAlpha(0);
    const stamp = s.add.text(608, 416, 'LOGGED  AUG 02 · 09:12', { fontFamily: 'IBM Plex Mono', fontSize: '15px', fontStyle: 'bold', color: '#ffb347', stroke: '#05080b', strokeThickness: 3 }).setOrigin(0.5).setDepth(3601).setAlpha(0);
    claim.setShadow(0, 2, '#000000', 6, false, true); stamp.setShadow(0, 2, '#000000', 5, false, true);
    const plateW = Math.max(claim.width, stamp.width) + 36;
    const plate = s.add.graphics().setDepth(3600).setAlpha(0);
    plate.fillStyle(0x000000, 0.35); plate.fillRoundedRect(608 - plateW / 2 + 3, 370 + 4, plateW, 64, 6);
    plate.fillStyle(0x060a0e, 0.86); plate.fillRoundedRect(608 - plateW / 2, 370, plateW, 64, 6);
    plate.lineStyle(1.5, 0xffb347, 0.55); plate.strokeRoundedRect(608 - plateW / 2, 370, plateW, 64, 6);
    s.objs.push(plate, claim, stamp);
    s.tweens.add({ targets: [claim, stamp, plate], alpha: 1, duration: 700, delay: 900 });
    s.time.delayedCall(2600, () => s.say('noor', 'Logged August second.', 1800, { box: true }));
    // GB-31: the big reveal line crosses the shelves and the Meeting Clock, so it gets the same dark plate
    const bigPlate = s.add.graphics().setDepth(3599).setAlpha(0);
    { const bw = 640, bh = 66;
      bigPlate.fillStyle(0x000000, 0.35); bigPlate.fillRoundedRect(640 - bw / 2 + 3, 250 - bh / 2 + 4, bw, bh, 6);
      bigPlate.fillStyle(0x060a0e, 0.86); bigPlate.fillRoundedRect(640 - bw / 2, 250 - bh / 2, bw, bh, 6);
      bigPlate.lineStyle(1.5, 0xffb347, 0.45); bigPlate.strokeRoundedRect(640 - bw / 2, 250 - bh / 2, bw, bh, 6); }
    s.objs.push(bigPlate);
    s.time.delayedCall(4600, () => s.tweens.add({ targets: bigPlate, alpha: 1, duration: 400 }));
    const big = s.add.text(640, 250, '', { fontFamily: '"Barlow Condensed", "Arial Narrow", sans-serif', fontSize: '44px', fontStyle: '800', color: '#fbf7ee', letterSpacing: 3, stroke: '#05080b', strokeThickness: 6 } as Phaser.Types.GameObjects.Text.TextStyle).setOrigin(0.5).setDepth(3600);
    big.setShadow(0, 3, '#000000', 8, false, true);
    s.objs.push(big);
    const line = 'It was denied before the fire.';
    s.time.delayedCall(4600, () => {
      let i = 0;
      s.time.addEvent({ delay: 70, repeat: line.length - 1, callback: () => { i++; big.setText(line.slice(0, i)); if (i === line.length) this.play('b1_key', 0.6); } });
    });
    s.time.delayedCall(7200, () => s.say('noor', 'Before it even happened.', 2000, { box: true }));
    s.time.delayedCall(9600, () => s.say('fern', 'Some dates are written early.', 2400, { box: true }));
    s.time.delayedCall(12200, () => {
      this.revealRunning = false; this.revealed = true; s.busy = false;
      s.save.seen.push('b1_reveal'); writeSave(s.save);
      this.syncLogDoor();
      s.tweens.add({ targets: veil, alpha: 0, duration: 900, onComplete: () => veil.destroy() });
      s.tweens.add({ targets: [claim, stamp, big, plate, bigPlate], alpha: 0, duration: 900, delay: 600, onComplete: () => { claim.destroy(); stamp.destroy(); big.destroy(); plate.destroy(); bigPlate.destroy(); } });
      s.say('fern', 'The Standup is through that door.', 2400, { box: true });
    });
  }
  readLog() { if (!this.nearLog()) return false; this.reveal(); return true; }

  // ---------------------------------------------------------------- The Standup
  private buildStandup() {
    const s = this.s;
    s.dyn.b1Table = { x: 326, y: 380, w: 548, h: 130 };
    this.bossPhase = this.readBossPhase();
    for (let i = 0; i < B1.standup.chairs.length; i++) {
      const [hx, hy, side] = B1.standup.chairs[i];
      const spr = s.add.image(hx - CHAIR_REF.x + CUT.chair.x + CHAIR_HALF.x, hy - CHAIR_REF.y + CUT.chair.y + CHAIR_HALF.y, 'b1_chair').setOrigin(0.5).setDepth(hy);
      if (side === 'N') spr.setFlipX(false);
      s.objs.push(spr);
      this.chairs.push({ spr, hx, hy, x: hx, y: hy, side, i });
    }
    if (this.bossPhase >= 4) { this.doneStandup(true); }
    else if (s.bg.done) s.bg.done.setAlpha(0);
    if (!s.save.seen.includes('b1_standup')) {
      s.save.seen.push('b1_standup'); writeSave(s.save);
      s.time.delayedCall(900, () => { s.say('noor', 'Nobody is here. It keeps going.', 2200, { box: true }); s.say('fern', 'Then end it early.', 2000, { box: true }); });
    }
  }
  /** GB-26: (ox, oy) shifts the drawn chair only (wind-up pull-back, caster rattle, brake recoil); rot leans it */
  private placeChair(c: Chair, ox = 0, oy = 0, rot = 0) {
    c.spr.setPosition(c.x - CHAIR_REF.x + CUT.chair.x + CHAIR_HALF.x + ox, c.y - CHAIR_REF.y + CUT.chair.y + CHAIR_HALF.y + oy).setRotation(rot).setDepth(c.y);
  }
  // ---------------- GB-26: animated chair rush ----------------
  private rushDir() {
    const dx = this.rushTo.x - this.rushFrom.x, dy = this.rushTo.y - this.rushFrom.y, d = Math.hypot(dx, dy) || 1;
    return { ux: dx / d, uy: dy / d, horiz: Math.abs(dx) >= Math.abs(dy) };
  }
  /** straight lane marked as a floor rail: two thin rail lines, amber chevrons running toward the target, a glint that
   *  sweeps down the rails (linear / rectangular only) */
  private drawRushLane(k: number, live: boolean) {
    const g = this.g, L = this.rushLane!; const { ux, uy, horiz } = this.rushDir();
    const a = live ? 0.55 : 0.45 + 0.4 * k;
    g.lineStyle(2, AMBER, a); g.strokeRect(L.x, L.y, L.w, L.h);
    // rails just inside the lane edges
    g.lineStyle(1.5, 0xffc79a, a * 0.8);
    if (horiz) { g.lineBetween(L.x + 4, L.y + 7, L.x + L.w - 4, L.y + 7); g.lineBetween(L.x + 4, L.y + L.h - 7, L.x + L.w - 4, L.y + L.h - 7); }
    else { g.lineBetween(L.x + 7, L.y + 4, L.x + 7, L.y + L.h - 4); g.lineBetween(L.x + L.w - 7, L.y + 4, L.x + L.w - 7, L.y + L.h - 4); }
    // chevrons marching toward the target
    const len = horiz ? L.w : L.h, span = Math.max(1, len - 60), flow = (this.s.t * (live ? 260 : 90)) % 44;
    const sx = horiz ? (ux > 0 ? L.x + 30 : L.x + L.w - 30) : L.x + L.w / 2, sy = horiz ? L.y + L.h / 2 : (uy > 0 ? L.y + 30 : L.y + L.h - 30);
    const px = -uy, py = ux;
    for (let d = flow; d < span; d += 44) {
      const cx = sx + ux * d, cy = sy + uy * d, tipx = cx + ux * 11, tipy = cy + uy * 11;
      const fade = live ? 0.75 : 0.35 + 0.55 * Math.min(1, k * 1.3 - d / span * 0.6);
      g.lineStyle(3, AMBER, Math.max(0.1, fade));
      g.lineBetween(cx + px * 12, cy + py * 12, tipx, tipy); g.lineBetween(cx - px * 12, cy - py * 12, tipx, tipy);
    }
    // glint sweeping along both rails during the wind-up
    if (!live) {
      const gd = 10 + (len - 40) * k;
      g.lineStyle(3, 0xfff0d8, 0.85);
      if (horiz) { const gx = ux > 0 ? L.x + gd : L.x + L.w - gd; g.lineBetween(gx - ux * 18, L.y + 7, gx, L.y + 7); g.lineBetween(gx - ux * 18, L.y + L.h - 7, gx, L.y + L.h - 7); }
      else { const gy = uy > 0 ? L.y + gd : L.y + L.h - gd; g.lineBetween(L.x + 7, gy - uy * 18, L.x + 7, gy); g.lineBetween(L.x + L.w - 7, gy - uy * 18, L.x + L.w - 7, gy); }
    }
  }
  /** speed streaks behind the chair and short caster blur ticks at the floor */
  private drawRushStreaks(c: Chair, k: number) {
    const t = this.top, { ux, uy, horiz } = this.rushDir();
    const px = -uy, py = ux, fade = Math.sin(Math.min(1, k) * Math.PI) * 0.6 + 0.3;
    for (let i = -2; i <= 2; i++) {
      const side = i * 13, back = 34 + (i % 2 === 0 ? 0 : 14), len = 46 + (i % 2 === 0 ? 22 : 0) + 30 * k;
      const x0 = c.x + px * side - ux * back, y0 = c.y - 40 + py * side - uy * back;
      t.lineStyle(i === 0 ? 3 : 2, i % 2 === 0 ? 0xfff1dc : 0xffc79a, fade * (i === 0 ? 0.8 : 0.55));
      t.lineBetween(x0, y0, x0 - ux * len, y0 - uy * len);
    }
    // caster blur: short ticks skimming the floor behind the base
    for (let i = 0; i < 3; i++) {
      const back = 26 + i * 16, x0 = c.x - ux * back, y0 = c.y + 4 - uy * back;
      t.lineStyle(2, 0xd8e4ea, 0.45 * fade);
      if (horiz) t.lineBetween(x0, y0 + (i - 1) * 3, x0 - ux * 22, y0 + (i - 1) * 3); else t.lineBetween(x0 + (i - 1) * 6, y0, x0 + (i - 1) * 6, y0 - uy * 16);
    }
  }
  /** brake: skid marks on the floor behind the chair, a recoil rock, and dust + small sparks kicked up at the casters */
  private brakeFx(c: Chair) {
    const s = this.s, { ux, uy, horiz } = this.rushDir();
    const px = -uy, py = ux;
    const skid = s.add.graphics().setDepth(-890); s.objs.push(skid);
    skid.lineStyle(3, 0x1a1f26, 0.55);
    for (const side of [-14, 14]) {
      const x1 = c.x + px * side - ux * 8, y1 = c.y + 6 + py * side - uy * 8;
      skid.lineBetween(x1 - ux * 70, y1 - uy * 70, x1, y1);
    }
    s.tweens.add({ targets: skid, alpha: 0, duration: 900, delay: 300, onComplete: () => skid.destroy() });
    for (let i = 0; i < 9; i++) {
      const side = (i - 4) * 6, dust = s.add.rectangle(c.x + px * side - ux * 10, c.y + 6 + py * side * 0.4, 7 + (i % 3) * 3, 4 + (i % 2) * 2, i % 3 === 0 ? 0xffd9a8 : 0xb9c2c8, 0.7).setDepth(c.y + 1).setAngle(i * 17);
      s.objs.push(dust);
      s.tweens.add({ targets: dust, x: dust.x - ux * (18 + i * 5) + px * side * 1.6, y: dust.y - 14 - (i % 3) * 6 - uy * 10, alpha: 0, angle: dust.angle + 60, duration: 420 + i * 30, ease: 'Quad.easeOut', onComplete: () => dust.destroy() });
    }
    for (let i = 0; i < 5; i++) {   // sparks: thin bright slivers flicked back from the casters
      const a = Math.atan2(-uy, -ux) + (i - 2) * 0.35, d = 22 + i * 7;
      const sp = s.add.rectangle(c.x - ux * 8, c.y + 4, 9, 2, i % 2 ? 0xffe2a0 : 0xfff6e0, 1).setRotation(a).setDepth(c.y + 2);
      s.objs.push(sp);
      s.tweens.add({ targets: sp, x: sp.x + Math.cos(a) * d, y: sp.y + Math.sin(a) * d * 0.6 - 6, alpha: 0, duration: 240 + i * 30, ease: 'Quad.easeOut', onComplete: () => sp.destroy() });
    }
    void horiz;
    this.play('b1_clack', 0.45);
  }
  private rushIdx = 0; private pairLeft = 0; private crossNext = false; private lastHoriz = false;
  rushKinds: string[] = [];
  /** pick the rushing chair: round robin, but for the second rush of a pair prefer a chair whose lane runs across the first */
  private pickChair(ph: number) {
    const n = this.chairs.length;
    let idx = this.turn % n;
    if (this.crossNext) {
      this.crossNext = false;
      for (let k = 1; k < n; k++) {
        const j = (this.turn + k) % n, c = this.chairs[j];
        const horizPossible = Math.abs(this.s.x - c.x) > 30;
        if (this.lastHoriz ? !horizPossible || Math.abs(this.s.y - c.y) > Math.abs(this.s.x - c.x) : horizPossible) { idx = j; break; }
      }
      this.rushKinds.push('pair2');
    } else {
      this.lastHoriz = false;
      this.rushKinds.push(ph === 2 && this.pairLeft > 0 ? 'pair1' : 'single');
    }
    this.rushIdx = idx;
    const c = this.chairs[idx];
    if (!this.rushKinds[this.rushKinds.length - 1].startsWith('pair2')) this.lastHoriz = Math.abs(this.s.x - c.x) > Math.abs(this.s.y - c.y);
    return c;
  }
  private updateStandup(dt: number) {
    const s = this.s;
    const ph = this.readBossPhase();
    const g = this.g; g.clear();
    if (ph >= 3) {
      // chairs calmed: tucked in at the table
      for (const c of this.chairs) { c.x += (c.hx - c.x) * Math.min(1, dt * 4); c.y += (c.hy - c.y) * Math.min(1, dt * 4); this.placeChair(c); }
      this.chState = 'idle';
      if (ph >= 4 && this.finishT < 0 && !this.ended) this.finishT = 0;
      if (this.finishT >= 0 && !this.ended) {
        this.finishT += dt;
        if (s.bg.done) s.bg.done.setAlpha(Math.min(1, this.finishT / 1.5));
        if (this.finishT > 4.2 && !s.busy) { this.ended = true; showB1End(s); }
      }
      return;
    }
    const armed = this.graceT <= 0 && !this.calm && !s.dying && !s.busy;
    if (this.chState === 'idle') {
      for (const c of this.chairs) {
        // phase 2: chairs drift out to the lane mouths
        const tx = c.hx, ty = c.hy;
        c.x += (tx - c.x) * Math.min(1, dt * 3); c.y += (ty - c.y) * Math.min(1, dt * 3); this.placeChair(c);
      }
      this.chCool -= dt;
      if (armed && this.chCool <= 0) {
        this.chState = 'tell'; this.chT = 0; this.rushHit = false;
        const c = this.pickChair(ph);
        this.rushFrom = { x: c.x, y: c.y };
        // rush along a straight lane toward Noor: horizontal if she is beside, else vertical, snapped to axis
        const dx = s.x - c.x, dy = s.y - c.y;
        if (Math.abs(dx) > Math.abs(dy)) this.rushTo = { x: Phaser.Math.Clamp(s.x, 80, 1200), y: c.y };
        else this.rushTo = { x: c.x, y: Phaser.Math.Clamp(s.y, 300, 680) };
        this.rushLane = this.laneRect(this.rushFrom, this.rushTo);
        this.lastHoriz = Math.abs(this.rushTo.y - this.rushFrom.y) < 1;
        this.play('b1_turn', 0.45);
      }
      return;
    }
    const c = this.chairs[this.rushIdx % this.chairs.length];
    this.chT += dt;
    const tell = this.rushKinds[this.rushKinds.length - 1] === 'pair2' ? 0.65 : 0.8;
    if (this.chState === 'tell') {
      // GB-26 wind-up: the chair pulls back against the rush and rattles on its casters; chevrons run down the lane
      const k = Math.min(1, this.chT / tell);
      this.drawRushLane(k, false);
      const { ux, uy, horiz } = this.rushDir();
      const pull = 16 * k * k, rattle = Math.sin(this.chT * 70) * (1.2 + 2.2 * k);
      this.top.clear();
      this.placeChair(c, -ux * pull + (horiz ? 0 : rattle), -uy * pull + (horiz ? rattle * 0.5 : 0), (horiz ? -ux : uy) * 0.05 * k + Math.sin(this.chT * 55) * 0.012 * k);
      if (this.chT >= tell) { this.chState = 'rush'; this.chT = 0; this.rushes++; this.play('b1_castor', 0.5); }
      return;
    }
    this.drawRushLane(1, true);
    const speed = ph === 1 ? 0.55 : 0.42;
    if (this.chState === 'rush') {
      const k = Math.min(1, this.chT / speed), e = k;
      c.x = this.rushFrom.x + (this.rushTo.x - this.rushFrom.x) * e; c.y = this.rushFrom.y + (this.rushTo.y - this.rushFrom.y) * e;
      // lean into the rush, with a small caster judder
      const { ux, uy, horiz } = this.rushDir();
      const lean = (horiz ? ux : -uy) * 0.11 * Math.sin(Math.min(1, k * 1.4) * Math.PI * 0.5);
      this.placeChair(c, 0, Math.sin(this.chT * 60) * 1.2, lean + Math.sin(this.chT * 48) * 0.012);
      this.top.clear(); this.drawRushStreaks(c, k);
      if (!this.rushHit && Math.abs(s.x - c.x) < 34 && Math.abs(s.y - c.y) < 26) {
        this.rushHit = true;
        const ux = Math.sign(this.rushTo.x - this.rushFrom.x), uy = Math.sign(this.rushTo.y - this.rushFrom.y);
        s.slide(ux * 60, uy * 40);
        if (s.hurtNoor('chair')) this.rushHits++;
      }
      if (k >= 1) { this.chState = 'back'; this.chT = 0; this.brakeFx(c); }
      return;
    }
    if (this.chState === 'back') {
      const k = Math.min(1, this.chT / 0.7), e = k * k * (3 - 2 * k);
      c.x = this.rushTo.x + (c.hx - this.rushTo.x) * e; c.y = this.rushTo.y + (c.hy - this.rushTo.y) * e;
      // braking recoil: the chair rocks back against its travel, then settles upright
      const { ux, uy, horiz } = this.rushDir();
      const rock = k < 0.45 ? Math.sin(k / 0.45 * Math.PI) : 0;
      this.top.clear();
      this.placeChair(c, ux * 7 * rock, uy * 7 * rock, (horiz ? -ux : uy) * 0.09 * rock);
      if (k >= 1) {
        this.top.clear();
        if (this.pairLeft > 0) {
          // GB-30: phase 2 pair rush: the second chair starts almost at once, from a lane across the first one's
          this.pairLeft--; this.chState = 'tell'; this.chT = 0; this.rushHit = false; this.crossNext = true;
          const c2 = this.pickChair(ph);
          this.rushFrom = { x: c2.x, y: c2.y };
          const dx = s.x - c2.x, dy = s.y - c2.y;
          if (this.lastHoriz) this.rushTo = { x: c2.x, y: Phaser.Math.Clamp(s.y, 300, 680) };
          else if (Math.abs(dx) > 30) this.rushTo = { x: Phaser.Math.Clamp(s.x, 80, 1200), y: c2.y };
          else this.rushTo = { x: c2.x, y: Phaser.Math.Clamp(s.y, 300, 680) };
          void dy;
          this.rushLane = this.laneRect(this.rushFrom, this.rushTo);
          this.lastHoriz = Math.abs(this.rushTo.y - this.rushFrom.y) < 1;
          this.play('b1_turn', 0.45);
        } else {
          this.chState = 'idle'; this.turn++;
          // phase 1: single rush, steady; phase 2: every other rush is a quick pair
          this.chCool = ph === 1 ? 1.3 + (this.turn % 2) * 0.35 : 1.35;
          if (ph === 2 && this.turn % 2 === 1) this.pairLeft = 1;
        }
      }
    }
  }
  private laneRect(a: { x: number; y: number }, b: { x: number; y: number }) {
    const half = 30;
    if (Math.abs(a.y - b.y) < 1) return { x: Math.min(a.x, b.x) - 20, y: a.y - half, w: Math.abs(b.x - a.x) + 40, h: half * 2 };
    return { x: a.x - half, y: Math.min(a.y, b.y) - 20, w: half * 2, h: Math.abs(b.y - a.y) + 40 };
  }
  private doneStandup(instant: boolean) {
    const s = this.s;
    if (s.bg.done) s.bg.done.setAlpha(1);
    void instant;
  }
  nearStairs() { const c = B1.standup.stairs; return this.id === 'standup' && this.readBossPhase() >= 4 && Math.abs(this.s.x - c.x) < 110 && Math.abs(this.s.y - c.y) < 110; }

  // ---------------------------------------------------------------- trades
  private onTrade() {
    const s = this.s;
    if (this.id === 'calendar' && this.blockFree()) {
      this.cbState = 'idle'; this.slideT = 0; this.slideFrom = this.blockX;
      this.play('b1_rail', 0.6);
      s.time.delayedCall(2400, () => s.say('fern', 'The slot is free. So is the door.', 2400, { box: true }));
    }
    if (this.id === 'logroom' && this.clockEarly()) {
      this.bands = []; s.b1Slow = 1;
      if (s.bg.calm) s.tweens.add({ targets: s.bg.calm, alpha: 1, duration: 1400, ease: 'Sine.easeInOut' });
      this.play('b1_tick', 0.4);
      s.time.delayedCall(1500, () => s.say('fern', 'The meeting is early. Read the log.', 2600, { box: true }));
    }
    if (this.id === 'standup') {
      const was = this.bossPhase, now = this.readBossPhase();
      this.bossPhase = now;
      if (now !== was) {
        this.chState = 'idle'; this.top.clear(); this.g.clear();
        s.cameras.main.shake(220, 0.003);
        if (now === 2) s.time.delayedCall(900, () => s.say('fern', 'Shorter now. The chairs are still busy.', 2600, { box: true }));
        if (now === 3) { this.play('b1_castor', 0.5); s.time.delayedCall(900, () => s.say('fern', 'The chairs are back. The log is sealed.', 2600, { box: true })); }
        if (now === 4) {
          this.finishT = 0;
          s.save.defeated.includes('standup') || s.save.defeated.push('standup');
          if (!s.save.seen.includes('b1_done')) s.save.seen.push('b1_done');
          writeSave(s.save);
          s.time.delayedCall(1200, () => s.say('noor', 'Same date. Before the fire.', 2200, { box: true }));
        }
      }
    }
    this.refreshCards();
  }

  // ---------------------------------------------------------------- per frame
  update(dt: number) {
    const s = this.s;
    this.graceT = Math.max(0, this.graceT - dt);
    if (this.id === 'calendar') this.updateCalendar(dt);
    if (this.id === 'logroom') this.updateLog(dt);
    if (this.id === 'standup') this.updateStandup(dt);
    if (this.id === 'logroom') this.updateLogDoor(dt);
    if (this.id === 'calendar') this.updateBarrierBump();
    const ride = !!this.carried && (this.phase === 'carry' || this.phase === 'home' || this.phase === 'toW' || this.phase === 'inW' || this.phase === 'bounce');
    this.slip.setVisible(ride);
    if (ride) {
      const word = this.carried!.word, bob = Math.sin(s.t * 4) * 1.5;
      if (this.slipText.text !== word) this.slipText.setText(word);
      const w = Math.max(40, this.slipText.width + 14), g = this.slipG; g.clear();
      g.fillStyle(0x78e4e8, 0.9).fillRect(-1, 11, 2, 15);
      g.fillStyle(0x0a0e14, 0.5).fillRect(-w / 2 + 2, -8, w, 20);
      g.fillStyle(0xe8e0cc, 1).fillRect(-w / 2, -10, w, 20); g.lineStyle(1, 0x3a3226, 1).strokeRect(-w / 2, -10, w, 20);
      g.fillStyle(0x78e4e8, 1).fillRect(-w / 2, 9, w, 3);
      this.slip.setPosition(s.caret.x + 1, s.caret.y - 58 + bob);
      if (this.phase === 'carry') s.caret.setTint(0xc8fbfc); else s.caret.clearTint();
    } else s.caret.clearTint();
    if (this.phase === 'carry' || this.phase === 'idle') this.refreshCards();
    for (const c of Object.values(this.cards)) c!.setGlow(0.55 + 0.45 * Math.sin(s.t * 4));
    this.updateChip();
    if (this.id === 'logroom') this.updateReadPrompt();
  }
  private updateChip() {
    const s = this.s; let show: [number, number, string, number, string] | null = null;
    const side = (c: StaffCard) => { const b = c.bounds(0); return { x: b.x0 - 34, y: (b.y0 + b.y1) / 2 - 4 }; };
    const touch = s.ctl.last === 'touch', E = touch ? 'READ' : 'E', F = touch ? 'TAP' : 'F';
    if (!s.dialogue?.busy && !this.ended && s.caretOwned) {
      if (this.phase === 'in' && this.sel === SLOT && this.inCard) { const p = side(this.cards[this.inCard]!); show = [p.x, p.y, 'take', this.takeT / TAKE_HOLD, E]; }
      else if (this.phase === 'idle' && s.caretMode === 'follow') { const t = this.sendTarget(); if (t) { const p = side(this.cards[t]!); show = [p.x, p.y, 'send', 0, F]; } }
      else if (this.phase === 'carry') { const t = this.writeTarget(); if (t) { const p = side(this.cards[t]!); show = [p.x, p.y, 'send', 0, F]; } }
      else if (this.phase === 'inW' && this.sel === SLOT && this.inCard) { const p = side(this.cards[this.inCard]!); show = [p.x, p.y, 'write', 0, F]; }
    }
    if (show) this.chip.show(show[0], show[1], show[2], show[3], show[4]); else this.chip.hide();
  }

  debug(cmd: string) {
    if (cmd === 'calm') { CALM = true; return true; }
    if (cmd === 'fierce') { CALM = false; return true; }
    if (cmd === 'close') { this.cbCool = 0; return true; }
    if (cmd === 'band') { this.bandCool = 0; return true; }
    if (cmd === 'rush') { this.chCool = 0; return true; }
    return false;
  }
  state() {
    const cs: Record<string, unknown> = {};
    for (const [id, c] of Object.entries(this.cards)) cs[id] = { ...c!.testState(), out: this.cardOn(id as CardId), bounds: c!.bounds(0), words: this.s.plateById(id)?.words.join(' ') };
    return {
      room: this.id, phase: this.phase, carried: this.carried?.word ?? null, from: this.carried?.from ?? null, inCard: this.inCard, sel: this.sel, trades: this.trades,
      sendTarget: this.phase === 'idle' ? this.sendTarget() : null, writeTarget: this.phase === 'carry' ? this.writeTarget() : null,
      blockFree: this.blockFree(), blockX: Math.round(this.blockX), slide: this.slide >= 1 ? 1 : Math.min(0.99, +this.slide.toFixed(2)), cbState: this.cbState, cbCloses: this.cbCloses, cbHits: this.cbHits,
      clockEarly: this.clockEarly(), bands: this.bands.length, bandsMade: this.bandsMade, sweepHits: this.sweepHits, barrierHints: this.barrierHints, readPromptShown: this.readPromptShown, standupDoorShown: this.standupDoorShown, rushKinds: this.rushKinds.slice(-8), slow: this.s.b1Slow, revealed: this.revealed, revealRunning: this.revealRunning,
      bossPhase: this.id === 'standup' ? this.readBossPhase() : null, chState: this.chState, rushes: this.rushes, rushHits: this.rushHits,
      chairs: this.chairs.map(c => ({ x: Math.round(c.x), y: Math.round(c.y) })),
      exitOpen: this.exitOpen(), ended: this.ended, calm: this.calm, calendarRead: this.calendarRead, cards: cs,
    };
  }
}
