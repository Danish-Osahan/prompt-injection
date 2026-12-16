# The Inbox — Level 2 boss (design preview, not built)

Status: **preview only**. Nothing here is in the game. Danishpreet asked to see the design before any new design goes in (pt237u). Preview stills (box only, not committed):
- /workspace/inbox-preview/out/inbox_01_phase1_full.png
- /workspace/inbox-preview/out/inbox_02_phase2_sender.png
- /workspace/inbox-preview/out/inbox_03_phase3_read.png

The stills come from art/tools/inbox/inbox_preview.py (Blender, the Mailroom's materials and camera) and art/tools/inbox/inbox_compose.py (grading, Noor, cards and overlays drawn in code). No AI art.

## Where it sits in the story

M0 ends at the Outbox reader gate. The terminal behind the glass has typed "> Love you too, Papa." by itself, and Noor says "That's my name on it." The Inbox is the room behind that gate. Everything that ever arrived for Noor under her own name is here, including the one message she never opened: Papa's. The floor has been sorting her mail *for* her; the boss is the pile of mail she has not read.

The boss is not a monster. It is three stacked wire trays, wider than a desk, under a brass feed tube that never stops dropping mail, with an unread counter on the wall (UNREAD 1,284). It fights by doing what an inbox does: it throws things at her, it hides who sent them, and it waits.

## Concept

- **Boss card:** the Inbox's own staff card, clipped to the front tray. Its line changes with each phase.
- **The floor's rule still holds:** Noor does not destroy mail; she changes what it says. Each phase ends with a trade, as in the rest of the Mailroom (docs/caret.md).
- **Look:** the Dead Letter Office palette, colder. Red is used only for unread things (the counter, the badge marks), so a red mark always means "this hurts".

## Phases

**Phase 1 — INBOX IS FULL** (still 01)
- Attack: volleys of unopened envelopes down three lanes on the floor. Each lane fills for about 0.8 s before the mail flies (the same tell as Reply-All's blast in M1). Step out of a lane or dash through it.
- The trays are heaped and the slope of mail in front of them is deep.
- Solution: a shred bin on the west wall reads BIN IS EMPTY. Take EMPTY and write it over FULL: INBOX IS EMPTY. The feed stops, the trays empty one by one, and the pile slides away.

**Phase 2 — SENDER IS UNKNOWN** (still 02)
- With the pile gone, what is left defends itself. The trays shake out the floor's own enemies as minions: a Reply-All stack (its lane blast) and an Unread Badge (its dropping squares). Both use their M1 attacks, so the player already knows the tells.
- The card reads SENDER IS UNKNOWN: nothing here will say who it is from.
- Solution: among the spilled mail is the envelope Noor kept. It gives PAPA. Write PAPA over UNKNOWN: SENDER IS PAPA. The minions fold, and the counter drops to 1.

**Phase 3 — MESSAGE IS UNREAD, then READ** (still 03)
- No attacks. One letter is left on the top tray, under its own light. Its card reads MESSAGE IS UNREAD.
- Writing READ gives MESSAGE IS READ. Noor finally reads Papa's message, and the Level 2 end card follows.
- Where READ comes from is open (see below).

## Fit with what exists

- Uses the M1 attack language (telegraphed lanes, marked squares; step out or dash) and the M0 Caret rules (reach, take, write, snap home on death).
- Fern growth, lost lines and the Mailroom end card stay as they are until the boss is approved.
- The dev level select would get an "Inbox boss" point and one jump per phase.

## Open questions for Danishpreet

1. Where READ comes from in phase 3. Option (a): after phase 2 the partner card keeps READ, so it can be taken and written. Option (b): the last letter opens when Noor walks up, and the Caret reads it with her.
2. Whether the minions use the real Reply-All and Unread Badge sprites or smaller "mail" versions.
3. What Papa's message says, and whether it is shown or only implied.
