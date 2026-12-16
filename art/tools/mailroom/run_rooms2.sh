#!/bin/bash
# Mailroom M0 room plates (second pass: readable door signs, open Outbox hall)
cd /workspace/repos/prompt-injection
B=/workspace/tools/blender-4.2.9-linux-x64/blender
for rs in stairwell:base deadletter:base deadletter:open outbox:base; do
  SAMPLES=64 SS=2 ROOM=${rs%%:*} STATE=${rs##*:} nice $B -b -P art/tools/mailroom/rooms3.py 2>&1 | grep -E "ROOM DONE|Error"
done
echo ROOMSDONE2
