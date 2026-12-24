import { useEffect, useState, type ReactNode } from "react";
import { LITE } from "../lite";
import { onActiveIndex } from "../scroll";
import { onDrawn } from "./drawn";

// Mounts its children only once the scene is on screen, so downloading and
// decoding the avatar models never holds up the first view. Phones wait a few
// seconds more (or until the visitor scrolls to `atStop`), so it doesn't hold
// up the first swipes either.
export function Deferred({
  children,
  fallback = null,
  ms = 3500,
  atStop,
}: {
  children: ReactNode;
  fallback?: ReactNode;
  ms?: number;
  atStop?: number;
}) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (on) return;
    let id = 0;
    let off = () => {};
    const offDrawn = onDrawn(() => {
      if (!LITE) return setOn(true);
      id = window.setTimeout(() => setOn(true), ms);
      if (atStop !== undefined) off = onActiveIndex((i) => i >= atStop && setOn(true));
    });
    return () => {
      offDrawn();
      window.clearTimeout(id);
      off();
    };
  }, [on, ms, atStop]);
  return <>{on ? children : fallback}</>;
}
