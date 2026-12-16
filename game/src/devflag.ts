// Shared, tiny flag: true while the dev-only level select is open (dev builds only; devlevel.ts sets it).
export let devMenuOpen = false;
export function setDevMenuOpen(on: boolean) { devMenuOpen = on; }
// The dev greybox jump: the office runs the combat greybox without ?combat=1 in the URL.
export let devGreyboxOn = false;
export function setDevGreybox(on: boolean) { devGreyboxOn = on; }
export function greyboxOff() { devGreyboxOn = false; }
