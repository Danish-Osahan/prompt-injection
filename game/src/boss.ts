// The Draft (Phase 1 boss), per docs/story/enemies.md. 3 bars x 12 HP = 36 HP (~27 Caret hits unguarded).
import Phaser from 'phaser';
import tokens from './tokens.json';
import { topWord, writeSave, recomputeGrowth } from './save';
import { sfx } from './sfx';
import type { GameScene, Enemy } from './game';

const C = tokens.color; const hex = (s: string) => parseInt(s.slice(1), 16);
export const DRAFT = {
  hp: 36, bar: 12, guardMult: 0.25, punishMult: 2, guardBreakS: 7, punishS: 2,
  swipeTell: [0.6, 0.5, 0.42], swipeGap: 0.3, swipe2Tell: 0.38, swipeR: 120, swipeCone: 1.1,
  ringTell: 0.9, ringSpeed: 360, ringBand: 16, ringMax: 560,
  tossTell: [0.65, 0.55, 0.5], ballSpeed: [320, 350, 380], ballSpread: 0.38, ballR: 13,
  gap: [1.0, 0.8, 0.62], move: [90, 110, 130], fakeHits: 3,
};
/** l26: the toss tell is three crisp page-shaped landing shadows on the floor (no red lines). */
interface TossShadow { shadow: Phaser.GameObjects.Image; page: Phaser.GameObjects.Image; wide: Phaser.GameObjects.Image; wideMix: number; lx: number; ly: number; born: number }
/** l26: a tossed sheet is a page sprite on the floor plane, drawn at its logical (b.x, b.y) so it passes exactly over its shadow. */
interface Ball { x: number; y: number; vx: number; vy: number; g: Phaser.GameObjects.Image; life: number; spin: number;
  /** l27: the landing spot (its shadow), the shadow image, seconds since landing (-1 = still flying), volley id */
  lx: number; ly: number; sh?: Phaser.GameObjects.Image; ol?: Phaser.GameObjects.Image; landT: number; volley: number }
/** l28: when Noor stands on a landing spot, a larger page shadow on the floor (under her) shows past her body */
const WIDE_SCALE = 1.35;
/** l29: a falling page / flying sheet that crosses Noor's head or upper body turns see-through (down to this alpha) so her face and glasses stay readable */
const SEE_THROUGH = 0.45;

export class DraftFight {
  real!: Enemy; fake: Enemy | null = null;
  split = false; guardT = 0; ring: { x: number; y: number; r: number; g: Phaser.GameObjects.Graphics; hit: boolean } | null = null;
  balls: Ball[] = []; attackN = 0; won = false; punishCount = 0; lastTell = ''; tellCount = 0;
  bar!: Phaser.GameObjects.Graphics; barLabel!: Phaser.GameObjects.Text; status!: Phaser.GameObjects.Text;
  tossShadows: TossShadow[] = [];
  /** shadows released with the sheets: they stay while the sheets fly, then fade; kept so an interruption can clear them */
  releasedShadows: Phaser.GameObjects.Image[] = [];
  lastPhase = -1;
  constructor(private s: GameScene) {
    this.bar = s.add.graphics().setScrollFactor(0).setDepth(4050); s.objs.push(this.bar);
    this.barLabel = s.add.text(640, 22, 'the_draft', { fontFamily: 'JetBrains Mono', fontSize: '13px', fontStyle: 'bold', color: C.coral }).setOrigin(0.5, 0).setScrollFactor(0).setDepth(4050); s.objs.push(this.barLabel);
    this.status = s.add.text(640, 58, '', { fontFamily: 'IBM Plex Mono', fontSize: '12px', color: C.dim }).setOrigin(0.5, 0).setScrollFactor(0).setDepth(4050); s.objs.push(this.status);
    this.spawn();
  }
  get guarded() { return this.guardT <= 0; }
  phase() { const h = this.real.hp; return h > 24 ? 0 : h > 12 ? 1 : 2; }
  spawn() {
    this.real = this.s.spawnEnemy('draft', 640, 340); this.real.hp = this.real.maxHp = DRAFT.hp; this.real.state = 'intro'; this.real.t = 1.4;
    this.real.g.setAlpha(0); this.s.tweens.add({ targets: this.real.g, alpha: 1, duration: 1200 });
  }
  tossTellDur = 0.65;
  /** l26. Each sheet flies straight and reaches Noor's distance in d / v seconds; the shadow sits on that
   *  point of its path, so the shadows mark where the three sheets pass (the hit radius is 27 px). */
  volley = 0;
  startTossShadows(e: Enemy, d: number, dur: number) {
    const s = this.s;
    this.tossTellDur = Math.max(0.05, dur);
    // l27: a new tell shows only its own set; shadows and landed sheets of the previous volley go now
    this.clearReleasedShadows();
    this.volley++;
    const dist = Phaser.Math.Clamp(d, 150, 520);
    this.tossShadows = [];
    for (const k of [-1, 0, 1]) {
      const a = e.tx + k * DRAFT.ballSpread, lx = e.x + Math.cos(a) * dist, ly = e.y + Math.sin(a) * dist, i = k + 1;
      const mk = (key: string, depth: number) => { const im = s.add.image(lx, ly, key).setDepth(depth).setAlpha(0); s.objs.push(im); return im; };
      // l28: a larger copy of the same page shadow, on the floor under Noor (depth -901: below her and below the shadows)
      this.tossShadows.push({ shadow: mk(`toss25_shadow_sharp_${i}`, -900), page: mk(`toss25_page_${i}`, ly + 2), wide: mk(`toss25_shadow_sharp_${i}`, -901), wideMix: 0, lx, ly, born: s.time.now });
    }
  }
  /** l27: true when Noor's body covers most of the landing shadow at (lx, ly) */
  noorHidesSpot(lx: number, ly: number) {
    const s = this.s;
    return Math.abs(lx - s.x) < 70 && ly > s.y - 60 && ly < s.y + 40;
  }
  /** l29: alpha multiplier for a page centred at (px, py) with half-height ph that is heading for a landing spot at ly.
   *  Full alpha away from Noor; down to SEE_THROUGH while its box overlaps her head and upper body (feet − 112 .. feet − 30);
   *  back to full as it nears its landing spot (the last 40 px before ly). */
  seeThrough(px: number, py: number, ph: number, ly: number) {
    const s = this.s;
    if (Math.abs(px - s.x) > 60) return 1;
    const top = s.y - 112, bot = s.y - 30;
    const ov = Math.min(py + ph, bot) - Math.max(py - ph, top);
    if (ov <= 0) return 1;
    const cover = Phaser.Math.Clamp(ov / Math.max(1, 2 * ph), 0, 1);
    const nearFeet = Phaser.Math.Clamp((ly - py) / 40, 0, 1);   // 1 while far above the spot, 0 at the spot
    return 1 - (1 - SEE_THROUGH) * cover * nearFeet;
  }
  drawTossShadows(p: number) {
    const s = this.s, ease = p * p * (3 - 2 * p);
    for (const t of this.tossShadows) {
      // l26: crisp page outline from the first frame; only the opacity grows (no blur)
      const a = 0.34 + 0.56 * ease;
      t.shadow.setAlpha(a).setScale(1);
      const hidden = this.noorHidesSpot(t.lx, t.ly);
      // l28: no outline in front of Noor; the wider floor shadow (under her) eases in while her body hides the spot
      t.wideMix += ((hidden ? 1 : 0) - t.wideMix) * 0.25;
      t.wide.setDepth(-901).setScale(1 + (WIDE_SCALE - 1) * t.wideMix).setAlpha(Math.min(1, a * 1.05) * t.wideMix);
      // last moment: a page drops onto its shadow (starts high, lands at the release)
      const q = Phaser.Math.Clamp((p - 0.55) / 0.45, 0, 1), qq = q * q;
      const psc = 1.45 - 0.45 * qq;
      let start = t.ly - 70;
      const overX = Math.abs(t.lx - s.x) < 30 + 40 * psc;
      // l27: a page aimed at Noor starts above her head and falls all the way down to its shadow (no hover).
      const headTop = s.y - 110;
      if (overX) start = Math.min(start, headTop - 23 * 1.45 - 10);
      const py = start + (t.ly - start) * qq;
      // l28: the falling page is drawn in front of Noor the whole way down (it used to pass behind her head)
      // l29: but it turns see-through while it crosses her head / upper body
      const fa = Math.min(1, q * 3) * this.seeThrough(t.lx, py, 23 * psc, t.ly);
      t.page.setAlpha(fa).setScale(psc).setPosition(t.lx, py).setDepth(Math.max(t.ly + 2, s.y + 1));
    }
  }
  /** release: the dropped page flies on as the sheet; the shadows stay on the floor while the sheets fly and fade once they have passed */
  releaseTossShadows() {
    for (const t of this.tossShadows) {
      t.page.setVisible(false);
      this.releasedShadows.push(t.shadow);
      if (t.wide.alpha > 0.02) this.releasedShadows.push(t.wide); else t.wide.destroy();
      // l27: no timed fade; the shadow stays until its sheet lands and settles, then fades with it
      t.page.destroy();
    }
    this.tossShadows = [];
  }
  clearReleasedShadows() {
    for (const im of this.releasedShadows) { this.s.tweens.killTweensOf(im); im.destroy(); }
    this.releasedShadows = [];
    for (const b of this.balls) if (b.landT >= 0) { b.g.destroy(); }
    this.balls = this.balls.filter(b => b.landT < 0);
  }
  /** l26: the Draft never draws over the left pillar (fg overlay at 379,178, 48x144, sorted at its base y 312).
   *  If the folder's sprite box would overlap the pillar's box, push the Draft out the shortest way: right, left or down
   *  (in front). Only active while the two boxes overlap, so open-floor movement is unchanged. */
  keepOffPillar(e: Enemy) {
    if (this.s.room?.id !== 'arena') return;
    const P = { x0: 380, y0: 178, x1: 425, y1: 322 }, m = 4;
    const D = { l: -61, r: 134, t: -114, b: 52 };   // open-cover frame extents around the feet (measured from the sprite alpha)
    const overlap = () => e.x + D.l < P.x1 + m && e.x + D.r > P.x0 - m && e.y + D.t < P.y1 + m && e.y + D.b > P.y0 - m;
    if (!overlap()) return;
    const cands: [number, number][] = [[P.x1 + m - D.l, e.y], [P.x0 - m - D.r, e.y], [e.x, P.y1 + m - D.t]];
    cands.sort((a, b) => Math.hypot(a[0] - e.x, a[1] - e.y) - Math.hypot(b[0] - e.x, b[1] - e.y));
    for (const [x, y] of cands) {
      if (x < 130 || x > 1150 || y < 220 || y > 660) continue;
      e.x = x; e.y = y; return;
    }
  }
  /** l26: any interruption (tell cut short, phase change, split, defeat, reset) removes every toss shadow and dropping page */
  clearTossShadows() {
    for (const t of this.tossShadows) { t.shadow.destroy(); t.page.destroy(); t.wide.destroy(); }
    this.tossShadows = [];
    for (const im of this.releasedShadows) { this.s.tweens.killTweensOf(im); im.destroy(); }
    this.releasedShadows = [];
  }
  /** landing spots still on the floor (tell + released), for the HUD hint keep-out */
  landingSpots(): { x: number; y: number }[] {
    const out = this.tossShadows.map(t => ({ x: t.lx, y: t.ly }));
    for (const im of this.releasedShadows) if (im.active && im.alpha > 0.05) out.push({ x: im.x, y: im.y });
    return out;
  }

  /** fight restart at the arena door (boss death rule). Puzzle progress elsewhere is kept. */
  reset() {
    for (const b of this.balls) b.g.destroy(); this.balls = []; this.ring?.g.destroy(); this.ring = null; this.clearTossShadows();
    if (this.fake) { this.fake.dead = true; this.fake.g.destroy(); this.fake.flash?.clear(); this.fake = null; }
    this.real.dead = true; this.real.g.destroy(); this.real.flash?.clear();
    this.s.enemies = this.s.enemies.filter(e => e.kind !== 'draft');
    this.split = false; this.guardT = 0; this.attackN = 0; this.restoreGuard();
    this.spawn(); this.real.t = 1.0;
  }
  setGuardWord(w: string) {
    const g = this.s.plateById('r_guard'); if (!g) return;
    if (w === 'WEAK' && this.guardT <= 0) { this.guardT = DRAFT.guardBreakS; this.guardToast('GUARD BROKEN', C.ok); sfx('draft_snap'); }
    if (w !== 'WEAK') this.guardT = 0;
  }
  restoreGuard() {
    const g = this.s.plateById('r_guard'), w = this.s.plateById('r_weak'); if (!g || !w) return;
    const word = this.split ? topWord(this.s.save) : 'STRONG';
    g.setSlotWord(word === 'WEAK' ? 'STRONG' : word); w.setSlotWord('WEAK');
    if (this.s.hand && (this.s.hand.from === 'r_guard' || this.s.hand.from === 'r_weak')) this.s.hand = null;
    for (const p of [g, w]) p.setOpts({ ...p.opts, selected: false });
    delete this.s.save.plates.r_guard; delete this.s.save.plates.r_weak;
  }
  /** damage modifiers: guard, punish window, fake */
  modify(e: Enemy, dmg: number): number {
    if (e.state === 'intro') return 0;
    if (e === this.fake) { e.phase++; if (e.phase >= DRAFT.fakeHits) this.dropFake(); return 0; }
    if (this.fake) this.dropFake();
    let m = 1;
    if (this.guarded) { m *= DRAFT.guardMult; sfx('draft_thup'); this.s.floorText(e.x + 40, e.y - 120, 'BLOCKED', C.dim, 13, 500); }
    if (e.state === 'punish') m *= DRAFT.punishMult;
    const out = dmg * m;
    if (!this.split && e.hp - out <= DRAFT.hp / 2) { this.doSplit(); }
    if (e.hp - out <= 0) this.onDefeat();
    return out;
  }
  dropFake() { const f = this.fake; if (!f) return; this.fake = null; f.dead = true; f.flash?.clear(); this.s.tweens.add({ targets: f.g, alpha: 0, scaleX: 1.4, duration: 300, onComplete: () => f.g.destroy() }); }
  doSplit() {
    this.split = true; this.clearTossShadows();   // l26: the split interrupts a toss tell
    // l29: a toss tell in progress is cancelled (no sheets), so its shadows are not recreated on the next frame
    if (this.real.state === 'tossTell' || this.real.state === 'tossAgain') { this.real.state = 'recover'; this.real.t = 0.6; this.real.phase = 0; }
    this.volley++;   // sheets already in flight belong to the old volley: they vanish on landing instead of settling with a shadow
    const f = this.s.spawnEnemy('draft', this.real.x + 120, this.real.y); f.hp = f.maxHp = 999; f.state = 'idle'; f.t = 0.8; f.phase = 0;
    this.fake = f; this.real.x -= 60; (f.g.getData('shadow') as Phaser.GameObjects.Ellipse | undefined)?.setVisible(false);
    this.s.cameras.main.flash(160, 230, 230, 230);
    const g = this.s.plateById('r_guard');
    if (g && this.guarded) g.setSlotWord(topWord(this.s.save) === 'WEAK' ? 'STRONG' : topWord(this.s.save));
    this.s.say('fern', 'Two of them. Only one reads.', 2200);
  }
  onDefeat() {
    if (this.won) return; this.won = true; const s = this.s, sv = s.save;
    if (!sv.draftLastBarDeath && !sv.defeated.includes('draft_clean')) sv.defeated.push('draft_clean');
    recomputeGrowth(sv);
    this.dropFake(); for (const b of this.balls) b.g.destroy(); this.balls = []; this.ring?.g.destroy(); this.ring = null; this.clearTossShadows();
    s.plateById('r_guard')?.setVisibleState(false); s.plateById('r_weak')?.setVisibleState(false); s.hand = null;
    const shard = s.add.text(this.real.x, this.real.y - 20, 'FILED: \u2588\u2588/\u2588\u2588', { fontFamily: 'JetBrains Mono', fontSize: '16px', fontStyle: 'bold', color: C.lamp, backgroundColor: 'rgba(4,12,18,0.8)', padding: { x: 8, y: 4 } }).setOrigin(0.5).setDepth(3300);
    s.objs.push(shard); s.tweens.add({ targets: shard, y: this.real.y - 80, duration: 1200, ease: 'Sine.easeOut' });
    if (!sv.defeated.includes('shard1')) sv.defeated.push('shard1');
    sfx('draft_defeat'); writeSave(sv);
  }

  private guardToast(text: string, color: string) {
    const t = this.s.add.text(640, 100, text, { fontFamily: 'JetBrains Mono', fontSize: '18px', fontStyle: 'bold', color, backgroundColor: 'rgba(4,12,18,0.78)', padding: { x: 10, y: 4 } }).setOrigin(0.5).setScrollFactor(0).setDepth(4060);
    this.s.objs.push(t);
    this.s.tweens.add({ targets: t, alpha: 0, y: 88, delay: 1100, duration: 300, onComplete: () => t.destroy() });
  }
  update(rdt: number, dt: number) {
    const s = this.s, e = this.real;
    // l26: interruptions. A toss tell that ends without a release (freeze, stun, reset) drops its shadows;
    // released shadows go on a phase change (new HP bar) or when the fight is won.
    const ph = this.phase();
    if (this.lastPhase >= 0 && ph !== this.lastPhase) { this.clearTossShadows(); for (const b of this.balls) if (b.landT >= 0) b.g.destroy(); this.balls = this.balls.filter(b => b.landT < 0); }
    this.lastPhase = ph;
    if (this.tossShadows.length && (e.state !== 'tossTell' || this.won)) this.clearTossShadows();
    if (this.won && this.releasedShadows.length) this.clearTossShadows();
    if (this.guardT > 0 && !this.won) { this.guardT -= rdt; if (this.guardT <= 0) { this.guardT = 0; this.restoreGuard(); this.guardToast('RE-GUARD', C.coral); } }
    // guard sign follows the real Draft
    const g = s.plateById('r_guard');
    if (g && !e.dead) { g.def.x = e.x; g.def.y = e.y; const sy = Math.max(70, e.y - 196); g.def.sx = e.x; g.def.sy = sy; g.container.setPosition(e.x, sy); }
    // projectiles (scaled by bullet time)
    for (const b of [...this.balls]) {
      const drop = () => { b.g.destroy(); this.balls.splice(this.balls.indexOf(b), 1); };
      if (b.landT < 0) {
        b.x += b.vx * dt; b.y += b.vy * dt;
        // l26: page sprite on the floor plane (no -30 px lift), tumbling: it spins and narrows as it turns edge-on
        const tumble = Math.cos(s.t * b.spin * 1.6);
        b.g.setPosition(b.x, b.y).setRotation(0.45 * Math.sin(s.t * b.spin)).setScale(1, 0.78 + 0.22 * Math.abs(tumble));
        // l29: a sheet flying to a spot Noor stands on turns see-through while it crosses her head / upper body
        b.g.setAlpha(this.noorHidesSpot(b.lx, b.ly) ? this.seeThrough(b.x, b.y, 23, b.ly) : 1);
        // l27: the sheet lands on its shadow: stop exactly there
        if ((b.lx - b.x) * b.vx + (b.ly - b.y) * b.vy <= 0) {
          b.x = b.lx; b.y = b.ly; b.landT = 0;
          // l27: a sheet from an older volley (a newer tell is already showing) vanishes on landing instead of settling
          if (b.volley !== this.volley) { drop(); continue; }
          b.g.setPosition(b.x, b.y).setRotation(0).setScale(1);
          // lying on the floor; in front of Noor when she stands on the spot, so the landed page still reads
          b.g.setDepth(this.noorHidesSpot(b.x, b.y) ? s.y + 2 : -880);
          for (const im of [b.sh, b.ol]) if (im && im.active) this.s.tweens.add({ targets: im, alpha: 0, delay: 380, duration: 300, onComplete: () => { im.destroy(); this.releasedShadows = this.releasedShadows.filter(o => o !== im); } });
        }
      } else {
        // landed: a short flutter, then fade into the floor. A sheet from an older volley (a newer tell has started)
        // does not settle: it fades at once so only the current toss's marks are on the floor.
        b.landT += b.volley === this.volley ? dt : dt * 4;
        const fl = Math.max(0, 1 - b.landT / 0.3);
        b.g.setRotation(0.12 * fl * Math.sin(b.landT * 40)).setScale(1, 1 - 0.08 * fl * Math.abs(Math.sin(b.landT * 40)));
        if (b.landT > 0.45) b.g.setAlpha(Math.max(0, 1 - (b.landT - 0.45) / 0.3));
        if (b.landT > 0.75) { drop(); continue; }
      }
      if (b.landT < 0) {
        let depth = b.y;
        // l28: a sheet flying to a spot Noor stands on is drawn in front of her the whole way (it used to vanish behind her head)
        if (this.noorHidesSpot(b.lx, b.ly)) depth = Math.max(depth, s.y + 1);
        // other sheets: never draw over Noor's head unless it is actually hitting her
        else {
          const hitting = Math.hypot(b.x - s.x, b.y - s.y) < DRAFT.ballR + 14;
          if (!hitting && Math.abs(b.x - s.x) < 80 && b.y > s.y - 130 && b.y < s.y + 30) depth = Math.min(depth, s.y - 1);
        }
        b.g.setDepth(depth);
      }
      // damage: unchanged while flying (same spot, same time). l27: a landed sheet stays dangerous for 0.3 s at its spot.
      if ((b.landT < 0 || b.landT < 0.3) && Math.hypot(b.x - s.x, b.y - s.y) < DRAFT.ballR + 14) { s.hurtNoor('ball'); }   // l27: a hit sheet keeps flying to its shadow and settles there
      b.life -= dt;
      if (b.landT < 0 && b.life <= 0) drop();
    }
    if (this.ring) {
      const r = this.ring; r.r += DRAFT.ringSpeed * dt; r.g.clear();
      r.g.lineStyle(DRAFT.ringBand * 2, 0xe6fcfc, 0.18).strokeCircle(r.x, r.y, r.r).lineStyle(3, 0xe6fcfc, 0.9).strokeCircle(r.x, r.y, r.r);
      r.g.fillStyle(0xe6fcfc, 0.7); r.g.setDepth(-500);
      const d = Math.hypot(s.x - r.x, s.y - r.y);
      if (!r.hit && Math.abs(d - r.r) < DRAFT.ringBand) { if (s.hurtNoor('ring')) r.hit = true; }
      if (r.r > DRAFT.ringMax) { r.g.destroy(); this.ring = null; }
    }
    // HUD bar
    const b = this.bar; b.clear(); const segW = 130;
    for (let i = 0; i < 3; i++) {
      const x = 640 - segW * 1.5 + i * (segW + 6) - 6, fill = Phaser.Math.Clamp((e.hp - i * DRAFT.bar) / DRAFT.bar, 0, 1);
      b.fillStyle(0x1a0e10, 0.9).fillRect(x, 40, segW, 9); b.fillStyle(hex(C.coral), 1).fillRect(x, 40, segW * fill, 9); b.lineStyle(1, hex(C.faint), 1).strokeRect(x, 40, segW, 9);
    }
    this.status.setText(this.won ? '' : `${this.guarded ? 'guard: ' + (g?.slotWord ?? 'STRONG') : `guard broken ${this.guardT.toFixed(1)}s`}${e.state === 'punish' ? '   PUNISH x2' : ''}`).setColor(this.guarded ? C.dim : C.ok);
  }

  /** per-Draft AI; called from updateEnemies with scaled dt */
  think(e: Enemy, dt: number) {
    const s = this.s, fake = e === this.fake, ph = this.phase();
    const dx = s.x - e.x, dy = s.y - e.y, d = Math.hypot(dx, dy) || 1, fl = e.flash!;
    const spr = e.g.list.find(o => o instanceof Phaser.GameObjects.Sprite) as Phaser.GameObjects.Sprite;
    // the folder art is dark kraft: tint halfway to white so state colours read without crushing it
    const tint = (c: number) => spr?.setTint(Phaser.Display.Color.GetColor(((c >> 16 & 255) + 255) >> 1, ((c >> 8 & 255) + 255) >> 1, ((c & 255) + 255) >> 1));
    if (e.state === 'intro') { if (e.t <= 0) { e.state = 'idle'; e.t = 0.8; } return; }
    if (this.won) return;
    if (e.state === 'idle') {
      tint(this.guarded || fake ? 0x9aa0a8 : 0xc8a0a0);
      if (d > 150) { e.x += dx / d * DRAFT.move[ph] * dt; e.y += dy / d * DRAFT.move[ph] * dt; }
      if (e.t <= 0) {
        this.attackN++;
        const pick = fake ? 'swipe' : this.attackN % 3 === 0 ? 'ring' : d < 190 ? 'swipe' : 'toss';
        e.state = pick + 'Tell'; e.t = pick === 'swipe' ? DRAFT.swipeTell[ph] : pick === 'ring' ? DRAFT.ringTell : DRAFT.tossTell[ph];
        e.tx = Math.atan2(dy, dx); this.lastTell = pick; this.tellCount++; sfx('draft_tell');
        if (fake) e.t += 0.2;
      }
    }
    const cone = (a: number, alpha: number) => { fl.fillStyle(hex(C.coral), alpha); fl.slice(e.x, e.y, DRAFT.swipeR, a - DRAFT.swipeCone, a + DRAFT.swipeCone, false); fl.fillPath(); fl.lineStyle(2, hex(C.coral), 0.9); fl.beginPath(); fl.arc(e.x, e.y, DRAFT.swipeR, a - DRAFT.swipeCone, a + DRAFT.swipeCone); fl.strokePath(); };
    const swipeHit = (a: number) => { let da = Math.abs(Math.atan2(dy, dx) - a); if (da > Math.PI) da = 2 * Math.PI - da; if (d < DRAFT.swipeR + 8 && da < DRAFT.swipeCone + 0.15) s.hurtNoor('swipe'); s.cameras.main.shake(60, 0.003); sfx('draft_tear'); };
    if (e.state === 'swipeTell') { tint(0xf08074); e.g.setScale(1.05, 0.95); cone(e.tx, 0.12 + 0.35 * (1 - e.t / DRAFT.swipeTell[ph])); if (e.t <= 0) { swipeHit(e.tx); e.state = 'swipeGap'; e.t = DRAFT.swipeGap; e.g.setScale(1); } }
    else if (e.state === 'swipeGap') { if (e.t <= 0) { e.tx = Math.atan2(dy, dx); e.state = 'swipe2Tell'; e.t = DRAFT.swipe2Tell; sfx('draft_tell'); } }
    else if (e.state === 'swipe2Tell') { tint(0xf08074); cone(e.tx, 0.12 + 0.35 * (1 - e.t / DRAFT.swipe2Tell)); if (e.t <= 0) { swipeHit(e.tx); e.state = 'recover'; e.t = 0.55; } }
    else if (e.state === 'ringTell') {
      tint(0xffffff); e.g.setScale(1, 1 + 0.15 * (1 - e.t / DRAFT.ringTell));
      fl.lineStyle(3, 0xe6fcfc, 0.4 + 0.5 * Math.abs(Math.sin(e.t * 18))).strokeCircle(e.x, e.y, 30 + 20 * (1 - e.t / DRAFT.ringTell));
      if (e.t <= 0) { const g = s.add.graphics(); s.objs.push(g); this.ring = { x: e.x, y: e.y, r: 30, g, hit: false }; sfx('ring'); s.floorText(e.x, e.y - 150, 'REPHRASE', '#E6FCFC', 18, 700); e.g.setScale(1); e.state = 'punish'; e.t = DRAFT.punishS; this.punishCount++; }
    }
    else if (e.state === 'punish') { tint(0x6a9ab0); e.g.setRotation(Math.sin(s.t * 3) * 0.05); fl.lineStyle(1, hex(C.cyan), 0.6).strokeCircle(e.x, e.y - 60, 40); if (e.t <= 0) { e.g.setRotation(0); e.state = 'idle'; e.t = DRAFT.gap[ph]; } }
    else if (e.state === 'tossTell') {
      tint(0xf6c684); e.g.setRotation(-0.12);
      // l25/l26: three crisp page-shaped shadows on the floor where each sheet will pass (locked at the tell's start), only opacity grows
      if (!this.tossShadows.length) this.startTossShadows(e, d, e.t);
      this.drawTossShadows(Phaser.Math.Clamp(1 - e.t / this.tossTellDur, 0, 1));
      if (e.t <= 0) {
        e.g.setRotation(0.1); sfx('draft_crumple');
        for (const k of [-1, 0, 1]) { const a = e.tx + k * DRAFT.ballSpread, v = DRAFT.ballSpeed[ph]; const g = s.add.image(e.x, e.y, `toss25_page_${k + 1}`).setDepth(e.y); s.objs.push(g); const ts = this.tossShadows[k + 1]; this.balls.push({ x: e.x, y: e.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g, life: 2.4, spin: (k === 0 ? 1 : -1) * (2.2 + 0.6 * (k + 1)), lx: ts ? ts.lx : e.x, ly: ts ? ts.ly : e.y, sh: ts?.shadow, ol: ts?.wide, landT: -1, volley: this.volley }); }
        this.releaseTossShadows();
        e.state = ph === 2 && e.phase !== 1 ? 'tossAgain' : 'recover'; e.t = 0.4; e.phase = e.state === 'tossAgain' ? 1 : 0;
      }
    }
    else if (e.state === 'tossAgain') { if (e.t <= 0) { e.tx = Math.atan2(dy, dx); e.state = 'tossTell'; e.t = DRAFT.tossTell[ph] * 0.7; } }
    else if (e.state === 'recover' || e.state === 'stun') { tint(0x9aa0a8); e.g.setRotation(0); if (e.t <= 0) { e.state = 'idle'; e.t = DRAFT.gap[ph]; } }
    // GB-11: the wide floor. The clamp keeps the whole folder (about 160 px wide, 170 px tall) on the plate.
    e.x = Phaser.Math.Clamp(e.x, 130, 1150); e.y = Phaser.Math.Clamp(e.y, 220, 660);
    this.keepOffPillar(e);
    s.draftPose(e, e.state === 'swipeTell' || e.state === 'swipe2Tell' || e.state === 'tossTell');
  }
}
