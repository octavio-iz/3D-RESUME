// "Motion" button (WCAG 2.2.2 Pause, Stop, Hide): lets any visitor pause the
// moving background (grain, clouds, water, palms). Starts paused for visitors
// whose system asks for reduced motion. The scene clocks in SceneCanvas read
// motionPaused() and stop drawing frames unless the visitor is scrolling.
import { reducedMotion } from "./scroll";

let paused = reducedMotion();
const listeners = new Set<(p: boolean) => void>();

export const motionPaused = () => paused;

export function setMotionPaused(p: boolean) {
  paused = p;
  document.documentElement.classList.toggle("still", p);
  listeners.forEach((fn) => fn(p));
}

export function onMotionChange(fn: (p: boolean) => void) {
  listeners.add(fn);
  fn(paused);
  return () => {
    listeners.delete(fn);
  };
}
