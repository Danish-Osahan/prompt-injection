// Mailroom M0 (Level 2, FLOOR 1 — THE MAILROOM): Stairwell → Sorting Hall → Dead Letter Office → Outbox hall.
//
// The cards work like the Flooded Archive's (docs/caret.md): every card hides its line until the Caret is inside; hold E on
// the one word that can change takes it (the card shows a dashed gap), and F writes it into the slot of a card that will
// take it (that card shows the open-line sign). A write between two cards is one atomic trade, so nothing is ever lost.
// New on this floor (PROPOSAL.md 2.2): the Caret reaches across gaps (REACH px, the sorting chute is 152 px), and takes at range.
//
// Sorting Hall: Reply-All (REPLY IS ALL) spits grey, shadowless loose-letter copies that ride the belts west to Noor.
//   ONE comes from the lit cubby (SLOT IS ONE); written over ALL, every copy folds like a letter and slides back along
//   the belts into the real stack. Each belt's direction is a word on its own card (BELT RUNS WEST); EAST comes from the
//   east door's card (EXIT IS EAST) across the chute. A belt that runs EAST carries Noor over the chute to the door.
// Dead Letter Office: Unread Badge (BADGE IS UNREAD) grows a stage every few seconds; READ comes from the clerk's stamp
//   table (STAMP IS READ). The stack opens and the Outbox door unlocks.
// Outbox hall: the terminal types by itself (it stops when Noor is near); the reader gate opens onto the Inbox.
// The Inbox (Level 2's boss, inboxboss.ts): three phases, each ended by a trade on these cards (INBOX IS FULL <- EMPTY,
//   SENDER IS UNKNOWN <- PAPA, MESSAGE IS UNREAD <- READ). Only the current phase's cards are out.
// Soft-lock safety (as in the archive): plates only change in one trade; a carried word is view state and snaps home on
// recall, death or leaving; input during the Caret's flight is held.
import Phaser from 'phaser';
import type { GameScene } from './game';
import type { RoomId } from './save';
import { StaffCard, CARD_H } from './staffCard';
import type { StaffRecord } from './staffCard';
import { sfx, getMasterVolume } from './sfx';
import { writeSave, logSwap } from './save';
import { InteractChip } from './ui/InteractChip';
import { MRART } from './mailroomart';
import { InboxBoss } from './inboxboss';

export const MAIL_ROOMS: RoomId[] = ['stairwell', 'sorting', 'deadletter', 'outbox', 'inbox'];
export const isMailRoom = (id: string) => (MAIL_ROOMS as string[]).includes(id);

/** the game's sprite camera (8.4 world units across 1280 px, pitch 38 deg): world (x, y, z) -> screen px */
const PXU = 1280 / 8.4, SINP = Math.sin(38 * Math.PI / 180), COSP = Math.cos(38 * Math.PI / 180);
export const P = (x: number, y: number, z = 0) => ({ x: 640 + x * PXU, y: 360 - (y - 0.6) * SINP * PXU - z * COSP * PXU });

const REACH = 620;          // the Caret reaches a card this far (to the card's centre); the chute is 152 px wide
const TAKE_HOLD = 0.4;
const SLOT = 2;
const BELT_V = 240;         // px/s: a belt carries a little faster than Noor walks (230), so walking against one gets nowhere
const SPIT_EVERY = 4.0, COPY_MAX = 3, COPY_WALK = 64;
const FOLD_DUR = 0.55, FOLD_STAG = 0.12, SLIDE_DUR = 0.95;
const UB_STAGE_T = 6.0;
// real attacks (M0 polish): each has a readable tell, is dodged by stepping out of it or dashing, and stops once the card is solved
const RA_RANGE = 520, RA_TELL = 0.8, RA_COOL = 4.6, RA_LEN = 470, RA_HALF = 28;   // Reply-All: a "reply all" blast down a lane at Noor
const UB_RANGE = 600, UB_TELL = 0.9, UB_COOL = 5.4;                               // Unread Badge: notification squares drop where Noor stands
const CS = 1.2;             // the Mailroom's cards are 1.2x (74 x 50 px)

// ---------------------------------------------------------------- layout (screen px, from the Blender scenes' world coords)
export const MR = {
  sorting: {
    ra: P(2.3, -0.2),                                  // Reply-All's foot (east, under the pendant)
    beltA: { x0: 350, x1: 930, y0: 262, y1: 312, cy: 287 },
    beltB: { x0: 350, x1: 930, y0: 506, y1: 556, cy: 531 },
    chute: { x0: 564, x1: 716 },
    door: { x: 1150, y: 176, w: 84, h: 34 },
  },
  deadletter: { ub: P(2.55, -0.7, 0.138), door: { x: 1146, y: 186, w: 90, h: 32 } },
  outbox: { gateX: 905, term: { x: 1211, y: 300 } },
};
type CardId = 'm_slot' | 'm_reply' | 'm_beltA' | 'm_beltB' | 'm_exit' | 'm_stamp' | 'm_badge' | 'm_inbox' | 'm_bin' | 'm_sender' | 'm_env' | 'm_message' | 'm_kept';
const BOSS_CARDS: CardId[] = ['m_inbox', 'm_bin', 'm_sender', 'm_env', 'm_message', 'm_kept'];
/** phase: a boss card is only out (seen, reachable, live) in its own phase of the Inbox fight */
interface CardDef { id: CardId; rec: StaffRecord; at: { x: number; y: number }; rig?: 'ra' | 'ub'; phase?: number }
const rec = (line: string, name: string, mount: StaffRecord['mount'], tilt = 0): StaffRecord => ({ line, anchor: { x: 0, y: 0 }, scale: CS, mount, name, tilt });
const CARDS: Partial<Record<RoomId, CardDef[]>> = {
  sorting: [
    { id: 'm_slot', rec: rec('SLOT IS ONE', 'CUBBY D2', 'tape', -0.03), at: { x: 434, y: 162 } },
    { id: 'm_reply', rec: rec('REPLY IS ALL', 'REPLY-ALL', 'clip', 0.03), at: { x: -6, y: 58 }, rig: 'ra' },
    { id: 'm_beltA', rec: rec('BELT RUNS WEST', 'BELT A', 'tape', 0.02), at: { x: 392, y: 352 } },
    { id: 'm_beltB', rec: rec('BELT RUNS WEST', 'BELT B', 'tape', -0.02), at: { x: 412, y: 598 } },
    { id: 'm_exit', rec: rec('EXIT IS EAST', 'EXIT', 'tape', 0.02), at: { x: 1108, y: 168 } },
  ],
  deadletter: [
    { id: 'm_stamp', rec: rec('STAMP IS READ', 'STAMP', 'lanyard', -0.03), at: { x: 290, y: 556 } },
    { id: 'm_badge', rec: rec('BADGE IS UNREAD', 'UNREAD', 'clip', 0.03), at: { x: -8, y: 64 }, rig: 'ub' },
  ],
  inbox: [
    { id: 'm_inbox', rec: rec('INBOX IS FULL', 'THE INBOX', 'clip', 0.03), at: { x: 930, y: 300 }, phase: 1 },
    { id: 'm_bin', rec: rec('BIN IS EMPTY', 'SHRED BIN', 'tape', -0.02), at: { x: 253, y: 214 }, phase: 1 },
    { id: 'm_sender', rec: rec('SENDER IS UNKNOWN', 'THE INBOX', 'clip', 0.03), at: { x: 930, y: 300 }, phase: 2 },
    { id: 'm_env', rec: rec('ENVELOPE SAYS PAPA', 'KEPT', 'tape', -0.03), at: { x: 290, y: 486 }, phase: 2 },
    { id: 'm_message', rec: rec('MESSAGE IS UNREAD', 'LAST LETTER', 'clip', -0.02), at: { x: 820, y: 168 }, phase: 3 },
    { id: 'm_kept', rec: rec('ENVELOPE IS READ', 'KEPT', 'tape', -0.03), at: { x: 290, y: 486 }, phase: 3 },
  ],
};
/** which cards trade with which (a write is only accepted by a partner whose pair is still open). The exit gives its
 *  one EAST once; after that the two belts can pass EAST between themselves (belt A <-> belt B), so either belt can be
 *  the one that runs east. There is only one EAST in the room, so both never run east at once. */
const PAIRS: [CardId, CardId][] = [['m_slot', 'm_reply'], ['m_exit', 'm_beltA'], ['m_exit', 'm_beltB'], ['m_stamp', 'm_badge'], ['m_beltA', 'm_beltB'],
  ['m_bin', 'm_inbox'], ['m_env', 'm_sender'], ['m_kept', 'm_message']];
let CALM = false;   // test hook state (mail('calm') / mail('fierce')), module-level so it holds across the floor's rooms
const SWAP_PAIR = (a: CardId, b: CardId) => (a === 'm_beltA' && b === 'm_beltB') || (a === 'm_beltB' && b === 'm_beltA');
const DEFAULT: Record<CardId, string> = { m_slot: 'ONE', m_reply: 'ALL', m_beltA: 'WEST', m_beltB: 'WEST', m_exit: 'EAST', m_stamp: 'READ', m_badge: 'UNREAD',
  m_inbox: 'FULL', m_bin: 'EMPTY', m_sender: 'UNKNOWN', m_env: 'PAPA', m_message: 'UNREAD', m_kept: 'READ' };

type Phase = 'idle' | 'to' | 'in' | 'home' | 'carry' | 'toW' | 'inW' | 'bounce';
type CopyState = 'spit' | 'ride' | 'walk' | 'fold' | 'slide' | 'gone';
interface Copy { id: number; spr: Phaser.GameObjects.Sprite; card: Phaser.GameObjects.Graphics; x: number; y: number; st: CopyState; t: number; belt: 'A' | 'B'; from: { x: number; y: number }; to: { x: number; y: number }; path?: { x: number; y: number }[]; bump: number }
interface Rider { spr: Phaser.GameObjects.Image; belt: 'A' | 'B'; x: number; dy: number }

export class MailRoom {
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
  // sorting
  private ra?: Phaser.GameObjects.Sprite; private raRig?: Phaser.GameObjects.Container;
  private belts?: Phaser.GameObjects.Image[]; private chev?: Phaser.GameObjects.Graphics;
  private copies: Copy[] = []; private copyN = 0; private spitT = 2.0; private spitting = -1; copiesMade = 0; copiesTorn = 0; copiesFolded = 0;
  private riders: Rider[] = [];
  private beltPhase = 0;
  noorOnBelt: 'A' | 'B' | null = null;
  // dead letter office
  private ub?: Phaser.GameObjects.Sprite; private ubRig?: Phaser.GameObjects.Container;
  ubStage = 1; private ubT = 0; private ubReadT = -1;
  /** test hook ('calm'): attacks off, so the puzzle checks run the same as before the attacks existed (kept across rooms) */
  get calm() { return CALM; }
  private atkG?: Phaser.GameObjects.Graphics; private atkTop?: Phaser.GameObjects.Graphics;
  private raTell = -1; private raCool = 2.0; private raAng = 0; private raFired = false; raBlasts = 0; raHits = 0;
  private ubTell = -1; private ubCool = 2.5; private ubMarks: { x: number; y: number; landed: boolean }[] = []; ubPings = 0; ubHits = 0;
  // outbox
  private typing?: Phaser.Sound.BaseSound; private termText?: Phaser.GameObjects.Text; private termN = 0; private termT = 0;
  ended = false;
  // the Inbox (boss)
  boss?: InboxBoss;
  private hum?: Phaser.Sound.BaseSound;

  constructor(private s: GameScene, readonly id: RoomId) {
    this.defs = CARDS[id] ?? [];
    this.chip = new InteractChip(s, 9004);
    // the carried word: a torn slip on a short cyan stem above the Caret (the holding indicator; no rings)
    this.slip = s.add.container(0, 0).setDepth(3610).setVisible(false);
    this.slipG = s.add.graphics();
    this.slipText = s.add.text(0, -1, '', { fontFamily: '"Barlow Condensed", "Arial Narrow", sans-serif', fontSize: '15px', fontStyle: '800', color: '#12161f' }).setOrigin(0.5);
    this.slip.add([this.slipG, this.slipText]);
    s.objs.push(this.chip.root, this.slip);
    const kb = s.input.keyboard;
    if (kb) { this.keyF = kb.addKey('F'); this.keyL = kb.addKey('LEFT'); this.keyR = kb.addKey('RIGHT'); this.keyQ = kb.addKey('Q'); }
    s.input.on('pointerdown', this.onTap);   // touch: tap a card to send / write, tap a word to pick it, tap away to recall
    if (id === 'sorting') this.buildSorting();
    if (id === 'deadletter') this.buildDeadLetter();
    if (id === 'outbox') this.buildOutbox();
    if (id === 'stairwell') this.buildStairwell();
    if (id === 'inbox') this.boss = new InboxBoss(s, { word: w => this.w(w as CardId), get calm() { return CALM; }, carrying: () => this.phase === 'carry', play: (k, v) => this.play(k, v), refresh: () => this.refreshCards() });
    for (const d of this.defs) {
      const parent = d.rig === 'ra' ? this.raRig! : d.rig === 'ub' ? this.ubRig! : s.add.container(d.at.x, d.at.y).setDepth(d.at.y);
      if (!d.rig) s.objs.push(parent);
      const r = { ...d.rec, anchor: d.rig ? { x: d.at.x, y: d.at.y } : { x: 0, y: 0 } };
      this.cards[d.id] = new StaffCard(s, parent, r, 'card_' + d.id);
      this.rigs[d.id] = parent;
      if (d.rig) parent.bringToTop(this.cards[d.id]!.root);   // the card hangs in front of the stack (and its soft shadow)
    }
    this.refreshCards();
    this.update(0);
  }

  destroy() {
    this.s.input.off('pointerdown', this.onTap);
    for (const snd of [this.typing, this.hum]) { try { snd?.stop(); snd?.destroy(); } catch { /* */ } }
    this.typing = undefined; this.hum = undefined;
  }

  // ---------------------------------------------------------------- state
  private w(id: CardId) { return this.s.plateById(id)?.slotWord ?? DEFAULT[id]; }
  replyOne() { return this.w('m_reply') === 'ONE'; }
  beltDir(b: 'A' | 'B') { return this.w(b === 'A' ? 'm_beltA' : 'm_beltB') === 'EAST' ? 1 : -1; }
  badgeRead() { return this.w('m_badge') === 'READ'; }
  private pairDone(a: CardId, b: CardId) {
    if (SWAP_PAIR(a, b)) return this.w(a) === this.w(b) || this.w('m_exit') === DEFAULT.m_exit;   // live once EAST is on a belt
    return this.w(a) !== DEFAULT[a] || this.w(b) !== DEFAULT[b];
  }
  /** a boss card is out only in its own phase of the fight (every other card is always out) */
  private cardOn(c: CardId) { const ph = this.defs.find(d => d.id === c)?.phase; return ph === undefined || (this.boss?.readPhase() ?? 1) === ph; }
  private partners(c: CardId): CardId[] { if (!this.cardOn(c)) return []; return PAIRS.filter(p => p.includes(c) && !this.pairDone(p[0], p[1]) && this.cardOn(p[0]) && this.cardOn(p[1])).map(p => p[0] === c ? p[1] : p[0]); }
  private live(c: CardId) { return this.partners(c).length > 0; }
  /** a solved card shows its line and goes quiet; a belt that can still pass EAST on stays awake */
  private solved(c: CardId) { return this.w(c) !== DEFAULT[c] && !((c === 'm_beltA' || c === 'm_beltB') && this.live(c)); }
  inLine() { return this.phase === 'in' || this.phase === 'inW'; }
  busyFlight() { return this.phase === 'to' || this.phase === 'toW' || this.phase === 'home' || this.phase === 'bounce'; }
  holding() { return this.carried !== null; }
  private centre(c: StaffCard) { const b = c.bounds(0); return { x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2 }; }
  private dist(c: StaffCard) { const p = this.centre(c); return Math.hypot(p.x - this.s.x, p.y - (this.s.y - 40)); }
  cardBounds() { return Object.entries(this.cards).filter(([id]) => this.cardOn(id as CardId)).map(([, c]) => { const b = c!.bounds(6); return { ...b, x1: b.x1 + 26 }; }); }
  /** the best card in reach for an empty Caret: near, and in the way Noor faces */
  private pickTarget(list: CardId[]): CardId | null {
    const DIRS = ['E', 'SE', 'S', 'SW', 'W', 'NW', 'N', 'NE'];
    const a = DIRS.indexOf(this.s.dir) * Math.PI / 4, fx = Math.cos(a), fy = Math.sin(a);
    let best: CardId | null = null, bs = Infinity;
    for (const id of list) {
      const c = this.cards[id]; if (!c) continue; const d = this.dist(c); if (d > this.reachTo(id)) continue;
      const p = this.centre(c), dx = p.x - this.s.x, dy = p.y - (this.s.y - 40), l = Math.hypot(dx, dy) || 1;
      const dot = (dx * fx + dy * fy) / l;
      const sc = (dot > 0.9 ? -10000 : 0) + d - 220 * dot;   // a card straight ahead (within ~25 deg) wins at any reach; else near + facing
      if (sc < bs) { bs = sc; best = id; }
    }
    return best;
  }
  /** GB-12: carrying WEST taken off a belt, the EXIT IS EAST card across the chute takes it from anywhere on the left side
   *  (the trade is symmetric with taking EAST off the exit and writing it on a belt). Before, the exit was only in reach
   *  from a small spot by the chute's north end, so a player holding WEST found nowhere to put it. */
  private reachTo(id: CardId) {
    const c = this.carried;
    if (this.phase === 'carry' && c && c.word === 'WEST' && (c.from === 'm_beltA' || c.from === 'm_beltB') && id === 'm_exit') return 1400;
    return REACH;
  }
  sendTarget() { return this.pickTarget(this.defs.map(d => d.id).filter(id => this.live(id))); }
  writeTarget() { return this.carried ? this.pickTarget(this.partners(this.carried.from)) : null; }

  /** cards show what the room is doing */
  private refreshCards() {
    const wt = this.phase === 'carry' ? this.writeTarget() : null;
    for (const d of this.defs) {
      const c = this.cards[d.id]!; const words = this.s.plateById(d.id)?.words ?? d.rec.line.split(' ');
      const st = this.solved(d.id) ? 'still' : this.inCard === d.id && this.inLine() ? 'open' : wt === d.id ? 'ready' : 'hidden';
      if (c.state !== st || c.words.join(' ') !== words.join(' ')) c.show(words, st);
      c.setBlank(this.carried && this.carried.from === d.id ? SLOT : -1);
      c.setSel(this.inCard === d.id && this.inLine() ? this.sel : -1);
      c.setAwake(!this.solved(d.id));
      const rig = this.rigs[d.id]!;
      if (d.phase !== undefined) rig.setVisible(this.cardOn(d.id));
      rig.setDepth(this.inCard === d.id && this.inLine() ? 3590 : d.rig === 'ra' ? (this.raRig?.y ?? 0) + 2 : d.rig === 'ub' ? (this.ubRig?.y ?? 0) + 2 : d.at.y);
    }
  }

  // ---------------------------------------------------------------- input (GameScene.update calls this after movement)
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
  /** Touch (no F / arrows / Q on a phone): tap a card in reach to send the Caret (or, carrying, to write); inside a card, tap
   *  a word to pick it, and tap the slot again to write into it; tap anywhere else to call the Caret home. Hold READ takes. */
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
      // the nearest word to the finger (rows sit ~13 px apart, so nearest, not first-in-tolerance)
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
  /** the flight time grows with the distance, so a reach across the chute reads as a reach */
  private flightMs(id: CardId) { return Math.round(Phaser.Math.Clamp(220 + this.dist(this.cards[id]!) * 0.45, 260, 520)); }
  sendTo(id: CardId, writing: boolean) {
    this.phase = writing ? 'toW' : 'to'; this.sel = 0; this.recallQueued = false; this.inCard = id;
    sfx('impact_whoosh', writing ? 0.5 : 0.4);
    this.fly(this.spot(id, 0), this.flightMs(id), () => {
      this.phase = writing ? 'inW' : 'in'; this.landedAt = this.s.t; this.s.caretMode = 'sent'; this.s.caretWriting = id; this.s.caretSendOnce = true;
      sfx('swap'); this.refreshCards();
      if (this.dist(this.cards[id]!) > 320 && !this.s.save.seen.includes('mr_reach')) { this.s.save.seen.push('mr_reach'); writeSave(this.s.save); }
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
    // across a gap the word comes back on the Caret, a little slower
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
  /** the one atomic change: the carried word into the target's slot, the target's word back into the giver's */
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
    if (to === 'm_reply' || from === 'm_reply') this.onReplyOne();
    if (to === 'm_beltA' || to === 'm_beltB' || from === 'm_beltA' || from === 'm_beltB') this.onBeltTurn();
    if (to === 'm_badge' || from === 'm_badge') this.onRead();
    if (BOSS_CARDS.includes(to) || BOSS_CARDS.includes(from)) { this.boss?.onTrade(); this.refreshCards(); }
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
  /** hard reset (death, leaving): no tween mid-air, word home, Caret at Noor */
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
    if (this.id === 'deadletter') return this.badgeRead();
    if (this.id === 'outbox') return false;
    return true;
  }

  // ---------------------------------------------------------------- the stairwell
  private buildStairwell() {
    const s = this.s;
    s.dyn.mrStairs = { x: 236, y: 206, w: 216, h: 128 };
    s.dyn.mrTrolley = { x: 624, y: 238, w: 140, h: 38 };   // the mail trolley at the back wall (rooms3.py)
    if (!s.save.seen.includes('mr_stairs')) {
      s.save.seen.push('mr_stairs'); writeSave(s.save);
      s.time.delayedCall(700, () => { s.say('fern', 'Floor 1 sorts everything that was ever sent.', 2600, { box: true }); s.say('noor', "Including what I didn't.", 2000, { box: true }); });
    }
  }

  // ---------------------------------------------------------------- the sorting hall
  private buildSorting() {
    const s = this.s, M = MR.sorting;
    // belts: the 8 rendered rib phases over the plate's belt box (x 300..980, y 240..600), chevrons and riding envelopes on top
    const tex = s.textures.get('mr_belts');
    if (!tex.has('b0')) for (let k = 0; k < 8; k++) tex.add('b' + k, 0, (k % 2) * 680, Math.floor(k / 2) * 360, 680, 360);
    // two views of the one render, cropped to each belt, so each belt's ribs run its own way
    this.belts = [s.add.image(300, 240, 'mr_belts', 'b0').setOrigin(0).setDepth(-990), s.add.image(300, 240, 'mr_belts', 'b0').setOrigin(0).setDepth(-990)];
    this.chev = s.add.graphics().setDepth(-989);
    s.objs.push(...this.belts, this.chev);
    for (const [b, n] of [['A', 2], ['B', 2]] as ['A' | 'B', number][]) for (let i = 0; i < n; i++) {
      const spr = s.add.image(0, 0, 'mr_rider', (i + (b === 'A' ? 0 : 1)) % 3).setScale(0.5).setOrigin(MRART.mr_rider.ox, MRART.mr_rider.oy).setDepth(-988);
      s.objs.push(spr); this.riders.push({ spr, belt: b, x: M.beltA.x0 + 40 + (i * 290 + (b === 'A' ? 0 : 140)), dy: (i % 2 ? 6 : -5) });
    }
    // Reply-All: the real stack (casts its shadow in the render), with its readable card
    this.raRig = s.add.container(M.ra.x, M.ra.y).setDepth(M.ra.y); s.objs.push(this.raRig);
    this.ra = s.add.sprite(0, 0, 'mr_ra', 0).setScale(0.5).setOrigin(MRART.mr_ra.ox, MRART.mr_ra.oy);
    this.raRig.add(this.ra);
    s.dyn.mrRA = { x: M.ra.x - 46, y: M.ra.y - 30, w: 92, h: 40 };
  }
  private beltRect(b: 'A' | 'B') { return b === 'A' ? MR.sorting.beltA : MR.sorting.beltB; }
  private onBelt(x: number, y: number): 'A' | 'B' | null {
    for (const b of ['A', 'B'] as const) { const r = this.beltRect(b); if (x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1) return b; }
    return null;
  }
  private updateSorting(dt: number) {
    const s = this.s, M = MR.sorting;
    // the belts move: the rib phase steps a quarter rib per 1/60 s; a belt that runs EAST plays the phases backwards
    this.beltPhase += dt * BELT_V / (0.2 * PXU / 8);
    const k = Math.floor(this.beltPhase) % 8;
    const dA = this.beltDir('A'), dB = this.beltDir('B');
    this.belts![0].setFrame('b' + (dA < 0 ? k : (8 - k) % 8)).setCrop(0, 0, 680, 165);
    this.belts![1].setFrame('b' + (dB < 0 ? k : (8 - k) % 8)).setCrop(0, 165, 680, 195);
    const g = this.chev!; g.clear();
    for (const b of ['A', 'B'] as const) {
      const r = this.beltRect(b), d = this.beltDir(b), off = ((s.t * BELT_V * d) % 74 + 74) % 74;
      g.lineStyle(3, 0xd2a65a, 0.55);
      for (let x = r.x0 + 10 + off - 74; x < r.x1 - 10; x += 74) {
        if (x < r.x0 + 10) continue;
        const tip = d < 0 ? x : x + 12, tail = d < 0 ? x + 12 : x;
        g.lineBetween(tail, r.cy - 9, tip, r.cy); g.lineBetween(tip, r.cy, tail, r.cy + 9);
      }
    }
    for (const rd of this.riders) {
      const r = this.beltRect(rd.belt); rd.x += this.beltDir(rd.belt) * BELT_V * 0.8 * dt;
      if (rd.x < r.x0 + 20) rd.x = r.x1 - 20; if (rd.x > r.x1 - 20) rd.x = r.x0 + 20;
      rd.spr.setPosition(rd.x, r.cy + 4 + rd.dy);
    }
    // a belt carries Noor (never into the chute: she only moves where she can stand)
    this.noorOnBelt = this.onBelt(s.x, s.y);
    if (this.noorOnBelt && !s.dying && !this.s.transitioning) {
      const nx = s.x + this.beltDir(this.noorOnBelt) * BELT_V * dt;
      if (s.canStand(nx, s.y)) s.x = nx;
    }
    // Reply-All: idle sway; spits a copy every few seconds while it answers ALL
    const one = this.replyOne();
    if (this.spitting >= 0) {
      this.spitting += dt; const f = Math.min(7, Math.floor(this.spitting / 0.07));
      this.ra!.setFrame(6 + f); if (this.spitting >= 0.56) this.spitting = -1;
    } else this.ra!.setFrame(Math.floor(s.t * 6) % 6);
    if (!one && !s.dying && !this.ended) {
      this.spitT -= dt;
      const alive = this.copies.filter(c => c.st !== 'gone' && c.st !== 'fold' && c.st !== 'slide').length;
      if (this.spitT <= 0 && alive < COPY_MAX) { this.spitT = SPIT_EVERY; this.spit(); }
      else if (this.spitT <= 0) this.spitT = 1.0;
    }
    this.updateReplyBlast(dt, !one);
    this.updateCopies(dt);
  }
  // ---------------- GB-27: paper attack visuals shared by Reply-All and the Unread Badge ----------------
  private raFx: Phaser.GameObjects.Image[] = []; private ubFx: Phaser.GameObjects.Image[] = [];
  private fxImg(pool: Phaser.GameObjects.Image[], i: number, frame: number, depth: number) {
    let im = pool[i];
    if (!im || !im.active) { im = this.s.add.image(0, 0, 'mr_rider', frame); this.s.objs.push(im); pool[i] = im; }
    im.setFrame(frame).setDepth(depth).setVisible(true);
    return im;
  }
  private hideFx(pool: Phaser.GameObjects.Image[]) { for (const im of pool) if (im && im.active) im.setVisible(false); }
  /** paper crumple / scatter: folded scraps tumble out and fade */
  private paperScatter(x: number, y: number, ang: number, n = 6, tint = 0xffffff) {
    const s = this.s;
    for (let i = 0; i < n; i++) {
      const a = ang + Math.PI + (i - (n - 1) / 2) * 0.42 + (Math.random() - 0.5) * 0.3, d = 26 + Math.random() * 34;
      const bit = s.add.image(x, y, 'mr_rider', i % 3).setScale(0.1 + Math.random() * 0.06).setRotation(Math.random() * 6).setDepth(3001).setAlpha(0.95).setTint(tint);
      s.objs.push(bit);
      s.tweens.add({ targets: bit, x: x + Math.cos(a) * d, y: y + Math.sin(a) * d * 0.6 + 8, rotation: bit.rotation + (Math.random() - 0.5) * 7, scaleX: 0.05, scaleY: 0.07, alpha: 0, duration: 380 + Math.random() * 220, ease: 'Quad.easeOut', onComplete: () => bit.destroy() });
    }
  }
  private g() { if (!this.atkG) { this.atkG = this.s.add.graphics().setDepth(-900); this.s.objs.push(this.atkG); } return this.atkG; }
  /** the badge's marks and falling squares draw over the actors (a mark under Noor's feet would hide behind her) */
  private gTop() { if (!this.atkTop) { this.atkTop = this.s.add.graphics().setDepth(3000); this.s.objs.push(this.atkTop); } return this.atkTop; }
  /** Reply-All's attack: the stack rears up and a lane on the floor fills toward Noor (the tell); then a burst of slips
   *  blasts down the lane. Step out of the lane or dash through it. Stops once it answers ONE. */
  private updateReplyBlast(dt: number, armed: boolean) {
    const s = this.s, M = MR.sorting, o = { x: M.ra.x - 20, y: M.ra.y - 6 };
    const g = this.g();
    if (!armed || this.calm || s.dying || this.ended) { if (this.raTell >= 0) { this.raTell = -1; g.clear(); } this.hideFx(this.raFx); return; }
    const dx = s.x - o.x, dy = s.y - o.y, d = Math.hypot(dx, dy);
    if (this.raTell < 0) {
      this.raCool -= dt;
      if (this.raCool <= 0 && d < RA_RANGE && !s.busy && this.phase !== 'carry') {
        this.raTell = 0; this.raFired = false; this.raAng = Math.atan2(dy, dx); this.spitting = 0; this.play('mr_rustle', 0.5);
        if (this.ra) s.tweens.add({ targets: this.ra, scaleY: 0.56, duration: 260, yoyo: true });
      }
      return;
    }
    this.raTell += dt;
    const ux = Math.cos(this.raAng), uy = Math.sin(this.raAng), nx = -uy, ny = ux;
    const V = (x: number, y: number) => new Phaser.Math.Vector2(x, y);
    const lane = (len: number, half: number) => [
      V(o.x + nx * half, o.y + ny * half), V(o.x + ux * len + nx * half, o.y + uy * len + ny * half),
      V(o.x + ux * len - nx * half, o.y + uy * len - ny * half), V(o.x - nx * half, o.y - ny * half)];
    g.clear();
    if (this.raTell < RA_TELL) {
      const k = this.raTell / RA_TELL;
      // GB-27 wind-up: the lead copy lifts off the stack, tilts toward Noor and flutters
      const fl = Math.sin(this.raTell * 26);
      const lead = this.fxImg(this.raFx, 0, 2, 3000);
      lead.setPosition(o.x + ux * 10, o.y + uy * 10 - 16 - 16 * k - 2 * fl).setRotation(this.raAng + 0.12 * fl).setScale(0.36 + 0.1 * k).setAlpha(0.95).setTint(0xd8d6d0);
      for (let j = 0; j < 4; j++) {
        const gh = this.fxImg(this.raFx, 1 + j, j % 2 ? 0 : 2, -890), d = 70 + (RA_LEN - 90) * (j / 3);
        gh.setPosition(o.x + ux * d, o.y + uy * d).setRotation(this.raAng + Math.sin(this.raTell * 9 + j) * 0.08).setScale(0.36).setTint(0xd8d6d0).setAlpha(k * 1.15 > j / 4 ? 0.35 + 0.2 * k : 0.12);
      }
      g.fillStyle(0xe8e2d0, 0.10 + 0.10 * k); g.fillPoints(lane(RA_LEN * Math.min(1, k * 1.4), RA_HALF), true);
      g.lineStyle(2, 0xe8e2d0, 0.35 + 0.4 * (Math.sin(this.raTell * 28) > 0 ? 1 : 0)); g.strokePoints(lane(RA_LEN, RA_HALF), true);
      return;
    }
    this.hideFx(this.raFx);
    if (!this.raFired) {
      this.raFired = true; this.raBlasts++; this.play('mr_spit', 0.8); s.cameras.main.shake(90, 0.002);
      const along = dx * ux + dy * uy, perp = Math.abs(dx * nx + dy * ny);
      if (along > -10 && along < RA_LEN + 10 && perp < RA_HALF + 10 && s.hurtNoor('reply all')) { this.raHits++; s.slide(ux * 60, uy * 60); }
      // GB-27: the slips are animated grey letter copies (mr_rider art, as The Inbox volleys): tilted along the lane,
      // fluttering, with paper speed streaks, crumpling / scattering into scraps where they land
      for (let i = 0; i < 6; i++) {
        const off = (i - 2.5) * 8, delay = i * 18, dur = 300 + i * 30, ang = this.raAng;
        const ex = o.x + ux * (RA_LEN - i * 14) + nx * off * 1.6, ey = o.y + uy * (RA_LEN - i * 14) + ny * off * 1.6;
        const r = s.add.image(o.x + nx * off, o.y + ny * off, 'mr_rider', i % 3 === 1 ? 0 : 2).setScale(0.36).setRotation(ang).setDepth(3000).setTint(0xd8d6d0);
        const trail = s.add.graphics().setDepth(2999);
        s.objs.push(r, trail);
        const ph = Math.random() * 6;
        s.tweens.add({ targets: r, x: ex, y: ey, duration: dur, delay, ease: 'Quad.easeOut',
          onUpdate: tw => {
            const p = tw.progress, fl = Math.sin(p * 22 + ph);
            r.setRotation(ang + 0.24 * fl).setScale(0.36 * (1 + 0.06 * fl), 0.36 * (1 - 0.12 * Math.abs(fl)));
            trail.clear();
            for (let q = 1; q <= 3; q++) {
              const back = 14 * q + 8, side = (q - 2) * 4;
              const x1 = r.x - ux * back + nx * side, y1 = r.y - uy * back + ny * side;
              trail.lineStyle(q === 2 ? 2 : 1.2, 0xe8e2d0, 0.5 * (1 - q * 0.22) * (1 - p * 0.5));
              trail.lineBetween(x1, y1, x1 - ux * (22 - q * 4), y1 - uy * (22 - q * 4));
            }
          },
          onComplete: () => {
            trail.destroy(); this.paperScatter(r.x, r.y, ang, 5, 0xcfcbc2);
            s.tweens.add({ targets: r, alpha: 0, scaleX: 0.2, scaleY: 0.28, rotation: r.rotation + 0.8, duration: 160, onComplete: () => r.destroy() });
          } });
      }
    }
    const k = Math.min(1, (this.raTell - RA_TELL) / 0.3);
    g.fillStyle(0xe8e2d0, 0.28 * (1 - k)); g.fillPoints(lane(RA_LEN, RA_HALF), true);
    if (k >= 1) { this.raTell = -1; this.raCool = RA_COOL; g.clear(); }
  }
  private spit() {
    const s = this.s, M = MR.sorting;
    // copies take a belt that runs west (toward Noor); with both belts turned east they just wander out of the stack
    const west = (['A', 'B'] as const).filter(b => this.beltDir(b) < 0);
    const belt: 'A' | 'B' = west.length ? west[this.copyN % west.length] : (this.copyN % 2 ? 'A' : 'B');
    const r = this.beltRect(belt);
    const spr = s.add.sprite(M.ra.x, M.ra.y - 30, 'mr_copy', 0).setScale(0.5).setOrigin(MRART.mr_copy.ox, MRART.mr_copy.oy).setAlpha(0.96);
    const card = s.add.graphics(); this.drawCopyCard(card, this.copyN);
    s.objs.push(spr, card);
    const to = west.length ? { x: r.x1 - 30, y: r.cy + 4 } : { x: M.ra.x - 120 + (this.copyN % 3) * 50, y: M.ra.y + 60 };
    this.copies.push({ id: this.copyN++, spr, card, x: M.ra.x, y: M.ra.y - 10, st: 'spit', t: 0, belt, from: { x: M.ra.x, y: M.ra.y - 10 }, to, bump: 0 });
    this.spitting = 0; this.copiesMade++;
    this.play('mr_spit', 0.5);
    if (this.copiesMade === 2 && !s.save.seen.includes('mr_copies')) { s.save.seen.push('mr_copies'); writeSave(s.save); s.say('fern', 'It answers everyone. It never answers you.', 2600, { box: true }); }
  }
  /** M0: a copy is only the grey loose letter (as in the approved preview): no card, no ink, no shadow. Kept as an empty
   *  Graphics so a later milestone can give copies a face without touching the copy bookkeeping. */
  private drawCopyCard(g: Phaser.GameObjects.Graphics, _seed: number) { g.clear(); }

  private updateCopies(dt: number) {
    const s = this.s, M = MR.sorting;
    for (const c of this.copies) {
      if (c.st === 'gone') continue;
      c.t += dt;
      if (c.st === 'spit') {
        const k = Math.min(1, c.t / 0.55), e = k * (2 - k);
        c.x = c.from.x + (c.to.x - c.from.x) * e; c.y = c.from.y + (c.to.y - c.from.y) * e - Math.sin(k * Math.PI) * 46;
        if (k >= 1) { c.st = this.beltDir(c.belt) < 0 && this.onBelt(c.x, c.y) ? 'ride' : 'walk'; c.t = 0; }
      } else if (c.st === 'ride') {
        const r = this.beltRect(c.belt), d = this.beltDir(c.belt);
        c.x += d * BELT_V * 0.8 * dt; c.y += (r.cy + 4 - c.y) * Math.min(1, dt * 6);
        if (c.x <= r.x0 + 8) { c.st = 'walk'; c.t = 0; c.x = r.x0 - 6; }
        if (c.x >= r.x1 - 8) { c.st = 'walk'; c.t = 0; c.x = r.x1 + 10; }
      } else if (c.st === 'walk') {
        const on = this.onBelt(c.x, c.y);
        if (on) { const nx = c.x + this.beltDir(on) * BELT_V * 0.8 * dt; c.x = nx; }
        const dx = s.x - c.x, dy = s.y - c.y, l = Math.hypot(dx, dy) || 1;
        if (l > 26 && !on) {
          const nx = c.x + dx / l * COPY_WALK * dt, ny = c.y + dy / l * COPY_WALK * dt;
          if (s.canStand(nx, ny)) { c.x = nx; c.y = ny; } else if (s.canStand(nx, c.y)) c.x = nx; else if (s.canStand(c.x, ny)) c.y = ny;
        }
        c.bump = Math.max(0, c.bump - dt);
        if (l < 34 && c.bump <= 0 && !s.dying) { c.bump = 1.2; if (s.hurtNoor('copy')) s.slide(dx / l * 34, dy / l * 34); }
      } else if (c.st === 'fold') {
        const k = c.t - (c.id % 4) * 0;
        const f = Math.min(7, Math.max(0, Math.floor((k / FOLD_DUR) * 8)));
        c.spr.setFrame(6 + f);
        if (k >= FOLD_DUR) { c.st = 'slide'; c.t = 0; }
      } else if (c.st === 'slide') {
        const path = c.path!; const k = Math.min(1, c.t / SLIDE_DUR), e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
        // piecewise along the path (to the belt, along the belt east, into the stack)
        const segs: number[] = []; let tot = 0; for (let i = 1; i < path.length; i++) { const d = Math.hypot(path[i].x - path[i - 1].x, path[i].y - path[i - 1].y); segs.push(d); tot += d; }
        let u = e * tot, i = 0; while (i < segs.length - 1 && u > segs[i]) { u -= segs[i]; i++; }
        const a = path[i], b = path[i + 1], q = segs[i] ? Math.min(1, u / segs[i]) : 1;
        c.x = a.x + (b.x - a.x) * q; c.y = a.y + (b.y - a.y) * q;
        c.spr.setScale(0.5 * (1 - 0.35 * Math.max(0, (k - 0.8) / 0.2)));
        if (k >= 1) { c.st = 'gone'; c.spr.destroy(); c.card.destroy(); this.copiesFolded++; this.ra && s.tweens.add({ targets: this.ra, scaleY: 0.53, duration: 90, yoyo: true }); }
      }
      if (c.st === 'gone') continue;
      if (c.st === 'ride' || c.st === 'walk') c.spr.setFrame(Math.floor(s.t * 6 + c.id) % 6);
      c.spr.setPosition(c.x, c.y).setDepth(c.y);
      c.card.setPosition(c.x - 4, c.y - 6).setDepth(c.y + 1).setVisible(c.st !== 'fold' && c.st !== 'slide');
    }
    this.copies = this.copies.filter(c => c.st !== 'gone');
  }
  /** ALL -> ONE: every copy folds like a letter and slides back along the belts into the real stack */
  private onReplyOne() {
    const M = MR.sorting; let i = 0;
    for (const c of this.copies) {
      if (c.st === 'gone') continue;
      const belt = this.onBelt(c.x, c.y) ?? (Math.abs(c.y - M.beltA.cy) < Math.abs(c.y - M.beltB.cy) ? 'A' : 'B');
      const r = this.beltRect(belt);
      const path = [{ x: c.x, y: c.y }];
      if (c.x < r.x1 - 20) { path.push({ x: Phaser.Math.Clamp(c.x, r.x0 + 6, r.x1 - 6), y: r.cy + 4 }); path.push({ x: r.x1 - 10, y: r.cy + 4 }); }
      path.push({ x: M.ra.x, y: M.ra.y - 24 });
      c.path = path; c.st = 'fold'; c.t = -(i++) * FOLD_STAG;
    }
    this.play('mr_fold', 0.7);
    this.spitting = -1;
  }
  private onBeltTurn() {
    this.play('mr_flip', 0.7);
    if (!this.s.save.seen.includes('mr_east')) { this.s.save.seen.push('mr_east'); writeSave(this.s.save); this.s.time.delayedCall(500, () => this.s.say('noor', 'East. Finally.', 1600, { box: true })); }
  }

  // ---------------------------------------------------------------- the dead letter office
  private buildDeadLetter() {
    const s = this.s, U = MR.deadletter;
    this.ubRig = s.add.container(U.ub.x, U.ub.y).setDepth(U.ub.y); s.objs.push(this.ubRig);
    this.ub = s.add.sprite(0, 0, 'mr_ub', 0).setScale(MRART.mr_ub.ds).setOrigin(MRART.mr_ub.ox, MRART.mr_ub.oy);
    this.ubRig.add(this.ub);
    s.dyn.mrDesk = { x: 696, y: 408, w: 194, h: 54 };
    s.dyn.mrStamp = { x: 214, y: 478, w: 152, h: 44 };
    s.dyn.mrUB = { x: U.ub.x - 66, y: U.ub.y - 6, w: 132, h: 44 };
    const read = this.badgeRead();
    s.dyn.mrDoor = read ? null : { x: U.door.x, y: U.door.y, w: U.door.w, h: U.door.h + 12 };
    if (read) { this.ubReadT = 99; if (s.bg.open) s.bg.open.setAlpha(1); }
    if (!s.save.seen.includes('mr_desk')) {
      s.save.seen.push('mr_desk'); writeSave(s.save);
      s.time.delayedCall(900, () => { s.say('fern', 'Your desk was cleared in August.', 2400, { box: true }); s.say('noor', "I didn't leave. I was\u2014", 2000, { box: true }); });
    }
  }
  private updateDeadLetter(dt: number) {
    const s = this.s;
    if (this.ubReadT >= 0) {
      this.ubReadT += dt; const f = Math.min(7, Math.floor(this.ubReadT / 0.1));
      this.ub!.setFrame(18 + f); return;
    }
    if (!s.dying && !this.ended && this.ubStage < 3) {
      this.ubT += dt;
      if (this.ubT >= UB_STAGE_T) { this.ubT = 0; this.ubStage++; this.play('mr_rustle', 0.6); s.tweens.add({ targets: this.ub, scaleX: MRART.mr_ub.ds * 1.08, scaleY: MRART.mr_ub.ds * 1.12, duration: 110, yoyo: true }); }
    }
    this.ub!.setFrame((this.ubStage - 1) * 6 + Math.floor(s.t * 5) % 6);
    this.updatePing(dt);
  }
  /** Unread Badge's attack: one notification square per stage is marked on the floor where Noor stands (the tell: square
   *  outlines, blinking), then red squares drop onto the marks. Keep moving. Stops once it is READ. */
  private updatePing(dt: number) {
    const s = this.s, U = MR.deadletter.ub, g = this.gTop();
    if (this.calm || s.dying || this.ended || this.badgeRead()) { if (this.ubTell >= 0) { this.ubTell = -1; this.ubMarks = []; g.clear(); } this.hideFx(this.ubFx); return; }
    if (this.ubTell < 0) {
      this.ubCool -= dt;
      if (this.ubCool <= 0 && Math.hypot(s.x - U.x, s.y - U.y) < UB_RANGE && !s.busy && this.phase !== 'carry') {
        this.ubTell = 0; this.ubMarks = [];
        const offs = [[0, 0], [-74, 30], [70, -26]];
        for (let i = 0; i < this.ubStage; i++) {
          const x = s.x + offs[i][0], y = s.y + offs[i][1];
          if (i === 0 || s.canStand(x, y)) this.ubMarks.push({ x, y, landed: false });
        }
        this.play('mr_rustle', 0.45);
      }
      return;
    }
    this.ubTell += dt; g.clear();
    const blink = Math.sin(this.ubTell * 24) > 0 ? 0.85 : 0.35;
    // GB-27: paper, not squares. The tell is a blinking sealed-envelope ghost on the floor; a red-tabbed sealed envelope
    // drops onto it, spinning slightly, and crumples / scatters into paper scraps on landing (as The Inbox minion).
    this.ubMarks.forEach((m, i) => {
      const fall = Math.min(1, Math.max(0, this.ubTell - UB_TELL) / 0.16);
      const ghost = this.fxImg(this.ubFx, i * 2, 1, -890);
      const drop = this.fxImg(this.ubFx, i * 2 + 1, 1, 3000);
      if (!m.landed) {
        g.lineStyle(2, 0xe0463c, blink * 0.8); g.strokeRect(m.x - 30, m.y - 14, 60, 28);
        ghost.setPosition(m.x, m.y - 8).setRotation(0).setScale(0.62, 0.5).setTint(0xff6a58).setAlpha(0.25 + 0.45 * blink).setVisible(true);
        if (this.ubTell > UB_TELL) {
          drop.setVisible(true).setPosition(m.x, m.y - 30 - 230 * (1 - fall * fall)).setRotation((1 - fall) * 1.2 + i * 0.3).setScale(0.5 + 0.06 * (1 - fall)).setAlpha(1).setTint(0xffb0a4);
          if (fall >= 1) {
            m.landed = true; this.ubPings++; sfx('block', 0.4);
            this.paperScatter(m.x, m.y - 8, -Math.PI / 2, 7, 0xf0d8cc);
            if (Math.abs(s.x - m.x) < 30 && Math.abs(s.y - m.y) < 20 && s.hurtNoor('unread')) { this.ubHits++; const a = Math.atan2(s.y - U.y, s.x - U.x); s.slide(Math.cos(a) * 40, Math.sin(a) * 40); }
          }
        } else drop.setVisible(false);
      } else {
        const fade = Math.max(0, 1 - (this.ubTell - UB_TELL - 0.16) / 0.34);
        ghost.setVisible(false);
        drop.setVisible(true).setPosition(m.x, m.y - 30).setRotation(0).setScale(0.5 * (1 - 0.3 * (1 - fade)), 0.32).setAlpha(fade).setTint(0xffb0a4);
      }
    });
    if (this.ubTell > UB_TELL + 0.5) { this.ubTell = -1; this.ubMarks = []; this.ubCool = Math.max(2.8, UB_COOL - this.ubStage * 0.7); g.clear(); this.hideFx(this.ubFx); }
  }
  private onRead() {
    const s = this.s;
    this.ubReadT = 0; this.play('mr_flap', 0.8);
    s.time.delayedCall(900, () => {
      s.dyn.mrDoor = null;
      if (s.bg.open) s.tweens.add({ targets: s.bg.open, alpha: 1, duration: 900 });
      sfx('door_open');
    });
    s.time.delayedCall(1300, () => s.say('noor', '...Somebody should have.', 2000, { box: true }));
  }

  // ---------------------------------------------------------------- the outbox hall
  private buildOutbox() {
    const s = this.s;
    s.dyn.mrGate = { x: MR.outbox.gateX + 84, y: 250, w: 24, h: 460 };
    this.typing = this.loop('mr_typing', 0);
    this.termText = s.add.text(1238, 224, '', { fontFamily: 'IBM Plex Mono', fontSize: '13px', fontStyle: '500', color: '#9fe8c8', backgroundColor: 'rgba(6,14,18,0.82)', padding: { x: 6, y: 3 } }).setOrigin(1, 1).setDepth(3000).setAlpha(0);
    s.objs.push(this.termText);
  }
  private updateOutbox(dt: number) {
    const s = this.s, T = MR.outbox.term;
    // the terminal types by itself; it stops while Noor is near, and starts again a beat after she leaves
    const d = Math.abs(s.x - T.x);   // along the hall
    const want = d < 420 ? 0 : 0.34 * Math.min(1, (d - 420) / 260);
    if (this.typing) { try { const ws = this.typing as Phaser.Sound.WebAudioSound; const v = ws.volume / Math.max(0.0001, getMasterVolume()); ws.setVolume(getMasterVolume() * (v + (want - v) * Math.min(1, dt * (want > v ? 0.8 : 4)))); } catch { /* */ } }
    if (s.x > 560 && this.termText) {
      const line = 'Love you too, Papa.';
      this.termText.setAlpha(Math.min(1, this.termText.alpha + dt * 2));
      this.termT += dt; if (this.termT > 0.11 && this.termN < line.length) { this.termT = 0; this.termN++; }
      this.termText.setText('> ' + line.slice(0, this.termN) + (Math.sin(s.t * 6) > 0 ? '\u258c' : ' '));
    }
    // the reader gate reads her name and opens onto the Inbox (the boss); the first time, she says so first
    if (!this.ended && s.x >= MR.outbox.gateX && !s.dying) {
      this.ended = true; s.busy = true;
      const first = !s.save.seen.includes('mr_end');
      if (first) { s.say('noor', "That's my name on it.", 2200, { box: true }); s.save.seen.push('mr_end'); }
      writeSave(s.save);
      s.dyn.mrGate = null; sfx('door_open');
      s.time.delayedCall(first ? 2600 : 500, () => { s.busy = false; s.goRoom('inbox'); });
    }
  }

  // ---------------------------------------------------------------- combat hook: J strikes tear copies (one hit each)
  strike(x: number, y: number, a0: number, _hit: number): number {
    let n = 0;
    for (const c of this.copies) {
      if (c.st !== 'walk' && c.st !== 'ride') continue;
      const dx = c.x - x, dy = c.y - y, d = Math.hypot(dx, dy);
      let da = Math.abs(Math.atan2(dy, dx) - a0); if (da > Math.PI) da = 2 * Math.PI - da;
      if (d < 92 && (da < 1.3 || d < 30)) { n++; this.tear(c); }
    }
    if (this.boss) n += this.boss.strike(x, y, a0);
    return n;
  }
  private tear(c: Copy) {
    const s = this.s; c.st = 'gone'; this.copiesTorn++;
    sfx('draft_tear', 0.6);
    for (let i = 0; i < 7; i++) {
      const p = s.add.rectangle(c.x, c.y - 26, 7, 5, 0xc9c7c0, 1).setDepth(c.y + 2).setAngle(Math.random() * 90);
      s.objs.push(p); s.tweens.add({ targets: p, x: c.x + (Math.random() - 0.5) * 80, y: c.y - 10 + Math.random() * 30, angle: p.angle + 200, alpha: 0, duration: 520 + Math.random() * 200, onComplete: () => p.destroy() });
    }
    c.spr.destroy(); c.card.destroy();
  }

  // ---------------------------------------------------------------- per frame
  update(dt: number) {
    const s = this.s;
    if (this.id === 'sorting') this.updateSorting(dt);
    if (this.id === 'deadletter') this.updateDeadLetter(dt);
    if (this.id === 'outbox') this.updateOutbox(dt);
    this.boss?.update(dt);
    // the holding indicator: the word on a slip, on a short cyan stem from the Caret's top (no rings)
    const ride = !!this.carried && (this.phase === 'carry' || this.phase === 'home' || this.phase === 'toW' || this.phase === 'inW' || this.phase === 'bounce');
    this.slip.setVisible(ride);
    if (ride) {
      const word = this.carried!.word, bob = Math.sin(s.t * 4) * 1.5;
      if (this.slipText.text !== word) this.slipText.setText(word);
      const w = Math.max(40, this.slipText.width + 14), g = this.slipG; g.clear();
      g.fillStyle(0x78e4e8, 0.9).fillRect(-1, 11, 2, 15);                // the stem down to the Caret
      g.fillStyle(0x0a0e14, 0.5).fillRect(-w / 2 + 2, -8, w, 20);
      g.fillStyle(0xe8e0cc, 1).fillRect(-w / 2, -10, w, 20); g.lineStyle(1, 0x3a3226, 1).strokeRect(-w / 2, -10, w, 20);
      g.fillStyle(0x78e4e8, 1).fillRect(-w / 2, 9, w, 3);                  // cyan foot bar: this word is held
      this.slip.setPosition(s.caret.x + 1, s.caret.y - 58 + bob);
      if (this.phase === 'carry') s.caret.setTint(0xc8fbfc); else s.caret.clearTint();
    } else s.caret.clearTint();
    if (this.phase === 'carry' || this.phase === 'idle') this.refreshCards();
    this.westCue();
    for (const c of Object.values(this.cards)) c!.setGlow(0.55 + 0.45 * Math.sin(s.t * 4));
    this.updateChip();
  }
  private westCueSaid = false;
  /** GB-12: one short Fern line the first time Noor holds a belt's WEST: where it goes. */
  private westCue() {
    const c = this.carried;
    if (this.westCueSaid || this.phase !== 'carry' || !c || c.word !== 'WEST' || !(c.from === 'm_beltA' || c.from === 'm_beltB')) return;
    if (this.s.dialogue?.busy) return;
    this.westCueSaid = true;
    this.s.say('fern', 'WEST can cross the chute. The exit card takes it.', 3200);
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
  private play(key: string, vol: number) { try { if (this.s.cache.audio.exists(key)) this.s.sound.play(key, { volume: vol * getMasterVolume() }); } catch { /* */ } }
  private loop(key: string, vol: number) {
    try { if (!this.s.cache.audio.exists(key)) return undefined; const snd = this.s.sound.add(key, { loop: true, volume: vol * getMasterVolume() }); snd.play(); return snd; } catch { return undefined; }
  }

  // ---------------------------------------------------------------- tests
  state() {
    const cs: Record<string, unknown> = {};
    for (const [id, c] of Object.entries(this.cards)) cs[id] = { ...c!.testState(), out: this.cardOn(id as CardId), bounds: c!.bounds(0), words: this.s.plateById(id)?.words.join(' '), wb: [0, 1, 2].map(i => c!.wordBox(i)) };
    return {
      room: this.id, phase: this.phase, carried: this.carried?.word ?? null, from: this.carried?.from ?? null, inCard: this.inCard, sel: this.sel, bounces: this.bounces, trades: this.trades,
      sendTarget: this.phase === 'idle' ? this.sendTarget() : null, writeTarget: this.phase === 'carry' ? this.writeTarget() : null,
      slip: this.slip.visible ? { text: this.slipText.text, x: Math.round(this.slip.x), y: Math.round(this.slip.y) } : null,
      chip: { visible: this.chip.isShown(), key: this.chip.currentKey(), verb: this.chip.currentVerb() },
      replyOne: this.replyOne(), beltA: this.beltDir('A'), beltB: this.beltDir('B'), noorOnBelt: this.noorOnBelt,
      taps: this.taps, atk: { calm: this.calm, raTell: this.raTell, raBlasts: this.raBlasts, raHits: this.raHits, ubTell: this.ubTell, ubPings: this.ubPings, ubHits: this.ubHits, ubMarks: this.ubMarks.length },
      copies: this.copies.map(c => ({ st: c.st, x: Math.round(c.x), y: Math.round(c.y), belt: c.belt, frame: Number(c.spr.frame.name), ...this.copyLook(c) })),
      copiesMade: this.copiesMade, copiesTorn: this.copiesTorn, copiesFolded: this.copiesFolded,
      raFrame: this.ra ? Number(this.ra.frame.name) : null, ubStage: this.ubStage, ubFrame: this.ub ? Number(this.ub.frame.name) : null, read: this.badgeRead(),
      door: !!this.s.dyn.mrDoor, exitOpen: this.exitOpen(), ended: this.ended, beltFrame: this.belts ? this.belts.map(b => b.frame.name).join(',') : null,
      boss: this.boss?.state() ?? null,
      typingVol: this.typing ? (this.typing as Phaser.Sound.WebAudioSound).volume : null, term: this.termText?.text ?? null, cards: cs,
    };
  }
  /** What a copy shows, measured from the scene (not assumed): text objects on it, a shadow under it, its tint. */
  private copyLook(c: Copy) {
    const near = (o: Phaser.GameObjects.GameObject) => { const p = o as unknown as { x: number; y: number; visible: boolean; active: boolean }; return p.active && p.visible && Math.abs(p.x - c.spr.x) < 40 && Math.abs(p.y - c.spr.y) < 40; };
    const list = this.s.children.list;
    const letters = list.filter(o => o instanceof Phaser.GameObjects.Text && near(o) && (o as Phaser.GameObjects.Text).text.trim().length > 0 && o !== this.slipText).length;
    const shadows = list.filter(o => (o instanceof Phaser.GameObjects.Image || o instanceof Phaser.GameObjects.Sprite) && o !== c.spr && near(o) && /shadow|pool/.test((o as Phaser.GameObjects.Image).texture.key)).length;
    // the sheet's own colour, sampled across the paper (the copies are rendered grey; no tint is applied)
    let sat = 0, n = 0; const f = c.spr.frame;
    for (let i = -2; i <= 2; i++) for (let j = -1; j <= 1; j++) {
      const px = this.s.textures.getPixel(Math.round(f.width / 2 + i * f.width / 8), Math.round(f.height * 0.45 + j * f.height / 10), c.spr.texture.key, f.name);
      if (px && px.alpha > 200) { sat += Math.max(px.red, px.green, px.blue) - Math.min(px.red, px.green, px.blue); n++; }
    }
    return { letters, shadowless: shadows === 0, grey: n > 0 && sat / n < 26, tinted: c.spr.isTinted, cardDrawn: (c.card as unknown as { commandBuffer?: unknown[] }).commandBuffer?.length ?? 0 };
  }
  /** test hooks: 'spit' (a copy now), 'grow' (next Unread stage), 'fast' (spit timer to 0), 'tidy' (no copies for 12 s),
   *  'calm' / 'fierce' (Reply-All's and the badge's attacks off / on now) */
  debug(cmd: string) {
    if (cmd === 'spit' && this.id === 'sorting') { this.spit(); return true; }
    if (cmd === 'grow' && this.id === 'deadletter') { this.ubT = UB_STAGE_T; return true; }
    if (cmd === 'fast') { this.spitT = 0; return true; }
    if (cmd === 'tidy') { for (const c of this.copies) { c.spr.destroy(); c.card.destroy(); } this.copies = []; this.spitT = 12; return true; }   // no loose copies for a while (attack checks)
    if (this.boss?.debug(cmd)) return true;
    if (cmd === 'calm') { CALM = true; return true; }
    if (cmd === 'fierce') { CALM = false; this.raCool = 0; this.ubCool = 0; return true; }
    return false;
  }
}
