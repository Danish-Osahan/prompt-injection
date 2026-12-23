// Room-name cards and the Level 1 end screen. Typographic only; replaces the ~/hub/ path HUD.
import Phaser from 'phaser';
import tokens from './tokens.json';
import type { RoomId } from './save';
import { writeSave } from './save';
import { LINES } from './linger';
import { sfx } from './sfx';
import { setAmbience } from './ambience';
import type { GameScene } from './game';

const C = tokens.color;
const FONT = 'JetBrains Mono';
const UI = 'IBM Plex Mono';

export const ROOM_CARD: Record<RoomId, string> = {
  office: 'THE REAL OFFICE',
  hub: 'THE MIRROR OFFICE',
  corridor: 'THE DARK CORRIDOR',
  archive: 'THE FLOODED ARCHIVE',
  arena: 'THE DRAFT',
  message: 'THE MESSAGE ROOM',
  stairwell: 'THE STAIRWELL',
  sorting: 'THE SORTING HALL',
  deadletter: 'THE DEAD LETTER OFFICE',
  outbox: 'THE OUTBOX',
  inbox: 'THE INBOX',
  b1landing: 'B1 — THE SCHEDULE',
  calendar: 'CALENDAR HALL',
  logroom: 'THE LOG ROOM',
  standup: 'THE STANDUP',
};

export function formatPlayTime(ms: number) {
  const t = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  const s = t % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function flushPlay(s: GameScene) {
  s.save.playMs = (s.save.playMs ?? 0) + (s.playAcc || 0);
  s.playAcc = 0;
}

export function showRoomCard(s: GameScene, id: RoomId, onDone?: () => void) {
  s.roomCard?.destroy();
  s.roomCard = undefined;
  const name = ROOM_CARD[id] ?? id;
  // Slim top nameplate, above the north glass/door so it never covers the room's hook.
  const c = s.add.container(640, 28).setScrollFactor(0).setDepth(7600).setAlpha(0);
  const plate = s.add.graphics();
  const tw = Math.max(220, name.length * 11 + 36);
  plate.fillStyle(0x071018, 0.82);
  plate.fillRoundedRect(-tw / 2, -14, tw, 28, 3);
  plate.lineStyle(1, 0x5ec8d0, 0.7);
  plate.strokeRoundedRect(-tw / 2, -14, tw, 28, 3);
  const tick = s.add.rectangle(-tw / 2 + 8, 0, 2, 14, hex(C.cyan), 0.9);
  const t = s.add.text(6, 0, name, {
    fontFamily: FONT, fontSize: '15px', fontStyle: 'bold', color: C.inkBright, letterSpacing: 3,
  } as Phaser.Types.GameObjects.Text.TextStyle).setOrigin(0.5);
  c.add([plate, tick, t]);
  s.roomCard = c;
  let done = false;
  const finish = () => { if (done) return; done = true; onDone?.(); };
  s.tweens.add({ targets: c, alpha: 1, duration: 280, ease: 'Quad.easeOut' });
  s.time.delayedCall(1600, () => {
    if (s.roomCard !== c) { finish(); return; }
    s.tweens.add({
      targets: c, alpha: 0, duration: 450,
      onComplete: () => { if (s.roomCard === c) { c.destroy(); s.roomCard = undefined; } finish(); },
    });
  });
}

/** Kept as a hook after opening dialogue; the full controls bar is gone.
 *  Contextual move / E / F / J / dash hints are installed per room. */
export function showControlsHint(s: GameScene) {
  try { s.installContextHints(); } catch { /* */ }
}

/** Make sure the game canvas has keyboard focus after a cutscene. */
export function focusGameCanvas(s: GameScene) {
  try {
    const c = s.game.canvas as HTMLCanvasElement | undefined;
    if (c) {
      if (!c.hasAttribute('tabindex')) c.tabIndex = 0;
      c.focus();
    }
    const kb = s.input.keyboard;
    if (kb) {
      kb.enabled = true;
      kb.resetKeys();
    }
  } catch { /* */ }
}

export function showEndScreen(s: GameScene) {
  if (s.endScreen || s.room?.id !== 'message' || s.transitioning || s.ending) return;
  flushPlay(s);
  s.save.phaseComplete = true;
  writeSave(s.save);
  s.busy = true;
  s.cutscene = { id: 'end', skip: () => backToTitle(s) };
  const time = formatPlayTime(s.save.playMs ?? 0);
  const c = s.add.container(0, 0).setScrollFactor(0).setDepth(8600);
  const dim = s.add.rectangle(640, 360, 1280, 720, 0x04080c, 0.96).setInteractive();
  const kicker = s.add.text(640, 200, 'LEVEL 1', {
    fontFamily: FONT, fontSize: '16px', color: C.cyan, letterSpacing: 6,
  } as Phaser.Types.GameObjects.Text.TextStyle).setOrigin(0.5);
  const title = s.add.text(640, 250, 'COMPLETE', {
    fontFamily: FONT, fontSize: '52px', fontStyle: 'bold', color: C.inkBright, letterSpacing: 8,
  } as Phaser.Types.GameObjects.Text.TextStyle).setOrigin(0.5);
  const clock = s.add.text(640, 330, `Time  ${time}`, { fontFamily: UI, fontSize: '20px', color: C.ink }).setOrigin(0.5);
  const found = s.save.lines.length, total = LINES.length;
  const lineText = `Lost lines  ${found}/${total}`;
  s.endLinesText = lineText;
  const lines = s.add.text(640, 366, lineText, { fontFamily: UI, fontSize: '18px', color: C.lamp }).setOrigin(0.5);
  const thanks = s.add.text(640, 410, 'Thank you for playing.', { fontFamily: UI, fontSize: '18px', color: C.ink }).setOrigin(0.5);
  const tbc = s.add.text(640, 442, 'To be continued.', { fontFamily: UI, fontSize: '18px', color: C.dim }).setOrigin(0.5);
  const btn = s.add.rectangle(640, 530, 320, 56, 0x78e4e8, 0.08).setStrokeStyle(1.5, 0x78e4e8, 0.8).setInteractive({ useHandCursor: true });
  const lab = s.add.text(640, 530, 'Back to menu', { fontFamily: FONT, fontSize: '18px', color: C.inkBright }).setOrigin(0.5);
  // Level 2: the stairs down to FLOOR 1 — THE MAILROOM
  const down = s.add.rectangle(640, 600, 320, 48, 0x78e4e8, 0.04).setStrokeStyle(1, 0x78e4e8, 0.5).setInteractive({ useHandCursor: true });
  const downLab = s.add.text(640, 600, 'Take the stairs down', { fontFamily: FONT, fontSize: '16px', color: C.ink }).setOrigin(0.5);
  down.on('pointerdown', () => goDownstairs(s));
  c.add([dim, kicker, title, clock, lines, thanks, tbc, btn, lab, down, downLab]);
  c.setAlpha(0);
  s.endScreen = c;
  s.tweens.add({ targets: c, alpha: 1, duration: 400 });
  try { sfx('win'); } catch { /* */ }
  const go = () => backToTitle(s);
  btn.on('pointerdown', go);
  dim.on('pointerdown', go);
}

/** Level 2: leave the Level 1 end screen and take the stairs down to the Mailroom. */
export function goDownstairs(s: GameScene) {
  if (!s.endScreen || s.ending || s.transitioning) return false;
  try { sfx('key'); } catch { /* */ }
  s.endScreen.destroy(); s.endScreen = undefined; s.endLinesText = undefined;
  s.busy = false; s.cutscene = null;
  s.goRoom('stairwell');
  return true;
}

/** Level 2's end card, after the Inbox (the boss). The stairs go on down to B1 (Level 3). */
export function showMailEnd(s: GameScene) {
  if (s.endScreen || s.room?.id !== 'inbox' || s.transitioning || s.ending) return;
  flushPlay(s);
  if (!s.save.seen.includes('mr_done')) s.save.seen.push('mr_done');
  writeSave(s.save);
  s.busy = true;
  s.cutscene = { id: 'end', skip: () => backToTitle(s) };
  const c = s.add.container(0, 0).setScrollFactor(0).setDepth(8600);
  const dim = s.add.rectangle(640, 360, 1280, 720, 0x04080c, 0.96).setInteractive();
  const kicker = s.add.text(640, 210, 'FLOOR 1 \u2014 THE MAILROOM', { fontFamily: FONT, fontSize: '16px', color: C.cyan, letterSpacing: 6 } as Phaser.Types.GameObjects.Text.TextStyle).setOrigin(0.5);
  const title = s.add.text(640, 262, 'THE INBOX', { fontFamily: FONT, fontSize: '48px', fontStyle: 'bold', color: C.inkBright, letterSpacing: 8 } as Phaser.Types.GameObjects.Text.TextStyle).setOrigin(0.5);
  const time = s.add.text(640, 336, `Time  ${formatPlayTime(s.save.playMs ?? 0)}`, { fontFamily: UI, fontSize: '20px', color: C.ink }).setOrigin(0.5);
  const down = s.add.text(640, 392, 'The stairs lead down to B1.', { fontFamily: UI, fontSize: '19px', color: C.ink }).setOrigin(0.5);
  const tbc = s.add.text(640, 428, 'To be continued.', { fontFamily: UI, fontSize: '18px', color: C.dim }).setOrigin(0.5);
  const btn = s.add.rectangle(640, 510, 320, 52, 0x78e4e8, 0.08).setStrokeStyle(1.5, 0x78e4e8, 0.8).setInteractive({ useHandCursor: true });
  const lab = s.add.text(640, 510, 'Back to menu', { fontFamily: FONT, fontSize: '18px', color: C.inkBright }).setOrigin(0.5);
  // Level 3: the stairs go on down to B1 — THE SCHEDULE
  const b1 = s.add.rectangle(640, 576, 320, 48, 0x78e4e8, 0.04).setStrokeStyle(1, 0x78e4e8, 0.5).setInteractive({ useHandCursor: true });
  const b1Lab = s.add.text(640, 576, 'Take the stairs down to B1', { fontFamily: FONT, fontSize: '16px', color: C.ink }).setOrigin(0.5);
  b1.on('pointerdown', () => goDownToB1(s));
  c.add([dim, kicker, title, time, down, tbc, btn, lab, b1, b1Lab]);
  c.setAlpha(0);
  s.endScreen = c; s.endLinesText = 'mail';
  s.tweens.add({ targets: c, alpha: 1, duration: 600 });
  const go = () => backToTitle(s);
  btn.on('pointerdown', go); dim.on('pointerdown', go);
}

export function backToTitle(s: GameScene) {
  if (s.ending) return;
  s.ending = true;
  flushPlay(s);
  writeSave(s.save);
  try { sfx('key'); } catch { /* */ }
  s.cameras.main.fadeOut(280, 4, 8, 12);
  s.cameras.main.once('camerafadeoutcomplete', () => {
    s.endScreen?.destroy(); s.endScreen = undefined; s.endLinesText = undefined;
    s.busy = false; s.cutscene = null; s.ending = false;
    try { setAmbience('none'); } catch { /* */ }
    s.scene.start('title');
  });
}

function hex(col: string) { return parseInt(col.slice(1), 16); }

/** Level 3: leave the Level 2 end card and take the stairs down to B1 — THE SCHEDULE. */
export function goDownToB1(s: GameScene) {
  if (!s.endScreen || s.ending || s.transitioning || s.room?.id !== 'inbox') return false;
  try { sfx('key'); } catch { /* */ }
  s.endScreen.destroy(); s.endScreen = undefined; s.endLinesText = undefined;
  s.busy = false; s.cutscene = null;
  s.goRoom('b1landing');
  return true;
}

/** Level 3's end card, after The Standup. The stairs go on down to B2 (Level 4). */
export function showB1End(s: GameScene) {
  if (s.endScreen || s.room?.id !== 'standup' || s.transitioning || s.ending) return;
  flushPlay(s);
  writeSave(s.save);
  s.busy = true;
  s.cutscene = { id: 'end', skip: () => backToTitle(s) };
  const c = s.add.container(0, 0).setScrollFactor(0).setDepth(8600);
  const dim = s.add.rectangle(640, 360, 1280, 720, 0x04080c, 0.96).setInteractive();
  const kicker = s.add.text(640, 210, 'B1 \u2014 THE SCHEDULE', { fontFamily: FONT, fontSize: '16px', color: C.cyan, letterSpacing: 6 } as Phaser.Types.GameObjects.Text.TextStyle).setOrigin(0.5);
  const title = s.add.text(640, 262, 'THE STANDUP', { fontFamily: FONT, fontSize: '48px', fontStyle: 'bold', color: C.inkBright, letterSpacing: 8 } as Phaser.Types.GameObjects.Text.TextStyle).setOrigin(0.5);
  const time = s.add.text(640, 336, 'Time  ' + formatPlayTime(s.save.playMs ?? 0), { fontFamily: UI, fontSize: '20px', color: C.ink }).setOrigin(0.5);
  const down = s.add.text(640, 392, 'The stairs lead down to B2.', { fontFamily: UI, fontSize: '19px', color: C.ink }).setOrigin(0.5);
  const tbc = s.add.text(640, 428, 'To be continued.', { fontFamily: UI, fontSize: '18px', color: C.dim }).setOrigin(0.5);
  const btn = s.add.rectangle(640, 530, 320, 56, 0x78e4e8, 0.08).setStrokeStyle(1.5, 0x78e4e8, 0.8).setInteractive({ useHandCursor: true });
  const lab = s.add.text(640, 530, 'Back to menu', { fontFamily: FONT, fontSize: '18px', color: C.inkBright }).setOrigin(0.5);
  c.add([dim, kicker, title, time, down, tbc, btn, lab]);
  c.setAlpha(0);
  s.endScreen = c; s.endLinesText = 'b1';
  s.tweens.add({ targets: c, alpha: 1, duration: 600 });
  try { sfx('win'); } catch { /* */ }
  const go = () => backToTitle(s);
  btn.on('pointerdown', go); dim.on('pointerdown', go);
}
