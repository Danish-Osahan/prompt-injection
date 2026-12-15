// l33: every enemy wears an ID card; hold-J is Revoke (a circuit out of the enemy's own card); combo hits scratch the print;
// backspace wipes it; Fern's root is a sticky note; the reader and the new sounds. Real key presses; teleports only for setup.
import { sleep, DESKTOP } from './helpers.mjs';

export async function l33Cards(browser, { ok, st, pi, waitFor, URL_ }) {
  const clear = (page) => page.evaluate(() => { const s = window.__game.scene.getScene('game'); try { s.dialogue?.clear(); } catch {} s.busy = false; });
  const ev = (page, f, a) => page.evaluate(f, a);
  const cards = (s) => s.enemyCards || [];
  async function fresh(room, query = '') {
    const ctx = await browser.newContext(DESKTOP); const page = await ctx.newPage();
    const errs = []; page.on('pageerror', e => errs.push(e.message));
    await page.goto(URL_ + query);
    await page.waitForFunction(() => window.__pi, null, { timeout: 15000 });
    if (query.includes('combat=')) { await waitFor(page, s => s.room === 'office' && !!s.combat, 15000); return { ctx, page, errs }; }   // the greybox boots straight into the office
    try { await pi(page, 'skipSplash'); } catch {} await sleep(400);
    await pi(page, 'newGame');
    await page.waitForFunction(() => { try { return window.__pi.state().screen === 'game' && window.__pi.state().room === 'office'; } catch { return false; } }, null, { timeout: 15000 });
    await sleep(500); try { await pi(page, 'skipIntro'); } catch {} await sleep(600);
    if (room !== 'office') { await pi(page, 'goto', room); await sleep(1400); await clear(page); }
    return { ctx, page, errs };
  }
  // ---- corridor guard: QUICK first
  { const { ctx, page, errs } = await fresh('corridor');
    await pi(page, 'teleport', 205, 226); await sleep(150);
    await page.keyboard.down('e'); await sleep(700); await page.keyboard.up('e'); await sleep(150);
    await pi(page, 'teleport', 205, 300); await sleep(200);
    await page.keyboard.press('f'); await sleep(1200);
    await waitFor(page, s => s.flags.lit, 4000); await sleep(2200); await clear(page);
    let s = await st(page); const g0 = s.enemies.find(e => e.kind === 'dummy');
    ok('l33: the corridor guard wears an ID card, and so does nothing else in the room', cards(s).length === 1 && cards(s)[0].hasCard && cards(s)[0].kind === 'dummy', JSON.stringify(cards(s)));
    ok('l33: no text object hangs over the guard (the print is the card face)', s.card.rigText === 0, 'rigText ' + s.card.rigText);
    ok('l33: the new reader/card sounds are loaded', await ev(page, () => ['sfx_reader_beep', 'sfx_reader_deny', 'sfx_card_crackle', 'sfx_card_scratch'].every(k => window.__game.cache.audio.exists(k))));
    await pi(page, 'teleport', g0.x - 95, g0.y + 6); await sleep(300);
    const beams0 = s.beamN;
    await page.keyboard.down('j'); await sleep(700); await page.keyboard.up('j'); await sleep(700); s = await st(page);
    const g1 = s.enemies.find(e => e.kind === 'dummy');
    ok('l33: Revoke fires on hold-J (beam count up)', s.beamN === beams0 + 1, 'beamN ' + s.beamN);
    ok('l33: Revoke does nothing to the QUICK guard (it slides out of the circuit, same as a combo)', g1.hp === 6 && cards(s)[0].scratches === 0, JSON.stringify({ hp: g1.hp, c: cards(s)[0] }));
    // ---- STILL: the guard can be hit
    await ev(page, () => { const s = window.__game.scene.getScene('game'); s.flags.still = true; const e = s.enemies.find(n => n.kind === 'dummy'); s.setGuardLine('GUARD IS STILL'); s.setDummyAwake(e, true); });
    await sleep(500); await pi(page, 'teleport', g1.x - 95, g1.y + 6); await sleep(300);
    for (let i = 1; i <= 3; i++) { await page.keyboard.press('j'); await sleep(i < 3 ? 330 : 700); }   // inside the 0.55 s combo window: a real 1-2-3
    s = await st(page); const g2 = s.enemies.find(e => e.kind === 'dummy');
    ok('l33: combo hits scratch the print off the card (1 + 1 + 2 strokes)', cards(s)[0].scratches === 4 && g2.hp === 2, JSON.stringify({ hp: g2.hp, sc: cards(s)[0].scratches }));
    const sc1 = cards(s)[0].scratches, hp1 = g2.hp;
    ok('l33b: no pale hit-flash box is left over the guard after the combo', await ev(page, () => { const sc = window.__game.scene.getScene('game'); const e = sc.enemies.find(n => n.kind === 'dummy'); const fl = e.g.getData('fig').getData('flash'); return !fl || fl.alpha < 0.01; }));
    await sleep(700);
    await page.keyboard.down('j'); await sleep(700); await page.keyboard.up('j');
    let seenFault = false; for (let i = 0; i < 12 && !seenFault; i++) { await sleep(25); const t = await st(page); seenFault = cards(t)[0].fx > 0.05 && cards(t)[0].fxKind === 'fault'; }
    s = await st(page);
    ok('l33: Revoke makes the guard\u2019s own card fault (cyan flash on the face)', seenFault, JSON.stringify(cards(s)[0]));
    await sleep(500); s = await st(page); const g3 = s.enemies.find(e => e.kind === 'dummy');
    ok('l33: Revoke damages the STILL guard like the old beam (hit lands, nothing at range 0)', g3.hp < hp1 || g3.dead, JSON.stringify({ hp1, hp: g3.hp }));
    const arcs0 = await ev(page, () => window.__game.scene.getScene('game').children.list.filter(o => o.type === 'Arc').length);
    await sleep(700); await ev(page, () => { const sc = window.__game.scene.getScene('game'); sc.swingT = 0; window.__pi.fireBeam(1); });
    await sleep(230); const arcs1 = await ev(page, () => window.__game.scene.getScene('game').children.list.filter(o => o.type === 'Arc').length);
    ok('l33: Revoke adds no circle or ring objects (no Arc shapes while the trace runs)', arcs1 <= arcs0, arcs0 + ' -> ' + arcs1);
    ok('l33: zero page errors in the corridor run', errs.length === 0, errs.slice(0, 3).join(' | '));
    await ctx.close(); }
  // ---- backspace and Fern's root on the guard (STILL), fresh page
  { const { ctx, page, errs } = await fresh('corridor');
    await ev(page, () => { const s = window.__game.scene.getScene('game'); s.flags.still = true; s.setGuardLine('GUARD IS STILL'); s.setDummyAwake(s.enemies.find(n => n.kind === 'dummy'), true); });
    let s = await st(page); const g = s.enemies.find(e => e.kind === 'dummy');
    await pi(page, 'teleport', g.x - 150, g.y + 6); await sleep(400); await clear(page);
    await page.keyboard.down('d'); await page.keyboard.press('Space'); let sawErase = false;
    for (let i = 0; i < 16 && !sawErase; i++) { await sleep(25); if (i === 3) await page.keyboard.press('j'); const t = await st(page); sawErase = cards(t)[0].fxKind === 'erase' && cards(t)[0].fx > 0.05; }
    await page.keyboard.up('d'); await sleep(500); s = await st(page);
    ok('l33: backspace (J during a dash) wipes the print on the guard\u2019s card', sawErase, JSON.stringify(cards(s)[0]));
    ok('l33b: dashing past the guard taps its card once (the access hairline on the magstripe; no gameplay effect)', (s.accessN ?? 0) >= 1 && (s.accessN ?? 0) <= 2, 'accessN ' + s.accessN);
    await pi(page, 'teleport', g.x - 95, g.y + 6); await sleep(900); await clear(page);
    await page.keyboard.press('g'); await sleep(400); s = await st(page);
    ok('l33: Fern\u2019s root is a sticky note slapped on the card (pinned, no label text)', s.rootN === 1 && cards(s)[0].sticky > 0.9, JSON.stringify({ rootN: s.rootN, c: cards(s)[0] }));
    await sleep(3200); s = await st(page);
    ok('l33: the sticky note comes off when the root runs out', cards(s)[0].sticky === -1 || s.enemies.find(e => e.kind === 'dummy').dead, JSON.stringify(cards(s)[0]));
    ok('l33: zero page errors (backspace, root)', errs.length === 0, errs.slice(0, 3).join(' | '));
    await ctx.close(); }
  // ---- the Draft and the greybox records
  { const { ctx, page, errs } = await fresh('arena'); await sleep(2500);
    const s = await st(page);
    ok('l33: the Draft wears an ID card on its front page', cards(s).length >= 1 && cards(s).every(c => c.hasCard), JSON.stringify(cards(s)));
    ok('l33: zero page errors in the arena', errs.length === 0, errs.slice(0, 3).join(' | '));
    await ctx.close(); }
  { const { ctx, page, errs } = await fresh('office', '&combat=1'); await sleep(1500);
    await waitFor(page, s => s.room === 'office' && !!s.combat, 8000);
    const s = await st(page);
    const rec = cards(s).filter(c => ['scribble', 'redline', 'stapler'].includes(c.kind));
    ok('l33: scribble, redline and stapler each wear a card', rec.length === 3 && rec.every(c => c.hasCard), JSON.stringify(cards(s)));
    ok('l33b: the scribble, redline and stapler cards are big enough to read (scale >= 0.7)', await ev(page, () => window.__game.scene.getScene('game').enemies.filter(e => ['scribble', 'redline', 'stapler'].includes(e.kind)).every(e => e.g.getData('card').rec.scale >= 0.7)));
    ok('l33b: the scribble no longer spawns behind the practice dummy\u2019s card', await ev(page, () => { const en = window.__game.scene.getScene('game').enemies; const d = en.find(e => e.practice), sc = en.find(e => e.kind === 'scribble'); return !!d && !!sc && Math.hypot(sc.x - d.x, sc.y - d.y) > 110; }));
    await sleep(300);
    const s2 = await st(page); const sc = s2.enemies.find(e => e.kind === 'scribble');
    await pi(page, 'teleport', sc.x - 80, sc.y + 6); await sleep(300);
    const hp0 = sc.hp; await page.keyboard.down('j'); await sleep(900); await page.keyboard.up('j'); await sleep(500);
    const s3 = await st(page);
    ok('l33: greybox hold-J is Revoke too (hits the scribble, no bolt object)', s3.enemies.some(e => e.kind === 'scribble' && (e.hp < hp0 || e.dead)), JSON.stringify(s3.enemies.map(e => [e.kind, e.hp])));
    ok('l33: zero page errors in the greybox', errs.length === 0, errs.slice(0, 3).join(' | '));
    await ctx.close(); }
}
