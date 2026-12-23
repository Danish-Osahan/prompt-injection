// Prompt Injection Phase 1 headless playtest: node tests/playtest.mjs
// Serves dist/ with `vite preview` (unless GAME_URL is set), walks all 6 rooms, solves the puzzles
// through test hooks + real keyboard/touch input, screenshots every room, and fails on console errors.
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { launch, open, sleep, MOBILE, DESKTOP } from './helpers.mjs';
import { office11 } from './office11.mjs';
import { combatGreybox } from './combat_greybox.mjs';
import { corridorSoftlock } from './corridor_softlock.mjs';
import { archiveSoftlock } from './archive_softlock.mjs';
import { l33Cards } from './l33_cards.mjs';
import { combo4 } from './combo4.mjs';
import { mailroom } from './mailroom.mjs';
import { devLevel } from './devlevel.mjs';
import { b1 } from './b1.mjs';
import { spawn as spawnDev } from 'node:child_process';
const PORT = 4175;
const URL_ = process.env.GAME_URL ?? `http://localhost:${PORT}/?test=1&new=1`;
const SHOTS = new URL('../screenshots/', import.meta.url).pathname;
const PHASE1 = new URL('../../mock-steal/phase1/stills/', import.meta.url).pathname;
const LEVEL1 = new URL('../../mock-steal/level1/stills/', import.meta.url).pathname;

const results = [];
mkdirSync(SHOTS, { recursive: true });
mkdirSync(PHASE1, { recursive: true });
mkdirSync(LEVEL1, { recursive: true });

const ok = (name, pass, info = '') => { results.push({ name, pass, info }); console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}${info ? '  - ' + info : ''}`); };
const st = (page) => page.evaluate(() => window.__pi.state());
const pi = (page, fn, ...a) => page.evaluate(([fn, a]) => window.__pi[fn](...a), [fn, a]);
async function waitFor(page, pred, ms = 15000) { const t0 = Date.now(); let s; while (Date.now() - t0 < ms) { s = await st(page); if (pred(s)) return s; await sleep(100); } return s; }
async function shot(page, name) { await sleep(250); await page.screenshot({ path: `${SHOTS}${name}.png` }); }
async function still1(page, name) {
  await sleep(250);
  const dest = `${PHASE1}${name}.png`;
  await page.screenshot({ path: dest });
  await page.screenshot({ path: `${SHOTS}phase1-${name}.png` });
}
async function stillL1(page, name) {
  await sleep(200);
  const dest = `${LEVEL1}${name}.png`;
  await page.screenshot({ path: dest });
  await page.screenshot({ path: `${SHOTS}level1-${name}.png` });
}
async function steal(page, from, to) {
  const took = await pi(page, 'steal', 'take', from);
  await sleep(180);
  const threw = await pi(page, 'steal', 'throw', to);
  // Wind-up (~220ms) + release (~80ms) + flight (~200ms) must finish before we assert.
  await sleep(700);
  return { took, threw };
}


async function lumStats(page, clip) {
  const b64 = (await page.screenshot({ clip })).toString('base64');
  return page.evaluate((b64) => new Promise(res => { const im = new Image(); im.onload = () => { const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d'); g.drawImage(im, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data; const n = d.length / 4; let t = 0, t2 = 0; for (let i = 0; i < d.length; i += 4) { const v = (d[i] + d[i + 1] + d[i + 2]) / 3; t += v; t2 += v * v; } const mean = t / n; res({ mean, std: Math.sqrt(Math.max(0, t2 / n - mean * mean)) }); }; im.src = 'data:image/png;base64,' + b64; }), b64);
}
async function meanLum(page, clip) {
  return (await lumStats(page, clip)).mean;
}

/** art-v9 OFFICE test level: directing camera, layers, close-ups, swap visuals, Noor reactions, pressure, reduce motion */
async function office9(browser, legacy = false) {
  // art-v11: legacy = the DEFAULT old-angle office (same directing camera / close-up shots / reactions); the lower angle runs with ?v9
  const log = { errors: [], external: [] };
  const { ctx, page, input } = await open(browser, DESKTOP, legacy ? URL_ : URL_ + '&v9', log);
  const T = legacy ? 'office' : 'v9';
  await page.waitForFunction(() => window.__pi, null, { timeout: 10000 });
  const o9 = async () => (await st(page)).office9;
  let o = await o9(), s;
  ok(legacy ? 'office: the default office is the old-angle plate (office9 only behind ?v9)' : 'v9: office runs the art-v9 perspective level', !!o && (legacy ? o.legacy && o.layers === 0 : o.layers >= 10), JSON.stringify(o && { layers: o.layers, legacy: o.legacy }));
  ok(T + ' camera: room entry opens on an establishing shot with letterbox bars', o.mode === 'establish' && o.lb > 0.5 && (legacy ? o.zoom > o.base * 1.2 : o.zoom < o.base), `${o.mode} lb ${o.lb} zoom ${o.zoom}`);
  await shot(page, (legacy ? 'v11-' : 'v9-') + '01-establishing');
  o = (await waitFor(page, s => s.office9.mode === 'play' && s.office9.lb < 0.1, 20000)).office9;
  ok(T + ' camera: establishing shot settles to gameplay framing', o.mode === 'play' && o.lb < 0.1, `${o.mode} lb ${o.lb}`);
  await shot(page, (legacy ? 'v11-' : 'v9-') + '02-office-new-angle');
  // drift + look-ahead: walking right moves the camera centre right of Noor's last position
  await pi(page, 'teleport', 560, 450); await sleep(2500); const c0 = (await o9()).cx; await input.move(1, 0); await sleep(900); await input.stop(); o = await o9();
  if (!legacy) ok(T + ' camera: follows with look-ahead (centre moves with Noor)', o.cx > c0 + 20, `cx ${c0} -> ${o.cx}`);
  else ok('office camera: the whole room stays framed in play (soft clamp, no jitter)', Math.abs(o.cx - 640) <= 1 && Math.abs(o.cy - 360) <= 1, `cx ${o.cx} cy ${o.cy}`);
  // push-in on inspect (no close-up for Dez's desk)
  await pi(page, 'read', 'o_dez'); o = (await waitFor(page, s => s.office9.mode === 'inspect' && s.office9.zoom > s.office9.playZoom * 1.05, 6000)).office9;
  ok(T + ' camera: inspect pushes in', o.mode === 'inspect' && o.zoom > o.playZoom * 1.05, `zoom ${o.zoom} play ${o.playZoom.toFixed(3)}`);
  await shot(page, (legacy ? 'v11-' : 'v9-') + '03-inspect-push-in');
  await waitFor(page, s => s.office9.mode === 'play', 8000);
  // rendered close-up (GB-15: code vision is removed, holding E inside it must not change the card)
  await pi(page, 'read', 'o_kabir'); o = (await waitFor(page, s => s.office9.card === 'kabir' && s.office9.cardA > 0.95, 8000)).office9;
  ok(T + ' close-up: inspecting Kabir\'s note cuts to its rendered close-up', o.card === 'kabir' && o.cardA > 0.95, JSON.stringify({ card: o.card, a: o.cardA }));
  { const seen = new Set([o.ph]); const t0 = Date.now(); while (Date.now() - t0 < 4000 && o.ph !== 'still') { o = await o9(); seen.add(o.ph); await sleep(60); }
  ok(T + ' close-up: one continuous shot (approach -> dissolve -> rendered dolly -> still)', o.ph === 'still' && seen.has('dolly'), [...seen].join('>')); }
  await shot(page, (legacy ? 'v11-' : 'v9-') + '04-kabir-close');
  await page.keyboard.down('e'); await sleep(900); o = (await o9()); s = await st(page); await shot(page, (legacy ? 'v11-' : 'v9-') + '04b-kabir-close-hold-e'); await page.keyboard.up('e');
  ok(T + ' close-up: no code vision while holding E (no code plate, no code line)', o.cardCode < 0.01 && !s.codeView && s.codeLines.length === 0, JSON.stringify({ card: o.card, cardCode: o.cardCode, codeView: s.codeView }));
  await sleep(300); await input.move(0, 1); await sleep(250); await input.stop(); o = (await waitFor(page, s => !s.office9.card && s.office9.mode === 'play', 4000)).office9;
  ok(T + ' close-up: moving returns smoothly to play', !o.card && o.mode === 'play', `${o.card} ${o.mode}`);
  // the phone beat: tight on Noor, she looks at her phone, then the card
  await pi(page, 'read', 'o_phone'); o = (await waitFor(page, s => s.office9.mode === 'noor', 4000)).office9;
  await waitFor(page, s => s.office9.lb > 0.6, 4000); const beat = (await o9()); await sleep(300); await shot(page, (legacy ? 'v11-' : 'v9-') + '05-phone-noor-closeup');
  ok(T + ' camera: phone = emotional close-up on Noor, letterboxed, phone anim', o.mode === 'noor' && /noor_phone_/.test(beat.anim) && beat.lb > 0.5, `${o.mode} ${beat.anim} lb ${beat.lb}`);
  o = (await waitFor(page, s => s.office9.card === 'phone' && s.office9.cardA > 0.95, 8000)).office9; await shot(page, (legacy ? 'v11-' : 'v9-') + '06-phone-close');
  ok(T + ' close-up: phone card follows the Noor beat', o.card === 'phone');
  await pi(page, 'o9', 'closeCard'); await waitFor(page, s => s.office9.mode === 'play', 4000);
  // swaps visibly change the room
  await pi(page, 'teleport', 900, 300); await sleep(1200); await shot(page, (legacy ? 'v11-' : 'v9-') + '07a-rain-sad');
  await pi(page, 'swap', 'o_rain', 'o_lamp'); o = await o9();
  ok(T + ' Noor: a swap gets a surprised reaction', o.reacting === 'surprise' && /noor_surprise_/.test(o.anim), `${o.reacting} ${o.anim}`);
  o = (await waitFor(page, s => legacy || s.office9.vars.toys > 0.98, 8000)).office9; await sleep(1900); o = await o9(); await shot(page, (legacy ? 'v11-' : 'v9-') + '07b-rain-happy');
  ok(T + ' swap: rain SAD -> HAPPY warms the window light and slows the rain', (legacy ? o.refl > 0.3 : o.vars.toys > 0.98) && o.rainK < 0.5, JSON.stringify(o.vars) + ' rainK ' + o.rainK);
  await pi(page, 'swap', 'o_photo', 'o_phone'); o = (await waitFor(page, s => legacy || s.office9.vars.flip > 0.98, 6000)).office9;
  s = await st(page);
  ok(T + ' swap: PHOTO LIES DOWN <-> PHONE LIES UP flips the photo (and the phone)', (legacy || o.vars.flip > 0.98) && s.plates.o_photo.words === 'PHOTO LIES UP' && s.plates.o_phone.words === 'PHONE LIES DOWN', `${s.plates.o_photo.words} / ${s.plates.o_phone.words}`);
  ok(T + ' swap: toy pairs only trade inside their pair', !(await pi(page, 'swap', 'o_photo', 'o_rain')));
  await pi(page, 'teleport', 330, 640); await sleep(1400); await shot(page, (legacy ? 'v11-' : 'v9-') + '08-photo-flipped');
  await pi(page, 'read', 'o_photo'); o = (await waitFor(page, s => s.office9.card === 'photo_up' && s.office9.cardA > 0.95, 8000)).office9; await shot(page, (legacy ? 'v11-' : 'v9-') + '08b-photo-up-close');
  ok(T + ' close-up: the flipped photo has its own face-up close-up', o.card === 'photo_up');
  await pi(page, 'o9', 'closeCard'); await sleep(400);
  // GB-15: holding E near the monitor never swaps the room to the code-vision wireframe
  await pi(page, 'teleport', 990, 642); await sleep(900);
  await page.keyboard.down('e'); await sleep(1200); s = await st(page); await shot(page, (legacy ? 'v11-' : 'v9-') + '09-monitor-hold-e'); await page.keyboard.up('e');
  ok(T + ' no code vision: holding E at the monitor keeps the normal room art (no wireframe, no code lines)', !s.codeView && s.codeLines.length === 0, `codeView ${s.codeView} lines ${s.codeLines.length}`);
  if (!legacy) { o = (await waitFor(page, s => s.office9.vars.claim > 0.98, 4000)).office9; await sleep(500); await shot(page, (legacy ? 'v11-' : 'v9-') + '10-claim-red');
  ok(T + ' swap visuals: claim.status DENIED turns the monitor red after the reveal', o.vars.claim > 0.98); }
  // Noor reacts: gaze toward the nearest inspectable, idles after a few seconds
  await pi(page, 'teleport', 330, 560); await input.move(0, 1); await sleep(60); await input.stop(); o = (await waitFor(page, s => /noor_look[LR]_/.test(s.office9.anim), 4000)).office9;
  ok(T + ' Noor: head turns toward the nearest inspectable while standing', /noor_look[LR]_/.test(o.anim), o.anim);
  await pi(page, 'teleport', 640, 500); await sleep(200); await pi(page, 'o9', 'idle', 4.5); o = (await waitFor(page, s => /noor_(phone|shadow)_/.test(s.office9.anim), 4000)).office9;
  await sleep(400); await shot(page, (legacy ? 'v11-' : 'v9-') + '11-noor-idle');
  ok(T + ' Noor: idles after a few seconds still (phone / looks for her shadow)', /noor_(phone|shadow)_/.test(o.anim), o.anim);
  // pressure: unread ticks, glitch, the Draft in the glass
  const u0 = o.unread; await pi(page, 'o9', 'unread'); await pi(page, 'teleport', 165, 400); s = await waitFor(page, s => s.caption.includes(`${u0 + 1} unread`), 4000);
  ok(T + ' pressure: the phone unread count ticks up (and the caption says so)', s.office9.unread === u0 + 1 && s.caption.includes(`${u0 + 1} unread`), s.caption.slice(0, 90));
  const g0 = s.office9.glitchN; await pi(page, 'o9', 'glitch'); o = await o9();
  ok(T + ' pressure: a subtle chromatic glitch can fire', o.glitchN === g0 + 1);
  await pi(page, 'teleport', 900, 260); await sleep(1500); await pi(page, 'o9', 'draft'); o = (await waitFor(page, s => s.office9.glimpse, 3000)).office9; await sleep(1400); await shot(page, (legacy ? 'v11-' : 'v9-') + '12-draft-glimpse');
  ok(T + ' pressure: a brief Draft silhouette passes behind the glass', o.draft && o.glimpse);
  ok(T + ' pressure: never punishes lingering (no damage, no timer)', (await st(page)).hp === 4);
  // reduce motion
  await pi(page, 'reduceMotion', true); await pi(page, 'goto', 'office'); s = await waitFor(page, s => s.room === 'office' && s.office9 && s.office9.roomT > 0.2, 8000); o = s.office9;
  ok(T + ' reduce motion: no establishing move, bars off', o.reduce && o.mode === 'play' && o.lb < 0.1, `${o.mode} lb ${o.lb}`);
  await pi(page, 'read', 'o_dez'); await sleep(700); o = await o9();
  ok(T + ' reduce motion: no push-in zoom', Math.abs(o.zoom - o.playZoom) < 0.01, `zoom ${o.zoom} play ${o.playZoom}`);
  await pi(page, 'reduceMotion', false);
  ok(T + ': zero console errors', log.errors.length === 0, log.errors.slice(0, 5).join(' | '));
  await ctx.close();
}

async function serve() {
  if (process.env.GAME_URL) return null;
  const p = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { cwd: new URL('..', import.meta.url).pathname, stdio: 'ignore' });
  for (let i = 0; i < 50; i++) { try { const r = await fetch(`http://localhost:${PORT}/`); if (r.ok) return p; } catch { /* not up yet */ } await sleep(200); }
  throw new Error('preview server did not start (run npm run build first)');
}

async function linger(browser) {
  const log = { errors: [], external: [] };
  const { ctx, page } = await open(browser, DESKTOP, URL_ + '&swap=1', log);
  await page.waitForFunction(() => window.__pi, null, { timeout: 10000 });
  let s;
  for (const r of ['office', 'hub', 'corridor', 'archive', 'arena', 'message']) {
    await pi(page, 'goto', r); s = await waitFor(page, s => s.room === r && s.state === 'play', 8000);
    if (s.cutscene) { await page.keyboard.down('x'); await sleep(900); await page.keyboard.up('x'); }
    await sleep(500); s = await st(page);
    if (r === 'arena') ok('linger arena (l30): nothing to read in the Draft arena (no story objects, no lost lines)', s.looks.length === 0 && s.lineIds.length === 0, `${s.looks.join(',')} ${JSON.stringify(s.lineIds)}`);
    else ok(`linger ${r}: >=4 inspectable story objects`, s.looks.length >= 4, s.looks.join(','));
    // ENVELOP + static cam: world fills 1280×720; caption HUD overlays (no world letterbox crop).
    ok(`linger ${r}: world camera fills the plate (HUD caption overlays)`, s.cam.y === 0 && s.cam.h === 720 && Math.abs(s.cam.zoom - 1) < 0.05, `bottom ${s.cam.bottom.toFixed(1)} bar ${s.cam.barY} z ${s.cam.zoom}`);
    const vis = s.amb.filter(a => a.visible && a.name !== 'line');
    const f0 = s.amb.map(a => a.frame); await sleep(700); const s2 = await st(page);
    const moved = s2.amb.filter((a, i) => a.frames > 1 && a.frame !== f0[i]).length;
    // Office rain is GlassRain (code), not the old Blender rain sheet. Saver still loops.
    const rainOn = r === 'office' && !!(s.glassRain && s.glassRain.on);
    // GB-11: the arena lost its teal rim loop with the round floor; the paper flakes are its one loop now
    const ambOk = r === 'office' ? (rainOn && (vis.length >= 1 && moved >= 1)) : (vis.length >= (r === 'arena' ? 1 : 2) && moved >= 1);
    // GB-23: the redesigned Message room (GB-13) has no ambient loops on purpose; its depth comes from 4 static fg cutouts
    if (r === 'message') {
      const fg = await page.evaluate(() => { const g = window.__game.scene.getScene('game'); return Object.entries(g.fgImgs).map(([n, im]) => ({ n, key: im.texture.key, vis: im.visible && im.alpha > 0, loaded: im.texture.key !== '__MISSING' && im.width > 1 })); });
      const want = ['bench', 'stair_rail', 'plant', 'lamp'];
      ok('linger message: redesigned room art with its 4 foreground cutouts (bench, stair rail, plant, lamp)', fg.length === 4 && want.every(n => fg.some(c => c.n === n && c.key === 'fg_message_' + n && c.vis && c.loaded)), JSON.stringify(fg));
    } else ok(`linger ${r}: >=2 Blender ambient loops, frames advancing`, ambOk, vis.map(a => a.name + ':' + a.frames).join(' ') + ` moved ${moved}` + (rainOn ? ' glassRain' : ''));
    if (r !== 'arena') {
      const first = s.looks[0];
      await pi(page, 'read', first); await sleep(350); s = await st(page);
      await shot(page, `linger-${r}-inspect`);
      ok(`linger ${r}: reading a story object logs it`, s.save.looked.includes(first), first);
      const unlocked = await pi(page, 'readAll'); await sleep(200);
      ok(`linger ${r}: inspect-all unlocks the room's extra code line`, unlocked === true);
      s = await st(page);
      const ln = s.lineIds.find(l => l.visible);
      const n = s.save.lines.length; await pi(page, 'read', ln?.id); await sleep(300); s = await st(page);
      ok(`linger ${r}: collectible unsent line picked up`, s.save.lines.length === n + 1, `${s.save.lines.length}/15`);
    }
    if (r === 'corridor') ok('corridor: no code-drawn cyan floor bars', s.corridorBars === false);
    // global fix: the longest caption line in every room wraps (<= 2 lines) and never clips at the screen edges
    const caps = await pi(page, 'captions'); const longest = caps.sort((a, b) => b.t.length - a.t.length)[0];
    await pi(page, 'capForce', longest.id, longest.t); await sleep(350); s = await st(page);
    const rows = s.captionRows; if (r === 'office' || longest.t.length > 70) await shot(page, `v9-caption-wrap-${r}`);
    if (r === 'office') ok('caption office (clarity): no screenplay caption rows; lore lives in cards', rows.length === 0, JSON.stringify(rows)); else ok(`caption wrap ${r}: longest line (${longest.t.length} chars) fits in <= 2 lines`, rows.length >= 1 && rows.length <= 2 && rows.every(q => q.x0 >= 16 && q.x1 <= 1264), JSON.stringify(rows) + ' ' + longest.t.slice(0, 40));
    await pi(page, 'capForce', null);
    if (r === 'corridor' || r === 'archive') { const sm = s.amb.filter(a => ['moth', 'drip', 'duck'].includes(a.name)); ok(`linger ${r}: small ambient loops are readable at game size (>= 20 px)`, sm.length > 0 && sm.every(a => Math.min(a.w, a.h) >= 20), sm.map(a => `${a.name} ${a.w}x${a.h}`).join(' ')); }
    if (r === 'hub') {   // two detached platforms with a dark chasm between them
      await pi(page, 'skipGapPan');
      await pi(page, 'teleport', 640, 560); await sleep(400); await shot(page, 'v9-hub-gap');
      const pit = await meanLum(page, { x: 100, y: 330, width: 90, height: 40 });
      const northLip = await meanLum(page, { x: 180, y: 242, width: 260, height: 10 });
      const southLip = await meanLum(page, { x: 180, y: 398, width: 260, height: 10 });
      const cliff = await meanLum(page, { x: 180, y: 254, width: 260, height: 16 });
      const deck = await meanLum(page, { x: 180, y: 222, width: 260, height: 14 });
      ok('hub: the gap is a dark chasm with brighter lip edges', pit < 40 && northLip > pit + 8 && southLip > pit + 8, `pit ${pit.toFixed(1)} north ${northLip.toFixed(1)} south ${southLip.toFixed(1)}`);
      ok('hub: the far platform is a lit cliff over a dark drop', cliff > pit + 8 && deck > pit + 6 && northLip > pit + 8, `cliff ${cliff.toFixed(1)} deck ${deck.toFixed(1)} pit ${pit.toFixed(1)} north ${northLip.toFixed(1)}`);
      const midCliff = await lumStats(page, { x: 480, y: 262, width: 320, height: 34 });
      const midDeep = await meanLum(page, { x: 480, y: 345, width: 320, height: 30 });
      const fogCheck = await page.evaluate(() => {
        const s = window.__game.scene.getScene('game');
        const fogs = s.objs.filter(o => o?.name?.startsWith('hub-rift-fog-')).map(o => o.depth).sort((a, b) => a - b);
        const south = s.objs.find(o => o?.name === 'hub-rift-south')?.depth;
        return { fogs, south, parallax: s.chasmParallax.length };
      });
      ok('hub: middle rift shows lit strata fading into deep pit + layered parallax fog', midCliff.mean > midDeep + 6 && midCliff.std > 3 && midDeep < 24 && fogCheck.fogs.length === 3 && fogCheck.fogs[2] < -940 && fogCheck.south === -932 && fogCheck.parallax >= 4, `midCliff ${midCliff.mean.toFixed(1)} std ${midCliff.std.toFixed(1)} midDeep ${midDeep.toFixed(1)} fog ${JSON.stringify(fogCheck)}`);
      const stand = await page.evaluate(() => {
        const s = window.__game.scene.getScene('game');
        const inH = (x, y) => s.hazards.some(h => x >= h.x && y >= h.y && x < h.x + h.w && y < h.y + h.h);
        return {
          northWalk: s.canStand(400, 236), northSafe: !inH(400, 236),
          pitHazard: inH(400, 330),
          southWalk: s.canStand(400, 430), southSafe: !inH(400, 430),
          pitH: s.hazards[0] && s.hazards[0].h,
        };
      });
      ok('hub: chasm collision matches the pit, lips are standable', stand.northWalk && stand.northSafe && stand.pitHazard && stand.southWalk && stand.southSafe && stand.pitH >= 140, JSON.stringify(stand));
      const ledge = await lumStats(page, { x: 200, y: 430, width: 220, height: 50 });
      const pitVar = await lumStats(page, { x: 100, y: 330, width: 90, height: 40 });
      ok('hub: the south ledge by the rift is tiled floor, not a flat wall', ledge.std > 5 && ledge.mean > pitVar.mean + 4, `ledge mean ${ledge.mean.toFixed(1)} std ${ledge.std.toFixed(1)} pit mean ${pitVar.mean.toFixed(1)}`);
      await pi(page, 'playGapPan');
      s = await waitFor(page, s => s.gapPan === 'playing' && s.camMid && s.camMid.zoom > 1.3 && s.camMid.y < 370, 5000);
      ok('hub: first arrival pans the camera to the gap', s.gapPan === 'playing' && s.camMid.y < 370 && s.camMid.zoom > 1.15, JSON.stringify(s.camMid));
      s = await waitFor(page, s => s.gapPan === 'done' && Math.abs(((s.camMid && s.camMid.zoom) || (s.cam && s.cam.zoom) || 0) - 1) < 0.05, 5000);
      ok('hub: the gap pan returns to the full plate', s.gapPan === 'done' && Math.abs((s.camMid && s.camMid.zoom) - 1) < 0.05, JSON.stringify(s.camMid));
    }
  }
  await pi(page, 'goto', 'office'); await waitFor(page, s => s.room === 'office', 5000); await sleep(400);
  // strict (art-v9 fix): the stand-still narrator line must actually show in the subtitle box
  await pi(page, 'teleport', 640, 500); await pi(page, 'idle', 6.5);
  await sleep(2500); s = await st(page);
  ok('linger: standing still in the clarity office stays quiet (no idle narrator line)', s.sub === '' && s.clar.caption === '', `sub "${s.sub}" cap "${s.clar.caption}"`);
  const ok1 = await pi(page, 'swap', 'o_rain', 'o_lamp'); s = await st(page);
  ok('linger: code-vision toy swaps with its partner', !!ok1 && s.plates.o_rain.words !== 'RAIN FEELS SAD', s.plates.o_rain.words + ' / ' + s.plates.o_lamp.words);
  ok('linger: toys only swap with toys', !(await pi(page, 'swap', 'o_rain', 'o_coffee')));
  await pi(page, 'teleport', 420, 520); await sleep(300); await page.keyboard.down('d'); await sleep(60); await page.keyboard.press('Space'); await sleep(110);
  await page.screenshot({ path: `${SHOTS}linger-dash-hair.png` }); await page.keyboard.up('d'); await sleep(900);
  await page.keyboard.down('e'); await sleep(650); s = await st(page); await shot(page, 'linger-hold-e-noor'); await page.keyboard.up('e');
  // GB-15: code vision is removed, so holding E never draws Noor's wireframe ghost sheet
  ok('no code vision: holding E draws no wireframe ghost of Noor and keeps the normal room art', !s.ghostTex && !s.codeView && s.codeLines.length === 0, `ghost ${s.ghostTex} codeView ${s.codeView} lines ${s.codeLines.length}`);
  ok('linger: zero console errors', log.errors.length === 0, log.errors.slice(0, 5).join(' | '));
  await ctx.close();
}

async function desktop(browser) {
  const log = { errors: [], external: [] };
  const { ctx, page, input } = await open(browser, DESKTOP, URL_, log);
  await page.waitForFunction(() => window.__pi, null, { timeout: 15000 });
  let s = await st(page);
  ok('boot: lands on the splash or title, not in the office', (s.screen === 'boot' || s.screen === 'title' || s.pane === 'splash' || s.pane === 'menu') && !s.room, `screen ${s.screen} pane ${s.pane}`);
  if (s.screen === 'boot' || s.pane === 'splash') {
    try { await pi(page, 'skipSplash'); } catch { /* */ }
  }
  s = await waitFor(page, s => s.screen === 'title' || s.pane === 'menu', 6000);
  ok('title: menu is up after the splash', s.screen === 'title' || s.pane === 'menu', `screen ${s.screen} pane ${s.pane}`);
  await stillL1(page, 'title');
  await shot(page, 'desktop-00-title');
  const started = await pi(page, 'newGame');
  await page.waitForFunction(() => {
    try { const s = window.__pi && window.__pi.state && window.__pi.state(); return s && s.screen === 'game'; } catch { return false; }
  }, null, { timeout: 15000 });
  s = await waitFor(page, s => s.screen === 'game' && s.room === 'office', 8000);
  ok('title: New Game starts the office intro or play', s.room === 'office', `room ${s.room} intro ${s.intro} started ${started}`);
  if (s.intro || s.cutscene === 'intro') {
    await sleep(5000);
    s = await st(page);
    ok('intro: cutscene is playing and skippable', s.intro || s.cutscene === 'intro', `intro ${s.intro} cut ${s.cutscene}`);
    await stillL1(page, 'intro');
    const cur = await pi(page, 'forceDraftCursor');
    ok('intro: a cursor blinks after Noor\'s typed message', !!(cur && cur.visible), JSON.stringify(cur));
    const draft = (cur && cur.lines ? cur.lines.join(' | ') : '');
    ok('intro: the opening draft line fits on the monitor', /lost everything/.test(draft), draft);
    const mailOn = await pi(page, 'forceMailHold');
    ok('intro: claim-mail tab can be held', !!mailOn, `mailOn ${mailOn}`);
    await page.keyboard.down('e'); await sleep(80); await page.keyboard.up('e'); await sleep(120);
    s = await st(page);
    ok('intro: E dismisses the claim-mail tab', s.introMail === false, `introMail ${s.introMail}`);
    try { await page.mouse.click(640, 360); } catch { /* */ }
    await page.keyboard.press('Escape');
    s = await waitFor(page, s => !s.intro && s.cutscene !== 'intro' && s.state === 'play' && !s.paused, 8000);
    ok('intro: Esc skips the opening cutscene and reaches gameplay', !!(s && s.room === 'office' && s.state === 'play' && !s.intro && !s.paused), `state ${s && s.state} intro ${s && s.intro} paused ${s && s.paused} cutscene ${s && s.cutscene}`);
    if (!s || s.intro || s.cutscene === 'intro' || s.state !== 'play') {
      await pi(page, 'skipIntro');
      s = await waitFor(page, s => !s.intro && s.cutscene !== 'intro' && s.state === 'play', 8000);
    }
  }
  ok('desktop: after intro, R0 is controllable', s.room === 'office' && s.state === 'play' && !s.intro, `state ${s.state} intro ${s.intro}`);
  try { await pi(page, 'unlockAudio'); } catch {}
  ok('audio: office room starts its own ambience', s.ambience === 'office', `amb ${s.ambience}`);

  // Mash E through the Fern/Noor opening exchange — never more than one box, and none left at the end.
  try { await page.mouse.click(640, 360); } catch { /* */ }
  await pi(page, 'openingExchange');
  s = await waitFor(page, s => !!(s.talking && (s.dialogueBoxes ?? 0) >= 1), 4000);
  await page.evaluate(() => {
    window.__dlgMax = 0;
    window.__dlgStop = false;
    const id = setInterval(() => {
      try {
        const n = (window.__pi.state().dialogueBoxes) ?? 0;
        if (n > window.__dlgMax) window.__dlgMax = n;
      } catch { /* */ }
      if (window.__dlgStop) clearInterval(id);
    }, 8);
  });
  for (let i = 0; i < 30; i++) {
    await page.keyboard.press('KeyE');
    if (i === 10) await page.screenshot({ path: '/workspace/l1-dialog-mash.png' });
    await sleep(30);
  }
  const mashMax = await page.evaluate(() => { window.__dlgStop = true; return window.__dlgMax; });
  ok('office: mashing E never stacks dialogue boxes', mashMax <= 1, `max boxes ${mashMax}`);
  s = await waitFor(page, s => !s.talking && (s.dialogueBoxes ?? 0) === 0, 15000);
  ok('office: opening exchange ends with no leftover boxes', !!(s && !s.talking && (s.dialogueBoxes ?? 0) === 0), `talking ${s && s.talking} boxes ${s && s.dialogueBoxes}`);
  try { await pi(page, 'clearDialogue'); } catch { /* */ }

  await shot(page, 'desktop-01-office');
  // movement (real keys)
  const x0 = s.player.x, y0 = s.player.y;
  await input.move(1, -1); await sleep(600); await input.stop(); s = await st(page);
  ok('desktop: 8-dir walk (diagonal) moves Noor', s.player.x - x0 > 30 && y0 - s.player.y > 30, `dx ${Math.round(s.player.x - x0)} dy ${Math.round(s.player.y - y0)}`);
  // dash
  const dx0 = s.player.x; await input.move(1, 0); await sleep(40); await input.press('dash'); await sleep(60);
  s = await st(page); const dashIframes = s.iframes > 0 && s.dashing;
  await sleep(150); await input.stop(); s = await st(page);
  ok('desktop: dash bursts forward with i-frames', s.player.x - dx0 > 100 && dashIframes, `moved ${Math.round(s.player.x - dx0)}px, iframes during dash ${dashIframes}`);
  ok('desktop: dash cooldown ~1s', s.dashCd > 0.6 && s.dashCd <= 1.0, `cd left ${s.dashCd.toFixed(2)}`);

  // After Fern's arrival dialogue, any held shield/look/surprise must release to idle/walk.
  await pi(page, 'teleport', 1008, 592); await sleep(200);
  await page.evaluate(() => {
    const sc = window.__game.scene.getScene('game');
    sc.say('fern', "That send wasn't yours.", 1400, { box: true });
  });
  s = await waitFor(page, stt => stt.talking, 4000);
  ok('office: Fern arrival dialogue starts', !!s.talking, `talking ${s.talking} anim wait`);
  s = await waitFor(page, stt => !stt.talking && stt.state === 'play', 8000);
  await sleep(80);
  let anim = await pi(page, 'noorAnim');
  ok('office: after Fern arrival dialogue, Noor is idle with no input', /^noor_idle_/.test(anim.key), `anim ${anim && anim.key}`);
  await input.move(1, 0);
  const walked = await page.evaluate(async () => {
    const t0 = performance.now();
    while (performance.now() - t0 < 120) {
      const a = window.__pi.noorAnim();
      if (/^noor_walk_/.test(a.key)) return { ok: true, ms: performance.now() - t0, key: a.key };
      await new Promise(r => requestAnimationFrame(r));
    }
    const a = window.__pi.noorAnim();
    return { ok: false, ms: 120, key: a.key };
  });
  await input.stop();
  ok('office: after Fern arrival, a direction plays walk within ~100ms', walked.ok && walked.ms <= 110, `anim ${walked.key} in ${Math.round(walked.ms)}ms`);

  // OFFICE: R at the August calendar looks (E never reads; it is the take key)
  await pi(page, 'teleport', 290, 200); await sleep(200);
  try { await page.mouse.click(640, 360); } catch { /* */ }
  await page.keyboard.down('KeyE'); await sleep(90); await page.keyboard.up('KeyE'); await sleep(250); s = await st(page);
  ok('office: tapping E at the calendar does not look (R reads)', !(s.explore && s.explore.looked && s.explore.looked.includes('calendar')), `explore ${JSON.stringify(s.explore)}`);
  await page.keyboard.down('KeyR'); await sleep(90); await page.keyboard.up('KeyR');
  s = await waitFor(page, s => !!(s.explore && s.explore.looked && s.explore.looked.includes('calendar')), 2500);
  ok('office: pressing R at the calendar looks and gets a line', !!(s.explore && s.explore.looked && s.explore.looked.includes('calendar')), `explore ${JSON.stringify(s.explore)}`);
  await pi(page, 'teleport', 140, 250); await sleep(400);
  s = await waitFor(page, s => !!(s.explore && s.explore.printer), 2000);
  ok('office: approaching the printer prints the denial letter', !!(s.explore && s.explore.printer), `explore ${JSON.stringify(s.explore)}`);

  // OFFICE (GB-7): wherever the HUD says `R look`, a real KeyR must answer. These plain lookables have no OfficeExplore spot; R used to do nothing there.
  for (const [id, x, y, rx] of [['o_dez', 380, 500, /Dez/], ['o_coffee', 180, 580, /mug|Cold|waiting/i], ['o_monitor', 940, 540, /monitor|claim/i], ['o_kabir', 700, 380, /Kabir|miss/i], ['o_sticky', 680, 180, /./]]) {
    await page.evaluate(() => { const g = window.__game.scene.getScene('game'); try { g.dialogue?.clear(); } catch {} g.busy = false; g.lookedNear = ''; });
    await pi(page, 'teleport', x, y); await sleep(350); s = await st(page);
    const hint = !!s.hudLook, before = JSON.stringify(s.explore.looked);
    await page.keyboard.down('KeyR'); await sleep(90); await page.keyboard.up('KeyR');
    s = await waitFor(page, s => s.lookedNear === id || JSON.stringify(s.explore.looked) !== before, 1800);
    const said = await waitFor(page, s => !!(s.dialogueProg && s.dialogueProg.full), 1500);
    ok(`office GB-7: R at ${id} answers (the 'R look' hint is never a dead key)`, !hint || s.lookedNear === id || JSON.stringify(s.explore.looked) !== before, `hint ${hint} lookedNear ${s.lookedNear} explore ${JSON.stringify(s.explore.looked)}`);
    if (id === 'o_dez') ok('office GB-7: R at Dez\u2019s desk speaks his line and logs it as lore', s.lookedNear === 'o_dez' && s.save.lore.includes('o_dez') && rx.test((said.dialogueProg && said.dialogueProg.full) || ''), `said "${said.dialogueProg && said.dialogueProg.full}" lore ${JSON.stringify(s.save.lore)}`);
  }
  // OFFICE: read a lost line with real KeyR (works during the dead-lift beat); E on it does nothing
  // Clear any leftover look/printer line first.
  await page.evaluate(() => { const s = window.__game.scene.getScene('game'); try { s.dialogue?.clear(); } catch {} s.busy = false; });
  const nLines = s.save.lines.length;
  await pi(page, 'teleport', 1070, 610); await sleep(250);
  try { await page.mouse.click(640, 360); } catch { /* */ }
  await page.keyboard.down('KeyE'); await sleep(90); await page.keyboard.up('KeyE'); await sleep(250); s = await st(page);
  ok('office: tapping E on a lost line does not read it', !s.save.lines.includes('o_line'), `lines ${JSON.stringify(s.save.lines)}`);
  await page.keyboard.down('KeyR'); await sleep(90); await page.keyboard.up('KeyR');
  s = await waitFor(page, s => !!(s.save && s.save.lines && s.save.lines.includes('o_line')), 2500);
  ok('office: pressing R on a lost line reads it and updates the HUD', !!(s.save.lines.includes('o_line') && s.save.lines.length === nLines + 1 && String(s.linesHud || '').includes((nLines + 1) + '/15')), `lines ${JSON.stringify(s.save.lines)} hud ${s.linesHud}`);

  // OFFICE: real-keyboard E at the dead lift panel, then hold E at the lamp
  // (not openLift / interact hooks — those hid the broken tap-E path).
  const panel = await page.evaluate(() => {
    const s = window.__game.scene.getScene('game');
    return s.impactLab ? s.impactLab.panelPos : { x: 276, y: 167 };
  });
  await pi(page, 'teleport', panel.x - 16, panel.y + 52); await sleep(200);
  try { await page.mouse.click(640, 360); } catch { /* */ }
  await sleep(80);
  await page.keyboard.down('KeyE');
  await sleep(90);
  await page.keyboard.up('KeyE');
  s = await waitFor(page, s => !!(s.lab && s.lab.lampReady), 2500);
  ok('office: tapping E at the dead panel responds and unlocks the lamp', !!(s.lab && s.lab.lampReady), `lab ${JSON.stringify(s.lab)}`);
  const lamp = await page.evaluate(() => {
    const s = window.__game.scene.getScene('game');
    return s.impactLab ? s.impactLab.lampPos : { x: 178, y: 291 };
  });
  await pi(page, 'teleport', lamp.x + 36, lamp.y + 48); await sleep(200);
  try { await page.mouse.click(640, 360); } catch { /* */ }
  await sleep(80);
  await page.keyboard.down('KeyE');
  await sleep(750);
  s = await st(page);
  const holding = !!(s.lab && (s.lab.carrying || s.lab.draining || s.lab.peelT > 0.3));
  await page.keyboard.up('KeyE');
  s = await waitFor(page, s => !!(s.lab && (s.lab.carrying || s.lab.draining || s.lab.done)), 4000);
  ok('office: holding E at the lamp peels the spark', !!(s.lab && (s.lab.carrying || s.lab.draining || s.lab.done)), `held ${holding} lab ${JSON.stringify(s.lab)}`);
  s = await waitFor(page, s => !!(s.lab && (s.lab.carrying || s.lab.done)), 4000);
  try { await page.mouse.click(640, 360); } catch { /* */ }
  await sleep(80);
  await page.keyboard.press('KeyF');
  s = await waitFor(page, s => !!(s.lab && (s.lab.flying || s.lab.throwQueued || s.lab.done)), 4000);
  if (!(s && s.lab && (s.lab.flying || s.lab.throwQueued || s.lab.done))) {
    await page.keyboard.press('KeyF');
    s = await waitFor(page, s => !!(s.lab && (s.lab.flying || s.lab.throwQueued || s.lab.done)), 2500);
  }
  ok('office: F throws a bolt projectile', !!(s.lab && (s.lab.flying || s.lab.throwQueued || s.lab.done)), `lab ${JSON.stringify(s && s.lab)}`);
  const lit = await pi(page, 'openLift');
  s = await waitFor(page, s => s.liftDone, 8000);
  ok('office: lamp spark thrown into the lift panel opens the doors', !!(s.liftDone || s.doorOpen || (s.plates.o_door && s.plates.o_door.words.includes('OPEN'))), `lit ${lit} door ${s.plates.o_door && s.plates.o_door.words} done ${s.liftDone}`);
  await still1(page, 'office-doors-open');
  await shot(page, 'desktop-02-office-lift');
  await pi(page, 'teleport', 200, 168); await sleep(500);
  s = await waitFor(page, s => s.room === 'hub', 6000);
  ok('office: walking into the open cab goes to the Mirror Hub', s.room === 'hub', s.room);
  await stillL1(page, 'room-card');
  const raw = await page.evaluate(() => JSON.parse(localStorage.getItem('pi.save.v1')));
  ok('desktop: room transition autosaves to localStorage', raw?.room === 'hub', raw?.room);

  // HUB: exactly one Fern, and the glass copy must be seen before Fern's line
  const fernSpeak = await page.evaluate(async () => {
    const t0 = performance.now();
    while (performance.now() - t0 < 7000) {
      const s = window.__game.scene.getScene('game');
      if (s.dialogue?.busy && s.dialogue.who === 'fern') return { n: s.worldFernCount(), who: 'fern' };
      await new Promise(r => requestAnimationFrame(r));
    }
    const s = window.__game.scene.getScene('game');
    return { n: s.worldFernCount(), who: s.dialogue?.who ?? null };
  });
  ok('hub: exactly one Fern while she speaks', fernSpeak.who === 'fern' && fernSpeak.n === 1, JSON.stringify(fernSpeak));
  await page.evaluate(() => {
    const s = window.__game.scene.getScene('game');
    try { s.dialogue?.clear(); } catch {}
    s.busy = false; s.cutscene = null;
    try { s.skipGapReveal(true); } catch {}
    try { s.roomCard?.destroy(); s.roomCard = undefined; } catch {}
  });
  await sleep(450);
  s = await st(page);
  ok('hub: exactly one Fern when idle (the desk plant)', s.fernCount === 1, `fernCount ${s.fernCount}`);
  await pi(page, 'teleport', 640, 600);
  await page.evaluate(() => {
    const s = window.__game.scene.getScene('game');
    s.x = 640; s.y = 600; s.dir = 'N';
    try { s.noor?.setPosition(640, 600); } catch {}
    s.idleT = 0; s.idleSaid = false; s.copyWarm = 0; s.copySeen = 0; s.copyWasVis = false; s.copyGlintT = 0;
    s.busy = false; s.cutscene = null;
  });
  const copyBeat = await page.evaluate(async () => {
    const t0 = performance.now();
    let firstVis = null, firedAt = null, early = false;
    while (performance.now() - t0 < 8000) {
      const s = window.__game.scene.getScene('game');
      const stt = window.__pi.state();
      const r = stt.refl;
      const vis = !!(r && r.visible && r.a >= 0.75 && r.sx >= 0.6);
      if (vis && !firstVis) firstVis = { t: (performance.now() - t0) / 1000, a: r.a, sx: r.sx, seen: stt.copySeen, inside: r.inside, bounds: r.bounds, pane: r.pane };
      const line = s.dialogue?.full || '';
      const fired = !!(s.dialogue?.busy && s.dialogue.who === 'fern' && /copying you|lost another hour/i.test(line));
      if (fired) {
        // Wait for the hologram and the portrait box so coverage and Fern-count asserts are stable.
        const t1 = performance.now();
        while (performance.now() - t1 < 1400) {
          const box = (s.dialogue && s.dialogue.boxBounds && s.dialogue.boxBounds());
          if (s.worldFernCount() >= 1 && s.dialogue?.holo && box && box.h > 40) break;
          await new Promise(r => requestAnimationFrame(r));
        }
        const st2 = window.__pi.state();
        const box = st2.dialogueBox || (s.dialogue && s.dialogue.boxBounds && s.dialogue.boxBounds());
        const hits = (a, b) => !!(a && a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y);
        const glass = { x: 222, y: 42, w: 182, h: 98 };
        const door = { x: 598, y: 388, w: 86, h: 176 };
        const overlapGlass = hits(box, glass);
        const overlapDoor = hits(box, door);
        const r = st2.refl;
        firedAt = { t: (performance.now() - t0) / 1000, seen: st2.copySeen, a: r?.a, sx: r?.sx, sy: r?.sy, rot: r?.rot, inside: r?.inside, bounds: r?.bounds, pane: r?.pane, fernCount: st2.fernCount, line: line.slice(0, 80), box, overlapGlass, overlapDoor };
        if ((st2.copySeen ?? 0) < 0.85 || !firstVis) early = true;
        break;
      }
      await new Promise(r => requestAnimationFrame(r));
    }
    return { firstVis, firedAt, early };
  });
  ok('hub: glass copy is obvious from the south before Fern speaks', !!(copyBeat.firstVis) && copyBeat.firstVis.a >= 0.75 && copyBeat.firstVis.sx >= 0.6, JSON.stringify(copyBeat.firstVis));
  ok('hub: Fern copy line waits until the glass copy has been seen', !!(copyBeat.firedAt) && !copyBeat.early && copyBeat.firedAt.seen >= 0.9, JSON.stringify(copyBeat));
  ok('hub: exactly one Fern during the copy line', !!(copyBeat.firedAt) && copyBeat.firedAt.fernCount === 1, JSON.stringify(copyBeat.firedAt));
  ok('hub: copy-line box does not cover the glass or the door', !!(copyBeat.firedAt && copyBeat.firedAt.box) && !copyBeat.firedAt.overlapGlass && !copyBeat.firedAt.overlapDoor && (copyBeat.firedAt.box.w || 0) <= 560, JSON.stringify(copyBeat.firedAt && copyBeat.firedAt.box));
  ok('hub: glass copy is upright and uniformly scaled', !!(copyBeat.firedAt) && Math.abs((copyBeat.firedAt.sx ?? 0) - (copyBeat.firedAt.sy ?? 1)) < 0.02 && Math.abs(copyBeat.firedAt.rot ?? 1) < 0.02, JSON.stringify(copyBeat.firedAt));
  ok('hub: front-facing copy stays inside the glass pane', !!(copyBeat.firstVis) && copyBeat.firstVis.inside === true && !!(copyBeat.firedAt) && copyBeat.firedAt.inside === true, JSON.stringify({ first: copyBeat.firstVis, fired: copyBeat.firedAt && { bounds: copyBeat.firedAt.bounds, pane: copyBeat.firedAt.pane, inside: copyBeat.firedAt.inside } }));
  const glowCasual = await pi(page, 'glowWords', 'The door is shut, then it is open.');
  const glowToken = await pi(page, 'glowWords', 'SHUT becomes OPEN.');
  ok('dialogue: lowercase open/shut do not glow', Array.isArray(glowCasual) && glowCasual.length === 0, JSON.stringify(glowCasual));
  ok('dialogue: OPEN/SHUT quality tokens still glow', Array.isArray(glowToken) && glowToken.some(w => /OPEN|SHUT/.test(w)) && glowToken.length === 2, JSON.stringify(glowToken));
  s = await st(page);
  ok('audio: hub room switches to hub ambience', s.ambience === 'hub', `amb ${s.ambience}`);
  await page.evaluate(() => {
    const s = window.__game.scene.getScene('game');
    try { s.dialogue?.clear(); } catch {}
    s.busy = false; s.cutscene = null;
    s.say('fern', 'The room is listening.', 2400, { box: true });
  });
  await sleep(250); s = await st(page);
  ok('audio: ambience ducks under dialogue', s.ambDuck === true, `duck ${s.ambDuck} talking ${s.talking}`);
  await page.evaluate(() => { const s = window.__game.scene.getScene('game'); try { s.dialogue?.clear(); } catch {} s.busy = false; s.cutscene = null; });
  await sleep(350); s = await st(page);
  ok('audio: ambience unducks after dialogue', s.ambDuck === false, `duck ${s.ambDuck}`);
  ok('audio: no ambience errors', !s.ambErrors || s.ambErrors.length === 0, JSON.stringify(s.ambErrors));
  await page.evaluate(() => { const s = window.__game.scene.getScene('game'); try { s.dialogue?.clear(); } catch {} s.busy = false; });
  await sleep(200);
  await page.evaluate(() => {
    const s = window.__game.scene.getScene('game');
    s.dir = 'S'; s.x = 640; s.y = 600;
    try { s.noor?.setPosition(640, 600); s.noor?.play('noor_idle_S', true); } catch {}
    s.copyWarm = 4; s.copySeen = 2; s.copyWasVis = true; s.busy = false;
  });
  await sleep(600);
  const backCopy = await page.evaluate(() => window.__pi.state().refl);
  ok('hub: back-facing copy stays inside the glass pane', !!(backCopy) && backCopy.visible && backCopy.inside === true, JSON.stringify(backCopy));
  const glassOn = await lumStats(page, { x: 236, y: 58, width: 70, height: 70 });
  await page.evaluate(() => {
    const s = window.__game.scene.getScene('game');
    s.copyWarm = 0; s.copyWasVis = false;
    if (s.refl) s.refl.setVisible(false);
    if (s.copyGlint) s.copyGlint.clear();
  });
  await sleep(120);
  const glassOff = await lumStats(page, { x: 236, y: 58, width: 70, height: 70 });
  await page.evaluate(() => { const s = window.__game.scene.getScene('game'); s.copyWarm = 4; s.copyWasVis = true; });
  ok('hub: glass copy actually paints into the pane', (Math.abs(glassOn.mean - glassOff.mean) > 3 || glassOn.std > glassOff.std + 2), `on mean ${glassOn.mean.toFixed(1)} std ${glassOn.std.toFixed(1)} off mean ${glassOff.mean.toFixed(1)} std ${glassOff.std.toFixed(1)}`);

  // HUB: no door. The far rift face is solid everywhere until FLOOR is written into the lane.
  const riftBlock = await page.evaluate(() => {
    const s = window.__game.scene.getScene('game');
    const doorObjs = s.children.list.filter(o => /door/i.test(o.name || '') && o.visible && o.alpha > 0.05).length;
    return { span: s.flags.span, faceL: s.canStand(300, 262), faceLane: s.canStand(640, 262), faceR: s.canStand(1000, 262), lip: s.canStand(640, 430), north: s.canStand(640, 236), doorPanel: !!(s.fgImgs.door_panel && s.fgImgs.door_panel.visible), doorObjs, word: s.riftWord && s.riftWord.word };
  });
  ok('hub: no door; the far rift face blocks crossing everywhere before the swap', !riftBlock.span && !riftBlock.faceL && !riftBlock.faceLane && !riftBlock.faceR && riftBlock.lip && riftBlock.north && !riftBlock.doorPanel && riftBlock.doorObjs === 0 && riftBlock.word === 'VOID', JSON.stringify(riftBlock));

  // E advances dialogue (complete, then close) and must not also inspect a nearby plate
  await pi(page, 'skipGapPan');
  const looked0 = await page.evaluate(() => {
    const s = window.__game.scene.getScene('game');
    try { s.dialogue?.clear(); } catch {}
    s.busy = false; s.cutscene = null;
    s.x = 256; s.y = 556; s.dir = 'N';
    try { s.noor?.setPosition(256, 556); } catch {}
    s.say('fern', 'Hold this reasonably long typing line so the first E can finish it.', 8000, { box: true });
    return s.save.looked.slice();
  });
  s = await waitFor(page, s => s.talking && s.dialogueProg && s.dialogueProg.typed.length < s.dialogueProg.full.length, 3000);
  ok('dialogue: a Fern box is still typing before E', !!(s.dialogueProg) && s.dialogueProg.typed.length < s.dialogueProg.full.length, JSON.stringify(s.dialogueProg));
  await page.keyboard.down('e'); await sleep(60); await page.keyboard.up('e'); await sleep(80);
  s = await st(page);
  ok('dialogue: first E completes the typing line', !!(s.dialogueProg) && s.dialogueProg.typed === s.dialogueProg.full && s.dialogueProg.busy && s.dialogueProg.waiting, JSON.stringify(s.dialogueProg));
  ok('dialogue: first E does not also inspect a nearby lookable', JSON.stringify(s.save.looked) === JSON.stringify(looked0), `${JSON.stringify(looked0)} -> ${JSON.stringify(s.save.looked)}`);
  await page.keyboard.down('e'); await sleep(60); await page.keyboard.up('e'); await sleep(180);
  s = await st(page);
  ok('dialogue: second E advances and closes the line', !s.talking && !(s.dialogueProg && s.dialogueProg.busy), JSON.stringify(s.dialogueProg));
  ok('dialogue: second E does not also inspect a nearby lookable', JSON.stringify(s.save.looked) === JSON.stringify(looked0), `${JSON.stringify(looked0)} -> ${JSON.stringify(s.save.looked)}`);

  // Same two-press rule while a cutscene has the scene locked (busy)
  await page.evaluate(() => {
    const s = window.__game.scene.getScene('game');
    try { s.dialogue?.clear(); } catch {}
    s.busy = true;
    s.say('noor', 'A cutscene line that should still skip when you press E.', 8000, { box: true });
  });
  s = await waitFor(page, s => s.talking, 3000);
  await sleep(50);
  await page.keyboard.down('e'); await sleep(60); await page.keyboard.up('e'); await sleep(80);
  s = await st(page);
  ok('dialogue: first E completes a cutscene line', !!(s.dialogueProg) && s.dialogueProg.typed === s.dialogueProg.full && s.dialogueProg.busy, JSON.stringify(s.dialogueProg));
  await page.keyboard.down('e'); await sleep(60); await page.keyboard.up('e'); await sleep(180);
  s = await st(page);
  ok('dialogue: second E closes a cutscene line', !s.talking && !(s.dialogueProg && s.dialogueProg.busy), JSON.stringify(s.dialogueProg));
  await page.evaluate(() => { const s = window.__game.scene.getScene('game'); s.busy = false; try { s.dialogue?.clear(); } catch {} });

  // HUB: the Caret blinks at the end of the etched word. Only holding E takes it (no F, no walk-up auto-claim).
  await page.evaluate(() => {
    const s = window.__game.scene.getScene('game');
    try { s.dialogue?.clear(); } catch {}
    s.busy = false; s.cutscene = null; s.hand = null;
  });
  let caretMode = await pi(page, 'trapCaret');
  s = await st(page);
  ok('hub: the Caret is trapped at the end of the etched rift word', s.caret && s.caret.mode === 'trapped' && s.caret.visible && Math.abs(s.caret.x - 672) < 30 && s.caret.y > 400 && s.caret.y < 460, `mode ${caretMode} ${JSON.stringify(s.caret)}`);
  await pi(page, 'teleport', 690, 470); await sleep(700);
  s = await st(page);
  ok('hub: walking up to the Caret does not claim it', s.caret.mode === 'trapped' && !s.caret.owned, JSON.stringify(s.caret));
  await page.keyboard.press('f'); await sleep(300); s = await st(page);
  ok('single take key: F never claims the Caret', s.caret.mode === 'trapped' && !s.caret.owned, JSON.stringify(s.caret));
  s = await st(page);
  ok('hub: the Caret take chip is E, verb take', !!(s.caretChip && s.caretChip.visible && s.caretChip.key === 'E' && s.caretChip.verb === 'take'), JSON.stringify(s.caretChip));
  await page.keyboard.down('e'); s = await waitFor(page, s => s.caret && s.caret.owned, 3000); await page.keyboard.up('e');
  ok('hub: holding E takes the Caret', !!(s.caret && s.caret.owned), JSON.stringify(s.caret));
  s = await waitFor(page, s => s.caret && s.caret.mode === 'follow', 3000);
  const cursors = await page.evaluate(() => {
    const s = window.__game.scene.getScene('game');
    const marks = s.children.list.filter(o => o === s.caretMark && o.visible && o.alpha > 0.1).length;
    const sprite = s.caret && s.caret.visible && s.caret.alpha > 0.1 && s.caret.willRender(s.cameras.main) ? 1 : 0;
    const glyphs = s.children.list.filter(o => o.type === 'Text' && o.visible && o.alpha > 0.1 && /^[|I\u2502]$/.test(o.text || '')).length;
    return { marks, sprite, glyphs, total: marks + sprite + glyphs };
  });
  ok('one cursor: exactly one Caret visual on screen after the take', cursors.total === 1 && cursors.sprite === 1, JSON.stringify(cursors));
  await page.evaluate(() => {
    const s = window.__game.scene.getScene('game');
    try { s.dialogue?.clear(); } catch {}
    s.busy = false; s.hand = null;
  });
  await pi(page, 'teleport', 380, 590); await sleep(80);
  const sent = await pi(page, 'sendCaret', 'h_lamp'); await sleep(700);
  s = await st(page);
  ok('single take key: sending the Caret with F never takes a word (and only guarded things accept it)', sent === false && !(s.steal && s.steal.held) && !s.hand && s.plates.h_lamp.words === 'LAMP ON FLOOR' && !(s.save.seen || []).includes('guardOpen'), `sent ${sent} steal ${JSON.stringify(s.steal && s.steal.held)} lamp ${s.plates.h_lamp.words}`);
  await page.keyboard.press('f'); await sleep(400); s = await st(page);
  ok('single take key: F at the lamp does not take FLOOR', !(s.steal && s.steal.held) && s.plates.h_lamp.words === 'LAMP ON FLOOR', `${JSON.stringify(s.steal && s.steal.held)} ${s.plates.h_lamp.words}`);
  await page.evaluate(() => { const s = window.__game.scene.getScene('game'); try { s.dialogue?.clear(); } catch {} s.busy = false; s.caretMode = 'follow'; });

  // HUB: before the swap, dashing at the rift anywhere drops her (the far face is solid)
  for (const x of [300, 640, 1000]) {
    await pi(page, 'teleport', x, 430); await sleep(300);
    await input.move(0, -1); await sleep(30); await input.press('dash'); await sleep(450); await input.stop(); s = await st(page);
    ok(`hub: dash at x=${x} cannot cross the rift before the swap`, s.player.y > 250 || s.dying, `y ${Math.round(s.player.y)} dying ${s.dying}`);
    await waitFor(page, s => !s.dying, 3000); await sleep(200);
  }

  // HUB: take FLOOR from under the lamp (E hold), throw it at the etched VOID (F): a span writes itself across
  await sleep(300);
  if (s.cutscene) { await page.keyboard.down('x'); await sleep(900); await page.keyboard.up('x'); await sleep(200); }
  await page.evaluate(() => { const s = window.__game.scene.getScene('game'); try { s.dialogue?.clear(); } catch {} s.busy = false; });
  await pi(page, 'teleport', 300, 600); await sleep(150);
  await page.keyboard.down('e'); s = await waitFor(page, s => !!(s.steal && s.steal.held), 3000); await page.keyboard.up('e');
  ok('hub: holding E at the lamp takes FLOOR', !!(s.steal && s.steal.held && s.steal.held.word === 'FLOOR'), JSON.stringify(s.steal && s.steal.held));
  await pi(page, 'teleport', 640, 500); await sleep(150);
  await page.keyboard.press('f');
  s = await waitFor(page, s => s.flags.span, 4000);
  ok('hub: F throws FLOOR into the rift word; HERE IS FLOOR', s.flags.span && s.plates.h_rift.words === 'HERE IS FLOOR' && s.plates.h_lamp.words === 'LAMP ON VOID', `${s.plates.h_rift.words} / ${s.plates.h_lamp.words}`);
  ok('hub: the FLOOR swap is the checkpoint', s.save.checkpoint.plate === 'h_rift');
  await sleep(1000);
  await still1(page, 'hub-door-open');
  await shot(page, 'desktop-04-hub-door');
  const deaths0 = s.save.deaths;
  await pi(page, 'teleport', 300, 430); await sleep(200);
  await input.move(0, -1); s = await waitFor(page, s => s.dying, 3000); await input.stop();
  ok('hub: walking into the rift beside the span still kills (UNDO)', s.dying);
  await shot(page, 'desktop-05-undo');
  s = await waitFor(page, s => !s.dying && s.lastRespawnMs > 0, 3000);
  ok('hub: respawn under 1s at checkpoint, span stays', s.lastRespawnMs > 0 && s.lastRespawnMs < 1000 && s.flags.span && s.save.deaths === deaths0 + 1, `${Math.round(s.lastRespawnMs)}ms span ${s.flags.span} y ${Math.round(s.player.y)}`);
  await pi(page, 'teleport', 300, 430); await sleep(300);
  await input.move(0, -1); await sleep(30); await input.press('dash'); await sleep(450); await input.stop(); s = await st(page);
  ok('hub: after the swap, dashing off the span still cannot cross', s.player.y > 250 || s.dying, `y ${Math.round(s.player.y)} dying ${s.dying}`);
  await waitFor(page, s => !s.dying, 3000); await sleep(200);
  await pi(page, 'teleport', 640, 440); await sleep(300);
  await input.move(0, -1); await sleep(1100); await input.stop(); s = await st(page);
  ok('hub: walking the FLOOR span crosses the rift', !s.dying && s.player.y < 250, `y ${Math.round(s.player.y)} dying ${s.dying}`);
  // l33: the north door is a shutter with a card reader; Noor's badge hangs on the coat stand and opens it
  await input.stop(); await pi(page, 'clearDialogue'); await sleep(200); s = await st(page);
  ok('hub: Noor\u2019s badge hangs on the coat stand (NOOR IS ACTIVE) and the shutter is shut', !!s.badge && !s.badge.taken && s.badge.badgeShown && !s.badge.open && s.badge.shutter && s.badge.card === 'NOOR IS ACTIVE', JSON.stringify(s.badge));
  await pi(page, 'teleport', 640, 190); await sleep(200); await input.move(0, -1); await sleep(900); await input.stop(); s = await st(page);
  ok('hub: walking into the shut door does not leave the room', s.room === 'hub' && !s.badge.open, s.room);
  await pi(page, 'teleport', 551, 206); await sleep(300); s = await st(page);
  ok('hub: the reader shows an E prompt', s.badge.chip === 'open', JSON.stringify(s.badge));
  await page.keyboard.down('e'); await sleep(800); await page.keyboard.up('e'); s = await st(page);
  ok('hub: the reader refuses without the badge (red light, door stays shut)', s.badge.reader === 'deny' && !s.badge.open && s.badge.shutter, JSON.stringify(s.badge));
  await sleep(900);
  await pi(page, 'teleport', 1085, 236); await sleep(300); s = await st(page);
  ok('hub: a take prompt shows at the badge', s.badge.chip === 'take', JSON.stringify(s.badge));
  await shot(page, 'desktop-04b-hub-badge');
  await page.keyboard.down('e'); await sleep(250); s = await st(page);
  ok('hub: taking the badge is a hold, not a tap', !s.badge.taken && s.badge.holdT > 0.1, JSON.stringify(s.badge));
  await sleep(500); await page.keyboard.up('e');
  s = await waitFor(page, s => s.badge && s.badge.taken && s.talking && s.dialogueBoxes >= 1, 3000);
  ok('hub: holding E takes the badge off the stand', s.badge.taken && !s.badge.badgeShown, JSON.stringify(s.badge));
  ok('hub: Fern says "Your card still works. Nobody else\u2019s does." in the normal speaker box', s.dialogueProg && s.dialogueProg.who === 'fern' && /Your card still works\. Nobody else.s does\./.test(s.dialogueProg.full) && s.dialogueBoxes >= 1, JSON.stringify(s.dialogueProg));
  for (let i = 0; i < 8; i++) { s = await st(page); if (!s.talking) break; await page.keyboard.press('e'); await sleep(500); }
  ok('hub: E advances Fern\u2019s box and the line ends', !s.talking, JSON.stringify(s.dialogueProg));
  await pi(page, 'teleport', 551, 206); await sleep(300);
  await page.keyboard.down('e'); await sleep(700); s = await st(page);
  await page.keyboard.up('e');
  ok('hub: holding E at the reader with the badge starts the swipe (light still red until the beep)', s.badge.reader === 'swipe' || s.badge.reader === 'ok', JSON.stringify(s.badge));
  s = await waitFor(page, s => s.badge && s.badge.open && s.badge.reader === 'ok', 4000);
  ok('hub: reader light goes green and the door opens', s.badge.open && s.badge.reader === 'ok', JSON.stringify(s.badge));
  await sleep(900); s = await st(page);
  ok('hub: the shutter has rolled away', !s.badge.shutter, JSON.stringify(s.badge));
  await shot(page, 'desktop-04c-hub-door-open');
  await pi(page, 'teleport', 640, 200); await sleep(200);
  await input.move(0, -1); s = await waitFor(page, s => s.room === 'corridor', 4000); await input.stop();
  ok('hub: north exit leads to the Dark Corridor', s.room === 'corridor');
  s = await st(page);
  ok('audio: corridor room switches to corridor ambience', s.ambience === 'corridor', `amb ${s.ambience}`);

  // CORRIDOR: switch ON → lamp; Caret opens the guard's line; clock STILL → guard; tear it
  await sleep(400); await shot(page, 'desktop-06-corridor-dark');
  s = await st(page);
  ok('corridor: Fern note hidden in the dark', !s.plates.c_note.visible);
  await pi(page, 'teleport', 205, 226); await sleep(120);
  await steal(page, 'c_switch', 'c_light');
  s = await waitFor(page, s => s.flags.lit, 4000);
  ok('corridor: take ON from the switch, throw it into the lamp', s.flags.lit && s.plates.c_note.visible, s.plates.c_light.words);
  ok('corridor: a sticky-note Scribble is born when the hall lights', !!(s.birth && s.birth.playing) || !!(s.save.seen && s.save.seen.includes('birth')), `birth ${JSON.stringify(s.birth)} seen ${(s.save.seen || []).join(',')}`);
  await still1(page, 'corridor-lamp-on');
  await stillL1(page, 'corridor');
  await shot(page, 'desktop-08-corridor-lit');
  // The guard: its line is hidden; the Caret's one job is to go in and open it for writing.
  s = await st(page);
  ok('corridor: the guard stands in front of the exit, its line hidden', !s.plates.c_dummy.visible && s.enemies.some(e => e.kind === 'dummy' && e.x > 1100) && s.caret.owned, JSON.stringify({ vis: s.plates.c_dummy.visible, owned: s.caret.owned }));
  await pi(page, 'teleport', 1100, 500); await sleep(120);
  for (let i = 0; i < 8; i++) {
    s = await st(page);
    const d0 = s.enemies.find(e => e.kind === 'dummy');
    if ((d0?.dodgeN ?? 0) >= 3 || (s.dummyDodges ?? 0) >= 3) break;
    await page.keyboard.press('j'); await sleep(280);
  }
  s = await st(page); const dummy0 = s.enemies.find(e => e.kind === 'dummy');
  ok('corridor: hits do nothing to the QUICK guard', dummy0.hp === 6 && !dummy0.dead, `hp ${dummy0.hp}`);
  ok('corridor: the QUICK guard dodges the hits', (dummy0.dodgeN ?? 0) >= 3 || (s.dummyDodges ?? 0) >= 3, `dodgeN ${dummy0.dodgeN} dummyDodges ${s.dummyDodges}`);
  await pi(page, 'teleport', 1110, 302); await sleep(120);
  await steal(page, 'c_clock', 'c_dummy');
  s = await st(page);
  ok('corridor: a word thrown at the locked guard bounces off (no line to write on yet)', !s.flags.still && s.plates.c_dummy.words === 'GUARD IS QUICK' && s.plates.c_clock.words === 'CLOCK IS STILL', `${s.plates.c_dummy.words} / ${s.plates.c_clock.words}`);
  await page.evaluate(() => { const s = window.__game.scene.getScene('game'); try { s.dialogue?.clear(); } catch {} s.busy = false; });
  await pi(page, 'teleport', 960, 450); await sleep(150);
  s = await st(page);
  ok('corridor: the first-use hint is F, write into it', !!(s.prompts || []).some(p => /write into it/.test(p)), (s.prompts || []).join(' | '));
  await page.keyboard.press('f');
  s = await waitFor(page, s => s.plates.c_dummy.visible && s.caret.mode === 'sent', 3000);
  ok('corridor: F sends the Caret into the guard and its line opens (GUARD IS QUICK)', s.plates.c_dummy.visible && s.caret.mode === 'sent' && s.caret.writing === 'c_dummy' && s.plates.c_dummy.words === 'GUARD IS QUICK', JSON.stringify(s.caret));
  s = await waitFor(page, s => s.dialogueBoxes >= 1, 2500);
  ok('corridor: the Caret open-line moment is spoken by a named speaker in a box', s.dialogueBoxes >= 1, `boxes ${s.dialogueBoxes}`);
  const fernHint = await waitFor(page, s => /STILL/.test((s.dialogueProg && s.dialogueProg.full) || '') && /clock/i.test((s.dialogueProg && s.dialogueProg.full) || ''), 9000);
  const hintLine = (fernHint.dialogueProg && fernHint.dialogueProg.full) || '';
  ok('corridor: Fern names STILL on the clock (no SLOW)', /STILL/.test(hintLine) && /clock/i.test(hintLine) && !/SLOW/.test(hintLine) && s.plates.c_clock.words.includes('STILL'), hintLine || JSON.stringify(fernHint.dialogueProg));
  ok('corridor: the clock word is etched in the room', fernHint.clockWord === 'STILL' || s.clockWord === 'STILL', `clockWord ${fernHint.clockWord || s.clockWord}`);
  await page.evaluate(() => { const s = window.__game.scene.getScene('game'); try { s.dialogue?.clear(); } catch {} s.busy = false; });
  await sleep(4400); s = await st(page);
  ok('corridor: the Caret stays parked in the open line until a word lands', s.caret.mode === 'sent' && s.caret.writing === 'c_dummy', JSON.stringify(s.caret));
  const beams0 = s.beamN;
  await pi(page, 'fireBeam', 1); await sleep(450); s = await st(page);
  // l33b: the QUICK guard darts away from Revoke, and the parked Caret follows its card; give it time to settle
  for (let i = 0; i < 12 && !(s.card && s.card.spot && Math.hypot(s.caret.x - s.card.spot.x, s.caret.y - s.card.spot.y) < 14); i++) { await sleep(250); s = await st(page); }
  const dummyAim = s.enemies.find(e => e.kind === 'dummy');
  // the Caret stays parked at the guard's ID card, on the selected word's row (staffCard caretSpot)
  const stillOnGuard = !!(dummyAim && s.caret.mode === 'sent' && s.caret.writing === 'c_dummy' && s.card && s.card.spot && Math.hypot(s.caret.x - s.card.spot.x, s.caret.y - s.card.spot.y) < 14);
  ok('corridor: bolts never move or use the Caret', s.beamN > beams0 && stillOnGuard, `beam ${s.beamN} caret ${JSON.stringify(s.caret)} dummy ${dummyAim && dummyAim.x},${dummyAim && dummyAim.y}`);
  await pi(page, 'teleport', 1110, 302); await sleep(120);
  ok('corridor: the Caret starts on the first word (GUARD), not on QUICK', s.caret.sel === 0 && s.caret.inLine, JSON.stringify(s.caret));
  const p0 = (await st(page)).player;
  await page.keyboard.press('ArrowRight'); await sleep(80); await page.keyboard.press('ArrowRight'); await sleep(150);
  { const s0 = await st(page); ok('corridor: arrow keys walk the Caret onto QUICK, Noor stays put', s0.caret.sel === 2 && Math.hypot(s0.player.x - p0.x, s0.player.y - p0.y) < 4, `sel ${s0.caret.sel} at ${Math.round(s0.player.x)},${Math.round(s0.player.y)} from ${Math.round(p0.x)},${Math.round(p0.y)}`); }
  await steal(page, 'c_clock', 'c_dummy');
  s = await waitFor(page, s => s.flags.still, 3000);
  ok('corridor: take STILL from the stopped clock, write it into the open line: GUARD IS STILL', s.flags.still && s.plates.c_dummy.words === 'GUARD IS STILL' && s.plates.c_clock.words === 'CLOCK IS QUICK', `${s.plates.c_dummy.words} / ${s.plates.c_clock.words}`);
  const frozen = s.enemies.find(e => e.kind === 'dummy');
  ok('corridor: STILL freezes the guard', !!(frozen && s.flags.still && frozen.state === 'idle' && frozen.hp === 6 && !frozen.dead), JSON.stringify(frozen));
  s = await waitFor(page, s => s.caret.mode === 'follow', 3000);
  ok('corridor: the Caret comes home once the word lands', s.caret.mode === 'follow' && !s.caret.writing, JSON.stringify(s.caret));
  ok('corridor: no floating unattributed lines (IT ISN\u2019T AWAKE is gone)', !(await page.evaluate(() => window.__game.scene.getScene('game').children.list.some(o => o.type === 'Text' && /ISN.T AWAKE/.test(o.text || '')))));
  await page.evaluate(() => { const s = window.__game.scene.getScene('game'); try { s.dialogue?.clear(); } catch {} s.busy = false; });
  await pi(page, 'teleport', 1110, 470); await input.move(1, 0); await sleep(30); await input.stop();
  let swings = 0; for (let i = 0; i < 30; i++) { s = await st(page); if (s.enemies[0].dead) break; await page.keyboard.press('j'); swings++; await sleep(230); if (swings === 2) await shot(page, 'desktop-09-dummy-fight'); }
  s = await st(page);
  ok('corridor: the STILL guard tears under the TYPE combo', s.enemies[0].dead, `${swings} swings, hp ${s.hp}`);
  await pi(page, 'teleport', 1150, 420); await input.move(1, 0); s = await waitFor(page, s => s.room === 'archive', 4000); await input.stop();
  ok('corridor: alcove exit opens -> Flooded Archive', s.room === 'archive');

  // ARCHIVE (GB-5): one trade between two cards. Take ASLEEP from Dez, write it on the Keeper, AWAKE goes back to Dez.
  await sleep(400); await shot(page, 'desktop-10-archive-flooded');
  await sleep(1600); await page.evaluate(() => { const s = window.__game.scene.getScene('game'); try { s.dialogue?.clear(); } catch {} s.busy = false; });
  s = await st(page);
  ok('archive: two hidden cards, nothing else to read (DEZ IS ASLEEP / KEEPER IS AWAKE)', !!s.archive && !['a_drawer', 'a_water', 'a_stairs', 'a_bridge', 'a_cooler', 'a_books', 'a_towel', 'a_ink', 'a_notes'].some(k => k in s.plates) && s.plates.a_dez.words === 'DEZ IS ASLEEP' && s.plates.a_keeper.words === 'KEEPER IS AWAKE' && s.archive.dezCard.state === 'hidden' && s.archive.keeperCard.state === 'hidden', Object.keys(s.plates).join(','));
  ok('archive: no duck, cooler, notes or scribble in the room', !s.enemies.length && !s.amb.some(a => ['duck', 'ripple'].includes(a.name)), `enemies ${s.enemies.length} amb ${s.amb.map(a => a.name).join(',')}`);
  await pi(page, 'archiveAim', 430, 175);
  await pi(page, 'teleport', 170, 390); await sleep(250);
  await page.keyboard.press('f'); s = await waitFor(page, s => s.archive.phase === 'inDez', 2500);
  ok('archive: F near Dez sends the Caret into his card (it opens)', s.archive.phase === 'inDez' && s.archive.dezCard.state === 'open' && s.caret.mode === 'sent', JSON.stringify({ p: s.archive.phase, c: s.archive.dezCard.state }));
  { const d = await waitFor(page, s => /Cards give words too/.test((s.dialogueProg && s.dialogueProg.full) || ''), 3000); ok('archive: Fern teaches the take ("Cards give words too. Take his.")', /Cards give words too\. Take his\./.test((d.dialogueProg && d.dialogueProg.full) || ''), (d.dialogueProg && d.dialogueProg.full) || '-'); }
  await page.evaluate(() => { const s = window.__game.scene.getScene('game'); try { s.dialogue?.clear(); } catch {} s.busy = false; });
  await page.keyboard.press('ArrowRight'); await sleep(90); await page.keyboard.press('ArrowRight'); await sleep(160);
  await page.keyboard.down('e'); await sleep(700); await page.keyboard.up('e'); await sleep(250); s = await st(page);
  ok('archive: E hold takes ASLEEP off Dez (his card shows the gap, plates unchanged until the trade)', s.archive.carried === 'ASLEEP' && s.archive.phase === 'carry' && s.archive.dezCard.blankWord === 'ASLEEP' && s.plates.a_dez.words === 'DEZ IS ASLEEP', JSON.stringify({ c: s.archive.carried, p: s.archive.phase, b: s.archive.dezCard.blankWord }));
  await pi(page, 'teleport', 480, 470); await sleep(350); s = await st(page);
  ok('archive: the Keeper card shows the open-line sign while a carried word is in range', s.archive.ready && s.archive.keeperCard.state === 'ready', s.archive.keeperCard.state);
  await shot(page, 'desktop-10b-archive-open-line');
  await page.keyboard.press('f'); s = await waitFor(page, s => s.archive.phase === 'inKeeper', 2500);
  ok('archive: F sends the Caret, carrying ASLEEP, into the Keeper line', s.archive.phase === 'inKeeper' && s.archive.keeperCard.state === 'open', s.archive.phase);
  await sleep(400); await page.keyboard.press('ArrowRight'); await sleep(90); await page.keyboard.press('ArrowRight'); await sleep(160); await page.keyboard.press('f');
  s = await waitFor(page, s => s.archive.traded, 2500);
  ok('archive: F writes ASLEEP over AWAKE; AWAKE goes back to Dez in the same step', s.plates.a_keeper.words === 'KEEPER IS ASLEEP' && s.plates.a_dez.words === 'DEZ IS AWAKE' && s.archive.carried === null, `${s.plates.a_keeper.words} / ${s.plates.a_dez.words}`);
  { const d = await waitFor(page, s => /Monday came/.test((s.dialogueProg && s.dialogueProg.full) || ''), 8000); ok('archive: Dez wakes and speaks, named, in a box', /Monday came\. Nobody read it\./.test((d.dialogueProg && d.dialogueProg.full) || '') && d.dialogueBoxes >= 1, (d.dialogueProg && d.dialogueProg.full) || '-'); }
  s = await waitFor(page, s => s.bridgeDown, 25000);
  ok('archive: Dez lowers the bridge', s.flags.bridge && s.bridgeDown && s.archive.dez === 'a13_dez_awake' && s.archive.keeper === 'a13_keeper_asleep', `bridge ${s.bridgeDown} dez ${s.archive.dez} keeper ${s.archive.keeper}`);
  await sleep(1200); await page.evaluate(() => { const s = window.__game.scene.getScene('game'); try { s.dialogue?.clear(); } catch {} s.busy = false; });
  await still1(page, 'archive-bridge-down');
  await pi(page, 'teleport', 420, 420); await input.move(1, 0); await sleep(2400); await input.stop(); s = await st(page);
  ok('archive: Noor walks across the bridge', s.player.x > 840, `x ${Math.round(s.player.x)}`);
  await shot(page, 'desktop-11-archive-bridge');
  await pi(page, 'teleport', 1180, 420); await input.move(1, 0); s = await waitFor(page, s => s.room === 'arena', 4000); await input.stop();
  ok('archive: east exit -> Draft arena', s.room === 'arena');

  // ARENA: take WEAK from the ID card in the open drawer (l31 Cabinet Walls), throw it at the Draft
  s = await waitFor(page, s => s.boss && s.boss.state !== 'intro' && s.state === 'play', 5000);
  ok('arena: Draft fight starts (36 HP, guarded)', s.boss?.hp === 36 && s.boss.guarded, JSON.stringify(s.boss));
  ok('arena (l30/l32): the boss-fight music plays (Paranoid Truth, on the music slider)', s.music?.cue === 'tense' && s.music.playing && s.music.vol > 0, JSON.stringify(s.music));
  await sleep(1500); s = await st(page);
  ok('arena (l32): boss music level 0.88 x slider (about -27 LUFS)', Math.abs(s.music.vol - 0.88 * 0.85) < 0.01, JSON.stringify(s.music));
  ok('arena (l32): paper bed dipped 6 dB at 51.8 Hz while the boss music plays', s.bedNotchDb < -5, `notch ${s.bedNotchDb}`);
  const near = async () => { const b = (await st(page)).boss; await pi(page, 'teleport', b.x, b.y + 60); await input.move(0, -1); await sleep(30); await input.stop(); };
  await pi(page, 'bossFreeze', true); await pi(page, 'invuln', 60); await near(); await page.keyboard.press('j'); await sleep(150); s = await st(page);
  ok('arena: STRONG guard blocks most damage (x0.25)', Math.abs(s.boss.hp - 35.75) < 0.01, `hp ${s.boss.hp}`);
  await pi(page, 'invuln', 60); await pi(page, 'bossAttack', 'swipe'); await sleep(250); s = await st(page);
  ok('arena: Paper Swipe telegraphs (floor flash wind-up)', s.boss.state === 'swipeTell', s.boss.state);
  await shot(page, 'desktop-12-draft-telegraph');
  await pi(page, 'invuln', 60); await pi(page, 'bossAttack', 'toss'); await sleep(450); await shot(page, 'desktop-13-draft-toss-tell'); s = await waitFor(page, s => s.boss.balls >= 3, 2000);
  ok('arena: Crumple Toss throws 3 balls', s.boss.balls >= 3, `balls ${s.boss.balls}`);
  await pi(page, 'invuln', 60); await pi(page, 'bossAttack', 'ring'); s = await waitFor(page, s => s.boss.ring, 3000); await shot(page, 'desktop-14-rephrase-ring');
  s = await waitFor(page, s => s.boss.state === 'punish', 2000);
  ok('arena: REPHRASE ring then 2s punish window', s.boss.state === 'punish' && s.boss.punishCount >= 1);
  const hpP = s.boss.hp; await near(); await page.keyboard.press('j'); await sleep(120); s = await st(page);
  ok('arena: punish window doubles damage', Math.abs(hpP - s.boss.hp - 0.5) < 0.01, `took ${(hpP - s.boss.hp).toFixed(2)} (guarded 0.25 x2)`);
  await pi(page, 'bossFreeze', true);
  // l31: the cabinet banks are at phase 1 and exactly one drawer is open with the card (WEAK) on it
  s = await waitFor(page, s => s.walls?.drawer?.open, 4000);
  ok('arena (l31): cabinet banks at phase 1 and one drawer open with the card', s.walls && s.walls.phase === 0 && s.walls.inner.l === 164 && s.walls.inner.r === 1116 && s.walls.drawer?.open, JSON.stringify(s.walls));
  const dr1 = s.walls.drawer;
  await pi(page, 'teleport', dr1.x + (dr1.side === 'L' ? 34 : -34), dr1.y + 12); await sleep(200);
  await page.keyboard.down('e'); await sleep(700); await page.keyboard.up('e'); await sleep(200); s = await st(page);
  ok('arena (l31): holding E at the open drawer takes WEAK off the card', s.steal?.held?.word === 'WEAK' && s.steal.held.from === 'r_weak', JSON.stringify(s.steal));
  s = await waitFor(page, s => !s.walls.drawer, 2000);
  ok('arena (l31): the drawer closes after the take', !s.walls.drawer && s.walls.takes >= 1, JSON.stringify(s.walls));
  await pi(page, 'steal', 'undo'); s = await waitFor(page, s => s.walls?.drawer?.open, 4000);
  ok('arena (l31): with the word back, another drawer opens elsewhere after a beat', !!s.walls.drawer?.open && s.walls.drawer.row !== dr1.row, `${JSON.stringify(dr1)} -> ${JSON.stringify(s.walls.drawer)}`);
  const dr2 = s.walls.drawer; await pi(page, 'teleport', dr2.x + (dr2.side === 'L' ? 34 : -34), dr2.y + 12); await sleep(150);
  await steal(page, 'r_weak', 'r_guard');
  s = await waitFor(page, s => s.boss && !s.boss.guarded, 4000);
  ok('arena: take WEAK from the drawer card, throw it at the Draft', !s.boss.guarded && /WEAK/.test(s.boss.sign || ''), `${s.boss.sign} guardT ${s.boss.guardT}`);
  await still1(page, 'arena-guard-broken');
  await stillL1(page, 'arena');
  await near(); await shot(page, 'desktop-15-guard-broken');
  const hpG = s.boss.hp; await page.keyboard.press('j'); await sleep(150); s = await st(page);
  ok('arena: broken guard takes full damage', Math.abs(hpG - s.boss.hp - 1) < 0.01, `took ${(hpG - s.boss.hp).toFixed(2)}`);
  await pi(page, 'bossFreeze', true); await near(); await sleep(1600);
  await page.keyboard.down('j'); await sleep(900); await page.keyboard.up('j'); await sleep(150); s = await st(page);
  ok('move: SELECT hold-drag line hits the Draft', s.selectN >= 1 && s.selectHits >= 1, `selects ${s.selectN} hits ${s.selectHits}`);
  await pi(page, 'perfectDodge', 'ball'); s = await st(page);
  ok('move: perfect dodge CUTs the attack', s.stored === 'ball' && s.perfectN >= 1);
  const hpC = s.boss.hp; await page.keyboard.press('j'); await sleep(400); s = await st(page);
  ok('move: next press PASTEs it back (3 dmg)', s.pasteN >= 1 && s.stored === null && hpC - s.boss.hp >= 2.9, `took ${(hpC - s.boss.hp).toFixed(2)}`);
  await pi(page, 'bossHp', 18.6); await near(); await page.keyboard.press('j'); await sleep(250); s = await st(page);
  ok('arena: half health splits into two shadowless Drafts', s.boss.split && s.boss.fake, JSON.stringify(s.boss));
  s = await waitFor(page, s => s.walls && s.walls.phase === 1 && !s.walls.sliding, 3000);
  ok('arena (l31): phase 2 slides both cabinet banks in (floor 284..996), Drafts kept on the floor', s.walls.inner.l === 284 && s.walls.inner.r === 996 && s.walls.slideN === 1 && s.boss.x >= s.walls.draftX.l - 0.5 && s.boss.x <= s.walls.draftX.r + 0.5, JSON.stringify(s.walls) + ' boss ' + s.boss.x);
  await pi(page, 'reguard'); await sleep(200); s = await st(page);
  const top = s.save.wordLog[0]?.word ?? 'STRONG';
  ok('arena: split sign uses the most-placed word (tease)', s.boss.sign === `THE DRAFT IS ${top === 'WEAK' ? 'STRONG' : top}` && s.boss.guarded, `${s.boss.sign} (top ${top})`);
  await pi(page, 'bossFreeze', true); await shot(page, 'desktop-16-draft-split');
  await near(); await page.keyboard.press('j'); await sleep(450); s = await st(page);
  ok('arena: hitting the real Draft dispels the fake', !s.boss.fake);
  await page.keyboard.press('g'); await sleep(100); s = await st(page);
  ok('move: FERN ROOT (G) pins the Draft', s.rootN === 1 && s.rootUsed && s.boss.pinT > 1.0, `pin ${s.boss.pinT.toFixed(2)} growth ${s.save.fernGrowth}`);
  await page.keyboard.press('g'); await sleep(100); s = await st(page);
  ok('move: FERN ROOT is once per fight', s.rootN === 1);
  await pi(page, 'bossHp', 10); s = await waitFor(page, s => s.walls && s.walls.phase === 2 && !s.walls.sliding, 3500);
  ok('arena (l31): phase 3 slides the banks to the corridor (floor 394..886)', s.walls.inner.l === 394 && s.walls.inner.r === 886 && s.walls.slideN === 2, JSON.stringify(s.walls));
  // l32: the walk starts at y 512, in the gap between drawer rows 3 and 4. After the reguard, WEAK is back on the card and a
  // left drawer reopens at a random row; at y 560 an open row-4 drawer (its collider reaches x 464) stopped Noor before the bank.
  await pi(page, 'teleport', 640, 512); await input.move(-1, 0);
  { let prev = null, still = 0; const t0 = Date.now();   // walk until she has stopped against the bank (or 4 s)
    while (Date.now() - t0 < 4000) { await sleep(100); s = await st(page); still = prev !== null && Math.abs(s.player.x - prev) < 0.2 ? still + 1 : 0; prev = s.player.x; if (still >= 3 && Date.now() - t0 > 1200) break; } }
  await input.stop(); s = await st(page);
  ok('arena (l31): Noor cannot walk into the left cabinet bank', s.player.x >= s.walls.walkX.l - 1 && s.player.x < s.walls.walkX.l + 20, `x ${s.player.x.toFixed(1)} walk ${JSON.stringify(s.walls.walkX)}`);
  await pi(page, 'kill'); s = await waitFor(page, s => !s.dying && s.lastRespawnMs > 0 && s.boss && s.boss.hp === 36, 3000);
  ok('arena (l31): retry puts the cabinet banks back at phase 1 at once', s.walls && s.walls.phase === 0 && s.walls.inner.l === 164 && s.walls.inner.r === 1116 && !s.walls.sliding, JSON.stringify(s.walls));
  ok('arena: death restarts the fight at the arena door', s.boss.hp === 36 && !s.boss.split && Math.abs(s.player.y - 660) < 5 && s.boss.guarded, `hp ${s.boss.hp} y ${Math.round(s.player.y)}`);
  s = await st(page); ok('arena (l32): retry keeps the boss music playing', s.music?.cue === 'tense' && s.music.playing, JSON.stringify(s.music));
  s = await waitFor(page, s => s.boss.state !== 'intro', 3000);
  await pi(page, 'bossFreeze', true); await pi(page, 'invuln', 60); await pi(page, 'bossHp', 0.2); await near(); await page.keyboard.press('j'); await sleep(400); s = await st(page);
  ok('arena: win drops the claim shard', s.boss.won && s.save.defeated.includes('shard1') && s.save.defeated.includes('draft'));
  await sleep(3200); s = await st(page); ok('arena (l30): the fight music fades out once the Draft falls', s.music?.cue === 'none' && !s.music.playing, JSON.stringify(s.music));
  await sleep(800); s = await st(page); ok('arena (l32): paper bed 51.8 Hz dip lifts after the music is gone', Math.abs(s.bedNotchDb) < 0.5, `notch ${s.bedNotchDb}`);
  await sleep(500); await shot(page, 'desktop-17-draft-defeated');
  await pi(page, 'teleport', 640, 175); await input.move(0, -1); s = await waitFor(page, s => s.room === 'message', 4000); await input.stop();
  ok('arena: north door -> Message Room', s.room === 'message');

  // MESSAGE + end screen + back to the menu + Continue
  s = await waitFor(page, s => s.save.phaseComplete, 20000);
  ok('message: chat plays, PHASE 1 COMPLETE saved', s.save.phaseComplete);
  await still1(page, 'message-complete');
  await shot(page, 'desktop-18-message-complete');
  ok('systems: Phase 1 rooms solved on the steal path', s.flags && s.save.defeated.includes('draft') && s.save.phaseComplete, `helped ${s.save.helped.join(',')} wilted ${s.save.wilted.join(',')}`);
  ok('systems: word memory records thrown qualities', s.save.swapLog.length >= 4, (s.save.wordLog || []).map(w => w.word + 'x' + w.count).join(' '));

  s = await waitFor(page, s => s.endScreen || s.cutscene === 'end', 8000);
  ok('end: Level 1 complete screen follows the message room', !!(s.endScreen || s.cutscene === 'end'), `end ${s.endScreen} cut ${s.cutscene}`);
  ok('end: complete screen shows lost lines x/15', typeof s.endLines === 'string' && /Lost lines  \d+\/15/.test(s.endLines), `endLines ${s.endLines}`);
  await stillL1(page, 'end');
  await shot(page, 'desktop-18b-end');
  await pi(page, 'toMenu');
  await page.waitForFunction(() => {
    try { const s = window.__pi && window.__pi.state && window.__pi.state(); return s && (s.screen === 'title' || s.pane === 'menu'); } catch { return false; }
  }, null, { timeout: 10000 });
  s = await st(page);
  ok('end: Back to menu returns to the title', s.screen === 'title' || s.pane === 'menu', `screen ${s.screen} pane ${s.pane} continue ${s.hasContinue}`);
  ok('title: Continue is available after a save', s.hasContinue === true, `hasContinue ${s.hasContinue}`);
  await pi(page, 'continueGame');
  await page.waitForFunction(() => {
    try { const s = window.__pi && window.__pi.state && window.__pi.state(); return s && s.screen === 'game' && s.room; } catch { return false; }
  }, null, { timeout: 15000 });
  s = await waitFor(page, s => s.screen === 'game' && s.room, 8000);
  ok('title: Continue resumes the last room', s.room === 'message' && s.save && s.save.phaseComplete, `room ${s.room}`);
  await page.goto(URL_.replace('&new=1', '') + '&skipTitle=1');
  await page.waitForFunction(() => window.__pi && window.__pi.state && window.__pi.state().room, null, { timeout: 10000 });
  s = await waitFor(page, s => s.screen === 'game' && s.room, 8000);
  ok('save: reload resumes in the saved room', s.room === 'message' && s.save.phaseComplete, s.room);
  await pi(page, 'goto', 'archive');
  s = await waitFor(page, s => s.room === 'archive' && !s.endScreen && s.cutscene !== 'end' && !s.paused, 8000);
  ok('save: puzzle progress kept on revisit (the trade and the bridge)', s.flags && s.flags.bridge && s.plates.a_keeper.words === 'KEEPER IS ASLEEP' && s.plates.a_dez.words === 'DEZ IS AWAKE', `${s.plates.a_keeper && s.plates.a_keeper.words} / ${s.plates.a_dez && s.plates.a_dez.words}`);
  ok('audio: archive room switches to archive ambience', s.ambience === 'archive', `amb ${s.ambience}`);
  if (s.paused) { await page.keyboard.press('Escape'); await sleep(200); }
  await page.keyboard.press('Escape'); await sleep(200); s = await st(page);
  ok('pause: Esc opens the controls menu', s.paused, `paused ${s.paused} state ${s.state} cut ${s.cutscene} room ${s.room}`);
  await shot(page, 'desktop-19-pause');
  await page.keyboard.press('Escape'); await page.keyboard.press('Backquote'); await sleep(200);
  await shot(page, 'desktop-20-debug');
  ok('desktop: zero console errors', log.errors.length === 0, log.errors.slice(0, 5).join(' | '));
  ok('desktop: no external requests', log.external.length === 0, log.external.slice(0, 3).join(' '));
  await ctx.close();
}

async function mobile(browser) {
  const log = { errors: [], external: [] };
  const { ctx, page, input } = await open(browser, MOBILE, URL_ + '&swap=1', log);
  await page.waitForFunction(() => window.__pi, null, { timeout: 10000 }); await sleep(300);
  let s = await st(page);
  ok('mobile: touch input detected, touch prompts shown', s.inputKind === 'touch' && s.clar?.caption === 'Drag to walk', s.clar?.caption);
  await shot(page, 'mobile-01-office');
  { // clarity office on touch: tap the SHUT tag, tap TYPE = combo, hold TYPE + release = beam
    await pi(page, 'teleport', 205, 236); await sleep(500); let q = await st(page); await input.tap(q.clar.tag.x, q.clar.tag.y); await sleep(300); q = await st(page);
    ok('mobile clarity: tapping the SHUT tag opens the picker', q.clar.picker === 'o_door', String(q.clar.picker)); await shot(page, 'mobile-v11c-picker'); await pi(page, 'clar', 'close');
    const d = q.clar.dummy; await pi(page, 'teleport', d.x - 80, d.y + 4); await sleep(300);
    for (let i = 0; i < 3; i++) { await input.press('attack'); await sleep(240); } await sleep(300); q = await st(page);
    ok('mobile clarity: tapping the attack button lands the 3-hit combo', q.clar.combo >= 3, `hits ${q.clar.combo}`);
    await input.hold('attack', 750); await sleep(400); q = await st(page);
    ok('mobile clarity: holding then releasing the attack button fires the beam', q.clar.beam >= 1, `beam hits ${q.clar.beam}`);
    await pi(page, 'teleport', 110, 470); await sleep(300);
  }
  const x0 = s.player.x; await input.move(1, 0); await sleep(500); s = await st(page);
  ok('mobile: virtual stick moves Noor', s.player.x - x0 > 50, `${Math.round(s.player.x - x0)}px`);
  const d0 = s.player.x; await input.press('dash'); await sleep(200); await input.stop(); s = await st(page);
  ok('mobile: DASH button dashes', s.player.x - d0 > 100 && s.dashCd > 0, `${Math.round(s.player.x - d0)}px`);
  await pi(page, 'teleport', 232, 655); await sleep(100); await input.press('interact'); await sleep(200); s = await st(page);
  ok('mobile: READ button reads', s.save.lore.includes('o_coffee'));
  // hub drag-swap on touch
  await pi(page, 'goto', 'hub'); await sleep(200); await pi(page, 'skipGapPan'); await sleep(500);
  await pi(page, 'read', 'h_lamp'); await pi(page, 'teleport', 640, 480); await sleep(1300); s = await st(page);
  const shutChip = s.chips.find(c => c.id === 'h_rift' && c.where === 'cap');
  ok('mobile: caption shows VOID as a chip; touch buttons sit above the caption bar', !!shutChip && s.handChip.y < 626, JSON.stringify(s.chips));
  const cdp = await ctx.newCDPSession(page);
  const toPage = (x, y) => page.evaluate(([x, y]) => { const s = window.__game.scale; const b = s.canvasBounds; return { x: b.left + x / s.displayScale.x, y: b.top + y / s.displayScale.y }; }, [x, y]);
  const a = await toPage(s.handChip.x, s.handChip.y), b = await toPage(shutChip.x, shutChip.y);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: a.x, y: a.y, id: 7 }] });
  for (let i = 1; i <= 8; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: a.x + (b.x - a.x) * i / 8, y: a.y + (b.y - a.y) * i / 8, id: 7 }] }); await sleep(30); }
  await shot(page, 'mobile-02-hub-drag');
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await sleep(300);
  s = await st(page);
  ok('mobile: drag FLOOR onto VOID writes the span', s.flags.span, s.plates.h_rift.words);
  // global fix: after a touch drag-swap the page must not be panned and the HUD must sit fully inside the canvas
  const geo = await page.evaluate(() => { const c = document.querySelector('canvas').getBoundingClientRect(); const sc = window.__game.scene.getScene('game'); const b = sc.hud.path.getBounds(); return { sx: window.scrollX, vv: window.visualViewport ? window.visualViewport.offsetLeft : 0, cl: c.left, cw: c.width, hx: b.x, hv: sc.hud.path.visible && sc.hud.title.visible }; });
  ok('mobile: HUD not clipped after a touch drag-swap (no page pan, HUD inside the canvas)', geo.sx === 0 && geo.vv === 0 && geo.cl >= 0 && geo.hx >= 20 && geo.hv, JSON.stringify(geo));
  await shot(page, 'mobile-03-hub-open');
  // GB-15: holding READ (touch) no longer opens code vision
  const rb = await toPage(1178, 392);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: rb.x, y: rb.y, id: 9 }] }); await sleep(650); s = await st(page);
  await shot(page, 'mobile-04-hold-read');
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await sleep(200);
  ok('mobile: holding READ keeps the normal room art (code vision removed)', !s.codeView && s.codeLines.length === 0, `codeView ${s.codeView}`);
  ok('mobile: zero console errors', log.errors.length === 0, log.errors.slice(0, 5).join(' | '));
  await ctx.close();
}

const server = await serve();
const browser = await launch();
const T11 = { ok, st, pi, waitFor, shot, URL_ };
async function withDevServer(fn) {
  // the dev level select only exists in dev builds, so these checks also start a vite dev server
  const port = Number(process.env.DEV_PORT ?? 4297);
  const p = spawnDev('npx', ['vite', '--port', String(port), '--strictPort'], { cwd: new URL('..', import.meta.url).pathname, stdio: 'ignore' });
  process.env.DEV_URL = 'http://localhost:' + port;
  try { for (let i = 0; i < 60; i++) { try { const r = await fetch(process.env.DEV_URL + '/'); if (r.ok) break; } catch {} await sleep(250); } await fn(); } finally { p.kill(); }
}
try { if (process.env.ONLY_B1) { await withDevServer(() => b1(browser, T11)); } else if (process.env.ONLY_DEVLEVEL) { await withDevServer(() => devLevel(browser, T11)); } else if (process.env.ONLY_MAILROOM) { await mailroom(browser, T11); } else if (process.env.ONLY_ARCHIVE) { await archiveSoftlock(browser, T11); } else if (process.env.ONLY_SOFTLOCK) { await corridorSoftlock(browser, T11); await archiveSoftlock(browser, T11); } else if (process.env.ONLY_COMBO4) { await combo4(browser, T11); } else if (process.env.ONLY_L33) { await l33Cards(browser, T11); await combo4(browser, T11); } else if (process.env.ONLY_COMBAT) { await combatGreybox(browser, T11); } else if (process.env.ONLY_DESKTOP) { await desktop(browser); } else if (process.env.ONLY_V11) { await office11(browser, { ...T11, URL_: URL_ + '&swap=1' }); } else if (process.env.ONLY_V9) { await office9(browser); } else { if (!process.env.ONLY_LINGER) await desktop(browser); await linger(browser); if (process.env.ONLY_LINGER) { await browser.close(); process.exit(0); } await office11(browser, { ...T11, URL_: URL_ + '&swap=1' }); await combatGreybox(browser, T11); await corridorSoftlock(browser, T11); await archiveSoftlock(browser, T11); await l33Cards(browser, T11); await combo4(browser, T11); await mailroom(browser, T11); await withDevServer(() => devLevel(browser, T11)); await withDevServer(() => b1(browser, T11)); if (process.env.V9) await office9(browser); await mobile(browser); } }
catch (e) { ok('playtest ran without exceptions', false, (e && e.message) + ' ' + (e && e.stack)); }
finally { await browser.close(); server?.kill(); }
const fails = results.filter(r => !r.pass);
console.log(`\n${results.length - fails.length}/${results.length} passed`);
process.exit(fails.length ? 1 : 0);
