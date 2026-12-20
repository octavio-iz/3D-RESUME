import { useEffect, useState, type ReactNode } from "react";
import { LITE } from "../lite";
import { onActiveIndex } from "../scroll";

// On phones, mounts its children only a few seconds after the scene first
// draws (or as soon as the visitor scrolls to `atStop`), so loading and
// decoding the avatar models doesn't hold up the first swipes. Desktop
// mounts at once.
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
  const [on, setOn] = useState(!LITE);
  useEffect(() => {
    if (on) return;
    const id = window.setTimeout(() => setOn(true), ms);
    const off = atStop === undefined ? () => {} : onActiveIndex((i) => i >= atStop && setOn(true));
    return () => {
      window.clearTimeout(id);
      off();
    };
  }, [on, ms, atStop]);
  return <>{on ? children : fallback}</>;
}
