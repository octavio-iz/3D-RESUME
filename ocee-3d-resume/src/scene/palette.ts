

import * as THREE from "three";

export const W = 7; // facade width

export const D = 5; // depth

export const H = 3.4; // wall height (flat roof / terraza)

export const FRONT = D / 2;

// The front door opening and the studio behind it.
export const DOOR_X = 1.2;

export const DOOR_L = DOOR_X - 0.55;

export const DOOR_R = DOOR_X + 0.55;

export const DOOR_H = 2.5;

// The solid back block ends here; the studio sits between BACK and FRONT.
export const BACK = 0.9;

// Radius of the dry land; the Everglades swamp starts beyond it.
export const ISLAND = 17;

export const C = {
  // Miami palette: flamingo pink, aqua, mint, coral, white trim, sunset sky.
  stucco: "#ffd6cc",
  zocalo: "#2ec4b6",
  cornice: "#fff6ec",
  wood: "#1b9aaa",
  iron: "#ffffff",
  shutter: "#b8f2e6",
  panel: "#24305e",
  leaf: "#3ddc97",
  leafDark: "#1fab89",
  jacaranda: "#b388eb",
  sidewalk: "#fff1e6",
  street: "#4a5470",
};

// ── Small building blocks ─────────────────────────────────────────
export type V3 = [number, number, number];

// Locked 16-swatch Miami–Moebius pastel palette (blue-leaning).
// StaticBatch snaps plain vertex/instance colours here so every prop shares
// the same gouache ink box, and the desktop LUT pass pulls lights and fog
// into the same family.
export const MOEBIUS_SWATCHES = [
  "#fff4e6", // warm cream (cornices, white trim, crosswalk)
  "#cfdbe8", // cool mist (steel, chrome, pale studio walls)
  "#f7cfc2", // blush stucco (house walls)
  "#e6d2ae", // desert sand (island beach)
  "#ffd066", // midday gold (road dashes, yellow accents, mangoes)
  "#f48262", // terracotta coral (planters, chairs, warm accents)
  "#f25e94", // flamingo pink (bike, awning stripes, flowers)
  "#b086e8", // pastel lilac (purple bike, jacaranda)
  "#5eaee6", // Miami cerulean (windows, blue bin, sky accents)
  "#32c4b4", // Miami aqua (zócalo, counter, bike rack, curb)
  "#44cc8c", // mint leaf (vines, bright foliage)
  "#2c7e54", // deep tropical green (mango canopy, hedges)
  "#8ea660", // marsh olive (shoreline, sawgrass)
  "#a67a54", // warm cedar wood (raised beds, trunks, copper)
  "#586480", // cool slate blue (asphalt street, metal stands)
  "#282c4e", // deep Moebius indigo (solar panels, tank, tyres, dark trim)
] as const;

// Linear RGB (Three.js Color space) → perceptual OKLab for faithful hue matching.
function rgbToOklab(r: number, g: number, b: number): [number, number, number] {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

const SWATCH_ENTRIES = MOEBIUS_SWATCHES.map((hex) => {
  const col = new THREE.Color(hex);
  return { col, lab: rgbToOklab(col.r, col.g, col.b) };
});

// Colours that stay exactly as chosen instead of snapping to a swatch.
const KEEP = new Set(
  [
    "#b8694c", "#a95c40", // terracotta front door, its panels, window sash
    "#5a3b2a", "#5c3d2e", "#5b3a29", // dark soil in the beds and planters
    "#7a5440", // mango bark
    "#1f9488", // rain barrel staves
    "#ffb703", "#fb8500", "#f26a1b", "#e63946", "#a7c957", // ripe mangoes, tomatoes
  ].map((hex) => new THREE.Color(hex).getHex()),
);

// Snaps a Three.js linear Color in place to the nearest locked pastel swatch.
// Answers are kept: thousands of leaves share a handful of colours.
const snapped = new Map<number, Map<number, Map<number, THREE.Color>>>();
export function snapToPalette(c: THREE.Color, out: THREE.Color = c): THREE.Color {
  let byG = snapped.get(c.r);
  if (!byG) snapped.set(c.r, (byG = new Map()));
  let byB = byG.get(c.g);
  if (!byB) byG.set(c.g, (byB = new Map()));
  let hit = byB.get(c.b);
  if (!hit) byB.set(c.b, (hit = nearestSwatch(c, new THREE.Color())));
  return out.copy(hit);
}
function nearestSwatch(c: THREE.Color, out: THREE.Color): THREE.Color {
  if (KEEP.has(c.getHex())) return out.copy(c);
  const [L, a, b] = rgbToOklab(c.r, c.g, c.b);
  let best = SWATCH_ENTRIES[0];
  let bestD = Infinity;
  for (let i = 0; i < SWATCH_ENTRIES.length; i++) {
    const e = SWATCH_ENTRIES[i];
    const dL = L - e.lab[0];
    const da = a - e.lab[1];
    const db = b - e.lab[2];
    // weight chroma higher than lightness so browns/greys keep their hue family
    const d = dL * dL + 5.5 * (da * da + db * db);
    if (d < bestD) {
      bestD = d;
      best = e;
    }
  }
  return out.copy(best.col);
}
