// Mailroom M0 (Level 2, FLOOR 1 — THE MAILROOM) checks: the stairs down from Level 1, the Caret's reach across the chute,
// Reply-All's grey letterless copies (they fold and slide back on ONE), the belt words (EAST carries Noor over the chute),
// UNREAD -> READ opening the Outbox door, the Outbox end card, per-room ambience, soft-locks, and no console errors.
// Real key presses for the puzzles (F send/write, arrows select, E hold take, Q recall); setup teleports use test hooks.
import { sleep, DESKTOP } from './helpers.mjs';

export async function mailroom(browser, { ok, st, pi, waitFor, URL_ }) {
  const SHOTS = process.env.MAIL_SHOTS;   // optional: a folder for review stills
  const clear = (page) => page.evaluate(() => { const s = window.__game.scene.getScene('game'); try { s.dialogue?.clear(); } catch {} s.busy = false; });
  const key = async (page, k, ms = 160) => { await page.keyboard.press(k); await sleep(ms); };
  const hold = async (page) => { await page.keyboard.down('e'); await sleep(650); await page.keyboard.up('e'); await sleep(250); };
  const face = async (page, k) => { await page.keyboard.down(k); await sleep(40); await page.keyboard.up(k); await sleep(120); };
  const tp = async (page, x, y) => { await pi(page, 'teleport', x, y); await sleep(220); };
  const shot = async (page, name) => { if (SHOTS) await page.screenshot({ path: SHOTS + '/' + name + '.png' }); };
  const info = (s) => { const m = s.mail; return m ? 'room ' + s.room + ' phase ' + m.phase + ' carried ' + (m.carried ?? '-') + ' in ' + (m.inCard ?? '-') + ' send ' + (m.sendTarget ?? '-') + ' write ' + (m.writeTarget ?? '-') + ' trades ' + m.trades + ' Noor ' + Math.round(s.player.x) + ',' + Math.round(s.player.y) : 'room ' + s.room; };
  const words = (s, id) => s.mail?.cards?.[id]?.words;
  async function fresh(errs) {
    const ctx = await browser.newContext(DESKTOP); const page = await ctx.newPage();
    page.on('pageerror', e => errs.push('[pageerror] ' + e.message)); page.on('console', m => { if (m.type() === 'error') errs.push('[console] ' + m.text()); });
    await page.goto(URL_);
    await page.waitForFunction(() => window.__pi, null, { timeout: 15000 });
    try { await pi(page, 'skipSplash'); } catch {} await sleep(400);
    await pi(page, 'newGame');
    await page.waitForFunction(() => { try { return window.__pi.state().screen === 'game' && window.__pi.state().room === 'office'; } catch { return false; } }, null, { timeout: 15000 });
    await sleep(500); try { await pi(page, 'skipIntro'); } catch {} await sleep(600);
    return { ctx, page };
  }
  // open a card with F from where Noor stands (the room picks the card in reach she faces), pick the slot, hold E to take
  async function take(page, id, at, dir) {
    await clear(page); await tp(page, at[0], at[1]); if (dir) await face(page, dir);
    let s = await st(page);
    if (s.mail.sendTarget !== id) return { ok: false, s };
    await key(page, 'f', 120);
    s = await waitFor(page, s => s.mail.phase === 'in' && s.mail.inCard === id, 3000); await sleep(300); await clear(page);
    await key(page, 'ArrowRight', 110); await key(page, 'ArrowRight', 110);
    await hold(page);
    s = await waitFor(page, s => s.mail.phase === 'carry', 3000);
    return { ok: s.mail.phase === 'carry', s };
  }
  async function write(page, id, at, dir) {
    await clear(page); if (at) await tp(page, at[0], at[1]); if (dir) await face(page, dir);
    let s = await st(page);
    if (s.mail.writeTarget !== id) return { ok: false, s };
    await key(page, 'f', 120);
    s = await waitFor(page, s => s.mail.phase === 'inW' && s.mail.inCard === id, 3000); await sleep(450);
    await key(page, 'ArrowRight', 110); await key(page, 'ArrowRight', 110); await key(page, 'f', 400);
    s = await waitFor(page, s => s.mail.phase === 'idle' && s.mail.carried === null, 3000);
    if (s.mail.phase === 'inW') { await key(page, 'f', 400); s = await waitFor(page, s => s.mail.phase === 'idle' && s.mail.carried === null, 3000); }   // a press that landed during the Caret's settle is held, as for a player: press again
    return { ok: true, s };
  }

  // ---------------------------------------------------------------- 1. Level 1's end screen -> the stairs down -> the Stairwell
  const errs = [];
  const { ctx, page } = await fresh(errs);
  await pi(page, 'goto', 'message'); await sleep(1500);
  await pi(page, 'endScreen'); await sleep(700);
  let s = await st(page);
  const endText = await page.evaluate(() => { const g = window.__game.scene.getScene('game'); return (g.endScreen?.list ?? []).filter(o => o.text).map(o => o.text); });
  ok('mailroom: Level 1 complete screen offers the stairs down', endText.includes('Take the stairs down') && endText.includes('Back to menu'), endText.join(' | '));
  await page.mouse.click(640, 600); await sleep(1600);
  s = await waitFor(page, s => s.room === 'stairwell', 4000);
  ok('mailroom: the stairs down lead to the Stairwell (FLOOR 1 — THE MAILROOM)', s.room === 'stairwell', 'room ' + s.room);
  const roomPath = await page.evaluate(() => { const g = window.__game.scene.getScene('game'); return g.room.path + ' / ' + g.room.heading; });
  ok('mailroom: the Stairwell sits on ~/floor-1/', roomPath.startsWith('~/floor-1/'), roomPath);
  ok('mailroom: the Stairwell plays its own bed', s.ambience === 'stairwell', 'ambience ' + s.ambience);
  await sleep(2600); await clear(page); await shot(page, 'mr_stairwell');
  await tp(page, 945, 250); await page.keyboard.down('w'); s = await waitFor(page, s => s.room === 'sorting', 3000); await page.keyboard.up('w');
  ok('mailroom: the Stairwell door opens on the Sorting Hall', s.room === 'sorting', info(s));
  await sleep(1800); await clear(page);
  s = await st(page);
  ok('mailroom: the Sorting Hall plays its own bed', s.ambience === 'sorting', 'ambience ' + s.ambience);
  const amb = await page.evaluate(() => window.__pi.state().ambErrors);
  ok('mailroom: no ambience load errors', !amb || amb.length === 0, JSON.stringify(amb));

  // ---------------------------------------------------------------- 2. Reply-All's copies
  s = await waitFor(page, s => s.mail.copies.length > 0, 7000);
  const c0 = s.mail.copies[0];
  ok('mailroom: Reply-All spits a copy onto a belt', !!c0 && s.mail.copiesMade >= 1, JSON.stringify(s.mail.copies));
  ok('mailroom: copies are grey, shadowless and carry no letters', !!c0 && s.mail.copies.every(c => c.grey && c.shadowless && c.letters === 0 && !c.tinted && c.cardDrawn === 0), JSON.stringify(s.mail.copies));
  await shot(page, 'mr_sorting');
  ok('mailroom: belt words start WEST (both belts carry west)', s.mail.beltA === -1 && s.mail.beltB === -1 && words(s, 'm_beltA') === 'BELT RUNS WEST', words(s, 'm_beltA'));
  // a copy tears on one hit
  await pi(page, 'mail', 'spit'); s = await waitFor(page, s => s.mail.copies.some(c => c.st === 'ride' || c.st === 'walk'), 3000);
  const torn0 = s.mail.copiesTorn;
  for (let i = 0; i < 12 && s.mail.copiesTorn === torn0; i++) {
    const c = s.mail.copies.find(c => c.st === 'ride' || c.st === 'walk'); if (!c) { await sleep(300); s = await st(page); continue; }
    await tp(page, c.x - 50, c.y + 6); await face(page, 'd'); await key(page, 'j', 260); s = await st(page);
  }
  ok('mailroom: one hit tears a copy', s.mail.copiesTorn > torn0, 'torn ' + s.mail.copiesTorn);
  await sleep(400);

  // ---------------------------------------------------------------- 3. the Caret reaches across the chute: EXIT IS EAST -> belt A
  let r = await take(page, 'm_exit', [540, 232], 'd');
  ok('mailroom: the Caret reaches the EXIT card across the chute and takes EAST', r.ok && r.s.mail.carried === 'EAST', info(r.s));
  s = await st(page);
  ok('mailroom: holding shows the word on a slip over the Caret (no rings)', !!s.mail.slip && s.mail.slip.text === 'EAST', JSON.stringify(s.mail.slip));
  // soft-lock: Q while carrying sends the word home and nothing changes
  await key(page, 'q', 900); s = await waitFor(page, s => s.mail.phase === 'idle', 3000);
  ok('mailroom softlock: Q while carrying puts EAST back (no plate changed)', s.mail.carried === null && words(s, 'm_exit') === 'EXIT IS EAST' && words(s, 'm_beltA') === 'BELT RUNS WEST', info(s));
  r = await take(page, 'm_exit', [540, 232], 'd');
  s = await st(page);
  if (r.ok) await shot(page, 'mr_holding');
  r = await write(page, 'm_beltA', [430, 400], 'w');
  s = r.s;
  ok('mailroom: EAST written into belt A turns it (BELT RUNS EAST, the exit card takes WEST)', s.mail.beltA === 1 && words(s, 'm_beltA') === 'BELT RUNS EAST' && words(s, 'm_exit') === 'EXIT IS WEST', info(s) + ' ' + words(s, 'm_beltA') + ' / ' + words(s, 'm_exit'));
  // the belt carries Noor east over the chute (walking against a west belt gets nowhere was the problem before)
  await clear(page); await tp(page, 380, 287); await sleep(2800); s = await st(page);
  ok('mailroom: belt A carries Noor east over the chute', s.player.x > 740, 'Noor x ' + Math.round(s.player.x) + ' on ' + s.mail.noorOnBelt);
  const xAfter = s.player.x;
  ok('mailroom: Noor cannot stand in the chute', !(await pi(page, 'canStand', 640, 420)), '');
  void xAfter;

  // ---------------------------------------------------------------- 4. ONE over ALL: the copies fold and slide back
  await pi(page, 'mail', 'spit'); await sleep(300); await pi(page, 'mail', 'spit');
  s = await waitFor(page, s => s.mail.copies.filter(c => c.st !== 'gone').length >= 1, 3000);
  const live0 = s.mail.copies.length;
  r = await take(page, 'm_slot', [440, 300], 'w');
  ok('mailroom: the lit cubby gives ONE', r.ok && r.s.mail.carried === 'ONE', info(r.s));
  await tp(page, 900, 600);
  let sawFold = false, sawSlide = false;
  r = await write(page, 'm_reply', null, 'w');
  for (let i = 0; i < 20; i++) { s = await st(page); if (s.mail.copies.some(c => c.st === 'fold')) sawFold = true; if (s.mail.copies.some(c => c.st === 'slide')) sawSlide = true; if (sawSlide) break; await sleep(90); }
  ok('mailroom: ONE written over ALL (REPLY IS ONE, the cubby keeps ALL)', s.mail.replyOne && words(s, 'm_reply') === 'REPLY IS ONE' && words(s, 'm_slot') === 'SLOT IS ALL', words(s, 'm_reply') + ' / ' + words(s, 'm_slot'));
  if (SHOTS) await shot(page, 'mr_fold');
  ok('mailroom: the copies fold like letters and slide back along the belts', live0 > 0 && sawFold && sawSlide, 'live ' + live0 + ' fold ' + sawFold + ' slide ' + sawSlide);
  s = await waitFor(page, s => s.mail.copies.length === 0, 5000);
  ok('mailroom: every copy is gone back into the stack, and no new ones come', s.mail.copies.length === 0 && s.mail.copiesFolded >= 1, 'copies ' + s.mail.copies.length + ' folded ' + s.mail.copiesFolded);
  await sleep(4500); s = await st(page);
  ok('mailroom: Reply-All stops spitting on ONE', s.mail.copies.length === 0, JSON.stringify(s.mail.copies));

  // ---------------------------------------------------------------- 5. the Dead Letter Office: STAMP IS READ -> BADGE IS UNREAD
  await tp(page, 1192, 214); await page.keyboard.down('w'); s = await waitFor(page, s => s.room === 'deadletter', 3000); await page.keyboard.up('w');
  ok('mailroom: the Sorting Hall door leads to the Dead Letter Office', s.room === 'deadletter', info(s));
  await sleep(1800); await clear(page); s = await st(page);
  ok('mailroom: the Dead Letter Office plays its own bed', s.ambience === 'deadletter', 'ambience ' + s.ambience);
  ok('mailroom: the Outbox door is shut while the badge is UNREAD', s.mail.door && !s.mail.exitOpen, info(s));
  await tp(page, 1190, 240); await page.keyboard.down('w'); await sleep(900); await page.keyboard.up('w'); s = await st(page);
  ok('mailroom: Noor cannot walk through the shut Outbox door', s.room === 'deadletter', info(s));
  const st0 = s.mail.ubStage; await pi(page, 'mail', 'grow'); s = await st(page);
  ok('mailroom: the Unread Badge grows a stage', s.mail.ubStage === st0 + 1, 'stage ' + st0 + ' -> ' + s.mail.ubStage);
  await shot(page, 'mr_deadletter');
  r = await take(page, 'm_stamp', [300, 470], 's');
  ok('mailroom: the stamp rack gives READ', r.ok && r.s.mail.carried === 'READ', info(r.s));
  // soft-lock: dying while carrying snaps the word home
  await page.evaluate(() => window.__game.scene.getScene('game').die()); await sleep(2600); await clear(page);
  s = await st(page);
  ok('mailroom softlock: dying while carrying puts READ back', (s.mail?.carried ?? null) === null && words(s, 'm_stamp') === 'STAMP IS READ' && words(s, 'm_badge') === 'BADGE IS UNREAD', info(s));
  await sleep(800); await clear(page);
  r = await take(page, 'm_stamp', [300, 470], 's');
  r = await write(page, 'm_badge', [1020, 620], 'w');
  s = await waitFor(page, s => !s.mail.door, 3000);
  ok('mailroom: READ written into the badge (BADGE IS READ) opens the Outbox door', s.mail.read && words(s, 'm_badge') === 'BADGE IS READ' && !s.mail.door && s.mail.exitOpen, info(s) + ' ' + words(s, 'm_badge'));
  await sleep(1200); await clear(page); await shot(page, 'mr_deadletter_open');

  // ---------------------------------------------------------------- 6. the Outbox hall and the end
  await tp(page, 1190, 230); await page.keyboard.down('w'); s = await waitFor(page, s => s.room === 'outbox', 3000); await page.keyboard.up('w');
  ok('mailroom: the open door leads to the Outbox hall', s.room === 'outbox', info(s));
  await sleep(1500); await clear(page); s = await st(page);
  ok('mailroom: the Outbox plays its own bed', s.ambience === 'outbox', 'ambience ' + s.ambience);
  ok('mailroom: the terminal types by itself while Noor is far', s.mail.typingVol > 0.05, 'vol ' + s.mail.typingVol);
  await tp(page, 820, 500); await sleep(1600); s = await st(page);
  ok('mailroom: the typing stops when Noor comes near', s.mail.typingVol < 0.02 && (s.mail.term ?? '').length > 0, 'vol ' + s.mail.typingVol + ' term "' + s.mail.term + '"');
  await shot(page, 'mr_outbox');
  await page.keyboard.down('d'); s = await waitFor(page, s => s.mail.ended, 3000); await page.keyboard.up('d');
  ok('mailroom: the reader gate ends the part', s.mail.ended, info(s));
  await sleep(3800);
  const endT = await page.evaluate(() => { const g = window.__game.scene.getScene('game'); return (g.endScreen?.list ?? []).filter(o => o.text).map(o => o.text); });
  ok('mailroom: the end card reads FLOOR 1 — THE MAILROOM / THE OUTBOX / To be continued.', endT.some(t => t.includes('THE MAILROOM')) && endT.includes('THE OUTBOX') && endT.includes('To be continued.'), endT.join(' | '));
  await shot(page, 'mr_end');
  ok('mailroom: no console errors through the floor', errs.length === 0, errs.slice(0, 4).join(' | '));
  await ctx.close();

  // ---------------------------------------------------------------- 7. soft-lock: leaving the room while carrying
  const errs2 = [];
  const b = await fresh(errs2);
  await pi(b.page, 'goto', 'sorting'); await sleep(2000); await clear(b.page);
  r = await take(b.page, 'm_slot', [440, 300], 'w');
  await pi(b.page, 'goto', 'stairwell'); await sleep(1500); await pi(b.page, 'goto', 'sorting'); await sleep(1800); await clear(b.page);
  s = await st(b.page);
  ok('mailroom softlock: leaving with ONE in hand puts it back', r.ok && s.mail.carried === null && words(s, 'm_slot') === 'SLOT IS ONE' && words(s, 'm_reply') === 'REPLY IS ALL', info(s));
  // a carried word cannot be written into a card that does not pair with it
  r = await take(b.page, 'm_slot', [440, 300], 'w');
  await tp(b.page, 430, 400); await face(b.page, 'w'); s = await st(b.page);
  ok('mailroom softlock: a belt card does not take ONE (only Reply-All does)', s.mail.writeTarget !== 'm_beltA' && s.mail.writeTarget !== 'm_beltB', info(s));
  await key(b.page, 'q', 900);
  ok('mailroom: no console errors in the soft-lock run', errs2.length === 0, errs2.slice(0, 4).join(' | '));
  await b.ctx.close();
}
