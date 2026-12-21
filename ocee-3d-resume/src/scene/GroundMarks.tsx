import * as THREE from "three";
import type { V3 } from "./palette";

// A few strange Moebius desert rocks on the ground round the kiosco (Ocee,
// Dec 21; they replace the ink squiggles, pebbles and the pale painted disc,
// which read as glitches on the paving). Faceted, flat-shaded and pastel so
// the ink pass outlines them: a stacked hoodoo, a mushroom rock with a wide
// cap, an upright ring stone, and a small balanced pair.
const LILAC = "#c7b3dd";
const PEACH = "#f6c3a0";
const OCHRE = "#e9c48c";
const SAGE = "#9fbf9a";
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
      <Rock p={[0, 0.14, 0]} s={[0.3, 0.16, 0.26]} c={OCHRE} />
      <Rock p={[0.04, 0.36, 0.02]} s={[0.22, 0.12, 0.2]} c={PEACH} r={[0, 0.6, 0.08]} />
      <Rock p={[-0.02, 0.53, 0]} s={[0.15, 0.09, 0.14]} c={LILAC} r={[0.1, 1.2, 0]} />
      <Rock p={[0.01, 0.66, 0.01]} s={[0.09, 0.07, 0.08]} c={TERRA} r={[0, 0.3, 0.2]} />
    </group>
  );
}

function Mushroom({ at, turn = 0 }: { at: V3; turn?: number }) {
  return (
    <group position={at} rotation={[0, turn, 0]}>
      <mesh position={[0, 0.2, 0]} castShadow>
        <cylinderGeometry args={[0.11, 0.2, 0.4, 7]} />
        <meshStandardMaterial color={PEACH} roughness={0.95} flatShading />
      </mesh>
      <Rock p={[0.03, 0.46, 0]} s={[0.46, 0.13, 0.38]} c={LILAC} r={[0.06, 0.4, 0]} />
    </group>
  );
}

function RingStone({ at, turn = 0 }: { at: V3; turn?: number }) {
  return (
    <group position={at} rotation={[0, turn, 0]}>
      <mesh position={[0, 0.36, 0]} castShadow>
        <torusGeometry args={[0.25, 0.11, 6, 10]} />
        <meshStandardMaterial color={SAGE} roughness={0.95} flatShading />
      </mesh>
      <Rock p={[0, 0.06, 0]} s={[0.3, 0.08, 0.2]} c={OCHRE} />
      <Rock p={[0.42, 0.06, 0.1]} s={[0.08, 0.06, 0.07]} c={TERRA} />
    </group>
  );
}

export function GroundMarks() {
  // positions on the bare ground, off the sidewalk and paths
  return (
    <group>
      {/* by the garden and bike rack: left of the sunflower row by about the
          width of the three flowerbeds (Ocee, Dec 21) */}
      <Hoodoo at={[-11.5, 0, -1.3]} turn={0.5} />
      <Mushroom at={[4.6, 0, -0.7]} turn={1.1} />
      <RingStone at={[5.9, 0, 1.5]} turn={-0.6} />
      <Hoodoo at={[-1.8, 0, -3.4]} turn={2.0} k={0.6} />
    </group>
  );
}

