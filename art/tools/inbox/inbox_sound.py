# The Inbox (Level 2 boss) ambience and the phase 3 reading sound, synthesised in numpy with the Mailroom sound helpers
# (art/tools/mailroom/mailroom_sound.py). No samples, no AI audio.
#   inbox bed: a big still room. Low air moving in the feed duct (a slow breath), a faint brass-duct resonance, now and then a
#   letter sliding out of the chute mouth and landing on the heap, and a rare soft metallic tick from the duct joints.
#   ib_read: a letter unfolded slowly: two soft paper folds and a quiet settle.
# Out: game/public/assets/ambience/inbox.ogg, game/public/assets/mailroom/ib_read.ogg
import numpy as np, os
src = open('/workspace/repos/prompt-injection/art/tools/mailroom/mailroom_sound.py').read()
exec(src.split('# ---------------- stairwell')[0])

b = bed(); t = np.arange(N) / SR
# duct air: low, breathy, swelling slowly (period 16 s and 32 s so the loop is seamless)
breath = (0.55 + 0.45 * np.sin(2 * np.pi * t / 16.0)) * (0.8 + 0.2 * np.sin(2 * np.pi * t / 8.0 + 1.3))
air = fftf(noise(N), 70, 380) * breath
b[:, 0] += air * 0.8; b[:, 1] += np.roll(air, 1400) * 0.8
# brass duct resonance: two quiet partials, slightly detuned left/right
res = (tone(196.0, D + 2) * 0.5 + tone(293.7, D + 2) * 0.22 + tone(392.5, D + 2) * 0.08) * (0.6 + 0.4 * np.sin(2 * np.pi * t / 10.7))
b[:, 0] += res * 0.035; b[:, 1] += np.roll(res, 600) * 0.035
# room tone
rt = fftf(noise(N), 120, 1400) * 0.035; b[:, 0] += rt; b[:, 1] += np.roll(rt, 4000)
# letters sliding out of the mouth and landing (from the chute, upper middle)
def slide():
    n = int(0.55 * SR); x = fftf(noise(n), 1200, 6500) * np.sin(np.pi * np.linspace(0, 1, n)) ** 1.5
    land_n = int(0.18 * SR); land = fftf(noise(land_n), 250, 1800) * np.exp(-np.arange(land_n) / (0.035 * SR))
    out = np.concatenate([x, np.zeros(int(0.5 * SR))])
    j = int(0.42 * SR); out[j:j + land_n] += land * 1.3
    return reverb(out, 1.8, 0.45, 3500)
for tc, pan, g in ((3.2, -0.25, 0.32), (9.6, -0.15, 0.26), (14.1, -0.3, 0.34), (21.5, -0.2, 0.28), (27.8, -0.1, 0.3)):
    place(b, slide(), tc, g, pan)
# rare duct tick
for tc, pan in ((6.5, -0.4), (18.3, -0.35), (25.0, -0.45)):
    c = mix(click(1750, 0.05, 0.25), 0.5 * click(3100, 0.02, 0.3))
    place(b, reverb(np.concatenate([c, np.zeros(SR)]), 1.6, 0.6, 3000), tc, 0.16, pan)
b = np.stack([reverb(b[:, 0], 2.2, 0.35), reverb(b[:, 1], 2.2, 0.35)], 1)
ogg(finish(loopify(b), 'inbox', 0.30, 55), AMB + 'inbox.ogg')

# reading: two slow paper folds, a soft settle
def fold(d=0.42, f0=1400):
    n = int(d * SR); x = np.zeros(n)
    for _ in range(int(70 * d)):
        i = rng.integers(0, n - 400); x[i:i + 400] += noise(400) * np.exp(-np.arange(400) / 70) * rng.uniform(0.2, 1)
    return fftf(x, f0, 7000) * np.sin(np.pi * np.linspace(0, 1, n)) ** 1.2
r1 = fold(0.5, 1200); r2 = fold(0.45, 1600)
n = int(2.6 * SR); rd = np.zeros(n)
rd[:len(r1)] += r1
j = int(0.75 * SR); rd[j:j + len(r2)] += r2 * 0.8
j = int(1.5 * SR); st = fftf(noise(int(0.3 * SR)), 300, 1600) * np.exp(-np.arange(int(0.3 * SR)) / (0.08 * SR)); rd[j:j + len(st)] += st * 0.35
rd = reverb(rd, 1.4, 0.3, 4000)
st2 = np.stack([rd, np.roll(rd, 90)], 1)
ogg(finish(st2, 'ib_read', 0.45, 150, True), MRD + 'ib_read.ogg')
print('INBOX SOUND DONE')
