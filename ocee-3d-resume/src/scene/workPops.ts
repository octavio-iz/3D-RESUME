// Works view: the three cards start minimized and pop up one at a time as
// the 2CV drives past them (Ocee's ask). Driven from the car's frame loop.
// Without the 3D scene (or with reduced motion) nothing is hidden, and
// keyboard focus always shows a card.
const GAP = 0.3; // seconds between two pops, so stacked cards (phones) still go one by one
const reduce = typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;

let armed = false;
let sinceLast = 99;
let popped = 0;

/**
 * @param atWorks  the camera is on the Works view
 * @param carX     the car's x on screen in CSS pixels, or null while it isn't driving
 * @param late     true once the car should long have passed (fallback: show all)
 */
export function updateWorkPops(atWorks: boolean, carX: number | null, dt: number, late: boolean) {
  if (reduce) return;
  const section = document.querySelector<HTMLElement>(".works");
  if (!section) return;
  const cards = Array.from(section.querySelectorAll<HTMLElement>(".work"));
  if (!atWorks) {
    if (armed || section.classList.contains("await-car") === false) {
      // minimized again, ready for the next visit
      section.classList.add("await-car");
      cards.forEach((c) => c.classList.remove("popped"));
      armed = false;
      popped = 0;
      sinceLast = 99;
    }
    return;
  }
  armed = true;
  sinceLast += dt;
  if (popped >= cards.length) return;
  // the car drives right to left, so the right-most card goes first;
  // cards at the same x (stacked on phones) go top to bottom
  const order = cards
    .map((c, i) => ({ c, i, x: c.getBoundingClientRect().left + c.offsetWidth / 2 }))
    .sort((a, b) => (Math.abs(b.x - a.x) > 4 ? b.x - a.x : a.i - b.i));
  const next = order[popped];
  if (!next) return;
  const passed = late || (carX !== null && carX <= next.x);
  if (passed && sinceLast >= GAP) {
    next.c.classList.add("popped");
    popped++;
    sinceLast = 0;
  }
}
