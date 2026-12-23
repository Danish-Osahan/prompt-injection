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
interface Mini { kind: 'ra' | 'ub'; slot: number; root: Phaser.GameObjects.Container; spr: Phaser.GameObjects.Sprite; ft: number; x: number; y: number; hp: number; st: MiniSt; t: number; cool: number; tell: number; ang: number; fired: boolean; mark: { x: number; y: number } | null; flash: number }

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
    if (was === 1 && now === 2) {
      this.vTell = -1; this.g.clear(); s.cameras.main.shake(260, 0.003); this.host.play('mr_rustle', 0.9);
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
  /** the end of the fight: Noor reads the letter. Its words stay off-screen (docs/story/inbox-boss.md). */
  private finish() {
    const s = this.s; this.done = true; this.reading = true; s.busy = true;
    this.envSpr.setVisible(false); this.count = 0; this.setCount();
    if (!s.save.seen.includes('ib_done')) s.save.seen.push('ib_done');
    writeSave(s.save);
    this.host.play('mr_flap', 0.6);
    // the quiet beat: the room settles, a warm pool of light comes up around Noor, she sits down with the letter and reads
    // (the words stay off-screen). Slow fades, a soft paper sound, a long pause before anyone speaks.
    const veil = s.add.rectangle(640, 360, 1280, 720, 0x04080c, 0).setDepth(3500); s.objs.push(veil);
    s.tweens.add({ targets: veil, alpha: 0.5, duration: 2400, ease: 'Sine.easeInOut' });
    const nx = s.noor.x, ny = s.noor.y;
    if (s.textures.exists('pool')) {
      const warm = s.add.image(nx, ny - 30, 'pool').setTint(0xffb868).setAlpha(0).setScale(2.6, 1.7).setDepth(ny - 2).setBlendMode(Phaser.BlendModes.ADD);
      s.objs.push(warm); this.readObjs.push(warm);
      s.tweens.add({ targets: warm, alpha: 0.42, duration: 2600, delay: 600, ease: 'Sine.easeInOut' });
      s.tweens.add({ targets: warm, alpha: 0.34, duration: 2200, delay: 3400, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }
    s.tweens.add({ targets: [s.noor, s.shadow], alpha: 0, duration: 700, delay: 500 });
    if (s.textures.exists('noor_read')) {
      const sit = s.add.image(nx, ny + 6, 'noor_read').setOrigin(96 / 192, 160 / 192).setDepth(ny).setAlpha(0);
      s.objs.push(sit); this.readObjs.push(sit);
      s.tweens.add({ targets: sit, alpha: 1, duration: 900, delay: 800, ease: 'Sine.easeInOut' });
      s.tweens.add({ targets: sit, scaleY: 1.012, duration: 1900, delay: 1700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });   // slow breath
    }
    s.time.delayedCall(1500, () => this.host.play('ib_read', 0.55));
    this.readObjs.push(veil);
    s.time.delayedCall(4200, () => s.say('noor', 'Okay. I read it.', 2200, { box: true }));
    s.time.delayedCall(6800, () => s.say('fern', 'It’s quiet now.', 2200, { box: true }));
    s.time.delayedCall(9400, () => { this.reading = false; s.busy = false; try { s.dialogue?.clear(); } catch { /* */ } s.showMailEnd(); });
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
  private burst(o: { x: number; y: number }, ang: number, len: number, n: number) {
    const s = this.s, ux = Math.cos(ang), uy = Math.sin(ang), nx = -uy, ny = ux;
    for (let i = 0; i < n; i++) {
      const off = (i - (n - 1) / 2) * 7;
      const r = s.add.image(o.x + nx * off, o.y + ny * off, 'mr_rider', i % 3).setScale(0.22).setRotation(ang + (i - 1) * 0.15).setDepth(3000);
      s.objs.push(r);
      s.tweens.add({ targets: r, x: o.x + ux * (len - i * 16) + nx * off * 1.5, y: o.y + uy * (len - i * 16) + ny * off * 1.5, alpha: 0, duration: 320 + i * 34, ease: 'Quad.easeOut', onComplete: () => r.destroy() });
    }
  }
  /** phase 1: three lanes fan out toward Noor from the spill, fill (the tell), then the mail flies down them */
  private updateVolley(dt: number) {
    const s = this.s, o = IB.origin, g = this.g;
    if (!this.armed()) { if (this.vTell >= 0) { this.vTell = -1; g.clear(); } return; }
    if (this.vTell < 0) {
      this.vCool -= dt;
      if (this.vCool <= 0 && !this.host.carrying()) { this.vTell = 0; this.vFired = false; this.vAng = Math.atan2(s.y - o.y, s.x - o.x); this.host.play('mr_rustle', 0.55); }
      return;
    }
    this.vTell += dt; g.clear();
    const angs = [this.vAng - VOL_SPREAD, this.vAng, this.vAng + VOL_SPREAD];
    if (this.vTell < VOL_TELL) {
      const k = this.vTell / VOL_TELL, blink = Math.sin(this.vTell * 28) > 0 ? 1 : 0;
      for (const a of angs) {
        g.fillStyle(0xe8e2d0, 0.08 + 0.10 * k); g.fillPoints(this.lane(o, a, VOL_LEN * Math.min(1, k * 1.4), VOL_HALF), true);
        g.lineStyle(2, 0xe8e2d0, 0.3 + 0.4 * blink); g.strokePoints(this.lane(o, a, VOL_LEN, VOL_HALF), true);
      }
      return;
    }
    if (!this.vFired) {
      this.vFired = true; this.volleys++; this.host.play('mr_spit', 0.8); s.cameras.main.shake(90, 0.002);
      for (const a of angs) this.burst(o, a, VOL_LEN, 4);
      const hit = angs.find(a => this.inLane(o, a, VOL_LEN, VOL_HALF));
      if (hit !== undefined && s.hurtNoor('inbox')) { this.volleyHits++; s.slide(Math.cos(hit) * 60, Math.sin(hit) * 60); }
    }
    const k = Math.min(1, (this.vTell - VOL_TELL) / 0.3);
    g.fillStyle(0xe8e2d0, 0.24 * (1 - k)); for (const a of angs) g.fillPoints(this.lane(o, a, VOL_LEN, VOL_HALF), true);
    if (k >= 1) { this.vTell = -1; this.vCool = VOL_COOL; g.clear(); }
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
    if (!this.armed()) { m.tell = -1; m.mark = null; return; }
    if (m.tell < 0) {
      m.cool -= dt;
      if (m.cool <= 0 && !this.host.carrying() && d < 620) {
        m.tell = 0; m.fired = false; m.ang = Math.atan2(dy, dx);
        m.mark = m.kind === 'ub' ? { x: s.x, y: s.y } : null;
        s.tweens.add({ targets: m.root, scaleY: 1.12, duration: 200, yoyo: true });
      }
      return;
    }
    m.tell += dt;
    if (m.kind === 'ra') {
      const o = { x: m.x, y: m.y - 8 };
      if (m.tell < MR_TELL) {
        const k = m.tell / MR_TELL, blink = Math.sin(m.tell * 28) > 0 ? 1 : 0;
        this.g.fillStyle(0xe8e2d0, 0.08 + 0.10 * k); this.g.fillPoints(this.lane(o, m.ang, MR_LEN * Math.min(1, k * 1.4), MR_HALF), true);
        this.g.lineStyle(2, 0xe8e2d0, 0.3 + 0.4 * blink); this.g.strokePoints(this.lane(o, m.ang, MR_LEN, MR_HALF), true);
        return;
      }
      if (!m.fired) {
        m.fired = true; this.miniBlasts++; this.host.play('mr_spit', 0.5); this.burst(o, m.ang, MR_LEN, 3);
        if (this.inLane(o, m.ang, MR_LEN, MR_HALF) && s.hurtNoor('reply all')) { this.miniHits++; s.slide(Math.cos(m.ang) * 50, Math.sin(m.ang) * 50); }
      }
      if (m.tell > MR_TELL + 0.3) { m.tell = -1; m.cool = MR_COOL; }
      return;
    }
    const mk = m.mark!, blink = Math.sin(m.tell * 24) > 0 ? 0.85 : 0.35, g = this.top;
    if (m.tell < MU_TELL) { g.lineStyle(3, 0xe0463c, blink); g.strokeRect(mk.x - 30, mk.y - 14, 60, 28); g.fillStyle(0xe0463c, 0.18 * blink); g.fillRect(mk.x - 30, mk.y - 14, 60, 28); return; }
    const fall = Math.min(1, (m.tell - MU_TELL) / 0.16);
    if (!m.fired) {
      g.fillStyle(0xe0463c, 0.95); g.fillRect(mk.x - 14, mk.y - 30 - 230 * (1 - fall), 28, 28);
      if (fall >= 1) {
        m.fired = true; this.miniPings++; sfx('block', 0.4);
        if (Math.abs(s.x - mk.x) < 30 && Math.abs(s.y - mk.y) < 20 && s.hurtNoor('unread')) { this.miniHits++; s.slide(0, 30); }
      }
      return;
    }
    g.fillStyle(0xe0463c, Math.max(0, 0.6 - (m.tell - MU_TELL - 0.16) * 2)); g.fillRect(mk.x - 14, mk.y - 30, 28, 28);
    if (m.tell > MU_TELL + 0.5) { m.tell = -1; m.mark = null; m.cool = MU_COOL; }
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
  /** test hooks: 'volley' (fire now), 'mini' (every minion attacks now) */
  debug(cmd: string) {
    if (cmd === 'volley') { this.vCool = 0; return true; }
    if (cmd === 'mini') { for (const m of this.minis) m.cool = 0; return true; }
    return false;
  }
  state() {
    return {
      phase: this.phase, count: this.count, counter: this.counter.text, done: this.done, reading: this.reading, readPose: this.readObjs.some(o => (o as Phaser.GameObjects.Image).texture?.key === 'noor_read' && (o as Phaser.GameObjects.Image).alpha > 0.9), openAlpha: this.s.bg.open?.alpha ?? null,
      vTell: this.vTell, volleys: this.volleys, volleyHits: this.volleyHits, miniBlasts: this.miniBlasts, miniPings: this.miniPings, miniHits: this.miniHits, folded: this.folded, torn: this.torn,
      minis: this.minis.map(m => ({ kind: m.kind, st: m.st, hp: m.hp, x: Math.round(m.x), y: Math.round(m.y), tell: m.tell })),
      trays: !!this.s.dyn.ibTrays,
    };
  }
}
