// Native South Florida plants for the planters (Ocee, Dec 23: swap the
// generic leafy clumps for resilient Florida natives he picked). Each one is
// built to read at a glance: coontie's stiff dark fronds and orange cone,
// firebush's red-orange tubular flowers, beautyberry's magenta berry clusters
// and muhly grass's pink haze. Sizes are in metres, rooted at `p`.
import { useMemo } from "react";
import * as THREE from "three";
import { frondTexture } from "./foliage";
import { Instanced, Leaves, cached, type Inst } from "./Primitives";
import type { V3 } from "./palette";

const rng = (seed: number) => {
  let s = (Math.abs(Math.floor(seed * 7919)) % 2147483646) + 1;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
};

// ── Coontie (Zamia integrifolia), a native cycad ─────────────────────
// One frond: the shared pinnate frond texture on a strip that rises from the
// base and arches over, 1 unit long (scaled per plant).
const coontieFrondGeo = (() => {
  const g = new THREE.PlaneGeometry(1, 0.28, 12, 1);
  g.translate(0.5, 0, 0);
  g.rotateX(-Math.PI / 2);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    pos.setY(i, pos.getY(i) + 0.75 * x - 0.6 * x * x);
  }
  g.computeVertexNormals();
  return g;
})();
let _coontieMat: THREE.MeshStandardMaterial | null = null;
const coontieMat = () =>
  (_coontieMat ??= new THREE.MeshStandardMaterial({
    color: "#2c6a3c",
    map: frondTexture(),
    alphaTest: 0.5,
    roughness: 0.4,
    side: THREE.DoubleSide,
    userData: { surface: "leaf" },
  }));

export function Coontie({ p, size = 0.3, seed = 1, cone = true }: { p: V3; size?: number; seed?: number; cone?: boolean }) {
  const fronds = useMemo(() => {
    const r = rng(seed);
    const n = 9;
    return Array.from({ length: n }, (_, i) => ({
      ry: (i / n) * Math.PI * 2 + (r() - 0.5) * 0.4,
      tilt: 0.25 + r() * 0.35,
      len: 0.8 + r() * 0.35,
    }));
  }, [seed]);
  return (
    <group position={p} scale={size}>
      {fronds.map((f, i) => (
        <mesh key={i} geometry={coontieFrondGeo} material={coontieMat()} rotation={[0, f.ry, f.tilt]} scale={f.len} />
      ))}
      {/* the rusty orange cone in the middle */}
      {cone && (
        <mesh position={[0, 0.1, 0]} scale={[0.07, 0.13, 0.07]} geometry={cached("ntvSphere", () => new THREE.SphereGeometry(1, 14, 10))}>
          <meshStandardMaterial color="#c0602a" roughness={0.8} />
        </mesh>
      )}
    </group>
  );
}

// ── Firebush (Hamelia patens) ─────────────────────────────────────────
// A leafy clump studded with clusters of red-orange tubular flowers.
const tubeGeo = cached("ntvTube", () => {
  const g = new THREE.CylinderGeometry(0.009, 0.006, 0.05, 6);
  g.translate(0, 0.025, 0);
  return g;
});
export function Firebush({ p, r = 0.11, seed = 1 }: { p: V3; r?: number; seed?: number }) {
  const flowers = useMemo<Inst[]>(() => {
    const rnd = rng(seed + 3);
    const out: Inst[] = [];
    const k = r / 0.11;
    for (let c = 0; c < 6; c++) {
      // cluster centres over the top and sides of the clump
      const a = (c / 6) * Math.PI * 2 + rnd() * 0.5;
      const el = 0.35 + rnd() * 0.8;
      const dir = new THREE.Vector3(Math.cos(a) * Math.cos(el), Math.sin(el), Math.sin(a) * Math.cos(el));
      const base = dir.clone().multiplyScalar(r * 0.95);
      for (let t = 0; t < 5; t++) {
        const d = dir.clone().add(new THREE.Vector3(rnd() - 0.5, rnd() * 0.3, rnd() - 0.5).multiplyScalar(0.9)).normalize();
        // tubes hang out and a little down from the cluster
        d.y -= 0.35;
        d.normalize();
        const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d);
        const e = new THREE.Euler().setFromQuaternion(q);
        out.push({
          p: [p[0] + base.x, p[1] + base.y, p[2] + base.z],
          s: k,
          r: [e.x, e.y, e.z],
          c: t % 2 ? "#ff5a1f" : "#e8321c",
        });
      }
    }
    return out;
  }, [p, r, seed]);
  return (
    <group>
      <Leaves at={p} n={5} spread={r * 0.9} size={r * 0.72} color="#3d7a3c" smooth tight centred />
      <Instanced geometry={tubeGeo} items={flowers} roughness={0.6} />
    </group>
  );
}

// ── American beautyberry (Callicarpa americana) ───────────────────────
// Soft light-green leaves with tight rings of magenta berries along the stems.
export function Beautyberry({ p, r = 0.18, seed = 1 }: { p: V3; r?: number; seed?: number }) {
  const berries = useMemo<Inst[]>(() => {
    const rnd = rng(seed + 11);
    const out: Inst[] = [];
    const bs = r * 0.07;
    for (let c = 0; c < 9; c++) {
      const a = rnd() * Math.PI * 2;
      const el = -0.4 + rnd() * 1.1;
      const cx = p[0] + Math.cos(a) * Math.cos(el) * r * 0.95;
      const cy = p[1] + Math.sin(el) * r * 0.8;
      const cz = p[2] + Math.sin(a) * Math.cos(el) * r * 0.95;
      // a ring of berries hugging the stem
      for (let b = 0; b < 8; b++) {
        const t = (b / 8) * Math.PI * 2;
        out.push({
          p: [cx + Math.cos(t) * bs * 1.6, cy + (b % 2) * bs * 0.8, cz + Math.sin(t) * bs * 1.6],
          s: bs,
          c: b % 3 ? "#b23fc4" : "#9a2fb3",
        });
      }
    }
    return out;
  }, [p, r, seed]);
  return (
    <group>
      <Leaves at={p} n={6} spread={r * 0.8} size={r * 0.6} color="#7aa64a" smooth tight centred />
      <Instanced geometry={cached("ntvBerry", () => new THREE.IcosahedronGeometry(1, 1))} items={berries} roughness={0.35} />
    </group>
  );
}

// ── Muhly grass (Muhlenbergia capillaris) ─────────────────────────────
// A fountain of fine blades under a cloud of pink flower heads.
const bladeGeo = cached("ntvBlade", () => {
  const g = new THREE.ConeGeometry(0.006, 1, 4);
  g.translate(0, 0.5, 0);
  return g;
});
export function MuhlyGrass({ p, h = 0.3, seed = 1 }: { p: V3; h?: number; seed?: number }) {
  const blades = useMemo<Inst[]>(() => {
    const rnd = rng(seed + 5);
    return Array.from({ length: 22 }, () => {
      const a = rnd() * Math.PI * 2;
      const lean = 0.1 + rnd() * 0.45;
      return {
        p: [p[0], p[1], p[2]] as V3,
        s: [1, h * (0.7 + rnd() * 0.4), 1] as V3,
        r: [Math.sin(a) * lean, 0, Math.cos(a) * lean] as V3,
        c: rnd() > 0.5 ? "#6f8f4a" : "#5d7d3e",
      };
    });
  }, [p, h, seed]);
  return (
    <group>
      <Instanced geometry={bladeGeo} items={blades} />
      {/* the pink haze: leaf cards only (no core), so it reads airy */}
      <Leaves at={[p[0], p[1] + h * 1.05, p[2]]} n={5} spread={h * 0.45} size={h * 0.32} color="#ef8cc6" tight centred />
    </group>
  );
}
