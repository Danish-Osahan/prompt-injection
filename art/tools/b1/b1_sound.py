# Level 3 (B1, The Schedule) sound: four room beds (seamless ~32 s loops) and six one-shots, synthesised in numpy
# (no samples, no AI audio), in the Mailroom sound's style (art/tools/mailroom/mailroom_sound.py).
# Beds: low air-handling hum, a faint cool electrical tone from the light strips, a soft distant tick. No rain.
# Out: game/public/assets/ambience/{b1landing,calendar,logroom,standup}.ogg and game/public/assets/b1/b1_*.ogg (ffmpeg libvorbis).
import numpy as np, wave, subprocess, os
SR = 44100; rng = np.random.default_rng(11)
REPO = '/workspace/repos/prompt-injection/'; TMP = '/tmp/b1_snd/'; os.makedirs(TMP, exist_ok=True)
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
def reverb(x, t60=1.6, wet=0.3, hi=4000):
    n = int(t60 * SR); ir = noise(n) * np.exp(-6.9 * np.arange(n) / n); ir = fftf(ir, 200, hi); ir /= np.sqrt((ir ** 2).sum())
    L = len(x) + n; X = np.fft.rfft(x, L) * np.fft.rfft(ir, L); y = np.fft.irfft(X, L)
    y[:n] += y[len(x):len(x) + n]; y = y[:len(x)]
    return x * (1 - wet) + y * wet * 0.8
def loopify(st, fade=2.0):
    n = int(fade * SR); k = np.linspace(0, 1, n)[:, None]; out = st[:-n].copy(); out[:n] = out[:n] * k + st[-n:] * (1 - k); return out
def finish(st, name, peak=0.5, lo=40, oneshot=False):
    st = np.stack([fftf(st[:, 0], lo), fftf(st[:, 1], lo)], 1)
    st = np.tanh(st / (np.abs(st).max() + 1e-9) * 1.2); st = st / (np.abs(st).max() + 1e-9) * peak
    if oneshot: st *= env(len(st), 0.003, 0.04)[:, None]
    p = TMP + name + '.wav'
    with wave.open(p, 'wb') as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(st, -1, 1) * 32767).astype('<i2').tobytes())
    return p
def ogg(p, out, q=4): subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', p, '-c:a', 'libvorbis', '-q:a', str(q), out], check=True)
def stereo(x, pan=0.0):
    L = np.sqrt(0.5 * (1 - pan)); R = np.sqrt(0.5 * (1 + pan)); return np.stack([x * L, x * R], 1)
def place(buf, x, t, gain=1.0, pan=0.0):
    i = int(t * SR) % buf.shape[0]; s = stereo(x, pan)
    n = len(x); j = np.arange(n) + i; j %= buf.shape[0]
    np.add.at(buf[:, 0], j, s[:, 0] * gain); np.add.at(buf[:, 1], j, s[:, 1] * gain)

D = 32.0; N = int((D + 2.0) * SR)
AMB = REPO + 'game/public/assets/ambience/'; B1D = REPO + 'game/public/assets/b1/'

def tick(f=2100, d=0.035, body=0.5):
    n = int(d * SR); t = np.arange(n) / SR
    x = noise(n) * np.exp(-t / 0.004); x = fftf(x, f * 0.6, f * 1.6)
    x += body * np.sin(2 * np.pi * f * 0.5 * t) * np.exp(-t / 0.012)
    return x

def bed(tick_every=1.0, tick_gain=0.05, hum=1.0, tone_gain=0.05, bright=1.0):
    b = np.zeros((N, 2)); t = np.arange(N) / SR
    air = fftf(noise(N), 60, 380 * bright) * (0.7 + 0.3 * np.sin(2 * np.pi * t / 11.0))
    b[:, 0] += air * 0.8 * hum; b[:, 1] += np.roll(air, 1300) * 0.8 * hum
    low = (tone(58, D + 2) + 0.5 * tone(116.3, D + 2)) * 0.06 * hum
    b[:, 0] += low; b[:, 1] += low
    el = (tone(3000, D + 2) * 0.5 + tone(6000, D + 2) * 0.18) * tone_gain * (0.85 + 0.15 * np.sin(2 * np.pi * t / 7.0))
    b[:, 0] += el; b[:, 1] += el * 0.92
    k = 0; tt = 0.5
    while tt < D + 1.5:
        place(b, tick(2050 if k % 2 == 0 else 1850), tt, tick_gain * (1.0 if k % 2 == 0 else 0.7), pan=0.35)
        tt += tick_every; k += 1
    return loopify(b)

beds = {
    'b1landing': bed(tick_every=2.0, tick_gain=0.035, hum=1.1, tone_gain=0.035),
    'calendar': bed(tick_every=1.0, tick_gain=0.045, hum=0.9, tone_gain=0.05),
    'logroom': bed(tick_every=1.0, tick_gain=0.07, hum=0.8, tone_gain=0.045),
    'standup': bed(tick_every=0.5, tick_gain=0.04, hum=1.0, tone_gain=0.06),
}
for name, b in beds.items():
    ogg(finish(b, name, peak=0.42), AMB + name + '.ogg')

# one-shots
def rail():   # rail hum rising as the block slides
    d = 1.6; n = int(d * SR); t = np.arange(n) / SR
    f = 70 + 90 * (t / d) ** 1.5
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * 0.6 + fftf(noise(n), 200, 1800) * 0.25 * (0.4 + t / d)
    return reverb(x * env(n, 0.25, 0.4), 1.2, 0.25)
def clack():  # soft magnetic clack when it seats
    n = int(0.35 * SR); t = np.arange(n) / SR
    x = fftf(noise(n), 300, 3500) * np.exp(-t / 0.02) + 0.8 * np.sin(2 * np.pi * 140 * t) * np.exp(-t / 0.06)
    return reverb(x, 0.9, 0.25)
def slowtick():  # the clock's tick that slows down
    d = 1.8; out = np.zeros(int(d * SR)); tt = 0.0; gap = 0.12
    while tt < d - 0.1:
        x = tick(2400, 0.03); i = int(tt * SR); out[i:i + len(x)] += x[:len(out) - i]
        tt += gap; gap *= 1.28
    return reverb(out, 1.4, 0.3)
def turn():   # short tone for each chair's turn
    n = int(0.4 * SR); t = np.arange(n) / SR
    x = (np.sin(2 * np.pi * 660 * t) + 0.3 * np.sin(2 * np.pi * 1320 * t)) * np.exp(-t / 0.12)
    return reverb(x, 1.0, 0.25)
def castor():  # chair castors on concrete
    d = 0.7; n = int(d * SR); t = np.arange(n) / SR
    x = fftf(noise(n), 150, 2400, slope=-0.3) * (0.6 + 0.4 * np.sin(2 * np.pi * 17 * t))
    x += 0.3 * np.sin(2 * np.pi * 95 * t)
    return reverb(x * env(n, 0.08, 0.25), 1.0, 0.25)
def key():    # one key click as the reveal line finishes typing
    n = int(0.12 * SR); t = np.arange(n) / SR
    x = fftf(noise(n), 1800, 7000) * np.exp(-t / 0.006) + 0.5 * np.sin(2 * np.pi * 420 * t) * np.exp(-t / 0.02)
    return x
for name, fn in [('b1_rail', rail), ('b1_clack', clack), ('b1_tick', slowtick), ('b1_turn', turn), ('b1_castor', castor), ('b1_key', key)]:
    x = fn(); ogg(finish(stereo(x), name, peak=0.6, oneshot=True), B1D + name + '.ogg')
print('B1 SOUND DONE')
