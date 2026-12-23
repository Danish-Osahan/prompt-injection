// Shared, tiny flag: true while the dev-only level select is open (dev builds only; devlevel.ts sets it).
export let devMenuOpen = false;
export function setDevMenuOpen(on: boolean) { devMenuOpen = on; }
// The dev greybox jump: the office runs the combat greybox without ?combat=1 in the URL.
export let devGreyboxOn = false;
export function setDevGreybox(on: boolean) { devGreyboxOn = on; }
export function greyboxOff() { devGreyboxOn = false; }
// GB-23: set by the dev jump 'inbox_p2' only; the next Inbox boss built straight into phase 2 takes a one-shot arrival grace.
export let devInboxP2Grace = false;
export function setDevInboxP2Grace(on: boolean) { devInboxP2Grace = on; }
export function takeDevInboxP2Grace() { const on = devInboxP2Grace; devInboxP2Grace = false; return on; }
// Level 3: set by the B1 dev jumps into rooms with active blocks / clock bands / chairs; the next B1 room holds attacks ~3.5 s.
export let devB1Grace = false;
export function setDevB1Grace(on: boolean) { devB1Grace = on; }
export function takeDevB1Grace() { const on = devB1Grace; devB1Grace = false; return on; }
