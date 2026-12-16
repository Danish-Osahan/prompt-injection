#!/bin/bash
# Stairwell, Dead Letter Office (door shut / open) and Outbox hall plates. About 1-3 minutes each on the box.
cd /workspace/repos/prompt-injection
B=/workspace/tools/blender-4.2.9-linux-x64/blender
while ! grep -q ALLDONE art/render/mailroom/sorting/run.log 2>/dev/null; do sleep 5; done
for spec in "stairwell base" "deadletter base" "deadletter open" "outbox base"; do
  set -- $spec
  SAMPLES=${SAMPLES:-64} SS=2 ROOM=$1 STATE=$2 nice $B -b -P art/tools/mailroom/rooms3.py 2>&1 | grep "^Time\|DONE\|Error\|Traceback\|line "
done
echo ROOMSDONE
