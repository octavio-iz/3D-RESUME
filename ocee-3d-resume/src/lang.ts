// The page language as an event, so 3D signs swap their texture once when
// the EN/ES toggle changes instead of reading the DOM every frame.
import { useEffect, type RefObject } from "react";
import type * as THREE from "three";
import { initialLang, type Lang } from "./content";

export const langState = { current: initialLang() as Lang };
const listeners = new Set<(l: Lang) => void>();

export function setSceneLang(l: Lang) {
  if (l === langState.current) return;
  langState.current = l;
  listeners.forEach((fn) => fn(l));
}

export function onLangChange(fn: (l: Lang) => void) {
  listeners.add(fn);
  fn(langState.current);
  return () => {
    listeners.delete(fn);
  };
}

// Swap a material's map between an EN and an ES texture with the toggle.
export function useLangMap(
  mat: RefObject<THREE.Material & { map: THREE.Texture | null }>,
  tex: { en: THREE.Texture; es: THREE.Texture },
) {
  useEffect(
    () =>
      onLangChange((l) => {
        const m = mat.current;
        if (!m) return;
        const want = l === "es" ? tex.es : tex.en;
        if (m.map !== want) {
          m.map = want;
          m.needsUpdate = true;
        }
      }),
    [mat, tex],
  );
}
