# Mailroom M0 sound: four room beds (seamless ~32 s loops) and six one-shots, synthesised in numpy (no samples, no AI audio).
# Out: game/public/assets/ambience/{stairwell,sorting,deadletter,outbox}.ogg and game/public/assets/mailroom/mr_*.ogg (ffmpeg libvorbis).
import numpy as np, wave, subprocess, os
SR = 44100; rng = np.random.default_rng(7)
REPO = '/workspace/repos/prompt-injection/'; TMP = '/tmp/mr_snd/'; os.makedirs(TMP, exist_ok=True)
def noise(n): return rng.standard_normal(n)
def fftf(x, lo=None, hi=None, slope=0.0):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR); m = np.ones_like(f)
    if lo: m *= 1 / (1 + (lo / np.maximum(f, 1)) ** 4)
    if hi: m *= 1 / (1 + (f / hi) ** 4)
    if slope: m *= (np.maximum(f, 20) / 1000) ** slope
    return np.fft.irfft(X * m, len(x))
def env(n, a, r):
    e = np.ones(n); a = max(1, int(a * SR)); r = max(1, int(r * SR)); e[:a] = np.linspace(0, 1, a); e[-r:] *= np.linspace(1, 0, r) ** 2; return e
def tone(f, d, ph=0.0): t = np.arange(int(d * SR)) / SR; return np.sin(2 * np.pi * f * t + ph)
def mix(*xs):
    n = max(len(x) for x in xs); o = np.zeros(n)
    for x in xs: o[:len(x)] += x
    return o
def place(buf, x, t, gain=1.0, pan=0.0):
    i = int(t * SR) % buf.shape[0]; L = np.sqrt(0.5 * (1 - pan)); R = np.sqrt(0.5 * (1 + pan))
    n = len(x); j = np.arange(n) + i; j %= buf.shape[0]   # wraps: the loop stays seamless
    np.add.at(buf[:, 0], j, x * gain * L); np.add.at(buf[:, 1], j, x * gain * R)
def reverb(x, t60=1.6, wet=0.3, hi=4000):
    n = int(t60 * SR); ir = noise(n) * np.exp(-6.9 * np.arange(n) / n); ir = fftf(ir, 200, hi); ir /= np.sqrt((ir ** 2).sum())
    L = len(x) + n; X = np.fft.rfft(x, L) * np.fft.rfft(ir, L); y = np.fft.irfft(X, L)
    y[:n] += y[len(x):len(x) + n]; y = y[:len(x)]   # fold the tail back in (loops)
    return x * (1 - wet) + y * wet * 0.8
def loopify(st, fade=2.0):
    n = int(fade * SR); k = np.linspace(0, 1, n)[:, None]; out = st[:-n].copy(); out[:n] = out[:n] * k + st[-n:] * (1 - k); return out
def finish(st, name, peak=0.5, lo=70, oneshot=False):
    st = np.stack([fftf(st[:, 0], lo), fftf(st[:, 1], lo)], 1)
    st = np.tanh(st / (np.abs(st).max() + 1e-9) * 1.2) ; st = st / (np.abs(st).max() + 1e-9) * peak
    if oneshot: st *= env(len(st), 0.004, 0.05)[:, None]
    p = TMP + name + '.wav'
    with wave.open(p, 'wb') as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(st, -1, 1) * 32767).astype('<i2').tobytes())
    return p
def ogg(p, out, q=4): subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', p, '-c:a', 'libvorbis', '-q:a', str(q), out], check=True)
def click(f=2500, d=0.012, bw=0.6):
    x = noise(int(d * SR)) * np.exp(-np.arange(int(d * SR)) / (d * SR / 5)); return fftf(x, f * (1 - bw / 2), f * (1 + bw / 2))
def crinkle(d=0.25, dens=180):
    n = int(d * SR); x = np.zeros(n)
    for _ in range(int(dens * d)): i = rng.integers(0, n - 300); x[i:i + 300] += noise(300) * np.exp(-np.arange(300) / 40) * rng.uniform(0.3, 1)
    return fftf(x, 1800, 9000) * env(n, 0.02, d * 0.5)
D = 32.0; N = int((D + 2.0) * SR)
def bed(): return np.zeros((N, 2))
AMB = REPO + 'game/public/assets/ambience/'; MRD = REPO + 'game/public/assets/mailroom/'
os.makedirs(MRD, exist_ok=True)

# ---------------- stairwell: the shaft breathing (a long low air note) + one muffled desk phone ring from far below
b = bed(); t = np.arange(N) / SR
air = fftf(noise(N), 110, 420) * (0.55 + 0.45 * np.sin(2 * np.pi * t / 8.0 - 1.0)) ** 2
b[:, 0] += air * 0.9; b[:, 1] += np.roll(air, 900) * 0.9
hiss = fftf(noise(N), 2500, 7000) * 0.05; b[:, 0] += hiss; b[:, 1] += np.roll(hiss, 3000)
note = (tone(146.8, D + 2) * 0.5 + tone(147.6, D + 2) * 0.5) * 0.08 * (0.6 + 0.4 * np.sin(2 * np.pi * np.arange(N) / SR / 16.0)); b[:, 0] += note; b[:, 1] += note
ring = np.zeros(int(2.4 * SR))
for k in range(2):
    s0 = int(k * 1.2 * SR); burst = (tone(440, 0.9) + tone(480, 0.9)) * (0.5 + 0.5 * np.sign(np.sin(2 * np.pi * 20 * np.arange(int(0.9 * SR)) / SR))); ring[s0:s0 + len(burst)] += burst * env(len(burst), 0.01, 0.1)
ring = fftf(ring, 300, 850); ring = reverb(np.concatenate([ring, np.zeros(SR * 3)]), 2.8, 0.75, 1500)
place(b, ring, 19.0, 0.10, -0.3)
b = np.stack([reverb(b[:, 0], 1.8, 0.35), reverb(b[:, 1], 1.8, 0.35)], 1)
ogg(finish(loopify(b), 'stairwell', 0.42, 60), AMB + 'stairwell.ogg')

# ---------------- sorting hall: belt motor hum, the tick-tick of envelopes on the rollers, a far stamp thud, a capsule hissing past
b = bed(); t = np.arange(N) / SR
hum = sum(tone(f, D + 2) * a for f, a in ((60, 0.30), (120, 0.40), (240, 0.32), (360, 0.16), (480, 0.08), (600, 0.04))) * (1 + 0.08 * np.sin(2 * np.pi * 0.31 * t))
hum = fftf(hum, 50, 2400)                        # M0: the bass brought down a bit (the preview bed leaned bassy: ~80% of its energy under 150 Hz)
b[:, 0] += hum * 0.18; b[:, 1] += np.roll(hum, 400) * 0.18
tt = 0.0
while tt < D:
    for side, pan in ((0, -0.5), (0.11, 0.5)):
        place(b, click(rng.uniform(2200, 3200), 0.010), tt + side + rng.uniform(-0.01, 0.01), rng.uniform(0.18, 0.3), pan)
    tt += 0.30 + rng.uniform(-0.015, 0.015)
tt = 3.0
while tt < D - 1:
    th = fftf(noise(int(0.25 * SR)) * np.exp(-np.arange(int(0.25 * SR)) / 1400), 150, 900) + tone(170, 0.25) * np.exp(-np.arange(int(0.25 * SR)) / 1800) * 0.6
    place(b, reverb(np.concatenate([th, np.zeros(SR * 2)]), 2.2, 0.7, 1800), tt, 0.35, rng.uniform(-0.6, 0.6)); tt += rng.uniform(5.0, 9.0)
for tc in (11.0, 26.0):
    n = int(1.6 * SR); k = np.linspace(0, 1, n); sw = np.zeros(n); x = noise(n)
    for i0 in range(0, n, 2048):
        seg = x[i0:i0 + 2048]; fc = 1500 + 3500 * np.sin(np.pi * k[i0]); sw[i0:i0 + len(seg)] = fftf(seg, fc * 0.7, fc * 1.3)
    sw *= np.sin(np.pi * k) ** 2
    i = int(tc * SR); b[i:i + n, 0] += sw * (1 - k) * 0.25; b[i:i + n, 1] += sw * k * 0.25
b = np.stack([reverb(b[:, 0], 1.4, 0.3), reverb(b[:, 1], 1.4, 0.3)], 1)
ogg(finish(loopify(b), 'sorting', 0.45, 80), AMB + 'sorting.ogg')

# ---------------- dead letter office: the quietest room: a slowed wall clock, paper settling, a ballast buzz
b = bed(); t = np.arange(N) / SR
buzz = sum(tone(f, D + 2) * a for f, a in ((240, 0.2), (360, 0.12), (480, 0.06), (720, 0.03))) * (0.7 + 0.3 * np.sin(2 * np.pi * 0.07 * t))
b[:, 0] += buzz * 0.05; b[:, 1] += buzz * 0.04
tt = 0.4; k = 0
while tt < D:
    c = mix(click(1400 if k % 2 else 1100, 0.03, 0.4), click(3200, 0.006)); place(b, reverb(np.concatenate([c, np.zeros(SR)]), 1.2, 0.6, 3000), tt, 0.20, 0.35); tt += 1.6; k += 1
tt = 2.0
while tt < D - 1: place(b, crinkle(rng.uniform(0.15, 0.4), 120), tt, rng.uniform(0.05, 0.1), rng.uniform(-0.8, 0.8)); tt += rng.uniform(2.5, 6.0)
room = fftf(noise(N), 150, 900) * 0.04; b[:, 0] += room; b[:, 1] += np.roll(room, 5000)
ogg(finish(loopify(b), 'deadletter', 0.30, 90), AMB + 'deadletter.ogg')

# ---------------- outbox hall: a faint low drone and long air (the typing is its own loop, quieted near the terminal)
b = bed(); t = np.arange(N) / SR
dr = (tone(65.4, D + 2) + 0.6 * tone(98.0, D + 2) + 0.3 * tone(130.8, D + 2)) * (0.6 + 0.4 * np.sin(2 * np.pi * t / 11.0)) * 0.12
b[:, 0] += dr; b[:, 1] += dr
air = fftf(noise(N), 200, 1200) * 0.12; b[:, 0] += air; b[:, 1] += np.roll(air, 7000)
b = np.stack([reverb(b[:, 0], 2.4, 0.4), reverb(b[:, 1], 2.4, 0.4)], 1)
ogg(finish(loopify(b), 'outbox', 0.32, 50), AMB + 'outbox.ogg')

# typing: slow, uneven, nobody there (12 s loop)
N2 = int(14 * SR); ty = np.zeros((N2, 2)); tt = 0.2
while tt < 12:
    if rng.random() < 0.08: tt += rng.uniform(0.8, 1.6); continue
    k = mix(click(rng.uniform(2500, 4200), 0.018, 0.5), 0.5 * click(900, 0.02, 0.5))
    place(ty, k, tt, rng.uniform(0.5, 1.0), 0.3); tt += rng.uniform(0.12, 0.32)
ty = np.stack([reverb(ty[:, 0], 0.9, 0.35, 6000), reverb(ty[:, 1], 0.9, 0.35, 6000)], 1)
ogg(finish(loopify(ty), 'mr_typing', 0.5, 300), MRD + 'mr_typing.ogg')

# ---------------- one-shots
def shot(x, name, peak=0.6, lo=120):
    st = np.stack([x, np.roll(x, 120)], 1); ogg(finish(st, name, peak, lo, True), MRD + name + '.ogg')
n = int(0.6 * SR); sw = fftf(noise(n), 900, 5000) * np.sin(np.pi * np.linspace(0, 1, n)) ** 2
shot(mix(sw * 0.5, crinkle(0.5, 200)), 'mr_spit', 0.55)
f = np.zeros(int(1.4 * SR))
for i in range(4): n1 = int(0.12 * SR); c = mix(crinkle(0.18, 260), fftf(noise(n1), 1500, 6000) * env(n1, 0.03, 0.08) * 0.6); f[int(i * 0.14 * SR):int(i * 0.14 * SR) + len(c)] += c
n9 = 39600; sl = fftf(noise(n9), 400, 2500)[:n9] * np.linspace(0, 1, n9) ** 0.5 * np.linspace(1, 0, n9) ** 2; f = mix(f, np.concatenate([np.zeros(int(0.5 * SR)), sl * 0.5]))
shot(f, 'mr_fold', 0.6)
fl = np.zeros(int(1.1 * SR)); times = np.cumsum(np.linspace(0.03, 0.11, 9))
for i, tc in enumerate(times[::-1]): c = click(2600, 0.012); j = int(tc * SR); fl[j:j + len(c)] += c * (0.5 + i * 0.05)
c = click(1800, 0.05, 0.4) * 1.2; fl[int(0.9 * SR):int(0.9 * SR) + len(c)] += c
shot(fl, 'mr_flip', 0.6)
n08 = int(0.08 * SR); fp = mix(fftf(noise(n08), 300, 2500) * env(n08, 0.002, 0.06), np.zeros(int(1.6 * SR)))
n12 = 52900; ex = fftf(noise(n12), 200, 1400)[:n12] * np.sin(np.pi * np.linspace(0, 1, n12)) ** 2 * 0.5; fp = mix(fp, np.concatenate([np.zeros(int(0.3 * SR)), ex]))
shot(fp, 'mr_flap', 0.55, 100)
shot(mix(crinkle(0.5, 300), crinkle(0.3, 200) * 0.5), 'mr_rustle', 0.5)
print('SOUND DONE')
