import { useMemo } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { cached, cachedMat } from "./Primitives";
import type { V3 } from "./palette";

// A bird-of-paradise in a terracotta pot, for the studio floor. Every leaf is
// a real blade on its own stem, and every stem starts in the soil, so nothing
// floats. The blades are thin closed shapes (a top and an underside), so they
// share one draw with the rest of the house and get the same ink outline.

const POT_H = 0.36;
const SOIL_Y = POT_H - 0.035;

// Pot outline from the floor up, over the rim and down inside: [radius, height].
const POT: [number, number][] = [
  [0, 0.018], [0.112, 0.018], [0.118, 0.026], [0.152, 0.285], [0.17, 0.288],
  [0.174, 0.296], [0.176, 0.35], [0.17, POT_H], [0.156, POT_H], [0.15, 0.35], [0.146, 0.3],
];
const SAUCER: [number, number][] = [
  [0, 0], [0.145, 0], [0.165, 0.028], [0.155, 0.03], [0.14, 0.018], [0, 0.018],
];
const lathe = (key: string, pts: [number, number][]) =>
  cached(key, () => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), 32));

const TONES = ["#2c7e54", "#379a68", "#4fc489"] as const; // back, middle, new growth
const RIB = "#a5dfa6";
const STEM = "#4c9a5c";

type Leaf = {
  /** where the leaf meets its stem, from the middle of the soil */
  to: V3;
  /** which way the blade heads as it leaves the stem */
  dir: V3;
  len: number;
  wid: number;
  /** how far the tip bends down, in radians */
  droop: number;
  tone: 0 | 1 | 2;
};
// Tall ones behind, shorter ones leaning out in front, one young upright leaf.
const LEAVES: Leaf[] = [
  { to: [-0.06, 0.56, -0.08], dir: [-0.25, 1, -0.05], len: 0.46, wid: 0.17, droop: 0.5, tone: 0 },
  { to: [0.09, 0.62, -0.07], dir: [0.35, 1, -0.05], len: 0.48, wid: 0.18, droop: 0.7, tone: 0 },
  { to: [-0.12, 0.38, 0.0], dir: [-0.7, 1, 0.1], len: 0.36, wid: 0.15, droop: 1.0, tone: 1 },
  { to: [0.17, 0.42, 0.0], dir: [0.85, 0.9, 0.1], len: 0.4, wid: 0.16, droop: 1.1, tone: 1 },
  { to: [0.02, 0.44, 0.05], dir: [0.05, 1, 0.2], len: 0.38, wid: 0.15, droop: 0.6, tone: 2 },
  { to: [-0.09, 0.22, 0.08], dir: [-0.75, 0.8, 0.45], len: 0.29, wid: 0.13, droop: 1.1, tone: 2 },
  { to: [0.13, 0.24, 0.09], dir: [0.8, 0.75, 0.4], len: 0.31, wid: 0.13, droop: 1.2, tone: 0 },
];

const ALONG = 12;
const ACROSS = 6;

// The blade's centre line, and the frame it is built on at each step.
function spine({ to, dir, len, droop }: Leaf) {
  const t = new THREE.Vector3(...dir).normalize();
  // turned partly toward the doorway, so the blades are seen face on
  const face = new THREE.Vector3(0, 0.45, 1);
  // bend toward the ground on the side the leaf leans to
  const axis = new THREE.Vector3(t.z, 0, -t.x).normalize();
  const at = new THREE.Vector3(...to);
  const steps = [];
  for (let i = 0; i <= ALONG; i++) {
    const side = new THREE.Vector3().crossVectors(t, face).normalize();
    steps.push({ at: at.clone(), side, up: new THREE.Vector3().crossVectors(side, t).normalize() });
    t.applyAxisAngle(axis, droop / ALONG);
    at.addScaledVector(t, len / ALONG);
  }
  return steps;
}

// Half-width along the blade: round near the stem, long taper to a point.
const outline = (u: number) => Math.pow(Math.sin(Math.PI * Math.pow(u, 0.72)), 0.8);

// One face of a blade; `back` is the underside. The halves fold up a little
// from the midrib and the edge ripples softly.
function bladeFace(l: Leaf, back: boolean) {
  const pos: number[] = [];
  const idx: number[] = [];
  spine(l).forEach(({ at, side, up }, i) => {
    const u = i / ALONG;
    const w = i === 0 || i === ALONG ? 0 : (outline(u) * l.wid) / 2;
    for (let j = 0; j <= ACROSS; j++) {
      const v = (j / ACROSS) * 2 - 1;
      const lift = w * 0.3 * Math.abs(v) + Math.sin(u * 13 + v * 2) * 0.004 * Math.abs(v);
      const thick = back ? -0.005 * (1 - v * v) : 0;
      const p = at.clone().addScaledVector(side, w * v).addScaledVector(up, lift + thick);
      pos.push(p.x, p.y, p.z);
      if (i < ALONG && j < ACROSS) {
        const a = i * (ACROSS + 1) + j, b = a + 1, c = a + ACROSS + 1, d = c + 1;
        idx.push(...(back ? [a, c, b, b, c, d] : [a, b, c, b, d, c]));
      }
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  // unused, but pieces with and without uvs can't be merged into one draw
  g.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

const tube = (pts: THREE.Vector3[], r: number, steps: number): THREE.BufferGeometry =>
  new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), steps, r, 6);

// The stem leaves the soil near the middle and runs into the blade, with no
// break between the two.
function stem(l: Leaf) {
  const end = new THREE.Vector3(...l.to);
  const d = new THREE.Vector3(...l.dir).normalize();
  const foot = new THREE.Vector3(l.to[0] * 0.3, -0.02, l.to[2] * 0.3);
  const bend = end.clone().addScaledVector(d, -end.y * 0.4);
  return tube([foot, bend, end, end.clone().addScaledVector(d, 0.02)], 0.0085, 10);
}

// The midrib is drawn as a pale stripe on the blade: it takes the blade's own
// facing, so the ink doesn't trace its sides. They are about a pixel wide, and
// their ink came out as dashes crawling along the leaf.
const rib = (l: Leaf) => {
  const line = spine(l).slice(0, ALONG - 1);
  const g = tube(line.map(({ at, up }) => at.clone().addScaledVector(up, 0.001)), 0.0032, ALONG);
  const n = g.attributes.normal;
  for (let k = 0; k < n.count; k++) {
    const { up } = line[Math.round((Math.floor(k / 7) / ALONG) * (line.length - 1))];
    n.setXYZ(k, up.x, up.y, up.z);
  }
  return g;
};

const plant = (key: string, make: () => THREE.BufferGeometry[]) => cached(`plant-${key}`, () => mergeGeometries(make())!);

const leafMat = (c: string) => cachedMat(c, 0.7, 0, false, "leaf");

export function PottedPlant({ p, ry = 0 }: { p: V3; ry?: number }) {
  const parts = useMemo(
    () => [
      ...TONES.map((c, k) => ({
        c,
        cast: true,
        g: plant(`leaves${k}`, () =>
          LEAVES.filter((l) => l.tone === k).flatMap((l) => [bladeFace(l, false), bladeFace(l, true)]),
        ),
      })),
      { c: STEM, cast: true, g: plant("stems", () => LEAVES.map(stem)) },
      { c: RIB, cast: false, g: plant("ribs", () => LEAVES.map(rib)) },
    ],
    [],
  );
  return (
    <group position={p} rotation={[0, ry, 0]}>
      <mesh geometry={lathe("plant-pot", POT)} material={cachedMat("#f48262", 0.85)} castShadow receiveShadow />
      <mesh geometry={lathe("plant-saucer", SAUCER)} material={cachedMat("#f48262", 0.85)} receiveShadow />
      <mesh position={[0, SOIL_Y, 0]} rotation={[-Math.PI / 2, 0, 0]} material={cachedMat("#5a3b2a", 1)} receiveShadow>
        <circleGeometry args={[0.15, 28]} />
      </mesh>
      <group position={[0, SOIL_Y, 0]}>
        {parts.map(({ c, g, cast }) => (
          <mesh key={c} geometry={g} material={leafMat(c)} castShadow={cast} receiveShadow />
        ))}
      </group>
    </group>
  );
}
