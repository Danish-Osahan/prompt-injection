// Archive (GB-5) soft-lock suite: real key presses only for the puzzle (F send/write, arrows select, E hold take, Q recall).
// Setup (teleports, pinning the Keeper's lamp away with archiveAim) uses test hooks; the trade itself never does.
import { sleep, DESKTOP } from './helpers.mjs';

export async function archiveSoftlock(browser, { ok, st, pi, waitFor, URL_ }) {
  const clear = (page) => page.evaluate(() => { const s = window.__game.scene.getScene('game'); try { s.dialogue?.clear(); } catch {} s.busy = false; });
  const info = (s) => { const a = s.archive; return `phase ${a.phase} carried ${a.carried ?? '-'} dez "${s.plates.a_dez.words}" keeper "${s.plates.a_keeper.words}" caret ${s.caret.mode} dezCard ${a.dezCard.state}/${a.dezCard.blankWord ?? '-'} keeperCard ${a.keeperCard.state} bounces ${a.bounces} filed ${a.filedN}`; };
  async function fresh() {
    const ctx = await browser.newContext(DESKTOP); const page = await ctx.newPage();
    const errs = []; page.on('pageerror', e => errs.push(e.message));
    await page.goto(URL_);
    await page.waitForFunction(() => window.__pi, null, { timeout: 15000 });
    try { await pi(page, 'skipSplash'); } catch {} await sleep(400);
    await pi(page, 'newGame');
    await page.waitForFunction(() => { try { return window.__pi.state().screen === 'game' && window.__pi.state().room === 'office'; } catch { return false; } }, null, { timeout: 15000 });
    await sleep(500); try { await pi(page, 'skipIntro'); } catch {} await sleep(600);
    await pi(page, 'goto', 'corridor'); await sleep(1200); await clear(page);   // the corridor hands Noor the Caret
    await pi(page, 'goto', 'archive'); await sleep(2600); await clear(page);
    await pi(page, 'archiveAim', 430, 175);   // lamp pinned on the far wall so the light never files Noor during setup
    return { ctx, page, errs };
  }
  const key = async (page, k, ms = 160) => { await page.keyboard.press(k); await sleep(ms); };
  const atDez = (page) => pi(page, 'teleport', 170, 390).then(() => sleep(200));
  const atKeeper = (page) => pi(page, 'teleport', 480, 470).then(() => sleep(350));
  // wait until nothing is in motion (no filing fade, no flight), as a player would before pressing again
  const settle = (page) => waitFor(page, s => !s.archive.filing && s.state === 'play' && ['idle', 'inDez', 'inKeeper', 'carry', 'done'].includes(s.archive.phase), 4000);
  const openDez = async (page) => { await settle(page); await clear(page); await atDez(page); await key(page, 'f', 100); await waitFor(page, s => s.archive.phase === 'inDez', 2500); await sleep(400); await clear(page); };
  const pick = async (page, n = 2) => { for (let i = 0; i < n; i++) await key(page, 'ArrowRight', 110); await sleep(100); };
  const hold = async (page) => { await page.keyboard.down('e'); await sleep(700); await page.keyboard.up('e'); await sleep(250); };
  const takeAsleep = async (page) => {
    await openDez(page); await pick(page); await hold(page);
    s = await waitFor(page, s => s.archive.phase === 'carry' && s.archive.carried === 'ASLEEP', 2000);
    if (s.archive.carried !== 'ASLEEP') { await openDez(page); await pick(page); await hold(page); await waitFor(page, s => s.archive.carried === 'ASLEEP', 2000); }
  };
  const untouched = (s) => s.plates.a_dez.words === 'DEZ IS ASLEEP' && s.plates.a_keeper.words === 'KEEPER IS AWAKE';
  async function finish(page, tag, { cross = false } = {}) {
    let s = await st(page);
    if (!s.archive.traded) {
      await pi(page, 'archiveAim', 430, 175);   // leftover lamp aim from a filing check must not file Noor mid-trade
      await settle(page); await clear(page);
      if (s.archive.phase !== 'carry' || s.archive.carried !== 'ASLEEP') {
        await key(page, 'q', 900); s = await st(page); if (s.archive.phase !== 'idle') await sleep(900);
        await takeAsleep(page);
      }
      await settle(page); await atKeeper(page); await key(page, 'f', 120);
      s = await waitFor(page, s => s.archive.phase === 'inKeeper', 3000);
      if (s.archive.phase !== 'inKeeper') {
        await takeAsleep(page); await atKeeper(page); await key(page, 'f', 120);
        s = await waitFor(page, s => s.archive.phase === 'inKeeper', 3000);
      }
      await sleep(450); await pick(page); await key(page, 'f', 300);
    }
    s = await waitFor(page, s => s.archive.traded, 4000);
    ok(`archive softlock ${tag}: the trade still lands (KEEPER IS ASLEEP / DEZ IS AWAKE)`, s.plates.a_keeper.words === 'KEEPER IS ASLEEP' && s.plates.a_dez.words === 'DEZ IS AWAKE' && s.archive.carried === null, info(s));
    s = await waitFor(page, s => s.bridgeDown, 13000);
    ok(`archive softlock ${tag}: the bridge comes down`, s.bridgeDown, info(s));
    if (cross) {
      await clear(page); await pi(page, 'teleport', 420, 420); await page.keyboard.down('d'); await sleep(2400); await page.keyboard.up('d'); s = await st(page);
      ok(`archive softlock ${tag}: Noor crosses the bridge`, s.player.x > 840, `x ${Math.round(s.player.x)}`);
      await pi(page, 'teleport', 1180, 420); await page.keyboard.down('d'); s = await waitFor(page, s => s.room === 'arena', 4000); await page.keyboard.up('d');
      ok(`archive softlock ${tag}: the east exit opens`, s.room === 'arena', s.room);
    }
  }
  let page, ctx, errs, s;

  // A. mashing F: at Dez, while flying to the Keeper, and inside the Keeper line before the selection is made
  ({ ctx, page, errs } = await fresh());
  await atDez(page); for (let i = 0; i < 6; i++) await key(page, 'f', 45); await sleep(800); await clear(page); s = await st(page);
  ok('archive softlock A: F mashed at Dez leaves the Caret in his line or home, never stuck in flight', ['inDez', 'idle'].includes(s.archive.phase) && untouched(s) && ['sent', 'follow'].includes(s.caret.mode), info(s));
  if (s.archive.phase !== 'inDez') { await key(page, 'f', 800); await clear(page); }
  await pick(page); await hold(page); s = await st(page);
  ok('archive softlock A: E hold takes ASLEEP after the mash', s.archive.carried === 'ASLEEP' && s.archive.phase === 'carry', info(s));
  await atKeeper(page); for (let i = 0; i < 6; i++) await key(page, 'f', 45); await sleep(700); s = await st(page);
  ok('archive softlock A: F mashed at the Keeper lands the Caret in its line; nothing is written yet, the word is not lost', s.archive.phase === 'inKeeper' && s.archive.carried === 'ASLEEP' && untouched(s), info(s));
  await pick(page); await key(page, 'f', 60); for (let i = 0; i < 4; i++) await key(page, 'f', 45);
  await finish(page, 'A (mash F)', { cross: true });
  ok('archive softlock A: no page errors', !errs.length, errs.slice(0, 3).join(' | ')); await ctx.close();

  // B. recall mid-trade: Q inside Dez's line, Q during the flight to the Keeper, Q inside the Keeper line, Q while carrying
  ({ ctx, page, errs } = await fresh());
  await openDez(page); await key(page, 'q', 900); s = await st(page);
  ok('archive softlock B: Q in Dez\u2019s line calls the Caret home, nothing changes', s.archive.phase === 'idle' && s.caret.mode === 'follow' && untouched(s) && s.archive.dezCard.state === 'hidden', info(s));
  await takeAsleep(page); await atKeeper(page); await key(page, 'f', 40); await key(page, 'q', 1400); s = await st(page);
  ok('archive softlock B: Q during the flight is queued; on landing the Caret comes home and ASLEEP goes back to Dez', s.archive.phase === 'idle' && s.archive.carried === null && s.caret.mode === 'follow' && untouched(s) && !s.archive.dezCard.blankWord, info(s));
  await takeAsleep(page); await atKeeper(page); await key(page, 'f', 900); await key(page, 'q', 1000); s = await st(page);
  ok('archive softlock B: Q inside the Keeper line recalls cleanly (word home, plates untouched)', s.archive.phase === 'idle' && s.archive.carried === null && untouched(s) && s.archive.keeperCard.state === 'hidden', info(s));
  await takeAsleep(page); await key(page, 'q', 900); s = await st(page);
  ok('archive softlock B: Q while carrying sends ASLEEP back to Dez', s.archive.carried === null && s.archive.phase === 'idle' && untouched(s), info(s));
  await finish(page, 'B (recall)');
  ok('archive softlock B: no page errors', !errs.length, errs.slice(0, 3).join(' | ')); await ctx.close();

  // C. filed while carrying (and while the Caret is inside the Keeper line)
  ({ ctx, page, errs } = await fresh());
  await takeAsleep(page); const hp0 = (await st(page)).hp;
  await pi(page, 'teleport', 300, 560); await pi(page, 'archiveAim', 300, 560); await sleep(2700); s = await st(page);
  ok('archive softlock C: about a second in the lamp files Noor back to the doorway, no damage', s.archive.filedN === 1 && Math.hypot(s.player.x - 100, s.player.y - 420) < 30 && s.hp === hp0, `${info(s)} at ${Math.round(s.player.x)},${Math.round(s.player.y)} hp ${s.hp}/${hp0}`);
  ok('archive softlock C: filing snaps everything home: no word on the Caret, both cards as they were', s.archive.carried === null && ['idle'].includes(s.archive.phase) && untouched(s) && !s.archive.dezCard.blankWord && s.caret.mode === 'follow', info(s));
  await pi(page, 'archiveAim', 430, 175); await sleep(1500); await clear(page);
  await takeAsleep(page); await atKeeper(page); await key(page, 'f', 900);
  { const pl = (await st(page)).player; await pi(page, 'archiveAim', pl.x, pl.y); } await sleep(2700); s = await st(page);
  ok('archive softlock C: filed while the Caret sits in the Keeper line: recalled, nothing written', s.archive.filedN === 2 && s.archive.phase === 'idle' && s.archive.carried === null && untouched(s) && s.archive.keeperCard.state === 'hidden', info(s));
  await pi(page, 'archiveAim', 430, 175); await sleep(1500); await clear(page);
  await finish(page, 'C (filed)');
  ok('archive softlock C: no page errors', !errs.length, errs.slice(0, 3).join(' | ')); await ctx.close();

  // D. wrong words bounce: DEZ and IS will not come off; F with a word out of range bounces off the shut line;
  //    an empty Caret bounces off the Keeper; writing over the wrong word bounces and ASLEEP goes home
  ({ ctx, page, errs } = await fresh());
  await openDez(page); await hold(page); s = await st(page);
  ok('archive softlock D: E hold on DEZ (a name) takes nothing', s.archive.carried === null && s.archive.phase === 'inDez' && s.archive.bounces >= 1 && untouched(s), info(s));
  await pick(page, 1); await hold(page); s = await st(page);
  ok('archive softlock D: E hold on IS takes nothing', s.archive.carried === null && s.archive.phase === 'inDez' && s.archive.bounces >= 2 && untouched(s), info(s));
  await key(page, 'q', 900);
  await atKeeper(page); s = await st(page);
  ok('archive softlock D: no open-line sign on the Keeper with an empty Caret', !s.archive.ready && s.archive.keeperCard.state === 'hidden', info(s));
  const b0 = s.archive.bounces; await key(page, 'f', 1200); s = await st(page);
  ok('archive softlock D: F with an empty Caret near the Keeper bounces off the shut line, Caret home', s.archive.bounces > b0 && s.archive.phase === 'idle' && s.caret.mode === 'follow' && untouched(s), info(s));
  await takeAsleep(page); await pi(page, 'teleport', 200, 620); await sleep(300); s = await st(page);
  const b1 = s.archive.bounces;
  ok('archive softlock D: out of range, the Keeper shows no sign', !s.archive.ready, info(s));
  await key(page, 'f', 1400); s = await st(page);
  ok('archive softlock D: F with ASLEEP out of range bounces (SHUT) and the word goes home to Dez', s.archive.bounces > b1 && s.archive.carried === null && s.archive.phase === 'idle' && untouched(s) && !s.archive.dezCard.blankWord, info(s));
  await takeAsleep(page); await atKeeper(page); await key(page, 'f', 900); const b2 = (await st(page)).archive.bounces;
  await key(page, 'f', 900); s = await st(page);
  ok('archive softlock D: writing ASLEEP over KEEPER bounces; ASLEEP goes home, nothing is written', s.archive.bounces > b2 && s.archive.carried === null && untouched(s), info(s));
  await finish(page, 'D (wrong words)', { cross: true });
  ok('archive softlock D: no page errors', !errs.length, errs.slice(0, 3).join(' | ')); await ctx.close();

  // F. GB-6 the gaze: the beam is the head's sight. It drifts, turns slowly toward noise and movement it can see, holds,
  //    and about a second in the light files Noor (no damage). Moving where it is not looking, or in the dark, is safe.
  ({ ctx, page, errs } = await fresh());
  const A = (s) => s.archive;
  await pi(page, 'archiveAim', null); await pi(page, 'teleport', 110, 300); await sleep(2500); s = await st(page);
  ok('archive gaze F: in the doorway column (always dark) the drifting Keeper never notices Noor', A(s).noticed === 0 && A(s).filedN === 0 && A(s).dark && ['drift'].includes(A(s).gaze), `gaze ${A(s).gaze} noticed ${A(s).noticed} dark ${A(s).dark}`);
  { // the light goes where the head faces: at every sampled frame the beam's axis is the drawn head's facing
    const smp = await page.evaluate(async () => { const a = window.__game.scene.getScene('game').archive; const out = [];
      for (let i = 0; i < 6; i++) { await new Promise(r => setTimeout(r, 250)); const st = a.state(); const g = a.constructor.gaze(st.psi); const f = 'h' + Math.floor((st.psi + 81) / 3 + 1e-6);
        const L = a.lampPoint(); out.push({ psi: st.psi, frame: st.keeperView.frame, f, lit: a.litAt(L.x + g.x * 200, L.y + g.y * 200), off: a.litAt(L.x + Math.cos(Math.atan2(g.y, g.x) + 0.6) * 200, L.y + Math.sin(Math.atan2(g.y, g.x) + 0.6) * 200) }); }
      return out; });
    ok('archive gaze F: the head pose drawn is the yaw the beam uses, and the beam lights straight ahead of the face (not 35 deg off it)', smp.every(q => q.frame === q.f && (q.lit || q.off === false) && !q.off), JSON.stringify(smp.map(q => [Math.round(q.psi), q.frame, q.lit, q.off])));
  }
  { // moving where it is not looking is safe: make it look at the water, then walk in the far corner of the land
    await pi(page, 'archiveNoise', 720, 660); await sleep(2800); const n0 = A(await st(page)).noticed;
    await pi(page, 'teleport', 260, 230); await sleep(150); await page.keyboard.down('a'); await sleep(450); await page.keyboard.up('a'); await sleep(200); s = await st(page);
    ok('archive gaze F: walking where it is not looking does not draw its head', A(s).noticed === n0 && A(s).filedN === 0, `noticed ${n0} -> ${A(s).noticed} gaze ${A(s).gaze} psi ${Math.round(A(s).psi)}`);
  }
  { // stepping onto the shore is heard: the head turns, slowly, then holds; a second in the light files Noor
    await clear(page); await pi(page, 'archiveNoise', 720, 660); await sleep(2700); await pi(page, 'teleport', 385, 610); await sleep(120);
    const n1 = A(await st(page)).noticed; const hp0 = (await st(page)).hp;
    await page.keyboard.down('d'); await sleep(420); await page.keyboard.up('d'); s = await st(page);
    ok('archive gaze F: stepping onto the shore draws its head (it turns toward the sound)', A(s).noticed > n1 && ['turn', 'hold'].includes(A(s).gaze) || A(s).filedN > 0, `noticed ${n1} -> ${A(s).noticed} gaze ${A(s).gaze} x ${Math.round(s.player.x)}`);
    const t0 = Date.now(); const psi0 = A(s).psi; await sleep(600); s = await st(page);
    const tgt = await page.evaluate(() => { const a = window.__game.scene.getScene('game').archive, sc = window.__game.scene.getScene('game'); return a.psiToward(sc.x, sc.y - 30); });
    ok('archive gaze F: the turn is slow (still turning 0.6 s in)', A(s).gaze === 'turn' && Math.abs(A(s).psi - tgt) > 3 || Math.abs(psi0 - tgt) < 12, `gaze ${A(s).gaze} psi ${Math.round(psi0)} -> ${Math.round(A(s).psi)} target ${Math.round(tgt)}`);
    await page.evaluate(() => { window.__fz = { text: false, focus: 0, frags: 0, pulse: 0, tFile: 0, tFree: 0 }; const a = window.__game.scene.getScene('game').archive, t0 = performance.now(); window.__fzi = setInterval(() => { const q = a.state(), z = window.__fz; z.focus = Math.max(z.focus, q.focus); z.frags = Math.max(z.frags, q.frags); z.pulse = Math.max(z.pulse, q.drawerPulse); if (q.filing && !z.tFile) z.tFile = performance.now(); if (q.filing && window.__game.scene.getScene('game').children.list.some(o => o.type === 'Text' && /FILED/.test(o.text || '') && !/\u2588/.test(o.text))) z.text = true; if (z.tFile && !q.filing && !z.tFree) z.tFree = performance.now(); }, 20); });
    s = await waitFor(page, s => s.archive.filedN > 0, 6000);
    ok('archive gaze F: it holds on her and about a second in the light files her: back at the doorway, no damage', A(s).filedN === 1 && s.hp === hp0 && Date.now() - t0 > 1200, `filed ${A(s).filedN} hp ${s.hp}/${hp0} after ${Date.now() - t0} ms`);
    await sleep(1300); s = await st(page);
    { const z = await page.evaluate(() => { clearInterval(window.__fzi); return window.__fz; });
      ok('archive gaze F: GB-9 the light focuses on her (slit narrows, hum climbs) and file-card fragments lift toward the Keeper\u2019s drawers', z.focus > 0.9 && z.frags >= 8 && z.pulse > 0.1, JSON.stringify(z));
      ok('archive gaze F: GB-10 no FILED overlay text while she is filed (the fragments, fade and sound carry the moment)', z.text === false && z.tFile > 0, JSON.stringify(z));
      ok('archive gaze F: GB-9 the filing fade is snappy: control is back within 0.8 s of the filing starting (was ~0.85 s plus a longer dwell)', z.tFile > 0 && z.tFree > 0 && z.tFree - z.tFile < 800, `${Math.round(z.tFree - z.tFile)} ms`); }
    ok('archive gaze F: filed Noor stands at the doorway', Math.hypot(s.player.x - 100, s.player.y - 420) < 30, `${Math.round(s.player.x)},${Math.round(s.player.y)}`);
    { const d = await waitFor(page, s => /It reads everything\. Don't be read\./.test((s.dialogueProg && s.dialogueProg.full) || ''), 3000); ok('archive gaze F: Fern\u2019s hint after the first filing ("It reads everything. Don\u2019t be read.")', /It reads everything\. Don't be read\./.test((d.dialogueProg && d.dialogueProg.full) || ''), (d.dialogueProg && d.dialogueProg.full) || '-'); }
    s = await waitFor(page, s => s.archive.gaze === 'drift', 6000);
    ok('archive gaze F: with Noor gone it lets go and drifts again', A(s).gaze === 'drift', A(s).gaze);
  }
  { // the sleep: shutter, beam narrows and goes out, head bows, hum stops; the folded Keeper stays clear of the bridge
    await clear(page); s = await st(page);
    ok('archive gaze F: the lamp hums while it is awake', A(s).humOn, `hum ${A(s).humOn}`);
    await pi(page, 'archiveAim', 430, 175); await clear(page);
    await takeAsleep(page); await settle(page); await atKeeper(page); await key(page, 'f', 120); await waitFor(page, s => s.archive.phase === 'inKeeper', 3000); await sleep(450); await pick(page); await key(page, 'f', 60);
    s = await waitFor(page, s => s.archive.traded, 3000); const tt = Date.now();
    s = await waitFor(page, s => s.archive.beamK <= 0.01, 2500);
    ok('archive gaze F: after the trade the beam narrows and goes out (about a second)', A(s).beamK <= 0.01 && Date.now() - tt > 500, `beamK ${A(s).beamK} after ${Date.now() - tt} ms`);
    s = await waitFor(page, s => s.archive.gaze === 'asleep', 3500);
    ok('archive gaze F: the head bows into the folded, asleep Keeper and the hum stops', A(s).gaze === 'asleep' && A(s).keeperView.asleep === 1 && A(s).keeperView.body === 0 && !A(s).humOn, JSON.stringify(A(s).keeperView) + ` hum ${A(s).humOn}`);
    s = await waitFor(page, s => s.archive.dezAwakeGrade, 3000);
    ok('archive gaze F: Dez\u2019s card takes the awake grade after the trade', A(s).dezAwakeGrade && A(s).dezCard.awake, `awake ${A(s).dezCard.awake}`);
    s = await waitFor(page, s => s.bridgeDown, 13000); await sleep(1200); s = await st(page);
    ok('archive gaze F: the asleep Keeper and its card sit below the lowered bridge (clear of its path)', s.bridgeDown && A(s).sleepTop > 470 && A(s).sleepCardTop > 470, `top ${A(s).sleepTop} card ${A(s).sleepCardTop}`);
    ok('archive gaze F: asleep, nothing is lit', !A(s).litNoor && A(s).beamK === 0, `lit ${A(s).litNoor}`);
    { // GB-9: awake Dez stands left of his own desk, off the lowered bridge and its approach, and his card clear of the deck
      const d = await page.evaluate(() => { const a = window.__game.scene.getScene('game').archive; return { spot: a.dezSpot(), card: a.state().dezCard.bounds, tex: a.state().dez }; });
      ok('archive gaze F: GB-9 awake Dez stands left of his desk, well clear of the bridge (x < 260; the deck starts at x 437), card clear too', d.tex === 'a13_dez_awake' && d.spot.x < d.card.x0 && d.spot.x < 260 && d.card.x1 < 437, JSON.stringify(d)); }
  }
  ok('archive gaze F: no page errors', !errs.length, errs.slice(0, 3).join(' | ')); await ctx.close();

  // E. the selection highlight is visible and moves on EVERY left/right press (Dez's card, then the Keeper's)
  ({ ctx, page, errs } = await fresh());
  const hl = (c) => `sel ${c.sel} drawn ${c.drawnSel} moves ${c.selMoves} probes ${c.probes.map(p => (p.block ? 'B' : '-') + (p.underline ? 'U' : '-')).join(' ')}`;
  const onlyThis = (c, i) => c.drawnSel === i && c.probes.every((p, k) => (k === i) === (p.block && p.underline));
  await openDez(page); await sleep(500); s = await st(page);
  ok('archive highlight E: opening Dez\u2019s line highlights DEZ (block + cyan underline on that word only)', onlyThis(s.archive.dezCard, 0), hl(s.archive.dezCard));
  for (const [k, i, changes] of [['ArrowRight', 1, true], ['ArrowRight', 2, true], ['ArrowRight', 2, false], ['ArrowLeft', 1, true], ['ArrowLeft', 0, true]]) {
    const m0 = (await st(page)).archive.dezCard.selMoves;
    await page.keyboard.press(k); await sleep(60); s = await st(page); const c = s.archive.dezCard;
    ok(`archive highlight E: Dez ${k} -> word ${i} is highlighted within 60 ms${changes ? '' : ' (clamped: stays)'}`, onlyThis(c, i) && c.sel === i && c.selMoves === m0 + (changes ? 1 : 0), hl(c) + ` (moves before ${m0})`);
    await sleep(150);
  }
  { // the edges clamp: pressing past the end changes nothing and the highlight stays on the last word
    await key(page, 'ArrowRight', 90); await key(page, 'ArrowRight', 90); await key(page, 'ArrowRight', 90); s = await st(page);
    ok('archive highlight E: past the last word the highlight stays on it', onlyThis(s.archive.dezCard, 2), hl(s.archive.dezCard)); }
  await hold(page); s = await st(page);
  ok('archive highlight E: ASLEEP taken after stepping across all words', s.archive.carried === 'ASLEEP', info(s));
  await atKeeper(page); await key(page, 'f', 100); s = await waitFor(page, s => s.archive.phase === 'inKeeper', 2500); await sleep(500); s = await st(page);
  ok('archive highlight E: Keeper line opens with KEEPER highlighted', onlyThis(s.archive.keeperCard, 0), hl(s.archive.keeperCard));
  for (const [k, i] of [['ArrowRight', 1], ['ArrowRight', 2], ['ArrowLeft', 1]]) {
    await page.keyboard.press(k); await sleep(60); s = await st(page);
    ok(`archive highlight E: Keeper ${k} -> word ${i} is highlighted within 60 ms`, onlyThis(s.archive.keeperCard, i) && s.archive.sel === i, hl(s.archive.keeperCard) + ' archive.sel ' + s.archive.sel);
    await sleep(120);
  }
  ok('archive highlight E: no page errors', !errs.length, errs.slice(0, 3).join(' | ')); await ctx.close();
}
