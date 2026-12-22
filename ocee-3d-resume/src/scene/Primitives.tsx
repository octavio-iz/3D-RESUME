import { useLayoutEffect, useMemo, useRef, type ReactNode } from "react";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import * as THREE from "three";
import { C, type V3 } from "./palette";
import { LITE } from "../lite";
import { cardsForSpheres, leafCardGeometry, sharedLeafCardMaterial } from "./foliage";

// ── Canvas textures ───────────────────────────────────────────────
export function canvasTexture(
  w: number,
  h: number,
  draw: (g: CanvasRenderingContext2D) => void,
) {
  // Phones draw the big ones smaller (they're made on the main thread at
  // load, and still match a phone screen's pixels); drawing code keeps
  // working in the full-size coordinates.
  const k = LITE ? (Math.max(w, h) >= 1024 ? 0.5 : Math.max(w, h) >= 512 ? 0.75 : 1) : 1;
  const c = document.createElement("canvas");
  c.width = Math.round(w * k);
  c.height = Math.round(h * k);
  const g = c.getContext("2d")!;
  if (k !== 1) g.scale(k, k);
  draw(g);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = LITE ? 2 : 4;
  return tex;
}

// Geometry is shared between meshes of the same size, so the scene builds fast.
export const geoCache = new Map<string, THREE.BufferGeometry>();

export function cached<T extends THREE.BufferGeometry>(
  key: string,
  make: () => T,
): T {
  let g = geoCache.get(key);
  if (!g) geoCache.set(key, (g = make()));
  return g as T;
}

// Phones skip the desktop ink-line pass, so architecture-sized boxes carry
// their own thin plum ink edges instead (merged into one draw by StaticBatch).
// On a rounded box the line runs along the middle of each rounded edge.
export const INK_LINE = new THREE.LineBasicMaterial({ color: "#271d3a", transparent: true, opacity: 0.42 });

// Phones: bold outer outlines the cheap way (an "inverted hull"). Each
// outlined object is drawn a second time, inside out, pushed out along its
// normals and filled with ink, so only a rim shows around its silhouette.
// The rim is about 1 cm wide up close and thins with distance, like a pen
// line that gets finer for far objects. Works on skinned avatars too.
export const INK_HULL = (() => {
  const m = new THREE.MeshBasicMaterial({ color: "#271d3a", side: THREE.BackSide });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
      {
        vec4 hw = modelMatrix * vec4( transformed, 1.0 );
        float hd = distance( hw.xyz, cameraPosition );
        transformed += normalize( normal ) * clamp( hd * 0.0016, 0.004, 0.012 );
      }`,
    );
  };
  m.customProgramCacheKey = () => "ink-hull";
  m.userData.surfDone = "none";
  return m;
})();
function inkEdges(s: V3, rounded: boolean) {
  const r = rounded ? Math.min(Math.min(...s) * 0.3, 0.08) * 0.586 : 0;
  return cached(`ink${s.join(",")}|${rounded ? 1 : 0}`, () => {
    const b = new THREE.BoxGeometry(s[0] - r, s[1] - r, s[2] - r);
    const e = new THREE.EdgesGeometry(b);
    b.dispose();
    return e;
  });
}

// Corner rounding: 2 segments (1 on phones) instead of 4. At these radii
// (8 cm at most) the corners read the same, with a third (a sixth) of the
// vertices: rounded boxes were most of the scene's triangles.
const ROUND_SEGS = LITE ? 1 : 2;
export function roundedGeometry(s: V3) {
  const thin = Math.min(...s);
  return cached(
    `rb${s.join(",")}`,
    () =>
      new RoundedBoxGeometry(s[0], s[1], s[2], ROUND_SEGS, Math.min(thin * 0.3, 0.08)),
  );
}

export const unitCylinder = new THREE.CylinderGeometry(1, 1, 1, 24);

// Materials are shared too: one per colour/finish instead of one per mesh.
export const matCache = new Map<string, THREE.MeshStandardMaterial>();
// teal trim reads glossier (no clear coat, to keep phones fast)
const GLOSSY_TEAL = new Set(["#2ec4b6", "#1b9aaa", "#24806f"]);
export function cachedMat(
  color: string,
  roughness = 0.75,
  metalness = 0,
  flatShading = false,
  surface?: string,
) {
  if (typeof color === "string" && surface !== "wood" && GLOSSY_TEAL.has(color.toLowerCase()))
    roughness = Math.min(roughness, 0.62);
  const key = `${color}|${roughness}|${metalness}|${flatShading}|${surface ?? ""}`;
  let m = matCache.get(key);
  if (!m)
    matCache.set(
      key,
      (m = new THREE.MeshStandardMaterial({
        color,
        roughness,
        metalness,
        flatShading,
      })),
    );
  if (surface) m.userData.surface = surface;
  return m;
}

// White base material for instanced meshes (per-instance colours tint it).
export const instanceMat = (roughness = 0.9, flatShading = false) =>
  cachedMat("#ffffff", roughness, 0, flatShading);

// Fill an InstancedMesh from a list of transforms + colours.
const tmpM = new THREE.Matrix4();
const tmpQ = new THREE.Quaternion();
const tmpE = new THREE.Euler();
const tmpP = new THREE.Vector3();
const tmpS = new THREE.Vector3();
// each colour is read from its text once, not once per leaf
const colorCache = new Map<string, THREE.Color>();
const colorOf = (c: string) => {
  let v = colorCache.get(c);
  if (!v) colorCache.set(c, (v = new THREE.Color(c)));
  return v;
};
export type Inst = { p: V3; s: V3 | number; r?: V3; c: string };
export function useInstances(items: Inst[]) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    items.forEach((it, i) => {
      tmpP.set(...it.p);
      tmpQ.setFromEuler(tmpE.set(...(it.r ?? [0, 0, 0])));
      typeof it.s === "number" ? tmpS.setScalar(it.s) : tmpS.set(...it.s);
      m.setMatrixAt(i, tmpM.compose(tmpP, tmpQ, tmpS));
      m.setColorAt(i, colorOf(it.c));
    });
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    m.boundingSphere = null; // worked out when needed: most sets are merged first
  }, [items]);
  return ref;
}

// One draw call for many copies of the same geometry.
export function Instanced({
  geometry,
  items,
  roughness = 0.9,
  flatShading = false,
  castShadow = false,
  material,
}: {
  geometry: THREE.BufferGeometry;
  items: Inst[];
  roughness?: number;
  flatShading?: boolean;
  castShadow?: boolean;
  material?: THREE.Material;
}) {
  const ref = useInstances(items);
  return (
    <instancedMesh
      ref={ref}
      args={[
        geometry,
        material ?? instanceMat(roughness, flatShading),
        items.length,
      ]}
      castShadow={castShadow}
      receiveShadow
    />
  );
}

// dark heart of a leaf clump; marked as leaf so its colour isn't snapped
const leafCoreMat = new THREE.MeshStandardMaterial({ roughness: 1, userData: { surface: "leaf" } });
// (phones: plain ones, since the leaf cards cover them)
export const leafGeometry = new THREE.IcosahedronGeometry(1, LITE ? 0 : 1);
// Smoother leaf for the house's vines and planters (higher-poly look).
export const smoothLeafGeometry = new THREE.IcosahedronGeometry(1, 3);

// Boxes get softly rounded edges (a toy-like, stylized look) unless they're very thin.
export function Box({
  p,
  s,
  c,
  r,
  children,
  ...m
}: {
  p: V3;
  s: V3;
  c: string;
  r?: V3;
  children?: ReactNode;
  roughness?: number;
  metalness?: number;
  emissive?: string;
  emissiveIntensity?: number;
  map?: THREE.Texture;
  sharp?: boolean;
  surface?: string;
}) {
  const custom = m.map || m.emissive;
  const mat = custom ? (
    <meshStandardMaterial
      color={c}
      roughness={m.roughness ?? 0.9}
      metalness={m.metalness ?? 0}
      emissive={m.emissive}
      emissiveIntensity={m.emissiveIntensity}
      map={m.map}
      userData={m.surface ? { surface: m.surface } : {}}
    />
  ) : null;
  const material = custom
    ? undefined
    : cachedMat(c, m.roughness ?? 0.9, m.metalness ?? 0, false, m.surface);
  const thin = Math.min(...s);
  // Only bigger pieces cast shadows; small trim doesn't need them.
  const cast = Math.max(...s) >= 0.3 && thin >= 0.05;
  const sharpBox = m.sharp || thin < 0.05;
  const geometry = sharpBox
    ? cached(`bx${s.join(",")}`, () => new THREE.BoxGeometry(...s))
    : roundedGeometry(s);
  const ink = LITE && Math.max(...s) >= 0.25 && thin >= 0.02;
  return (
    <mesh
      geometry={geometry}
      material={material}
      position={p}
      rotation={r}
      castShadow={cast}
      receiveShadow
    >
      {mat}
      {ink && <lineSegments geometry={inkEdges(s, !sharpBox)} material={INK_LINE} userData={{ ink: true }} />}
      {children}
    </mesh>
  );
}

// Where the spheres of a leaf clump go: [x, y, z, radius, dark?]. Deterministic,
// so other things (like mangoes) can be hung from the same spheres.
export function leafPoints(at: V3, n = 6, spread = 0.35, size = 0.22, tight = false) {
  let seed = Math.floor(at[0] * 97 + at[1] * 13 + at[2] * 7) + 50;
  // A seed of 0 or below makes the random numbers negative, which pushes the
  // whole clump off to one side (up to 1.5x the spread away from `at`).
  // `tight` clumps fix the seed so their leaves stay around `at`. Others keep
  // the old behaviour so the trees and bushes keep the shapes they have now.
  if (tight) seed = (Math.abs(seed) % 2147483646) + 1;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  return Array.from(
    { length: n },
    () =>
      [
        at[0] + (rnd() - 0.5) * spread * 2,
        at[1] + (rnd() - 0.5) * spread,
        at[2] + (rnd() - 0.5) * spread * 0.6,
        size * (0.7 + rnd() * 0.6),
        rnd() > 0.5,
      ] as const,
  );
}

// Clump of leaves: a dark core of spheres for volume, covered in leaf cards
// (alpha-cut sprigs) so the silhouette reads as real foliage, not balls.
export function Leaves({
  at,
  n = 6,
  spread = 0.35,
  size = 0.22,
  color = C.leaf,
  smooth = false,
  density = 1,
  tight = false,
  centred = false,
  above,
}: {
  at: V3;
  n?: number;
  spread?: number;
  size?: number;
  color?: string;
  smooth?: boolean;
  density?: number;
  /** keep every leaf close to `at` (see leafPoints) */
  tight?: boolean;
  /** move the clump so its middle sits exactly on `at` (small potted plants) */
  centred?: boolean;
  /** drop the clump's leaf balls whose centre is below this height (local) */
  above?: number;
}) {
  const pts = useMemo(
    () => {
      const raw = leafPoints(at, n, spread, size, tight);
      const off = [0, 1, 2].map((k) => (centred ? raw.reduce((t, q) => t + (q[k] as number), 0) / raw.length - at[k] : 0));
      return raw
        .map(([x, y, z, r, d]) => [x - off[0], y - off[1], z - off[2], r, d] as const)
        .filter((q) => above === undefined || q[1] >= above);
    },
    [at, n, spread, size, tight, centred, above],
  );
  const dark = useMemo(
    () => "#" + new THREE.Color(color).lerp(new THREE.Color("#0f3b2a"), 0.55).getHexString(),
    [color],
  );
  const items = useMemo<Inst[]>(
    () =>
      // small clumps need no core; big ones get a small dark one for depth
      size < 0.16
        ? []
        : pts.map(([x, y, z, r]) => ({
            p: [x, y, z],
            s: r * 0.38,
            c: dark,
          })),
    [pts, dark, size],
  );
  const cards = useMemo(
    () => cardsForSpheres(pts, color, C.leafDark, density),
    [pts, color, density],
  );
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    cards.forEach((k, i) => {
      tmpP.set(...k.p);
      tmpS.setScalar(k.s);
      tmpM.compose(tmpP, k.q, tmpS);
      m.setMatrixAt(i, tmpM);
      m.setColorAt(i, colorOf(k.c));
    });
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    m.boundingSphere = null; // worked out when needed: most sets are merged first
  }, [cards]);
  return (
    <group>
      {items.length > 0 && (
        <Instanced
          geometry={smooth ? smoothLeafGeometry : leafGeometry}
          items={items}
          material={leafCoreMat}
          castShadow={false}
        />
      )}
      <instancedMesh
        ref={ref}
        args={[leafCardGeometry, sharedLeafCardMaterial(), cards.length]}
        castShadow={size >= 0.12}
        receiveShadow
      />
    </group>
  );
}

// A tube between two points (for bike frames and racks).
export const UP = new THREE.Vector3(0, 1, 0);

export function Tube({
  a,
  b,
  r = 0.018,
  c,
  metal = 0.3,
}: {
  a: V3;
  b: V3;
  r?: number;
  c: string;
  metal?: number;
}) {
  const { pos, quat, len } = useMemo(() => {
    const va = new THREE.Vector3(...a),
      vb = new THREE.Vector3(...b);
    const dir = vb.clone().sub(va);
    return {
      pos: va.clone().add(vb).multiplyScalar(0.5),
      quat: new THREE.Quaternion().setFromUnitVectors(
        UP,
        dir.clone().normalize(),
      ),
      len: dir.length(),
    };
  }, [a, b]);
  return (
    <mesh
      position={pos}
      quaternion={quat}
      scale={[r, len, r]}
      geometry={unitCylinder}
      material={cachedMat(c, 0.35, metal)}
      castShadow={r > 0.02}
    />
  );
}

// Phones: ink outline hulls for an avatar model (body, head and clothes;
// not hair cards, lashes or eyes, whose cards and tiny parts would outline
// as boxes). Each hull shares its mesh's geometry and skeleton.
export function addInkHulls(root: THREE.Object3D) {
  const meshes: THREE.SkinnedMesh[] = [];
  root.traverse((o) => {
    const m = o as THREE.SkinnedMesh;
    if (!m.isSkinnedMesh || m.userData.inkHull || m.userData.hasHull) return;
    if (!/^(AvatarBody|AvatarHead|outfit_)/.test(m.name)) return;
    meshes.push(m);
  });
  for (const m of meshes) {
    m.userData.hasHull = true; // safe to call again
    const hull = new THREE.SkinnedMesh(m.geometry, INK_HULL);
    hull.userData.inkHull = true;
    hull.frustumCulled = false;
    hull.position.copy(m.position);
    hull.quaternion.copy(m.quaternion);
    hull.scale.copy(m.scale);
    hull.bind(m.skeleton, m.bindMatrix);
    m.parent?.add(hull);
  }
}
