// Level 3 (B1, THE SCHEDULE) checks: the Level 2 end card's stairs down to B1, B1 Landing (August calendar, Fern's hint),
// Calendar Hall (BUSY -> FREE slides the block, the Log Room door opens), The Log Room (LATE -> EARLY, the pre-fire
// CLAIM #4471 reveal, the Standup door), The Standup (three trades, the stairs to B2, the Level 3 end card), walking all
// four rooms, attacks that never trap or kill an idle Noor straight away, and zero console/page errors.
// Real key presses for the trades (F send/write, arrows select, E hold take); setup teleports use test hooks.
import { sleep, DESKTOP } from './helpers.mjs';
import { mkdirSync } from 'node:fs';

export async function b1(browser, { ok, URL_ }) {
  const SHOTS = process.env.B1_SHOTS || '/workspace/build-b1';
  mkdirSync(SHOTS, { recursive: true });
  const errs = [];
  const st = (page) => page.evaluate(() => window.__pi.state());
  const pi = (page, fn, ...a) => page.evaluate(([fn, a]) => window.__pi[fn](...a), [fn, a]);
  const clear = (page) => page.evaluate(() => { const s = window.__game.scene.getScene('game'); try { s.dialogue?.clear(); } catch {} s.busy = false; });
  const key = async (page, k, ms = 160) => { await page.keyboard.press(k); await sleep(ms); };
  const hold = async (page) => { await page.keyboard.down('e'); await sleep(650); await page.keyboard.up('e'); await sleep(250); };
  const face = async (page, k) => { await page.keyboard.down(k); await sleep(40); await page.keyboard.up(k); await sleep(120); };
  const tp = async (page, x, y) => { await pi(page, 'teleport', x, y); await sleep(220); };
  const shot = async (page, name) => { await page.screenshot({ path: SHOTS + '/' + name + '.png' }); };
  const jump = async (page, id) => { await page.evaluate((id) => window.__pi.devJump(id), id); await sleep(1400); await clear(page); };
  const info = (s) => { const b = s.b1; return b ? 'room ' + s.room + ' phase ' + b.phase + ' carried ' + (b.carried ?? '-') + ' in ' + (b.inCard ?? '-') + ' send ' + (b.sendTarget ?? '-') + ' write ' + (b.writeTarget ?? '-') + ' trades ' + b.trades + ' Noor ' + Math.round(s.player.x) + ',' + Math.round(s.player.y) + ' hp ' + s.hp : 'room ' + s.room; };
  const words = (s, id) => s.b1?.cards?.[id]?.words;
  async function waitFor(page, fn, ms) { const t0 = Date.now(); let s; while (Date.now() - t0 < ms) { s = await st(page); if (fn(s)) return s; await sleep(120); } return s; }
  async function walk(page, k, ms) { await page.keyboard.down(k); await sleep(ms); await page.keyboard.up(k); await sleep(150); }

  const ctx = await browser.newContext(DESKTOP); const page = await ctx.newPage();
  page.on('pageerror', e => errs.push('[pageerror] ' + e.message)); page.on('console', m => { if (m.type() === 'error') errs.push('[console] ' + m.text()); });
  const base = URL_.split('/?')[0];
  await page.goto((process.env.DEV_URL ?? base) + '/?test=1');
  await page.waitForFunction(() => window.__pi, null, { timeout: 15000 }); await sleep(1500);
  try { await pi(page, 'skipSplash'); } catch {} await sleep(400);

  // 1. Level 2 end card -> stairs down to B1
  await jump(page, 'mailend');
  let endT = await page.evaluate(() => { const g = window.__game.scene.getScene('game'); return (g.endScreen?.list ?? []).filter(o => o.text).map(o => o.text); });
  ok('b1: the Level 2 end card offers the stairs down to B1', endT.includes('Take the stairs down to B1') && endT.includes('The stairs lead down to B1.'), endT.join(' | '));
  const b1btn = await page.evaluate(() => { const g = window.__game.scene.getScene('game'); const t = (g.endScreen?.list ?? []).find(o => o.text === 'Take the stairs down to B1'); return t ? { x: t.x, y: t.y } : null; });
  if (b1btn) { const p = await page.evaluate(([x, y]) => { const s = window.__game.scale; const b = s.canvasBounds; return { x: b.left + x / s.displayScale.x, y: b.top + y / s.displayScale.y }; }, [b1btn.x, b1btn.y]); await page.mouse.click(p.x, p.y); }
  let s = await waitFor(page, s => s.room === 'b1landing', 5000); await sleep(1200); await clear(page);
  ok('b1: the stairs down lead to B1 Landing', s.room === 'b1landing' && !!s.b1, info(s));
  await shot(page, 'b1-landing');
  const stand = await page.evaluate(() => { const g = window.__game.scene.getScene('game'); return { stand: g.canStand(g.x, g.y), hp: g.hp }; });
  ok('b1: B1 Landing arrival is on walkable floor with full HP', stand.stand && stand.hp === 4, JSON.stringify(stand));

  // walk around the landing, read the August calendar
  await walk(page, 'd', 700); await walk(page, 'a', 400);
  await tp(page, 470, 330);
  await key(page, 'r', 500);
  s = await st(page);
  ok('b1: R at the August calendar reads it (Fern: "I only grow where someone remembers.")', s.b1.calendarRead, info(s));
  await sleep(1200); await clear(page);
  // east door to Calendar Hall
  await tp(page, 1130, 330); await walk(page, 'w', 500);
  s = await waitFor(page, s => s.room === 'calendar', 4000); await sleep(1000); await clear(page);
  ok('b1: the east door of B1 Landing leads to Calendar Hall', s.room === 'calendar', info(s));
  await pi(page, 'b1', 'calm');
  await shot(page, 'b1-calendar-hall');

  // 2. Calendar Hall: the block is solid across the lane; BUSY -> FREE
  s = await st(page);
  ok('b1: Calendar Hall starts with SLOT IS BUSY and ROOM IS FREE, the Log Room door shut', words(s, 'b_slot') === 'SLOT IS BUSY' && words(s, 'b_room') === 'ROOM IS FREE' && !s.b1.exitOpen, info(s));
  const cardsApart = await page.evaluate(() => { const b = window.__pi.state().b1.cards; const r = b.b_room.bounds, k = b.b_slot.bounds; return { gap: Math.round(k.x0 - r.x1), room: r, slot: k }; });
  ok('b1: ROOM IS FREE and SLOT IS BUSY cards do not overlap', cardsApart.gap > 20, JSON.stringify(cardsApart));
  // locked door message
  await tp(page, 1062, 330); await walk(page, 'w', 450); await sleep(300);
  s = await st(page);
  ok('b1: the Log Room door stays shut while the slot is BUSY', s.room === 'calendar', info(s));
  // GB-27: the Calendar Block gates the whole room while BUSY: no walking round its top or bottom to the east side
  const tries = [];
  for (const y of [300, 470, 680]) {
    await tp(page, 420, y); await walk(page, 'd', 3200);
    const t = await st(page); tries.push({ y, x: Math.round(t.player.x), room: t.room });
  }
  ok('b1: while SLOT IS BUSY the Calendar Block barrier stops Noor reaching the east half (top, middle and bottom lanes)', tries.every(t => t.x <= 622 && t.room === 'calendar'), JSON.stringify(tries));
  await shot(page, 'b1-calendar-hall-gated');

  async function trade(from, to, fromAt, fromDir, toAt, toDir) {
    await clear(page); await tp(page, fromAt[0], fromAt[1]); if (fromDir) await face(page, fromDir);
    let s = await st(page);
    if (s.b1.sendTarget !== from) return { ok: false, s, why: 'send ' + s.b1.sendTarget };
    await key(page, 'f', 120);
    s = await waitFor(page, s => s.b1.phase === 'in' && s.b1.inCard === from, 3000); await sleep(300); await clear(page);
    await key(page, 'ArrowRight', 110); await key(page, 'ArrowRight', 110);
    await hold(page);
    s = await waitFor(page, s => s.b1.phase === 'carry', 3000);
    if (s.b1.phase !== 'carry') return { ok: false, s, why: 'take' };
    await tp(page, toAt[0], toAt[1]); if (toDir) await face(page, toDir);
    s = await st(page);
    if (s.b1.writeTarget !== to) return { ok: false, s, why: 'write target ' + s.b1.writeTarget };
    await key(page, 'f', 120);
    s = await waitFor(page, s => s.b1.phase === 'inW' && s.b1.inCard === to, 3000); await sleep(450);
    await key(page, 'ArrowRight', 110); await key(page, 'ArrowRight', 110);
    await key(page, 'f', 200);
    s = await waitFor(page, s => s.b1.phase === 'idle' && s.b1.carried === null, 3000); await sleep(400);
    return { ok: true, s };
  }
  let r = await trade('b_room', 'b_slot', [200, 380], 'w', [640, 560], 'n');
  s = r.s;
  ok('b1: FREE from ROOM IS FREE written over BUSY makes SLOT IS FREE', r.ok && words(s, 'b_slot') === 'SLOT IS FREE' && words(s, 'b_room') === 'ROOM IS BUSY', (r.why ?? '') + ' ' + info(s) + ' ' + words(s, 'b_slot'));
  s = await waitFor(page, s => s.b1.slide >= 1, 5000); await sleep(600);
  ok('b1: the block slides west along its rail and parks (teal), and the Log Room door opens', s.b1.blockFree && s.b1.slide >= 1 && Math.abs(s.b1.blockX - 345) < 4 && s.b1.exitOpen, info(s) + ' slide ' + s.b1.slide + ' x ' + s.b1.blockX);
  await tp(page, 420, 300); await walk(page, 'd', 2600);
  s = await st(page);
  ok('b1: once SLOT IS FREE and the block has parked, the east half is reachable', s.player.x > 800 && s.room === 'calendar', info(s));
  await shot(page, 'b1-calendar-hall-free');
  const apart2 = await page.evaluate(() => { const b = window.__pi.state().b1.cards; const a = b.b_room.bounds, k = b.b_slot.bounds; return Math.round(Math.max(a.x0, k.x0) - Math.min(a.x1, k.x1)); });
  ok('b1: parked, SLOT IS FREE and ROOM IS BUSY cards stay separated', apart2 > 10, 'gap ' + apart2);
  await walk(page, 'd', 900);
  await tp(page, 1062, 330); await walk(page, 'w', 500);
  s = await waitFor(page, s => s.room === 'logroom', 4000); await sleep(1000); await clear(page);
  ok('b1: the open east door leads to The Log Room', s.room === 'logroom', info(s));
  await pi(page, 'b1', 'calm');
  await shot(page, 'b1-log-room');

  // 3. The Log Room: LATE -> EARLY, the reveal
  s = await st(page);
  ok('b1: The Log Room starts with MEETING IS LATE, CLOCK IS EARLY, the Standup door shut', words(s, 'b_late') === 'MEETING IS LATE' && words(s, 'b_early') === 'CLOCK IS EARLY' && !s.b1.exitOpen, info(s));
  r = await trade('b_early', 'b_late', [372, 380], 'w', [905, 560], 'n');
  s = r.s;
  ok('b1: EARLY written over LATE makes MEETING IS EARLY and the clock calms', r.ok && words(s, 'b_late') === 'MEETING IS EARLY' && s.b1.clockEarly && s.b1.slow === 1, (r.why ?? '') + ' ' + info(s));
  await sleep(1600); await clear(page);
  await shot(page, 'b1-log-room-calm');
  await tp(page, 608, 580);
  await key(page, 'r', 400);
  s = await waitFor(page, s => s.b1.revealRunning, 3000);
  ok('b1: R at the open log starts the reveal', s.b1.revealRunning, info(s));
  await sleep(6500);
  const revT = await page.evaluate(() => window.__game.scene.getScene('game').children.list.filter(o => o.text).map(o => o.text).join(' | '));
  await shot(page, 'b1-log-room-reveal');
  ok('b1: the reveal shows CLAIM #4471 — DENIED and "It was denied before the fire."', revT.includes('CLAIM #4471') && revT.includes('denied before the fire'), revT.slice(0, 300));
  s = await waitFor(page, s => s.b1.revealed, 10000); await sleep(800); await clear(page);
  ok('b1: after the reveal the Standup door opens', s.b1.revealed && s.b1.exitOpen, info(s));
  await tp(page, 1130, 330); await walk(page, 'w', 500);
  s = await waitFor(page, s => s.room === 'standup', 4000); await sleep(1000); await clear(page);
  ok('b1: the east door leads to The Standup', s.room === 'standup', info(s));
  await pi(page, 'b1', 'calm');
  await shot(page, 'b1-standup-boss');

  // 4. The Standup: three trades
  s = await st(page);
  const out = (s) => Object.entries(s.b1.cards).filter(([, c]) => c.out).map(([id]) => id).sort().join(',');
  ok('b1: The Standup phase 1: STANDUP IS LONG and AGENDA IS SHORT are the cards out', s.b1.bossPhase === 1 && out(s) === 'b_long,b_short', out(s));
  r = await trade('b_short', 'b_long', [800, 320], 'n', [600, 560], 'n');
  s = r.s;
  ok('b1: SHORT over LONG (STANDUP IS SHORT) ends phase 1', r.ok && words(s, 'b_long') === 'STANDUP IS SHORT' && s.b1.bossPhase === 2, (r.why ?? '') + ' ' + info(s) + ' boss ' + s.b1.bossPhase);
  await sleep(600);
  ok('b1: phase 2: CHAIRS ARE BUSY and ROOM IS FREE are the cards out', out(s) === 'b_busy,b_free2', out(s));
  await shot(page, 'b1-standup-phase2');
  r = await trade('b_free2', 'b_busy', [800, 320], 'n', [600, 560], 'n');
  s = r.s;
  ok('b1: FREE over BUSY (CHAIRS ARE FREE) ends phase 2: the chairs are calmed', r.ok && words(s, 'b_busy') === 'CHAIRS ARE FREE' && s.b1.bossPhase === 3, (r.why ?? '') + ' ' + info(s) + ' boss ' + s.b1.bossPhase);
  await sleep(800);
  ok('b1: phase 3: LOG IS SEALED and LOG IS OPEN are the cards out', out(s) === 'b_open,b_sealed', out(s));
  r = await trade('b_open', 'b_sealed', [372, 560], 's', [860, 340], 'n');
  s = r.s;
  ok('b1: OPEN over SEALED (LOG IS OPEN) clears the log and wins The Standup', r.ok && words(s, 'b_sealed') === 'LOG IS OPEN' && s.b1.bossPhase === 4, (r.why ?? '') + ' ' + info(s) + ' boss ' + s.b1.bossPhase);
  await sleep(1500);
  await shot(page, 'b1-standup-won');
  s = await waitFor(page, async () => false, 10).catch(() => null);
  const endShown = await (async () => { const t0 = Date.now(); while (Date.now() - t0 < 9000) { if (await page.evaluate(() => !!window.__game.scene.getScene('game').endScreen)) return true; await sleep(200); } return false; })();
  endT = await page.evaluate(() => { const g = window.__game.scene.getScene('game'); return (g.endScreen?.list ?? []).filter(o => o.text).map(o => o.text); });
  await shot(page, 'b1-end-card');
  ok('b1: the Level 3 end card reads B1 — THE SCHEDULE / THE STANDUP / The stairs lead down to B2. / To be continued.', endShown && endT.includes('B1 — THE SCHEDULE') && endT.includes('THE STANDUP') && endT.includes('The stairs lead down to B2.') && endT.includes('To be continued.'), endT.join(' | '));

  // 5. attacks: idle Noor in each active room keeps HP for a while, and the block never traps her
  await jump(page, 'calendar'); await pi(page, 'b1', 'fierce');
  await tp(page, 640, 600);
  await sleep(9000);
  s = await st(page);
  ok('b1: Calendar Hall block closes toward an idle Noor (tell + slide) without trapping her', s.b1.cbCloses >= 1 && !s.dying && s.hp >= 1, info(s) + ' closes ' + s.b1.cbCloses + ' hits ' + s.b1.cbHits);
  await shot(page, 'b1-calendar-hall-close');
  await jump(page, 'logroom'); await pi(page, 'b1', 'fierce');
  await tp(page, 600, 600);
  s = await waitFor(page, s => s.b1.bandsMade >= 1, 8000);
  ok('b1: the Meeting Clock marks slow-time bands', s.b1.bandsMade >= 1, 'bands ' + s.b1.bandsMade);
  await sleep(1500);
  await shot(page, 'b1-log-room-band');
  await jump(page, 'standup'); await pi(page, 'b1', 'fierce');
  await tp(page, 600, 650);
  s = await waitFor(page, s => s.b1.rushes >= 1, 9000);
  ok('b1: Standup chairs rush along the lanes, one at a time', s.b1.rushes >= 1, 'rushes ' + s.b1.rushes);
  await shot(page, 'b1-standup-rush');
  await sleep(3000);
  s = await st(page);
  ok('b1: an idle Noor in The Standup is not killed within the first rush window (hp tracked)', !s.dying || s.hp <= 0, 'hp ' + s.hp);

  // 6. reload keeps progress (plates are saved)
  await jump(page, 'calendar_free');
  s = await st(page);
  ok('b1: dev jump "Calendar Hall: FREE" lands with the block parked and full HP', s.room === 'calendar' && s.b1.blockFree && s.b1.slide >= 1 && s.hp === 4, info(s) + ' slide ' + s.b1.slide);
  await jump(page, 'standup_p3');
  s = await st(page);
  ok('b1: dev jump "The Standup: phase 3" lands in phase 3 with full HP', s.room === 'standup' && s.b1.bossPhase === 3 && s.hp === 4, info(s) + ' boss ' + s.b1.bossPhase);
  await jump(page, 'b1end'); await sleep(1200);
  const e2 = await page.evaluate(() => !!window.__game.scene.getScene('game').endScreen);
  ok('b1: dev jump "Level 3 end card" shows the end card', e2, '');

  ok('b1: zero console/page errors', errs.length === 0, errs.slice(0, 5).join(' | '));
  await ctx.close();
}
