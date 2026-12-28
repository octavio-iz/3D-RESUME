import { useMemo } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { LITE } from "../lite";
import { cached, cachedMat } from "./Primitives";
import { FRONT, H, W } from "./palette";

// One climbing plant (Ocee, Dec 27: the separate leaf clumps on the left column
// and along the top looked disjointed). It grows out of the planter at the
// corner, climbs the column, turns at the cornice and runs along the top edge
// in one unbroken stem. Every leaf is a real blade on its own short stalk, and
// every hanging shoot starts on that stem. World coordinates.
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const L = -W / 2;
const CLIMB = new THREE.CatmullRomCurve3([
  V(L + 0.24, 0.5, FRONT + 0.36), // in the planter's soil
  V(L + 0.2, 0.82, FRONT + 0.18),
  V(L + 0.28, 1.15, FRONT + 0.15),
  V(L + 0.41, 1.42, FRONT + 0.07), // beside the speaker, on the wall
  V(L + 0.42, 1.85, FRONT + 0.05),
  V(L + 0.36, 2.2, FRONT + 0.13), // back onto the column
  V(L + 0.25, 2.44, FRONT + 0.2),
  V(L + 0.23, 2.56, FRONT + 0.37), // round the little ledge
  V(L + 0.21, 2.7, FRONT + 0.22),
  V(L + 0.13, 2.95, FRONT + 0.15),
  V(L + 0.2, 3.2, FRONT + 0.16),
  V(L + 0.16, H + 0.02, FRONT + 0.28),
  V(L + 0.3, H + 0.1, FRONT + 0.25),
]);
const ridgeY = (x: number) => H + 0.095 + Math.sin(x * 2.3) * 0.022;
const RIDGE = new THREE.CatmullRomCurve3(
  Array.from({ length: 15 }, (_, i) => {
    const x = L + 0.3 + (i / 14) * (W - 0.45);
    return V(x, i ? ridgeY(x) : H + 0.1, FRONT + 0.25);
  }),
);
// hanging shoots: where along the top, and how long. None over the solar
// panels above the sign, which need their sun.
const SHOOTS: [number, number][] = [
  [-3.12, 0.3], [-0.22, 0.36], [0.02, 0.2], [0.42, 0.28], [1.98, 0.3], [2.24, 0.18], [2.72, 0.24], [3.2, 0.42], [3.36, 0.26],
];

function build() {
  let seed = 41;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const wood: THREE.BufferGeometry[] = [], leaves: THREE.BufferGeometry[][] = [[], [], []];
  const tube = (c: THREE.Curve<THREE.Vector3>, steps: number, r: number, into = wood) =>
    into.push(new THREE.TubeGeometry(c, LITE ? Math.ceil(steps / 2) : steps, r, LITE ? 5 : 7));

  // A pointed oval blade with a fold down the middle, arching over at the tip.
  const ALONG = LITE ? 4 : 6;
  function leaf(at: THREE.Vector3, dir: THREE.Vector3, len: number, tone: number) {
    const t = dir.clone().normalize();
    const face = V((rnd() - 0.5) * 1.1, 0.2 + rnd() * 0.5, 1).normalize();
    const side = V(0, 0, 0).crossVectors(t, face).normalize();
    const stalk = at.clone().addScaledVector(t, len * 0.28).add(V(0, 0, 0.02));
    tube(new THREE.CatmullRomCurve3([at, stalk.clone().addScaledVector(t, len * 0.1)]), 2, 0.0025, leaves[0]); // a green stalk
    const p = stalk.clone(), pos: number[] = [], idx: number[] = [];
    for (let i = 0; i <= ALONG; i++) {
      const u = i / ALONG, up = V(0, 0, 0).crossVectors(side, t).normalize();
      const w = Math.pow(Math.sin(Math.PI * Math.pow(u, 0.62)), 0.85) * len * 0.33 * (i && i < ALONG ? 1 : 0);
      // top, then underside, so it has a front and a back
      for (const under of [0, 1])
        for (const s of [-1, 0, 1]) {
          const q = p.clone().addScaledVector(side, w * s).addScaledVector(up, Math.abs(s) * w * 0.28 - (under && s === 0 ? 0.004 : 0));
          pos.push(q.x, q.y, q.z);
        }
      if (i < ALONG)
        for (const j of [0, 1]) {
          const a = i * 6 + j, b = a + 1, c = a + 6, d = c + 1;
          idx.push(a, b, c, b, d, c, a + 3, c + 3, b + 3, b + 3, c + 3, d + 3);
        }
      t.applyAxisAngle(side, -0.75 / ALONG);
      p.addScaledVector(t, len / ALONG);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    // unused, but pieces with and without uvs can't be merged into one draw
    g.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    leaves[tone].push(g);
  }
  // Leaves down both sides of a stem, alternating, smaller toward its tip.
  function dress(c: THREE.Curve<THREE.Vector3>, gap: number, big: number, small: number, from = 0, full: (p: THREE.Vector3) => number = () => 1) {
    const len = c.getLength();
    let k = 0;
    for (let d = from; d < len; k++) {
      const u = d / len, p = c.getPointAt(u), t = c.getTangentAt(u), much = full(p);
      const out = V(-t.y, t.x, 0).normalize().multiplyScalar(k % 2 ? 1 : -1);
      const dir = out.addScaledVector(t, 0.35 + rnd() * 0.6).add(V((rnd() - 0.5) * 0.9, -0.25 - rnd() * 0.45, 0.2 + rnd() * 0.5));
      // every fourth one grows toward the street, over the stem
      if (k % 4 === 3) dir.multiplyScalar(0.25).add(V(0, -0.8, 0.7)), p.add(V(0, 0, 0.03));
      leaf(p, dir, (big + (small - big) * u) * (0.6 + rnd() * 0.75), rnd() < 0.3 ? 0 : rnd() < 0.7 ? 1 : 2);
      d += (gap * (0.4 + rnd() * 1.2)) / much;
    }
  }

  tube(CLIMB, 90, 0.017);
  // a thinner stem winding round the first one, as old climbers do
  tube(
    new THREE.CatmullRomCurve3(
      Array.from({ length: 34 }, (_, i) => {
        const p = CLIMB.getPointAt(i / 33), a = i * 0.85;
        return p.add(V(Math.cos(a) * 0.024, 0, Math.sin(a) * 0.016 + 0.004));
      }),
    ),
    110,
    0.009,
  );
  tube(RIDGE, 90, 0.011);
  dress(CLIMB, 0.024, 0.145, 0.125, 0.24);
  dress(RIDGE, 0.028, 0.125, 0.085, 0, (p) => (p.x < -2.9 ? 1.1 : p.x < -0.4 ? 0.62 : 0.9));
  SHOOTS.forEach(([x, drop]) => {
    const z = FRONT + 0.27;
    const c = new THREE.CatmullRomCurve3([
      V(x, ridgeY(x), FRONT + 0.25),
      V(x + 0.03, ridgeY(x) - drop * 0.25, z + 0.05),
      V(x + 0.01, ridgeY(x) - drop * 0.65, z + 0.04),
      V(x + 0.05, ridgeY(x) - drop, z + 0.03),
    ]);
    tube(c, 12, 0.005);
    dress(c, 0.036, 0.095, 0.05, 0.03);
  });
  return [wood, ...leaves].map((g) => mergeGeometries(g)!);
}

const PARTS = ["#6b4f3a", "#2c7e54", "#379a68", "#4fc489"];

export function KioscoVine() {
  const parts = useMemo(() => {
    let made: THREE.BufferGeometry[] | undefined;
    return PARTS.map((c, i) => ({ c, g: cached(`kiosco-vine${i}`, () => (made ??= build())[i]) }));
  }, []);
  return (
    <group>
      {parts.map(({ c, g }) => (
        <mesh key={c} geometry={g} material={cachedMat(c, 0.75, 0, false, "leaf")} castShadow receiveShadow />
      ))}
    </group>
  );
}
