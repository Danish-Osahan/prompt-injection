// GB-18: the hub back wall. Noor is drawn at depth = feet y, and the painted north-wall occluder sits at depth 200, so any
// reachable spot with feet y <= 200 draws her BEHIND the back wall (only her mirror copy shows). With the shutter shut she must
// stop in front of that line everywhere along the wall (mirror, middle, shut door, right), walking or dashing, stay visible,
// and never leave the room. Once the badge opens the shutter, walking up to the door still leads to the corridor.
// Needs the dev server (dev level select): GAME_URL=http://localhost:<port>/?test=1&new=1 node tests/hubwall.mjs
import { launch, open, sleep, DESKTOP } from './helpers.mjs';

const URL_ = process.env.GAME_URL ?? 'http://localhost:4297/?test=1&new=1';
const results = [];
const ok = (name, pass, info = '') => { results.push({ name, pass }); console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}${info ? '  - ' + info : ''}`); };
const OCCLUDER_DEPTH = 200;   // game.ts: hub north-wall overlay depth
const SPOTS = [['by the mirror', 310], ['middle', 470], ['at the shut door', 640], ['right side', 960]];

const browser = await launch();
const log = { errors: [], external: [] };
try {
  const { page, input } = await open(browser, DESKTOP, URL_, log);
  await page.waitForFunction(() => window.__pi, null, { timeout: 20000 }); await sleep(2500);
  try { await page.evaluate(() => window.__pi.skipSplash()); } catch { /* */ } await sleep(500);
  const pi = (fn, ...a) => page.evaluate(([fn, a]) => window.__pi[fn](...a), [fn, a]);
  const gs = () => page.evaluate(() => { const g = window.__game.scene.getScene('game'); return { room: g.room.id, x: g.x, y: g.y, depth: g.noor.depth, dying: g.dying, badge: g.hubBadge ? g.hubBadge.state() : null }; });
  const clear = async () => { for (let i = 0; i < 8; i++) { await pi('clearDialogue'); await sleep(150); } };
  const jumpHub = async () => { await page.evaluate(() => window.__pi.devJump('hub')); await sleep(3500); await clear(); };

  await jumpHub();
  let s = await gs();
  ok('hub: the shutter is shut at the start', s.room === 'hub' && s.badge && !s.badge.open, JSON.stringify(s.badge));

  for (const [label, x] of SPOTS) {
    for (const mode of ['walking', 'dashing']) {
      await pi('teleport', x, 236); await sleep(250); await clear();
      let minY = 1e9, minDepth = 1e9, left = false;
      const sample = async (ms) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { const q = await gs(); if (q.room !== 'hub') { left = true; break; } minY = Math.min(minY, q.y); minDepth = Math.min(minDepth, q.depth); await sleep(40); } };
      await input.move(0, -1);
      if (mode === 'walking') await sample(2200);
      else for (let i = 0; i < 3 && !left; i++) { await input.press('dash'); await sample(650); }
      const q = await gs();
      await input.stop(); await sleep(200);
      const e = await gs();
      ok(`hub: ${mode} up into the back wall ${label} (shutter shut) stops in front of the wall, still drawn in front of it`,
        !left && e.room === 'hub' && minY > OCCLUDER_DEPTH + 1 && minDepth > OCCLUDER_DEPTH && !e.badge.open,
        `min y ${minY.toFixed(1)} min depth ${minDepth.toFixed(1)} end (${Math.round(e.x)}, ${e.y.toFixed(1)}) room ${e.room} q.room ${q.room}`);
    }
  }

  // diagonal dashes into the wall corners
  for (const [label, x, dir] of [['up-left', 200, -1], ['up-right', 1080, 1]]) {
    await pi('teleport', x, 236); await sleep(250); await clear();
    let minY = 1e9, left = false;
    await input.move(dir, -1);
    for (let i = 0; i < 3 && !left; i++) { await input.press('dash'); const t0 = Date.now(); while (Date.now() - t0 < 650) { const q = await gs(); if (q.room !== 'hub') left = true; minY = Math.min(minY, q.y); await sleep(40); } }
    await input.stop(); await sleep(200);
    const e = await gs();
    ok(`hub: dashing ${label} into the back wall (shutter shut) stays in front of it`, !left && e.room === 'hub' && minY > OCCLUDER_DEPTH + 1, `min y ${minY.toFixed(1)} end (${Math.round(e.x)}, ${e.y.toFixed(1)})`);
  }

  // up the FLOOR span from the south side, shutter still shut
  await pi('teleport', 640, 450); await sleep(250); await clear();
  s = await gs();
  // open the shutter with the badge
  await pi('teleport', 1085, 236); await sleep(300); await clear();
  await page.keyboard.down('e'); await sleep(800); await page.keyboard.up('e'); await sleep(600); await clear();
  s = await gs();
  ok('hub: holding E at the coat stand takes the badge', !!s.badge?.taken, JSON.stringify(s.badge));
  await pi('teleport', 551, 212); await sleep(300); await clear();
  s = await gs();
  ok('hub: the reader shows E OPEN in front of the shut door', s.badge?.chip === 'open', JSON.stringify(s.badge));
  await page.keyboard.down('e'); await sleep(800); await page.keyboard.up('e');
  for (let i = 0; i < 30; i++) { s = await gs(); if (s.badge?.open) break; await sleep(100); }
  ok('hub: holding E at the reader with the badge opens the shutter', !!s.badge?.open, JSON.stringify(s.badge));
  await sleep(900); await clear();
  await pi('teleport', 640, 232); await sleep(250);
  await input.move(0, -1);
  let leftRoom = false;
  for (let i = 0; i < 40; i++) { s = await gs(); if (s.room === 'corridor') { leftRoom = true; break; } await sleep(100); }
  await input.stop();
  ok('hub: once the shutter is open, walking up to the door leads to the corridor', leftRoom, `room ${s.room} y ${s.y?.toFixed?.(1)}`);
  ok('hub wall: no console errors', log.errors.length === 0, log.errors.join(' | '));
} catch (e) { ok('hub wall test ran without exceptions', false, String(e && e.stack || e)); }
finally { await browser.close(); }
const fails = results.filter(r => !r.pass);
console.log(`\n${results.length - fails.length}/${results.length} passed`);
process.exit(fails.length ? 1 : 0);
