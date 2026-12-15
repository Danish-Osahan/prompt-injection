"""Pack noor12.py finisher frames (l33d ENTER press) (192 px, feet pivot 96,160, outline + glow baked).
usage: SRC14=/tmp/noor14final OUT14=/tmp/noor14pack python3 pack14.py
Does not write to art/out or art/render. Copy the png+json into game/public/assets/sprites12 yourself.
"""
import os, sys, json
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import pack5
SRC = os.environ.get('SRC14'); OUT = os.environ.get('OUT14')
if not SRC or not OUT:
    raise SystemExit('set SRC14 and OUT14 (clean dirs; do not use art/out or art/render/sprites12)')
DUR = {'finisher': [55, 70, 28, 55, 120, 60, 70, 60, 60]}   # contact (frame 3) lands 153 ms in; 578 ms total
TELL = {'finisher': 'ENTER FINISHER: 0-1 badge hand drawn to the chest (coil, no spin), 2 smear (step in), 3 CONTACT (arm straight at the card, lean in), 4 pressed, 5-8 recovery. N/S rows use CHEAT yaw so the arm reads.'}
meta12 = json.load(open(os.path.join(SRC, 'meta12.json')))
A12 = {an: (len(DUR[an]), round(1000*len(DUR[an])/sum(DUR[an]))) for an in DUR}
for an in A12: assert meta12[an]['frames'] == len(DUR[an]), an
pack5.SRC = SRC; pack5.OUT = OUT; os.makedirs(OUT, exist_ok=True)
pack5.anims_for = lambda name: A12
pack5.EXTRA_TELL = dict(getattr(pack5, 'EXTRA_TELL', {}), **TELL)
pack5.pack('noor')
for an in DUR:
    m = meta12[an]
    p = os.path.join(OUT, 'noor_%s.json' % an)
    d = json.load(open(p))
    d['meta'].update({'app': 'prompt-injection art-v14 pack14.py', 'loop': False, 'dur_ms': DUR[an],
                      'events': {int(k): v for k, v in m['events'].items()}, 'smear': m['smear'],
                      'step_px': m['step_px'], 'tell': TELL[an], 'hand': m['hand']})
    json.dump(d, open(p, 'w'), indent=1)
print('pack14 done', OUT)
