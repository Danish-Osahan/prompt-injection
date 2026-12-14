// Looping CC0 music bus. Cues: 'office' (calm ambient) and 'tense' (Draft fight: l32 Paranoid Truth, was The Final Battle).
import type { Scene } from 'phaser';

let sceneRef: { sound: { add: (k: string, cfg?: object) => Mus; get: (k: string) => Mus | null }; cache: { audio: { exists: (k: string) => boolean } } } | null = null;
type Mus = { isPlaying?: boolean; play: (cfg?: object) => void; stop: () => void; destroy?: () => void; setVolume?: (v: number) => void; volume?: number };

let musicVol = 0.85;
let cue: 'office' | 'tense' | 'none' = 'none';
let current: Mus | null = null;
const KEY: Record<'office' | 'tense', string> = { office: 'music_office', tense: 'music_tense' };
const LEVEL: Record<'office' | 'tense', number> = { office: 0.32, tense: 0.88 };   // l32: Paranoid Truth loop (-24.4 LUFS, peak -8.2 dBFS); 0.88 = 0.22 +12 dB; x slider 0.85 = about -27 LUFS, peak about -10.7 dBFS (no clip)

export function bindMusicScene(s: typeof sceneRef extends null ? never : NonNullable<typeof sceneRef>) { sceneRef = s; }
export function setMusicVolume(v: number) {
  musicVol = Math.max(0, Math.min(1, v));
  applyVol();
}
export function getMusicVolume() { return musicVol; }

function applyVol() {
  if (!current || cue === 'none') return;
  const lvl = LEVEL[cue] * musicVol;
  try { current.setVolume?.(lvl); if (current.volume !== undefined) current.volume = lvl; } catch { /* */ }
}

let fadeTimer: ReturnType<typeof setInterval> | null = null;
/** l30: ease the current cue out over `sec` seconds, then stop it (the Draft falls: the music leaves with it) */
export function fadeOutMusic(sec = 2.4) {
  const snd = current; if (!snd || cue === 'none') return;
  const from = LEVEL[cue] * musicVol; const wasTense = cue === 'tense'; cue = 'none'; current = null;
  if (fadeTimer) clearInterval(fadeTimer);
  const t0 = Date.now();
  if (wasTense) bossFade = { t0, sec };
  fadeTimer = setInterval(() => {
    const k = Math.min(1, (Date.now() - t0) / (sec * 1000));
    try { snd.setVolume?.(from * (1 - k)); } catch { /* */ }
    if (k >= 1) { try { snd.stop(); } catch { /* */ } if (fadeTimer) clearInterval(fadeTimer); fadeTimer = null; bossFade = null; }
  }, 50);
}
let bossFade: { t0: number; sec: number } | null = null;
/** l32: how much of the boss cue is sounding, 0..1 of its full level (1 while it plays, falling through the defeat fade) */
export function tenseLevel() {
  if (cue === 'tense') return current?.isPlaying ? 1 : 0;
  if (bossFade) return Math.max(0, 1 - (Date.now() - bossFade.t0) / (bossFade.sec * 1000));
  return 0;
}

export function musicState() { return { cue, playing: !!current?.isPlaying, vol: cue === 'none' ? 0 : LEVEL[cue] * musicVol }; }

export function playMusic(next: 'office' | 'tense' | 'none', fade = 0.7, restart = false) {
  if (fadeTimer && next !== 'none') { clearInterval(fadeTimer); fadeTimer = null; bossFade = null; }
  if (next === cue && current?.isPlaying && !restart) { applyVol(); return; }
  const prev = current;
  cue = next;
  current = null;
  if (prev) {
    // Quick fade-out without a tween dependency (scene may be swapping).
    try { prev.stop(); } catch { /* */ }
  }
  void fade;
  if (next === 'none' || !sceneRef) return;
  const key = KEY[next];
  if (!sceneRef.cache.audio.exists(key)) return;
  try {
    let snd = sceneRef.sound.get(key);
    if (!snd) snd = sceneRef.sound.add(key, { loop: true, volume: 0 });
    const vol = LEVEL[next] * musicVol;
    snd.play({ loop: true, volume: vol });
    current = snd;
    applyVol();
  } catch { /* */ }
}
