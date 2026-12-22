import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { sheet, type P3 } from "./deuxChevaux";

// The 2CV's show wheels (Ocee, Dec 22: "bigger like a donk wheel", as thin as
// before, with Forgiato-type rims): a very tall forged rim in a slim tyre, with
// a stepped, bolted lip and forked spokes that twist and dish in to the hub.
export const WHEEL_R = 0.4;
const RIM = 0.352;
const SPOKES = 8;

const bare = (g: THREE.BufferGeometry) => {
  g.deleteAttribute("uv");
  return g;
};
// a profile of [radius, out] spun round the axle, which points along +z
const spun = (profile: [number, number][], seg = 48) =>
  bare(new THREE.LatheGeometry(profile.map(([r, z]) => new THREE.Vector2(r, z)), seg)).rotateX(Math.PI / 2);

// One arm of a forked spoke, with a ridge down its middle.
function arm(turn: number, fork: number, lean: number) {
  const n = 6;
  const grid: P3[][] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const r = 0.05 + (RIM - 0.028 - 0.05) * t;
    const mid = turn + lean * 0.55 * Math.pow(t, 1.4) + fork * 0.14 * THREE.MathUtils.smoothstep(t, 0.2, 1);
    const half = 0.021 - 0.006 * t;
    const face = 0.006 + 0.036 * t * t; // dished: deep at the hub, proud at the lip
    grid.push(
      ([[-half, face - 0.03], [-half, face - 0.004], [0, face + 0.004], [half, face - 0.004], [half, face - 0.03]] as const).map(([w, z]): P3 => [
        Math.cos(mid) * r - Math.sin(mid) * w,
        Math.sin(mid) * r + Math.cos(mid) * w,
        z,
      ]),
    );
  }
  return sheet(grid);
}

/** The parts of one wheel facing +z. `lean` (1 or -1) is the way the spokes
 *  twist, so both sides of the car sweep the same way as they roll. */
export function donkWheel(lean: number) {
  const spokes = Array.from({ length: SPOKES }, (_, i) => [-1, 1].map((f) => arm((i / SPOKES) * Math.PI * 2, f, lean))).flat();
  const bolts = Array.from({ length: 24 }, (_, i) => {
    const a = ((i + 0.5) / 24) * Math.PI * 2;
    return bare(new THREE.CircleGeometry(0.0055, 6)).translate(Math.cos(a) * 0.332, Math.sin(a) * 0.332, 0.051);
  });
  const lip = spun([[RIM + 0.004, 0.045], [RIM + 0.002, 0.06], [0.344, 0.06], [0.342, 0.048], [0.322, 0.046], [0.318, 0.03], [0.3, -0.02]]);
  return {
    tyre: new THREE.TorusGeometry(WHEEL_R - 0.027, 0.027, 9, 40).scale(1, 1, 2.3),
    metal: mergeGeometries([lip, ...spokes]),
    // painted to match the car: a pinstripe ring inside the lip, its bolts and
    // the centre cap
    paint: mergeGeometries([
      ...bolts,
      spun([[0.3165, 0.0335], [0.302, 0.0]]),
      spun([[0.056, -0.01], [0.054, 0.016], [0.04, 0.026], [0.0001, 0.03]], 24),
    ]),
    // barrel and brake disc in the dark behind the spokes
    dark: mergeGeometries([spun([[RIM, 0.045], [RIM, -0.055], [0.3, -0.06], [0.0001, -0.06]], 32), spun([[0.31, -0.028], [0.0001, -0.028]], 32)]),
  };
}
