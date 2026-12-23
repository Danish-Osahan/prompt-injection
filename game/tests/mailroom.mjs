// Mailroom M0 (Level 2, FLOOR 1 — THE MAILROOM) checks: the stairs down from Level 1, the Caret's reach across the chute,
// Reply-All's grey letterless copies (they fold and slide back on ONE), the belt words (EAST carries Noor over the chute),
// UNREAD -> READ opening the Outbox door, the reader gate into the Inbox (the boss: three phases, each a trade), the Level 2
// end card (the stairs down to B1), per-room ambience, soft-locks, and no console errors.
// Real key presses for the puzzles (F send/write, arrows select, E hold take, Q recall); setup teleports use test hooks.
// The puzzle runs (1-7) turn Reply-All's and the Unread Badge's attacks off with mail('calm'); section 8 checks the attacks,
// the belt-to-belt EAST trade, the stand-still lines, the HUD corner, the Stairwell trolley and a touch run of the Caret.
import { sleep, DESKTOP, MOBILE, toPage } from './helpers.mjs';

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
  await pi(page, 'mail', 'calm');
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
  await page.keyboard.down('d'); s = await waitFor(page, s => s.room === 'inbox', 6000); await page.keyboard.up('d');
  ok('mailroom: the reader gate opens onto the Inbox (no end card at the gate)', s.room === 'inbox' && s.mail?.boss?.phase === 1 && !(await page.evaluate(() => !!window.__game.scene.getScene('game').endScreen)), info(s));
  await sleep(1800); await clear(page); await pi(page, 'mail', 'calm'); s = await st(page);
  const out = (s) => Object.entries(s.mail.cards).filter(([, c]) => c.out).map(([id]) => id).sort().join(',');
  ok('inbox: phase 1 — INBOX IS FULL, only the Inbox and shred bin cards are out, the counter counts', words(s, 'm_inbox') === 'INBOX IS FULL' && out(s) === 'm_bin,m_inbox' && /^UNREAD  1,2\d\d$/.test(s.mail.boss.counter) && s.mail.boss.trays && s.ambience === 'inbox', out(s) + ' ' + s.mail.boss.counter + ' amb ' + s.ambience);
  ok('inbox: the trays and the shred bin are solid', !(await pi(page, 'canStand', 731, 300)) && !(await pi(page, 'canStand', 250, 225)) && (await pi(page, 'canStand', 731, 420)), '');
  await shot(page, 'ib_phase1');
  const bedOk = await page.evaluate(() => window.__game.scene.getScene('game').cache.audio.exists('amb_inbox'));
  const beds = await page.evaluate(async () => { const dec = async (u) => { const b = await (await fetch(u)).arrayBuffer(); return Array.from(new Uint8Array(b.slice(0, 4096))).reduce((h, v) => (h * 31 + v) >>> 0, 7); }; return [await dec('assets/ambience/inbox.ogg'), await dec('assets/ambience/deadletter.ogg')]; });
  ok('inbox: the Inbox plays its own bed (inbox.ogg, not the Dead Letter Office bed)', s.ambience === 'inbox' && bedOk && beds[0] !== beds[1], 'amb ' + s.ambience + ' beds ' + beds.join('/'));
  r = await take(page, 'm_bin', [253, 360], 'w');
  ok('inbox: the shred bin gives EMPTY', r.ok && r.s.mail.carried === 'EMPTY', info(r.s));
  r = await write(page, 'm_inbox', [930, 470], 'w');
  s = await waitFor(page, s => s.mail.boss.phase === 2 && s.mail.boss.minis.filter(m => m.st === 'live').length === 3 && s.mail.boss.openAlpha > 0.95, 5000);
  ok('inbox: EMPTY over FULL (INBOX IS EMPTY) ends phase 1: the spill clears, three mail minions come out', words(s, 'm_inbox') === 'INBOX IS EMPTY' && words(s, 'm_bin') === 'BIN IS FULL' && s.mail.boss.phase === 2 && s.mail.boss.minis.filter(m => m.st === 'live').length === 3 && s.mail.boss.openAlpha > 0.95, info(s) + ' ' + JSON.stringify(s.mail.boss.minis));
  ok('inbox: phase 2 — SENDER IS UNKNOWN and the kept envelope are the cards out now', out(s) === 'm_env,m_sender' && words(s, 'm_sender') === 'SENDER IS UNKNOWN', out(s));
  ok('inbox: the minions are the small mail versions (letter stacks and a sealed envelope)', s.mail.boss.minis.filter(m => m.kind === 'ra').length === 2 && s.mail.boss.minis.filter(m => m.kind === 'ub').length === 1, JSON.stringify(s.mail.boss.minis));
  const mart = await page.evaluate(() => { const g = window.__game.scene.getScene('game'); const ms = (g.mail?.boss?.minis ?? []).filter(m => m.st !== 'gone'); return { keys: ms.map(m => m.spr?.texture?.key).sort().join(','), frames: ms.map(m => g.textures.get(m.spr.texture.key).frameTotal) }; });
  ok('inbox: the minions use their own art (ib_stack, ib_env), each with idle, tell, attack and fold frames', mart.keys === 'ib_env,ib_stack,ib_stack' && mart.frames.every(n => n >= 19), JSON.stringify(mart));
  const envY = await page.evaluate(() => { const g = window.__game.scene.getScene('game'); const c = g.mail?.boss?.envSpr; return c ? Math.round(c.y + c.displayHeight * (1 - c.originY)) : null; });
  ok('inbox: the kept envelope sits clear of the bottom HUD scrim (its bottom above y 560)', envY !== null && envY < 560, 'envelope bottom ' + envY);
  await sleep(1200); await clear(page); await shot(page, 'ib_phase2');
  // two hits tear a minion
  const tornB = s.mail.boss.torn;
  for (let i = 0; i < 10 && s.mail.boss.torn === tornB; i++) {
    const m = s.mail.boss.minis.find(m => m.st === 'live' && m.kind === 'ra'); if (!m) break;
    await tp(page, m.x - 54, m.y + 4); await face(page, 'd'); await key(page, 'j', 420); s = await st(page);
  }
  ok('inbox: J tears a minion in two hits', s.mail.boss.torn === tornB + 1, 'torn ' + s.mail.boss.torn);
  r = await take(page, 'm_env', [290, 570], 'w');
  ok('inbox: the kept envelope gives PAPA', r.ok && r.s.mail.carried === 'PAPA', info(r.s));
  r = await write(page, 'm_sender', [930, 470], 'w');
  s = await waitFor(page, s => s.mail.boss.phase === 3 && s.mail.boss.minis.length === 0 && s.mail.boss.counter === 'UNREAD  1', 4000);
  ok('inbox: PAPA over UNKNOWN (SENDER IS PAPA) folds every minion; the counter drops to 1', words(s, 'm_sender') === 'SENDER IS PAPA' && s.mail.boss.phase === 3 && s.mail.boss.minis.length === 0 && s.mail.boss.folded >= 2 && s.mail.boss.counter === 'UNREAD  1', info(s) + ' ' + s.mail.boss.counter + ' folded ' + s.mail.boss.folded);
  ok('inbox: phase 3 — MESSAGE IS UNREAD, and the envelope now reads ENVELOPE IS READ (READ comes from the partner card)', out(s) === 'm_kept,m_message' && words(s, 'm_message') === 'MESSAGE IS UNREAD' && words(s, 'm_kept') === 'ENVELOPE IS READ', out(s));
  const atk3 = s.mail.boss.volleys + s.mail.boss.miniBlasts + s.mail.boss.miniPings;
  await pi(page, 'mail', 'fierce'); await sleep(2500); s = await st(page); await pi(page, 'mail', 'calm');
  ok('inbox: phase 3 has no attacks', s.mail.boss.volleys + s.mail.boss.miniBlasts + s.mail.boss.miniPings === atk3, 'attacks ' + atk3);
  await clear(page); await shot(page, 'ib_phase3');
  r = await take(page, 'm_kept', [290, 570], 'w');
  ok('inbox: the envelope gives READ', r.ok && r.s.mail.carried === 'READ', info(r.s));
  r = await write(page, 'm_message', [820, 420], 'w');
  s = await waitFor(page, s => s.mail.boss.done, 3000);
  ok('inbox: READ over UNREAD (MESSAGE IS READ): Noor reads it; the letter itself is never shown', words(s, 'm_message') === 'MESSAGE IS READ' && s.mail.boss.done && s.mail.boss.reading && s.mail.boss.counter === 'UNREAD  0', info(s));
  const shown = await page.evaluate(() => window.__game.scene.getScene('game').children.list.filter(o => o.text && /Dear|Noor,|Love,|Papa\n/.test(o.text)).length);
  ok('inbox: no letter text appears on screen (Papa\'s message stays implied)', shown === 0, 'texts ' + shown);
  await sleep(1200);
  const rp = await page.evaluate(() => { const g = window.__game.scene.getScene('game'); const b = g.mail?.boss; return { reading: b?.reading, pose: b?.state().readPose, snd: g.cache.audio.exists('ib_read') }; });
  ok('inbox: the reading beat stages Noor sitting with the letter, with its own soft paper sound', rp.reading && rp.pose && rp.snd, JSON.stringify(rp));
  await sleep(8200);
  const endT = await page.evaluate(() => { const g = window.__game.scene.getScene('game'); return (g.endScreen?.list ?? []).filter(o => o.text).map(o => o.text); });
  ok('mailroom: the Level 2 end card reads FLOOR 1 — THE MAILROOM / THE INBOX / The stairs lead down to B1. / To be continued.', endT.some(t => t.includes('THE MAILROOM')) && endT.includes('THE INBOX') && endT.includes('The stairs lead down to B1.') && endT.includes('To be continued.'), endT.join(' | '));
  const seenDone = await page.evaluate(() => window.__game.scene.getScene('game').save.seen);
  ok('inbox: the fight is saved as done (ib_done, mr_done)', seenDone.includes('ib_done') && seenDone.includes('mr_done'), '');
  await shot(page, 'mr_end');
  ok('mailroom: no console errors through the floor', errs.length === 0, errs.slice(0, 4).join(' | '));
  await ctx.close();

  // ---------------------------------------------------------------- 7. soft-lock: leaving the room while carrying
  const errs2 = [];
  const b = await fresh(errs2);
  await pi(b.page, 'goto', 'sorting'); await sleep(2000); await clear(b.page); await pi(b.page, 'mail', 'calm');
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

  // ---------------------------------------------------------------- 8. attacks, belt-to-belt EAST, idle lines, HUD corner, touch
  const errs3 = [];
  const c = await fresh(errs3); const P = c.page;
  await pi(P, 'goto', 'stairwell'); await sleep(1800); await clear(P);
  ok('mailroom: the Stairwell trolley is solid (Noor walks round it)', !(await pi(P, 'canStand', 694, 256)) && (await pi(P, 'canStand', 694, 330)), '');
  // stand-still line: no input for ~7 s plays the room's idle line once
  await tp(P, 600, 420); await sleep(7600);
  const idle = await P.evaluate(() => window.__game.scene.getScene('game').save.idle);
  ok('mailroom: standing still in the Stairwell plays its idle line', idle.includes('stairwell:1'), JSON.stringify(idle));
  await pi(P, 'goto', 'sorting'); await sleep(1800); await clear(P); await pi(P, 'mail', 'calm');
  // belt-to-belt: EAST from the exit into belt A, then belt A passes EAST on to belt B
  r = await take(P, 'm_exit', [540, 232], 'd'); if (r.ok) r = await write(P, 'm_beltA', [430, 400], 'w');
  s = await st(P);
  const aEast = s.mail.beltA === 1;
  r = await take(P, 'm_beltA', [430, 400], 'a');
  ok('mailroom: belt A (EAST) still trades: its EAST can be taken again', aEast && r.ok && r.s.mail.carried === 'EAST', info(r.s));
  if (r.ok) r = await write(P, 'm_beltB', [440, 650], 'w');
  s = await st(P);
  ok('mailroom: belt A passes EAST to belt B (B runs EAST, A back to WEST)', s.mail.beltA === -1 && s.mail.beltB === 1 && words(s, 'm_beltB') === 'BELT RUNS EAST' && words(s, 'm_beltA') === 'BELT RUNS WEST' && words(s, 'm_exit') === 'EXIT IS WEST', info(s) + ' ' + words(s, 'm_beltA') + ' / ' + words(s, 'm_beltB'));
  await pi(P, 'heal'); await clear(P); await tp(P, 380, 531); await sleep(2800); s = await st(P);
  ok('mailroom: belt B now carries Noor east', s.player.x > 740, 'Noor x ' + Math.round(s.player.x));
  // Reply-All's attack: a telegraphed blast down a lane at Noor; standing in it hurts, stepping out of it does not
  await pi(P, 'mail', 'tidy'); await pi(P, 'heal'); await tp(P, 800, 440); await clear(P); await pi(P, 'mail', 'fierce');   // aim from where she stands
  let hp0 = (await st(P)).hp;
  s = await waitFor(P, s => s.mail.atk.raTell >= 0, 5000);
  const told = s.mail.atk.raTell >= 0 && s.mail.atk.raBlasts === 0;
  s = await waitFor(P, s => s.mail.atk.raBlasts >= 1, 3000);
  ok('mailroom attack: Reply-All telegraphs (a lane fills on the floor), then the blast hits Noor standing in it', told && s.mail.atk.raHits >= 1 && s.hp < hp0, 'tell ' + told + ' blasts ' + s.mail.atk.raBlasts + ' hits ' + s.mail.atk.raHits + ' hp ' + hp0 + ' -> ' + s.hp);
  await sleep(1200); await pi(P, 'mail', 'tidy'); await pi(P, 'heal'); await tp(P, 800, 440); await clear(P);
  s = await waitFor(P, s => s.mail.atk.raTell >= 0 && s.mail.atk.raTell < 0.65, 8000);
  const hits0 = s.mail.atk.raHits, bl0 = s.mail.atk.raBlasts;
  await tp(P, 800, 600);   // out of the lane (it was aimed when the tell started)
  s = await waitFor(P, s => s.mail.atk.raBlasts > bl0, 3000);
  ok('mailroom attack: stepping out of the lane dodges the blast', bl0 >= 1 && s.mail.atk.raBlasts === bl0 + 1 && s.mail.atk.raHits === hits0, 'blasts ' + s.mail.atk.raBlasts + ' hits ' + s.mail.atk.raHits);
  if (SHOTS) { await pi(P, 'heal'); await tp(P, 760, 440); await waitFor(P, s => s.mail.atk.raTell > 0.5, 7000); await shot(P, 'mr_ra_attack'); }
  // the Unread Badge's attack: square marks where Noor stands, then red squares drop on them
  await pi(P, 'heal'); await pi(P, 'goto', 'deadletter'); await sleep(1800); await clear(P); await pi(P, 'mail', 'calm');
  const ub = await P.evaluate(() => { const t = window.__game.textures.get('mr_ub').getSourceImage(); return { w: t.width, h: t.height }; });
  ok('mailroom: the Unread Badge sheet is shrunk (under 3 megapixels, was 13)', ub.w * ub.h < 3e6 && ub.w <= 4096, ub.w + 'x' + ub.h);
  // the OUTBOX sign sits clear of the top-right HUD (sign box from rooms3.py: x 2.96, z 0.9, 0.56 x 0.2 units on the back wall)
  const hud = await P.evaluate(() => { const g = window.__game.scene.getScene('game'); return [g.hud.menu, g.hud.linesHud].filter(o => o.visible).map(o => { const b = o.getBounds(); return { x0: b.x, y0: b.y, x1: b.x + b.width, y1: b.y + b.height }; }); });
  const sign = { x0: 1048, y0: 76, x1: 1134, y1: 102 };
  ok('mailroom: the OUTBOX sign no longer sits under the menu / lost-lines counter', hud.length >= 1 && hud.every(b => b.x1 < sign.x0 || b.x0 > sign.x1 || b.y1 < sign.y0 || b.y0 > sign.y1), JSON.stringify(hud));
  await tp(P, 860, 470); await clear(P); hp0 = (await st(P)).hp; await pi(P, 'mail', 'fierce');
  s = await waitFor(P, s => s.mail.atk.ubMarks > 0, 5000);
  const marked = s.mail.atk.ubMarks > 0;
  if (SHOTS) await shot(P, 'mr_ub_attack');
  s = await waitFor(P, s => s.mail.atk.ubPings >= 1, 3000);
  ok('mailroom attack: the Unread Badge marks the floor under Noor, then the squares land and hurt', marked && s.mail.atk.ubHits >= 1 && s.hp < hp0, 'marked ' + marked + ' pings ' + s.mail.atk.ubPings + ' hits ' + s.mail.atk.ubHits + ' hp ' + hp0 + ' -> ' + s.hp);
  ok('mailroom: no console errors in the attack run', errs3.length === 0, errs3.slice(0, 4).join(' | '));
  await c.ctx.close();

  // ---------------------------------------------------------------- 9. touch: the Caret by taps (send, pick, take with READ, write)
  const errs4 = [];
  const tctx = await browser.newContext(MOBILE); const T = await tctx.newPage();
  T.on('pageerror', e => errs4.push('[pageerror] ' + e.message)); T.on('console', m => { if (m.type() === 'error') errs4.push('[console] ' + m.text()); });
  await T.goto(URL_); await T.waitForFunction(() => window.__pi, null, { timeout: 15000 });
  try { await pi(T, 'skipSplash'); } catch {} await sleep(400);
  await pi(T, 'newGame'); await T.waitForFunction(() => { try { return window.__pi.state().room === 'office'; } catch { return false; } }, null, { timeout: 15000 });
  await sleep(500); try { await pi(T, 'skipIntro'); } catch {} await sleep(600);
  await pi(T, 'goto', 'sorting'); await sleep(2000); await clear(T); await pi(T, 'mail', 'calm');
  const cdp = await tctx.newCDPSession(T);
  const touch = async (x, y, ms = 50) => { const p = await toPage(T, x, y); await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: p.x, y: p.y, id: 7 }] }); await sleep(ms); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await sleep(160); };
  const mid = (b) => [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2];
  await tp(T, 540, 232); await touch(1100, 690); await sleep(200);   // a first touch (bottom right, empty floor) switches the HUD to touch
  s = await st(T);
  const btns = await T.evaluate(() => window.__game.scene.getScene('game').children.list.filter(o => /^btn-/.test(o.name ?? '') && o.visible).map(o => o.name));
  ok('mailroom touch: the touch buttons show in the Mailroom (TYPE / DASH / READ)', btns.includes('btn-attack') && btns.includes('btn-interact'), btns.join(','));
  await touch(...mid(s.mail.cards.m_exit.bounds));
  s = await waitFor(T, s => s.mail.phase === 'in' && s.mail.inCard === 'm_exit', 3000); await sleep(300);
  ok('mailroom touch: tapping a card in reach sends the Caret into it', s.mail.phase === 'in' && s.mail.inCard === 'm_exit', info(s));
  const w2 = s.mail.cards.m_exit.wb[2]; await touch(w2.x, w2.y); s = await st(T);
  ok('mailroom touch: tapping a word picks it', s.mail.sel === 2, 'sel ' + s.mail.sel);
  await touch(1178, 392, 700);   // hold READ
  s = await waitFor(T, s => s.mail.phase === 'carry', 3000);
  ok('mailroom touch: holding READ takes the word', s.mail.phase === 'carry' && s.mail.carried === 'EAST', info(s));
  await tp(T, 430, 400); s = await st(T);
  await touch(...mid(s.mail.cards.m_beltA.bounds));
  s = await waitFor(T, s => s.mail.phase === 'inW' && s.mail.inCard === 'm_beltA', 3000); await sleep(450);
  const wa = s.mail.cards.m_beltA.wb[2]; await touch(wa.x, wa.y); await touch(wa.x, wa.y);
  s = await waitFor(T, s => s.mail.phase === 'idle' && s.mail.beltA === 1, 3000);
  ok('mailroom touch: tapping the slot twice writes EAST into belt A', s.mail.beltA === 1 && words(s, 'm_exit') === 'EXIT IS WEST', info(s));
  if (SHOTS) await T.screenshot({ path: SHOTS + '/mr_touch.png' });
  ok('mailroom touch: no console errors', errs4.length === 0, errs4.slice(0, 4).join(' | '));
  await tctx.close();

  // ---------------------------------------------------------------- 10. the Inbox's attacks (phase 1 volleys, phase 2 minions)
  const errs5 = [];
  const e5 = await fresh(errs5); const B = e5.page;
  await pi(B, 'goto', 'inbox'); await sleep(2200); await clear(B); await pi(B, 'mail', 'calm');
  await pi(B, 'heal'); await tp(B, 731, 600); await clear(B); await pi(B, 'mail', 'fierce'); await pi(B, 'mail', 'volley');
  let hpB = (await st(B)).hp;
  s = await waitFor(B, s => s.mail.boss.vTell >= 0, 4000);
  const toldB = s.mail.boss.vTell >= 0 && s.mail.boss.volleys === 0;
  if (SHOTS) { await sleep(600); await shot(B, 'ib_volley_tell'); }
  s = await waitFor(B, s => s.mail.boss.volleys >= 1, 3000);
  ok('inbox attack: three lanes fill first (the tell), then the volley hits Noor standing in one', toldB && s.mail.boss.volleyHits >= 1 && s.hp < hpB, 'tell ' + toldB + ' volleys ' + s.mail.boss.volleys + ' hits ' + s.mail.boss.volleyHits + ' hp ' + hpB + ' -> ' + s.hp);
  await sleep(1500); await pi(B, 'heal'); await tp(B, 731, 600); await clear(B); await pi(B, 'mail', 'volley');
  s = await waitFor(B, s => s.mail.boss.vTell >= 0 && s.mail.boss.vTell < 0.6, 6000);
  const vh0 = s.mail.boss.volleyHits, v0 = s.mail.boss.volleys;
  await tp(B, 905, 600);   // out of the fan (aimed when the tell started)
  s = await waitFor(B, s => s.mail.boss.volleys > v0, 3000);
  ok('inbox attack: stepping out of the lanes dodges the volley', s.mail.boss.volleys === v0 + 1 && s.mail.boss.volleyHits === vh0, 'volleys ' + s.mail.boss.volleys + ' hits ' + s.mail.boss.volleyHits);
  await pi(B, 'mail', 'calm'); await pi(B, 'heal'); await sleep(1200); await clear(B);
  r = await take(B, 'm_bin', [253, 360], 'w'); if (r.ok) r = await write(B, 'm_inbox', [930, 470], 'w');
  s = await waitFor(B, s => s.mail.boss.minis.filter(m => m.st === 'live').length === 3, 5000);
  await pi(B, 'heal'); await tp(B, 640, 600); await clear(B); await pi(B, 'mail', 'fierce'); await pi(B, 'mail', 'mini');
  s = await waitFor(B, s => s.mail.boss.minis.some(m => m.tell >= 0), 3000);
  if (SHOTS) { await sleep(500); await shot(B, 'ib_minions_attack'); }
  s = await waitFor(B, s => s.mail.boss.miniBlasts >= 1 && s.mail.boss.miniPings >= 1, 4000);
  ok('inbox attack: the minions use the floor\'s tells (a letter stack blasts a lane, the envelope drops a red square)', s.mail.boss.miniBlasts >= 1 && s.mail.boss.miniPings >= 1, 'blasts ' + s.mail.boss.miniBlasts + ' pings ' + s.mail.boss.miniPings + ' hits ' + s.mail.boss.miniHits);
  // death mid-fight keeps the phase (it is read from the plates) and snaps a carried word home
  await pi(B, 'mail', 'calm'); await pi(B, 'heal'); await clear(B);
  r = await take(B, 'm_env', [290, 570], 'w');
  await B.evaluate(() => window.__game.scene.getScene('game').die()); await sleep(2800); await clear(B);
  s = await st(B);
  ok('inbox softlock: dying mid-fight keeps phase 2 and puts PAPA back', s.room === 'inbox' && s.mail.boss.phase === 2 && (s.mail.carried ?? null) === null && words(s, 'm_env') === 'ENVELOPE SAYS PAPA', info(s) + ' phase ' + s.mail?.boss?.phase);
  ok('inbox: no console errors in the attack run', errs5.length === 0, errs5.slice(0, 4).join(' | '));
  await e5.ctx.close();

  // GB-15: code vision is removed from every level. Holding E or R never swaps a room to its wireframe code plate.
  {
    const errs6 = []; const { ctx, page } = await fresh(errs6);
    const bad = [], seen = [];
    for (const room of ['office', 'hub', 'corridor', 'archive', 'arena', 'message', 'stairwell', 'sorting', 'deadletter', 'outbox', 'inbox']) {
      await pi(page, 'goto', room); await sleep(2000); await clear(page);
      for (const k of ['e', 'r']) {
        await page.keyboard.down(k); await sleep(900);
        const r = await page.evaluate(() => { const sc = window.__game.scene.getScene('game'); const st = sc.getTestState(); const plates = sc.children.list.filter(o => o.texture && /code/.test(o.texture.key) && o.visible && o.alpha > 0.05).map(o => o.texture.key); return { room: st.room, cv: st.codeView, on: sc.words.codeOn, lines: st.codeLines.length, plates, scale: sc.timeScale }; });
        seen.push(room + '/' + k);
        if (r.cv || r.on || r.lines || r.plates.length || r.scale < 1) bad.push(room + '/' + k + ' ' + JSON.stringify(r));
        await shot(page, 'nocode-' + room + '-' + k);
        await page.keyboard.up(k); await sleep(500);
      }
    }
    ok('code vision removed: holding E or R keeps the normal room art in every level (Office to the Inbox)', bad.length === 0 && seen.length === 22, bad.join(' | ') || seen.length + ' holds');
    ok('code vision removed: no console errors', errs6.length === 0, errs6.slice(0, 4).join(' | '));
    await ctx.close();
  }
}
