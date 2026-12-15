import Phaser from 'phaser';

/**
 * World rule: every enemy is a staff record and wears an ID card in a fixed, big-enough spot.
 * Its line (about 4 words) is printed on that card. While the line is hidden the card carries
 * only ragged ink bars; no real text exists anywhere in the display list (the face is a canvas
 * and nothing is drawn as letters until the line opens).
 *
 * The corridor guard wears a clip mount (the card sits where its pole enters). The archive's Keeper and Dez wear
 * a lanyard mount: the clip is at the top edge and the straps are part of the wearer's art.
 *
 * States: hidden (ink bars), open (Caret inside; words printed, one reverse-printed when selected), still (solved,
 * the changed word re-printed in teal), and ready: the open-line sign. A shut line will take a word only when it
 * shows this: the bars thin to a grey wash with the print readable under them and the card edge glows pale cyan.
 * A slot can also be blank (its word was taken out): a dashed gap the width of the word.
 */
export type StaffMount = 'clip' | 'tape' | 'holder' | 'lanyard';
export interface StaffRecord {
  /** the default line; the plate's live words override it */
  line: string;
  /** card bottom-centre in the enemy rig's local space (1x px): where the mount holds it */
  anchor: { x: number; y: number };
  /** card size multiplier (1 = 62 x 42 px) */
  scale: number;
  mount: StaffMount;
  /** name printed in the footer (red while it guards, grey once it is stopped) */
  name: string;
  /** resting tilt on the mount, radians */
  tilt?: number;
}

export const STAFF_RECORDS: Record<string, StaffRecord> = {
  // the sentinel's head is a blank ID card on its pole; this card replaces it, clipped where the pole enters
  c_dummy: { line: 'GUARD IS QUICK', anchor: { x: 0, y: -158 }, scale: 1, mount: 'clip', name: 'NOOR', tilt: -0.04 },
  // archive (GB-5): anchors are set by ArchiveRoom from the renders' meta
  a_keeper: { line: 'KEEPER IS AWAKE', anchor: { x: 0, y: 0 }, scale: 1.35, mount: 'lanyard', name: 'KEEPER', tilt: 0.02 },
  // l33: every other enemy wears a small card too (hidden: ink bars only, the name in the footer)
  e_scribble: { line: 'SCRIBBLE IS WET', anchor: { x: 14, y: 16 }, scale: 0.72, mount: 'clip', name: 'SCRIBBLE', tilt: 0.1 },
  e_note: { line: 'NOTE IS LOOSE', anchor: { x: 6, y: 2 }, scale: 0.8, mount: 'clip', name: 'NOTE', tilt: -0.08 },
  e_draft: { line: 'DRAFT IS WEAK', anchor: { x: -16, y: -20 }, scale: 0.95, mount: 'clip', name: 'DRAFT', tilt: -0.03 },
  e_redline: { line: 'REDLINE IS FAST', anchor: { x: 9, y: -26 }, scale: 0.78, mount: 'clip', name: 'REDLINE', tilt: 0.1 },
  e_stapler: { line: 'STAPLER IS ARMED', anchor: { x: -1, y: 27 }, scale: 0.7, mount: 'clip', name: 'STAPLER', tilt: -0.05 },
  // the hub: Noor's own badge, hung on the coat stand (badge.ts)
  h_badge: { line: 'NOOR IS ACTIVE', anchor: { x: 0, y: 0 }, scale: 0.95, mount: 'lanyard', name: 'NOOR', tilt: -0.05 },
  a_dez: { line: 'DEZ IS ASLEEP', anchor: { x: 0, y: 0 }, scale: 1.35, mount: 'lanyard', name: 'DEZ', tilt: -0.05 },
};

export type CardState = 'hidden' | 'open' | 'still' | 'ready';
export const CARD_W = 62, CARD_H = 42;
const SS = 4;          // the face is drawn at 4x and shown at 1x
const PAD = 7;         // room for the thickness edge, contact shadow and clip
const INK = 'rgb(18,22,32)', TEAL = 'rgb(0,60,72)', TEAL_EDGE = 'rgb(0,38,48)', RED = 'rgb(196,64,56)', GREY = 'rgb(112,110,106)';
const FONT = '"Barlow Condensed", "Arial Narrow", sans-serif';
const ROWS = [{ top: 8, base: 16.5 }, { top: 19, base: 27.5 }];
const INNER_L = 4, INNER_R = CARD_W - 4;

type Box = { x: number; y: number; w: number; h: number; row: number; base: number };

/** Split a line into two rows, balanced by length (ties keep the longer first row). */
export function cardRows(words: string[]): string[][] {
  if (words.length < 2) return [words.slice(), []];
  let best = 1, bestScore = Infinity;
  for (let k = 1; k < words.length; k++) {
    const a = words.slice(0, k).join(' ').length, b = words.slice(k).join(' ').length;
    const score = Math.max(a, b) * 10 + (a < b ? 1 : 0);
    if (score < bestScore) { bestScore = score; best = k; }
  }
  return [words.slice(0, best), words.slice(best)];
}

export class StaffCard {
  readonly root: Phaser.GameObjects.Container;
  readonly rec: StaffRecord;
  private img: Phaser.GameObjects.Image;
  private tex: Phaser.Textures.CanvasTexture;
  readonly scene: Phaser.Scene;
  state: CardState = 'hidden';
  words: string[] = [];
  sel = -1;
  awake = true;
  /** index of a word being re-printed and the print-head progress (1 = done) */
  fresh = -1;
  wipe = 1;
  /** the words currently drawn as letters on the face ('' while hidden) */
  printed = '';
  lean = 0;
  /** a slot whose word was taken out (drawn as a dashed gap), -1 for none */
  blank = -1;
  /** 0..1 strength of the open-line glow while state is 'ready' */
  glow = 1;
  /** 1 -> 0 over 200 ms after the selection moves: the new word's block flashes bright so every step is seen */
  selFlash = 0;
  /** the word index actually drawn reverse-printed on the face last draw (-1 none), and how many times the selection has moved */
  drawnSel = -1;
  selMoves = 0;
  private boxes: Box[] = [];

  constructor(scene: Phaser.Scene, parent: Phaser.GameObjects.Container, rec: StaffRecord, key: string) {
    this.scene = scene; this.rec = rec;
    if (rec.mount !== 'clip' && rec.mount !== 'lanyard') console.warn(`staffCard: mount '${rec.mount}' not built yet, using clip`);
    const tw = (CARD_W + PAD * 2) * SS, th = (CARD_H + PAD * 2) * SS;
    if (scene.textures.exists(key)) scene.textures.remove(key);
    this.tex = scene.textures.createCanvas(key, tw, th)!;
    this.root = scene.add.container(rec.anchor.x, rec.anchor.y);
    // the anchor is the card's bottom-centre for both mounts (a lanyard card hangs from its top clip, so the
    // wearer places the anchor CARD_H below the strap point)
    this.img = scene.add.image(0, 0, key)
      .setOrigin((PAD + CARD_W / 2) / (CARD_W + PAD * 2), (PAD + CARD_H) / (CARD_H + PAD * 2))
      .setScale(rec.scale / SS);
    this.root.add(this.img);
    parent.add(this.root);
    this.words = rec.line.split(' ');
    this.setLean(0);
    this.draw();
  }

  /** The rig leans about its feet: the card goes with it (position and angle). */
  setLean(a: number) {
    this.lean = a;
    const { x, y } = this.rec.anchor;
    this.root.setPosition(x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a));
    this.root.setRotation((this.rec.tilt ?? 0) + a);
  }

  setAwake(on: boolean) { if (on !== this.awake) { this.awake = on; this.draw(); } }

  /** Show the card for a line. state 'hidden' prints bars only. A slot word that changed is re-printed with a wipe. */
  show(words: string[], state: CardState) {
    const prev = this.words, prevState = this.state;
    this.words = words.slice();
    this.state = state;
    if (state !== 'open') this.sel = -1;
    this.scene.tweens.killTweensOf(this); this.selFlash = 0;
    if (state === 'still' && prevState !== 'still') {
      const i = words.findIndex((w, k) => prev[k] !== undefined && prev[k] !== w);
      this.fresh = i >= 0 ? i : words.length - 1;
      this.wipe = 0;
      this.scene.tweens.add({ targets: this, wipe: 1, duration: 260, ease: 'Sine.easeInOut', onUpdate: () => this.draw(), onComplete: () => this.draw() });
    } else if (state !== 'still') { this.fresh = -1; this.wipe = 1; }
    this.draw();
  }

  setSel(i: number) {
    const n = this.state === 'open' ? i : -1;
    if (n === this.sel) return;
    const moved = n >= 0 && this.sel >= 0;
    this.sel = n;
    if (n >= 0) this.selMoves++;
    this.selFlash = n >= 0 ? 1 : 0;
    this.draw();   // the highlight moves in this very frame
    if (n >= 0) {
      this.scene.tweens.killTweensOf(this);
      this.scene.tweens.add({ targets: this, selFlash: 0, duration: moved ? 220 : 320, ease: 'Quad.easeOut', onUpdate: () => this.draw(), onComplete: () => { this.selFlash = 0; this.draw(); } });
    }
  }

  /** Test probe: is word i drawn with the selection block and its cyan underline bar right now? Reads the face canvas. */
  probe(i: number): { block: boolean; underline: boolean } {
    const b = this.boxes[i]; if (!b) return { block: false, underline: false };
    const c = this.tex.getContext(), s = SS, ox = PAD * s, oy = PAD * s;
    const at = (cx: number, cy: number) => { const d = c.getImageData(Math.round(ox + cx * s), Math.round(oy + cy * s), 1, 1).data; return d; };
    let ul = 0, n = 0;
    for (let k = 1; k <= 6; k++) { const d = at(b.x + (b.w * k) / 7, b.base + 1.85); n++; if (d[1] > 150 && d[2] > 150 && d[0] < 170 && d[1] - d[0] > 40) ul++; }
    const d0 = at(b.x - 0.9, b.base - 3);
    // the block is near-black; for the first ~0.3 s a cyan flash sits on it instead (still a clear highlight)
    const dark = d0[0] < 40 && d0[1] < 44 && d0[2] < 56, flash = d0[1] - d0[0] > 25 && d0[2] - d0[0] > 25;   // any dark-to-cyan blend while the flash fades
    return { block: (dark || flash) && d0[3] > 200, underline: ul >= 4 };
  }

  setBlank(i: number) { if (i !== this.blank) { this.blank = i; this.draw(); } }

  /** the open-line sign's pulse (only redraws on a visible change) */
  setGlow(g: number) { const q = Math.round(g * 12) / 12; if (q !== this.glow) { this.glow = q; if (this.state === 'ready') this.draw(); } }

  /** World box (centre, size) of word i on the card face. */
  wordBox(i: number): { x: number; y: number; w: number; h: number } | null {
    const b = this.boxes[i]; if (!b) return null;
    const s = this.rec.scale;
    const m = this.root.getWorldTransformMatrix();
    const p = m.transformPoint((b.x + b.w / 2 - CARD_W / 2) * s, (b.y + b.h / 2 - CARD_H) * s);
    return { x: p.x, y: p.y, w: b.w * s, h: b.h * s };
  }

  /** Where the Caret stands while word i is selected: just past the card's right edge, on that word's row. */
  caretSpot(i: number, footDrop = 33): { x: number; y: number } | null {
    const b = this.boxes[i]; if (!b) return null;
    const s = this.rec.scale;
    const m = this.root.getWorldTransformMatrix();
    const p = m.transformPoint((CARD_W / 2 + 11) * s, (b.y + b.h / 2 - CARD_H) * s + footDrop);
    return { x: p.x, y: p.y };
  }

  /** Right edge of the card in world space (for floor text etc.). */
  edge(): { x: number; y: number } {
    const p = this.root.getWorldTransformMatrix().transformPoint((CARD_W / 2) * this.rec.scale, -CARD_H / 2 * this.rec.scale);
    return { x: p.x, y: p.y };
  }

  /** World-space bounding box of the card (corners through the rig transform), padded: UI keep-out. */
  bounds(pad = 6): { x0: number; y0: number; x1: number; y1: number } {
    const m = this.root.getWorldTransformMatrix(), s = this.rec.scale;
    const pts = [[-CARD_W / 2, -CARD_H], [CARD_W / 2, -CARD_H], [-CARD_W / 2, 6], [CARD_W / 2, 6]].map(([x, y]) => m.transformPoint(x * s, y * s));
    return { x0: Math.min(...pts.map(p => p.x)) - pad, y0: Math.min(...pts.map(p => p.y)) - pad, x1: Math.max(...pts.map(p => p.x)) + pad, y1: Math.max(...pts.map(p => p.y)) + pad };
  }

  /** A copy of the card for a dash afterimage: same face texture, placed where the card sits in the rig (rig-local). */
  ghostImage(scene: Phaser.Scene): Phaser.GameObjects.Image {
    const im = scene.add.image(this.root.x, this.root.y, this.tex.key).setOrigin(this.img.originX, this.img.originY).setScale(this.img.scaleX).setRotation(this.root.rotation);
    return im;
  }

  testState() {
    return {
      state: this.state, printed: this.printed, sel: this.sel, blank: this.blank, blankWord: this.blank >= 0 ? this.words[this.blank] ?? null : null, selWord: this.sel >= 0 ? this.words[this.sel] ?? null : null,
      rows: cardRows(this.words).map(r => r.join(' ')), fresh: this.fresh >= 0 ? this.words[this.fresh] : null, wipe: this.wipe,
      drawnSel: this.drawnSel, selMoves: this.selMoves, selFlash: this.selFlash, probes: this.boxes.map((_, i) => this.probe(i)), rot: this.root.rotation, lean: this.lean, parented: !!this.root.parentContainer, visible: this.root.visible && this.img.visible,
      awake: this.awake, font: FONT,
    };
  }

  // ---------------------------------------------------------------- drawing
  private drawBase() {
    const c = this.tex.getContext();
    const s = SS, ox = PAD * s, oy = PAD * s, W = CARD_W * s, H = CARD_H * s;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, this.tex.width, this.tex.height);
    const rr = (x: number, y: number, w: number, h: number, r: number) => { c.beginPath(); c.roundRect(x, y, w, h, r); };
    // contact shadow + card thickness
    c.save(); c.filter = `blur(${2.2 * s}px)`; c.fillStyle = 'rgba(2,4,8,0.5)'; rr(ox + 1 * s, oy + 2.5 * s, W, H, 2 * s); c.fill(); c.restore();
    c.fillStyle = 'rgb(46,52,60)'; rr(ox + 0.5 * s, oy + 1 * s, W, H, 2 * s); c.fill();
    // face: PVC card in the corridor's light, matched to the paper body it is clipped to (sampled from
    // sentinel.png): the warm lamp keys it from the right like the body's lit faces, the cool fill from the
    // left matches its shaded faces, and the lower edge falls off toward the shadowed chest. A little
    // dimmer once the guard is stopped.
    const base = this.awake ? [146, 141, 133] : [132, 129, 124];
    const col = (k: number) => `rgb(${Math.round(base[0] * k)},${Math.round(base[1] * k)},${Math.round(base[2] * k)})`;
    const g = c.createLinearGradient(ox, 0, ox + W, 0);
    g.addColorStop(0, 'rgb(118,122,124)'); g.addColorStop(0.35, col(0.98)); g.addColorStop(0.75, col(1.06)); g.addColorStop(1, this.awake ? 'rgb(170,156,136)' : 'rgb(152,142,128)');
    c.fillStyle = g; rr(ox, oy, W, H, 2 * s); c.fill();
    const fall = c.createLinearGradient(0, oy, 0, oy + H);
    fall.addColorStop(0, 'rgba(255,248,236,0.07)'); fall.addColorStop(0.45, 'rgba(0,0,0,0)'); fall.addColorStop(1, 'rgba(8,10,16,0.16)');
    c.fillStyle = fall; rr(ox, oy, W, H, 2 * s); c.fill();
    c.save(); rr(ox, oy, W, H, 2 * s); c.clip();
    // magstripe and top lip
    c.fillStyle = 'rgb(34,38,48)'; c.fillRect(ox, oy + 2.5 * s, W, 3.25 * s);
    c.fillStyle = 'rgba(185,210,220,0.5)'; c.fillRect(ox + 2 * s, oy + 0.4 * s, W - 4 * s, 0.45 * s);
    // layout
    const rows = cardRows(this.words);
    this.boxes = []; this.drawnSel = -1;
    const paper = col(1.0);
    let wi = 0;
    const printed: string[] = [];
    rows.forEach((row, ri) => {
      if (!row.length) return;
      const R = ROWS[ri];
      let cap = R.base - R.top;
      const measure = (cp: number) => {
        c.font = `800 ${(cp / 0.70) * s}px ${FONT}`;
        try { (c as unknown as { letterSpacing: string }).letterSpacing = `${0.2 * s}px`; } catch { /* */ }
        const ws = row.map(w => c.measureText(w).width);
        const sp = 0.42 * cp * s;
        return { ws, sp, total: ws.reduce((a, b) => a + b, 0) + sp * (row.length - 1) };
      };
      let m = measure(cap);
      while (m.total > (INNER_R - INNER_L) * s && cap > 5) { cap -= 0.25; m = measure(cap); }
      let x = ox + INNER_L * s;
      const baseY = oy + R.base * s;
      row.forEach((w, k) => {
        const idx = wi++;
        const bw = m.ws[k];
        this.boxes[idx] = { x: (x - ox) / s, y: R.base - cap - 1, w: bw / s, h: cap + 2.6, row: ri, base: R.base };
        const top = baseY - cap * s;
        if (idx === this.blank) {
          // taken out: a dashed gap the width of the word, on the baseline
          c.save(); c.strokeStyle = 'rgba(18,22,32,0.55)'; c.lineWidth = 0.6 * s; c.setLineDash([1.6 * s, 1.2 * s]);
          c.strokeRect(x - 0.8 * s, top - 0.6 * s, bw + 1.6 * s, cap * s + 1.8 * s); c.restore();
        } else if (this.state === 'hidden') {
          this.inkBar(c, x - 1.4 * s, top - 0.9 * s, bw + 2.8 * s, cap * s + 2.0 * s, idx);
        } else if (this.state === 'ready') {
          // the open-line sign: print readable under a thinned grey wash of the bars
          c.fillStyle = INK; c.fillText(w, x, baseY); this.qTail(c, w, x, baseY, cap * s, INK); printed.push(w);
          c.save(); c.globalAlpha = 0.16; this.inkBar(c, x - 1.4 * s, top - 0.9 * s, bw + 2.8 * s, cap * s + 2.0 * s, idx); c.restore();
          c.fillStyle = `rgba(96,236,242,${0.55 + 0.4 * this.glow})`; c.fillRect(x - 0.6 * s, baseY + 1.2 * s, bw + 1.2 * s, 0.9 * s);
        } else if (idx === this.sel) {
          // reverse print: a block of ink, the word knocked out to the card colour
          this.drawnSel = idx;
          const bx = x - 1.8 * s, bwid = bw + 3.6 * s, by = top - 1.6 * s, bh = cap * s + 3.4 * s;
          c.fillStyle = 'rgb(8,12,20)'; c.fillRect(bx, by, bwid, bh);
          if (this.selFlash > 0.02) { c.fillStyle = `rgba(110,236,244,${0.7 * this.selFlash})`; c.fillRect(bx, by, bwid, bh); }
          c.fillStyle = 'rgba(255,255,255,0.07)'; c.fillRect(bx, by, bwid, 0.6 * s);
          c.fillStyle = this.selFlash > 0.4 ? 'rgb(10,14,22)' : paper; c.fillText(w, x, baseY); this.qTail(c, w, x, baseY, cap * s, this.selFlash > 0.4 ? 'rgb(10,14,22)' : paper); printed.push(w);
          // the caret bar: a bright cyan underline under the selected word, with a short tick at each end
          c.fillStyle = 'rgb(86,232,238)'; c.fillRect(bx, baseY + 1.0 * s, bwid, 1.3 * s);
          c.fillRect(bx, by - 0.2 * s, 0.9 * s, 1.5 * s); c.fillRect(bx + bwid - 0.9 * s, by - 0.2 * s, 0.9 * s, 1.5 * s);
        } else if (idx === this.fresh) {
          // fresh re-print in teal, revealed by a short wipe with a print-head line
          const reveal = bw * this.wipe;
          c.save(); c.beginPath(); c.rect(x - 1 * s, top - 2 * s, reveal + 1 * s, cap * s + 5 * s); c.clip();
          // a heavier print than the black words: a dark teal edge thickens every stroke so it holds at 1x
          c.strokeStyle = TEAL_EDGE; c.lineWidth = 0.55 * s; c.lineJoin = 'round'; c.strokeText(w, x, baseY);
          c.fillStyle = TEAL; c.fillText(w, x, baseY); this.qTail(c, w, x, baseY, cap * s, TEAL);
          c.fillStyle = TEAL_EDGE; c.fillRect(x, baseY + 1.1 * s, bw, 1.1 * s);
          c.restore();
          if (this.wipe < 1) { c.fillStyle = 'rgba(214,248,255,0.85)'; c.fillRect(x + reveal - 0.3 * s, top - 1.5 * s, 0.6 * s, cap * s + 3.5 * s); }
          printed.push(w);
        } else {
          const dim = this.state === 'open' && this.sel >= 0 ? 'rgba(18,22,32,0.5)' : INK;   // inside a line, the words you are not on step back
          c.fillStyle = dim; c.fillText(w, x, baseY); this.qTail(c, w, x, baseY, cap * s, dim); printed.push(w);
        }
        x += bw + m.sp;
      });
    });
    this.printed = this.state === 'hidden' ? '' : printed.join(' ');
    if (this.state === 'ready') { c.fillStyle = `rgba(150,238,248,${0.26 * this.glow})`; c.fillRect(ox, oy, W, H);
      // the magstripe lights cyan and reads OPEN (GB-6: a wider, brighter band with a dark edge and bigger print, so it reads at 1x)
      c.fillStyle = 'rgb(6,30,38)'; c.fillRect(ox, oy + 1.4 * s, W, 6.8 * s);
      c.fillStyle = `rgba(110,240,246,${0.88 + 0.12 * this.glow})`; c.fillRect(ox, oy + 1.9 * s, W, 5.8 * s);
      c.fillStyle = `rgba(230,255,255,${0.35 + 0.35 * this.glow})`; c.fillRect(ox, oy + 1.9 * s, W, 0.7 * s);
      c.font = `800 ${(4.4 / 0.70) * s}px ${FONT}`; try { (c as unknown as { letterSpacing: string }).letterSpacing = `${0.9 * s}px`; } catch { /* */ }
      const ow = c.measureText('OPEN').width;
      c.fillStyle = 'rgb(2,22,30)'; c.fillText('OPEN', ox + W / 2 - ow / 2, oy + 6.9 * s); try { (c as unknown as { letterSpacing: string }).letterSpacing = '0px'; } catch { /* */ } }
    // footer: name and a staff-record barcode
    c.font = `800 ${(5.9 / 0.70) * s}px ${FONT}`;
    c.fillStyle = this.awake ? RED : GREY; c.fillText(this.rec.name, ox + INNER_L * s, oy + 38 * s);
    c.fillRect(ox + INNER_L * s, oy + 39.4 * s, Math.min(25, 4 + this.rec.name.length * 3.3) * s, 0.8 * s);   // the red rule under the name
    c.fillStyle = 'rgba(14,18,26,0.92)';
    let bx = ox + (CARD_W - 4 - 19) * s; let seed = 7;
    const rnd = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
    while (bx < ox + (CARD_W - 4) * s) {
      const w = [1, 1, 2, 3][Math.floor(rnd() * 4)] * 0.45 * s;
      c.fillRect(bx, oy + 32.2 * s, w, 6.2 * s); bx += w + [1, 2][Math.floor(rnd() * 2)] * 0.35 * s;
    }
    // sheen + the corridor's light: cool fill from the left, the warm lamp on the right edge
    const sh = c.createLinearGradient(ox, oy, ox + W * 0.8, oy + H);
    sh.addColorStop(0, 'rgba(235,245,255,0)'); sh.addColorStop(0.40, 'rgba(235,245,255,0)'); sh.addColorStop(0.49, 'rgba(235,245,255,0.13)'); sh.addColorStop(0.58, 'rgba(235,245,255,0)'); sh.addColorStop(1, 'rgba(235,245,255,0)');
    c.fillStyle = sh; c.fillRect(ox, oy, W, H);
    const wr = c.createLinearGradient(ox + W * 0.82, 0, ox + W, 0); wr.addColorStop(0, 'rgba(246,198,132,0)'); wr.addColorStop(1, 'rgba(246,198,132,0.14)');
    c.fillStyle = wr; c.fillRect(ox, oy, W, H);
    const cl = c.createLinearGradient(ox, 0, ox + W * 0.2, 0); cl.addColorStop(0, 'rgba(60,120,140,0.12)'); cl.addColorStop(1, 'rgba(60,120,140,0)');
    c.fillStyle = cl; c.fillRect(ox, oy, W, H);
    // the clip shades the face just above it (contact occlusion, as the body's plates shade each other)
    const ao = c.createRadialGradient(ox + W / 2, oy + H, 0, ox + W / 2, oy + H, 10 * s);
    ao.addColorStop(0, 'rgba(6,8,12,0.28)'); ao.addColorStop(1, 'rgba(6,8,12,0)');
    c.fillStyle = ao; c.fillRect(ox, oy, W, H);
    c.restore();
    // lit right edge, shaded left edge: the card's own thickness picks up the lamp like the body's plate edges
    c.fillStyle = 'rgba(248,214,160,0.55)'; c.fillRect(ox + W - 0.7 * s, oy + 2 * s, 0.7 * s, H - 4 * s);
    c.fillStyle = 'rgba(10,14,20,0.35)'; c.fillRect(ox, oy + 2 * s, 0.6 * s, H - 4 * s);
    // open-line sign: a pale cyan edge, brighter on the pulse
    if (this.state === 'ready') {
      c.save(); c.shadowColor = `rgba(150,236,250,${0.9 * this.glow})`; c.shadowBlur = 13 * s;
      c.strokeStyle = `rgba(206,250,254,${0.75 + 0.25 * this.glow})`; c.lineWidth = 2.2 * s; rr(ox - 0.6 * s, oy - 0.6 * s, W + 1.2 * s, H + 1.2 * s, 2.4 * s); c.stroke(); c.restore();
    }
    if (this.rec.mount === 'lanyard') {
      // lanyard mount: a slot punched at the top and a small metal clip through it (the straps are the wearer's)
      const lx = ox + (CARD_W / 2) * s, ly = oy - 2.4 * s;
      c.fillStyle = 'rgb(20,24,30)'; rr(lx - 3.2 * s, oy + 0.9 * s, 6.4 * s, 1.3 * s, 0.6 * s); c.fill();
      c.fillStyle = 'rgb(96,112,122)'; rr(lx - 2.2 * s, ly, 4.4 * s, 4.2 * s, 1.0 * s); c.fill();
      c.fillStyle = 'rgb(160,176,184)'; c.fillRect(lx - 1.6 * s, ly + 0.5 * s, 3.2 * s, 0.5 * s);
      this.tex.refresh();
      return;
    }
    // the mount: a small bulldog clip where the pole enters the card
    const cx = ox + (CARD_W / 2) * s, cy = oy + (CARD_H - 2) * s;
    c.fillStyle = 'rgb(40,46,54)'; rr(cx - 4.5 * s, cy, 9 * s, 5.5 * s, 0.8 * s); c.fill();
    c.fillStyle = 'rgb(120,138,148)'; c.fillRect(cx - 4 * s, cy + 0.4 * s, 8 * s, 0.7 * s);
    c.fillStyle = 'rgb(12,14,18)'; c.fillRect(cx - 0.6 * s, cy + 2 * s, 1.2 * s, 3 * s);
    c.fillStyle = 'rgb(22,26,32)'; c.fillRect(cx - 4 * s, cy + 4.6 * s, 8 * s, 0.6 * s);
    this.tex.refresh();
  }


  // ---------------------------------------------------------------- l33 card marks
  // Combo hits scratch the print off the card; Revoke makes the card fault (a cyan flash across the face);
  // backspace wipes a pale eraser band over the print; paste throws a duplicate sheet edge; Fern's root is a sticky note.
  scratches: { pts: number[][]; w: number }[] = [];
  /** 1 -> 0 transient mark strength, and which mark it is */
  fx = 0;
  fxKind: 'fault' | 'erase' | 'copy' | 'access' | 'punch' = 'fault';
  /** combo-preview: the finisher punches a clean slot through the card (centre, card units) and the record goes void */
  holes: { x: number; y: number; w: number; h: number }[] = [];
  /** combo-preview: the finisher window is open: a thin pale edge round the card */
  cue = false; private cueA = 1; private cueTw?: Phaser.Tweens.Tween;
  /** -1 no sticky note; 0..1 the slap (note comes in over the face) */
  sticky = -1;
  private fxTw?: Phaser.Tweens.Tween;
  private draw() { this.drawBase(); this.overlay(); }
  redraw() { this.draw(); }
  /** Print scratches from combo hit 1, 2 or 3 (the third is the heavy one). At most 12 strokes per card. */
  addScratch(hit: number) {
    if (this.scratches.length >= 12) return;
    let seed = 91 + hit * 53 + this.scratches.length * 7;
    const rnd = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
    // l33d: one stroke for hits 1 and 2, two for the heavy third (4 in a full chain): a slotted card must still read as a card
    const lines: number[][][] = hit <= 1 ? [[[5, 5], [31, 21]]]
      : hit === 2 ? [[[57, 9], [32, 24]]]
      : [[[3, 11], [59, 18]], [[5, 27], [58, 13]]];
    for (const [a, b] of lines) {
      const n = 6, pts: number[][] = [];
      for (let i = 0; i <= n; i++) { const u = i / n; pts.push([a[0] + (b[0] - a[0]) * u + (rnd() - 0.5) * 1.6, a[1] + (b[1] - a[1]) * u + (rnd() - 0.5) * 1.6]); }
      this.scratches.push({ pts, w: hit >= 3 ? 2.5 : 1.8 });
    }
    this.draw();
  }
  /** Finisher window cue on/off: a pale rectangular edge, breathing, while the next J punches the card. */
  setCue(on: boolean) {
    if (on === this.cue) return; this.cue = on; this.cueTw?.stop(); this.cueTw = undefined;
    if (on) { const o = { k: 0 }; this.cueTw = this.scene.tweens.add({ targets: o, k: 1, duration: 170, yoyo: true, repeat: -1, ease: 'Sine.easeInOut', onUpdate: () => { this.cueA = 0.55 + 0.45 * o.k; this.draw(); } }); }
    this.draw();
  }
  /** The finisher lands: a slot is punched clean through the card, it kicks back on its mount and the record dims (void). */
  punch() {
    if (this.holes.length < 2) this.holes.push(this.holes.length === 0 ? { x: 38.5, y: 31, w: 20, h: 7 } : { x: 25, y: 32.5, w: 11, h: 4.5 });
    this.setCue(false); this.pulse('punch', 190);
    const r0 = this.root.rotation, k = (this.holes.length % 2 ? 1 : -1) * 0.16;
    this.scene.tweens.add({ targets: this.root, rotation: { from: r0 + k, to: r0 }, duration: 320, ease: 'Elastic.easeOut' });
  }
  /** World centre of the slot (for the paper chips). */
  holeWorld(): { x: number; y: number } {
    const h = this.holes[this.holes.length - 1] ?? { x: 31, y: 16, w: 0, h: 0 }, s = this.rec.scale;
    const p = this.root.getWorldTransformMatrix().transformPoint((h.x + h.w / 2 - CARD_W / 2) * s, (h.y + h.h / 2 - CARD_H) * s);
    return { x: p.x, y: p.y };
  }
  /** A short transient mark: 'fault' (Revoke), 'erase' (backspace) or 'copy' (paste). */
  pulse(kind: 'fault' | 'erase' | 'copy' | 'access' | 'punch', ms = 260) {
    this.fxKind = kind; this.fx = 1; this.fxTw?.stop();
    const o = { k: 1 };
    this.fxTw = this.scene.tweens.add({ targets: o, k: 0, duration: ms, ease: 'Linear', onUpdate: () => { this.fx = o.k; this.draw(); }, onComplete: () => { this.fx = 0; this.draw(); } });
    this.draw();
  }
  /** Fern's root: a sticky note slapped onto the card (on) or peeled off (off). */
  setSticky(on: boolean) {
    if (!on) { if (this.sticky >= 0) { this.sticky = -1; this.draw(); } return; }
    if (this.sticky >= 0) return;
    this.sticky = 0; const o = { k: 0 };
    this.scene.tweens.add({ targets: o, k: 1, duration: 150, ease: 'Back.easeOut', onUpdate: () => { if (this.sticky >= 0) { this.sticky = o.k; this.draw(); } }, onComplete: () => { if (this.sticky >= 0) { this.sticky = 1; this.draw(); } } });
    this.draw();
  }
  private overlay() {
    if (!this.scratches.length && this.fx <= 0.01 && this.sticky < 0 && !this.holes.length && !this.cue) return;
    const c = this.tex.getContext(), s = SS, ox = PAD * s, oy = PAD * s, W = CARD_W * s, H = CARD_H * s;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.save(); c.beginPath(); c.roundRect(ox, oy, W, H, 2 * s); c.clip();
    const g = c.createLinearGradient(ox, 0, ox + W, 0);
    const k = this.awake ? 1 : 0.9;
    g.addColorStop(0, `rgb(${Math.round(126 * k)},${Math.round(130 * k)},${Math.round(131 * k)})`); g.addColorStop(0.5, `rgb(${Math.round(156 * k)},${Math.round(151 * k)},${Math.round(143 * k)})`); g.addColorStop(1, `rgb(${Math.round(176 * k)},${Math.round(162 * k)},${Math.round(142 * k)})`);
    const slotted = this.holes.length > 0;   // once the slot is punched the old scratches fall back: thinner, fainter, no bright lip
    for (const sc of this.scratches) {
      c.save(); if (slotted) c.globalAlpha = 0.38;
      const path = (dx: number, dy: number) => { c.beginPath(); sc.pts.forEach((p, i) => { const X = ox + (p[0] + dx) * s, Y = oy + (p[1] + dy) * s; if (i) c.lineTo(X, Y); else c.moveTo(X, Y); }); };
      c.lineCap = 'round'; c.lineJoin = 'round';
      // a scored groove: the print is scraped to bare card, a dark cut runs down the middle, a pale lip catches the light
      const sw = slotted ? sc.w * 0.6 : sc.w;
      path(0, 0); c.strokeStyle = g; c.lineWidth = (sw + 1.0) * s; c.stroke();
      path(0.15, 0.2); c.strokeStyle = 'rgba(8,10,16,0.96)'; c.lineWidth = (sw * 0.8 + 0.3) * s; c.stroke();
      if (!slotted) { path(0.9, -0.95); c.strokeStyle = 'rgba(252,248,236,0.95)'; c.lineWidth = 0.6 * s; c.stroke(); }
      c.restore();
    }
    if (!this.awake && this.scratches.length) { c.fillStyle = 'rgba(34,38,46,0.3)'; c.fillRect(ox, oy, W, H); }
    if (this.fx > 0.01) {
      const f = this.fx;
      if (this.fxKind === 'fault') {
        c.fillStyle = `rgba(196,248,255,${0.38 * f})`; c.fillRect(ox, oy, W, H);
        c.fillStyle = `rgba(244,255,255,${0.9 * f})`; c.fillRect(ox + W - 1.4 * s, oy, 1.4 * s, H); c.fillRect(ox, oy, W, 1.0 * s);
        c.fillStyle = `rgba(240,255,255,${0.7 * f})`; c.fillRect(ox, oy + 12.5 * s, W, 0.5 * s); c.fillRect(ox + 9 * s, oy + 23 * s, W - 14 * s, 0.4 * s);
      } else if (this.fxKind === 'erase') {
        const bx = ox + W * f - 8 * s;   // the eraser band runs right to left
        const eg = c.createLinearGradient(bx, 0, bx + 16 * s, 0); eg.addColorStop(0, 'rgba(238,232,218,0)'); eg.addColorStop(0.35, 'rgba(238,232,218,0.95)'); eg.addColorStop(1, 'rgba(238,232,218,0.95)');
        c.fillStyle = eg; c.fillRect(bx, oy + 5 * s, 16 * s, 25 * s);
      } else if (this.fxKind === 'punch') {   // the strike: a hard white pop over the face
        c.fillStyle = `rgba(255,255,255,${0.6 * f})`; c.fillRect(ox, oy, W, H);
      } else if (this.fxKind === 'access') {   // the dash: her badge taps the record, a hairline of light sweeps the magstripe
        // l33d: the read-out is easier to catch: a wider band that sweeps over the first 55 % and then STAYS lit (fading over the last 45 %),
        // with a square 'accepted' tick at the right end of the stripe
        const p = Math.min(1, (1 - f) / 0.55), ax = ox + W * p;
        const fa = Math.min(1, f / 0.45);
        c.fillStyle = `rgba(196,248,255,${0.2 * fa})`; c.fillRect(ox, oy, W, H);
        c.fillStyle = `rgba(104,238,248,${fa})`; c.fillRect(ox, oy + 1.8 * s, Math.max(0, ax - ox), 4.8 * s);   // the stripe reads out, left to right
        c.fillStyle = `rgba(250,255,255,${fa})`; c.fillRect(ax - 1.6 * s, oy + 1.2 * s, 2.2 * s, 6.0 * s);
        c.fillStyle = `rgba(190,250,255,${0.85 * fa})`; c.fillRect(ox + 2 * s, oy + 0.3 * s, Math.max(0, ax - ox - 2 * s), 0.8 * s);
        if (p >= 1) { c.fillStyle = `rgba(206,255,224,${fa})`; c.fillRect(ox + W - 6.5 * s, oy + 2.6 * s, 3.2 * s, 3.2 * s); }
      } else {
        c.fillStyle = `rgba(196,248,255,${0.22 * f})`; c.fillRect(ox, oy, W, H);
      }
    }
    if (this.holes.length) { c.fillStyle = 'rgba(30,34,42,0.2)'; c.fillRect(ox, oy, W, H); }   // a voided record is a little duller
    c.restore();
    for (const h of this.holes) {   // the punched slot: a dark rim, then clear through to whatever is behind the card
      c.fillStyle = 'rgba(6,8,12,0.9)'; c.fillRect(ox + (h.x - 1) * s, oy + (h.y - 1) * s, (h.w + 2) * s, (h.h + 2) * s);
      c.save(); c.globalCompositeOperation = 'destination-out'; c.fillStyle = '#000'; c.fillRect(ox + h.x * s, oy + h.y * s, h.w * s, h.h * s); c.restore();
      c.fillStyle = 'rgba(240,236,224,0.9)'; c.fillRect(ox + (h.x - 1) * s, oy + (h.y + h.h) * s, (h.w + 2) * s, 0.8 * s);   // the cut edge of the card catches the light
    }
    if (this.cue) { c.save(); c.strokeStyle = `rgba(206,250,254,${this.cueA})`; c.lineWidth = 1.4 * s; c.beginPath(); c.roundRect(ox - 0.9 * s, oy - 0.9 * s, W + 1.8 * s, H + 1.8 * s, 2.4 * s); c.stroke(); c.restore(); }
    if (this.fx > 0.01 && this.fxKind === 'copy') {   // paste: the edge of a second sheet lands over the card
      const f = this.fx, d = 3 * (1 - f) * s;
      c.save(); c.strokeStyle = `rgba(170,240,250,${0.85 * f})`; c.lineWidth = 1.1 * s; c.beginPath(); c.roundRect(ox + 2.2 * s - d, oy - 2.2 * s + d, W, H, 2 * s); c.stroke(); c.restore();
    }
    if (this.sticky >= 0) {   // Fern's root: a yellow sticky note slapped over the right half of the print
      const p = this.sticky, sc = 1 + 0.45 * (1 - Math.min(1, p)), cx = ox + 45 * s, cy = oy + 21 * s;
      c.save(); c.translate(cx, cy); c.rotate(0.07); c.scale(sc, sc);
      c.fillStyle = 'rgba(0,0,0,0.32)'; c.fillRect(-10 * s + 0.9 * s, -10 * s + 1.1 * s, 20 * s, 20 * s);
      c.fillStyle = 'rgb(242,220,106)'; c.fillRect(-10 * s, -10 * s, 20 * s, 20 * s);
      c.fillStyle = 'rgb(216,192,80)'; c.fillRect(-10 * s, 6 * s, 20 * s, 4 * s);
      c.fillStyle = 'rgba(255,246,190,0.55)'; c.fillRect(-10 * s, -10 * s, 20 * s, 1.3 * s);
      c.strokeStyle = 'rgba(106,90,40,0.6)'; c.lineWidth = 0.7 * s; c.beginPath(); c.moveTo(-6.5 * s, -4.5 * s); c.lineTo(5 * s, -4.5 * s); c.moveTo(-6.5 * s, 0); c.lineTo(3 * s, 0); c.stroke();
      c.restore();
    }
    this.tex.refresh();
  }

  /** At 1x Barlow's Q tail is about a pixel and reads as O: print it a little heavier. */
  private qTail(c: CanvasRenderingContext2D, w: string, x: number, baseY: number, capPx: number, fill: string) {
    for (let k = 0; k < w.length; k++) {
      if (w[k] !== 'Q') continue;
      const qx = x + (k ? c.measureText(w.slice(0, k)).width : 0), qw = c.measureText('Q').width;
      c.save(); c.strokeStyle = fill; c.lineCap = 'butt'; c.lineWidth = capPx * 0.19;
      c.beginPath(); c.moveTo(qx + qw * 0.50, baseY - capPx * 0.22); c.lineTo(qx + qw * 0.92, baseY + capPx * 0.20); c.stroke(); c.restore();
    }
  }

  /** A felt-marker pass over where a word would be: ragged ends, two strokes, no letters underneath. */
  private inkBar(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, idx: number) {
    let seed = 31 + idx * 17;
    const rnd = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
    const pass = (dy: number, hh: number, a: number) => {
      c.beginPath();
      const steps = 6;
      c.moveTo(x + rnd() * 2 * SS, y + dy);
      c.lineTo(x + w - rnd() * 2 * SS, y + dy + (rnd() - 0.5) * 0.6 * SS);
      for (let i = 1; i <= steps; i++) c.lineTo(x + w - rnd() * 1.6 * SS, y + dy + (hh * i) / steps);
      c.lineTo(x + rnd() * 1.6 * SS, y + dy + hh + (rnd() - 0.5) * 0.6 * SS);
      for (let i = steps - 1; i >= 1; i--) c.lineTo(x + rnd() * 1.8 * SS, y + dy + (hh * i) / steps);
      c.closePath();
      c.fillStyle = `rgba(14,15,18,${a})`; c.fill();
    };
    // l33d: on the small enemy cards two heavy passes fuse into one black smudge; use a single lighter pass there, and fade it once the slot is cut
    const small = this.rec.scale < 0.9, k = this.holes.length ? 0.45 : 1;
    if (small) pass(h * 0.12, h * 0.74, 0.7 * k);
    else { pass(0, h * 0.62, 0.95 * k); pass(h * 0.36, h * 0.64, 0.9 * k); }
    c.fillStyle = 'rgba(255,255,255,0.06)'; c.fillRect(x + 1.5 * SS, y + 0.6 * SS, w - 3 * SS, 0.5 * SS);
  }
}
