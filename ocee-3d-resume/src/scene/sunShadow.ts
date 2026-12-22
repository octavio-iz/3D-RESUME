// Phones draw the sun's shadow map only when something asks for it, instead of
// several times a second: the sun, the house and the ground never move, and
// drawing it again was close to half of the work at the Projects stop.
// The few things that sway or wave keep the shadow they had when it was drawn;
// the passing car keeps the soft patch under it.
let left = 2;

/** Redraw the shadows over the next few frames (a model has just appeared). */
export function refreshSunShadow(frames = 2) {
  left = Math.max(left, frames);
}

/** PhoneClock: should this frame redraw the shadow map? */
export function takeSunShadow() {
  if (left <= 0) return false;
  left--;
  return true;
}
