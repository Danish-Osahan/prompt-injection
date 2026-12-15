// l33: the hub beat. Noor's badge hangs on the coat stand beside the exit; the door is a shutter with a card reader next to it.
// Hold E at the stand to take the badge (Fern: "Your card still works. Nobody else's does."), hold E at the reader to open the door:
// red light, beep, green light. No circles or rings: the reader is a wall plate, the light is a square lens.
import Phaser from 'phaser';
import { StaffCard, STAFF_RECORDS } from './staffCard';
import { InteractChip } from './ui/InteractChip';
import { sfx } from './sfx';
import { writeSave } from './save';

/* eslint-disable @typescript-eslint/no-explicit-any */
export const FERN_BADGE_LINE = 'Your card still works. Nobody else\u2019s does.';
const STAND = { hookX: 1164, hookY: 123, groundY: 214 };   // the coat stand's right arm tip; its feet
const READER = { x: 551, y: 71, w: 24, h: 40 };            // wall plate centre, left of the exit frame
const DOOR = { x: 587, y: 49, w: 106, h: 102 };            // the doorway opening in the hub art
const HOLD_TAKE = 0.4, HOLD_OPEN = 0.5;

type RState = 'idle' | 'swipe' | 'ok' | 'deny';

export class HubBadge {
  taken = false;
  open = false;
  reader: RState = 'idle';
  private s: any;
  private card?: StaffCard;
  private root?: Phaser.GameObjects.Container;
  private strap?: Phaser.GameObjects.Graphics;
  private glint?: Phaser.GameObjects.Graphics;
  private rTex?: Phaser.Textures.CanvasTexture;
  private rImg?: Phaser.GameObjects.Image;
  private shutter?: Phaser.GameObjects.Image;
  private chip: InteractChip;
  private holdT = 0; private holdR = 0; private busyT = 0; private t = 0;
  private k = 0;          // 0..1 how far the reader's light has turned (green) / blink strength (deny)
  private swipe?: { card: StaffCard; root: Phaser.GameObjects.Container };

  constructor(s: any) {
    this.s = s;
    this.open = s.save.seen.includes('hub_door') || s.save.seen.includes('caret');   // already through once: the door stays open
    this.taken = this.open || s.save.seen.includes('badge');
    this.chip = new InteractChip(s, 9004); s.objs.push(this.chip.root);
    this.buildShutter(); this.buildReader();
    if (!this.taken) this.buildBadge();
    if (this.open) { this.reader = 'ok'; this.k = 1; this.drawReader(); this.shutter?.setVisible(false); }
  }

  // ---------------------------------------------------------------- the door shutter
  private buildShutter() {
    const s = this.s, S = 2, W = DOOR.w * S, H = DOOR.h * S, key = 'hub_shutter';
    if (s.textures.exists(key)) s.textures.remove(key);
    const tex = s.textures.createCanvas(key, W, H)!; const c = tex.getContext();
    const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#223040'); g.addColorStop(1, '#2f4052'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    for (let y = 0; y < H; y += 7 * S) {   // roller-shutter slats: a lit top edge, a shaded bottom edge
      c.fillStyle = 'rgba(150,186,212,0.26)'; c.fillRect(0, y, W, 1 * S);
      c.fillStyle = 'rgba(0,0,0,0.5)'; c.fillRect(0, y + 5.5 * S, W, 1.5 * S);
    }
    const side = c.createLinearGradient(0, 0, W, 0); side.addColorStop(0, 'rgba(0,0,0,0.38)'); side.addColorStop(0.12, 'rgba(0,0,0,0)'); side.addColorStop(0.88, 'rgba(0,0,0,0)'); side.addColorStop(1, 'rgba(0,0,0,0.38)');
    c.fillStyle = side; c.fillRect(0, 0, W, H);
    c.fillStyle = 'rgba(150,190,210,0.5)'; c.fillRect(0, H - 3 * S, W, 1 * S);   // the bottom bar catches the frame light
    c.fillStyle = 'rgb(10,14,20)'; c.fillRect(0, H - 2 * S, W, 2 * S);
    tex.refresh();
    this.shutter = s.add.image(DOOR.x, DOOR.y, key).setOrigin(0, 0).setScale(1 / S).setDepth(200.2); s.objs.push(this.shutter);   // above the painted north-wall occluder (depth 200)
  }

  // ---------------------------------------------------------------- the reader prop
  private buildReader() {
    const s = this.s, S = 4, key = 'hub_reader';
    if (s.textures.exists(key)) s.textures.remove(key);
    this.rTex = s.textures.createCanvas(key, (READER.w + 8) * S, (READER.h + 22) * S)!;
    this.rImg = s.add.image(READER.x, READER.y, key).setOrigin(0.5, (4 + READER.h / 2) / (READER.h + 22)).setScale(1 / S).setDepth(200.6);
    s.objs.push(this.rImg); this.drawReader();
  }
  private drawReader() {
    if (!this.rTex) return;
    const c = this.rTex.getContext(), S = 4, W = READER.w, H = READER.h, ox = 4 * S, oy = 4 * S;
    const R = this.reader, ok = R === 'ok' || (R === 'swipe' && this.k > 0.5), k = this.k;
    const blink = R === 'deny' ? (Math.floor(this.t * 8) % 2 === 0 ? 1 : 0.25) : 1;
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, (W + 8) * S, (H + 22) * S);
    const rr = (x: number, y: number, w: number, h: number, r: number) => { c.beginPath(); c.roundRect(ox + x * S, oy + y * S, w * S, h * S, r * S); };
    const col = ok ? [92, 232, 164] : [212, 72, 62];
    // light spill on the wall below the plate (a soft vertical wash, not a ring)
    const spill = c.createLinearGradient(0, oy + H * S, 0, oy + (H + 16) * S); spill.addColorStop(0, `rgba(${col[0]},${col[1]},${col[2]},${0.20 * blink * (ok ? 0.6 + 0.4 * k : 1)})`); spill.addColorStop(1, `rgba(${col[0]},${col[1]},${col[2]},0)`);
    c.fillStyle = spill; c.fillRect(ox - 2 * S, oy + H * S, (W + 4) * S, 16 * S);
    // soft contact shadow on the wall
    c.fillStyle = 'rgba(0,0,0,0.38)'; rr(1.2, 1.8, W, H, 3); c.fill();
    // plate: brushed graphite with a lit top-left edge and a dark bottom-right edge
    const pg = c.createLinearGradient(ox, oy, ox + W * S, oy + H * S); pg.addColorStop(0, '#46535f'); pg.addColorStop(0.5, '#2c3743'); pg.addColorStop(1, '#1f2832');
    c.fillStyle = pg; rr(0, 0, W, H, 3); c.fill();
    c.strokeStyle = 'rgba(176,196,214,0.55)'; c.lineWidth = 0.8 * S; c.beginPath(); c.moveTo(ox + 0.4 * S, oy + (H - 3) * S); c.lineTo(ox + 0.4 * S, oy + 3 * S); c.quadraticCurveTo(ox + 0.4 * S, oy + 0.4 * S, ox + 3 * S, oy + 0.4 * S); c.lineTo(ox + (W - 3) * S, oy + 0.4 * S); c.stroke();
    c.strokeStyle = 'rgba(4,8,12,0.75)'; c.lineWidth = 0.8 * S; c.beginPath(); c.moveTo(ox + (W - 0.4) * S, oy + 3 * S); c.lineTo(ox + (W - 0.4) * S, oy + (H - 3) * S); c.quadraticCurveTo(ox + (W - 0.4) * S, oy + (H - 0.4) * S, ox + (W - 3) * S, oy + (H - 0.4) * S); c.lineTo(ox + 3 * S, oy + (H - 0.4) * S); c.stroke();
    // recessed face
    c.fillStyle = '#10161d'; rr(2.4, 2.4, W - 4.8, H - 4.8, 2); c.fill();
    c.fillStyle = 'rgba(0,0,0,0.5)'; c.fillRect(ox + 2.6 * S, oy + 2.4 * S, (W - 5.2) * S, 0.9 * S);
    // status window: black glass with the square lens
    c.fillStyle = '#04070b'; rr(4.2, 4.4, W - 8.4, 8.2, 1.2); c.fill();
    const lens = `rgba(${col[0]},${col[1]},${col[2]},${(ok ? 0.55 + 0.45 * k : 0.92) * blink})`;
    c.save(); c.shadowColor = `rgba(${col[0]},${col[1]},${col[2]},${0.9 * blink})`; c.shadowBlur = 3.5 * S; c.fillStyle = lens; rr(6.4, 6.0, W - 12.8, 4.8, 1); c.fill(); c.restore();
    c.fillStyle = 'rgba(255,255,255,0.55)'; c.fillRect(ox + 7 * S, oy + 6.3 * S, (W - 14) * S, 0.8 * S);
    // a small card pictogram etched under the window (no letters)
    c.strokeStyle = ok ? `rgba(120,240,184,${0.35 + 0.4 * k})` : 'rgba(110,130,150,0.55)'; c.lineWidth = 0.7 * S;
    c.strokeRect(ox + 7.2 * S, oy + 15.2 * S, 9.6 * S, 6.2 * S);
    c.fillStyle = c.strokeStyle as string; c.fillRect(ox + 8.4 * S, oy + 16.6 * S, 2.6 * S, 2.6 * S); c.fillRect(ox + 12 * S, oy + 17 * S, 3.6 * S, 0.6 * S); c.fillRect(ox + 12 * S, oy + 18.6 * S, 2.6 * S, 0.6 * S);
    // card slot: a dark mouth with a lit lower lip
    c.fillStyle = '#020407'; rr(4.2, 24, W - 8.4, 3.2, 0.8); c.fill();
    c.fillStyle = ok ? `rgba(92,232,164,${0.5 + 0.4 * k})` : 'rgba(86,110,132,0.7)'; c.fillRect(ox + 4.6 * S, oy + 27.2 * S, (W - 9.2) * S, 0.7 * S);
    // contact pad
    c.fillStyle = '#18212b'; rr(5.2, 29.8, W - 10.4, 5.6, 1); c.fill();
    c.fillStyle = 'rgba(70,92,112,0.6)'; for (let i = 0; i < 3; i++) c.fillRect(ox + 7 * S, oy + (31 + i * 1.5) * S, (W - 14) * S, 0.45 * S);
    // speaker grille and four small screws
    c.fillStyle = 'rgba(8,12,16,0.9)'; for (let i = 0; i < 4; i++) c.fillRect(ox + (8 + i * 2.6) * S, oy + 36.4 * S, 1.2 * S, 1.2 * S);
    c.fillStyle = 'rgba(120,138,154,0.65)'; for (const [x, y] of [[1.7, 1.7], [W - 2.7, 1.7], [1.7, H - 2.7], [W - 2.7, H - 2.7]]) c.fillRect(ox + x * S, oy + y * S, 1 * S, 1 * S);
    this.rTex.refresh();
  }

  // ---------------------------------------------------------------- the badge on the coat stand
  private buildBadge() {
    const s = this.s, d = STAND.groundY - 6;
    const strapLen = 15, cardTop = STAND.hookY + strapLen, rec = { ...STAFF_RECORDS.h_badge, anchor: { x: 0, y: 0 } };
    const root: Phaser.GameObjects.Container = s.add.container(STAND.hookX, cardTop + 42 * rec.scale + 2).setDepth(d); s.objs.push(root); this.root = root;
    const g: Phaser.GameObjects.Graphics = s.add.graphics().setDepth(d - 1); s.objs.push(g); this.strap = g;
    this.card = new StaffCard(s, root, rec, 'badge_noor'); this.card.show(['NOOR', 'IS', 'ACTIVE'], 'open');
    // lanyard: two straps over the arm tip down to the card's clip, and the arm tip's small cap
    const hx = STAND.hookX, hy = STAND.hookY;
    g.lineStyle(3, 0x1d3548, 1).lineBetween(hx - 6, hy - 3, hx - 1, cardTop + 1).lineBetween(hx + 6, hy - 3, hx + 1, cardTop + 1);
    g.lineStyle(1, 0x5d93b8, 0.9).lineBetween(hx - 7, hy - 3, hx - 2, cardTop + 1).lineBetween(hx + 5, hy - 3, hx, cardTop + 1);
    g.fillStyle(0x1d3548, 1).fillRect(hx - 8, hy - 5, 16, 3); g.fillStyle(0x5d93b8, 0.8).fillRect(hx - 8, hy - 5, 16, 1);
    this.glint = s.add.graphics().setDepth(d + 1).setBlendMode(Phaser.BlendModes.ADD); s.objs.push(this.glint);
    s.tweens.add({ targets: root, rotation: { from: -0.025, to: 0.025 }, duration: 2600, ease: 'Sine.easeInOut', yoyo: true, repeat: -1 });
  }
  /** a slow pale sweep across the face every few seconds, so the badge pulls the eye without a label */
  private drawGlint() {
    const g = this.glint, r = this.root; if (!g || !r || !r.visible) return;
    g.clear();
    const u = (this.t % 3.6) / 0.7; if (u > 1) return;
    const sc = STAFF_RECORDS.h_badge.scale, w = 62 * sc, h = 42 * sc, x0 = STAND.hookX - w / 2, y1 = r.y + 1, y0 = y1 - h;
    const gx = x0 - 8 + (w + 16) * u, sk = 9, al = 0.5 * Math.sin(u * Math.PI);
    // clip the slanted bar to the card rectangle: sample it as short horizontal runs
    for (let i = 0; i < 12; i++) {
      const yy = y0 + (h * i) / 12, xx = gx + sk * (1 - i / 6), a = xx, b = xx + 5;
      const l = Math.max(a, x0), rr = Math.min(b, x0 + w); if (rr > l) { g.fillStyle(0xdffaff, al).fillRect(l, yy, rr - l, h / 12 + 0.5); }
    }
  }

  // ---------------------------------------------------------------- interaction
  private near(x: number, y: number, r: number) { return Math.hypot(this.s.x - x, this.s.y - y) < r; }
  private canAct() { const s = this.s; return !s.busy && !s.dialogue?.busy && !s.dying && !s.transitioning && !s.clar?.modal && !s.holdingQuality?.(); }

  update(dt: number, held: boolean, control: boolean) {
    const s = this.s; this.t += dt; this.busyT = Math.max(0, this.busyT - dt);
    if (this.reader === 'deny') this.drawReader();
    this.drawGlint();
    const can = control && this.canAct();
    // 1. the badge on the stand
    const atStand = !this.taken && this.near(STAND.hookX - 20, STAND.groundY + 6, 78);
    if (atStand && can && held) this.holdT += dt; else this.holdT = Math.max(0, this.holdT - dt * 2);
    // 2. the reader
    const atReader = !this.open && this.reader !== 'swipe' && this.near(READER.x, 206, 66);
    if (atReader && can && held && this.busyT <= 0) this.holdR += dt; else this.holdR = Math.max(0, this.holdR - dt * 2);
    if ((atStand && can) || this.holdT > 0.01) this.chip.show(STAND.hookX - 60, STAND.groundY + 40, 'take', this.holdT / HOLD_TAKE, 'E');
    else if ((atReader && can) || this.holdR > 0.01) this.chip.show(this.s.x, this.s.y + 46, 'open', this.holdR / HOLD_OPEN, 'E');
    else this.chip.hide();
    if (this.holdT >= HOLD_TAKE) { this.holdT = 0; this.chip.hide(); s.markTut?.('take'); this.take(); }
    if (this.holdR >= HOLD_OPEN) { this.holdR = 0; this.chip.hide(); this.tryOpen(); }
    void s;
  }

  take() {
    const s = this.s; if (this.taken) return; this.taken = true;
    if (!s.save.seen.includes('badge')) { s.save.seen.push('badge'); writeSave(s.save); }
    sfx('steal', 0.7);
    if (this.root) s.tweens.add({ targets: [this.root, this.strap, this.glint], y: '-=14', alpha: 0, duration: 340, ease: 'Cubic.easeIn', onComplete: () => { this.root?.setVisible(false); this.strap?.setVisible(false); this.glint?.setVisible(false); } });
    s.say('fern', FERN_BADGE_LINE, 4200, { box: true });
  }

  /** Hold E at the reader: no badge = red light and a flat tone; with the badge: swipe, beep, green, the shutter rolls up. */
  tryOpen() {
    const s = this.s; if (this.open || this.reader === 'swipe') return;
    if (!this.taken) {
      this.reader = 'deny'; this.t = 0; this.busyT = 1.1; sfx('reader_deny');
      s.time.delayedCall(700, () => { if (this.reader === 'deny') { this.reader = 'idle'; this.drawReader(); } });
      return;
    }
    this.reader = 'swipe'; this.k = 0; this.drawReader();
    const root = s.add.container(READER.x, READER.y + 34).setDepth(270).setAlpha(0); s.objs.push(root);
    const rec = { ...STAFF_RECORDS.h_badge, scale: 0.7, anchor: { x: 0, y: 0 } };
    const card = new StaffCard(s, root, rec, 'badge_swipe'); card.show(['NOOR', 'IS', 'ACTIVE'], 'open');
    this.swipe = { card, root };
    s.tweens.add({ targets: root, alpha: 1, duration: 110 });
    s.tweens.add({ targets: root, y: READER.y + 52, duration: 300, delay: 120, ease: 'Sine.easeInOut', onStart: () => sfx('card_scratch', 1) });
    s.time.delayedCall(560, () => {   // the reader reads: beep, then the light turns
      sfx('reader_beep'); const o = { k: 0 };
      s.tweens.add({ targets: o, k: 1, duration: 160, onUpdate: () => { this.k = o.k; this.drawReader(); }, onComplete: () => { this.reader = 'ok'; this.k = 1; this.drawReader(); } });
      s.tweens.add({ targets: root, alpha: 0, duration: 260, delay: 160, onComplete: () => root.destroy() });
    });
    s.time.delayedCall(980, () => this.openDoor());
  }
  openDoor() {
    const s = this.s; if (this.open) return; this.open = true;
    if (!s.save.seen.includes('hub_door')) { s.save.seen.push('hub_door'); writeSave(s.save); }
    sfx('door_open', 0.6);
    if (this.shutter) s.tweens.add({ targets: this.shutter, scaleY: 0.02, duration: 700, ease: 'Cubic.easeIn', onComplete: () => this.shutter?.setVisible(false) });
  }

  state() {
    return { taken: this.taken, open: this.open, reader: this.reader, holdT: this.holdT, holdR: this.holdR, badgeShown: !!this.root?.visible && (this.root?.alpha ?? 0) > 0.05, chip: this.chip.isShown() ? this.chip.currentVerb() : null, shutter: !!this.shutter?.visible, card: this.card ? this.card.testState().printed : null };
  }
}
