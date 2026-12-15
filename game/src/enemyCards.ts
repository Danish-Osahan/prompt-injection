// l33: every enemy is a staff record and wears a small ID card; Noor's badge still has write access, so
// hold-J is Revoke: a short circuit that runs out of the enemy's OWN card. Combo hits scratch the print off the card.
// No label text over enemies, no circles or rings (the trace is square-cornered, like a circuit board).
import Phaser from 'phaser';
import { StaffCard, STAFF_RECORDS } from './staffCard';
import { sfx } from './sfx';

/* eslint-disable @typescript-eslint/no-explicit-any */
type E = any;
export type CardFx = 1 | 2 | 3 | 'erase' | 'copy' | 'beam' | 'access' | 'punch';

const RECORD: Record<string, string> = { scribble: 'e_scribble', note: 'e_note', draft: 'e_draft', redline: 'e_redline', stapler: 'e_stapler' };
/** Where the circuit ends on each body: a point on the enemy, relative to its feet (x, y). */
const TAP: Record<string, [number, number]> = { dummy: [0, -96], scribble: [0, -22], note: [0, -16], draft: [34, -22], redline: [0, -34], stapler: [0, -26] };
/** card anchors for the Draft's two frames are the same; it hangs on the big front page */

/** Give an enemy rig its small ID card (hidden: ink bars only). The corridor guard keeps its own, built with the sentinel. */
export function attachCard(s: Phaser.Scene, e: E) {
  const key = RECORD[e.kind]; if (!key || e.g.getData('card')) return;
  const card = new StaffCard(s, e.g, STAFF_RECORDS[key], 'staffcard_' + key + '_' + Math.random().toString(36).slice(2, 7));
  e.g.setData('card', card);
}
export function cardOf(e: E): StaffCard | undefined {
  const fig = e.g.getData('fig') as Phaser.GameObjects.Container | undefined;
  return (fig?.getData('card') ?? e.g.getData('card')) as StaffCard | undefined;
}
/** A combat hit marks the card: scratches (combo 1-3), the eraser band (backspace) or a second sheet's edge (paste). */
export function cardMark(e: E, fx?: CardFx) {
  const c = cardOf(e); if (!c || fx === undefined) return;
  if (fx === 'beam') return;   // Revoke marks the card itself (revokeFx)
  if (fx === 'punch') { c.punch(); sfx('card_punch'); punchChips(c); return; }
  if (fx === 'erase' || fx === 'copy' || fx === 'access') c.pulse(fx, fx === 'access' ? 520 : 240); else { c.addScratch(fx); sfx('card_scratch'); }
}
/** combo-preview: a few square paper chips fly out of the punched slot and fall (no circles; real hole-punch confetti is square-ish). */
function punchChips(c: StaffCard) {
  const s = c.scene, p = c.holeWorld();
  for (let i = 0; i < 6; i++) {
    const w = 2 + Math.random() * 2.2, ch = s.add.rectangle(p.x + (Math.random() - 0.5) * 12, p.y + (Math.random() - 0.5) * 3, w, w * 0.8, 0xe6e1d2, 1).setDepth(p.y + 400).setAngle(Math.random() * 90);
    s.tweens.add({ targets: ch, x: ch.x + (Math.random() - 0.5) * 46, y: ch.y + 10 + Math.random() * 26, angle: ch.angle + (Math.random() - 0.5) * 300, alpha: 0, duration: 420 + Math.random() * 220, ease: 'Quad.easeIn', onComplete: () => ch.destroy() });
  }
}
export function cardCue(e: E, on: boolean) { cardOf(e)?.setCue(on); }

/** The enemy is down: its card goes grey and takes a last, heavy scratch. */
export function cardDown(e: E) {
  const c = cardOf(e); if (!c) return;
  c.addScratch(3); c.setAwake(false);
}

type Pt = { x: number; y: number };
function circuitPath(a: Pt, b: Pt): Pt[] {
  const p: Pt[] = [{ x: a.x, y: a.y }];
  if (b.y - a.y > 14) {            // target below the card: down, across, down (right-angle bends only)
    const my = a.y + (b.y - a.y) * 0.5, dx = b.x - a.x;
    if (Math.abs(dx) < 6) { p.push({ x: a.x, y: my - 6 }, { x: a.x + 9, y: my - 6 }, { x: a.x + 9, y: my + 8 }, { x: b.x, y: my + 8 }); }
    else p.push({ x: a.x, y: my }, { x: b.x, y: my });
  } else {                          // target beside the card: across, up or down, across
    const mx = a.x + (b.x - a.x) * 0.5;
    p.push({ x: mx, y: a.y }, { x: mx, y: b.y });
  }
  p.push({ x: b.x, y: b.y });
  return p.filter((q, i) => i === 0 || Math.abs(q.x - p[i - 1].x) + Math.abs(q.y - p[i - 1].y) > 0.5);
}

/** Revoke on one enemy: the card faults and a thin square-cornered trace runs from its edge into the body. fizzle = it can't connect (QUICK guard, blocked). */
export function revokeFx(s: any, e: E, fizzle = false) {
  const card = cardOf(e);
  const tap = TAP[e.kind] ?? [0, -40];
  const T: Pt = { x: e.x + tap[0], y: e.y + tap[1] };
  let S: Pt;
  if (card) {
    const b = card.bounds(0);
    S = T.y > b.y1 + 8 ? { x: Phaser.Math.Clamp(T.x, b.x0 + 6, b.x1 - 6), y: b.y1 } : { x: T.x >= (b.x0 + b.x1) / 2 ? b.x1 : b.x0, y: (b.y0 + b.y1) / 2 };
    if (!fizzle) card.pulse('fault', 280);
  } else S = { x: e.x, y: e.y - 100 };
  const path = circuitPath(S, T);
  const seg: number[] = []; let tot = 0;
  for (let i = 1; i < path.length; i++) { const d = Math.abs(path[i].x - path[i - 1].x) + Math.abs(path[i].y - path[i - 1].y); seg.push(d); tot += d; }
  const g = s.add.graphics().setDepth(e.y + 60); s.objs.push(g);
  const reach = fizzle ? 0.45 : 1;
  const sparks: { x: number; y: number; vx: number; vy: number; life: number; w: number }[] = [];
  if (!fizzle) for (let i = 0; i < 9; i++) { const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.4; sparks.push({ x: T.x, y: T.y, vx: Math.cos(a) * (50 + Math.random() * 90), vy: Math.sin(a) * (40 + Math.random() * 80), life: 0.2 + Math.random() * 0.3, w: Math.random() < 0.5 ? 2 : 3 }); }
  const born = s.time.now; let last = born;
  const ev = s.time.addEvent({ delay: 16, loop: true, callback: () => {
    const now = s.time.now, el = now - born, dt = (now - last) / 1000; last = now;
    g.clear();
    const head = Math.min(1, el / 110) * reach * tot;                      // the pulse runs out in 110 ms
    const hold = 190, fade = el < hold ? 1 : Math.max(0, 1 - (el - hold) / 430) * (Math.floor(el / 36) % 2 === 0 ? 1 : 0.7);   // bright for 190 ms, then a flickering afterimage
    const line = (w: number, col: number, al: number) => {
      g.lineStyle(w, col, al * fade); g.beginPath(); g.moveTo(path[0].x, path[0].y);
      let run = 0;
      for (let i = 1; i < path.length; i++) {
        const d = seg[i - 1], take = Math.max(0, Math.min(d, head - run)); if (take <= 0) break;
        const u = take / (d || 1); g.lineTo(path[i - 1].x + (path[i].x - path[i - 1].x) * u, path[i - 1].y + (path[i].y - path[i - 1].y) * u); run += d;
      }
      g.strokePath();
    };
    line(9, 0x56d8ec, 0.14); line(5.2, 0x6fe4f4, 0.34); line(3, 0x9af2fc, 0.85); line(1.5, 0xffffff, 1);   // glow, body, bright core
    // square nodes at the bends the pulse has passed, a square pad where it lands
    let run = 0;
    for (let i = 1; i < path.length; i++) {
      run += seg[i - 1]; if (head + 0.5 < run) break;
      const p = path[i], last = i === path.length - 1;
      if (last && fizzle) break;
      const sz = last ? 8 : 4.5; g.fillStyle(0x56d8ec, 0.3 * fade).fillRect(p.x - sz, p.y - sz, sz * 2, sz * 2); g.fillStyle(0xf2ffff, (last ? 1 : 0.95) * fade).fillRect(p.x - sz / 2, p.y - sz / 2, sz, sz);
      if (last) g.lineStyle(1.4, 0x9af2fc, 0.8 * fade).strokeRect(p.x - 7, p.y - 7, 14, 14);
    }
    for (const sp of sparks) { sp.life -= dt; if (sp.life <= 0 || el < 100) continue; sp.vy += 260 * dt; sp.x += sp.vx * dt; sp.y += sp.vy * dt; g.fillStyle(0xdaf9ff, Math.min(1, sp.life * 3)).fillRect(sp.x, sp.y, sp.w, sp.w - 1); }
    if (el > 660) { ev.remove(); g.destroy(); }
  } });
  if (!fizzle) { sfx('card_crackle', 0.9); s.cameras.main.shake(60, 0.0014); }
  else sfx('card_crackle', 0.35);
}

/** Revoke with nothing to hit: a faint short trace off Noor's own badge, no pad (the circuit needs a card). */
export function revokeIdle(s: any, from: Pt, dir: Pt) {
  const g = s.add.graphics().setDepth(s.y + 20); s.objs.push(g);
  const a = { x: from.x, y: from.y }, b = { x: from.x + Math.sign(dir.x || 1) * 26, y: from.y }, c = { x: b.x, y: from.y + (dir.y >= 0 ? 10 : -10) };
  const o = { k: 1 };
  s.tweens.add({ targets: o, k: 0, duration: 300, onUpdate: () => { g.clear(); g.lineStyle(6, 0x6fe4f4, 0.26 * o.k).beginPath().moveTo(a.x, a.y).lineTo(b.x, b.y).lineTo(c.x, c.y).strokePath(); g.lineStyle(1.8, 0xf2ffff, 0.95 * o.k).beginPath().moveTo(a.x, a.y).lineTo(b.x, b.y).lineTo(c.x, c.y).strokePath(); }, onComplete: () => g.destroy() });
  sfx('card_crackle', 0.25);
}
