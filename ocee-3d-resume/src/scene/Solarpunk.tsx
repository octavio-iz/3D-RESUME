// Extra solarpunk touches on the house front: planters along the parapet with
// trailing vines, hanging macramé planters, a PV-glass pergola over the door,
// warm solar string lights and copper gutters. World coordinates.
import { Box, Leaves, Tube, Instanced, cached, type Inst } from "./Primitives";
import { Coontie, MuhlyGrass } from "./NativePlants";
import { useMemo } from "react";
import * as THREE from "three";
import { DOOR_X, FRONT, H, W, type V3 } from "./palette";
import { light } from "./daylight";

const COPPER = "#c8794a";
const bulbGeo = new THREE.SphereGeometry(1, 16, 12);
const bulbMat = new THREE.MeshBasicMaterial({ color: new THREE.Color("#ffd98a").multiplyScalar(light.glow), toneMapped: false });

// Planter box on the cornice ledge, plants on top and vines trailing down the wall.
function ParapetPlanter({ x, w = 0.6 }: { x: number; w?: number }) {
  // sits on the white cornice ledge just under the parapet
  const z = FRONT + 0.11;
  const top = H + 0.16;
  return (
    <group>
      <Box p={[x, top + 0.09, z]} s={[w, 0.18, 0.22]} c="#c97b4a" />
      <Box p={[x, top + 0.185, z]} s={[w - 0.06, 0.02, 0.17]} c="#5a3b2a" sharp />
      {/* plants growing out of the soil (Dec 21: they used to float above
          it, or off to one side, so the box read as empty) */}
      {[-w / 3, 0, w / 3].map((dx, i) => (
        <group key={`p${i}`}>
          {/* muhly grass, a native Florida grass with pink plumes (Ocee, Dec 23) */}
          <MuhlyGrass p={[x + dx, top + 0.19, z]} h={0.26} seed={i + x} />
        </group>
      ))}
      {/* leafy vines from under the box, over the ledge and down the wall. The
          clumps overlap, so they need no bare stem, and the front of the box
          stays clean (Ocee, Dec 24: the old stems ran down through it, so
          they showed below the soil) */}
      {[-w / 3, 0, w / 3].map((dx, i) =>
        Array.from({ length: 3 + (i % 2) * 3 }, (_, k) => (
          <Leaves key={`${i}-${k}`} at={[x + dx + (k % 2 ? 0.03 : -0.03), top - 0.05 - k * 0.1, z + 0.12]} n={2} spread={0.05} size={0.052} color="#2fb37e" smooth tight centred />
        )),
      )}
    </group>
  );
}

// Macramé hanger with a terracotta pot and a leafy plant.
function HangingPlanter({ p }: { p: V3 }) {
  const [x, y, z] = p;
  return (
    <group>
      {[-1, 0, 1].map((k) => (
        <Tube key={k} a={[x, y, z]} b={[x + k * 0.08, y - 0.42, z + (k === 0 ? 0.08 : -0.04)]} r={0.006} c="#f1e3c8" metal={0} />
      ))}
      <mesh position={[x, y - 0.48, z]} geometry={cached("pot", () => new THREE.CylinderGeometry(0.11, 0.08, 0.14, 32))}>
        <meshStandardMaterial color="#d9774f" roughness={0.85} />
      </mesh>
      {/* soil just under the rim, and the plant rooted in it (Dec 21: the
          leaves used to sit off to one side, outside the pot) */}
      <mesh position={[x, y - 0.42, z]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.1, 24]} />
        <meshStandardMaterial color="#5a3b2a" roughness={1} />
      </mesh>
      {/* a coontie (native Florida cycad, Ocee, Dec 23) spilling over the rim */}
      <Coontie p={[x, y - 0.42, z]} size={0.2} seed={x + y} cone={false} />
    </group>
  );
}

// Solar string lights: a sagging wire with warm bulbs.
function StringLights({ a, b, n = 12, sag = 0.18 }: { a: V3; b: V3; n?: number; sag?: number }) {
  const pts = useMemo(
    () =>
      Array.from({ length: n + 1 }, (_, i) => {
        const t = i / n;
        return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - Math.sin(Math.PI * t) * sag, a[2] + (b[2] - a[2]) * t] as V3;
      }),
    [a, b, n, sag],
  );
  const bulbs = useMemo<Inst[]>(() => pts.slice(1, -1).map((q) => ({ p: [q[0], q[1] - 0.05, q[2]], s: [0.03, 0.04, 0.03], c: "#ffffff" })), [pts]);
  return (
    <group>
      {pts.slice(0, -1).map((q, i) => (
        <Tube key={i} a={q} b={pts[i + 1]} r={0.005} c="#2a1b3d" metal={0} />
      ))}
      <Instanced geometry={bulbGeo} items={bulbs} material={bulbMat} />
    </group>
  );
}

// Pergola over the front door with PV-glass louvers and a climbing vine.
function SolarPergola() {
  const z = FRONT;
  const x = DOOR_X;
  return (
    <group position={[x, 0, z]}>
      {[-0.7, 0.7].map((dx) => (
        <Box key={dx} p={[dx, 2.98, 0.42]} s={[0.06, 0.06, 0.85]} c={COPPER} metalness={0.6} roughness={0.35} />
      ))}
      {[0, 1, 2, 3, 4].map((k) => (
        <Box key={k} p={[0, 3.0, 0.1 + k * 0.17]} s={[1.5, 0.02, 0.13]} r={[-0.35, 0, 0]} c="#24305e" metalness={0.5} roughness={0.2} />
      ))}
      {/* thin cells on the louvers */}
      {[0, 1, 2, 3, 4].map((k) => (
        <Box key={`c${k}`} p={[0, 3.012, 0.1 + k * 0.17]} s={[1.46, 0.004, 0.11]} r={[-0.35, 0, 0]} c="#3f5fb0" metalness={0.6} roughness={0.15} sharp />
      ))}
      {/* support chains to the wall */}
      {[-0.7, 0.7].map((dx) => (
        <Tube key={`t${dx}`} a={[dx, 2.98, 0.84]} b={[dx, 3.35, 0.02]} r={0.008} c={COPPER} metal={0.6} />
      ))}
      <Leaves at={[-0.45, 3.05, 0.5]} n={5} spread={0.25} size={0.07} color="#3ddc97" smooth />
      <Leaves at={[0.4, 3.06, 0.3]} n={4} spread={0.2} size={0.065} color="#2fb37e" smooth />
    </group>
  );
}

// Copper gutter under the cornice with a downspout on the right corner.
function CopperGutter() {
  return (
    <group>
      <mesh position={[0, H - 0.04, FRONT + 0.26]} rotation={[0, 0, Math.PI / 2]} geometry={cached("gutter", () => new THREE.CylinderGeometry(0.045, 0.045, W + 0.2, 32, 1, true, 0, Math.PI))}>
        <meshStandardMaterial color={COPPER} metalness={0.7} roughness={0.35} side={THREE.DoubleSide} />
      </mesh>
      <Tube a={[-W / 2 - 0.02, H - 0.06, FRONT + 0.26]} b={[-W / 2 - 0.02, 0.15, FRONT + 0.26]} r={0.035} c={COPPER} metal={0.7} />
    </group>
  );
}

export function SolarpunkDetails() {
  return (
    <group>
      <ParapetPlanter x={-2.9} w={0.7} />
      <ParapetPlanter x={1.75} w={0.8} />
      <ParapetPlanter x={2.95} w={0.7} />
      <HangingPlanter p={[-3.2, 3.3, FRONT + 0.45]} />
      <HangingPlanter p={[2.1, 2.8, FRONT + 0.4]} />
      <SolarPergola />
      <StringLights a={[0.05, 3.32, FRONT + 0.3]} b={[3.45, 3.32, FRONT + 0.3]} n={14} sag={0.16} />
      <CopperGutter />
    </group>
  );
}
