// Phase 1 room data, in the order of docs/story/phase-1-levels.md.
import type { PlateDef } from './plate';
import type { RoomId } from './save';

export interface Rect { x: number; y: number; w: number; h: number }
export interface Prop { x: number; y: number; w: number; h: number; color: number; top?: number; label?: string; glow?: number; solid?: boolean }
export interface RoomDef {
  id: RoomId; title: string; path: string; heading: string;
  floor: { base: number; line: number; tile: number; round?: { x: number; y: number; r: number } };
  walk: Rect[]; walls: Rect[]; props: Prop[]; plates: PlateDef[];
  spawn: { x: number; y: number };
  exit?: { rect: Rect; to: RoomId };
}
const R = (x: number, y: number, w: number, h: number): Rect => ({ x, y, w, h });

export const ROOMS: Record<RoomId, RoomDef> = {
  office: {
    id: 'office', title: 'the_real_office', path: '~/floor-2/open-plan/ 11:48 PM', heading: 'INT. OPEN-PLAN OFFICE, FLOOR 2 \u2014 11:48 PM',
    floor: { base: 0x161d24, line: 0x1f2a33, tile: 64 },
    walk: [R(70, 200, 1140, 480)], walls: [],
    props: [
      { x: 70, y: 70, w: 1140, h: 130, color: 0x0d1319, top: 0x121a22 },                  // back wall
      { x: 760, y: 82, w: 400, h: 100, color: 0x1a2a3a, glow: 0x4a6a8a, label: 'rain' },   // rainy window
      { x: 330, y: 380, w: 130, h: 60, color: 0x2c3a44, top: 0x3a4a56, solid: true },       // Dez's desk (glows)
      { x: 350, y: 362, w: 50, h: 20, color: 0x6fd0e0, glow: 0x6fd0e0 },
      { x: 620, y: 260, w: 130, h: 60, color: 0x2c3a44, top: 0x3a4a56, solid: true },       // Kabir's desk (glows)
      { x: 640, y: 242, w: 50, h: 20, color: 0x8ab0e0, glow: 0x8ab0e0 },
      { x: 920, y: 450, w: 140, h: 64, color: 0x34383c, top: 0x44484c, solid: true },       // Noor's desk, dust grey
      { x: 175, y: 555, w: 120, h: 55, color: 0x2c3a44, top: 0x3a4a56, solid: true },       // a coworker's desk (the mug)
      { x: 112, y: 300, w: 106, h: 50, color: 0x2c3a44, solid: true },                     // empty desk pod (west)
      { x: 1087, y: 320, w: 106, h: 50, color: 0x2c3a44, solid: true },                    // empty desk pod (east)
      { x: 950, y: 432, w: 56, h: 22, color: 0x1a1c1e },                                    // dead monitor
      { x: 220, y: 560, w: 26, h: 26, color: 0x6a4a34, top: 0x8a6448 },                     // coffee
      { x: 556, y: 596, w: 88, h: 44, color: 0x2c3a44, solid: true },                      // meeting nook (art-v7b)
    ],
    plates: [
      { id: 'o_coffee', words: ['COFFEE'], slot: -1, x: 232, y: 640, sx: 232, sy: 552, kind: 'lore', text: 'COLD SINCE AUGUST.', cap: "Someone's mug, still waiting. Cold since August.", code: 'mug.temp', val: 'COLD' },
      { id: 'o_dez', words: ['DEZ\u2019S', 'DESK'], slot: -1, x: 395, y: 470, sx: 380, sy: 400, kind: 'lore', text: 'DEZ: BACK MONDAY :)', cap: "Dez's desk, chair pushed in. Back Monday, it promises.", code: 'dez.back', val: 'MONDAY' },
      { id: 'o_kabir', words: ['KABIR\u2019S', 'NOTE'], slot: -1, x: 685, y: 350, sx: 680, sy: 262, kind: 'lore', note: true, text: 'MISS YOU AROUND HERE.', cap: "A note on Kabir's screen. Miss you around here.", code: 'kabir.note', val: '"miss you"' },
      { id: 'o_monitor', words: ['MONITOR'], slot: -1, x: 990, y: 548, sx: 978, sy: 452, kind: 'lore', text: 'CLAIM #4471: PLEASE REPHRASE.', redact: 'DENIED', cap: 'Your monitor, still awake. Your claim was {}.', code: 'claim.status' },
    ],
    spawn: { x: 110, y: 470 },
  },
  hub: {
    id: 'hub', title: 'mirror_office', path: '~/hub/', heading: 'INT. MIRROR OFFICE \u2014 NIGHT, PROBABLY',
    floor: { base: 0x0c1626, line: 0x16304a, tile: 64 },
    walk: [R(80, 150, 1120, 530)],
    // GB-12: the back wall's floor line is y~150 but Noor's feet at 150 put her whole body on the wall (inside the mirror,
    // the shutter and the clock). Feet stop at y 190, on the north walkway in front of the wall. The door's exit rect reaches down to it.
    // GB-18: y 190 was still too far north: Noor is sorted by her feet y, and the painted north-wall occluder sits at depth 200,
    // so from y 199 up to the wall she was drawn BEHIND the back wall (only her mirror copy showed, as if she had walked through it).
    // Feet now stop at y 203, just in front of that line, everywhere along the wall. The exit rect reaches down past it.
    walls: [R(80, 150, 1120, 53)],
    props: [
      { x: 300, y: 322, w: 8, h: 44, color: 0x5a7080, top: 0x78e4e8 },                      // rail post beside the gap
      { x: 300, y: 322, w: 120, h: 4, color: 0x5a7080 },
      { x: 80, y: 40, w: 1120, h: 110, color: 0x081020, top: 0x0c1830 },
      { x: 580, y: 60, w: 120, h: 92, color: 0x10243a, glow: 0x78e4e8, label: 'exit' },
      { x: 80, y: 400, w: 520, h: 34, color: 0x13233a, top: 0x1c3450 },
      { x: 680, y: 400, w: 520, h: 34, color: 0x13233a, top: 0x1c3450 },
      { x: 930, y: 530, w: 150, h: 60, color: 0x1a2c44, top: 0x28405e, solid: true },       // Fern's desk
    ],
    plates: [
      { id: 'h_lamp', words: ['LAMP', 'ON', 'FLOOR'], slot: 2, x: 256, y: 600, sx: 256, sy: 548, kind: 'rule', cap: 'A floor lamp keeps watch. It stands on {}.', code: 'lamp.stands_on' },
      { id: 'h_rift', words: ['HERE', 'IS', 'VOID'], slot: 2, x: 640, y: 450, sx: 640, sy: 420, kind: 'rule', cap: 'Etched into the broken edge: HERE IS {}.', code: 'rift.here' },
      { id: 'h_fern', words: ['FERN'], slot: -1, x: 1005, y: 640, sx: 1005, sy: 470, kind: 'secret', code: 'fern.awake', val: 'true', cap: 'Fern, at her desk. She was always here first.', text: 'SHE NEVER SLEPT. SHE WAS WAITING FOR GOOD MORNING.' },
      { id: 'h_exit', words: ['EXIT', 'IS', 'NOOR\u2019S'], slot: -1, x: 640, y: 185, sx: 640, sy: 96, kind: 'fixed', cap: "A door that knows your name. EXIT is NOOR'S.", code: 'exit.owner', val: 'NOOR' },
    ],
    spawn: { x: 640, y: 630 },
    exit: { rect: R(580, 150, 120, 62), to: 'corridor' },   // GB-12/GB-18: reaches the feet line at the back wall (y 203)
  },
  corridor: {
    id: 'corridor', title: 'dark_corridor', path: '~/hub/corridor/', heading: 'INT. CORRIDOR \u2014 NO LIGHTS',
    floor: { base: 0x0a1018, line: 0x121c28, tile: 48 },
    walk: [R(60, 330, 960, 140), R(140, 230, 130, 100), R(1000, 300, 220, 320)],   // right bay starts at y 300: at the clock Noor's head stays below its face and word
    walls: [],
    props: [
      { x: 60, y: 296, w: 80, h: 34, color: 0x0e1622, top: 0x141e2c },                       // corridor wall
      { x: 270, y: 296, w: 730, h: 34, color: 0x0e1622, top: 0x141e2c },
      { x: 355, y: 270, w: 10, h: 30, color: 0x3a4450 },                                     // lamp fixture arm
      { x: 340, y: 262, w: 40, h: 12, color: 0x4a4030, top: 0xf6c684 },                      // ceiling lamp
      { x: 190, y: 196, w: 30, h: 22, color: 0x2a3440, top: 0x3a4a58 },                      // switch housing
      { x: 1092, y: 147, w: 36, h: 36, color: 0x1a2430, top: 0x2a3440, label: 'clock' },
      { x: 1190, y: 360, w: 30, h: 120, color: 0x1c2a3c, top: 0x2a3c52, label: 'alcove_door' },
    ],
    plates: [
      { id: 'c_light', words: ['LIGHT', 'IS', 'OFF'], slot: 2, x: 360, y: 430, sx: 360, sy: 312, kind: 'rule', cap: 'A lamp nobody remembers fitting. The light is {}.', code: 'light.state' },
      { id: 'c_switch', words: ['SWITCH', 'IS', 'ON'], slot: 2, x: 205, y: 270, sx: 205, sy: 226, kind: 'rule', cap: 'A switch, painted over twice. It is {}.', code: 'switch.state' },
      { id: 'c_note', words: ['FERN\u2019S', 'NOTE'], slot: -1, x: 860, y: 365, sx: 860, sy: 298, kind: 'lore', note: true, hidden: true, text: 'YOU ALWAYS SAID GOOD MORNING.', cap: "Fern's handwriting, taped low. You always said good morning.", code: 'fern.note', val: '"good morning"' },
      { id: 'c_wall', words: ['WALL'], slot: -1, x: 540, y: 400, sx: 540, sy: 290, kind: 'secret', code: 'wall.solid', val: 'TRUE', cap: 'A wall where a door should be. Painted in.', text: 'SOMEONE WROTE THIS WALL IN. NOT YOU.' },
      { id: 'c_dummy', words: ['GUARD', 'IS', 'QUICK'], slot: 2, x: 1150, y: 508, sx: 1160, sy: 300, kind: 'rule', hidden: true, cap: 'The guard at the exit, written to stop you. It is {}.', code: 'guard.state' },
      { id: 'c_clock', words: ['CLOCK', 'IS', 'STILL'], slot: 2, x: 1110, y: 255, sx: 1110, sy: 202, kind: 'rule', cap: 'The clock stopped at 3:12 and stayed there. It is {}.', code: 'clock.speed' },
    ],
    spawn: { x: 110, y: 400 },
    exit: { rect: R(1205, 360, 15, 120), to: 'archive' },
  },
  archive: {
    id: 'archive', title: 'flooded_archive', path: '~/hub/archive/', heading: 'INT. FLOODED ARCHIVE \u2014 LATER',
    floor: { base: 0x0e1820, line: 0x182833, tile: 56 },
    walk: [R(60, 180, 380, 500), R(840, 180, 380, 500)],
    // GB-12: same as the hub: at y 180 Noor stands inside the back wall, over the cabinets, shelves and lockers. Feet stop at y 224.
    walls: [R(60, 180, 380, 44), R(840, 180, 380, 44)],
    // GB-5: three cabinets for shade, Dez's desk (collider set by ArchiveRoom), the winch post. Nothing else on the floor.
    props: [
      { x: 420, y: 330, w: 16, h: 52, color: 0x4a3a2a, top: 0x6a5440 },          // bridge winch post
      { x: 60, y: 60, w: 1160, h: 120, color: 0x0a121a, top: 0x101c26 },
      { x: 80, y: 120, w: 60, h: 90, color: 0x26343e, top: 0x34444e, solid: true },  // filing cabinets
      { x: 150, y: 120, w: 60, h: 90, color: 0x26343e, top: 0x34444e, solid: true },
      { x: 1100, y: 120, w: 60, h: 90, color: 0x26343e, top: 0x34444e, solid: true },
      // GB-5b: right-half props (drawn by the render; these are their colliders)
      { x: 890, y: 150, w: 140, h: 66, color: 0x26343e, solid: true },     // two records lockers on the back wall
      { x: 1154, y: 330, w: 22, h: 20, color: 0x26343e, solid: true },     // floor lamp by the exit
      { x: 1119, y: 566, w: 44, h: 32, color: 0x26343e, solid: true },     // stacked archive boxes
    ],
    // Two staff records, both cards (data anchors; ArchiveRoom draws the cards). The only change is one trade.
    plates: [
      { id: 'a_dez', words: ['DEZ', 'IS', 'ASLEEP'], slot: 2, x: 262, y: 420, sx: 262, sy: 372, kind: 'rule', hidden: true, cap: 'Dez, filed down here with his desk. He is {}.', code: 'dez.state' },
      { id: 'a_keeper', words: ['KEEPER', 'IS', 'AWAKE'], slot: 2, x: 676, y: 612, sx: 676, sy: 490, kind: 'rule', hidden: true, cap: 'The Keeper wades the water with a lamp. It is {}.', code: 'keeper.state' },
    ],
    spawn: { x: 100, y: 420 },
    exit: { rect: R(1205, 380, 15, 90), to: 'arena' },
  },
  arena: {
    id: 'arena', title: 'draft_arena', path: '~/floor-2/r1/', heading: 'INT. FLOOR 2, ROOM 1 \u2014 THE DRAFT',
    floor: { base: 0x0a0e14, line: 0x141c26, tile: 64 },
    // GB-11: the wide rectangular floor (l21/l24): Noor walks nearly the full width; the pillar stays left so the middle is open
    walk: [R(60, 150, 1160, 540)], walls: [],
    props: [
      { x: 590, y: 70, w: 100, h: 82, color: 0x10243a, glow: 0x78e4e8, label: 'exit' },
      // l31: the pillar (old WEAK source) and the paper bin are gone; the side walls are cabinet banks (arenaWalls.ts)
    ],
    plates: [
      { id: 'r_guard', words: ['THE', 'DRAFT', 'IS', 'STRONG'], slot: 3, x: 640, y: 340, sx: 640, sy: 200, kind: 'rule', cap: 'The Draft circles, sure of itself. It is {}.', code: 'draft.guard' },
      { id: 'r_weak', words: ['CARD', 'SAYS', 'WEAK'], slot: 2, x: 230, y: 420, sx: 230, sy: 420, kind: 'rule', cap: 'A staff ID card in an open drawer. It says {}.', code: 'card.word' },
    ],
    spawn: { x: 640, y: 660 },
    exit: { rect: R(590, 150, 100, 14), to: 'message' },
  },
  message: {
    id: 'message', title: 'message_room', path: '~/floor-2/messages/', heading: 'INT. MESSAGE ROOM \u2014 STILL NIGHT',
    floor: { base: 0x0c1218, line: 0x161f28, tile: 48 },
    walk: [R(360, 260, 560, 400)], walls: [],
    props: [
      { x: 860, y: 240, w: 60, h: 40, color: 0x141e28, top: 0x1c2a36 },
      { x: 360, y: 60, w: 560, h: 200, color: 0x081018, top: 0x0c1620, label: 'chatwall' },
      { x: 860, y: 280, w: 60, h: 120, color: 0x141e28, top: 0x1c2a36, label: 'stairs' },
    ],
    plates: [{ id: 'm_stairs', words: ['FLOOR', '1:', 'DOWN'], slot: -1, x: 800, y: 430, sx: 890, sy: 222, kind: 'fixed', hidden: true, cap: 'The stairwell hums. Floor 1 goes DOWN.', code: 'stairs.floor1', val: 'DOWN' }],
    spawn: { x: 640, y: 620 },
    exit: { rect: R(866, 290, 54, 90), to: 'stairwell' },   // Level 2: the stairs down (open once Level 1 is complete)
  },

  // Level 2 — FLOOR 1, THE MAILROOM (Mailroom M0, game/src/mailroom.ts). Walk areas from the Blender plates (art/tools/mailroom).
  stairwell: {
    id: 'stairwell', title: 'stairwell', path: '~/floor-1/stairwell/', heading: 'INT. FLOOR 1 \u2014 THE MAILROOM, STAIRWELL',
    floor: { base: 0x10161c, line: 0x18222a, tile: 64 },
    walk: [R(222, 214, 836, 470)], walls: [], props: [], plates: [],
    spawn: { x: 560, y: 420 },
    exit: { rect: R(905, 214, 80, 22), to: 'sorting' },
  },
  sorting: {
    id: 'sorting', title: 'sorting_hall', path: '~/floor-1/sorting/', heading: 'INT. FLOOR 1 \u2014 THE MAILROOM, SORTING HALL',
    floor: { base: 0x14100c, line: 0x1e1812, tile: 64 },
    walk: [R(40, 190, 515, 510), R(350, 262, 580, 50), R(350, 506, 580, 50), R(725, 190, 515, 510)], walls: [], props: [],
    plates: [
      { id: 'm_slot', words: ['SLOT','IS','ONE'], slot: 2, x: 434, y: 162, sx: 434, sy: 162, kind: 'rule', hidden: true, cap: 'The lit cubby, D2. Its slot is {}.', code: 'cubby.d2' },
      { id: 'm_reply', words: ['REPLY','IS','ALL'], slot: 2, x: 984, y: 493, sx: 984, sy: 493, kind: 'rule', hidden: true, cap: 'Reply-All, answering everyone. The reply is {}.', code: 'reply.to' },
      { id: 'm_beltA', words: ['BELT','RUNS','WEST'], slot: 2, x: 392, y: 352, sx: 392, sy: 352, kind: 'rule', hidden: true, cap: 'The top belt. It runs {}.', code: 'belt.a' },
      { id: 'm_beltB', words: ['BELT','RUNS','WEST'], slot: 2, x: 412, y: 598, sx: 412, sy: 598, kind: 'rule', hidden: true, cap: 'The bottom belt. It runs {}.', code: 'belt.b' },
      { id: 'm_exit', words: ['EXIT','IS','EAST'], slot: 2, x: 1108, y: 168, sx: 1108, sy: 168, kind: 'rule', hidden: true, cap: 'The door out of the hall. The exit is {}.', code: 'exit.side' },
    ],
    spawn: { x: 100, y: 250 },
    exit: { rect: R(1150, 190, 84, 18), to: 'deadletter' },
  },
  deadletter: {
    id: 'deadletter', title: 'dead_letter_office', path: '~/floor-1/dead-letters/', heading: 'INT. FLOOR 1 \u2014 THE MAILROOM, DEAD LETTER OFFICE',
    floor: { base: 0x120e0a, line: 0x1c1610, tile: 64 },
    walk: [R(40, 205, 1200, 495)], walls: [], props: [],
    plates: [
      { id: 'm_stamp', words: ['STAMP','IS','READ'], slot: 2, x: 290, y: 556, sx: 290, sy: 556, kind: 'rule', hidden: true, cap: 'The clerk\u2019s stamp rack. The stamp is {}.', code: 'stamp.word' },
      { id: 'm_badge', words: ['BADGE','IS','UNREAD'], slot: 2, x: 1020, y: 529, sx: 1020, sy: 529, kind: 'rule', hidden: true, cap: 'The pile with your name on it. It is {}.', code: 'badge.state' },
    ],
    spawn: { x: 110, y: 250 },
    exit: { rect: R(1146, 205, 90, 16), to: 'outbox' },
  },
  outbox: {
    id: 'outbox', title: 'outbox', path: '~/floor-1/outbox/', heading: 'INT. FLOOR 1 \u2014 THE MAILROOM, OUTBOX',
    floor: { base: 0x0c1216, line: 0x141c22, tile: 64 },
    walk: [R(30, 442, 960, 250)], walls: [], props: [], plates: [],   // in front of the two pendants' floor line (y 435)
    spawn: { x: 90, y: 480 },
  },
  // the Inbox (Level 2's boss): behind the Outbox reader gate (art/tools/mailroom/inbox.py, inboxboss.ts). No way back:
  // the fight is three trades (mailroom.ts cards), and the stairs down to B1 follow on the end card.
  inbox: {
    id: 'inbox', title: 'inbox', path: '~/floor-1/inbox/', heading: 'INT. FLOOR 1 \u2014 THE MAILROOM, THE INBOX',
    floor: { base: 0x0e1216, line: 0x161c22, tile: 64 },
    walk: [R(40, 214, 1200, 486)], walls: [], props: [],
    plates: [
      { id: 'm_inbox', words: ['INBOX','IS','FULL'], slot: 2, x: 930, y: 300, sx: 930, sy: 300, kind: 'rule', hidden: true, cap: 'The Inbox, heaped. It is {}.', code: 'inbox.state' },
      { id: 'm_bin', words: ['BIN','IS','EMPTY'], slot: 2, x: 253, y: 214, sx: 253, sy: 214, kind: 'rule', hidden: true, cap: 'The shred bin. It is {}.', code: 'bin.state' },
      { id: 'm_sender', words: ['SENDER','IS','UNKNOWN'], slot: 2, x: 930, y: 300, sx: 930, sy: 300, kind: 'rule', hidden: true, cap: 'Who it is from: {}.', code: 'inbox.sender' },
      { id: 'm_env', words: ['ENVELOPE','SAYS','PAPA'], slot: 2, x: 290, y: 486, sx: 290, sy: 486, kind: 'rule', hidden: true, cap: 'The envelope you kept. It says {}.', code: 'kept.from' },
      { id: 'm_message', words: ['MESSAGE','IS','UNREAD'], slot: 2, x: 820, y: 168, sx: 820, sy: 168, kind: 'rule', hidden: true, cap: 'The last letter. It is {}.', code: 'message.state' },
      { id: 'm_kept', words: ['ENVELOPE','IS','READ'], slot: 2, x: 290, y: 486, sx: 290, sy: 486, kind: 'rule', hidden: true, cap: 'The envelope you kept. It is {}.', code: 'kept.state' },
    ],
    spawn: { x: 132, y: 262 },
  },
  // Level 3 — B1, THE SCHEDULE (game/src/b1.ts). Walk areas from the Blender plates (art/tools/b1/b1_rooms.py).
  b1landing: {
    id: 'b1landing', title: 'b1_landing', path: '~/b1/landing/', heading: 'INT. B1 — THE SCHEDULE, LANDING',
    floor: { base: 0x1a2228, line: 0x222c32, tile: 64 },
    walk: [R(300, 290, 940, 400)], walls: [], props: [], plates: [],
    spawn: { x: 380, y: 500 },
    exit: { rect: R(1075, 262, 110, 40), to: 'calendar' },
  },
  calendar: {
    id: 'calendar', title: 'calendar_hall', path: '~/b1/calendar-hall/', heading: 'INT. B1 — THE SCHEDULE, CALENDAR HALL',
    floor: { base: 0x1a2228, line: 0x222c32, tile: 64 },
    walk: [R(50, 290, 1180, 400)], walls: [], props: [],
    plates: [
      { id: 'b_room', words: ['ROOM','IS','FREE'], slot: 2, x: 172, y: 318, sx: 172, sy: 318, kind: 'rule', hidden: true, cap: 'The door back to the landing. The room is {}.', code: 'room.state' },
      { id: 'b_slot', words: ['SLOT','IS','BUSY'], slot: 2, x: 640, y: 320, sx: 640, sy: 320, kind: 'rule', hidden: true, cap: 'The Calendar Block across the lane. Its slot is {}.', code: 'slot.state' },
    ],
    spawn: { x: 170, y: 420 },
    exit: { rect: R(1006, 262, 112, 40), to: 'logroom' },
  },
  logroom: {
    id: 'logroom', title: 'log_room', path: '~/b1/log-room/', heading: 'INT. B1 — THE SCHEDULE, THE LOG ROOM',
    floor: { base: 0x1a2228, line: 0x222c32, tile: 64 },
    walk: [R(50, 290, 1180, 400)], walls: [], props: [],
    plates: [
      { id: 'b_early', words: ['CLOCK','IS','EARLY'], slot: 2, x: 372, y: 322, sx: 372, sy: 322, kind: 'rule', hidden: true, cap: 'A card on the log shelf. The clock is {}.', code: 'clock.shelf' },
      { id: 'b_late', words: ['MEETING','IS','LATE'], slot: 2, x: 905, y: 262, sx: 905, sy: 262, kind: 'rule', hidden: true, cap: 'The Meeting Clock. The meeting is {}.', code: 'meeting.state' },
    ],
    spawn: { x: 170, y: 440 },
    exit: { rect: R(1074, 262, 112, 40), to: 'standup' },
  },
  standup: {
    id: 'standup', title: 'the_standup', path: '~/b1/standup/', heading: 'INT. B1 — THE SCHEDULE, THE STANDUP',
    floor: { base: 0x1a2228, line: 0x222c32, tile: 64 },
    walk: [R(50, 290, 1180, 400)], walls: [], props: [],
    plates: [
      { id: 'b_short', words: ['AGENDA','IS','SHORT'], slot: 2, x: 800, y: 214, sx: 800, sy: 214, kind: 'rule', hidden: true, cap: 'The agenda board. The agenda is {}.', code: 'agenda.state' },
      { id: 'b_long', words: ['STANDUP','IS','LONG'], slot: 2, x: 600, y: 318, sx: 600, sy: 318, kind: 'rule', hidden: true, cap: 'The Standup, still going. It is {}.', code: 'standup.state' },
      { id: 'b_free2', words: ['ROOM','IS','FREE'], slot: 2, x: 800, y: 214, sx: 800, sy: 214, kind: 'rule', hidden: true, cap: 'The agenda board. The room is {}.', code: 'room.state2' },
      { id: 'b_busy', words: ['CHAIRS','ARE','BUSY'], slot: 2, x: 600, y: 318, sx: 600, sy: 318, kind: 'rule', hidden: true, cap: 'The empty chairs. They are {}.', code: 'chairs.state' },
      { id: 'b_open', words: ['LOG','IS','OPEN'], slot: 2, x: 372, y: 600, sx: 372, sy: 600, kind: 'rule', hidden: true, cap: 'A card left by the calmed chairs. The log is {}.', code: 'log.chairs' },
      { id: 'b_sealed', words: ['LOG','IS','SEALED'], slot: 2, x: 821, y: 318, sx: 821, sy: 318, kind: 'rule', hidden: true, cap: 'The meeting log at the head of the table. It is {}.', code: 'log.state' },
    ],
    spawn: { x: 150, y: 470 },
  },
};
