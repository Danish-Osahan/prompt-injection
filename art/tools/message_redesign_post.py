"""GB-13: grade the redesigned Message Room raw render exactly like post7.grade and write the game plate.
usage: python3 message_redesign_post.py RAW_PNG [OUT_JPG]   (default OUT: ../../game/public/assets/rooms/message_bleed.jpg)"""
import os, sys
import numpy as np
from PIL import Image, ImageFilter
H = os.path.dirname(os.path.abspath(__file__))
src = sys.argv[1]; dst = sys.argv[2] if len(sys.argv) > 2 else H + '/../../game/public/assets/rooms/message_bleed.jpg'
def grade(a):
    a = a.astype(np.float32)/255; h, w = a.shape[:2]
    lum = a.mean(2); br = np.clip((lum - 0.62)/0.38, 0, 1)[..., None]*a
    bl = np.asarray(Image.fromarray((br*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(w/90))).astype(np.float32)/255
    a = a + bl*0.55
    yy, xx = np.mgrid[0:h, 0:w]; d = np.sqrt(((xx - w/2)/(w/2))**2 + ((yy - h/2)/(h/2))**2); a *= (1 - 0.28*np.clip(d - 0.55, 0, 1)[..., None])
    a = 0.5 + (a - 0.5)*1.04
    return (np.clip(a, 0, 1)*255).astype(np.uint8)
img = np.asarray(Image.open(src).convert('RGB')); assert img.shape[:2] == (720, 1280), img.shape
Image.fromarray(grade(img)).save(dst, quality=90); print('wrote', dst)
