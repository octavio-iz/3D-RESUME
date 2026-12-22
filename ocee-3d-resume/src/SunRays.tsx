import { useEffect, useRef } from "react";
import { onScrollMove, reducedMotion, scrollState, SLUGS } from "./scroll";
import { STOPS } from "./content";

const DOOR_STOP = SLUGS.indexOf("door");

// Soft shafts of overhead sunlight that fade in while the camera moves
// between stops and fade out once it settles. They stay out of the studio (the
// door stop): sun shafts across an indoor wall read as its light growing.
export default function SunRays() {
  const el = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (reducedMotion()) return; // no light sweep for reduced motion
    const n = STOPS - 1;
    let raf = 0;
    let last = scrollState.progress;
    let glow = 0;
    const tick = () => {
      raf = 0;
      const p = scrollState.progress * n;
      const between = Math.sin(Math.PI * (p - Math.floor(p))); // 0 at a stop, 1 halfway
      const moving = Math.min(Math.abs(scrollState.progress - last) * n * 25, 1);
      last = scrollState.progress;
      const away = Math.min(1, Math.max(0, (Math.abs(p - DOOR_STOP) - 0.3) / 0.7)); // 0 at the studio, 1 a stop away
      const target = Math.max(between, moving);
      glow += (target - glow) * (target > glow ? 0.12 : 0.04);
      if (el.current && (glow > 0.002 || el.current.style.opacity !== "0")) {
        el.current.style.opacity = glow > 0.002 ? (glow * away * 0.55).toFixed(3) : "0";
        el.current.style.setProperty("--ray-turn", `${(p * 6).toFixed(2)}deg`);
      }
      // keep animating only while there's light to fade or the page is moving;
      // a scroll update wakes the loop again (no idle 60 fps loop)
      if (glow > 0.002 || moving > 0.001) raf = requestAnimationFrame(tick);
    };
    const wake = () => {
      if (!raf) raf = requestAnimationFrame(tick);
    };
    wake();
    const unsub = onScrollMove(wake);
    return () => {
      unsub();
      cancelAnimationFrame(raf);
    };
  }, []);
  return <div className="sunrays" ref={el} aria-hidden="true" />;
}
