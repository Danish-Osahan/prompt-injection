import { setDevMenuOpen, setDevGreybox, devGreyboxOn, setDevInboxP2Grace, setDevB1Grace } from './devflag';
// Dev-only level select / jump menu (a testing aid, in the title menu's style: boxes, a '>' cursor, no circles).
// Included only in dev builds: every caller reaches this module through a dynamic import behind `import.meta.env.DEV`,
// so `vite build` drops the chunk. Jumps use a separate dev save slot (pi.devsave.v1, see save.ts); the real save
// (pi.save.v1) is never written by a jump.
import Phaser from 'phaser';
import tokens from './tokens.json';
import { type Save, type RoomId, freshSave, writeSave, recomputeGrowth, setDevSaveSlot, isDevSaveSlot } from './save';
import { LINES, LINGER } from './linger';
import { ROOMS } from './rooms';
import { sfx } from './sfx';
import type { GameScene } from './game';

const C = tokens.color;
const FONT = 'JetBrains Mono';
const UI = 'IBM Plex Mono';

export interface JumpPoint {
  id: string; group: string; label: string; room: RoomId;
  /** progress steps already done when you arrive (see STEP) */
  done: Step[];
  plates?: Record<string, string>;
  end?: 'l1' | 'mail' | 'b1';
  greybox?: boolean;
  /** start as New Game would: the office intro cutscene plays (fresh dev save) */
  intro?: boolean;
  /** where Noor stands on arrival (default: the room's spawn) */
  at?: { x: number; y: number };
}
type Step = 'office' | 'hub' | 'corridor' | 'archive' | 'draft' | 'l1' | 'stairwell' | 'sorting' | 'ra' | 'belts' | 'deadletter' | 'read' | 'gate' | 'ib1' | 'ib2' | 'ib3' | 'b1in' | 'cal' | 'log' | 'reveal' | 'su1' | 'su2';

// the Sorting Hall as a player leaves it: Reply-All answers ONE, and the exit's one EAST turned belt A
const SORTING_DONE = { m_reply: 'ONE', m_slot: 'ALL', m_beltA: 'EAST', m_exit: 'WEST' };
/** each room's arrival lines / cutscene flags (game.ts setupRoom, mailroom.ts build*) */
const ENTRY_SEEN: Partial<Record<RoomId, string[]>> = { office: ['sc1'], hub: ['sc3', 'gap_pan'], archive: ['a13intro'], stairwell: ['mr_stairs'], deadletter: ['mr_desk'], inbox: ['ib_in'], b1landing: ['b1_in'], calendar: ['b1_hall'], logroom: ['b1_log'], standup: ['b1_standup'] };
const F2 = 'FLOOR 2  ·  LEVEL 1', F1 = 'FLOOR 1  ·  THE MAILROOM', B1G = 'B1  ·  THE SCHEDULE';
const UPTO_HUB: Step[] = ['office'];
const UPTO_CORRIDOR: Step[] = ['office', 'hub'];
const UPTO_ARCHIVE: Step[] = ['office', 'hub', 'corridor'];
const UPTO_DRAFT: Step[] = ['office', 'hub', 'corridor', 'archive'];
const L1_DONE: Step[] = [...UPTO_DRAFT, 'draft', 'l1'];
const MAIL_IN: Step[] = [...L1_DONE, 'stairwell'];

const OUTBOX_DONE = { ...SORTING_DONE, m_badge: 'READ', m_stamp: 'UNREAD' };
const INBOX_IN: Step[] = [...MAIL_IN, 'ra', 'belts', 'read', 'gate'];
const IB1 = { m_inbox: 'EMPTY', m_bin: 'FULL' }, IB2 = { m_sender: 'PAPA', m_env: 'UNKNOWN' };
const L2_DONE: Step[] = [...INBOX_IN, 'ib1', 'ib2', 'ib3'];
const L2_PLATES = { ...OUTBOX_DONE, ...IB1, ...IB2, m_message: 'READ', m_kept: 'UNREAD' };
const CAL_FREE = { b_slot: 'FREE', b_room: 'BUSY' };
const LOG_EARLY = { ...CAL_FREE, b_late: 'EARLY', b_early: 'LATE' };
const SU1 = { ...LOG_EARLY, b_long: 'SHORT', b_short: 'LONG' };
const SU2 = { ...SU1, b_busy: 'FREE', b_free2: 'BUSY' };
const SU3 = { ...SU2, b_sealed: 'OPEN', b_open: 'SEALED' };

export const JUMPS: JumpPoint[] = [
  { id: 'office_intro', group: F2, label: 'The real office + intro', room: 'office', done: [], intro: true },
  { id: 'office', group: F2, label: 'The real office', room: 'office', done: [] },
  { id: 'hub', group: F2, label: 'Mirror office (the hub)', room: 'hub', done: UPTO_HUB },
  { id: 'badge', group: F2, label: 'Hub: badge + reader door', room: 'hub', done: UPTO_HUB, plates: { h_rift: 'FLOOR', h_lamp: 'FLOOR' }, at: { x: 1060, y: 224 } },   // GB-22: (1060, 300) was inside the rift pit (y 252-400): Noor fell on arrival. Now on the north walkway by the coat stand, between the back wall (feet stop y 203) and the rift edge (y 248)
  { id: 'corridor', group: F2, label: 'Dark corridor (the guard)', room: 'corridor', done: UPTO_CORRIDOR },
  { id: 'greybox', group: F2, label: 'Combat greybox arena', room: 'office', done: [], greybox: true },
  { id: 'archive', group: F2, label: 'Flooded archive (the Keeper)', room: 'archive', done: UPTO_ARCHIVE },
  { id: 'boss', group: F2, label: 'The Draft (boss)', room: 'arena', done: UPTO_DRAFT },
  { id: 'message', group: F2, label: 'Message room', room: 'message', done: [...UPTO_DRAFT, 'draft'] },
  { id: 'l1end', group: F2, label: 'Level 1 complete card', room: 'message', done: L1_DONE, end: 'l1' },
  { id: 'stairwell', group: F1, label: 'Stairwell', room: 'stairwell', done: L1_DONE },
  { id: 'sorting', group: F1, label: 'Sorting hall', room: 'sorting', done: MAIL_IN },
  { id: 'sorting_ra', group: F1, label: 'Sorting hall: Reply-All solved', room: 'sorting', done: [...MAIL_IN, 'ra'], plates: { m_reply: 'ONE', m_slot: 'ALL' } },
  { id: 'sorting_east', group: F1, label: 'Sorting hall: Reply-All solved, belt EAST', room: 'sorting', done: [...MAIL_IN, 'ra', 'belts'], plates: SORTING_DONE },
  { id: 'deadletter', group: F1, label: 'Dead letter office', room: 'deadletter', done: [...MAIL_IN, 'ra', 'belts'], plates: SORTING_DONE },
  { id: 'deadletter_read', group: F1, label: 'Dead letter office: badge READ', room: 'deadletter', done: [...MAIL_IN, 'ra', 'belts', 'read'], plates: { ...SORTING_DONE, m_badge: 'READ', m_stamp: 'UNREAD' } },
  { id: 'outbox', group: F1, label: 'Outbox hall', room: 'outbox', done: [...MAIL_IN, 'ra', 'belts', 'read'], plates: { ...SORTING_DONE, m_badge: 'READ', m_stamp: 'UNREAD' } },
  { id: 'inbox', group: F1, label: 'The Inbox (boss)', room: 'inbox', done: INBOX_IN, plates: OUTBOX_DONE },
  { id: 'inbox_p2', group: F1, label: 'The Inbox: phase 2 (sender)', room: 'inbox', done: [...INBOX_IN, 'ib1'], plates: { ...OUTBOX_DONE, ...IB1 } },
  { id: 'inbox_p3', group: F1, label: 'The Inbox: phase 3 (the letter)', room: 'inbox', done: [...INBOX_IN, 'ib1', 'ib2'], plates: { ...OUTBOX_DONE, ...IB1, ...IB2 } },
  { id: 'mailend', group: F1, label: 'Level 2 end card', room: 'inbox', done: [...INBOX_IN, 'ib1', 'ib2'], plates: { ...OUTBOX_DONE, ...IB1, ...IB2, m_message: 'READ', m_kept: 'UNREAD' }, end: 'mail' },
  { id: 'b1landing', group: B1G, label: 'B1 Landing', room: 'b1landing', done: L2_DONE, plates: L2_PLATES },
  { id: 'calendar', group: B1G, label: 'Calendar Hall', room: 'calendar', done: [...L2_DONE, 'b1in'], plates: L2_PLATES },
  { id: 'calendar_free', group: B1G, label: 'Calendar Hall: FREE', room: 'calendar', done: [...L2_DONE, 'b1in'], plates: { ...L2_PLATES, ...CAL_FREE }, at: { x: 560, y: 600 } },
  { id: 'logroom', group: B1G, label: 'The Log Room', room: 'logroom', done: [...L2_DONE, 'b1in', 'cal'], plates: { ...L2_PLATES, ...CAL_FREE } },
  { id: 'logroom_reveal', group: B1G, label: 'The Log Room: the reveal', room: 'logroom', done: [...L2_DONE, 'b1in', 'cal', 'log'], plates: { ...L2_PLATES, ...LOG_EARLY }, at: { x: 608, y: 580 } },
  { id: 'standup', group: B1G, label: 'The Standup (boss)', room: 'standup', done: [...L2_DONE, 'b1in', 'cal', 'log', 'reveal'], plates: { ...L2_PLATES, ...LOG_EARLY } },
  { id: 'standup_p2', group: B1G, label: 'The Standup: phase 2', room: 'standup', done: [...L2_DONE, 'b1in', 'cal', 'log', 'reveal', 'su1'], plates: { ...L2_PLATES, ...SU1 } },
  { id: 'standup_p3', group: B1G, label: 'The Standup: phase 3', room: 'standup', done: [...L2_DONE, 'b1in', 'cal', 'log', 'reveal', 'su1', 'su2'], plates: { ...L2_PLATES, ...SU2 } },
  { id: 'b1end', group: B1G, label: 'Level 3 end card', room: 'standup', done: [...L2_DONE, 'b1in', 'cal', 'log', 'reveal', 'su1', 'su2'], plates: { ...L2_PLATES, ...SU3 }, end: 'b1' },
];

/** A save as if everything before the jump point had been played (and nothing after it). */
export function buildSave(j: JumpPoint): Save {
  const s = freshSave();
  const seen = new Set<string>(['intro']);
  const d = new Set(j.done);
  const rooms: RoomId[] = ['office'];
  if (d.has('office')) { seen.add('sc1'); rooms.push('hub'); }
  if (d.has('hub')) { seen.add('sc3'); seen.add('gap_pan'); seen.add('badge'); seen.add('hub_door'); seen.add('caret'); s.plates.h_rift = 'FLOOR'; s.plates.h_lamp = 'FLOOR'; rooms.push('corridor'); }
  if (d.has('corridor')) { seen.add('guardIntro'); seen.add('guardOpen'); seen.add('guardOpenSaid'); seen.add('guardDodge'); seen.add('birth'); s.plates.c_light = 'ON'; s.plates.c_switch = 'OFF'; s.plates.c_dummy = 'STILL'; s.plates.c_clock = 'QUICK'; s.helped.push('lamp', 'dummy'); s.defeated.push('dummy'); rooms.push('archive'); }
  if (d.has('archive')) { seen.add('a13intro'); seen.add('a13take'); s.plates.a_dez = 'AWAKE'; s.plates.a_keeper = 'ASLEEP'; s.helped.push('water'); rooms.push('arena'); }
  if (d.has('draft')) { s.defeated.push('draft', 'draft_clean', 'shard1'); rooms.push('message'); }
  if (d.has('l1')) { s.phaseComplete = true; seen.add('sc5'); }
  if (d.has('stairwell')) { seen.add('mr_stairs'); rooms.push('stairwell', 'sorting'); }
  if (d.has('sorting')) { seen.add('mr_reach'); seen.add('mr_copies'); seen.add('mr_east'); rooms.push('deadletter'); }
  if (d.has('deadletter')) { seen.add('mr_desk'); rooms.push('outbox'); }
  if (d.has('read')) seen.add('mr_end');
  if (d.has('gate')) { seen.add('ib_in'); rooms.push('inbox'); }
  if (d.has('ib3')) { seen.add('ib_done'); seen.add('mr_done'); rooms.push('b1landing'); }
  if (d.has('b1in')) { seen.add('b1_in'); seen.add('b1_fern'); rooms.push('calendar'); }
  if (d.has('cal')) { seen.add('b1_hall'); rooms.push('logroom'); }
  if (d.has('log')) { seen.add('b1_log'); }
  if (d.has('reveal')) { seen.add('b1_reveal'); rooms.push('standup'); }
  // the optional extras a player who looks around picks up on the way (Fern grows from them): every lore plate and
  // story object in a room already left behind, plus the toy rooms played with
  const passed = rooms.filter(r => r !== j.room);
  for (const r of passed) for (const p of [...ROOMS[r].plates, ...(LINGER[r]?.plates ?? [])]) {
    if (p.kind === 'lore' && !s.lore.includes(p.id)) s.lore.push(p.id);
    if ((p.kind === 'lore' || p.kind === 'look' || p.toy) && !s.looked.includes(p.id)) s.looked.push(p.id);
  }
  for (const r of passed) { s.visits[r] = 1; if (LINGER[r]?.toy) s.toys.push(r); }
  // first-visit lines of the room you land in already played (a jump is not a first visit)
  for (const f of ENTRY_SEEN[j.room] ?? []) seen.add(f);
  Object.assign(s.plates, j.plates ?? {});
  s.seen = [...seen];
  // lost lines: every line of a room already left behind
  s.lines = LINES.filter(l => rooms.includes(l.room) && l.room !== j.room).map(l => l.id);
  s.tutorials = j.room === 'office' && !j.greybox ? [] : ['take', 'pause'];
  s.room = j.room;
  s.checkpoint = { room: j.room, x: j.at?.x ?? ROOMS[j.room].spawn.x, y: j.at?.y ?? ROOMS[j.room].spawn.y, plate: null };
  recomputeGrowth(s);
  return s;
}



/** Jump to a point: the dev save slot gets the built state, then the room is (re)built from it. */
export function jumpTo(scene: Phaser.Scene, id: string): boolean {
  const j = JUMPS.find(x => x.id === id); if (!j) return false;
  setDevSaveSlot(true);
  setDevInboxP2Grace(id === 'inbox_p2');
  setDevB1Grace(['calendar', 'logroom', 'standup', 'standup_p2'].includes(id));   // Level 3: blocks, clock bands and chairs hold ~3.5 s on arrival   // GB-23: minions hold their attacks ~3.5 s so Noor settles at full HP
  if (j.intro) {   // New Game in the dev slot: a fresh save and the game scene restarted in 'new' mode, so the intro plays
    writeSave(freshSave()); setDevGreybox(false);
    try { sessionStorage.setItem('pi.devjump', JSON.stringify({ id, greybox: false })); } catch { /* */ }
    scene.scene.start('game', { fromTitle: true, mode: 'new' });
    return true;
  }
  writeSave(buildSave(j));
  setDevGreybox(!!j.greybox);
  try { sessionStorage.setItem('pi.devjump', JSON.stringify({ id, greybox: !!j.greybox })); } catch { /* */ }
  const game = scene.scene.get('game') as GameScene & { devJump?: (room: string, end?: 'l1' | 'mail' | 'b1') => void };
  if (scene.scene.isActive('game') && game.devJump) game.devJump(j.room, j.end);
  else scene.scene.start('game', { fromTitle: true, mode: 'continue', devEnd: j.end });
  return true;
}

/** After a reload in the same tab, a dev session keeps its dev slot. */
export function restoreDevSession() {
  try { const raw = sessionStorage.getItem('pi.devjump'); if (raw) { setDevSaveSlot(true); setDevGreybox(!!JSON.parse(raw).greybox); } } catch { /* */ }
}
export function leaveDevSession() {
  setDevSaveSlot(false); setDevGreybox(false);
  try { sessionStorage.removeItem('pi.devjump'); } catch { /* */ }
}

// ---------------------------------------------------------------- the menu
let open: Phaser.GameObjects.Container | null = null;
let cursor = 0;
let keys: Phaser.Input.Keyboard.Key[] = [];
let host: Phaser.Scene | null = null;

export function menuOpen() { return !!open; }

export function toggleMenu(scene: Phaser.Scene) { if (open) closeMenu(); else showMenu(scene); }

export function closeMenu() {
  if (!open) return;
  for (const k of keys) k.removeAllListeners();
  keys = [];
  (host as { devPause?: (on: boolean) => void } | null)?.devPause?.(false);
  open.destroy(); open = null; host = null;
  setDevMenuOpen(false);
}

export function showMenu(scene: Phaser.Scene) {
  if (open) return;
  host = scene;
  setDevMenuOpen(true);
  (scene as { devPause?: (on: boolean) => void }).devPause?.(true);   // the game freezes behind the menu: tweens, timers, anims
  const c = scene.add.container(0, 0).setScrollFactor(0).setDepth(9500);
  open = c;
  c.add(scene.add.rectangle(640, 360, 1280, 720, 0x04080c, 0.985).setInteractive());
  c.add(scene.add.text(640, 56, 'LEVEL SELECT', { fontFamily: FONT, fontSize: '30px', fontStyle: 'bold', color: C.inkBright, letterSpacing: 6 } as Phaser.Types.GameObjects.Text.TextStyle).setOrigin(0.5));
  c.add(scene.add.text(640, 92, 'DEV  ·  uses the dev save slot: your real save is kept', { fontFamily: UI, fontSize: '14px', color: C.cyan, letterSpacing: 2 } as Phaser.Types.GameObjects.Text.TextStyle).setOrigin(0.5));
  const groups = [...new Set(JUMPS.map(j => j.group))];
  const xs = groups.length > 2 ? [222, 640, 1058] : [340, 940];
  const bw = groups.length > 2 ? 396 : 520;
  const rows: { j: JumpPoint; box: Phaser.GameObjects.Rectangle; lab: Phaser.GameObjects.Text; car: Phaser.GameObjects.Text }[] = [];
  groups.forEach((g, gi) => {
    const x = xs[gi];
    c.add(scene.add.text(x - 250, 140, g, { fontFamily: UI, fontSize: '15px', color: C.lamp, letterSpacing: 2 } as Phaser.Types.GameObjects.Text.TextStyle).setOrigin(0, 0.5));
    const rowH = Math.max(...groups.map(gg => JUMPS.filter(j => j.group === gg).length)) > 10 ? 40 : 45;   // the Mailroom column is longer (the boss jumps)
    JUMPS.filter(j => j.group === g).forEach((j, i) => {
      const y = 176 + i * rowH;
      const box = scene.add.rectangle(x, y, bw, rowH - 6, 0x78e4e8, 0.0).setStrokeStyle(1, 0x78e4e8, 0.25).setInteractive({ useHandCursor: true });
      const car = scene.add.text(x - bw / 2 + 16, y, ' ', { fontFamily: FONT, fontSize: '18px', color: C.cyan }).setOrigin(0, 0.5);
      const lab = scene.add.text(x - bw / 2 + 38, y, j.label, { fontFamily: FONT, fontSize: '18px', color: C.ink }).setOrigin(0, 0.5);
      c.add([box, car, lab]);
      const idx = JUMPS.indexOf(j);
      box.on('pointerover', () => { cursor = idx; paint(); });
      box.on('pointerdown', () => { cursor = idx; go(); });
      rows.push({ j, box, lab, car });
    });
  });
  if (isDevSaveSlot()) {
    const back = scene.add.text(640, 652, 'Leave dev session (back to your real save)', { fontFamily: FONT, fontSize: '16px', color: C.dim }).setOrigin(0.5).setInteractive({ useHandCursor: true });
    back.on('pointerdown', () => { leaveDevSession(); closeMenu(); scene.scene.start('title'); });
    c.add(back);
  }
  c.add(scene.add.text(640, 690, 'arrows  ·  Enter or click  ·  Esc / F1 close', { fontFamily: UI, fontSize: '13px', color: C.faint }).setOrigin(0.5));
  const paint = () => rows.forEach(r => {
    const on = JUMPS.indexOf(r.j) === cursor;
    r.box.setFillStyle(0x78e4e8, on ? 0.08 : 0).setStrokeStyle(on ? 1.5 : 1, 0x78e4e8, on ? 0.7 : 0.25);
    r.lab.setColor(on ? C.inkBright : C.ink); r.car.setText(on ? '>' : ' ');
  });
  // closeMenu() clears `host`, so remember the scene first: checking `host === scene` after closing never jumped
  // (clicking a level or pressing Enter only closed the menu).
  const go = () => { const j = JUMPS[cursor]; const from = host ?? scene; sfx('key'); closeMenu(); jumpTo(from, j.id); };
  paint();
  const kb = scene.input.keyboard;
  if (kb) {
    const mv = (dx: number, dy: number) => {
      const j = JUMPS[cursor]; const gi = groups.indexOf(j.group);
      const col = JUMPS.filter(x => x.group === j.group); const i = col.indexOf(j);
      if (dx) { const other = JUMPS.filter(x => x.group === groups[(gi + 1) % groups.length]); cursor = JUMPS.indexOf(other[Math.min(i, other.length - 1)]); }
      if (dy) cursor = JUMPS.indexOf(col[(i + dy + col.length) % col.length]);
      paint();
    };
    const on = (name: string, fn: () => void) => { const k = kb.addKey(name, true, false); k.on('down', fn); keys.push(k); };
    on('UP', () => mv(0, -1)); on('DOWN', () => mv(0, 1)); on('LEFT', () => mv(-1, 0)); on('RIGHT', () => mv(1, 0));
    on('ENTER', go); on('SPACE', go); on('ESC', closeMenu);
  }
}

/** GB-12: the level select opens from anywhere in dev builds with backquote (` / ~), F1, F2 or Alt+L, and with a small
 *  DEV button in the bottom-left corner of the page. The keys are read on window in the capture phase, by physical key (e.code),
 *  so it works whatever has focus and on a Mac, where F1 is the brightness key unless Fn is held. Dev builds only:
 *  this module is only imported behind import.meta.env.DEV. */
let hotkeyOn = false;
function isToggleKey(e: KeyboardEvent) {
  if (e.code === 'Backquote' || e.code === 'F1' || e.code === 'F2' || e.key === 'F1' || e.key === 'F2') return true;
  if (e.altKey && (e.code === 'KeyL' || e.key === 'l' || e.key === 'L' || e.key === '¬')) return true;   // Alt+L (Mac types Alt+L as ¬)
  // GB-12b: plain L opens it too, unless a modifier is held.
  if (e.code === 'KeyL' && !e.ctrlKey && !e.metaKey && !e.altKey) return true;
  return false;
}
function activeScene(fallback: Phaser.Scene) {
  const g = fallback.scene.manager.getScene('game'), t = fallback.scene.manager.getScene('title');
  if (g && g.scene.isActive()) return g;
  if (t && t.scene.isActive()) return t;
  return fallback;
}
function devButton(scene: Phaser.Scene) {
  let b = document.getElementById('pi-dev-button') as HTMLButtonElement | null;
  if (!b) {
    b = document.createElement('button');
    b.id = 'pi-dev-button'; b.type = 'button'; b.textContent = 'DEV';
    b.title = 'Level select (dev): `  F1  F2  L  Alt+L';
    b.setAttribute('aria-label', 'Level select (dev)');
    b.style.cssText = 'position:fixed;bottom:6px;left:6px;z-index:50;padding:2px 9px;font:600 11px "IBM Plex Mono",monospace;letter-spacing:2px;color:#9fd8d6;background:rgba(5,11,16,0.72);border:1px solid rgba(127,216,212,0.45);border-radius:2px;cursor:pointer;opacity:0.7;';
    b.addEventListener('mouseenter', () => { b!.style.opacity = '1'; });
    b.addEventListener('mouseleave', () => { b!.style.opacity = '0.7'; });
    document.body.appendChild(b);
  }
  b.onclick = (ev) => { ev.preventDefault(); b!.blur(); toggleMenu(activeScene(scene)); };
}
export function installHotkey(scene: Phaser.Scene) {
  devButton(scene);
  if (hotkeyOn) return;
  hotkeyOn = true;
  window.addEventListener('keydown', (e: KeyboardEvent) => {
    if (!isToggleKey(e) || e.repeat) return;
    e.preventDefault(); e.stopPropagation();
    toggleMenu(activeScene(scene));
  }, true);
}
