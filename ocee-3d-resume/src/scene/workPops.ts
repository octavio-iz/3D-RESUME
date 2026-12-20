// Works view: the cards stay hidden until the 2CV reaches them, then each
// one starts fading in the moment the car passes it, following the car
// (Ocee's ask); the "Works" heading fades in with the middle one. Driven from the car's frame loop. Without the 3D scene (or
// with reduced motion) nothing is hidden, and keyboard focus always shows a
// card.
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
  const cards = section.querySelectorAll<HTMLElement>(".work");
  if (!atWorks) {
    if (armed || !section.classList.contains("await-car")) {
      // hidden again, ready for the next visit
      section.classList.add("await-car");
      cards.forEach((c) => c.classList.remove("passed"));
      section.classList.remove("title-in");
      armed = false;
    }
    return;
  }
  armed = true;
  // the car drives right to left on screen: a card is passed once the car
  // is beyond its middle
  cards.forEach((c) => {
    if (c.classList.contains("passed")) return;
    const r = c.getBoundingClientRect();
    if (late || (carX !== null && carX < r.left + r.width / 2)) c.classList.add("passed");
  });
  // the "Works" heading fades in with the middle card (Ocee's ask)
  const mid = cards[Math.floor((cards.length - 1) / 2)];
  if (mid?.classList.contains("passed")) section.classList.add("title-in");
}
