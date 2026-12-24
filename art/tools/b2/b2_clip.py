#!/usr/bin/env python3
"""Level 4 B2 preview clip: renders The Stamping Floor animation frames with b2_preview.py (STATE=anim), grades and
composites them with b2_post.py helpers, and encodes /workspace/b2-preview/b2-stamping-floor-preview.mp4 (H.264, 24 fps).
PREVIEW ONLY: writes only to /workspace/b2-preview.

Timeline (4.0 s):
  0.00-0.35  as found: STAMPER IS DENYING, head down on a DENIED folder, gate NORTH, door bolted
  0.35-0.80  the stamp head lifts (wind-up)
  0.80-0.95  the head strikes down
  0.95-1.25  the head lifts and stays raised
  1.25-1.55  STAMPER IS APPROVING: status strip turns teal, the folder under the stamp reads OPEN
  1.55-2.10  GATE IS EAST: the sorting arm swings
  2.10-2.95  the OPEN folder rides south off the spur, then east into the release tray; tray lamp turns teal
  2.95-3.20  the bolt slides back, lock lamp turns teal
  3.20-3.85  the FINE PRINT door slides open, warm light spills out
  3.85-4.00  hold
usage: python3 art/tools/b2/b2_clip.py [SAMPLES] [JOBS]
"""
import os, sys, subprocess
from concurrent.futures import ThreadPoolExecutor
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from b2_post import load, card, noor, STAMP_CARD, FEED_CARD, GATE_CARD

BLENDER = '/workspace/tools/blender-4.2.9-linux-x64/blender'
OUT = '/workspace/b2-preview/'
RAW = OUT + 'clip/raw/'; GR = OUT + 'clip/graded/'
SAMPLES = int(sys.argv[1]) if len(sys.argv) > 1 else 24
JOBS = int(sys.argv[2]) if len(sys.argv) > 2 else 2
FPS = 24; DUR = 4.0; N = int(FPS * DUR)

def ease(v):
    v = min(1.0, max(0.0, v)); return v * v * (3 - 2 * v)
def seg(t, a, b): return ease((t - a) / (b - a))

def keys(t):
    if t < 0.35: press = 0.0
    elif t < 0.80: press = seg(t, 0.35, 0.80)
    elif t < 0.95: press = 1.0 - seg(t, 0.80, 0.95)
    elif t < 1.25: press = seg(t, 0.95, 1.25)
    else: press = 1.0
    approve = 1.0 if t >= 1.40 else 0.0
    denied_under = 0.0 if 0.95 <= t < 1.25 else 1.0   # blank while the head is lifting after the strike
    gate = seg(t, 1.55, 2.10)
    travel = -1.0 if t < 2.10 else seg(t, 2.10, 2.95)
    bolt = seg(t, 2.95, 3.20)
    door = seg(t, 3.20, 3.85)
    return dict(PRESS=press, APPROVE=approve, DENIED_UNDER=denied_under, GATE=gate, TRAVEL=travel, BOLT=bolt, DOOR=door)

def render(i):
    t = i / FPS
    env = dict(os.environ); env['STATE'] = 'anim'
    for k, v in keys(t).items(): env[k] = '%.4f' % v
    out = RAW + 'f_%03d.png' % i
    subprocess.run([BLENDER, '-b', '-P', os.path.join(HERE, 'b2_preview.py'), '--', str(SAMPLES), out],
                   env=env, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=True)
    return i

def composite(i):
    t = i / FPS; k = keys(t)
    im = load(RAW + 'f_%03d.png' % i)
    if k['APPROVE'] < 0.5:
        im = card(im, *STAMP_CARD, ['STAMPER', 'IS', 'DENYING'], 'STAMPER')
        im = card(im, *FEED_CARD, ['STAMP', 'IS', 'APPROVING'], 'ENTRY FEEDER')
    else:
        im = card(im, *STAMP_CARD, ['STAMPER', 'IS', 'APPROVING'], 'STAMPER', solved=True)
    if k['GATE'] < 0.5:
        im = card(im, *GATE_CARD, ['GATE', 'IS', 'NORTH'], 'SORTING GATE')
    else:
        im = card(im, *GATE_CARD, ['GATE', 'IS', 'EAST'], 'SORTING GATE', solved=True)
    # Noor stands in the south aisle, then steps toward the opening door
    w = seg(t, 3.30, 3.95)
    im = noor(im, 640 + 120 * w, 668, 'N' if w < 0.3 else 'NE')
    im.convert('RGB').save(GR + 'f_%03d.png' % i)

def main():
    os.makedirs(RAW, exist_ok=True); os.makedirs(GR, exist_ok=True)
    with ThreadPoolExecutor(JOBS) as ex:
        for i in ex.map(render, range(N)):
            print('rendered', i, flush=True)
    for i in range(N): composite(i)
    mp4 = OUT + 'b2-stamping-floor-preview.mp4'
    subprocess.run(['ffmpeg', '-y', '-framerate', str(FPS), '-i', GR + 'f_%03d.png', '-c:v', 'libx264', '-pix_fmt', 'yuv420p',
                    '-crf', '18', '-preset', 'slow', '-movflags', '+faststart', mp4], check=True,
                   stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    print('wrote', mp4)

if __name__ == '__main__':
    main()
