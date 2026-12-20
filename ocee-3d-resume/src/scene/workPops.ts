// Works view: the three cards stay hidden until the 2CV has driven past
// them, then all fade in slowly together (Ocee's ask). Driven from the car's
// frame loop. Without the 3D scene (or with reduced motion) nothing is
// hidden, and keyboard focus always shows a card.
const reduce = typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;

let armed = false;

/**
 * @param atWorks  the camera is on the Works view
 * @param carX     the car's x on screen in CSS pixels, or null while it isn't driving
 * @param late     true once the car should long have passed (fallback: show them)
 */
export function updateWorkPops(atWorks: boolean, carX: number | null, _dt: number, late: boolean) {
  if (reduce) return;
  const section = document.querySelector<HTMLElement>(".works");
  if (!section) return;
  if (!atWorks) {
    if (armed || !section.classList.contains("await-car")) {
      // hidden again, ready for the next visit
      section.classList.add("await-car");
      section.classList.remove("car-passed");
      armed = false;
    }
    return;
  }
  armed = true;
  if (section.classList.contains("car-passed")) return;
  // the car drives right to left: it has passed once it's beyond the
  // left-most card
  const grid = section.querySelector<HTMLElement>(".grid");
  const left = grid ? grid.getBoundingClientRect().left : 0;
  if (late || (carX !== null && carX < left)) section.classList.add("car-passed");
}
