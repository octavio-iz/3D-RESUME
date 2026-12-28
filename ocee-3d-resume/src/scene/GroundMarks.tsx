import * as THREE from "three";
import type { V3 } from "./palette";

// A few strange Moebius desert rocks on the ground round the kiosco (Ocee,
// Dec 21; they replace the ink squiggles, pebbles and the pale painted disc,
// which read as glitches on the paving). Faceted, flat-shaded and pastel so
// the ink pass outlines them: a stacked hoodoo and a small one. (The
// mushroom rock and ring stone by the mango tree came out on Dec 21.)
const LILAC = "#c7b3dd";
const PEACH = "#f6c3a0";
const OCHRE = "#e9c48c";
const TERRA = "#b8694c";

const stone = new THREE.IcosahedronGeometry(1, 1);

function Rock({ p, s, c, r = [0, 0, 0] }: { p: V3; s: V3; c: string; r?: V3 }) {
  return (
    <mesh geometry={stone} position={p} scale={s} rotation={r} castShadow receiveShadow>
      <meshStandardMaterial color={c} roughness={0.95} flatShading />
    </mesh>
  );
}

function Hoodoo({ at, turn = 0, k = 1 }: { at: V3; turn?: number; k?: number }) {
  return (
    <group position={at} rotation={[0, turn, 0]} scale={k}>
      {/* bottom rock embeds into the sand so its shadow starts right at the base */}
      <Rock p={[0, 0.09, 0]} s={[0.32, 0.2, 0.28]} c={OCHRE} />
      <Rock p={[0.04, 0.34, 0.02]} s={[0.22, 0.12, 0.2]} c={PEACH} r={[0, 0.6, 0.08]} />
      <Rock p={[-0.02, 0.51, 0]} s={[0.15, 0.09, 0.14]} c={LILAC} r={[0.1, 1.2, 0]} />
      <Rock p={[0.01, 0.64, 0.01]} s={[0.09, 0.07, 0.08]} c={TERRA} r={[0, 0.3, 0.2]} />
    </group>
  );
}

export function GroundMarks() {
  // positions on the bare ground (sand sits at y = -0.02), off the sidewalk and paths
  return (
    <group>
      {/* by the garden and bike rack: left of the sunflower row by about the
          width of the three flowerbeds (Ocee, Dec 21) */}
      <Hoodoo at={[-11.5, -0.02, -1.3]} turn={0.5} />
      <Hoodoo at={[-1.8, -0.02, -3.4]} turn={2.0} k={0.6} />
    </group>
  );
}

