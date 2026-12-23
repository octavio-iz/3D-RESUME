// Scroll handling for the page.
//
// - The page scrolls inside its own full-screen container (not the window), so
//   it always opens at the top, also inside a frame that remembers scroll.
// - One section per swipe (wheel, trackpad, touch, keys): a fast flick can't
//   skip a stop. A section taller than the screen (e.g. Works on a phone)
//   scrolls natively until you reach its edge, then the next swipe moves on.
// - scrollState.progress (0 → 1) drives the camera; it's measured from section
//   tops, so each stop lines up with its section even if sections differ in height.

export const scrollState = { progress: 0, activeIndex: 0, occluded: false, sheetUp: false };

// A project page is open over the résumé: the 3D rests behind it, and the
// address belongs to the pop-up until it closes.
export const popup = { open: false };

type Listener = (index: number) => void;
const listeners = new Set<Listener>();
export function onActiveIndex(fn: Listener) {
  listeners.add(fn);
  fn(scrollState.activeIndex);
  return () => {
    listeners.delete(fn);
  };
}

let goTo: (index: number) => void = () => {};
/** Smoothly scroll to section `index` (0 = opening view). */
// Fires on every scroll position update (used to wake idle rAF loops).
const moveListeners = new Set<() => void>();
export function onScrollMove(fn: () => void) {
  moveListeners.add(fn);
  return () => {
    moveListeners.delete(fn);
  };
}

export function goToStop(index: number) {
  goTo(index);
}

// One slug per stop, in order: hero, four résumé stops, Works. Keep in step
// with `resume` in content.ts, or links open and show the wrong stop.
export const SLUGS = ["intro", "kiosk", "door", "solar", "mango", "works"];
// the garden stop was merged into the roof one: its old links open there
const OLD_SLUGS: Record<string, string> = { garden: "solar" };

const LOCK_MS = 850; // time for one smooth move between stops
export const reducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const GESTURE_GAP_MS = 180; // trackpad inertia closer together than this is the same swipe
const EDGE = 2;
// A section counts as "taller than the screen" only past this margin, so a
// few pixels of mobile toolbar rounding never turns snapping off.
const TALL = 24;
const SETTLE_MS = 140; // after a native scroll stops, snap to the nearest stop
// a move that hasn't budged for this long, over a few drawn frames, was cut short
const STUCK_MS = 250;
const STUCK_FRAMES = 6;

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

export function trackScroll(el: HTMLElement) {
  if ("scrollRestoration" in history) history.scrollRestoration = "manual";
  el.scrollTop = 0;

  const panels = () => Array.from(el.querySelectorAll<HTMLElement>(".panel"));
  // Touch screens: the browser's own scroll snapping (one stop per swipe,
  // see .scroller.snap in styles.css) runs on the compositor, so swiping
  // works from the first moment, even while the 3D scene is still loading
  // and the main thread is busy. Mouse, trackpad and keys keep the stepping below.
  const nativeSnap = window.matchMedia("(pointer: coarse)").matches;
  el.classList.toggle("snap", nativeSnap);
  // Panels are exactly as tall as the scroller (not 100dvh, which on iOS can
  // differ by the toolbar and made every section look "tall").
  const sizePanels = () => document.documentElement.style.setProperty("--sh", `${el.clientHeight}px`);
  sizePanels();
  const isTall = (p: HTMLElement) => p.offsetHeight > el.clientHeight + TALL;

  // Index of the section that fills most of the screen.
  const currentIndex = () => {
    const ps = panels();
    const mid = el.scrollTop + el.clientHeight * 0.5;
    let idx = 0;
    ps.forEach((p, i) => {
      if (p.offsetTop <= mid) idx = i;
    });
    return idx;
  };

  const wash = document.querySelector<HTMLElement>(".hero-wash");
  const works = el.querySelector<HTMLElement>(".panel.works");
  const sheet = el.querySelector<HTMLElement>(".works .sheet");
  let washOpacity = "";
  const update = () => {
    const ps = panels();
    const st = el.scrollTop;
    const n = ps.length;
    let progress = 1;
    for (let i = 0; i < n - 1; i++) {
      // In a tall section the camera holds on its stop while you read, and
      // only moves on during the last screen before the next section.
      const a = Math.max(ps[i].offsetTop, ps[i + 1].offsetTop - el.clientHeight);
      const b = ps[i + 1].offsetTop;
      if (st < b) {
        progress = (i + clamp01((st - a) / Math.max(1, b - a))) / (n - 1);
        break;
      }
    }
    scrollState.progress = n > 1 ? progress : 0;
    scrollState.sheetUp = !!works && st > works.offsetTop + el.clientHeight * 0.18;
    // Once the opaque dark Projects sheet is scrolled past its rounded top
    // corners and visually covers the viewport top, the 3D canvas behind it is
    // completely hidden.
    scrollState.occluded = !!sheet && st >= sheet.offsetTop + 32 && sheet.getBoundingClientRect().top <= -32;
    // The opening view's dark wash stays at the bottom of the screen and fades
    // out there over most of the swipe to the kiosco.
    const shown = (1 - clamp01(st / Math.max(1, el.clientHeight * 0.7))).toFixed(2);
    if (wash && shown !== washOpacity) {
      washOpacity = shown;
      wash.style.opacity = shown;
    }
    moveListeners.forEach((fn) => fn());
    const idx = currentIndex();
    if (idx !== scrollState.activeIndex) {
      scrollState.activeIndex = idx;
      listeners.forEach((fn) => fn(idx));
    }
  };

  // Can the current (tall) section still scroll natively in this direction?
  const canScrollInside = (dir: 1 | -1) => {
    const p = panels()[currentIndex()];
    if (!p || !isTall(p)) return false;
    const top = p.offsetTop;
    const bottom = top + p.offsetHeight;
    return dir > 0 ? el.scrollTop + el.clientHeight < bottom - EDGE : el.scrollTop > top + EDGE;
  };

  // Where the page may rest: every section top, plus the bottom edge of a
  // tall section (so you can finish reading it).
  const restingPoints = () => {
    const pts: number[] = [];
    panels().forEach((p) => {
      pts.push(p.offsetTop);
      if (isTall(p)) pts.push(p.offsetTop + p.offsetHeight - el.clientHeight);
    });
    return pts;
  };
  // inside a tall section, anywhere between its top and bottom edge is fine
  const insideTall = (st: number) =>
    panels().some((p) => isTall(p) && st > p.offsetTop + EDGE && st < p.offsetTop + p.offsetHeight - el.clientHeight - EDGE);
  let touching = false;
  let settleTimer = 0;
  // The stop a button, key or link is heading for. A slow phone can cut the
  // glide short, so it is watched until it arrives and sent on if it stops,
  // instead of resting on whichever stop it happened to be passing.
  let heading: number | null = null;
  let watchId = 0;
  const release = () => {
    heading = null;
    cancelAnimationFrame(watchId);
  };
  const headFor = (i: number) => {
    release();
    heading = i;
    let last = el.scrollTop;
    let since = performance.now();
    let frames = 0;
    let retries = 0;
    const watch = () => {
      const p = panels()[i];
      const st = el.scrollTop;
      const top = p ? Math.min(p.offsetTop, el.scrollHeight - el.clientHeight) : st;
      if (Math.abs(top - st) <= EDGE) return release();
      if (st !== last) {
        last = st;
        since = performance.now();
        frames = 0;
      } else if (++frames >= STUCK_FRAMES && performance.now() - since > STUCK_MS) {
        // glide on, and after a few tries just go there
        const jump = reducedMotion() || ++retries > 3;
        lockUntil = performance.now() + (jump ? 150 : LOCK_MS);
        el.scrollTo({ top, behavior: jump ? "auto" : "smooth" });
        if (jump) return release();
        since = performance.now();
        frames = 0;
      }
      watchId = requestAnimationFrame(watch);
    };
    watchId = requestAnimationFrame(watch);
  };
  const settle = () => {
    if (heading !== null || touching || performance.now() < lockUntil) return;
    const st = el.scrollTop;
    if (insideTall(st)) return;
    const pts = restingPoints();
    let best = pts[0];
    for (const v of pts) if (Math.abs(v - st) < Math.abs(best - st)) best = v;
    if (Math.abs(best - st) > EDGE) {
      lockUntil = performance.now() + (reducedMotion() ? 150 : LOCK_MS);
      el.scrollTo({ top: best, behavior: reducedMotion() ? "auto" : "smooth" });
    }
  };
  const onScroll = () => {
    update();
    clearTimeout(settleTimer);
    settleTimer = window.setTimeout(settle, SETTLE_MS);
  };

  let lockUntil = 0;
  let lastWheel = 0;
  let lastAbs = 0;
  const scrollToIndex = (i: number) => {
    const ps = panels();
    const k = Math.max(0, Math.min(ps.length - 1, i));
    const instant = reducedMotion();
    lockUntil = performance.now() + (instant ? 150 : LOCK_MS);
    el.scrollTo({ top: ps[k].offsetTop, behavior: instant ? "auto" : "smooth" });
    headFor(k);
  };
  goTo = scrollToIndex;

  // A link for each stop (#works, #solar…): opens there, and the address
  // follows the active stop so a visitor can copy a link to it.
  const slug = location.hash.slice(1);
  const start = SLUGS.indexOf(OLD_SLUGS[slug] ?? slug);
  // Reloading always starts again at the opening view (Ocee, Dec 22); only
  // following a link opens at its stop.
  const nav = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
  if (start > 0 && nav?.type !== "reload") requestAnimationFrame(() => scrollToIndex(start));
  const offHash = onActiveIndex((i) => {
    if (!SLUGS[i] || popup.open) return;
    const url = i ? `#${SLUGS[i]}` : location.pathname + location.search;
    if (url !== (i ? location.hash : location.pathname + location.search + location.hash)) history.replaceState(null, "", url);
  });
  const step = (dir: 1 | -1) => {
    const i = currentIndex();
    // At the last section there is nowhere further down: a down swipe at the
    // end of the projects page just stops (Ocee, Dec 21), instead of jumping
    // back to the top of that section.
    if (dir > 0 && i >= panels().length - 1) return;
    // Going up out of a tall section lands on the previous section's top.
    scrollToIndex(i + dir);
  };

  const onWheel = (e: WheelEvent) => {
    if (e.ctrlKey) return; // pinch-zoom
    const dir = e.deltaY > 0 ? 1 : -1;
    if (canScrollInside(dir) && performance.now() >= lockUntil) {
      lastWheel = performance.now();
      release();
      return; // let the tall section scroll natively
    }
    e.preventDefault();
    const now = performance.now();
    // Trackpad inertia keeps firing with shrinking deltas; a fresh swipe
    // during that tail shows up as a sudden jump in delta, so it still counts.
    const abs = Math.abs(e.deltaY);
    const fresh = abs > 12 && abs > lastAbs * 1.6;
    lastAbs = abs;
    const sameGesture = now - lastWheel < GESTURE_GAP_MS && !fresh;
    lastWheel = now;
    if (now < lockUntil || sameGesture || Math.abs(e.deltaY) < 4) return;
    step(dir);
  };

  let touchY: number | null = null;
  let touchX = 0;
  let touchNative = false;
  let touchT = 0;
  const onTouchStart = (e: TouchEvent) => {
    touching = true;
    release(); // the finger decides from here
    touchT = performance.now();
    touchY = e.touches[0].clientY;
    touchX = e.touches[0].clientX;
    touchNative = false;
  };
  const onTouchMove = (e: TouchEvent) => {
    if (touchY === null || nativeSnap) return;
    const dy = touchY - e.touches[0].clientY;
    const dx = touchX - e.touches[0].clientX;
    if (Math.abs(dy) < 2 && Math.abs(dx) < 2) return;
    // Sideways swipe (e.g. the Works cards row on phones): let the browser pan it.
    if (!touchNative && Math.abs(dx) > Math.abs(dy)) {
      touchNative = true;
      return;
    }
    const dir = dy > 0 ? 1 : -1;
    if (touchNative || canScrollInside(dir)) {
      touchNative = true;
      return;
    }
    e.preventDefault();
  };
  const onTouchEnd = (e: TouchEvent) => {
    touching = false;
    if (touchY === null) return;
    const dy = touchY - e.changedTouches[0].clientY;
    touchY = null;
    if (touchNative || nativeSnap) {
      // a native scroll (tall section) may coast on: snap once it stops
      clearTimeout(settleTimer);
      settleTimer = window.setTimeout(settle, SETTLE_MS);
      return;
    }
    // a deliberate drag, or a short quick flick
    const quick = performance.now() - touchT < 250 && Math.abs(dy) > 14;
    if ((Math.abs(dy) > 30 || quick) && performance.now() >= lockUntil) step(dy > 0 ? 1 : -1);
  };

  // iOS can cancel a touch (system gesture, alert): never stay "touching"
  const onTouchCancel = () => {
    touching = false;
    touchY = null;
  };

  const onKey = (e: KeyboardEvent) => {
    const t = e.target as HTMLElement | null;
    if (document.documentElement.classList.contains("loading")) return; // nothing to move through yet
    if (e.altKey || e.ctrlKey || e.metaKey) return; // browser shortcuts
    if (t && (["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName) || t.isContentEditable)) return;
    // Space presses the focused link or button; the arrows still move the page
    if (t && e.key === " " && t.closest("a, button")) return;
    if (e.key === "Home" || e.key === "End") {
      e.preventDefault();
      return scrollToIndex(e.key === "Home" ? 0 : panels().length - 1);
    }
    const down = ["ArrowDown", "PageDown"].includes(e.key) || (e.key === " " && !e.shiftKey);
    const up = ["ArrowUp", "PageUp"].includes(e.key) || (e.key === " " && e.shiftKey);
    if (!down && !up) return;
    const dir = down ? 1 : -1;
    e.preventDefault();
    // inside a tall section, move by hand: the focus may be on a button
    // outside the scroller, where the browser wouldn't scroll it
    if (canScrollInside(dir)) {
      const by = e.key.startsWith("Arrow") ? 80 : el.clientHeight * 0.85;
      release();
      el.scrollBy({ top: dir * by, behavior: e.repeat || reducedMotion() ? "auto" : "smooth" });
      return;
    }
    if (performance.now() >= lockUntil) step(dir);
  };

  update();
  el.addEventListener("scroll", onScroll, { passive: true });
  el.addEventListener("wheel", onWheel, { passive: false });
  el.addEventListener("touchstart", onTouchStart, { passive: true });
  // only mouse/trackpad devices need to hold back the browser's own touch scroll
  if (!nativeSnap) el.addEventListener("touchmove", onTouchMove, { passive: false });
  el.addEventListener("touchend", onTouchEnd, { passive: true });
  el.addEventListener("touchcancel", onTouchCancel, { passive: true });
  window.addEventListener("keydown", onKey);
  let resizeTimer = 0;
  const onResize = () => {
    sizePanels();
    update();
    clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      const p = panels()[currentIndex()];
      // only re-snap when sitting on a stop, not inside a tall section
      if (p && Math.abs(el.scrollTop - p.offsetTop) < el.clientHeight * 0.25) el.scrollTop = p.offsetTop;
      update();
    }, 150);
  };
  window.addEventListener("resize", onResize);
  // iOS Safari resizes the visual viewport (toolbar collapsing) without always firing resize
  window.visualViewport?.addEventListener("resize", onResize);
  sheet?.addEventListener("transitionend", update);
  return () => {
    offHash();
    release();
    sheet?.removeEventListener("transitionend", update);
    window.visualViewport?.removeEventListener("resize", onResize);
    el.removeEventListener("touchcancel", onTouchCancel);
    el.classList.remove("snap");
    el.removeEventListener("scroll", onScroll);
    clearTimeout(settleTimer);
    el.removeEventListener("wheel", onWheel);
    el.removeEventListener("touchstart", onTouchStart);
    el.removeEventListener("touchmove", onTouchMove);
    el.removeEventListener("touchend", onTouchEnd);
    window.removeEventListener("keydown", onKey);
    window.removeEventListener("resize", onResize);
    clearTimeout(resizeTimer);
    goTo = () => {};
  };
}
