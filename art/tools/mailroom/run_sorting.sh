#!/bin/bash
# Sorting Hall plate + 8 belt phase layers (Blender 4.2 Cycles, CPU). About 4 minutes on the box.
cd /workspace/repos/prompt-injection
B=/workspace/tools/blender-4.2.9-linux-x64/blender
O=art/render/mailroom/sorting
mkdir -p $O
SAMPLES=64 SS=2 LAYER=plate OUT=$PWD/$O/plate.png nice $B -b -P art/tools/mailroom/hall3.py 2>&1 | grep "^Time\|DONE\|Error"
for p in 0 1 2 3 4 5 6 7; do SAMPLES=40 SS=2 LAYER=belt PH=$p OUT=$PWD/$O/belt_$p.png nice $B -b -P art/tools/mailroom/hall3.py 2>&1 | grep "^Time\|DONE\|Error"; done
echo ALLDONE
