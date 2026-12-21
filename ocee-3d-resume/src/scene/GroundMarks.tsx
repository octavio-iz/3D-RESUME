import { useMemo } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { V3 } from "./palette";

// Moebius ground marks (Ocee, Dec 21): just a few short inked squiggles and
// little pebbles on the sand around the kiosco, spaced well apart and off the
// sidewalk and paths, so the ground doesn't read as flat. The squiggles are
// thin flat ink strokes; the pebbles are pale stones the ink pass outlines.
const MARKS: { at: V3; turn: number; len: number }[] = [
  { at: [-4.25, 0, 1.5], turn: 0.4, len: 0.5 },
  { at: [4.5, 0, -0.6], turn: 2.1, len: 0.45 },
  { at: [5.6, 0, 1.6], turn: 1.2, len: 0.35 },
  { at: [-1.8, 0, -3.3], turn: 2.8, len: 0.55 },
  { at: [2.6, 0, -3.5], turn: 0.9, len: 0.4 },
];
const PEBBLES: { at: V3; s: number }[] = [
  { at: [-4.05, 0, 1.62], s: 0.05 },
  { at: [4.68, 0, -0.5], s: 0.04 },
  { at: [4.6, 0, -0.75], s: 0.03 },
  { at: [-1.6, 0, -3.18], s: 0.055 },
  { at: [2.78, 0, -3.42], s: 0.035 },
];

export function GroundMarks() {
  const ink = useMemo(() => new THREE.MeshBasicMaterial({ color: "#3a2d4d", transparent: true, opacity: 0.7 }), []);
  const stone = useMemo(() => new THREE.MeshStandardMaterial({ color: "#d9ccb2", roughness: 1 }), []);
  // all five strokes in one see-through mesh, so they cost one draw call
  const strokes = useMemo(
    () =>
      mergeGeometries(MARKS.map(({ at, turn, len }, k) => {
        // a short wavy stroke, like a pen flicked across the ground
        const pts = Array.from({ length: 6 }, (_, i) => {
          const u = i / 5;
          return new THREE.Vector3((u - 0.5) * len, 0, Math.sin(u * Math.PI * 2.2 + k) * len * 0.09);
        });
        const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.006, 4, false);
        geo.scale(1, 0.3, 1);
        geo.rotateY(turn);
        geo.translate(at[0], 0.012, at[2]);
        return geo;
      })),
    [],
  );
  return (
    <group>
      <mesh geometry={strokes} material={ink} />
      {PEBBLES.map(({ at, s }, i) => (
        <mesh key={`p${i}`} material={stone} position={[at[0], s * 0.3, at[2]]} scale={[s, s * 0.5, s * 0.8]} rotation={[0, i * 1.3, 0]}>
          <sphereGeometry args={[1, 10, 6]} />
        </mesh>
      ))}
    </group>
  );
}
