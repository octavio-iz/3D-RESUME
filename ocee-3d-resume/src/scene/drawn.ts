// Tells late pieces (the two people) that the 3D is on screen, so their files
// download after everything the first view needs (Ocee, Dec 24).
let drawn = false;
const waiting = new Set<() => void>();
export function markDrawn() {
  drawn = true;
  waiting.forEach((fn) => fn());
  waiting.clear();
}
export function onDrawn(fn: () => void) {
  if (drawn) fn();
  else waiting.add(fn);
  return () => {
    waiting.delete(fn);
  };
}
