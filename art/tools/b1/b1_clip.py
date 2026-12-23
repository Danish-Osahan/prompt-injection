"""Clip compositor: builds the 4 s Calendar Hall clip frames from Blender plates.
Inputs in /workspace/b1-preview/comp: busy.png (BUSY, with block), busy_noblock.png, free_noblock.png (FREE, no block, lane
outline), mask_free.png (the block at its FREE position as a white mask on transparent film).
The block cut-out (with its contact shadow) is taken from the BUSY plate by difference against busy_noblock, and slid west
along the rail over a base that crossfades from the BUSY lighting to the FREE lighting. Output: comp/frames/f_%03d.png
"""
import os, math, sys
import numpy as np
from PIL import Image, ImageFilter
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from b1_post import grade, lane_tint, card, noor

C = '/workspace/b1-preview/comp/'
FPS = 30; DUR = 4.0; N = int(FPS * DUR)
SHIFT = 340  # px: block travel from BUSY (sx 640) to FREE (sx 300)

def rgb(p): return np.asarray(Image.open(p).convert('RGB')).astype(np.float32)
busy = rgb(C + 'busy.png'); bn = rgb(C + 'busy_noblock.png'); fn = rgb(C + 'free_noblock.png')
mk = Image.open(C + 'mask_free.png').convert('RGBA')
m = np.asarray(mk).astype(np.float32)
alpha_free = (m[..., 3] / 255) * (m[..., :3].mean(2) / 255 > 0.5)
# keep only the block area (the mask pass also catches emissive lane lines and clock text)
H, W = alpha_free.shape
yy, xx = np.mgrid[0:H, 0:W]
alpha_free[(xx > 470) | (yy < 250) | (yy > 480)] = 0
alpha_busy = np.zeros_like(alpha_free); alpha_busy[:, SHIFT:] = alpha_free[:, :W - SHIFT]
am = Image.fromarray((alpha_busy * 255).astype(np.uint8))
am_d = np.asarray(am.filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.GaussianBlur(2))).astype(np.float32) / 255
# shadow: how much darker the BUSY plate is than the no-block plate, outside the block itself
lb = busy.mean(2); ln = bn.mean(2)
shadow = np.clip(1 - lb / np.maximum(ln, 1), 0, 0.85)
shadow = shadow * np.clip((am_d - alpha_busy) * 3, 0, 1)  # only near the block
shadow = np.asarray(Image.fromarray((shadow * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.2))).astype(np.float32) / 255

def shift(a, dx):
    out = np.zeros_like(a)
    if dx <= 0:
        k = -dx
        out[:, :W - k] = a[:, k:]
    return out

os.makedirs(C + 'frames', exist_ok=True)
def ease(v): return v * v * (3 - 2 * v)
for i in range(N):
    ts = i / FPS
    if ts < 0.7: t = 0.0
    elif ts > 3.0: t = 1.0
    else: t = ease((ts - 0.7) / 2.3)
    lt = ease(min(1.0, max(0.0, (t - 0.35) / 0.65)))   # room lighting turns teal as the block clears the lane
    base = bn * (1 - lt) + fn * lt
    dx = -int(round(SHIFT * t))
    al = shift(alpha_busy, dx); sd = shift(shadow, dx)
    blk = shift(busy, dx)
    # status bar colour: amber -> teal over the middle of the slide
    if t > 0.0:
        pass
    # status bar turns from amber to teal as the block opens (recolour the cut-out's amber strip only)
    ct = ease(min(1.0, max(0.0, (t - 0.4) / 0.3)))
    if ct > 0:
        strip = np.zeros((H, W), bool); strip[268:281, :] = True
        amb = strip & (alpha_busy > 0.5) & (busy[..., 0] > busy[..., 2] + 40) & (busy[..., 0] > 110)
        lumv = busy.mean(2, keepdims=True)
        teal = np.clip(lumv * np.array([0.62, 1.22, 1.14], np.float32), 0, 255)
        busy_c = busy.copy(); busy_c[amb] = busy[amb] * (1 - ct) + teal[amb] * ct
        blk = shift(busy_c, dx)
    frame = base * (1 - sd[..., None])
    frame = frame * (1 - al[..., None]) + blk * al[..., None]
    img = Image.fromarray(grade(np.clip(frame, 0, 255).astype(np.uint8)))
    img = lane_tint(img, lt)
    bx = 640 - SHIFT * round(SHIFT * t) / SHIFT
    if t < 0.5: img = card(img, bx + 84, 318, ['SLOT', 'IS', 'BUSY'], 'CALENDAR BLOCK')
    else: img = card(img, bx + 84, 318, ['SLOT', 'IS', 'FREE'], 'CALENDAR BLOCK', solved=True)
    img = card(img, 196, 318, ['ROOM', 'IS', 'FREE'], 'LANDING DOOR')
    img = noor(img, 520, 604, 'N')
    img.convert('RGB').save(C + 'frames/f_%03d.png' % i)
print('frames', N)
