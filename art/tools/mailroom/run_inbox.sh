#!/bin/bash
# The Inbox plates (base = phase 1, open = phases 2-3), 2-3 minutes each. Then the post pass: python3 art/tools/mailroom/post_mailroom.py inbox
cd /workspace/repos/prompt-injection
B=/workspace/tools/blender-4.2.9-linux-x64/blender
for st in base open; do SAMPLES=64 SS=2 STATE=$st nice $B -b -P art/tools/mailroom/inbox.py 2>&1 | grep 'DONE\|Error\|Traceback\|line '; done
echo INBOXDONE
