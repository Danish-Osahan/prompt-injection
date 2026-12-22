# The Inbox — Level 2 boss (built)

Status: **built** (2026-12-16, pt240u: Danishpreet approved it, "go ahead"). It is the last room of Level 2 (FLOOR 1 — THE MAILROOM), behind the Outbox reader gate. Code: game/src/inboxboss.ts (the room's behaviour) and game/src/mailroom.ts (the cards). Plates: art/tools/mailroom/inbox.py (Blender, the Mailroom's materials and the game's sprite camera) and post_mailroom.py. No AI art.

The earlier preview tools (art/tools/inbox/inbox_preview.py, inbox_compose.py) are kept as the record of the design preview; the game does not use them.

## Where it sits in the story

The Outbox terminal has typed "> Love you too, Papa." by itself, and at the reader gate Noor says "That's my name on it." The gate reads her badge and opens onto the Inbox. Everything that ever arrived for Noor under her own name is here, including the one message she never opened: Papa's. The floor has been sorting her mail *for* her; the boss is the pile of mail she has not read.

The boss is not a monster. It is three stacked wire trays, wider than a desk, under a brass feed chute whose open mouth hangs over them, with an unread counter on the wall. It fights by doing what an inbox does: it throws things at her, it hides who sent them, and it waits.

## The level count (locked, pt240u)

Phase 1 has **five levels**, one floor each, going down:
1. Level 1 — FLOOR 2 (the office, the Draft). Done.
2. Level 2 — FLOOR 1, the Mailroom, ending with the Inbox boss. Done.
3. Level 3 — B1 (basement 1).
4. Level 4 — B2.
5. Level 5 — B3.

After the Inbox, the Level 2 end card says the stairs lead down to B1, then "To be continued."

## Decisions (pt240u)

1. READ in phase 3 comes from the partner card (option a): after phase 2 the kept envelope's card reads ENVELOPE IS READ, and READ is taken and written with the same take-and-write rule as every other card.
2. The minions are smaller "mail" versions, not the full Reply-All and Unread Badge sprites: a small fanned stack of the floor's grey letters (it blasts a short lane, Reply-All's tell) and one sealed envelope with a red unread tab (it drops one red square where Noor stands, the badge's tell).
3. Papa's message stays implied. Noor reads it; its text is never on screen.

## Papa's message (placeholder)

> **PLACEHOLDER — Danishpreet to write.** Papa's message: `[TO BE WRITTEN BY DANISHPREET]`
>
> It is not shown in the game. It is written down here so the story stays consistent when later floors refer back to it.

## How the fight plays

**Phase 1 — INBOX IS FULL.** The trays are heaped and a slope of unopened mail spills toward the door; the feed keeps dropping mail and the counter ticks up (UNREAD 1,284 and climbing). The Inbox fires volleys: three lanes fan out from the spill toward Noor and fill for 0.9 s (the tell), then envelopes fly down them. Step out of the fan or dash through. The shred bin on the west wall reads BIN IS EMPTY: take EMPTY and write it over FULL. INBOX IS EMPTY: the spill clears (the plate crossfades to the emptied room), the counter falls to 37.

**Phase 2 — SENDER IS UNKNOWN.** Three mail minions drop out of the feed: two letter stacks and one sealed envelope. The stacks edge toward Noor and blast a short lane; the envelope hovers and marks a square under her, then drops a red square on it. J tears a minion in two hits; while the phase lasts the feed sends another after a while. The envelope Noor kept lies on the floor, its card reading ENVELOPE SAYS PAPA. Take PAPA and write it over UNKNOWN. SENDER IS PAPA: every minion folds like a letter, and the counter drops to 1.

**Phase 3 — MESSAGE IS UNREAD.** No attacks. One letter is left on the top tray under its own light; its card reads MESSAGE IS UNREAD. The kept envelope's card now reads ENVELOPE IS READ. Take READ and write it over UNREAD. MESSAGE IS READ: the room settles into a slow dim, a warm light comes up around Noor, she sits down holding the letter and reads it (the words stay off-screen), a soft paper sound, a long pause; then "Okay. I read it.", Fern: "It's quiet now." Then the Level 2 end card: FLOOR 1 — THE MAILROOM / THE INBOX / Time / The stairs lead down to B1. / To be continued.

## Rules it keeps

- The floor's rule holds: Noor does not destroy mail; she changes what it says. Each phase ends with one atomic trade (docs/caret.md). Only the current phase's cards are out.
- The phase is read from the plates, so death, a reload or a dev jump always lands in the right phase. A carried word snaps home on death.
- The M1 attack language: telegraphed lanes and marked squares; step out or dash.
- Red is used only for unread things (the counter, the envelope's tab, the marks), so a red mark always means "this hurts".
- Ambience: the Inbox's own bed (inbox.ogg): duct air, a faint brass resonance, letters dropping from the chute.
- Minions have their own art: a tied letter bundle and a sealed envelope, both on folded-paper feet, with idle, tell, attack and fold frames.
- The feed is a square brass chute from a hatch in the back wall, ending in an open mouth left of the trays.

## Dev level select

FLOOR 1 column: "The Inbox (boss)", "The Inbox: phase 2 (sender)", "The Inbox: phase 3 (the letter)", and "Level 2 end card" (the Inbox with the end card shown).
