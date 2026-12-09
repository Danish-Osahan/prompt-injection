// l31 "Cabinet Walls" (Danishpreet picked concept C, l30 preview): the Draft arena's side walls are banks of the
// archive's filing cabinets. Exactly one drawer is open at a time, with a warm-lit staff ID card on it; the word
// (WEAK) is printed on the card. Hold E at the drawer takes it (StealPlay, source plate r_weak follows the drawer);
// F throws it at the Draft as before. Each phase change slides both banks inward (heavy slide, camera nudge, low thud);
// by phase 3 the arena is a corridor. The floor beyond the banks is dark. Reset / retry snaps back to phase 1.
import Phaser from 'phaser';
import type { GameScene } from './game';
import { sfx } from './sfx';

/** inner edges (x) of the left / right bank per phase: the open floor is between them */
export const WALL_IN: [number, number][] = [[164, 1116], [284, 996], [394, 886]];
const CAB_W = 66, CAB_H = 93;
const ROWS = [240, 330, 420, 510, 600, 690];          // cabinet base y (bottom of the sprite), back to front
const OPEN_ROWS = [1, 2, 3, 4];                        // drawers that can open (not the half-hidden back / front rows)
const TRAY = { len: 58, top: 66, depth: 40 };          // drawer: slides out this far; tray top sits TRAY.top above the cabinet base
const BODY_PAD = 30;                                   // Noor's half-width against a bank
const SLIDE_MS = 1150, DRAWER_S = 0.32, REOPEN_S = 1.1;

type Side = 'L' | 'R';
interface Bank { side: Side; inner: number; imgs: Phaser.GameObjects.Image[] }

export class ArenaWalls {
  banks: Record<Side, Bank>;
  phase = 0;
  sliding = false;
  slideN = 0;
  drawer: { side: Side; row: number; k: number; target: 0 | 1 } | null = null;
  lastRow = -1;
  reopenAt = 0;
  takes = 0;
  private trayG: Phaser.GameObjects.Graphics;
  private card: Phaser.GameObjects.Image;
  private glow: Phaser.GameObjects.Image;
  private voidG: Phaser.GameObjects.Graphics;
  private tween: Phaser.Tweens.Tween | null = null;
  private live: boolean;

  constructor(private s: GameScene, live: boolean) {
    this.live = live;
    ArenaWalls.makeCard(s);
    const mk = (side: Side): Bank => {
      const imgs = ROWS.map(by => { const im = s.add.image(0, by, 'fg_arena_cabinet').setOrigin(0.5, 1).setTint(0x8c959a); s.objs.push(im); return im; });   // tinted down with the room: the card stays the brightest warm thing
      return { side, inner: side === 'L' ? WALL_IN[0][0] : WALL_IN[0][1], imgs };
    };
    this.banks = { L: mk('L'), R: mk('R') };
    this.voidG = s.add.graphics().setDepth(-850); s.objs.push(this.voidG);
    this.trayG = s.add.graphics(); s.objs.push(this.trayG);
    this.glow = s.add.image(0, 0, 'pool').setBlendMode(Phaser.BlendModes.ADD).setTint(0xffb066).setAlpha(0).setDepth(-790); s.objs.push(this.glow);
    this.card = s.add.image(0, 0, 'arena_idcard').setScale(0.5).setVisible(false); s.objs.push(this.card);
    this.reopenAt = s.t + 1.6;
    // calmer room: the paper-flake loop around the Draft at half strength
    for (const a of s.amb) if (a.def.name === 'flakes') a.spr.setAlpha(0.45);
    this.layout();
  }

  /** the staff ID card, drawn once at 2x: paper card, grey photo, the word in ink, two grey rule lines */
  static makeCard(s: GameScene) {
    if (s.textures.exists('arena_idcard')) return;
    const W = 96, H = 60, c = s.textures.createCanvas('arena_idcard', W, H); if (!c) return;
    const x = c.getContext();
    x.fillStyle = '#efe7d6'; x.beginPath(); x.roundRect(1, 1, W - 2, H - 2, 6); x.fill();
    x.fillStyle = '#d8cdb6'; x.fillRect(1, H - 10, W - 2, 3);
    x.fillStyle = '#7c8890'; x.fillRect(8, 9, 22, 26);
    x.fillStyle = '#5e6a72'; x.fillRect(13, 13, 12, 10); x.fillRect(10, 26, 18, 9);
    x.fillStyle = '#1c1a18'; x.font = 'bold 21px "IBM Plex Mono", monospace'; x.textBaseline = 'top'; x.fillText('WEAK', 35, 10);
    x.fillStyle = '#b7ab94'; x.fillRect(36, 37, 50, 3); x.fillRect(8, 43, 40, 3);
    c.refresh();
  }

  bounds() { return { l: this.banks.L.inner, r: this.banks.R.inner }; }
  /** the open floor for Noor's feet */
  walkX() { const b = this.bounds(); return { l: b.l + BODY_PAD, r: b.r - BODY_PAD }; }
  /** where the Draft's feet may go (its folder art reaches 61 px left and 134 px right of its feet) */
  draftX() { const b = this.bounds(); return { l: Math.max(130, b.l + 61 + 10), r: Math.min(1150, b.r - 134 - 10) }; }
  /** floor x range that is fair for landing marks (toss shadows) */
  floorX() { const b = this.bounds(); return { l: b.l + 26, r: b.r - 26 }; }

  private layout() {
    const s = this.s;
    for (const side of ['L', 'R'] as Side[]) {
      const b = this.banks[side], cx = side === 'L' ? b.inner - CAB_W / 2 : b.inner + CAB_W / 2;
      b.imgs.forEach((im, i) => im.setPosition(Math.round(cx), ROWS[i]).setDepth(ROWS[i] + 24));
    }
    const L = this.banks.L.inner, R = this.banks.R.inner;
    // collision: everything outside the open floor (plus the open drawer's tray)
    s.dyn.cabL = { x: 0, y: 0, w: L + BODY_PAD, h: 720 };
    s.dyn.cabR = { x: R - BODY_PAD, y: 0, w: 1280 - (R - BODY_PAD), h: 720 };
    // the void: the floor beyond the banks goes dark (soft edge under the cabinets, so no hard line shows)
    const v = this.voidG; v.clear();
    for (const [x0, x1] of [[0, L - CAB_W + 10], [R + CAB_W - 10, 1280]] as [number, number][]) {
      if (x1 <= x0) continue;
      v.fillStyle(0x020406, 0.94).fillRect(x0, 0, x1 - x0, 720);
    }
    for (let i = 0; i < 8; i++) {
      const a = 0.11 * (8 - i) / 8;
      v.fillStyle(0x020406, a).fillRect(L - CAB_W + 10 + i * 4, 0, 4, 720);
      v.fillStyle(0x020406, a).fillRect(R + CAB_W - 14 - i * 4, 0, 4, 720);
    }
    // contact shade on the floor along each bank's inner face
    for (let i = 0; i < 6; i++) {
      const a = 0.16 * (6 - i) / 6;
      v.fillStyle(0x000000, a).fillRect(L + i * 3, 150, 3, 560);
      v.fillStyle(0x000000, a).fillRect(R - 3 - i * 3, 150, 3, 560);
    }
    this.pushOut();
  }

  /** nothing gets stuck in a wall: Noor and the Draft(s) are pushed onto the open floor */
  private pushOut() {
    const s = this.s, w = this.walkX();
    if (s.x < w.l) s.x = w.l; if (s.x > w.r) s.x = w.r;
    const d = this.draftX();
    for (const e of s.enemies) if (e.kind === 'draft' && !e.dead) e.x = Phaser.Math.Clamp(e.x, d.l, d.r);
  }

  slideTo(ph: number, instant = false) {
    const s = this.s; this.tween?.stop(); this.tween = null;
    const [tl, tr] = WALL_IN[Phaser.Math.Clamp(ph, 0, 2)];
    if (instant) { this.banks.L.inner = tl; this.banks.R.inner = tr; this.sliding = false; this.layout(); return; }
    this.sliding = true; this.slideN++;
    const from = { l: this.banks.L.inner, r: this.banks.R.inner }, o = { k: 0 };
    sfx('wall_slide'); s.cameras.main.shake(260, 0.0026);
    this.tween = s.tweens.add({ targets: o, k: 1, duration: SLIDE_MS, ease: 'Cubic.easeInOut',
      onUpdate: () => { this.banks.L.inner = from.l + (tl - from.l) * o.k; this.banks.R.inner = from.r + (tr - from.r) * o.k; this.layout(); },
      onComplete: () => { this.sliding = false; this.tween = null; s.cameras.main.shake(140, 0.004); } });
  }

  /** fight restart (death) or a new attempt: back to phase 1 at once, drawer shut, a new one opens after the intro */
  reset() {
    this.phase = 0; this.slideTo(0, true);
    if (this.drawer) this.drawer = null;
    this.reopenAt = this.s.t + 1.4; this.drawTray();
  }

  private source() { return this.s.plateById('r_weak'); }
  /** the word is on the card (WEAK still at its source) and the fight is on */
  private available() {
    const s = this.s, p = this.source(), f = s.fight;
    return this.live && !!f && !f.won && !!p && p.slotWord === 'WEAK' && !this.sliding && f.real.state !== 'intro';
  }

  private openNew() {
    const side: Side = this.phase % 2 === 0 ? 'L' : 'R';
    const rows = OPEN_ROWS.filter(r => r !== this.lastRow);
    // prefer a drawer near Noor's depth half the time, else any: it should be findable, not always the same
    const row = rows[Math.floor(Math.random() * rows.length)];
    this.drawer = { side, row, k: 0, target: 1 }; this.lastRow = row; sfx('drawer');
  }

  /** the take point (Noor's feet within StealPlay's reach) and the card's floor position */
  private trayGeo(dr: { side: Side; row: number; k: number }) {
    const b = this.banks[dr.side], base = ROWS[dr.row], dirx = dr.side === 'L' ? 1 : -1;
    const ext = TRAY.len * dr.k;
    const x0 = b.inner, x1 = b.inner + dirx * ext;
    const top = base - TRAY.top, bot = top + TRAY.depth;
    return { x0: Math.min(x0, x1), x1: Math.max(x0, x1), tip: x1, top, bot, base, dirx };
  }

  update(dt: number) {
    const s = this.s, f = s.fight;
    if (!this.live) return;
    if (f && !f.won) {
      const ph = f.phase();
      if (ph !== this.phase) { this.phase = ph; if (this.drawer) this.drawer.target = 0; this.slideTo(ph); this.reopenAt = s.t + SLIDE_MS / 1000 + 0.5; }
    }
    if (f?.won && this.drawer) this.drawer.target = 0;
    if (this.drawer) {
      const p = this.source();
      if (this.drawer.target === 1 && (!p || p.slotWord !== 'WEAK')) { this.drawer.target = 0; this.takes++; sfx('drawer'); this.reopenAt = s.t + REOPEN_S; }
      const d = this.drawer; d.k = Phaser.Math.Clamp(d.k + (d.target ? 1 : -1) * dt / DRAWER_S, 0, 1);
      if (d.k <= 0 && d.target === 0) { this.drawer = null; this.reopenAt = Math.max(this.reopenAt, s.t + 0.5); }
    } else if (this.available() && s.t >= this.reopenAt) this.openNew();
    else if (!this.available() && s.t >= this.reopenAt) this.reopenAt = s.t + 0.6;   // the beat restarts once the word is back
    this.drawTray();
  }

  private drawTray() {
    const s = this.s, g = this.trayG, p = this.source(); g.clear();
    const dr = this.drawer;
    if (!dr || dr.k <= 0.001) {
      this.card.setVisible(false); this.glow.setAlpha(0); delete s.dyn.cabDrawer;
      if (p) p.setVisibleState(false);
      return;
    }
    const e = Phaser.Math.Easing.Cubic.Out(dr.k), q = this.trayGeo({ ...dr, k: e });
    g.setDepth(q.base + 24 + 0.5);
    // shadow under the tray, then the tray: grey rim, dark inside, the end panel with its handle
    g.fillStyle(0x000000, 0.32).fillRect(q.x0 + 2, q.bot, q.x1 - q.x0, 9);
    g.fillStyle(0x8e979c, 1).fillRect(q.x0, q.top, q.x1 - q.x0, TRAY.depth);
    g.fillStyle(0x2c3338, 1).fillRect(q.x0 + 3, q.top + 3, Math.max(0, q.x1 - q.x0 - 6), TRAY.depth - 6);
    const ex = q.dirx > 0 ? q.x1 - 6 : q.x0;
    g.fillStyle(0x727c82, 1).fillRect(ex, q.top - 2, 6, TRAY.depth + 10);
    g.fillStyle(0xa9b1b5, 1).fillRect(ex, q.top - 2, 6, 2);
    g.fillStyle(0xc9ced0, 1).fillRect(ex + 1, q.top + TRAY.depth / 2 - 4, 4, 9);
    // the card lies in the tray; it travels out with it
    const cx = (q.x0 + q.x1) / 2 + q.dirx * -1, cy = q.top + TRAY.depth / 2;
    this.card.setPosition(cx, cy).setDepth(q.base + 24 + 0.6).setVisible(e > 0.55).setAlpha(Phaser.Math.Clamp((e - 0.55) / 0.3, 0, 1)).setAngle(q.dirx * 3);
    this.card.setTint(0xfff2dc);
    // a small warm glow on the floor in front of the drawer: the brightest warm thing in the room
    const breathe = 0.5 + 0.07 * Math.sin(s.t * 1.6);
    this.glow.setPosition(cx, q.top + TRAY.depth / 2 + 4).setScale(0.7, 0.42).setAlpha(breathe * e);
    s.dyn.cabDrawer = { x: q.x0, y: q.top, w: Math.max(1, q.x1 - q.x0 + BODY_PAD * 0.4), h: TRAY.depth + 6 };
    if (q.dirx < 0) s.dyn.cabDrawer.x = q.x0 - BODY_PAD * 0.4;
    // the take point: the tray's end, at the floor in front of it (StealPlay reads r_weak's sx/sy)
    if (p) {
      p.def.sx = q.tip + q.dirx * 8; p.def.sy = q.bot + 14; p.def.x = p.def.sx; p.def.y = p.def.sy;
      p.container.setPosition(p.def.sx, p.def.sy);
      p.setVisibleState(dr.target === 1 && dr.k >= 0.85 && p.slotWord === 'WEAK');
    }
  }

  state() {
    const dr = this.drawer;
    return { phase: this.phase, sliding: this.sliding, slideN: this.slideN, inner: this.bounds(), walkX: this.walkX(), draftX: this.draftX(), takes: this.takes,
      drawer: dr ? { side: dr.side, row: dr.row, k: +dr.k.toFixed(2), open: dr.target === 1 && dr.k >= 0.85, x: this.source()?.def.sx ?? 0, y: this.source()?.def.sy ?? 0 } : null };
  }
}
