// Word system:
//   normal view = subtitle CAPTIONS (screenplay line about the nearest 1-2 objects, swappable words are chips).
//   GB-15: code vision (hold READ = teal wireframe plate + code lines) and its lens secrets are removed from every level.
import Phaser from 'phaser';
import tokens from './tokens.json';
import type { GameScene } from './game';
import type { Plate } from './plate';

const C = tokens.color;
const hex = (s: string) => parseInt(s.slice(1), 16);
export const BAR_Y = 626;                       // caption bar top (screen space, 1280x720)
const CAP_R = 210;                              // caption subjects: plates whose reach point is this close
const TYPE_CPS = 70;                            // typewriter speed
const D = 4100;                                 // caption depth (above world, under touch buttons 5000)
const DC = 2300;                                // code view depth (above world/fg, under HUD)
interface Chip { plate: Plate; r: Phaser.Geom.Rectangle; zone: Phaser.GameObjects.Zone; where: 'cap' | 'code'; t?: Phaser.GameObjects.Text }

export class WordUI {
  bar: Phaser.GameObjects.Graphics;
  heading: Phaser.GameObjects.Text;
  lineObjs: Phaser.GameObjects.GameObject[] = [];
  chips: Chip[] = [];
  segs: { t: Phaser.GameObjects.Text; from: number; full: string }[] = [];
  chipG: Phaser.GameObjects.Graphics;
  key = ''; typeC = 0; total = 0;
  override: { id: string; text: string; until: number } | null = null;
  force: { id: string; text: string } | null = null;   // test hook: render this exact line (caption wrap test)
  laid: { x0: number; x1: number; y: number; size: number }[] = [];
  subjects: Plate[] = [];
  hl: Phaser.GameObjects.Image[] = [];
  dragging: { plate: Plate; moved: boolean } | null = null;
  // code view
  held = 0; codeA = 0; codeOn = false;
  codeImg: Phaser.GameObjects.Image | null = null; codeBk: Phaser.GameObjects.Rectangle | null = null;
  ghost: Phaser.GameObjects.Sprite | null = null; codeG: Phaser.GameObjects.Graphics | null = null;
  codeObjs: Phaser.GameObjects.GameObject[] = []; codeKey = ''; noorLine: Phaser.GameObjects.Text | null = null;
  codeLines: { plate: Plate; objs: Phaser.GameObjects.Text[]; w: number }[] = [];
  // lens
  lensTex: Phaser.Textures.CanvasTexture | null = null; lensImg: Phaser.GameObjects.Image | null = null; lensRim: Phaser.GameObjects.Graphics | null = null;
  secretText: Phaser.GameObjects.Text | null = null; secret: Plate | null = null; revealT = 0; lensA = 0;
  lens = { x: 0, y: 0, r: 130 };

  quiet = false;   // art-v11 clarity office: no caption rows / chips / heading here (the Clarity layer owns the one line); no code vision
  pil!: Phaser.GameObjects.Graphics;
  constructor(private s: GameScene) {
    const sc = s;
    sc.input.dragDistanceThreshold = 8;
    this.bar = sc.add.graphics().setScrollFactor(0).setDepth(D).setVisible(false);   // GB-26: the bottom black strip is gone; the room fills the frame
    this.bar.fillStyle(0x02060a, 1).fillRect(0, BAR_Y, 1280, 720 - BAR_Y);
    this.bar.lineStyle(1, hex(C.faint), 0.55).lineBetween(420, BAR_Y + 4, 860, BAR_Y + 4);
    // World camera is full-width above the caption bar; only a hairline separates room from bar (no side pillars).
    const pil = this.pil = sc.add.graphics().setScrollFactor(0).setDepth(-100000);
    pil.lineStyle(1, hex(C.faint), 0.35).lineBetween(0, BAR_Y, 1280, BAR_Y);
    this.heading = sc.add.text(640, BAR_Y + 16, '', { fontFamily: 'JetBrains Mono', fontSize: '13px', fontStyle: 'bold', color: C.dim, letterSpacing: 2 } as Phaser.Types.GameObjects.Text.TextStyle).setOrigin(0.5).setScrollFactor(0).setDepth(D + 1);
    this.chipG = sc.add.graphics().setScrollFactor(0).setDepth(D + 1);
    for (let i = 0; i < 2; i++) this.hl.push(sc.add.image(0, 0, 'pool').setBlendMode(Phaser.BlendModes.ADD).setDepth(2050).setAlpha(0));
  }

  /** called from buildRoom after the plates exist */
  resetRoom() {
    const s = this.s; this.key = ''; this.codeKey = ''; this.override = null; this.secret = null; this.revealT = 0; this.held = 0; this.codeA = 0; this.codeOn = false; this.lensA = 0;
    this.clearLine(); this.clearCode();
    this.heading.setText(s.room.heading);
  }

  /** lore read / secret found: show its text as the caption for a moment */
  showLore(p: Plate, text: string) { this.override = { id: p.def.id, text, until: this.s.t + Math.max(4, text.length * 0.06) }; this.key = ''; }

  // ---------------- chips (shared by caption + code lines) ----------------
  private makeChip(plate: Plate, r: Phaser.Geom.Rectangle, where: 'cap' | 'code', world: boolean, t?: Phaser.GameObjects.Text) {
    const s = this.s;
    const z = s.add.zone(r.centerX, r.centerY, r.width + 10, r.height + 10).setDepth(where === 'cap' ? D + 3 : DC + 12).setInteractive({ draggable: true, useHandCursor: true });
    if (!world) z.setScrollFactor(0); else s.vs.add(z);
    z.on('pointerdown', (p: Phaser.Input.Pointer, _x: number, _y: number, ev: Phaser.Types.Input.EventData) => { ev?.stopPropagation(); s.ctl.uiPointer = p.id; this.dragging = { plate, moved: false }; });
    z.on('pointerup', () => { if (this.dragging && !this.dragging.moved) this.tap(plate); this.dragging = null; s.ctl.uiPointer = null; });
    z.on('dragstart', () => { if (!this.dragging) this.dragging = { plate, moved: true }; this.dragging.moved = true; if (s.hand?.from !== plate.def.id) { if (s.hand) s.hand = null; s.read(plate); } });
    z.on('drag', (p: Phaser.Input.Pointer) => { s.hud.hand.setPosition(p.x, p.y - 30); });
    z.on('dragend', (p: Phaser.Input.Pointer) => { s.ctl.uiPointer = null; this.dragging = null; this.dropAt(p.x, p.y); s.hud.hand.setPosition(640, BAR_Y - 32); });
    const c: Chip = { plate, r, zone: z, where, t }; this.chips.push(c); return c;
  }
  tap(plate: Plate) {
    const s = this.s; s.markTut('tapchip');
    if (this.quiet && s.clar) { s.clar.openPicker(plate.def.id); return; }   // clarity office: code-line words open the same attached picker
    if (s.hand && s.hand.from !== plate.def.id) { s.swap(s.hand.from, plate.def.id); return; }
    if (s.hand && s.hand.from === plate.def.id) { s.hand = null; plate.setOpts({ ...plate.opts, selected: false }); return; }
    s.read(plate);
  }
  /** drop the carried word at a screen point: caption chips, then code-line values, then the world object */
  dropAt(x: number, y: number) {
    const s = this.s; if (!s.hand) return false;
    const w = s.toWorld(x, y);   // caption chips live in screen space; code-line chips and objects in the (framed) world
    for (const c of this.chips) {
      if (c.plate.def.id === s.hand.from || !c.zone.active) continue;
      const r = new Phaser.Geom.Rectangle(c.r.x - 14, c.r.y - 14, c.r.width + 28, c.r.height + 28);
      if (c.where === 'cap' ? r.contains(x, y) : r.contains(w.x, w.y)) return s.swap(s.hand.from, c.plate.def.id);
    }
    return s.dropHand(w.x, w.y);
  }
  chipPositions() { return this.chips.filter(c => c.zone.active).map(c => ({ id: c.plate.def.id, word: c.plate.slotWord, where: c.where, x: c.r.centerX, y: c.r.centerY })); }

  // ---------------- caption ----------------
  private clearLine() {
    for (const o of this.lineObjs) o.destroy(); this.lineObjs = []; this.segs = [];
    for (const c of this.chips.filter(c => c.where === 'cap')) c.zone.destroy();
    this.chips = this.chips.filter(c => c.where !== 'cap'); this.chipG.clear();
  }
  private pickSubjects() {
    const s = this.s;
    const ps = s.plates.filter(p => p.visible && p.def.kind !== 'secret' && p.def.kind !== 'unlock' && Math.hypot(p.def.x - s.x, p.def.y - s.y) < CAP_R)
      .sort((a, b) => Math.hypot(a.def.x - s.x, a.def.y - s.y) - Math.hypot(b.def.x - s.x, b.def.y - s.y));
    return ps.slice(0, 2);
  }
  /** caption rows -> wrapped lines (global fix, art-v9): every part is split into word tokens and laid out greedily inside
   *  MAX_W; a row first tries one line (shrinking to 19px), then two lines (21 -> 16px). Two lines in total fit the bar, so a
   *  wrapped first row drops the second subject (or the quote). Never clips at the screen edges. */
  private buildLine() {
    const s = this.s; this.clearLine(); this.laid = [];
    const rows: { p: Plate; size: number; col: string; quote?: string }[] = [];
    const ov = this.override && this.override.until > s.t ? this.override : null;
    if (this.force) { const p = s.plateById(this.force.id); if (p) rows.push({ p, size: 23, col: C.inkBright, quote: this.force.text }); }
    else if (ov) { const p = s.plateById(ov.id); if (p) { rows.push({ p, size: 23, col: C.inkBright }); const norm = (t: string) => t.toLowerCase().replace(/[^a-z ]/g, '').trim(); if (ov.text && !norm(p.def.cap ?? '').includes(norm(ov.text))) rows.push({ p, size: 19, col: C.lamp, quote: ov.text }); } }
    else this.subjects.forEach((p, i) => rows.push({ p, size: i === 0 ? 23 : 19, col: i === 0 ? C.inkBright : C.dim }));
    const MAX_W = 1150;
    let from = 0, lineN = 0;
    for (const [ri, row] of rows.entries()) {
      if (lineN >= 2) break;
      const parts: { str: string; chip?: Plate; red?: boolean }[] = [];
      if (row.quote && !this.force) parts.push({ str: `\u201C${row.quote.charAt(0)}${row.quote.slice(1).toLowerCase()}\u201D` });
      else if (row.quote) parts.push({ str: row.quote });
      else { const c = row.p.caption(true); parts.push({ str: c.pre }); if (c.word) parts.push({ str: c.word, chip: c.chip ? row.p : undefined, red: c.red }); if (c.post) parts.push({ str: c.post }); }
      // tokens: words keep their trailing space; a chip is one token
      const toks: { str: string; chip?: Plate; red?: boolean }[] = [];
      for (const pt of parts) { if (pt.chip || pt.red) { toks.push(pt); continue; } for (const w of pt.str.match(/\S+\s*|\s+/g) ?? []) toks.push({ str: w }); }
      const mk = (size: number) => toks.map(tk => {
        const chip = !!tk.chip;
        const t = s.add.text(0, 0, tk.str, { fontFamily: chip ? 'JetBrains Mono' : 'IBM Plex Mono', fontSize: `${size}px`, fontStyle: chip ? 'bold' : size > 20 ? '500' : 'normal', color: tk.red ? C.faint : chip ? C.state : row.col }).setOrigin(0, 0.5).setScrollFactor(0).setDepth(D + 2);
        return { t, chip: tk.chip, pad: chip ? 8 : 0, w: t.width + (chip ? 16 : 0) };
      });
      const wrap = (ts: ReturnType<typeof mk>) => { const lines: (typeof ts)[] = [[]]; let w = 0; for (const q of ts) { const ww = q.w; if (w + ww > MAX_W && lines[lines.length - 1].length) { lines.push([]); w = 0; } lines[lines.length - 1].push(q); w += ww; } return lines; };
      const maxLines = Math.max(1, 2 - lineN);
      let size = row.size, ts = mk(size), lines = wrap(ts);
      while (lines.length > 1 && size > 19) { ts.forEach(q => q.t.destroy()); size -= 2; ts = mk(size); lines = wrap(ts); }
      if (lines.length > 1) { size = Math.min(row.size, 21); ts.forEach(q => q.t.destroy()); ts = mk(size); lines = wrap(ts); while (lines.length > maxLines && size > 15) { ts.forEach(q => q.t.destroy()); size -= 1; ts = mk(size); lines = wrap(ts); } }
      if (lines.length > maxLines) { for (const q of lines.slice(maxLines).flat()) q.t.destroy(); lines = lines.slice(0, maxLines); const lastL = lines[maxLines - 1], last = lastL[lastL.length - 1]; if (last) last.t.setText(last.t.text.trimEnd() + '\u2026'); }
      for (const ln of lines) {
        const y = BAR_Y + (lines.length === 2 || lineN === 1 ? (lineN === 0 ? 43 : 72) : ri === 0 ? 46 : 76);
        const tw = (q: typeof ln[number]) => q === ln[ln.length - 1] && !q.chip ? q.t.text.trimEnd().length / Math.max(1, q.t.text.length) * q.t.width : q.w;
        const W = ln.reduce((a, q) => a + tw(q), 0); let x = 640 - W / 2; const x0 = x;
        for (const q of ln) {
          this.lineObjs.push(q.t); q.t.setY(y);
          x += q.pad; q.t.setX(Math.round(x)); const w = q.t.width;
          this.segs.push({ t: q.t, from, full: q.t.text }); from += q.t.text.length; q.t.setText('');
          if (q.chip) this.makeChip(q.chip, new Phaser.Geom.Rectangle(x - 6, y - size * 0.72, w + 12, size * 1.44), 'cap', false, q.t);
          x += w + q.pad;
        }
        this.laid.push({ x0, x1: x0 + W, y, size }); lineN++;
      }
    }
    this.total = from; this.typeC = 0;
  }
  rowInfo() { return this.laid.map(l => ({ x0: Math.round(l.x0), x1: Math.round(l.x1), y: l.y, size: l.size })); }
  private drawChips() {
    const s = this.s; const g = this.chipG; g.clear();
    for (const c of this.chips) {
      if (c.where !== 'cap') continue;
      const held = s.hand?.from === c.plate.def.id; const near = s.hand && !held;
      const t = c.t; const shown = !!t && !!c.plate.slotWord && t.text.length === c.plate.slotWord.length;
      if (!shown) continue;
      if (held) { g.fillStyle(hex(C.cyan), 1).fillRoundedRect(c.r.x, c.r.y, c.r.width, c.r.height, 5); t!.setColor('#04121a'); }
      else { t!.setColor(near ? C.inkBright : C.state); g.fillStyle(0x0a2a2e, 0.9).fillRoundedRect(c.r.x, c.r.y, c.r.width, c.r.height, 5); g.lineStyle(near ? 2 : 1.5, near ? hex(C.cyan) : hex(C.state), near ? 0.6 + 0.4 * Math.sin(s.t * 8) : 0.7).strokeRoundedRect(c.r.x, c.r.y, c.r.width, c.r.height, 5); }
      // dotted underline = "this word can change"
      g.fillStyle(hex(held ? '#04121a' : C.state), 0.9); for (let dx = 6; dx < c.r.width - 6; dx += 7) g.fillRect(c.r.x + dx, c.r.bottom - 5, 3, 1.5);
    }
  }

  update(dt: number, _readHeld = false) {
    // Steal / Impact Lab: fully disable old word system (no READ, chips, captions)
    if (this.s.impactLab?.stealMode || this.s.impactLab?.on) {
      this.held = 0; this.codeOn = false;
      this.heading.setVisible(false); this.chipG.setVisible(false); this.pil.setVisible(false);
      this.bar.setVisible(false);
      return;
    }
    const s = this.s;
    const hide = s.busy && !!s.composer;
    const vis = !s.composer && !s.paused;
    this.bar.setVisible(false); this.heading.setVisible(false); this.chipG.setVisible(vis && !this.quiet); this.pil.setVisible(false);   // GB-26: no bottom black strip, no INT. caption
    if (this.quiet) {
      if (this.key !== 'quiet') { this.key = 'quiet'; this.clearLine(); }
      for (const p of s.plates) p.setFocus(false);
      this.hl.forEach(im => im.setAlpha(0));
      this.chipG.setVisible(false); this.drawChips();
      for (const p of s.plates) p.glowT = Math.max(0, p.glowT - dt);
      return;
    }
    // subjects + highlight
    this.subjects = this.pickSubjects();
    if (this.override) { const p = s.plateById(this.override.id); if (!p || this.override.until < s.t || Math.hypot(p.def.x - s.x, p.def.y - s.y) > CAP_R + 40) this.override = null; }
    for (const p of s.plates) p.setFocus(this.subjects[0] === p || (s.hand?.from !== p.def.id && this.subjects.includes(p) && p.def.slot >= 0 && !!s.hand));
    const ov = this.override && this.override.until > s.t ? this.override.id + this.override.text : '';
    const key = vis ? `${this.force ? 'F' + this.force.text : ''}${ov}|${this.subjects.map(p => p.def.id + ':' + p.words.join(' ') + ':' + p.visible).join(',')}` : 'hidden';
    if (key !== this.key) { this.key = key; if (vis) this.buildLine(); else this.clearLine(); }
    for (const o of this.lineObjs) (o as Phaser.GameObjects.Text).setVisible(vis && !hide);
    if (this.typeC < this.total) {
      this.typeC = Math.min(this.total, this.typeC + TYPE_CPS * dt);
      const c = Math.floor(this.typeC);
      for (const q of this.segs) q.t.setText(q.full.slice(0, Math.max(0, c - q.from)));
    }
    this.drawChips();
    this.hl.forEach((im, i) => {
      const p = this.subjects[i];
      if (!p) { im.setAlpha(Math.max(0, im.alpha - dt * 4)); return; }
      const col = p.glowT > 0 ? p.glowCol : p.def.slot >= 0 ? C.state : C.lamp;
      im.setPosition(p.container.x, p.container.y).setTint(hex(col)).setScale(i === 0 ? 1.05 : 0.8, i === 0 ? 0.8 : 0.6)
        .setAlpha((i === 0 ? 0.22 : 0.1) + (p.glowT > 0 ? 0.3 : 0) + 0.05 * Math.sin(s.t * 3));
    });
    for (const p of s.plates) p.glowT = Math.max(0, p.glowT - dt);
  }

  // ---------------- code vision (removed, GB-15) ----------------
  /** Code vision is gone from every level: nothing swaps the room to a wireframe plate, draws code lines or opens the lens. */
  clearCode() {
    for (const o of this.codeObjs) o.destroy(); this.codeObjs = []; this.codeLines = [];
    for (const c of this.chips.filter(c => c.where === 'code')) c.zone.destroy();
    this.chips = this.chips.filter(c => c.where !== 'code');
  }

  secretsFound() { return this.s.save.tutorials.filter(t => t.startsWith('secret:')).map(t => t.slice(7)); }
}
