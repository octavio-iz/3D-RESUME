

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
