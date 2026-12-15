// combo-preview: J, J, J, then a 4th J inside the window punches a slot through the target's ID card (3 damage).
// Real key presses; teleports only for setup. The guard is made STILL (hittable) and given extra HP so it survives the full chain.
import { sleep, DESKTOP } from './helpers.mjs';

export async function combo4(browser, { ok, st, pi, waitFor, URL_ }) {
  const ev = (page, f, a) => page.evaluate(f, a);
  const cards = (s) => s.enemyCards || [];
  async function fresh(room) {
    const ctx = await browser.newContext(DESKTOP); const page = await ctx.newPage();
    const errs = []; page.on('pageerror', e => errs.push(e.message));
    await page.goto(URL_);
    await page.waitForFunction(() => window.__pi, null, { timeout: 15000 });
    try { await pi(page, 'skipSplash'); } catch {} await sleep(400);
    await pi(page, 'newGame');
    await page.waitForFunction(() => { try { return window.__pi.state().screen === 'game' && window.__pi.state().room === 'office'; } catch { return false; } }, null, { timeout: 15000 });
    await sleep(500); try { await pi(page, 'skipIntro'); } catch {} await sleep(600);
    await pi(page, 'goto', room); await sleep(1600);
    await ev(page, () => { const s = window.__game.scene.getScene('game'); try { s.dialogue?.clear(); } catch {} s.busy = false; });
    return { ctx, page, errs };
  }
  async function setup(page, still) {
    await ev(page, (still) => { const s = window.__game.scene.getScene('game'); const e = s.enemies.find(n => n.kind === 'dummy'); if (still) { s.flags.still = true; s.setGuardLine('GUARD IS STILL'); s.setDummyAwake(e, true); } e.hp = 12; }, still);
    const s = await st(page); const g = s.enemies.find(e => e.kind === 'dummy');
    await pi(page, 'teleport', g.x - 95, g.y + 8); await sleep(700);
    return g;
  }
  const jj = async (page, n, gap = 330) => { for (let i = 0; i < n; i++) { await page.keyboard.press('j'); if (i < n - 1) await sleep(gap); } };
  const guard = (s) => s.enemies.find(e => e.kind === 'dummy');

  // ---- A: the full chain
  { const { ctx, page, errs } = await fresh('corridor'); await setup(page, true);
    const arcs0 = await ev(page, () => window.__game.scene.getScene('game').children.list.filter(o => o.type === 'Arc').length);
    ok('combo4: the punch and ready sounds are loaded', await ev(page, () => ['sfx_card_punch', 'sfx_combo_ready'].every(k => window.__game.cache.audio.exists(k))));
    await jj(page, 3);
    let s = await waitFor(page, t => t.combo4.ready, 700);
    ok('combo4: a landed third hit opens the finisher window (ready flag and the card edge cue)', s.combo4.ready && cards(s)[0].cue, JSON.stringify({ c4: s.combo4, c: cards(s)[0] }));
    await sleep(230);   // the window is 0.32..0.62 s after the third press; ready shows from about 0.1-0.2 s
    await page.keyboard.press('j'); await sleep(200);
    const fa = await ev(page, () => ({ a: window.__pi.noorAnim(), n: window.__game.anims.exists('noor_finisher_E') ? new Set(window.__game.anims.get('noor_finisher_E').frames.map(f => f.textureFrame)).size : 0 }));
    ok('combo4: the fourth J plays Noor\'s own finisher pose (noor_finisher, 9 frames), not the hit-3 spin', /^noor_finisher_/.test(fa.a.key) && fa.n === 9, JSON.stringify(fa));
    await sleep(720); s = await st(page);
    ok('combo4: the fourth J punches a slot through the card (1 hole, cue off)', cards(s)[0].punches === 1 && !cards(s)[0].cue && s.combo4.n === 1, JSON.stringify({ c4: s.combo4, c: cards(s)[0] }));
    ok('combo4: damage is 1 + 1 + 2 + 3 (12 -> 5)', guard(s).hp === 5, 'hp ' + guard(s).hp);
    const arcs1 = await ev(page, () => window.__game.scene.getScene('game').children.list.filter(o => o.type === 'Arc').length);
    ok('combo4: no circle or ring objects from the finisher', arcs1 <= arcs0, arcs0 + ' -> ' + arcs1);
    await sleep(700); await page.keyboard.press('j'); await sleep(500); s = await st(page);
    ok('combo4: after the finisher the chain starts over (next J is hit 1, no second punch)', s.combo4.n === 1 && cards(s)[0].punches === 1, JSON.stringify(s.combo4));
    ok('combo4: zero page errors (full chain)', errs.length === 0, errs.slice(0, 3).join(' | '));
    await ctx.close(); }
  // ---- B: too late
  { const { ctx, page, errs } = await fresh('corridor'); await setup(page, true);
    await jj(page, 3); await sleep(1400);
    let s = await st(page);
    ok('combo4: the window closes (ready and cue are off well after 0.62 s)', !s.combo4.ready && !cards(s)[0].cue, JSON.stringify({ c4: s.combo4, c: cards(s)[0] }));
    const sc0 = cards(s)[0].scratches;
    await page.keyboard.press('j'); await sleep(500); s = await st(page);
    ok('combo4: a late fourth J is just hit 1 of a new chain (scratches, no hole)', cards(s)[0].punches === 0 && s.combo4.n === 0 && cards(s)[0].scratches > sc0, JSON.stringify({ c4: s.combo4, c: cards(s)[0] }));
    ok('combo4: zero page errors (late)', errs.length === 0, errs.slice(0, 3).join(' | '));
    await ctx.close(); }
  // ---- C: nothing in reach, then QUICK guard
  { const { ctx, page, errs } = await fresh('corridor'); const g = await setup(page, false);
    await jj(page, 3); await sleep(150);
    let s = await st(page);
    ok('combo4: the QUICK guard dodges the third hit, so no window opens', !s.combo4.ready && !cards(s)[0].cue, JSON.stringify({ c4: s.combo4, c: cards(s)[0] }));
    await sleep(400); await page.keyboard.press('j'); await sleep(700); s = await st(page);
    ok('combo4: a QUICK guard is never punched (difficulty unchanged)', cards(s)[0].punches === 0 && s.combo4.n === 0 && guard(s).hp === 12, JSON.stringify({ c4: s.combo4, hp: guard(s).hp }));
    await pi(page, 'teleport', g.x - 420, g.y + 8); await sleep(500);
    await jj(page, 3); await sleep(200); s = await st(page);
    ok('combo4: three swings at nothing open no window', !s.combo4.ready, JSON.stringify(s.combo4));
    ok('combo4: zero page errors (QUICK, whiff)', errs.length === 0, errs.slice(0, 3).join(' | '));
    await ctx.close(); }
  // ---- D: greybox
  { const ctx = await browser.newContext(DESKTOP); const page = await ctx.newPage(); const errs = []; page.on('pageerror', e => errs.push(e.message));
    await page.goto(URL_ + '&combat=1'); await page.waitForFunction(() => window.__pi, null, { timeout: 15000 });
    await waitFor(page, s => s.room === 'office' && !!s.combat, 15000); await sleep(1500);
    // only the scribble is in play for hits 1-3; the redline is brought back as the decoy that is nearer to Noor at the moment of the fourth J
    await ev(page, () => { const s = window.__game.scene.getScene('game'); for (const e of s.enemies) { if (e.kind === 'scribble') continue; e.hp = 99; e.dead = true; try { e.g.setVisible(false); } catch { /* */ } } });
    const s0 = await st(page); const sc = s0.enemies.find(e => e.kind === 'scribble');
    await ev(page, () => { const s = window.__game.scene.getScene('game'); const e = s.enemies.find(n => n.kind === 'scribble'); e.hp = 30; e.pinT = 6; });
    await pi(page, 'teleport', sc.x - 70, sc.y + 6); await sleep(500); await pi(page, 'invuln', 8);
    await jj(page, 3); let s = await waitFor(page, t => t.combo4.ready, 700); await sleep(150);
    const scr = (x) => x.enemies.find(e => e.kind === 'scribble');
    const cue0 = cards(s).find(c => c.kind === 'scribble').cue;
    // put the decoy 26 px from Noor on the far side from the scribble, so it is the nearest enemy when the fourth J lands
    await ev(page, () => { const s = window.__game.scene.getScene('game'); const sc = s.enemies.find(n => n.kind === 'scribble'), r = s.enemies.find(n => n.kind === 'redline'); const dx = sc.x - s.x, dy = sc.y - s.y, l = Math.hypot(dx, dy) || 1; r.dead = false; r.hp = 99; try { r.g.setVisible(true); } catch { /* */ } r.pinT = 6; r.x = s.x - 26 * dx / l; r.y = s.y - 26 * dy / l; r.kx = 0; r.ky = 0; });
    const hp0 = scr(await st(page)).hp;
    await page.keyboard.press('j'); await sleep(900); s = await st(page);
    // l33e: the finisher goes to the cued record even while another enemy is nearer: the greybox 4th really lands (3 damage and a slot)
    ok('combo4: greybox: the third hit cued the scribble card, and the fourth J lands on it for 3 damage and punches a slot (a nearer redline does not steal it)', cue0 && s.combo4.n === 1 && hp0 - scr(s).hp === 3 && cards(s).find(c => c.kind === 'scribble').punches === 1, JSON.stringify({ cue0, hp0, hp1: scr(s).hp, c4: s.combo4, c: cards(s).find(c => c.kind === 'scribble') }));
    ok('combo4: zero page errors (greybox)', errs.length === 0, errs.slice(0, 3).join(' | '));
    await ctx.close(); }
}
