// art-v8 "linger" layer (2 Nov 2026): the optional content that rewards standing still in a room.
// Per room: story objects (kind 'look', caption + code line, some captions lie), one word-swap TOY pair (swaps only with each
// other, harmless), three LOST LINES (collectible, journal "unsent.txt", 18 across Level 1), a stand-still narrator line
// (first visit / revisit), and an inspect-all unlock (an extra code line + a narrator remark). Nothing here is on the main path.
// Lines are in docs/story/phase-1-levels.md, "Linger layer".
import type { PlateDef } from './plate';
import type { RoomId } from './save';

export interface Linger {
  plates: PlateDef[];
  idle: [string, string];                       // stand still ~6 s: first visit, revisit
  all: { say: string; code: string; val: string; sx: number; sy: number };   // after every story object is read
  toy: string;                                  // narrator line when the toy pair is swapped (first time)
  toyBack: string;                              // ... and when it is swapped back
  pairs?: Record<string, [string, string]>;     // art-v9: extra toy pairs (pair id -> [played, back])
}
const look = (id: string, sx: number, sy: number, x: number, y: number, cap: string, code: string, val: string, extra: Partial<PlateDef> = {}): PlateDef =>
  ({ id, words: [id.split('_')[1].toUpperCase()], slot: -1, x, y, sx, sy, kind: 'look', cap, code, val, ...extra });
const toy = (id: string, words: string[], sx: number, sy: number, x: number, y: number, cap: string, code: string, extra: Partial<PlateDef> = {}): PlateDef =>
  ({ id, words, slot: 2, x, y, sx, sy, kind: 'rule', toy: true, cap, code, ...extra });
const line = (id: string, sx: number, sy: number, x: number, y: number, text: string, extra: Partial<PlateDef> = {}): PlateDef =>
  ({ id, words: ['LINE'], slot: -1, x, y, sx, sy, kind: 'line', line: text, cap: 'A torn strip of paper, in your handwriting.', code: 'unsent.line', val: '"recovered"', ...extra });

export const LINES: { id: string; room: RoomId; text: string }[] = [
  { id: 'o_line', room: 'office', text: "Kabir. I'm sorry I made it about the claim." },
  { id: 'o_line2', room: 'office', text: 'Papa, I filed it. I promise I filed it.' },
  { id: 'o_line3', room: 'office', text: 'If I write please again, maybe the number changes.' },
  { id: 'h_line', room: 'hub', text: "Papa asks about you like you're the weather." },
  { id: 'h_line2', room: 'hub', text: 'I keep drafting the same apology and deleting the ending.' },
  { id: 'h_line3', room: 'hub', text: "Tell Dez I watered the plant. I didn't." },
  { id: 'c_line', room: 'corridor', text: 'I still leave the hallway light on. Habit.' },
  { id: 'c_line2', room: 'corridor', text: 'I walked this hall so many times I stopped seeing the doors.' },
  { id: 'c_line3', room: 'corridor', text: "Kabir, I left your umbrella. I thought you'd come back for it." },
  { id: 'a_line', room: 'archive', text: 'I filed everything except the part where I miss you.' },
  { id: 'a_line2', room: 'archive', text: "Some of these files have my initials in the margin. I don't remember writing them." },
  { id: 'a_line3', room: 'archive', text: 'The water keeps the dates honest. August is still August.' },
  { id: 'm_line', room: 'message', text: "Come home for Diwali. I'll make the bad chai." },
  { id: 'm_line2', room: 'message', text: 'I started a message to Papa three times. All of them begin with sorry.' },
  { id: 'm_line3', room: 'message', text: "Kabir, when you get this, don't tell me it's fine." },
];
const L = (id: string) => LINES.find(l => l.id === id)!.text;

export const LINGER: Record<RoomId, Linger> = {
  office: {
    plates: [
      // art-v9: the phone and the photo are a second toy pair (the photo lies DOWN, the phone lies UP; trade them)
      toy('o_phone', ['PHONE', 'LIES', 'UP'], 165, 318, 165, 380, 'Your phone lies face {} on a desk that isn\u2019t yours. #N unread.', 'phone.side', { pair: 'flip' }),
      look('o_calendar', 300, 116, 300, 228, 'A calendar stuck on August. Nobody\u2019s fault, it says.', 'calendar.fault', 'NOOR'),
      look('o_sticky', 680, 114, 680, 228, 'A sticky note on the whiteboard: CALL, and a name scratched out hard.', 'note.name', 'null'),
      look('o_printer', 120, 228, 126, 272, 'The printer jammed on page one. Page one was the apology.', 'printer.job', '"sorry.pdf"'),
      toy('o_photo', ['PHOTO', 'LIES', 'DOWN'], 262, 578, 318, 592, 'A photo by the mug, lying face {}. Easier for everyone.', 'photo.side', { pair: 'flip' }),
      toy('o_rain', ['RAIN', 'FEELS', 'SAD'], 960, 130, 900, 232, 'Rain on the glass, taking its time. It feels {}.', 'rain.mood'),
      toy('o_lamp', ['LAMP', 'FEELS', 'HAPPY'], 1185, 440, 1150, 500, 'A floor lamp nobody switches off. It feels {}.', 'lamp.mood'),
      line('o_line', 1108, 600, 1096, 624, L('o_line')),
      line('o_line2', 480, 650, 470, 660, L('o_line2')),
      line('o_line3', 980, 430, 970, 450, L('o_line3')),
    ],
    idle: ['You stand still. The office does too. It\u2019s had practice.', 'The rain hasn\u2019t moved on either.'],
    all: { say: 'You\u2019ve read the whole room. One thing is missing, and it\u2019s you.', code: 'office.missing', val: '"noor"', sx: 640, sy: 150 },
    toy: 'The rain cheers up. The lamp takes it personally.', toyBack: 'Everyone goes back to how they were. It\u2019s easier.',
    pairs: { flip: ['The photo looks up. The phone finally stops looking at you.', 'Face down again. It was easier.'] },
  },
  hub: {
    plates: [
      toy('h_mirror', ['MIRROR', 'RUNS', 'FORWARD'], 313, 92, 313, 200, 'A mirror that copies you a beat late. It runs {}.', 'mirror.dir'),
      toy('h_clock', ['CLOCK', 'RUNS', 'BACKWARD'], 960, 82, 960, 200, 'The clock disagrees with the mirror. It runs {}.', 'clock.dir'),
      look('h_coat', 1150, 200, 1120, 232, 'The coat rack from upstairs, one floor too far. It holds nothing, carefully.', 'rack.holds', 'null'),
      look('h_notes', 985, 535, 900, 566, 'A stack of sticky notes on Fern\u2019s desk. Every one says good morning.', 'fern.notes', '214',
        { cap2: 'The sticky stack on Fern\u2019s desk is one note taller.', val2: '215' }),
      look('h_plant', 100, 640, 150, 650, 'The office plant, but greener. Somebody here remembers to water it.', 'plant.thirsty', 'FALSE'),
      line('h_line', 452, 214, 452, 222, L('h_line')),
      line('h_line2', 150, 520, 150, 512, L('h_line2')),
      line('h_line3', 1120, 480, 1112, 492, L('h_line3')),   // GB-23: was (1040, 300) / reach (1030, 320), lying over the dark rift (y 252-400); now on the south floor right of Fern's desk
    ],
    idle: ['Stand still long enough and the room starts copying you. It\u2019s flattering. It isn\u2019t.', 'The clock has lost another hour. It looks relieved.'],
    all: { say: 'Everything here is a reflection. Some of it is running late.', code: 'mirror.lag', val: '0.4s', sx: 313, sy: 60 },
    toy: 'The mirror gets ahead of you. The clock finally goes somewhere.', toyBack: 'The mirror falls back in line. Late, as usual.',
  },
  corridor: {
    plates: [
      toy('c_moth', ['MOTH', 'WANTS', 'LAMP'], 360, 250, 430, 350, 'A moth keeps the lamp company. It wants the {}.', 'moth.wants'),
      toy('c_exit', ['EXIT', 'WANTS', 'OUT'], 1173, 186, 1110, 236, 'An EXIT sign over the only way on. It wants {}.', 'exit.wants'),
      look('c_frames', 566, 276, 566, 362, 'Three staff portraits. Nobody filled in the faces.', 'staff.faces', '"[NAME]"'),
      look('c_door', 1210, 330, 1180, 600, 'The exit. No handle on this side, just a guard.', 'exit.handle', 'NONE'),
      look('c_scuff', 940, 430, 930, 460, 'Scuffs on the floor, in a line. Something paced here for years.', 'guard.route', '"door -> door"'),
      line('c_line', 150, 392, 150, 404, L('c_line')),   // GB-19: moved down onto the open hall floor, clear of the switch in the left alcove
      line('c_line2', 500, 420, 510, 430, L('c_line2')),
      line('c_line3', 1080, 500, 1070, 520, L('c_line3')),
    ],
    idle: ['In the dark you can hear the building think. Mostly about you.', 'The moth has moved an inch to the left. It calls this progress.'],
    all: { say: 'You touched everything in a dark corridor. Brave, or just lonely.', code: 'corridor.length', val: '"longer than yesterday"', sx: 640, sy: 290 },
    toy: 'The moth heads for the exit. The sign glows a little warmer.', toyBack: 'The moth comes back to the lamp. The sign goes back to waiting.',
  },
  archive: {
    // GB-5: four short looks, no toys (the room's one word puzzle is the trade)
    plates: [
      look('a_cabinets', 150, 240, 145, 172, 'Cabinets of intake forms, filed by nobody.', 'cabinets.order', '"none"'),
      look('a_winch', 396, 420, 428, 352, 'The bridge winch. Worn where one hand always went.', 'winch.owner', '"dez"'),
      look('a_window', 880, 236, 640, 72, 'A window at street level. Feet pass. Nobody looks down.', 'window.view', '"ankles"'),
      look('a_pipe', 868, 300, 700, 160, 'A pipe over the water, keeping time.', 'pipe.fixed', 'FALSE'),
      line('a_line', 330, 640, 330, 616, L('a_line')),
      line('a_line2', 120, 300, 120, 320, L('a_line2')),
      line('a_line3', 1040, 500, 1030, 520, L('a_line3')),
    ],
    idle: ['Water keeps the only honest record in here.', 'The lamp goes left. The lamp goes right. It has all night.'],
    all: { say: 'Nothing in here was ever thrown away. That was the problem.', code: 'archive.deleted', val: '0', sx: 640, sy: 200 },
    toy: '', toyBack: '',
  },
  arena: {   // l30: the Draft arena has nothing to read: no notes, no story objects, no lost lines (the fight is the room)
    plates: [],
    idle: ['The arena is quiet the way a page is quiet before you ruin it.', 'The bin has one more draft in it than last time.'],
    all: { say: '', code: 'draft.version', val: '9', sx: 640, sy: 120 },
    toy: '', toyBack: '',
  },
  message: {
    plates: [
      look('m_bench', 450, 590, 470, 556, 'A bench for waiting. It has been waiting longest.', 'bench.waiting', 'TRUE'),
      look('m_plant', 395, 290, 420, 322, 'A plant that only grows toward the screen.', 'plant.light', 'SCREEN'),
      look('m_lamp', 880, 590, 850, 604, 'A lamp left on for somebody coming home late.', 'lamp.for', '"kabir"'),
      toy('m_kabir', ['KABIR', 'IS', 'AWAY'], 500, 232, 500, 300, 'Kabir\u2019s name in the contact list. He is {}.', 'kabir.status'),
      toy('m_papa', ['PAPA', 'IS', 'TYPING'], 780, 232, 700, 300, 'Papa\u2019s name, three dots beside it. He is {}.', 'papa.status'),
      line('m_line', 548, 646, 548, 630, L('m_line')),
      line('m_line2', 400, 450, 410, 460, L('m_line2')),
      line('m_line3', 760, 540, 756, 532, L('m_line3')),
    ],
    idle: ['Nobody types in here. The silence has three dots in it.', 'Papa\u2019s last message is still the last message.'],
    all: { say: 'Somebody read every word in this room. The receipt says so.', code: 'kabir.read', val: 'TRUE', sx: 640, sy: 150 },
    toy: 'Kabir is typing. Kabir has been typing for three years.', toyBack: 'Kabir is away again. Papa picks the dots back up.',
  },
  // Level 2 (Mailroom M0): no story objects yet; stand-still lines only (the rooms speak through Fern and Noor, game/src/mailroom.ts)
  stairwell: { plates: [], idle: ['Every step down is a step you didn\u2019t have to take. You take it anyway.', 'The light on the landing waits for you. It\u2019s the only thing down here that does.'], all: { say: '', code: '', val: '', sx: 0, sy: 0 }, toy: '', toyBack: '' },
  sorting: { plates: [], idle: ['The belts don\u2019t care where it\u2019s going. They care that it goes.', 'Somewhere in the stack, a letter with your name on it is still deciding.'], all: { say: '', code: '', val: '', sx: 0, sy: 0 }, toy: '', toyBack: '' },
  deadletter: { plates: [], idle: ['Nobody comes down here on purpose. The letters know.', 'The stamp hasn\u2019t moved. It\u2019s waiting to be asked.'], all: { say: '', code: '', val: '', sx: 0, sy: 0 }, toy: '', toyBack: '' },
  inbox: { plates: [], idle: ['It never stops arriving. That was always the problem.', 'Every one of these is addressed to me.'], all: { say: '', code: '', val: '', sx: 0, sy: 0 }, toy: '', toyBack: '' },
  b1landing: { plates: [], idle: ['The calendar has not turned since August.', 'The stairs behind you go up. The floor ahead is booked.'], all: { say: '', code: '', val: '', sx: 0, sy: 0 }, toy: '', toyBack: '' },
  calendar: { plates: [], idle: ['Every slot on the board says BUSY. Nobody is here.', 'The rails remember every slide. Nobody booked this one.'], all: { say: '', code: '', val: '', sx: 0, sy: 0 }, toy: '', toyBack: '' },
  logroom: { plates: [], idle: ['The logs are in order. That is the worst part.', 'Every page is dated. None of them waited.'], all: { say: '', code: '', val: '', sx: 0, sy: 0 }, toy: '', toyBack: '' },
  standup: { plates: [], idle: ['Six chairs. No one sat down. The meeting went on.', 'The agenda is short now. The room is not.'], all: { say: '', code: '', val: '', sx: 0, sy: 0 }, toy: '', toyBack: '' },
  outbox: { plates: [], idle: ['Everything in this hall is ready to leave. Almost everything.', 'The terminal holds its breath while you\u2019re near.'], all: { say: '', code: '', val: '', sx: 0, sy: 0 }, toy: '', toyBack: '' },
};
