// The light of the visit (Ocee, Dec 27): it follows the time in Miami, for
// everyone. index.html works out which of the three it is before anything is
// drawn, from the clock and where the sun is over Miami, and leaves the answer
// in window.daylight. The light is set once, when the page opens, so all of it
// is baked into the materials and shaders and costs nothing per frame.
//   dawn   pale and misty, sun from the right: first light to an hour after sunrise
//   day    late sun, from the front left, until sunset
//   night  moon and stars, the kiosco's own lamps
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
  soft: number; // how gradual those steps are: 0 crisp cel shading, 1 a smooth falloff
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
  lamps: number; // the kiosco's night lamps: 0 off, 1 on
  rooms: number; // the small lights in the rooms, which are on by day too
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
  soft: 0, steps: [0.12, 0.46, 0.9], tones: [0.41, 0.41, 0], unlit: [0.14, 0.32], grit: 0.8,
  ink: 0.8, inkColor: "#271d3a", grade: 0.85,
  tint: ["#ffd9b0", "#f3c9d8", "#7fc9cc"], tintAmount: 0.2,
  bloomFrom: 0.9, bloomSoft: 0.2, bloom: 0.4, vignette: [0.2, 0.25],
  tiles: ["#d9b9a4", "#e8d6bf"], water: "#2f6e68", lamps: 0, rooms: 1, glow: 1, stars: 0, sweep: 1,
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
// Where the crescent moon sits in the night sky (lower on tall screens so it
// stays inside the opening frame); NIGHT.sun uses the exact same direction so
// moonlight and night shadows come directly from the moon.
const TALL = typeof window !== "undefined" && window.innerWidth < window.innerHeight;
export const MOON_DIR: RGB = TALL ? [0.769, 0.27, -0.555] : [0.825, 0.4, -0.565];
const moonLen = Math.hypot(...MOON_DIR);
const NIGHT: Light = {
  ...DAY,
  sun: MOON_DIR.map((v) => (v / moonLen) * 19) as RGB, sunColor: "#8fa6ff", sunPower: 0.55,
  sky2: ["#4a5cc0", "#3a2a66"], hemi: 0.34, back: "#6a7cff", backPower: 0.25,
  fog: "#2b2f6c", fogNear: 16, fogFar: 60, env: 0.13, probe: 0.12, exposure: 1,
  bands: ["#4a4488", "#565098", "#3f4088", "#2a2f72", "#1a1f56", "#10133f"],
  cloud: ["#5a58a8", "#35357c", "#0c0c2a"], cirrus: [0.45, 0.45, 0.75], cirrusAmount: 0.35,
  cast: [0.07, 0.07, 0.24], cool: [0.72, 0.8, 1.3],
  // a faint first step for the moon, then the lamps, falling off softly
  soft: 0.85, steps: [0.03, 0.2, 0.75], tones: [0.1, 0.2, 0.3], unlit: [0.05, 0.1], grit: 0.4,
  ink: 0.75, inkColor: "#0b0920", grade: 0.25,
  tint: ["#7a80c0", "#8a80c8", "#5a90b0"], tintAmount: 0.15,
  bloomFrom: 0.8, bloomSoft: 0.3, bloom: 0.7, vignette: [0.18, 0.55],
  tiles: ["#8fa0b8", "#d8cdd0"], water: "#0f2142", lamps: 1, rooms: 0.4, glow: 1.25, stars: 1, sweep: 0,
};
const LIGHTS = { day: DAY, dawn: DAWN, night: NIGHT };

declare global {
  interface Window {
    daylight?: keyof typeof LIGHTS; // set by the first script in index.html
  }
}

export const light = LIGHTS[window.daylight ?? "day"] ?? DAY;

const hex = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
// the same values as shader text
export const glNum = (n: number) => n.toFixed(4);
export const glVec = (v: number[]) => `vec${v.length}( ${v.map(glNum).join(", ")} )`;
export const glHex = (c: string) => glVec(hex(c).map((v) => v / 255));

// The kiosco's lamps after dark. Each one is a lamp you can see (NightLamps in
// NightGlow.tsx, the string lights, the desk lamp) and shines the way that lamp
// would. They are worked out in the surface shader (surface.ts) instead of as
// lights of the scene: as many real lights would cost every surface a full
// shiny-light sum each, and a second set of shaders.
type Lamp = {
  at: RGB;
  color: string;
  power: number;
  reach: number; // metres
  aim?: RGB; // a shade: which way it points...
  cone?: [number, number]; // ...and how wide, in degrees: full light, then none
  long?: number; // a strip along the wall: half its length
  window?: boolean; // indoors: reaches the street only through the kiosco's window
};
// under the solar panels over the sign, and the shades over the mural
export const BAR: RGB = [-1.6, 3.225, 3.2];
export const SHADES: RGB[] = [-1.6, 0, 1.6].map((z) => [-4.12, 3.46, z]);
// Far enough back that its cord goes up into the leaves from every camera stop
// (Ocee, Dec 27: it looked hung from mid air).
export const LANTERN: RGB = [4.56, 1.98, 4.81];
// two small ones tucked behind the clipped-up tees, turned toward the
// counter; any lower and the left one covers Ocee's head in the opening view
export const COUNTER: { at: RGB; aim: RGB }[] = [
  { at: [-2.6, 1.98, 2.42], aim: [0.78, -0.46, -0.42] },
  { at: [-0.6, 1.98, 2.42], aim: [-0.86, -0.4, -0.32] },
];
const STREET: Lamp[] = [
  { at: BAR, color: "#ffc27e", power: 8, reach: 7.5, aim: [0, -1, 0.05], cone: [45, 90], long: 1 },
  { at: [-1.6, 2.2, 1.75], color: "#ffcb8c", power: 6, reach: 6, window: true }, // the kiosco's ceiling lamp
  ...COUNTER.map((l): Lamp => ({ ...l, color: "#ffcf98", power: 6.5, reach: 3, cone: [30, 75] })),
  { at: [1.1, 3.1, 3.05], color: "#ffbd6a", power: 1.7, reach: 4.5 }, // the string lights
  { at: [2.7, 3.1, 3.05], color: "#ffbd6a", power: 1.7, reach: 4.5 },
  // in the mango tree. It hangs right over the reader, so its light is worked out
  // from a little in front of her: that way it falls on her face and book.
  { at: [LANTERN[0], LANTERN[1] - 0.3, LANTERN[2] + 0.55], color: "#ffbe74", power: 4.4, reach: 4.5 },
];
const MURAL: Lamp[] = SHADES.map((at): Lamp => ({ at, color: "#ffcf98", power: 5, reach: 5, aim: [0.3, -1, 0], cone: [20, 52] }));
const STUDIO: Lamp[] = [{ at: [1.4, 1.08, -0.3], color: "#ffc27a", power: 0.5, reach: 2.6 }]; // the desk lamp
const lin = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const cosd = (d: number) => glNum(Math.cos((d * Math.PI) / 180));
const sum = (lamps: Lamp[]) =>
  lamps
    .map(({ at, color, power, reach, aim, cone, long, window: win }) => {
      const from = long ? `vec3( clamp( vSWPos.x, ${glNum(at[0] - long)}, ${glNum(at[0] + long)} ), ${glNum(at[1])}, ${glNum(at[2])} )` : glVec(at);
      const rgb = hex(color).map((v) => (lin(v / 255) * power * light.lamps) / Math.PI);
      const size = aim ? Math.hypot(...aim) : 1;
      const shade = aim && cone ? ` * shade( ${from}, ${glVec(aim.map((v) => v / size))}, ${cosd(cone[1])}, ${cosd(cone[0])} )` : "";
      return `  lampSum += lamp( ${from}, ${glVec(rgb)}, ${glNum(reach)}, lampN )${shade}${win ? ` * throughWindow( ${glVec(at)} )` : ""};`;
    })
    .join("\n");
export const lampCode =
  light.lamps < 0.01
    ? ""
    : `
  if ( inStudio( vSWPos ) ) {
${sum(STUDIO)}
  } else {
${sum(STREET)}
    if ( vSWPos.x < -3.4 ) {
${sum(MURAL)}
    }
  }`;
