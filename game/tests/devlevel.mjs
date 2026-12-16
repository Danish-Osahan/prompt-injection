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
    ['boss', 'arena', (d) => d.save.defeated.includes('dummy') && !d.save.defeated.includes('draft') && d.caretOwned && d.save.plates.a_keeper === 'ASLEEP'],
    ['sorting_ra', 'sorting', (d) => d.save.phaseComplete && d.save.plates.m_reply === 'ONE' && d.save.plates.m_slot === 'ALL' && d.caretOwned],
    ['deadletter', 'deadletter', (d) => d.save.plates.m_beltA === 'EAST' && d.save.plates.m_badge !== 'READ'],
    ['badge', 'hub', (d) => d.save.plates.h_rift === 'FLOOR' && !d.save.seen.includes('caret')],
    ['greybox', 'office', (d) => d.greybox],
    ['l1end', 'message', (d) => d.save.phaseComplete],
  ];
  for (const [id, want, cond] of jumps) {
    await page.evaluate((id) => window.__pi.devJump(id), id); await sleep(3200);
    const r = await room(page); const d = await info(page);
    const endShown = await page.evaluate(() => !!window.__game.scene.getScene('game').endScreen);
    ok('dev level select: jump "' + id + '" lands in ' + want + (id === 'l1end' ? ' on the Level 1 complete card' : ''),
      r === want && d.devSlot && cond(d) && (id !== 'l1end' || endShown),
      'room ' + r + ' devSlot ' + d.devSlot + ' caret ' + d.caretOwned + ' defeated ' + d.save.defeated + ' plates ' + JSON.stringify(d.save.plates) + ' greybox ' + d.greybox + ' end ' + endShown);
    if (id === 'boss' || id === 'sorting_ra') {
      await page.keyboard.press('F1'); await sleep(400); m = await menu(page);
      ok('dev level select: F1 opens it in game (' + want + ')', !!m && m.open, JSON.stringify(m));
      await page.keyboard.press('F1'); await sleep(300);
    }
  }
  const real1 = await page.evaluate(() => localStorage.getItem('pi.save.v1'));
  ok('dev level select: the real save is untouched by the jumps', real1 === real0, real1 === real0 ? '' : 'real save changed');
  // back to the title, New Game uses the real slot again
  await page.evaluate(() => window.__pi.toMenu()); await sleep(2500);
  await page.evaluate(() => window.__pi.newGame()); await sleep(2500);
  const d = await info(page);
  ok('dev level select: New Game from the title leaves the dev slot', !d.devSlot, 'devSlot ' + d.devSlot);
  ok('dev level select: no console errors', errs.length === 0, errs.slice(0, 4).join(' | '));
  await ctx.close();
}
