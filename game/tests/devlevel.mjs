// Dev-only level select (devlevel.ts): absent from production builds; jumps land in the right room with a consistent
// dev save slot and leave the real save untouched; no console errors.
import { sleep, DESKTOP } from './helpers.mjs';

export async function devLevel(browser, { ok, URL_ }) {
  const base = URL_.split('/?')[0];
  const errs = [];
  const watch = (page) => { page.on('pageerror', e => errs.push('[pageerror] ' + e.message)); page.on('console', m => { if (m.type() === 'error') errs.push('[console] ' + m.text()); }); };
  const menu = (page) => page.evaluate(() => window.__pi.devMenu ? window.__pi.devMenu() : null);
  const info = (page) => page.evaluate(() => window.__pi.devSave());
  const room = (page) => page.evaluate(() => window.__game.scene.getScene('game').room?.id ?? null);

  // 1. production build (vite preview serves dist/): no menu item, F1 does nothing, no dev chunk shipped
  {
    const ctx = await browser.newContext(DESKTOP); const page = await ctx.newPage(); watch(page);
    await page.goto(base + '/?test=1');
    await page.waitForFunction(() => window.__pi, null, { timeout: 15000 }); await sleep(2400);
    try { await page.evaluate(() => window.__pi.skipSplash()); } catch {} await sleep(500);
    const pane = await page.evaluate(() => ({ pane: window.__pi.pane?.(), hasDevHook: !!window.__pi.devMenu }));
    await page.keyboard.press('F1'); await sleep(400);
    await page.keyboard.press('Backquote'); await sleep(400);
    const text = await page.evaluate(() => window.__game.scene.getScene('title').children.list.filter(o => o.text).map(o => o.text).join(' | '));
    const html = await (await page.request.get(base + '/')).text();
    const main = (html.match(/src="([^"]+\.js)"/) ?? [])[1];
    const js = main ? await (await page.request.get(base + '/' + main.replace(/^\//, ''))).text() : '';
    const chunks = await page.evaluate(async () => performance.getEntriesByType('resource').map(e => e.name).filter(n => n.endsWith('.js')));
    let inChunks = false;
    for (const c of chunks) { const body = await (await page.request.get(c)).text(); if (body.includes('LEVEL SELECT') || body.includes('pi.devsave.v1')) inChunks = true; }
    ok('dev level select: absent from the production build (no menu item, no hooks, no F1 menu, code not shipped)',
      pane.pane === 'menu' && !pane.hasDevHook && !text.includes('Level select') && js.length > 0 && !js.includes('LEVEL SELECT') && !js.includes('pi.devsave.v1') && !inChunks,
      JSON.stringify(pane) + ' menu text has item: ' + text.includes('Level select') + ' js ' + js.length + ' chunks ' + chunks.length);
    await ctx.close();
  }

  // 2. dev build: the menu item and the hotkey
  const dev = process.env.DEV_URL;
  if (!dev) { ok('dev level select: dev server URL given (DEV_URL)', false, 'DEV_URL not set'); return; }
  const ctx = await browser.newContext(DESKTOP); const page = await ctx.newPage(); watch(page);
  await page.goto(dev + '/?test=1');
  await page.waitForFunction(() => window.__pi, null, { timeout: 20000 }); await sleep(2600);
  try { await page.evaluate(() => window.__pi.skipSplash()); } catch {} await sleep(500);
  let m = await menu(page);
  ok('dev level select: the main menu has "Level select (dev)"', !!m && m.items.includes('devlevels') && !m.open, JSON.stringify(m));
  await page.keyboard.press('F1'); await sleep(400); m = await menu(page);
  ok('dev level select: F1 opens it from the title', !!m && m.open, JSON.stringify(m));
  await page.keyboard.press('Escape'); await sleep(300); m = await menu(page);
  ok('dev level select: Esc closes it', !!m && !m.open, JSON.stringify(m));
  await page.keyboard.press('Backquote'); await sleep(400); m = await menu(page);
  ok('dev level select: backquote opens it too', !!m && m.open, JSON.stringify(m));
  await page.keyboard.press('F1'); await sleep(300);

  // a real save to protect: play a moment of a new game, then back to the title
  await page.evaluate(() => window.__pi.newGame()); await sleep(2500);
  try { await page.evaluate(() => window.__pi.skipIntro()); } catch {} await sleep(800);
  await page.evaluate(() => window.__pi.toMenu()); await sleep(2500);
  const real0 = await page.evaluate(() => localStorage.getItem('pi.save.v1'));
  ok('dev level select: a real save exists before jumping', !!real0 && JSON.parse(real0).room === 'office', String(real0).slice(0, 80));

  const jumps = [
    // Fern as a player who looked around arrives: the office + corridor lore read, lamp / dummy / water helped
    ['boss', 'arena', (d) => d.save.defeated.includes('dummy') && !d.save.defeated.includes('draft') && d.caretOwned && d.save.plates.a_keeper === 'ASLEEP' && d.save.lore.length >= 5 && d.save.fernGrowth >= 8],
    ['sorting_ra', 'sorting', (d) => d.save.phaseComplete && d.save.plates.m_reply === 'ONE' && d.save.plates.m_slot === 'ALL' && d.caretOwned],
    // a jump is not a first visit: the room's arrival lines have played (no 'Your desk was cleared' again)
    ['deadletter', 'deadletter', (d) => d.save.plates.m_beltA === 'EAST' && d.save.plates.m_beltB !== 'EAST' && d.save.plates.m_badge !== 'READ' && d.save.seen.includes('mr_desk') && !d.talking],
    // the hub with the gap crossed: Noor on the far side by the coat stand, the badge still on it, the reader door shut
    ['badge', 'hub', (d) => d.save.plates.h_rift === 'FLOOR' && !d.save.seen.includes('caret') && d.badge && !d.badge.taken && !d.badge.open && d.x > 1000],
    ['mailend', 'inbox', (d) => d.ended && d.save.plates.m_badge === 'READ' && d.save.plates.m_message === 'READ' && d.bossPhase === 4],
    // the Inbox boss: phase 1 by the door, the gate already passed (no arrival lines again); phase 2 with its minions out
    ['inbox', 'inbox', (d) => d.save.plates.m_badge === 'READ' && d.save.seen.includes('mr_end') && d.save.seen.includes('ib_in') && !d.talking && d.bossPhase === 1 && d.x < 300],
    ['inbox_p2', 'inbox', (d) => d.save.plates.m_inbox === 'EMPTY' && d.bossPhase === 2 && d.minis === 3 && d.miniArt === 'ib_env,ib_stack,ib_stack' && d.amb === 'inbox'],   // own minion art, own bed
    ['inbox_p3', 'inbox', (d) => d.save.plates.m_sender === 'PAPA' && d.bossPhase === 3 && d.minis === 0],
    ['greybox', 'office', (d) => d.greybox],
    ['l1end', 'message', (d) => d.save.phaseComplete],
  ];
  for (const [id, want, cond] of jumps) {
    await page.evaluate((id) => window.__pi.devJump(id), id); await sleep(3200);
    const r = await room(page); const d = await info(page);
    Object.assign(d, await page.evaluate(() => { const g = window.__game.scene.getScene('game'); return { bossPhase: g.mail?.boss?.phase ?? null, minis: (g.mail?.boss?.minis ?? []).filter(m => m.st === 'live' || m.st === 'in').length, talking: !!g.dialogue?.busy, x: g.x, miniArt: (g.mail?.boss?.minis ?? []).filter(m => m.st !== 'gone').map(m => m.spr?.texture?.key).sort().join(','), amb: window.__pi.state().ambience, badge: g.hubBadge ? { taken: g.hubBadge.taken, open: g.hubBadge.open } : null }; }));
    const endShown = await page.evaluate(() => !!window.__game.scene.getScene('game').endScreen);
    ok('dev level select: jump "' + id + '" lands in ' + want + (id === 'l1end' ? ' on the Level 1 complete card' : id === 'mailend' ? ' on the Level 2 end card (after the Inbox)' : ''),
      r === want && d.devSlot && cond(d) && ((id !== 'l1end' && id !== 'mailend') || endShown),
      'room ' + r + ' devSlot ' + d.devSlot + ' caret ' + d.caretOwned + ' defeated ' + d.save.defeated + ' plates ' + JSON.stringify(d.save.plates) + ' greybox ' + d.greybox + ' end ' + endShown + ' lore ' + d.save.lore.length + ' fern ' + d.save.fernGrowth + ' talking ' + d.talking + ' x ' + Math.round(d.x) + ' badge ' + JSON.stringify(d.badge) + ' ended ' + d.ended);
    // GB-22: after settling, Noor stands on walkable floor, alive, at full HP (the hub badge jump used to land in the rift pit)
    { const st = await page.evaluate(() => { const g = window.__game.scene.getScene('game'); const inPit = g.room?.id === 'hub' && !g.onHubSpan(g.x, g.y) && g.hazards.some(h => g.x >= h.x && g.x <= h.x + h.w && g.y >= h.y && g.y <= h.y + h.h); return { x: Math.round(g.x), y: Math.round(g.y), stand: g.canStand(g.x, g.y), inPit, dying: g.dying, hp: g.hp, max: g.maxHp ?? null }; });
      // MAX_HP is 4 (greybox arena 5). Inbox phase 2: its minions are live on arrival and hit an idle Noor ~2 s in, so HP may be 3 by the 3.2 s settle
      const full = id === 'greybox' ? st.hp === 5 : id === 'inbox_p2' ? st.hp >= 3 : st.hp === 4;
      ok('dev level select: jump "' + id + '" leaves Noor on a valid spot with full HP',
        st.stand && !st.inPit && !st.dying && full && (id !== 'badge' || (st.y > 203 && st.y < 248)),
        JSON.stringify(st)); }
    if (id === 'boss' || id === 'sorting_ra') {
      await page.keyboard.press('F1'); await sleep(400); m = await menu(page);
      ok('dev level select: F1 opens it in game (' + want + ')', !!m && m.open, JSON.stringify(m));
      // the game freezes behind the menu: game time, tweens and timers stop; they run again once it closes
      const m1 = await menu(page); await sleep(600); const m2 = await menu(page);
      ok('dev level select: the game is paused behind the menu (' + want + ')', m1.frozen && m1.timePaused && m1.t === m2.t, JSON.stringify(m1) + ' -> ' + JSON.stringify(m2));
      await page.keyboard.press('F1'); await sleep(500); const m3 = await menu(page); await sleep(300); const m4 = await menu(page);
      ok('dev level select: closing the menu resumes the game (' + want + ')', !m3.frozen && !m3.timePaused && m4.t > m3.t, JSON.stringify(m3) + ' -> ' + JSON.stringify(m4));
    }
  }
  // the office with its intro: a New Game in the dev slot, so the opening cutscene plays
  await page.evaluate(() => window.__pi.devJump('office_intro')); await sleep(2500);
  { const r = await room(page); const d = await info(page); const intro = await page.evaluate(() => { const g = window.__game.scene.getScene('game'); return { playing: !!g.intro?.playing, pending: g.introPending }; });
    ok('dev level select: "office + intro" starts the office with the intro cutscene (dev slot)', r === 'office' && d.devSlot && (intro.playing || intro.pending) && !d.save.seen.includes('sc1'), 'room ' + r + ' ' + JSON.stringify(intro) + ' devSlot ' + d.devSlot); }
  const real1 = await page.evaluate(() => localStorage.getItem('pi.save.v1'));
  ok('dev level select: the real save is untouched by the jumps', real1 === real0, real1 === real0 ? '' : 'real save changed');
  // back to the title, New Game uses the real slot again
  await page.evaluate(() => window.__pi.toMenu()); await sleep(2500);
  await page.evaluate(() => window.__pi.newGame()); await sleep(2500);
  const d = await info(page);
  ok('dev level select: New Game from the title leaves the dev slot', !d.devSlot, 'devSlot ' + d.devSlot);
  // GB-16: real clicks and real Enter on the menu itself (the jumps above go through the __pi.devJump hook).
  // Before the fix, go() closed the menu first and then checked host === scene, which closeMenu() had cleared,
  // so a click or Enter only closed the menu and never jumped.
  {
    const c2 = await browser.newContext(DESKTOP); const pg = await c2.newPage(); watch(pg);
    const menu2 = () => pg.evaluate(() => window.__pi.devMenu ? window.__pi.devMenu() : null);
    const st = () => pg.evaluate(() => { const g = window.__game.scene.getScene('game'); return { title: window.__game.scene.isActive('title'), game: window.__game.scene.isActive('game'), room: g.room?.id ?? null, paused: !!g.paused, pauseUi: !!g.pauseUi, frozen: !!g.devFrozen, timePaused: !!g.time.paused }; });
    const rowPoint = (label) => pg.evaluate((label) => {
      for (const sc of window.__game.scene.getScenes(true)) for (const o of sc.children.list) {
        if (o.type !== 'Container' || o.depth !== 9500) continue;
        const lab = o.list.find(ch => ch.type === 'Text' && ch.text === label); if (!lab) continue;
        const s = window.__game.scale, b = s.canvasBounds;
        return { x: b.left + (lab.x + 120) / s.displayScale.x, y: b.top + lab.y / s.displayScale.y };
      }
      return null;
    }, label);
    const clickRow = async (label) => { const p = await rowPoint(label); if (!p) return false; await pg.mouse.click(p.x, p.y); return true; };
    // the cursor keeps its last row between openings, so steer it by reading the highlighted ('>') row label
    const cursorLabel = () => pg.evaluate(() => {
      for (const sc of window.__game.scene.getScenes(true)) for (const o of sc.children.list) {
        if (o.type !== 'Container' || o.depth !== 9500) continue;
        const car = o.list.find(ch => ch.type === 'Text' && ch.text === '>'); if (!car) continue;
        const lab = o.list.find(ch => ch.type === 'Text' && Math.abs(ch.y - car.y) < 1 && ch.x > car.x && ch.x - car.x < 40);
        return lab ? lab.text : null;
      }
      return null;
    });
    const steerTo = async (label, order) => {
      for (let i = 0; i < 30; i++) {
        const cur = await cursorLabel(); if (cur === label) return true;
        const a = order.indexOf(cur), b = order.indexOf(label);
        if (a < 0 || b < 0) { await pg.keyboard.press('ArrowRight'); await sleep(90); continue; }
        await pg.keyboard.press(a < b ? 'ArrowDown' : 'ArrowUp'); await sleep(90);
      }
      return (await cursorLabel()) === label;
    };
    const F2L = ['The real office + intro', 'The real office', 'Mirror office (the hub)', 'Hub: badge + reader door', 'Dark corridor (the guard)', 'Combat greybox arena', 'Flooded archive (the Keeper)', 'The Draft (boss)', 'Message room', 'Level 1 complete card'];
    const F1L = ['Stairwell', 'Sorting hall', 'Sorting hall: Reply-All solved', 'Sorting hall: Reply-All solved, belt EAST', 'Dead letter office', 'Dead letter office: badge READ', 'Outbox hall', 'The Inbox (boss)', 'The Inbox: phase 2 (sender)', 'The Inbox: phase 3 (the letter)', 'Level 2 end card'];
    const landed = async (want) => { for (let i = 0; i < 40; i++) { const s = await st(); if (s.game && s.room === want) return s; await sleep(150); } return st(); };
    const toTitle = async () => { await pg.evaluate(() => window.__pi.toMenu()); await sleep(2400); };
    const press = async (k, n = 1) => { for (let i = 0; i < n; i++) { await pg.keyboard.press(k); await sleep(90); } };
    await pg.goto(dev + '/?test=1');
    await pg.waitForFunction(() => window.__pi, null, { timeout: 20000 }); await sleep(2600);
    try { await pg.evaluate(() => window.__pi.skipSplash()); } catch {} await sleep(500);

    // title: real click
    await pg.keyboard.press('F1'); await sleep(400);
    let hit = await clickRow('Sorting hall'); await sleep(600); let s = await landed('sorting'); let m = await menu2();
    ok('dev level select: a real mouse click on "Sorting hall" from the title jumps into the sorting hall', hit && s.game && s.room === 'sorting' && !m.open, 'hit ' + hit + ' ' + JSON.stringify(s) + ' menu ' + JSON.stringify(m));

    // title: arrows + real Enter (cursor starts on the first row; Right goes to the Mailroom column, 4 down = Dead letter office)
    await toTitle();
    await pg.keyboard.press('Backquote'); await sleep(400);
    const st1 = await steerTo('Dead letter office', F1L);
    await pg.keyboard.press('Enter'); await sleep(600); s = await landed('deadletter'); m = await menu2();
    ok('dev level select: arrows + real Enter from the title jump into the dead letter office', st1 && s.game && s.room === 'deadletter' && !m.open, JSON.stringify(s) + ' menu ' + JSON.stringify(m));

    // in game: DEV button opens, real click jumps
    await pg.locator('#pi-dev-button').click(); await sleep(400); m = await menu2();
    hit = await clickRow('The Inbox (boss)'); await sleep(600); s = await landed('inbox');
    let m2 = await menu2();
    ok('dev level select: the DEV button opens it in game, and a real click on "The Inbox (boss)" jumps there', !!m && m.open && hit && s.room === 'inbox' && !m2.open && !s.frozen && !s.timePaused, 'opened ' + JSON.stringify(m) + ' hit ' + hit + ' ' + JSON.stringify(s));

    // in game: L opens, arrows + Enter jumps (Left to the Floor 2 column, Up x12 to its first row, 2 down = the hub)
    await pg.keyboard.press('l'); await sleep(400); m = await menu2();
    const st2 = await steerTo('Mirror office (the hub)', F2L);
    await pg.keyboard.press('Enter'); await sleep(600); s = await landed('hub'); m2 = await menu2();
    ok('dev level select: L opens it in game, and arrows + real Enter jump to the hub', st2 && !!m && m.open && s.room === 'hub' && !m2.open && !s.timePaused, 'opened ' + JSON.stringify(m) + ' ' + JSON.stringify(s));

    // while paused: open the pause menu, then the level select, click a level
    await pg.keyboard.press('Escape'); await sleep(500); const pz = await st();
    await pg.keyboard.press('F2'); await sleep(400); m = await menu2();
    hit = await clickRow('Outbox hall'); await sleep(600); s = await landed('outbox'); m2 = await menu2();
    ok('dev level select: from the pause menu, F2 + a real click on "Outbox hall" jumps there and clears the pause overlay', pz.paused && pz.pauseUi && !!m && m.open && hit && s.room === 'outbox' && !s.paused && !s.pauseUi && !m2.open && !s.timePaused, 'paused ' + JSON.stringify(pz) + ' opened ' + JSON.stringify(m) + ' hit ' + hit + ' ' + JSON.stringify(s));

    // while paused: arrows + Enter
    await pg.keyboard.press('Escape'); await sleep(500); const pz2 = await st();
    await pg.keyboard.press('F1'); await sleep(400); m = await menu2();
    const st3 = await steerTo('The real office', F2L);
    await pg.keyboard.press('Enter'); await sleep(600); s = await landed('office'); m2 = await menu2();
    ok('dev level select: from the pause menu, arrows + real Enter jump to the office and clear the pause overlay', st3 && pz2.paused && !!m && m.open && s.room === 'office' && !s.paused && !s.pauseUi && !m2.open, 'paused ' + JSON.stringify(pz2) + ' ' + JSON.stringify(s));
    await c2.close();
  }
  ok('dev level select: no console errors', errs.length === 0, errs.slice(0, 4).join(' | '));
  await ctx.close();
}
