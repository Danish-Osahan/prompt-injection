"""GB-6 Keeper sounds, synthesized here (numpy), no third-party audio. Helpers from archive13_sound.py.
 - sfx/sfx_keeper_hum.ogg      2 s seamless loop: the lantern's filament hum (100 Hz + harmonics, a faint buzz), looped by the game
 - sfx/sfx_keeper_shutter.ogg  one iron shutter slat dropping into place: a dry clack with a short metal ring
 - sfx/sfx_drip.ogg            one drip into still water (a small falling plink and a soft tick)
usage: python3 keeper17_sound.py   (needs ffmpeg)"""
import os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from archive13_sound import H, SR, bp_fast, lp_fast, env, write_ogg
rng = np.random.default_rng(17)

def hum():
    L = 2 * SR; t = np.arange(L) / SR            # 100 Hz and its harmonics complete whole cycles in 2 s: seamless
    x = np.sin(2 * np.pi * 100 * t) * 0.6 + np.sin(2 * np.pi * 200 * t) * 0.25 + np.sin(2 * np.pi * 300 * t) * 0.10 + np.sin(2 * np.pi * 1000 * t) * 0.012
    x *= 0.85 + 0.15 * np.sin(2 * np.pi * t * 1.5)  # a slow flutter (3 cycles per loop)
    buzz = bp_fast(rng.normal(0, 1, L), 1800, 4200) * (0.5 + 0.5 * np.sign(np.sin(2 * np.pi * 100 * t))) * 0.018
    x = lp_fast(x, 900) + buzz
    return x / np.abs(x).max() * 0.35

def shutter():
    n = int(0.35 * SR); t = np.arange(n) / SR
    click = bp_fast(rng.normal(0, 1, n), 1500, 6500) * env(n, 0.0005, 0.008)
    knock = np.sin(2 * np.pi * (220 + 120 * np.exp(-t / 0.01)) * t) * env(n, 0.001, 0.03) * 0.5
    ring = (np.sin(2 * np.pi * 1630 * t) + 0.6 * np.sin(2 * np.pi * 2410 * t)) * env(n, 0.001, 0.07) * 0.10
    x = click + knock + ring
    return x / np.abs(x).max() * 0.6

def drip():
    n = int(0.6 * SR); t = np.arange(n) / SR
    f = 1500 * np.exp(-t / 0.02) + 650
    plink = np.sin(2 * np.pi * np.cumsum(f) / SR) * env(n, 0.001, 0.045)
    tick = bp_fast(rng.normal(0, 1, n), 2000, 7000) * env(n, 0.0005, 0.004) * 0.4
    tail = lp_fast(rng.normal(0, 1, n), 900) * np.exp(-((t - 0.06) / 0.05) ** 2) * 0.15
    x = plink + tick + tail
    return x / np.abs(x).max() * 0.5

if __name__ == '__main__':
    write_ogg(H + 'sfx/sfx_keeper_hum.ogg', hum())
    write_ogg(H + 'sfx/sfx_keeper_shutter.ogg', shutter())
    write_ogg(H + 'sfx/sfx_drip.ogg', drip())
    print('keeper17 sounds ok')
