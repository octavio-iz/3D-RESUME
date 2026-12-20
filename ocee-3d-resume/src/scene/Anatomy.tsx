// Shared anatomy for the two people: tapered limbs (lathed from a real arm /
// leg outline instead of plain capsules), and hands with jointed fingers
// and a thumb, posed by per-finger curl. Built finely segmented so they
// read smooth up close.
import { useMemo } from "react";
import * as THREE from "three";
import { LITE } from "../lite";
import { cached } from "./Primitives";
import type { V3 } from "./palette";

const UP = new THREE.Vector3(0, 1, 0);

// [radius, t] pairs along a unit-length limb (t = 0 at the root, 1 at the
// tip). Ends are rounded off so joints blend into each other.
export type LimbProfile = [number, number][];

export const PROFILES = {
  // upper arm: deltoid/bicep fullness, narrowing to the elbow
  upperArmM: [[0.046, 0], [0.05, 0.18], [0.047, 0.45], [0.04, 0.8], [0.037, 1]] as LimbProfile,
  // forearm: full just below the elbow, slim wrist
  forearmM: [[0.037, 0], [0.042, 0.2], [0.038, 0.5], [0.029, 0.85], [0.026, 1]] as LimbProfile,
  upperArmF: [[0.036, 0], [0.038, 0.2], [0.034, 0.55], [0.029, 1]] as LimbProfile,
  forearmF: [[0.029, 0], [0.032, 0.2], [0.027, 0.6], [0.021, 1]] as LimbProfile,
  thighF: [[0.066, 0], [0.065, 0.35], [0.055, 0.8], [0.047, 1]] as LimbProfile,
  // calf: knee, calf bulge high up, slim ankle
  shinF: [[0.04, 0], [0.046, 0.22], [0.041, 0.45], [0.028, 0.8], [0.023, 1]] as LimbProfile,
};

export function limbGeometry(key: string, prof: LimbProfile) {
  return cached(`limb-${key}`, () => {
    const r0 = prof[0][0], r1 = prof[prof.length - 1][0];
    const pts: THREE.Vector2[] = [];
    // rounded cap at the root
    for (let i = 0; i <= 8; i++) {
      const a = -Math.PI / 2 + (i / 8) * (Math.PI / 2);
      pts.push(new THREE.Vector2(Math.cos(a) * r0, Math.sin(a) * r0 * 0.9));
    }
    const curve = new THREE.SplineCurve(prof.map(([r, t]) => new THREE.Vector2(r, t)));
    curve.getPoints(40).slice(1, -1).forEach((p) => pts.push(p));
    // rounded cap at the tip
    for (let i = 0; i <= 8; i++) {
      const a = (i / 8) * (Math.PI / 2);
      pts.push(new THREE.Vector2(Math.max(Math.cos(a) * r1, 0.0004), 1 + Math.sin(a) * r1 * 0.9));
    }
    const g = new THREE.LatheGeometry(pts, 40);
    g.computeVertexNormals();
    return g;
  });
}

// Put a unit limb mesh from a to b (scaled along its length only).
const tmp = new THREE.Vector3();
export function placeLimb(m: THREE.Object3D | null, a: THREE.Vector3, b: THREE.Vector3) {
  if (!m) return;
  m.position.copy(a);
  tmp.copy(b).sub(a);
  const len = tmp.length();
  m.quaternion.setFromUnitVectors(UP, tmp.normalize());
  m.scale.set(1, len, 1);
}

export function TaperedLimb({ a, b, k, prof, material }: { a: V3; b: V3; k: string; prof: LimbProfile; material: THREE.Material }) {
  const geo = limbGeometry(k, prof);
  const { pos, quat, len } = useMemo(() => {
    const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b);
    const d = vb.clone().sub(va);
    return { pos: va, quat: new THREE.Quaternion().setFromUnitVectors(UP, d.clone().normalize()), len: d.length() };
  }, [a, b]);
  return <mesh position={pos} quaternion={quat} scale={[1, len, 1]} geometry={geo} material={material} castShadow />;
}

// ── Hand ──────────────────────────────────────────────────────────────
// Local frame: wrist at the origin, fingers along +y, palm facing +z.
// `sd` is the body side (+1 = the person's left, at +x when facing +z);
// the thumb sits toward the body's midline.
// curl = [index, middle, ring, pinky] bend per joint (radians), thumb = how
// far the thumb swings out from the palm (0 tucked … 1 fully out).
const phal = (r: number) =>
  cached(`phalanx-${r}`, () => {
    const g = new THREE.CapsuleGeometry(r, 1, LITE ? 4 : 8, LITE ? 10 : 20);
    g.translate(0, 0.5, 0); // root at the origin, length 1 (+caps)
    return g;
  });

type Finger = { x: number; len: [number, number, number]; r: number; base: number };
function fingersFor(scale: number): Finger[] {
  const s = scale;
  return [
    { x: 0.024 * s, len: [0.032 * s, 0.02 * s, 0.016 * s], r: 0.0085 * s, base: 0.078 * s },
    { x: 0.008 * s, len: [0.036 * s, 0.022 * s, 0.017 * s], r: 0.0088 * s, base: 0.081 * s },
    { x: -0.008 * s, len: [0.033 * s, 0.021 * s, 0.016 * s], r: 0.0083 * s, base: 0.079 * s },
    { x: -0.023 * s, len: [0.026 * s, 0.016 * s, 0.014 * s], r: 0.0074 * s, base: 0.072 * s },
  ];
}

function Digit({ f, curl, splay, material }: { f: Finger; curl: number; splay: number; material: THREE.Material }) {
  const g = phal(f.r);
  // three phalanges, each bent toward the palm (+z) by `curl`
  return (
    <group position={[f.x, f.base, 0]} rotation={[curl * 0.8, 0, splay]}>
      <mesh geometry={g} scale={[1, f.len[0], 1]} material={material} />
      <group position={[0, f.len[0], 0]} rotation={[curl, 0, 0]}>
        <mesh geometry={g} scale={[0.95, f.len[1], 0.95]} material={material} />
        <group position={[0, f.len[1], 0]} rotation={[curl * 0.8, 0, 0]}>
          <mesh geometry={g} scale={[0.9, f.len[2], 0.9]} material={material} />
        </group>
      </group>
    </group>
  );
}

export function Hand({
  sd,
  curl = [0.2, 0.2, 0.2, 0.2],
  thumb = 0.3,
  splay = [0, 0, 0, 0],
  scale = 1,
  material,
}: {
  sd: number;
  curl?: [number, number, number, number];
  thumb?: number;
  splay?: [number, number, number, number];
  scale?: number;
  material: THREE.Material;
}) {
  const fingers = fingersFor(scale);
  // mirror the hand for the other side: index toward the midline (−sd·x)
  const mx = -sd;
  const palm = cached(`palm-${scale}`, () => {
    // rounded, slightly cupped palm block
    const g = LITE ? new THREE.SphereGeometry(1, 20, 14) : new THREE.SphereGeometry(1, 40, 28);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      // squarer outline, flat back, gentle cup on the palm side
      const sq = 1 + 0.18 * (1 - Math.abs(y)) * (1 - Math.abs(x));
      p.setXYZ(i, x * 0.034 * scale * sq, (y * 0.042 + 0.04) * scale, z * (z > 0 ? 0.012 : 0.016) * scale - 0.002 * scale * (1 - x * x));
    }
    g.computeVertexNormals();
    return g;
  });
  const tg = phal(0.0098 * scale);
  return (
    <group scale={[mx, 1, 1]}>
      <mesh geometry={palm} material={material} castShadow />
      {fingers.map((f, i) => (
        <Digit key={i} f={f} curl={curl[i]} splay={splay[i]} material={material} />
      ))}
      {/* thumb: from the heel of the palm, swinging out toward the index side */}
      <group position={[0.026 * scale, 0.022 * scale, 0.006 * scale]} rotation={[0.35, -0.5, -0.5 - thumb * 0.9]}>
        <mesh geometry={tg} scale={[1.08, 0.03 * scale, 1.08]} material={material} />
        <group position={[0, 0.03 * scale, 0]} rotation={[0.25 * (1 - thumb), 0, 0.15]}>
          <mesh geometry={tg} scale={[1, 0.022 * scale, 1]} material={material} />
        </group>
      </group>
    </group>
  );
}
