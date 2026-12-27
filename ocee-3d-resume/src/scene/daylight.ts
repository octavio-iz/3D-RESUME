// The light of the visit (Ocee, Dec 27): it follows the visitor's own clock.
// index.html works out how high the sun is where they are, from the device's
// clock and time zone alone, before anything is drawn, and leaves the answer
// in window.daylight: two of the lights below and how far it is between them.
// The light is set once, when the page opens, so all of it is baked into the
// materials and shaders and costs nothing per frame.
//   day    late sun, from the front left
//   dusk   the sun on the horizon, the kiosco's lamps coming on
//   night  moon and stars, the kiosco glowing
//   dawn   pale and misty, sun from the right
type RGB = [number, number, number];
type Light = {
  sun: RGB; // where the main light sits
  sunColor: string;
  sunPower: number;
  sky2: [string, string]; // hemisphere light: sky, ground
  hemi: number;
  back: string;
  backPower: number;
  fog: string;
  fogNear: number;
  fogFar: number;
  env: number; // image-based sky light, desktop
  probe: number; // the same on phones
  exposure: number;
  bands: string[]; // the sky, ground to zenith
  cloud: [string, string, string]; // top, belly, ink
  cirrus: RGB;
  cirrusAmount: number;
  cast: RGB; // colour of cast shadows
  cool: RGB; // tint of the shade side
  steps: RGB; // where the flat tones of the cel ramp begin...
  tones: RGB; // ...and how much light each adds
  unlit: [number, number];
  grit: number; // how rough the ground reads: a sun on the horizon would speckle it
  ink: number;
  inkColor: string;
  grade: number;
  tint: [string, string, string]; // page tint: top, middle, bottom
  tintAmount: number;
  bloomFrom: number;
  bloomSoft: number;
  bloom: number;
  vignette: [number, number];
  tiles: [string, string];
  water: string;
  lamps: number; // the kiosco's lamps, 0 to 1
  glow: number; // bulbs and neon: 1 as painted, more shines
  stars: number;
  sweep: number; // the passing light while the camera travels
};

const DAY: Light = {
  sun: [-12.5, 8.5, 11.5], sunColor: "#ffcb86", sunPower: 3.1,
  sky2: ["#ffd9b8", "#c9a0c4"], hemi: 0.3, back: "#7f86e8", backPower: 0.4,
  fog: "#ffe0c0", fogNear: 24, fogFar: 74, env: 0.48, probe: 0.44, exposure: 0.97,
  bands: ["#ffdfb0", "#ffe6c6", "#ffd2a2", "#f3c9ae", "#86c6cb", "#3f9dba"],
  cloud: ["#fff4dc", "#f2a78f", "#6a3350"], cirrus: [1, 0.93, 0.82], cirrusAmount: 0.5,
  cast: [0.33, 0.24, 0.52], cool: [0.8, 0.78, 1.2],
  steps: [0.12, 0.46, 0.9], tones: [0.41, 0.41, 0], unlit: [0.14, 0.32], grit: 0.8,
  ink: 0.8, inkColor: "#271d3a", grade: 0.85,
  tint: ["#ffd9b0", "#f3c9d8", "#7fc9cc"], tintAmount: 0.2,
  bloomFrom: 0.9, bloomSoft: 0.2, bloom: 0.4, vignette: [0.2, 0.25],
  tiles: ["#d9b9a4", "#e8d6bf"], water: "#2f6e68", lamps: 0, glow: 1, stars: 0, sweep: 1,
};
const DAWN: Light = {
  ...DAY,
  grit: 0.6, sun: [13, 6.5, 11], sunColor: "#ffd9b0", sunPower: 2.9,
  sky2: ["#d9d4ff", "#e0b0c0"], hemi: 0.34, back: "#9aa0ff", backPower: 0.5,
  fog: "#f4dfe6", fogNear: 15, fogFar: 56, probe: 0.5,
  bands: ["#fbd9d2", "#fbe3e4", "#f8d0d8", "#e4c9ea", "#b7c3f0", "#8fb0e8"],
  cloud: ["#fffaf2", "#e9b9d2", "#7a5a90"], cirrus: [1, 0.96, 0.96],
  cast: [0.4, 0.34, 0.66], ink: 0.75,
  tint: ["#ffe0dc", "#e6d6f4", "#a6dada"], vignette: [0.2, 0.2],
  tiles: ["#a9d2d0", "#efe5d8"], water: "#5a8f9a", sweep: 0.8,
};
const DUSK: Light = {
  ...DAY,
  grit: 0.06, sun: [-15, 4.4, 9], sunColor: "#ff8a4f", sunPower: 2.4,
  sky2: ["#a06ac0", "#7a4a8a"], back: "#5a6af0", backPower: 0.5,
  fog: "#c9729a", fogNear: 16, fogFar: 62, env: 0.3, probe: 0.26, exposure: 0.95,
  bands: ["#ffb06a", "#ffb27c", "#ff8f70", "#dc6a8c", "#7a4c9c", "#38367c"],
  cloud: ["#ffc08a", "#a04c8c", "#3a1f50"], cirrus: [1, 0.7, 0.62], cirrusAmount: 0.55,
  cast: [0.22, 0.14, 0.44], cool: [0.74, 0.7, 1.25], ink: 0.75, grade: 0.55,
  tint: ["#d890b8", "#c79ad8", "#7a7ed0"],
  bloomFrom: 0.75, bloomSoft: 0.25, bloom: 0.9, vignette: [0.2, 0.45],
  tiles: ["#8fa6b8", "#e0c8c0"], water: "#5a4a80", lamps: 0.55, glow: 1.3, stars: 0.25, sweep: 0.4,
};
const NIGHT: Light = {
  ...DAY,
  sun: [-10, 12, 11], sunColor: "#8fa6ff", sunPower: 0.55,
  sky2: ["#4a5cc0", "#3a2a66"], hemi: 0.34, back: "#6a7cff", backPower: 0.25,
  fog: "#2b2f6c", fogNear: 16, fogFar: 60, env: 0.13, probe: 0.12, exposure: 1.05,
  bands: ["#4a4488", "#565098", "#3f4088", "#2a2f72", "#1a1f56", "#10133f"],
  cloud: ["#5a58a8", "#35357c", "#0c0c2a"], cirrus: [0.45, 0.45, 0.75], cirrusAmount: 0.35,
  cast: [0.07, 0.07, 0.24], cool: [0.72, 0.8, 1.3],
  // a faint first step for the moon, the two brighter ones for the lamps
  steps: [0.03, 0.17, 0.55], tones: [0.107, 0.246, 0.508], unlit: [0.05, 0.1], grit: 0.4,
  ink: 0.75, inkColor: "#0b0920", grade: 0.25,
  tint: ["#7a80c0", "#8a80c8", "#5a90b0"], tintAmount: 0.15,
  bloomFrom: 0.55, bloomSoft: 0.35, bloom: 1.25, vignette: [0.18, 0.55],
  tiles: ["#8fa0b8", "#d8cdd0"], water: "#0f2142", lamps: 1, glow: 1.6, stars: 1, sweep: 0,
};
const LIGHTS = { day: DAY, dawn: DAWN, dusk: DUSK, night: NIGHT };

declare global {
  interface Window {
    // set by the first script in index.html
    daylight?: { from: keyof typeof LIGHTS; to: keyof typeof LIGHTS; t: number };
  }
}

const hex = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
function mix(a: unknown, b: unknown, t: number): unknown {
  if (typeof a === "number") return a + ((b as number) - a) * t;
  if (typeof a === "string") {
    const q = hex(b as string);
    return "#" + hex(a).map((v, i) => Math.round(v + (q[i] - v) * t).toString(16).padStart(2, "0")).join("");
  }
  return (a as unknown[]).map((v, i) => mix(v, (b as unknown[])[i], t));
}
function now(): Light {
  const { from, to, t } = window.daylight ?? { from: "day", to: "day", t: 0 };
  const a = LIGHTS[from] ?? DAY, b = LIGHTS[to] ?? DAY;
  return Object.fromEntries((Object.keys(a) as (keyof Light)[]).map((k) => [k, mix(a[k], b[k], t)])) as Light;
}
export const light = now();

// the same values as shader text
export const glNum = (n: number) => n.toFixed(4);
export const glVec = (v: number[]) => `vec${v.length}( ${v.map(glNum).join(", ")} )`;
export const glHex = (c: string) => glVec(hex(c).map((v) => v / 255));

// The kiosco's lamps: position, colour, strength, reach in metres. They are
// worked out in the surface shader (surface.ts) instead of as lights of the
// scene: six more real lights would cost every surface a full shiny-light sum
// each, and a second set of shaders.
const LAMPS: [RGB, string, number, number][] = [
  [[-1.6, 2.1, 4.0], "#ffb765", 15, 9], // over the counter, out to the sidewalk
  [[-1.6, 1.7, 1.7], "#ffc27a", 5, 4.5], // inside the kiosco
  [[1.2, 3.05, 3.3], "#ffc06a", 4.5, 5.5], // the string lights, by the door
  [[2.9, 3.0, 3.4], "#ffbf70", 4, 5.5], // the string lights, by the window
  [[3.95, 2.7, 5.6], "#ffc47e", 5, 6], // under the mango tree
  [[-5.6, 3.2, 0.1], "#ffb878", 5, 6], // on the mural
];
const lin = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
export const lampCode =
  light.lamps < 0.01
    ? ""
    : "\n" +
      LAMPS.map(([p, c, power, reach]) => {
        const rgb = hex(c).map((v) => (lin(v / 255) * power * light.lamps) / Math.PI);
        return `  lampSum += lamp( ${glVec(p)}, ${glVec(rgb)}, ${glNum(reach)}, lampN );`;
      }).join("\n");
