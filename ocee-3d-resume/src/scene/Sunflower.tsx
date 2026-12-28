import { useMemo } from "react";
import * as THREE from "three";
import { canvasTexture, cached } from "./Primitives";
import type { V3 } from "./palette";
import { light } from "./daylight";

// Where the main sun light sits (Scene.tsx, the shadow-casting
// directionalLight): it moves with the visitor's clock (daylight.ts).
export const SUN_POS: V3 = light.sun;

// Turn and tilt for a flower head at world position `at` so its face looks
// at the sun. A tiny per-flower variation keeps the row from looking cloned.
export function sunFacing(at: V3, i = 0): { ry: number; pitch: number } {
  const dx = SUN_POS[0] - at[0], dy = SUN_POS[1] - at[1], dz = SUN_POS[2] - at[2];
  const ry = Math.atan2(dx, dz) + (((i * 37) % 7) - 3) * 0.02;
  const elev = Math.atan2(dy, Math.hypot(dx, dz));
  return { ry, pitch: -elev };
}

// A realistic sunflower: a gently curved, tapering stem; big heart-shaped,
// veined leaves on stalks; and a nodding head with a domed seed disc (golden
// spiral of seeds), two rings of long pointed ray petals and green bracts
// behind. The head faces +z before `ry` is applied. With `faceSun` the
// plant turns toward the sun and the head tilts up to face it.

let _tex: { disc: THREE.Texture; petal: THREE.Texture; leaf: THREE.Texture } | null = null;
function textures() {
  if (_tex) return _tex;
  const disc = canvasTexture(256, 256, (g) => {
    const grd = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    grd.addColorStop(0, "#6b4a1e");
    grd.addColorStop(0.45, "#3d2412");
    grd.addColorStop(0.9, "#2a170b");
    grd.addColorStop(1, "#5b3a14");
    g.fillStyle = grd;
    g.fillRect(0, 0, 256, 256);
    // seeds on a golden-angle spiral
    const ga = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < 900; i++) {
      const r = Math.sqrt(i / 900) * 124;
      const a = i * ga;
      const x = 128 + Math.cos(a) * r, y = 128 + Math.sin(a) * r;
      g.fillStyle = i < 60 ? "rgba(150,170,60,0.7)" : i % 3 ? "rgba(20,10,4,0.75)" : "rgba(120,80,40,0.6)";
      g.beginPath();
      g.ellipse(x, y, 2.6, 1.8, a, 0, Math.PI * 2);
      g.fill();
    }
  });
  const petal = canvasTexture(64, 256, (g) => {
    // flat Moebius gold fill with a crisp plum-ink border (B10)
    g.fillStyle = "#ffd04a";
    g.fillRect(0, 0, 64, 256);
    g.fillStyle = "#f2a422";
    g.fillRect(0, 175, 64, 81);
    g.strokeStyle = "rgba(42, 29, 64, 0.72)";
    g.lineWidth = 4;
    g.strokeRect(2, 2, 60, 252);
  });
  const leaf = canvasTexture(128, 128, (g) => {
    // flat gouache green with clean plum-inked veins and border (B10)
    g.fillStyle = "#3f9c54";
    g.fillRect(0, 0, 128, 128);
    g.strokeStyle = "rgba(42, 29, 64, 0.75)";
    g.lineWidth = 6;
    g.strokeRect(3, 3, 122, 122);
    g.strokeStyle = "rgba(42, 29, 64, 0.45)";
    g.lineWidth = 2.5;
    g.beginPath();
    g.moveTo(64, 128);
    g.lineTo(64, 0);
    g.stroke();
    g.lineWidth = 1.5;
    for (let y = 108; y > 14; y -= 18) {
      g.beginPath();
      g.moveTo(64, y);
      g.quadraticCurveTo(40, y - 10, 12, y - 22);
      g.moveTo(64, y);
      g.quadraticCurveTo(88, y - 10, 116, y - 22);
      g.stroke();
    }
  });
  leaf.userData.surface = "leaf";
  petal.userData.surface = "leaf";
  _tex = { disc, petal, leaf };
  return _tex;
}

const petalGeo = () =>
  cached("sf-petal", () => {
    // long pointed petal along +y, cupped, curling back at the tip
    const s = new THREE.Shape();
    s.moveTo(0, 0);
    s.bezierCurveTo(0.035, 0.03, 0.04, 0.12, 0, 0.17);
    s.bezierCurveTo(-0.04, 0.12, -0.035, 0.03, 0, 0);
    const g = new THREE.ShapeGeometry(s, 10);
    const p = g.attributes.position;
    const uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i);
      p.setZ(i, x * x * 8 - y * y * 1.2);
      uv.setXY(i, x / 0.08 + 0.5, y / 0.17);
    }
    g.computeVertexNormals();
    return g;
  });
const leafGeo = () =>
  cached("sf-leaf", () => {
    // heart-shaped leaf along +y with a droop
    const s = new THREE.Shape();
    s.moveTo(0, 0);
    s.bezierCurveTo(0.09, -0.03, 0.16, 0.1, 0.09, 0.2);
    s.bezierCurveTo(0.05, 0.26, 0.01, 0.3, 0, 0.32);
    s.bezierCurveTo(-0.01, 0.3, -0.05, 0.26, -0.09, 0.2);
    s.bezierCurveTo(-0.16, 0.1, -0.09, -0.03, 0, 0);
    const g = new THREE.ShapeGeometry(s, 12);
    const p = g.attributes.position;
    const uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i);
      p.setZ(i, -y * y * 1.4 + Math.abs(x) * 0.25);
      uv.setXY(i, x / 0.32 + 0.5, y / 0.32);
    }
    g.computeVertexNormals();
    return g;
  });
const discGeo = () =>
  cached("sf-disc", () => {
    const g = new THREE.SphereGeometry(1, 40, 12, 0, Math.PI * 2, 0, 0.6);
    g.rotateX(Math.PI / 2); // dome faces +z
    g.scale(0.11, 0.11, 0.1);
    // planar UVs for the seed spiral
    const p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 0.12 + 0.5, p.getY(i) / 0.12 + 0.5);
    return g;
  });

export function Sunflower({
  p,
  h,
  ry: ry0 = 0,
  seed = 1,
  faceSun,
}: {
  p: V3;
  h: number;
  ry?: number;
  seed?: number;
  faceSun?: { ry: number; pitch: number };
}) {
  const ry = faceSun ? faceSun.ry : ry0;
  // the default head nods down; a sun-facing head looks up at the sun
  const headPitch = faceSun ? faceSun.pitch : 0.35;
  const t = textures();
  const mats = useMemo(
    () => ({
      petal: new THREE.MeshStandardMaterial({ map: t.petal, roughness: 0.6, side: THREE.DoubleSide }),
      disc: new THREE.MeshStandardMaterial({ map: t.disc, roughness: 0.95 }),
      leaf: new THREE.MeshStandardMaterial({ map: t.leaf, roughness: 0.7, side: THREE.DoubleSide }),
      stem: new THREE.MeshStandardMaterial({ color: "#4c8a34", roughness: 0.8 }),
      bract: new THREE.MeshStandardMaterial({ color: "#3a6e28", roughness: 0.8, side: THREE.DoubleSide }),
    }),
    [t],
  );
  const { stem, top, leaves } = useMemo(() => {
    let sd = seed * 97 + 3;
    const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    const lean = (rnd() - 0.5) * 0.12;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(lean * 0.3, h * 0.4, 0.01),
      new THREE.Vector3(lean, h * 0.8, 0.03),
      new THREE.Vector3(lean * 1.2, h, 0.08), // bends forward under the head
    ]);
    const stem = new THREE.TubeGeometry(curve, 24, 0.018, 10, false);
    // taper toward the top
    const pos = stem.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i) / h;
      const c = curve.getPoint(Math.min(1, Math.max(0, y)));
      const k = 1.2 - 0.5 * y;
      pos.setX(i, c.x + (pos.getX(i) - c.x) * k);
      pos.setZ(i, c.z + (pos.getZ(i) - c.z) * k);
    }
    stem.computeVertexNormals();
    const leaves = Array.from({ length: 5 }, (_, i) => {
      const y = 0.25 + i * 0.15;
      const at = curve.getPoint(y);
      return { at: [at.x, at.y, at.z] as V3, ry: i * 2.4 + rnd() * 0.5, s: 1.15 - i * 0.12 };
    });
    const tp = curve.getPoint(1);
    return { stem, top: [tp.x, tp.y, tp.z] as V3, leaves };
  }, [h, seed]);
  return (
    <group position={p} rotation={[0, ry, 0]}>
      <mesh geometry={stem} material={mats.stem} castShadow />
      {leaves.map((l, i) => (
        <group key={i} position={l.at} rotation={[0, l.ry, 0]}>
          {/* leaf stalk then the blade, angled out and drooping */}
          <mesh position={[0, 0.03, 0.04]} rotation={[1.0, 0, 0]} material={mats.stem}>
            <cylinderGeometry args={[0.005, 0.007, 0.1, 6]} />
          </mesh>
          <mesh geometry={leafGeo()} material={mats.leaf} position={[0, 0.06, 0.08]} rotation={[1.25, 0, 0]} scale={l.s} castShadow />
        </group>
      ))}
      {/* nodding head */}
      <group position={top} rotation={[headPitch, 0, 0]}>
        {/* green back + bracts */}
        <mesh position={[0, 0, -0.03]} rotation={[Math.PI / 2, 0, 0]} material={mats.stem}>
          <cylinderGeometry args={[0.1, 0.05, 0.05, 24]} />
        </mesh>
        {Array.from({ length: 14 }, (_, k) => (
          <mesh key={`b${k}`} geometry={petalGeo()} material={mats.bract} position={[0, 0, -0.02]} rotation={[0, 0, (k / 14) * Math.PI * 2]} scale={[0.6, 0.65, 0.6]} />
        ))}
        {/* two rings of ray petals */}
        {Array.from({ length: 22 }, (_, k) => (
          <mesh key={`o${k}`} geometry={petalGeo()} material={mats.petal} position={[0, 0, 0.0]} rotation={[0.05, 0, (k / 22) * Math.PI * 2]} scale={[1, 1 + ((k * 7) % 5) * 0.03, 1]}>
          </mesh>
        ))}
        {Array.from({ length: 20 }, (_, k) => (
          <mesh key={`i${k}`} geometry={petalGeo()} material={mats.petal} position={[0, 0, 0.012]} rotation={[0.12, 0, ((k + 0.5) / 20) * Math.PI * 2]} scale={0.86} />
        ))}
        {/* domed seed disc */}
        <mesh geometry={discGeo()} material={mats.disc} position={[0, 0, -0.06]} />
      </group>
    </group>
  );
}
