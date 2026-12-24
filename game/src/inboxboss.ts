// The Inbox (Level 2 boss, docs/story/inbox-boss.md): the room behind the Outbox reader gate. The fight is three trades on
// the Mailroom's card rules (mailroom.ts does the cards); this module is the room's behaviour around them.
//
// Phase 1  INBOX IS FULL      volleys of unopened envelopes down three lanes (the lanes fill first: step out or dash).
//                             EMPTY comes from the shred bin (BIN IS EMPTY). The feed stops and the spill slides away.
// Phase 2  SENDER IS UNKNOWN  small mail minions shake out of the trays: letter stacks that blast a lane (Reply-All's tell)
//                             and sealed envelopes that drop a red square where Noor stands (the badge's tell). J tears
//                             them (two hits); the feed sends another while the phase lasts. PAPA comes from the envelope
//                             Noor kept; written over UNKNOWN, every minion folds.
// Phase 3  MESSAGE IS UNREAD  no attacks. READ comes from the kept envelope's card (ENVELOPE IS READ, the same take and
//                             write). Noor reads the letter (the text stays off-screen) and Level 2's end card follows.
// The phase is read from the plates (save.plates), so death, a reload or a dev jump always lands in the right phase.
import Phaser from 'phaser';
import type { GameScene } from './game';
import { sfx } from './sfx';
import { writeSave } from './save';
import { MRART } from './mailroomart';
import { IBART } from './inboxart';
import { takeDevInboxP2Grace } from './devflag';

export interface BossHost { word(id: string): string; readonly calm: boolean; carrying(): boolean; play(key: string, vol: number): void; refresh(): void }

/** layout (screen px, from art/tools/mailroom/inbox.py's world coords through the sprite camera) */
export const IB = {
  origin: { x: 731, y: 372 },                 // the front of the spill under the trays: where volleys leave from
  trays: { x: 533, y: 252, w: 396, h: 96 },   // the trays' footprint (solid)
  bin: { x: 204, y: 200, w: 98, h: 50 },      // the shred bin (solid)
  env: { x: 290, y: 486 },                    // the envelope Noor kept, on the floor, clear of the bottom HUD scrim (y > 580)
  mouth: { x: 434, y: 272 },                  // the feed chute's mouth, left of the trays (inbox.py SX)
  counter: { x: 1029, y: 62 },                // the unread counter on the wall (clear of the HUD)
  spawn: { x: 132, y: 262 },
};
const VOL_TELL = 0.9, VOL_COOL = 3.4, VOL_LEN = 560, VOL_HALF = 24, VOL_SPREAD = 0.36;
const MR_TELL = 0.75, MR_COOL = 4.2, MR_LEN = 330, MR_HALF = 18;   // the small letter stacks (a short Reply-All lane)
const MU_TELL = 0.9, MU_COOL = 4.8;                                 // the small sealed envelopes (one badge square)
const MINI_HP = 2, RESPAWN = 8, MINI_SCALE = 1.25;
// minion frames: idle 0-5, tell 6-8, attack 9-11, fold 12-17
const F_TELL = 6, F_ATTACK = 9, F_FOLD = 12;
const HOME: { kind: 'ra' | 'ub'; x: number; y: number }[] = [{ kind: 'ra', x: 470, y: 452 }, { kind: 'ra', x: 1010, y: 470 }, { kind: 'ub', x: 760, y: 560 }];

type MiniSt = 'in' | 'live' | 'fold' | 'gone';
interface Mini { kind: 'ra' | 'ub'; slot: number; root: Phaser.GameObjects.Container; spr: Phaser.GameObjects.Sprite; ft: number; x: number; y: number; hp: number; st: MiniSt; t: number; cool: number; tell: number; ang: number; fired: boolean; mark: { x: number; y: number } | null; flash: number; dive?: boolean; attacks?: number; divesN?: number; diveFrom?: { x: number; y: number } }

type Pat = 'fan' | 'sweep' | 'cross' | 'feint';
interface Lane { ox: number; oy: number; ang: number; len: number; half: number }
interface Wave { lanes: Lane[]; d: number; speed: number; kind: 'sweep' | 'cross' | 'fan' | 'dive'; tag: number; envs: { im: Phaser.GameObjects.Image; ln: Lane; back: number; off: number; ph: number }[]; trails: Phaser.GameObjects.Graphics; live: boolean; dead?: boolean }
const SW_TELL = 1.0, SW_GAP = 150, SW_MIN = 110, SW_MAX = 1170;
const CR_TELL = 0.65;
const FE_TELL = 0.8, FE_TELL2 = 0.55;

export class InboxBoss {
  phase = 1;
  private g: Phaser.GameObjects.Graphics; private top: Phaser.GameObjects.Graphics;
  private counter: Phaser.GameObjects.Text;
  private envSpr: Phaser.GameObjects.Image;
  private count = 1284; private countT = 0;
  private vTell = -1; private vCool = 2.2; private vAng = 0; private vFired = false;
  minis: Mini[] = []; private respawnT = -1;
  private graceT = 0;   // GB-23: dev-jump arrival grace (s) during which the phase-2 minions hold their attacks
  volleys = 0; volleyHits = 0; miniBlasts = 0; miniPings = 0; miniHits = 0; folded = 0; torn = 0;
  done = false; reading = false; private readObjs: Phaser.GameObjects.GameObject[] = [];

  constructor(private s: GameScene, private host: BossHost) {
    this.g = s.add.graphics().setDepth(-900);
    this.top = s.add.graphics().setDepth(3000);
    this.counter = s.add.text(IB.counter.x, IB.counter.y, '', { fontFamily: 'IBM Plex Mono', fontSize: '15px', fontStyle: '600', color: '#ff8a76' }).setOrigin(0.5).setDepth(-800);
    // the kept envelope: one of the floor's own envelope sprites, set apart on the floor where its card hangs
    this.envSpr = s.add.image(IB.env.x - 8, IB.env.y + 26, 'mr_rider', 1).setScale(0.6).setOrigin(MRART.mr_rider.ox, MRART.mr_rider.oy).setDepth(IB.env.y - 30).setRotation(-0.12);
    s.objs.push(this.g, this.top, this.counter, this.envSpr);
    s.dyn.ibTrays = { ...IB.trays }; s.dyn.ibBin = { ...IB.bin };
    this.phase = this.readPhase();
    if (this.phase >= 2 && s.bg.open) s.bg.open.setAlpha(1);
    this.count = this.phase === 1 ? 1284 : this.phase === 2 ? 37 : this.phase === 3 ? 1 : 0;
    if (this.phase === 2) for (let i = 0; i < HOME.length; i++) this.spawnMini(i, true);
    if (takeDevInboxP2Grace() && this.phase === 2) this.graceT = 3.5;
    if (this.phase >= 4) { this.done = true; this.envSpr.setVisible(false); }
    this.setCount();
    if (!s.save.seen.includes('ib_in')) {
      s.save.seen.push('ib_in'); writeSave(s.save);
      s.time.delayedCall(700, () => { s.say('noor', 'All of it has my name on it.', 2400, { box: true }); s.say('fern', 'Then it can be changed.', 2200, { box: true }); });
    }
  }
  readPhase() {
    const w = (id: string) => this.host.word(id);
    if (w('m_inbox') === 'FULL') return 1;
    if (w('m_sender') === 'UNKNOWN') return 2;
    if (w('m_message') === 'UNREAD') return 3;
    return 4;
  }
  private setCount() { this.counter.setText('UNREAD  ' + this.count.toLocaleString('en-US')); this.counter.setColor(this.count > 0 ? '#ff8a76' : '#7d8a90'); }

  /** a trade on one of the boss cards (mailroom.ts calls this after the plates change) */
  onTrade() {
    const s = this.s, was = this.phase, now = this.readPhase();
    if (now === was) return;
    this.phase = now;
    this.clearWaves(); this.vTell = -1; this.p2Tell = -1; this.p2Cool = 3.2;
    if (was === 1 && now === 2) { this.g.clear(); s.cameras.main.shake(260, 0.003); this.host.play('mr_rustle', 0.9);
      if (s.bg.open) s.tweens.add({ targets: s.bg.open, alpha: 1, duration: 1400, ease: 'Sine.easeInOut' });
      s.tweens.addCounter({ from: this.count, to: 37, duration: 1400, onUpdate: tw => { this.count = Math.round(tw.getValue() ?? 37); this.setCount(); } });
      s.time.delayedCall(1500, () => { if (this.phase === 2) { for (let i = 0; i < HOME.length; i++) this.spawnMini(i, false); s.say('fern', 'It still won\u2019t say who sent it.', 2400, { box: true }); } });
    }
    if (was === 2 && now === 3) {
      for (const m of this.minis) if (m.st === 'live' || m.st === 'in') this.fold(m, false);
      this.respawnT = -1; this.top.clear(); this.g.clear();
      s.tweens.addCounter({ from: this.count, to: 1, duration: 900, onUpdate: tw => { this.count = Math.round(tw.getValue() ?? 1); this.setCount(); } });
      s.time.delayedCall(1100, () => s.say('noor', 'Papa.', 1800, { box: true }));
    }
    if (now === 4) this.finish();
  }
  /** the end of the fight: Noor reads the letter. Its words stay off-screen (docs/story/inbox-boss.md).
   *  GB-27: an in-engine cutscene. The room dims behind a warm-tinted vignette, a warm desk-lamp pool comes up, Noor sits
   *  down with the letter, and an unfolded, creased ivory letter sheet (drawn procedurally: fold creases, handwriting
   *  strokes, a postage corner) rises into centre frame. The beats play with calm pacing; SPACE / E / click continues
   *  sooner, and the cutscene always ends by itself so nothing can hang. */
  letterCutscene = false; private letterClosed = false; private letterT0 = 0;
  private finish() {
    const s = this.s; this.done = true; this.reading = true; s.busy = true;
    this.envSpr.setVisible(false); this.count = 0; this.setCount();
    if (!s.save.seen.includes('ib_done')) s.save.seen.push('ib_done');
    writeSave(s.save);
    this.host.play('mr_flap', 0.6);
    this.letterCutscene = true; this.letterClosed = false; this.letterT0 = s.t;
    const D = 2400;
    // 1. warm-tinted vignette: dark edges, warm brown cast
    const veil = s.add.rectangle(640, 360, 1280, 720, 0x1a0e08, 0).setDepth(3500); s.objs.push(veil); this.readObjs.push(veil);
    s.tweens.add({ targets: veil, alpha: 0.62, duration: 2000, ease: 'Sine.easeInOut' });
    const vig = s.add.graphics().setDepth(3501).setAlpha(0); s.objs.push(vig); this.readObjs.push(vig);
    for (let i = 0; i < 14; i++) {
      const k = i / 14, inset = i * 16;
      vig.lineStyle(18, 0x0a0503, 0.10 + 0.30 * (1 - k));
      vig.strokeRect(inset, inset, 1280 - inset * 2, 720 - inset * 2);
    }
    s.tweens.add({ targets: vig, alpha: 1, duration: 2200, ease: 'Sine.easeInOut' });
    // 2. warm desk-lamp pool around Noor and under the letter
    const nx = s.noor.x, ny = s.noor.y;
    if (s.textures.exists('pool')) {
      const warm = s.add.image(nx, ny - 30, 'pool').setTint(0xffb868).setAlpha(0).setScale(2.6, 1.7).setDepth(ny - 2).setBlendMode(Phaser.BlendModes.ADD);
      s.objs.push(warm); this.readObjs.push(warm);
      s.tweens.add({ targets: warm, alpha: 0.42, duration: 2600, delay: 600, ease: 'Sine.easeInOut' });
      const lamp = s.add.image(640, 380, 'pool').setTint(0xffc27a).setAlpha(0).setScale(4.2, 3.0).setDepth(3502).setBlendMode(Phaser.BlendModes.ADD);
      s.objs.push(lamp); this.readObjs.push(lamp);
      s.tweens.add({ targets: lamp, alpha: 0.38, duration: 2200, delay: 1400, ease: 'Sine.easeInOut' });
    }
    s.tweens.add({ targets: [s.noor, s.shadow], alpha: 0, duration: 700, delay: 500 });
    if (s.textures.exists('noor_read')) {
      const sit = s.add.image(nx, ny + 6, 'noor_read').setOrigin(96 / 192, 160 / 192).setDepth(ny).setAlpha(0);
      s.objs.push(sit); this.readObjs.push(sit);
      s.tweens.add({ targets: sit, alpha: 1, duration: 900, delay: 800, ease: 'Sine.easeInOut' });
      s.tweens.add({ targets: sit, scaleY: 1.012, duration: 1900, delay: 1700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }
    s.time.delayedCall(1500, () => this.host.play('ib_read', 0.55));
    // 3. the unfolded letter rises into centre frame
    const letter = this.drawLetter();
    letter.setDepth(3550).setAlpha(0).setPosition(640, 470).setScale(0.92);
    s.objs.push(letter); this.readObjs.push(letter);
    s.tweens.add({ targets: letter, alpha: 1, y: 350, scaleX: 1, scaleY: 1, duration: 1500, delay: 1500, ease: 'Cubic.easeOut' });
    s.tweens.add({ targets: letter, rotation: 0.006, duration: 2600, delay: 3000, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    // 4. beats
    s.time.delayedCall(D + 300, () => { if (!this.letterClosed) s.say('noor', 'Papa.', 1800, { box: true }); });
    s.time.delayedCall(D + 2200, () => { if (!this.letterClosed) s.say('noor', 'Okay. I read it.', 2200, { box: true }); });
    s.time.delayedCall(D + 4400, () => { if (!this.letterClosed) s.say('fern', 'It’s quiet now.', 2200, { box: true }); });
    // continue prompt
    const prompt = s.add.text(640, 640, 'SPACE  /  E   CONTINUE', { fontFamily: '"Barlow Condensed", "Arial Narrow", sans-serif', fontSize: '18px', fontStyle: '800', color: '#f2dcc0', letterSpacing: 3 } as Phaser.Types.GameObjects.Text.TextStyle).setOrigin(0.5).setDepth(3560).setAlpha(0);
    s.objs.push(prompt); this.readObjs.push(prompt);
    s.tweens.add({ targets: prompt, alpha: 0.9, duration: 600, delay: D + 800 });
    s.tweens.add({ targets: prompt, alpha: 0.45, duration: 1100, delay: D + 1400, yoyo: true, repeat: -1 });
    const kb = s.input.keyboard;
    const onKey = (e: KeyboardEvent) => { if (e.code === 'Space' || e.code === 'KeyE' || e.code === 'Enter') this.closeLetter(); };
    const onTap = () => this.closeLetter();
    kb?.on('keydown', onKey); s.input.on('pointerdown', onTap);
    this.letterOff = () => { kb?.off('keydown', onKey); s.input.off('pointerdown', onTap); };
    // continue is accepted once the letter is up and the first beat has played
    this.letterReadyAt = D + 800;
    s.time.delayedCall(D + 6300, () => this.closeLetter(true));   // ends by itself ~8.7 s in, before the end card
  }
  private letterOff?: () => void; private letterReadyAt = 1e9;
  private closeLetter(force = false) {
    const s = this.s;
    if (this.letterClosed || !this.letterCutscene) return;
    if (!force && (s.t - this.letterT0) * 1000 < this.letterReadyAt) return;
    this.letterClosed = true; this.letterOff?.();
    try { s.dialogue?.clear(); } catch { /* */ }
    for (const o of this.readObjs) { const ob = o as Phaser.GameObjects.Components.Alpha & Phaser.GameObjects.GameObject; s.tweens.killTweensOf(ob); s.tweens.add({ targets: ob, alpha: 0, duration: 700 }); }
    s.time.delayedCall(750, () => {
      this.reading = false; this.letterCutscene = false; s.busy = false;
      s.showMailEnd();
    });
  }
  /** unfolded ivory letter, drawn procedurally: paper shadow, two horizontal fold creases (three panels), a vertical
   *  centre crease, faint fibre shading, ruled handwriting strokes (illegible on purpose: the words stay off-screen),
   *  a small postage corner with cancellation bars, and a signature stroke. Rectangular shapes only. */
  private drawLetter() {
    const s = this.s, c = s.add.container(0, 0);
    const W = 380, H = 440;
    const g = s.add.graphics();
    g.fillStyle(0x000000, 0.35); g.fillRect(-W / 2 + 10, -H / 2 + 14, W, H);
    g.fillStyle(0xf1e6cc, 1); g.fillRect(-W / 2, -H / 2, W, H);
    // panel shading: the middle panel a touch brighter (it caught the light), outer panels slightly warmer
    g.fillStyle(0xe6d6b4, 0.55); g.fillRect(-W / 2, -H / 2, W, H / 3);
    g.fillStyle(0xead9b8, 0.45); g.fillRect(-W / 2, H / 6, W, H / 3);
    // fibre flecks
    let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let i = 0; i < 160; i++) { g.fillStyle(0xc9b48c, 0.10 + rnd() * 0.12); g.fillRect(-W / 2 + rnd() * W, -H / 2 + rnd() * H, 1 + rnd() * 3, 1); }
    // fold creases: shadow line + highlight line beside it
    for (const fy of [-H / 6, H / 6]) {
      g.fillStyle(0xb59c72, 0.55); g.fillRect(-W / 2, fy, W, 2);
      g.fillStyle(0xfff8e6, 0.7); g.fillRect(-W / 2, fy + 2, W, 1.5);
    }
    g.fillStyle(0xb59c72, 0.22); g.fillRect(-1, -H / 2, 2, H);
    // worn edges
    g.lineStyle(2, 0xc7b28a, 0.8); g.strokeRect(-W / 2, -H / 2, W, H);
    g.fillStyle(0xd8c49c, 0.6); g.fillRect(-W / 2, -H / 2, 14, 14);   // a dog-eared corner shade
    // date line and salutation strokes
    const ink = 0x3b4a6b;
    g.fillStyle(ink, 0.55); g.fillRect(W / 2 - 110, -H / 2 + 34, 76, 3);
    const stroke = (x: number, y: number, w: number, a = 0.7) => { g.fillStyle(ink, a); g.fillRect(x, y, w, 3); };
    stroke(-W / 2 + 36, -H / 2 + 70, 64, 0.8);
    // handwriting: rows of short word-like strokes with gaps, slightly uneven
    const rows = [104, 130, 156, 206, 232, 258, 284, 334, 360];
    for (const ry of rows) {
      let x = -W / 2 + 36; const end = W / 2 - 36 - rnd() * 60;
      while (x < end) {
        const w = 14 + rnd() * 40;
        g.fillStyle(ink, 0.62 + rnd() * 0.2); g.fillRect(x, -H / 2 + ry + (rnd() - 0.5) * 2, Math.min(w, end - x), 3);
        if (rnd() > 0.7) { g.fillStyle(ink, 0.6); g.fillRect(x + 3, -H / 2 + ry - 6, 2, 5); }   // ascenders
        x += w + 8 + rnd() * 8;
      }
    }
    // signature stroke
    g.lineStyle(3, ink, 0.8); g.beginPath();
    g.moveTo(40, H / 2 - 44); g.lineTo(62, H / 2 - 60); g.lineTo(78, H / 2 - 40); g.lineTo(98, H / 2 - 56); g.lineTo(128, H / 2 - 46);
    g.strokePath();
    // postage corner: a small stamp with a perforated edge look (dashed border) and cancellation bars
    const px = W / 2 - 78, py = -H / 2 + 16;
    g.fillStyle(0xd9a27a, 1); g.fillRect(px, py, 52, 62);
    g.fillStyle(0xf1e6cc, 1);
    for (let i = 0; i < 7; i++) { g.fillRect(px - 2 + i * 8, py - 2, 4, 4); g.fillRect(px - 2 + i * 8, py + 60, 4, 4); }
    for (let i = 0; i < 8; i++) { g.fillRect(px - 2, py - 2 + i * 8, 4, 4); g.fillRect(px + 50, py - 2 + i * 8, 4, 4); }
    g.fillStyle(0xb8744e, 1); g.fillRect(px + 8, py + 8, 36, 46);
    g.fillStyle(0xf0d9b8, 0.9); g.fillRect(px + 14, py + 30, 24, 3); g.fillRect(px + 14, py + 38, 24, 3);
    g.lineStyle(2, 0x2e2a28, 0.6);
    for (let i = 0; i < 3; i++) g.lineBetween(px - 34, py + 22 + i * 9, px + 20, py + 14 + i * 9);
    c.add(g);
    return c;
  }

  // ---------------------------------------------------------------- minions
  private spawnMini(slot: number, instant: boolean) {
    const s = this.s, h = HOME[slot];
    const root = s.add.container(instant ? h.x : IB.mouth.x, instant ? h.y : IB.mouth.y + 40).setDepth(h.y);
    // its own art (art/tools/inbox/minions.py): a tied letter bundle on paper feet, or a sealed envelope on paper feet
    const key = h.kind === 'ra' ? 'ib_stack' : 'ib_env', A = IBART[key];
    const spr = s.add.sprite(0, 0, key, 0).setOrigin(A.ox, A.oy).setScale(MINI_SCALE);
    root.add(spr);
    root.add(s.add.ellipse(0, 4, 40, 10, 0x000000, 0.22)); root.sendToBack(root.list[root.list.length - 1] as Phaser.GameObjects.GameObject);
    s.objs.push(root);
    const m: Mini = { kind: h.kind, slot, root, spr, ft: 0, x: h.x, y: h.y, hp: MINI_HP, st: instant ? 'live' : 'in', t: 0, cool: 1.4 + slot * 0.9, tell: -1, ang: 0, fired: false, mark: null, flash: 0 };
    this.minis = this.minis.filter(o => o.slot !== slot || o.st === 'fold'); this.minis.push(m);
    if (!instant) { root.setScale(0.6).setAlpha(0.7); s.tweens.add({ targets: root, x: h.x, y: h.y, scale: 1, alpha: 1, duration: 700, ease: 'Quad.easeOut', onComplete: () => { if (m.st === 'in') m.st = 'live'; } }); }
  }
  private fold(m: Mini, torn: boolean) {
    const s = this.s; m.st = 'fold'; m.tell = -1; m.mark = null; m.ft = 0;
    if (torn) { this.torn++; sfx('draft_tear', 0.6); } else this.folded++;
    this.host.play('mr_fold', 0.45);
    s.tweens.add({ targets: m.root, alpha: 0, duration: 260, delay: 520, ease: 'Quad.easeIn', onComplete: () => { m.st = 'gone'; m.root.destroy(); } });
  }
  /** J tears a minion (two hits) */
  strike(x: number, y: number, a0: number): number {
    let n = 0;
    for (const m of this.minis) {
      if (m.st !== 'live') continue;
      const dx = m.x - x, dy = (m.y - 20) - y, d = Math.hypot(dx, dy);
      let da = Math.abs(Math.atan2(dy, dx) - a0); if (da > Math.PI) da = 2 * Math.PI - da;
      if (d < 96 && (da < 1.3 || d < 34)) {
        n++; m.hp--; m.flash = 0.18; sfx('impact_bounce', 0.5);
        if (m.hp <= 0) { this.fold(m, true); if (this.respawnT < 0) this.respawnT = RESPAWN; }
      }
    }
    return n;
  }

  // ---------------------------------------------------------------- update
  update(dt: number) {
    const s = this.s;
    if (this.phase === 1) {
      this.countT += dt; if (this.countT > 0.9) { this.countT = 0; this.count++; this.setCount(); }   // the feed never stops
      this.updateVolley(dt);
    }
    if (this.phase === 2) {
      this.graceT = Math.max(0, this.graceT - dt);
      this.top.clear(); this.g.clear();
      this.updatePhase2Feint(dt);
      this.updateWaves(dt);
      for (const m of this.minis) this.updateMini(m, dt);
      for (const m of this.minis) if (m.st === 'fold') { m.ft += dt; m.spr.setFrame(F_FOLD + Math.min(5, Math.floor(m.ft / 0.085))); }
      if (this.respawnT >= 0) {
        this.respawnT -= dt;
        if (this.respawnT < 0) {
          const free = HOME.findIndex((_, i) => !this.minis.some(m => m.slot === i && (m.st === 'live' || m.st === 'in')));
          if (free >= 0) { this.spawnMini(free, false); this.host.play('mr_rustle', 0.5); }
          if (this.minis.filter(m => m.st !== 'live' && m.st !== 'in').length > 0 && HOME.some((_, i) => !this.minis.some(m => m.slot === i && (m.st === 'live' || m.st === 'in')))) this.respawnT = RESPAWN;
        }
      }
    }
    this.minis = this.minis.filter(m => m.st !== 'gone');
    void s;
  }
  private armed() { const s = this.s; return this.graceT <= 0 && !this.host.calm && !s.dying && !s.busy && !this.done; }
  private lane(o: { x: number; y: number }, ang: number, len: number, half: number) {
    const ux = Math.cos(ang), uy = Math.sin(ang), nx = -uy, ny = ux, V = (x: number, y: number) => new Phaser.Math.Vector2(x, y);
    return [V(o.x + nx * half, o.y + ny * half), V(o.x + ux * len + nx * half, o.y + uy * len + ny * half), V(o.x + ux * len - nx * half, o.y + uy * len - ny * half), V(o.x - nx * half, o.y - ny * half)];
  }
  private inLane(o: { x: number; y: number }, ang: number, len: number, half: number) {
    const s = this.s, dx = s.x - o.x, dy = s.y - o.y, ux = Math.cos(ang), uy = Math.sin(ang);
    const along = dx * ux + dy * uy, perp = Math.abs(-dx * uy + dy * ux);
    return along > -10 && along < len + 10 && perp < half + 10;
  }
  /** GB-26: paper crumple / scatter where an envelope lands: folded scraps tumble out and fade */
  private crumple(x: number, y: number, ang: number, n = 6) {
    const s = this.s;
    for (let i = 0; i < n; i++) {
      const a = ang + Math.PI + (i - (n - 1) / 2) * 0.42 + (Math.random() - 0.5) * 0.3, d = 26 + Math.random() * 34;
      const bit = s.add.image(x, y, 'mr_rider', i % 3).setScale(0.1 + Math.random() * 0.06).setRotation(Math.random() * 6).setDepth(3001).setAlpha(0.95);
      s.objs.push(bit);
      s.tweens.add({ targets: bit, x: x + Math.cos(a) * d, y: y + Math.sin(a) * d * 0.6 + 8, rotation: bit.rotation + (Math.random() - 0.5) * 7, scaleX: 0.05, scaleY: 0.07, alpha: 0, duration: 380 + Math.random() * 220, ease: 'Quad.easeOut', onComplete: () => bit.destroy() });
    }
  }
  // ---------------------------------------------------------------- GB-30: varied Inbox attack patterns
  // Phase 1 used to be one rhythm: the same three-lane fan aimed at Noor every ~3.4 s. Now the Inbox picks from a small
  // book of patterns and never plays the same one twice in a row:
  //   fan    aimed 3-envelope burst: a brief lock-on flutter marks the lanes toward where Noor stood, then a tight burst
  //          (the original volley, kept for the first attack so the lesson stays the same)
  //   sweep  staggered lane sweep: four vertical lanes of envelopes drop from the trays, one lane left open as the gap;
  //          three waves, slow / fast / slow, and the gap moves to a different lane for every wave
  //   cross  cross-cut: a horizontal lane (from the shred-bin side) and a vertical lane (from the trays) cross near Noor;
  //          0.65 s of chevrons running down both lanes, then a sharp release; the four quadrants stay safe
  //   feint  tempo feint: a double-beat of aimed bursts with a short false start between them
  // Every pattern: clear wind-up tell, its own audio cue, damage checked against where the envelopes actually are while they
  // fly (dash i-frames and post-hit invulnerability respected by hurtNoor), and a rest before the next tell.
  private pat: Pat = 'fan';
  private lastPat: Pat | null = null;
  private patN = 0;
  private deck: Pat[] = [];
  patterns: Pat[] = [];
  private lock = { x: 731, y: 560 };
  private fanAngs: number[] = [];
  private sweepLanes: number[] = []; private sweepGap = 0; private sweepWave = 0;
  private cross = { x: 731, y: 560 };
  private fired = new Set<number>(); private hitDone = false;
  private waves: Wave[] = [];
  private pickPat(): Pat {
    this.patN++;
    let p: Pat;
    if (this.patN <= 2) p = 'fan';   // the opening lesson, twice: lanes fill, step out or dash
    else {
      if (!this.deck.length) this.deck = Phaser.Utils.Array.Shuffle(['fan', 'sweep', 'cross', 'feint'] as Pat[]);
      let i = this.deck.findIndex(q => q !== this.lastPat);
      if (i < 0) i = 0;
      p = this.deck.splice(i, 1)[0];
    }
    this.lastPat = p; this.patterns.push(p);
    return p;
  }
  private nextTell() {
    const s = this.s, o = IB.origin;
    this.pat = this.pickPat();
    this.vTell = 0; this.vFired = false; this.fired.clear(); this.hitDone = false; this.sweepWave = 0;
    this.lock = { x: s.x, y: s.y };
    this.vAng = Math.atan2(s.y - o.y, s.x - o.x);
    if (this.pat === 'fan') {
      this.fanAngs = [this.vAng - VOL_SPREAD, this.vAng, this.vAng + VOL_SPREAD];
      this.host.play('mr_rustle', 0.55);
    } else if (this.pat === 'feint') {
      // first beat: two lanes straddling Noor; second beat: the lane straight at her
      this.fanAngs = [this.vAng - 0.24, this.vAng + 0.24];
      this.host.play('mr_flap', 0.6); this.host.play('mr_rustle', 0.45);
    } else if (this.pat === 'sweep') {
      // four lanes around Noor, the gap never on her lane
      const x0 = Phaser.Math.Clamp(s.x - 225, SW_MIN, SW_MAX - 3 * SW_GAP);
      this.sweepLanes = [0, 1, 2, 3].map(i => x0 + i * SW_GAP);
      let near = 0; for (let i = 1; i < 4; i++) if (Math.abs(this.sweepLanes[i] - s.x) < Math.abs(this.sweepLanes[near] - s.x)) near = i;
      const gaps = [0, 1, 2, 3].filter(i => i !== near);
      this.sweepGap = gaps[Math.floor(Math.random() * gaps.length)];
      this.host.play('mr_rustle', 0.6);
    } else {
      this.cross = { x: Phaser.Math.Clamp(s.x, 140, 1140), y: Phaser.Math.Clamp(s.y, 330, 640) };
      this.host.play('mr_flap', 0.55);
    }
  }
  private tellLen() { return this.pat === 'sweep' ? SW_TELL : this.pat === 'cross' ? CR_TELL : this.pat === 'feint' ? FE_TELL : VOL_TELL; }
  private spawnWave(lanes: Lane[], speed: number, delay: number, tag: number, kind: Wave['kind'], spacing = 54) {
    const s = this.s;
    const w: Wave = { lanes, d: -delay * speed, speed, kind, tag, envs: [], trails: s.add.graphics().setDepth(2999), live: delay <= 0 };
    s.objs.push(w.trails);
    for (const ln of lanes) {
      const ux = Math.cos(ln.ang), uy = Math.sin(ln.ang), nx = -uy, ny = ux;
      const n = Math.max(2, Math.round(ln.len / spacing));
      for (let i = 0; i < n; i++) {
        const off = ((i % 3) - 1) * 8;
        const im = s.add.image(ln.ox + nx * off, ln.oy + ny * off, 'mr_rider', i % 3 === 1 ? 0 : 1).setScale(0.46).setRotation(ln.ang).setDepth(3000).setVisible(false);
        s.objs.push(im);
        w.envs.push({ im, ln, back: i * (ln.len / n) * 0.55, off, ph: Math.random() * 6 });
      }
    }
    this.waves.push(w);
    if (delay <= 0) this.releaseWave(w);
  }
  private releaseWave(w: Wave) {
    w.live = true;
    this.host.play('mr_spit', w.kind === 'sweep' ? 0.55 : 0.8); this.s.cameras.main.shake(80, 0.002);
  }
  private clearWaves() {
    for (const w of this.waves) { for (const e of w.envs) e.im.destroy(); w.trails.destroy(); }
    this.waves = [];
  }
  /** move every flying wave; an envelope hurts only while it is on screen and passing Noor */
  private updateWaves(dt: number) {
    const s = this.s;
    for (const w of this.waves) {
      if (!w.live && !this.armed()) { w.d = Math.min(w.d, -0.001); continue; }
      w.d += w.speed * dt;
      if (!w.live && w.d >= 0) this.releaseWave(w);
      w.trails.clear();
      let anyVisible = false, done = true;
      for (const e of w.envs) {
        const ln = e.ln, ux = Math.cos(ln.ang), uy = Math.sin(ln.ang), nx = -uy, ny = ux;
        const along = w.d - e.back;
        if (along < ln.len + 40) done = false;
        if (!w.live || along < -10 || along > ln.len + 20) { e.im.setVisible(false); continue; }
        anyVisible = true;
        const fl = Math.sin(s.t * 24 + e.ph);
        const ex = ln.ox + ux * along + nx * e.off, ey = ln.oy + uy * along + ny * e.off;
        e.im.setVisible(true).setPosition(ex, ey).setRotation(ln.ang + 0.22 * fl).setScale(0.46 * (1 + 0.05 * fl), 0.46 * (1 - 0.12 * Math.abs(fl)));
        for (let q = 1; q <= 2; q++) {
          const back = 14 * q + 8;
          w.trails.lineStyle(q === 1 ? 2 : 1.3, q === 1 ? 0xfff4dc : 0xe8dcc0, 0.45);
          w.trails.lineBetween(ex - ux * back, ey - uy * back, ex - ux * (back + 22 - q * 4), ey - uy * (back + 22 - q * 4));
        }
        // Noor is touched by an envelope of this lane while it passes her
        if (!this.hitDone && this.armed()) {
          const dx = s.x - ln.ox, dy = s.y - ln.oy, a = dx * ux + dy * uy, p = Math.abs(-dx * uy + dy * ux);
          const tail = w.d - (w.envs.filter(q => q.ln === ln).reduce((m, q) => Math.max(m, q.back), 0));
          if (a > -14 && a < ln.len + 10 && p < ln.half + 8 && a > tail - 30 && a < w.d + 26) {
            if (s.hurtNoor('inbox')) { this.hitDone = true; this.volleyHits++; s.slide(ux * 60, uy * 60); }
          }
        }
      }
      if (done && w.live) {
        const last = w.envs[w.envs.length - 1];
        if (last) { const ln = last.ln; this.crumple(ln.ox + Math.cos(ln.ang) * ln.len, ln.oy + Math.sin(ln.ang) * ln.len, ln.ang, 5); }
        w.dead = true;
      }
      void anyVisible;
    }
    for (const w of this.waves) if (w.dead) { for (const e of w.envs) e.im.destroy(); w.trails.destroy(); }
    this.waves = this.waves.filter(w => !w.dead);
  }
  private sweepWaveLanes(wave: number): Lane[] {
    // the gap moves every wave: gap, gap+1, gap+3 (mod 4)
    const gap = (this.sweepGap + [0, 1, 3][wave % 3]) % 4;
    return this.sweepLanes.filter((_, i) => i !== gap).map(x => ({ ox: x, oy: 222, ang: Math.PI / 2, len: 470, half: 24 }));
  }
  private fanLanes(angs: number[]): Lane[] {
    const o = IB.origin;
    return angs.map(a => ({ ox: o.x, oy: o.y, ang: a, len: VOL_LEN, half: VOL_HALF }));
  }
  private crossLanes(): Lane[] {
    const c = this.cross;
    const fromLeft = c.x > 640;
    return [
      { ox: fromLeft ? 44 : 1236, oy: c.y, ang: fromLeft ? 0 : Math.PI, len: 1192, half: 24 },
      { ox: c.x, oy: 222, ang: Math.PI / 2, len: 470, half: 24 },
    ];
  }
  private fire(tag: number) {
    if (this.fired.has(tag)) return;
    this.fired.add(tag);
    if (!this.vFired) { this.vFired = true; this.volleys++; }
    void tag;
    if (this.pat === 'sweep') {
      const wave = tag;
      const lanes = this.sweepWaveLanes(wave);
      const fast = wave % 2 === 1;
      this.spawnWave(lanes, fast ? 900 : 520, 0, tag, 'sweep');
    } else if (this.pat === 'cross') {
      this.spawnWave(this.crossLanes(), 1100, 0, tag, 'cross', 62);
    } else if (this.pat === 'feint') {
      const angs = tag === 0 ? this.fanAngs : [this.vAng];
      this.spawnWave(this.fanLanes(angs), 980, 0, tag, 'fan', 70);
    } else {
      // fan: the tight 3-envelope burst (each lane throws its envelopes in a quick run)
      for (const a of this.fanAngs) this.flyVolley(IB.origin, a, VOL_LEN, 5, 0.5, this.inLane(IB.origin, a, VOL_LEN, VOL_HALF));
      this.host.play('mr_spit', 0.8); this.s.cameras.main.shake(90, 0.002);
      const hit = this.fanAngs.find(a => this.inLane(IB.origin, a, VOL_LEN, VOL_HALF));
      if (hit !== undefined && this.s.hurtNoor('inbox')) { this.volleyHits++; this.s.slide(Math.cos(hit) * 60, Math.sin(hit) * 60); }
    }
  }
  /** phase 1: pick a pattern, telegraph it, release it */
  private updateVolley(dt: number) {
    const s = this.s, g = this.g;
    this.updateWaves(dt);
    if (!this.armed()) { if (this.vTell >= 0) { this.vTell = -1; g.clear(); } this.hidePool(this.tellFx); this.clearWaves(); return; }
    if (this.vTell < 0) {
      this.vCool -= dt;
      if (this.vCool <= 0 && !this.host.carrying()) this.nextTell();
      return;
    }
    this.vTell += dt; g.clear();
    const T = this.tellLen(), t = this.vTell;
    if (t < T) { this.drawTell(t / T); return; }
    this.hidePool(this.tellFx);
    const a = t - T;   // time since the tell ended
    if (this.pat === 'sweep') {
      // three waves: slow, fast, slow; the next lane tell shows during the previous wave
      const starts = [0, 0.95, 1.6];
      for (let wI = 0; wI < 3; wI++) {
        if (a >= starts[wI]) this.fire(wI);
        else if (a >= starts[wI] - 0.55) this.drawSweepTell(wI, (a - (starts[wI] - 0.55)) / 0.55);
      }
      if (a >= starts[2] + 1.2 && !this.waves.length) this.endPattern(2.6);
      return;
    }
    if (this.pat === 'feint') {
      this.fire(0);
      if (a >= 0.42 && a < 0.42 + FE_TELL2) {
        // the false start: envelopes lift again toward where Noor is now, fluttering twice as fast
        this.vAng2 = this.feintLock(a);
        this.laneTellFx(this.tellFx, 0, IB.origin, this.vAng2, VOL_LEN, (a - 0.42) / FE_TELL2, s.t * 1.8, 0.5);
      } else if (a >= 0.42 + FE_TELL2) { this.hidePool(this.tellFx); this.fire(1); }
      if (a > 0.42 + FE_TELL2 + 0.75 && !this.waves.length) this.endPattern(2.8);
      return;
    }
    this.fire(0);
    if (this.pat === 'fan') { if (a >= 0.62) this.endPattern(VOL_COOL); return; }
    if (a >= 1.35 && !this.waves.length) this.endPattern(3.0);
  }
  private vAng2 = 0; private feintLocked = false;
  private feintLock(a: number) {
    // lock on to Noor at the start of the second beat's tell, then hold
    if (!this.feintLocked || a < 0.46) { this.vAng2 = Math.atan2(this.s.y - IB.origin.y, this.s.x - IB.origin.x); this.feintLocked = a >= 0.46; }
    return this.vAng2;
  }
  private endPattern(cool: number) {
    this.vTell = -1; this.vCool = cool * (0.85 + Math.random() * 0.3); this.feintLocked = false; this.g.clear(); this.hidePool(this.tellFx);
  }
  private drawTell(k: number) {
    const s = this.s, t = s.t;
    let i = 0;
    if (this.pat === 'fan') {
      for (const a of this.fanAngs) i += this.laneTellFx(this.tellFx, i, IB.origin, a, VOL_LEN, k, t, 0.5);
    } else if (this.pat === 'feint') {
      for (const a of this.fanAngs) i += this.laneTellFx(this.tellFx, i, IB.origin, a, VOL_LEN, k, t * 1.6, 0.5);
    } else if (this.pat === 'sweep') {
      this.drawSweepTell(0, k); return;
    } else {
      this.drawCrossTell(k); return;
    }
    // lock-on flutter: a small envelope over Noor's locked spot, fluttering, for the aimed patterns
    if (k > 0.15) {
      const lk = this.poolImg(this.tellFx, i++, 2, -890);
      lk.setPosition(this.lock.x, this.lock.y - 4).setRotation(Math.sin(t * 30) * 0.25).setScale(0.5, 0.36).setAlpha(0.35 + 0.35 * k).setTint(0xffb08a);
    }
    this.hidePool(this.tellFx, i);
  }
  /** sweep tell: the lanes of this wave are marked by stacked envelope ghosts dropping from the trays; the open gap
   *  lane gets nothing, so the safe lane reads as empty floor */
  private drawSweepTell(wave: number, k: number) {
    const s = this.s, g = this.g, lanes = this.sweepWaveLanes(wave);
    let i = 0;
    for (const ln of lanes) {
      // lane edges: thin bracket ticks at top and bottom
      g.lineStyle(2, 0xffb08a, 0.35 + 0.45 * k);
      for (const ex of [ln.ox - ln.half, ln.ox + ln.half]) { g.lineBetween(ex, 236, ex, 236 + 14); g.lineBetween(ex, 676, ex, 690); }
      const N = 6;
      for (let j = 0; j < N; j++) {
        const gh = this.poolImg(this.tellFx, i++, j % 2 ? 0 : 2, -890);
        const on = k * 1.2 > j / N;
        gh.setPosition(ln.ox, 270 + j * 70).setRotation(Math.PI / 2 + Math.sin(s.t * 9 + j) * 0.08).setScale(0.5).setAlpha(on ? 0.55 + 0.3 * k : 0.18).setTint(0xffd0a4);
      }
      // the lead envelope waits at the tray lip, fluttering
      const lead = this.poolImg(this.tellFx, i++, 1, 3000);
      lead.setPosition(ln.ox, 236 - 6 * k + Math.sin(s.t * 26 + ln.ox) * 2).setRotation(Math.PI / 2 + Math.sin(s.t * 22) * 0.12).setScale(0.5 + 0.12 * k).setAlpha(0.95).setTint(0xffc8a0);
    }
    this.hidePool(this.tellFx, i);
  }
  /** cross-cut tell: chevrons run down the horizontal and vertical lanes toward their crossing, envelopes waiting at both mouths */
  private drawCrossTell(k: number) {
    const s = this.s, g = this.g, lanes = this.crossLanes();
    let i = 0;
    for (const ln of lanes) {
      const ux = Math.cos(ln.ang), uy = Math.sin(ln.ang), px = -uy, py = ux;
      const horiz = Math.abs(ux) > 0.5;
      g.lineStyle(2, 0xffb08a, 0.3 + 0.45 * k);
      if (horiz) { g.lineBetween(40, ln.oy - ln.half, 1240, ln.oy - ln.half); g.lineBetween(40, ln.oy + ln.half, 1240, ln.oy + ln.half); }
      else { g.lineBetween(ln.ox - ln.half, 226, ln.ox - ln.half, 694); g.lineBetween(ln.ox + ln.half, 226, ln.ox + ln.half, 694); }
      const flow = (s.t * 220) % 48;
      for (let d = 30 + flow; d < ln.len - 20; d += 48) {
        const cx = ln.ox + ux * d, cy = ln.oy + uy * d;
        g.lineStyle(3, 0xffc090, 0.35 + 0.55 * k);
        g.lineBetween(cx + px * 11, cy + py * 11, cx + ux * 11, cy + uy * 11); g.lineBetween(cx - px * 11, cy - py * 11, cx + ux * 11, cy + uy * 11);
      }
      const lead = this.poolImg(this.tellFx, i++, 1, 3000);
      lead.setPosition(ln.ox + ux * 16, ln.oy + uy * 16 - (horiz ? 0 : 4)).setRotation(ln.ang + Math.sin(s.t * 26) * 0.14).setScale(0.52 + 0.14 * k).setAlpha(0.95).setTint(0xffb890);
    }
    this.hidePool(this.tellFx, i);
  }

  // ---------------- GB-26: animated envelope attacks ----------------
  private tellFx: Phaser.GameObjects.Image[] = [];
  private miniFx = new Map<Mini, Phaser.GameObjects.Image[]>();
  private markFx = new Map<Mini, Phaser.GameObjects.Image>();
  private poolImg(pool: Phaser.GameObjects.Image[], i: number, frame: number, depth: number) {
    let im = pool[i];
    if (!im || !im.active) { im = this.s.add.image(0, 0, 'mr_rider', frame); this.s.objs.push(im); pool[i] = im; }
    im.setFrame(frame).setDepth(depth).setVisible(true);
    return im;
  }
  private hidePool(pool: Phaser.GameObjects.Image[], from = 0) { for (let i = from; i < pool.length; i++) pool[i]?.setVisible(false); }
  /** wind-up telegraph for a lane: the lead envelope rises and tilts toward the target with a paper flutter and an
   *  amber-red glint; envelope ghosts step down the lane as the tell fills */
  private laneTellFx(pool: Phaser.GameObjects.Image[], base: number, o: { x: number; y: number }, a: number, len: number, k: number, t: number, scale: number) {
    const ux = Math.cos(a), uy = Math.sin(a);
    const flutter = Math.sin(t * 26), glint = 0.5 + 0.5 * Math.sin(t * 14);
    const lead = this.poolImg(pool, base, 1, 3000);
    lead.setPosition(o.x + ux * 14, o.y + uy * 14 - 14 - 18 * k - 2 * flutter).setRotation(a + 0.12 * flutter)
      .setScale(scale * (1.0 + 0.3 * k), scale * (1.0 + 0.3 * k) * (1 + 0.06 * flutter)).setAlpha(0.95).clearTint();
    if (glint > 0.55) lead.setTint(glint > 0.85 ? 0xffb08a : 0xffd2a8);
    const N = 4;
    for (let j = 0; j < N; j++) {
      const gh = this.poolImg(pool, base + 1 + j, j % 2 ? 0 : 2, -890);
      const d = 70 + (len - 90) * (j / (N - 1));
      const on = k * 1.15 > j / N;
      gh.setPosition(o.x + ux * d, o.y + uy * d).setRotation(a + Math.sin(t * 9 + j) * 0.08).setScale(scale * 1.05).setAlpha(on ? 0.62 + 0.25 * k + 0.08 * Math.sin(t * 18 + j) : 0.25).setTint(0xffd0a4);
    }
    return 1 + N;
  }
  private volleyTellFx(angs: number[], k: number) {
    let i = 0;
    for (const a of angs) i += this.laneTellFx(this.tellFx, i, IB.origin, a, VOL_LEN, k, this.s.t, 0.5);
    this.hidePool(this.tellFx, i);
  }
  /** envelopes fly down a lane: each one tilted along its path, fluttering, with paper speed streaks trailing behind */
  private flyVolley(o: { x: number; y: number }, a: number, len: number, n: number, scale: number, hitLane: boolean) {
    const s = this.s, ux = Math.cos(a), uy = Math.sin(a), nx = -uy, ny = ux;
    for (let i = 0; i < n; i++) {
      const off = (i - (n - 1) / 2) * 9, delay = i * 26, dur = 300 + i * 22;
      const ex = o.x + ux * (len - i * 14) + nx * off * 1.4, ey = o.y + uy * (len - i * 14) + ny * off * 1.4;
      const env = s.add.image(o.x + nx * off, o.y + ny * off, 'mr_rider', i % 3 === 1 ? 0 : 1).setScale(scale).setRotation(a).setDepth(3000);
      const trail = s.add.graphics().setDepth(2999);
      s.objs.push(env, trail);
      const ph = Math.random() * 6;
      s.tweens.add({
        targets: env, x: ex, y: ey, duration: dur, delay, ease: 'Quad.easeOut',
        onUpdate: tw => {
          const p = tw.progress, fl = Math.sin(p * 22 + ph);
          env.setRotation(a + 0.22 * fl).setScale(scale * (1 + 0.05 * fl), scale * (1 - 0.12 * Math.abs(fl)));
          trail.clear();
          for (let q = 1; q <= 3; q++) {
            const back = 16 * q + 10, side = (q - 2) * 5;
            const x1 = env.x - ux * back + nx * side, y1 = env.y - uy * back + ny * side;
            trail.lineStyle(q === 2 ? 2.2 : 1.4, q === 2 ? 0xfff4dc : 0xe8dcc0, 0.55 * (1 - q * 0.22) * (1 - p * 0.5));
            trail.lineBetween(x1, y1, x1 - ux * (26 - q * 4), y1 - uy * (26 - q * 4));
          }
        },
        onComplete: () => {
          trail.destroy();
          this.crumple(env.x, env.y, a, hitLane && i === 2 ? 8 : 5);
          s.tweens.add({ targets: env, alpha: 0, scaleX: scale * 0.6, scaleY: scale * 0.8, rotation: env.rotation + 0.8, duration: 160, onComplete: () => env.destroy() });
        },
      });
    }
  }
  private updateMini(m: Mini, dt: number) {
    const s = this.s;
    if (m.st !== 'live') return;
    m.t += dt;
    m.flash = Math.max(0, m.flash - dt);
    for (const c of m.root.list) { const sp = c as Phaser.GameObjects.Sprite; if (sp.setTint) { if (m.flash > 0) sp.setTint(0xffe8c8); else sp.clearTint?.(); } }
    // drift: the stacks edge toward Noor but keep their distance; the envelopes hover near home
    const h = HOME[m.slot], dx = s.x - m.x, dy = s.y - m.y, d = Math.hypot(dx, dy) || 1;
    if (m.kind === 'ra' && m.tell < 0) {
      const want = d > 200 ? 34 : d < 140 ? -30 : 0;
      const nx = m.x + dx / d * want * dt, ny = m.y + dy / d * want * dt;
      if (s.canStand(nx, ny)) { m.x = nx; m.y = ny; }
    } else if (m.kind === 'ub') { m.x = h.x + Math.sin(m.t * 0.7 + m.slot) * 40; m.y = h.y + Math.sin(m.t * 1.1) * 8; }
    m.root.setPosition(m.x, m.y - (m.kind === 'ub' ? 10 + Math.sin(m.t * 3) * 3 : 0)).setDepth(m.y);
    this.animateMini(m);
    if (!this.armed()) { m.tell = -1; m.mark = null; const pool = this.miniFx.get(m); if (pool) this.hidePool(pool); this.markFx.get(m)?.setVisible(false); return; }
    if (m.tell < 0) {
      m.cool -= dt;
      if (m.cool <= 0 && !this.host.carrying() && d < 620) {
        m.tell = 0; m.fired = false; m.ang = Math.atan2(dy, dx);
        m.mark = m.kind === 'ub' ? { x: s.x, y: s.y } : null;
        // GB-30: after its first drop, the sealed envelope alternates drops with dives at where Noor last stood
        m.dive = m.kind === 'ub' && this.miniPings >= 1 && (m.divesN ?? 0) % 2 === 0 && this.miniPings + (m.divesN ?? 0) > 0 && ((m.attacks ?? 0) % 2 === 1);
        if (m.kind === 'ub') m.attacks = (m.attacks ?? 0) + 1;
        s.tweens.add({ targets: m.root, scaleY: 1.12, duration: 200, yoyo: true });
      }
      return;
    }
    m.tell += dt;
    if (m.kind === 'ra') {
      const o = { x: m.x, y: m.y - 8 };
      let pool = this.miniFx.get(m); if (!pool) { pool = []; this.miniFx.set(m, pool); }
      if (m.tell < MR_TELL) {
        // GB-26: the stack lifts a letter toward Noor (flutter + glint); envelope ghosts mark the short lane
        const k = m.tell / MR_TELL;
        this.laneTellFx(pool, 0, o, m.ang, MR_LEN, k, s.t + m.slot, 0.4);
        return;
      }
      this.hidePool(pool);
      if (!m.fired) {
        m.fired = true; this.miniBlasts++; this.host.play('mr_spit', 0.5);
        const hit = this.inLane(o, m.ang, MR_LEN, MR_HALF);
        this.flyVolley(o, m.ang, MR_LEN, 3, 0.4, hit);
        if (hit && s.hurtNoor('reply all')) { this.miniHits++; s.slide(Math.cos(m.ang) * 50, Math.sin(m.ang) * 50); }
        if (this.inLane(o, m.ang, MR_LEN, MR_HALF) && s.hurtNoor('reply all')) { this.miniHits++; s.slide(Math.cos(m.ang) * 50, Math.sin(m.ang) * 50); }
      }
      if (m.tell > MR_TELL + 0.3) { m.tell = -1; m.cool = MR_COOL; }
      return;
    }
    // GB-26: the sealed envelope's drop reads as paper: a blinking envelope outline-ghost on the floor marks the spot,
    // then a sealed envelope (wax flap) drops onto it, spinning slightly, and crumples / scatters on landing
    if (m.dive) { this.updateDive(m); return; }
    const mk = m.mark!, blink = Math.sin(m.tell * 24) > 0 ? 0.85 : 0.35;
    let ghost = this.markFx.get(m);
    if (!ghost || !ghost.active) { ghost = s.add.image(0, 0, 'mr_rider', 1); s.objs.push(ghost); this.markFx.set(m, ghost); }
    let pool = this.miniFx.get(m); if (!pool) { pool = []; this.miniFx.set(m, pool); }
    if (m.tell < MU_TELL) {
      const k = m.tell / MU_TELL;
      ghost.setFrame(1).setPosition(mk.x, mk.y - 8).setRotation(0).setScale(0.62, 0.5).setDepth(-890).setVisible(true).setTint(0xff6a58).setAlpha(0.25 + 0.45 * blink);
      // the sealed envelope hovers over the minion, tilting toward the mark, fluttering
      const hov = this.poolImg(pool, 0, 1, 3000);
      hov.setPosition(m.x, m.y - 58 - 10 * k - 2 * Math.sin(s.t * 22)).setRotation(0.18 * Math.sin(s.t * 18)).setScale(0.42 + 0.08 * k).setAlpha(0.95).clearTint();
      this.hidePool(pool, 1);
      return;
    }
    const fall = Math.min(1, (m.tell - MU_TELL) / 0.16);
    const drop = this.poolImg(pool, 0, 1, 3000);
    if (!m.fired) {
      ghost.setVisible(true).setAlpha(0.7);
      drop.setPosition(mk.x, mk.y - 30 - 230 * (1 - fall * fall)).setRotation((1 - fall) * 1.2).setScale(0.5 + 0.06 * (1 - fall)).setAlpha(1).clearTint();
      if (fall >= 1) {
        m.fired = true; this.miniPings++; sfx('block', 0.4);
        this.crumple(mk.x, mk.y - 8, -Math.PI / 2, 7);
        if (Math.abs(s.x - mk.x) < 30 && Math.abs(s.y - mk.y) < 20 && s.hurtNoor('unread')) { this.miniHits++; s.slide(0, 30); }
      }
      return;
    }
    const fade = Math.max(0, 1 - (m.tell - MU_TELL - 0.16) / 0.34);
    drop.setPosition(mk.x, mk.y - 12).setRotation(0.1).setScale(0.52, 0.36).setAlpha(fade).setTint(0xffb0a0);
    ghost.setVisible(true).setAlpha(0.5 * fade);
    if (m.tell > MU_TELL + 0.5) { m.tell = -1; m.mark = null; m.cool = MU_COOL; drop.setVisible(false); ghost.setVisible(false); }
  }
  /** the minion's frame from its state: idle loop, the tell (sheet / flap lifting), the attack (snap), settle */
  private animateMini(m: Mini) {
    let fr: number;
    const tell = m.kind === 'ra' ? MR_TELL : MU_TELL;
    if (m.tell < 0) fr = Math.floor(m.t * 7 + m.slot * 2) % 6;
    else if (m.tell < tell) fr = F_TELL + Math.min(2, Math.floor(m.tell / tell * 3));
    else fr = F_ATTACK + Math.min(2, Math.floor((m.tell - tell) / 0.09));
    if (Number(m.spr.frame.name) !== fr) m.spr.setFrame(fr);
  }
  // ---------------------------------------------------------------- GB-30: phase 2 tempo feints and minion dives
  private p2Cool = 3.2; private p2Tell = -1; private p2Angs: number[] = []; private p2Ang = 0; private p2Fired = new Set<number>();
  p2Feints = 0; dives = 0;
  /** phase 2: between the minions' own attacks the trays throw a double-beat feint toward Noor (two lanes, then the
   *  lane straight at where she is now), so standing still between minion tells is no longer safe */
  private updatePhase2Feint(dt: number) {
    const s = this.s, o = IB.origin;
    if (!this.armed()) { this.p2Tell = -1; this.hidePool(this.p2Fx); return; }
    if (this.p2Tell < 0) {
      this.p2Cool -= dt;
      if (this.p2Cool <= 0 && !this.host.carrying()) {
        this.p2Tell = 0; this.p2Fired.clear();
        this.p2Ang = Math.atan2(s.y - o.y, s.x - o.x); this.p2Angs = [this.p2Ang - 0.24, this.p2Ang + 0.24];
        this.host.play('mr_flap', 0.55);
      }
      return;
    }
    this.p2Tell += dt;
    const t = this.p2Tell, pool = this.p2Fx;
    if (t < FE_TELL) {
      let i = 0; for (const an of this.p2Angs) i += this.laneTellFx(pool, i, o, an, VOL_LEN, t / FE_TELL, s.t * 1.6, 0.5);
      this.hidePool(pool, i); return;
    }
    const a = t - FE_TELL;
    if (!this.p2Fired.has(0)) {
      this.p2Fired.add(0); this.p2Feints++; this.volleys++; this.hitDone = false;
      this.spawnWave(this.p2Angs.map(an => ({ ox: o.x, oy: o.y, ang: an, len: VOL_LEN, half: VOL_HALF })), 980, 0, 0, 'fan', 70);
    }
    if (a >= 0.4 && a < 0.4 + FE_TELL2) {
      if (a < 0.46) this.p2Ang = Math.atan2(s.y - o.y, s.x - o.x);
      this.laneTellFx(pool, 0, o, this.p2Ang, VOL_LEN, (a - 0.4) / FE_TELL2, s.t * 1.8, 0.5); this.hidePool(pool, 5);
      return;
    }
    this.hidePool(pool);
    if (a >= 0.4 + FE_TELL2 && !this.p2Fired.has(1)) {
      this.p2Fired.add(1); this.hitDone = false;
      this.spawnWave([{ ox: o.x, oy: o.y, ang: this.p2Ang, len: VOL_LEN, half: VOL_HALF }], 980, 0, 1, 'fan', 70);
    }
    if (a > 0.4 + FE_TELL2 + 0.8) { this.p2Tell = -1; this.p2Cool = 4.6 + Math.random() * 1.6; }
  }
  private p2Fx: Phaser.GameObjects.Image[] = [];

  /** GB-30: the sealed-envelope minion dives. Tell (0.85 s): it rises, tilts toward where Noor stood when the tell began,
   *  and envelope ghosts step along that line to a fluttering envelope mark on the floor. Then it darts down the line,
   *  hits if Noor is still near the mark when it arrives, crumples, and flutters back to its hover. */
  private updateDive(m: Mini) {
    const s = this.s, mk = m.mark!, TELL = 0.85, FLY = 0.32;
    let pool = this.miniFx.get(m); if (!pool) { pool = []; this.miniFx.set(m, pool); }
    let ghost = this.markFx.get(m);
    if (!ghost || !ghost.active) { ghost = s.add.image(0, 0, 'mr_rider', 1); s.objs.push(ghost); this.markFx.set(m, ghost); }
    const from = m.diveFrom ?? (m.diveFrom = { x: m.x, y: m.y - 40 });
    const ang = Math.atan2(mk.y - from.y, mk.x - from.x), len = Math.hypot(mk.x - from.x, mk.y - from.y);
    if (m.tell < TELL) {
      const k = m.tell / TELL;
      m.root.setPosition(m.x, m.y - 10 - 16 * k - Math.sin(s.t * 24) * 2).setRotation(Math.sin(s.t * 20) * 0.08 + (Math.cos(ang) > 0 ? 0.12 : -0.12) * k);
      const blink = Math.sin(m.tell * 24) > 0 ? 0.85 : 0.35;
      ghost.setFrame(1).setPosition(mk.x, mk.y - 8).setRotation(ang).setScale(0.6, 0.46).setDepth(-890).setVisible(true).setTint(0xff7a60).setAlpha(0.25 + 0.45 * blink);
      const N = 4;
      for (let j = 0; j < N; j++) {
        const gh = this.poolImg(pool, j, j % 2 ? 0 : 2, -890), d = (j + 1) / (N + 1);
        gh.setPosition(from.x + (mk.x - from.x) * d, from.y + (mk.y - from.y) * d).setRotation(ang).setScale(0.36).setAlpha(k * 1.2 > d ? 0.55 + 0.25 * k : 0.15).setTint(0xffd0a4);
      }
      this.hidePool(pool, N);
      return;
    }
    this.hidePool(pool);
    const f = Math.min(1, (m.tell - TELL) / FLY);
    if (!m.fired) {
      m.root.setPosition(from.x + (mk.x - from.x) * f, from.y + 40 + (mk.y - from.y - 20) * f).setRotation(ang * 0.3 + f * 1.2);
      if (f <= 0.02 && m.tell - TELL < 0.05) this.host.play('mr_spit', 0.5);
      if (f >= 1) {
        m.fired = true; this.dives++; this.miniPings++; sfx('block', 0.4);
        this.crumple(mk.x, mk.y - 8, ang, 7);
        if (Math.hypot(s.x - mk.x, (s.y - mk.y) * 1.3) < 34 && s.hurtNoor('unread')) { this.miniHits++; s.slide(Math.cos(ang) * 40, Math.sin(ang) * 40); }
      }
      return;
    }
    const back = Math.min(1, (m.tell - TELL - FLY) / 0.45);
    const h = HOME[m.slot];
    m.root.setPosition(mk.x + (h.x - mk.x) * back, mk.y - 20 + (h.y - 10 - (mk.y - 20)) * back).setRotation((1 - back) * 0.4 * Math.sin(s.t * 12));
    ghost.setVisible(true).setAlpha(0.5 * (1 - back));
    if (back >= 1) { m.tell = -1; m.mark = null; m.dive = false; m.diveFrom = undefined; m.cool = MU_COOL * 0.9; m.root.setRotation(0); ghost.setVisible(false); m.x = h.x; m.y = h.y; }
    void len;
  }

  /** test hooks: 'volley' (fire now), 'mini' (every minion attacks now) */
  debug(cmd: string) {
    if (cmd === 'volley') { this.vCool = 0; return true; }
    if (cmd === 'mini') { for (const m of this.minis) m.cool = 0; return true; }
    return false;
  }
  state() {
    return {
      phase: this.phase, count: this.count, counter: this.counter.text, done: this.done, reading: this.reading, readPose: this.readObjs.some(o => (o as Phaser.GameObjects.Image).texture?.key === 'noor_read' && (o as Phaser.GameObjects.Image).alpha > 0.9), openAlpha: this.s.bg.open?.alpha ?? null,
      vTell: this.vTell, pattern: this.pat, patterns: this.patterns.slice(-10), p2Feints: this.p2Feints, dives: this.dives, volleys: this.volleys, volleyHits: this.volleyHits, miniBlasts: this.miniBlasts, miniPings: this.miniPings, miniHits: this.miniHits, folded: this.folded, torn: this.torn,
      minis: this.minis.map(m => ({ kind: m.kind, st: m.st, hp: m.hp, x: Math.round(m.x), y: Math.round(m.y), tell: m.tell })),
      trays: !!this.s.dyn.ibTrays,
    };
  }
}
