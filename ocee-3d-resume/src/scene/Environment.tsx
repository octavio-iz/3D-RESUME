import { useLangMap } from "../lang";
import { Coontie } from "./NativePlants";
import { Suspense, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { StaticBatch } from "./StaticBatch";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import {
  Box,
  Instanced,
  Leaves,
  leafPoints,
  Tube,
  cached,
  canvasTexture,
  unitCylinder,
  type Inst,
} from "./Primitives";
import { C, FRONT, ISLAND, type V3 } from "./palette";
import { frondTexture } from "./foliage";
import { Lilies } from "./Lilies";
import { Reader } from "./Reader";
import { ReaderAvatar } from "./ReaderAvatar";
import { Deferred } from "./Deferred";
import { LITE } from "../lite";
import { scrollState } from "../scroll";
import { glHex, glNum, glVec, light, MOON_DIR } from "./daylight";
import { STOP_COUNT } from "./stops";
import { AvatarErrorBoundary } from "./AvatarErrorBoundary";
import { Sunflower, sunFacing } from "./Sunflower";
import { Anhinga } from "./Anhinga";

// The street, curb and sidewalk run on past the island's edge as a low
// causeway (Ocee, Dec 21: the tiles stopped short inside the frame, and the
// car drove off the road's ends).
const ROAD_LEN = 2 * ISLAND + 8;
// keep reeds and lily pads off that causeway
const onRoad = (x: number, z: number) => Math.abs(x) < ROAD_LEN / 2 + 0.5 && z > FRONT - 0.4 && z < FRONT + 9.4;

export function Street() {
  // Checkerboard tiles, Miami-deco style; quiet by day, so the house leads.
  const tiles = useMemo(() => {
    // toned down from pure white so the pattern survives the midday sun
    const t = canvasTexture(256, 256, (g) => {
      g.fillStyle = "#6f6c82"; // grout: soft plum-slate ink
      g.fillRect(0, 0, 256, 256);
      for (let y = 0; y < 2; y++)
        for (let x = 0; x < 2; x++) {
          g.fillStyle = (x + y) % 2 ? light.tiles[0] : light.tiles[1];
          g.fillRect(x * 128 + 3, y * 128 + 3, 122, 122);
        }
    });
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(ROAD_LEN, 3); // one tile pair per metre, the road's full length
    t.userData.surface = "tile";
    if (!LITE) t.anisotropy = 16; // thin joints seen at a low angle, unbroken
    return t;
  }, []);
  return (
    <group>
      {/* sidewalk tiles */}
      <mesh position={[0, 0.06, FRONT + 1.5]} receiveShadow>
        <boxGeometry args={[ROAD_LEN, 0.12, 3]} />
        <meshStandardMaterial map={tiles} roughness={0.85} envMapIntensity={0.6} />
      </mesh>
      {/* curb + street */}
      <Box p={[0, 0.08, FRONT + 3.05]} s={[ROAD_LEN, 0.16, 0.12]} c="#2ec4b6" />
      <Box
        p={[0, -0.01, FRONT + 6]}
        s={[ROAD_LEN, 0.02, 6]}
        c={C.street}
        roughness={1}
        surface="asphalt"
      />
      {Array.from({ length: 13 }, (_, i) => (
        <Box
          key={i}
          p={[-20.4 + i * 3.4, 0.005, FRONT + 6]}
          s={[1.6, 0.01, 0.12]}
          c="#ffd166"
          sharp
        />
      ))}
      {Array.from({ length: 7 }, (_, i) => (
        <Box
          key={`c${i}`}
          p={[-7.5, 0.006, FRONT + 3.6 + i * 0.75]}
          s={[1.8, 0.01, 0.38]}
          c="#fff6ec"
          sharp
        />
      ))}
      {/* ground: a sandy island that fades into marsh, then swamp water */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, -0.02, 0]}
        receiveShadow
      >
        <circleGeometry args={[ISLAND, 64]} />
        <meshStandardMaterial color="#e6d2b0" roughness={1} userData={{ surface: "sand" }} />
      </mesh>
      {/* planters on the sidewalk */}
      {[-3.2, 0.1].map((x) => (
        <group key={x}>
          {/* open-topped box: four walls round the soil, so the soil sits
              just inside the rim instead of on top of it */}
          {[
            [0, -0.23, 0.5, 0.04],
            [0, 0.23, 0.5, 0.04],
            [-0.23, 0, 0.04, 0.42],
            [0.23, 0, 0.04, 0.42],
          ].map(([dx, dz, w, d], i) => (
            <Box key={i} p={[x + dx, 0.35, FRONT + 0.5 + dz]} s={[w, 0.5, d]} c="#ff9f68" />
          ))}
          <Box p={[x, 0.32, FRONT + 0.5]} s={[0.42, 0.44, 0.42]} c="#5a3b2a" sharp />
          {/* a coontie (native Florida cycad) grows from the soil (Ocee, Dec 23) */}
          <Coontie p={[x, 0.54, FRONT + 0.5]} size={0.34} seed={x + 5} />
        </group>
      ))}
    </group>
  );
}

// Shared radial-spoke texture for every wheel (transparent between spokes).
let _spokeMat: THREE.MeshBasicMaterial | null = null;
function spokeMaterial() {
  if (_spokeMat) return _spokeMat;
  const tex = canvasTexture(128, 128, (g) => {
    g.strokeStyle = "#d9d9e0";
    g.lineWidth = 2;
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const off = i % 2 ? 0.35 : -0.35; // tangential lacing
      g.beginPath();
      g.moveTo(64 + Math.cos(a + off) * 7, 64 + Math.sin(a + off) * 7);
      g.lineTo(64 + Math.cos(a) * 63, 64 + Math.sin(a) * 63);
      g.stroke();
    }
  });
  _spokeMat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  return _spokeMat;
}
const spokeDisc = new THREE.CircleGeometry(0.33 - 0.055, 24);

export function Wheel({ x }: { x: number }) {
  const R = 0.33;
  return (
    <group position={[x, R, 0]}>
      {/* tyre, rim, hub */}
      <mesh castShadow>
        <torusGeometry args={[R - 0.02, 0.026, 10, 40]} />
        <meshStandardMaterial color="#26222b" roughness={0.9} />
      </mesh>
      <mesh>
        <torusGeometry args={[R - 0.055, 0.012, 8, 40]} />
        <meshStandardMaterial
          color="#e8e8ee"
          metalness={0.8}
          roughness={0.25}
        />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.025, 0.025, 0.1, 12]} />
        <meshStandardMaterial color="#cfcfd6" metalness={0.8} roughness={0.3} />
      </mesh>
      {/* spokes: one textured disc instead of 16 thin tubes */}
      <mesh geometry={spokeDisc} material={spokeMaterial()} />
    </group>
  );
}

// Wicker weave: vertical stakes with horizontal reeds woven over and under,
// small gaps between them (alpha-cut) so it reads as a real basket.
let _wicker: THREE.MeshStandardMaterial | null = null;
function wickerMat() {
  if (_wicker) return _wicker;
  const map = canvasTexture(128, 64, (g) => {
    g.clearRect(0, 0, 128, 64);
    // stakes
    g.fillStyle = "#a8794c";
    for (let x = 4; x < 128; x += 16) g.fillRect(x, 0, 5, 64);
    // reeds, alternating over/under
    for (let r = 0; r < 6; r++) {
      const y = 2 + r * 10.5;
      for (let x = 0; x < 128; x += 16) {
        const over = ((x / 16) + r) % 2 === 0;
        g.fillStyle = over ? "#e2b884" : "#c99a68";
        g.beginPath();
        g.ellipse(x + 8 + (over ? 0 : 0), y + 4, 9, 4, 0, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = "rgba(42,27,61,0.35)";
        g.lineWidth = 1;
        g.stroke();
      }
    }
    // a solid woven band at the top and bottom
    g.fillStyle = "#c99a68";
    g.fillRect(0, 0, 128, 3);
    g.fillRect(0, 61, 128, 3);
  });
  map.wrapS = THREE.RepeatWrapping;
  map.repeat.set(4, 1);
  _wicker = new THREE.MeshStandardMaterial({ map, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.95 });
  return _wicker;
}

// A city bike with a proper frame, spoked wheels, chainring, saddle,
// swept-back bars, fenders and an optional front basket.
export function Bike({
  position,
  rotation = 0,
  color = "#ff4f8b",
  accent = "#fff6ec",
  basket = false,
  lean = 0,
}: {
  position: V3;
  rotation?: number;
  color?: string;
  accent?: string;
  basket?: boolean;
  lean?: number;
}) {
  const rear: V3 = [-0.52, 0.33, 0];
  const front: V3 = [0.52, 0.33, 0];
  const bb: V3 = [-0.06, 0.3, 0];
  const seatTop: V3 = [-0.2, 0.82, 0];
  const headTop: V3 = [0.36, 0.84, 0];
  const headBot: V3 = [0.4, 0.68, 0];
  return (
    <group position={position} rotation={[lean, rotation, 0]}>
      <Wheel x={rear[0]} />
      <Wheel x={front[0]} />
      {/* frame (step-through city style) */}
      <Tube a={bb} b={seatTop} r={0.022} c={color} />
      <Tube a={bb} b={headBot} r={0.026} c={color} />
      <Tube a={[-0.1, 0.42, 0]} b={[0.38, 0.76, 0]} r={0.02} c={color} />
      <Tube a={[-0.18, 0.74, 0]} b={headTop} r={0.016} c={color} />
      {[-0.045, 0.045].map((z) => (
        <group key={z}>
          <Tube
            a={[bb[0], bb[1], z]}
            b={[rear[0], rear[1], z]}
            r={0.012}
            c={color}
          />
          <Tube
            a={[-0.19, 0.76, z * 0.6]}
            b={[rear[0], rear[1], z]}
            r={0.011}
            c={color}
          />
          <Tube
            a={[headBot[0], headBot[1], z * 0.8]}
            b={[front[0], front[1], z]}
            r={0.013}
            c={color}
          />
        </group>
      ))}
      <Tube a={headBot} b={headTop} r={0.03} c={color} />
      {/* stem + swept-back handlebar with grips */}
      <Tube a={headTop} b={[0.34, 0.98, 0]} r={0.014} c="#cfcfd6" metal={0.8} />
      <Tube
        a={[0.34, 0.98, -0.26]}
        b={[0.34, 0.98, 0.26]}
        r={0.012}
        c="#cfcfd6"
        metal={0.8}
      />
      {[-0.26, 0.26].map((z) => (
        <Tube
          key={z}
          a={[0.34, 0.98, z]}
          b={[0.2, 0.98, z * 1.08]}
          r={0.02}
          c={accent}
          metal={0}
        />
      ))}
      {/* seat post + saddle */}
      <Tube
        a={seatTop}
        b={[-0.23, 0.95, 0]}
        r={0.012}
        c="#cfcfd6"
        metal={0.8}
      />
      <mesh position={[-0.22, 0.97, 0]} scale={[1.5, 0.35, 0.8]} castShadow>
        <sphereGeometry args={[0.09, 16, 10]} />
        <meshStandardMaterial color={accent} roughness={0.6} />
      </mesh>
      {/* chainring, chain and cranks */}
      <mesh position={[bb[0], bb[1], 0.06]}>
        <torusGeometry args={[0.085, 0.01, 6, 28]} />
        <meshStandardMaterial
          color="#b8b8c2"
          metalness={0.9}
          roughness={0.25}
        />
      </mesh>
      <Tube
        a={[bb[0], bb[1] + 0.085, 0.06]}
        b={[rear[0], rear[1] + 0.04, 0.06]}
        r={0.006}
        c="#555"
        metal={0.6}
      />
      <Tube
        a={[bb[0], bb[1] - 0.085, 0.06]}
        b={[rear[0], rear[1] - 0.04, 0.06]}
        r={0.006}
        c="#555"
        metal={0.6}
      />
      <Tube
        a={[bb[0], bb[1], 0.08]}
        b={[bb[0] + 0.1, bb[1] - 0.12, 0.08]}
        r={0.012}
        c="#b8b8c2"
        metal={0.8}
      />
      <Tube
        a={[bb[0], bb[1], -0.08]}
        b={[bb[0] - 0.1, bb[1] + 0.12, -0.08]}
        r={0.012}
        c="#b8b8c2"
        metal={0.8}
      />
      {[0.1, -0.1].map((d, i) => (
        <mesh
          key={i}
          position={[
            bb[0] + d,
            bb[1] - (d > 0 ? 0.12 : -0.12),
            i ? -0.12 : 0.12,
          ]}
        >
          <boxGeometry args={[0.08, 0.015, 0.06]} />
          <meshStandardMaterial color="#2a1b3d" />
        </mesh>
      ))}
      {/* fenders */}
      {[rear[0], front[0]].map((x, i) => (
        <mesh
          key={x}
          position={[x, 0.33, 0]}
          rotation={[0, 0, i ? 0.1 : Math.PI / 2 - 0.3]}
        >
          <torusGeometry args={[0.35, 0.022, 6, 24, Math.PI * 0.55]} />
          <meshStandardMaterial color={accent} roughness={0.5} />
        </mesh>
      ))}
      {/* rear rack */}
      <Tube
        a={[-0.2, 0.72, 0]}
        b={[-0.62, 0.72, 0]}
        r={0.008}
        c="#cfcfd6"
        metal={0.8}
      />
      <Tube a={[-0.62, 0.72, 0]} b={rear} r={0.008} c="#cfcfd6" metal={0.8} />
      {basket && (
        <>
          {/* woven wicker basket on the front: tapered open sides with
              see-through weave, a solid floor and a rolled rim, held by two
              struts down to the fork ends and a strap to the bars */}
          <group position={[0.5, 0.9, 0]} scale={[1, 1, 1.23]}>
            <mesh rotation={[0, Math.PI / 4, 0]} material={wickerMat()} castShadow>
              <cylinderGeometry args={[0.19, 0.17, 0.18, 4, 1, true]} />
            </mesh>
            <mesh position={[0, -0.088, 0]} rotation={[0, Math.PI / 4, 0]}>
              <cylinderGeometry args={[0.168, 0.168, 0.008, 4]} />
              <meshStandardMaterial color="#b88a5a" roughness={1} />
            </mesh>
            <mesh position={[0, 0.09, 0]} rotation={[Math.PI / 2, 0, Math.PI / 4]}>
              <torusGeometry args={[0.19, 0.012, 6, 4]} />
              <meshStandardMaterial color="#c99a68" roughness={0.9} />
            </mesh>
            <Leaves at={[0, 0.12, 0]} n={4} spread={0.08} size={0.06} color="#ff9ecf" />
          </group>
          {[-0.1, 0.1].map((z) => (
            <Tube key={z} a={[0.58, 0.81, z]} b={[front[0], front[1], z * 0.5]} r={0.006} c="#cfcfd6" metal={0.8} />
          ))}
          <Tube a={[0.38, 0.9, 0]} b={[0.4, 0.97, 0]} r={0.012} c="#6b4a2f" metal={0} />
        </>
      )}
      {/* headlight */}
      <mesh position={[0.43, 0.82, 0]}>
        <sphereGeometry args={[0.03, 10, 10]} />
        <meshBasicMaterial color="#fff6c2" toneMapped={false} />
      </mesh>
    </group>
  );
}

// Inverted-U steel bike rack staples.
// Public bike repair stand with a pump, next to the rack.
export function RepairStand({ position }: { position: V3 }) {
  return (
    <group position={position}>
      <Box p={[0, 0.02, 0]} s={[0.3, 0.04, 0.3]} c="#9aa3ad" sharp />
      <Tube a={[0, 0, 0]} b={[0, 1.05, 0]} r={0.035} c="#2ec4b6" metal={0.4} />
      <Tube a={[0, 1.05, 0]} b={[0.32, 1.2, 0]} r={0.025} c="#2ec4b6" metal={0.4} />
      {/* clamp arm and hanging tools */}
      <Box p={[0.34, 1.2, 0]} s={[0.08, 0.06, 0.06]} c="#ff9f1c" />
      {[-0.06, 0.06].map((x) => (
        <Tube key={x} a={[0.04 + x, 0.95, 0.04]} b={[0.04 + x, 0.75, 0.05]} r={0.006} c="#d0d4da" metal={0.9} />
      ))}
      {/* pump: gauge, barrel and hose */}
      <mesh position={[0, 0.62, 0.045]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.05, 0.05, 0.02, 24]} />
        <meshStandardMaterial color="#ffffff" roughness={0.3} />
      </mesh>
      <Tube a={[0, 0.62, 0.035]} b={[0.18, 0.1, 0.12]} r={0.008} c="#1d1d22" metal={0} />
    </group>
  );
}

export function BikeRack({
  position,
  count = 3,
  gap = 0.9,
}: {
  position: V3;
  count?: number;
  gap?: number;
}) {
  return (
    <group position={position}>
      {Array.from({ length: count }, (_, i) => (
        <group key={i} position={[0, 0, (i - (count - 1) / 2) * gap]}>
          <mesh position={[0, 0.62, 0]} castShadow>
            <torusGeometry args={[0.3, 0.025, 10, 24, Math.PI]} />
            <meshStandardMaterial
              color="#2ec4b6"
              metalness={0.5}
              roughness={0.3}
            />
          </mesh>
          {[-0.3, 0.3].map((x) => (
            <Tube
              key={x}
              a={[x, 0, 0]}
              b={[x, 0.62, 0]}
              r={0.025}
              c="#2ec4b6"
              metal={0.5}
            />
          ))}
        </group>
      ))}
    </group>
  );
}

const mangoGeometry = new THREE.SphereGeometry(0.14, 14, 10);

// A smooth, tapering limb along a curve (Dec 21, Ocee: the trunk-to-branch
// joins were hard cylinder ends). Each branch starts inside the trunk at
// nearly the trunk's own width and narrows as it leaves, so the fork blends.
function taperedLimb(points: V3[], r0: number, r1: number, seg = 40, radial = 28, belly = 0) {
  const curve = new THREE.CatmullRomCurve3(points.map((q) => new THREE.Vector3(...q)));
  const frames = curve.computeFrenetFrames(seg, false);
  const pos: number[] = [];
  const idx: number[] = [];
  const p = new THREE.Vector3();
  for (let i = 0; i <= seg; i++) {
    const t = i / seg;
    curve.getPointAt(t, p);
    // ease the taper so the base stays full and the tip narrows late
    // `belly` swells the middle outward, so a trunk reads full, not pinched
    const r = r0 + (r1 - r0) * t * t + belly * Math.sin(Math.PI * t);
    const N = frames.normals[i], B = frames.binormals[i];
    // one vertex per angle (no duplicated seam column): a doubled seam split
    // the normals and the ink pass drew it as a dark line down the trunk
    for (let j = 0; j < radial; j++) {
      const a = (j / radial) * Math.PI * 2;
      const c = Math.cos(a), s = Math.sin(a);
      pos.push(p.x + r * (c * N.x + s * B.x), p.y + r * (c * N.y + s * B.y), p.z + r * (c * N.z + s * B.z));
    }
  }
  for (let i = 0; i < seg; i++)
    for (let j = 0; j < radial; j++) {
      const a = i * radial + j, a1 = i * radial + ((j + 1) % radial);
      const b = a + radial, b1 = a1 + radial;
      // counter-clockwise seen from outside, so the faces (and normals)
      // point outward; the reverse showed the trunk's inside as a dark shell
      idx.push(a, a1, b, b, a1, b1);
    }
  // round the tip shut
  const tip = pos.length / 3;
  curve.getPointAt(1, p);
  pos.push(p.x, p.y, p.z);
  const last = seg * radial;
  for (let j = 0; j < radial; j++) idx.push(last + ((j + 1) % radial), last + j, tip);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

const BARK = "#7a5440";
// trunk and limbs of the mango tree, in the tree's local frame
const mangoWood = () =>
  cached("mango-wood", () =>
    mergeGeometries([
      // trunk: rises out of the planter soil, narrowing into the fork
      taperedLimb([[0, 0.08, 0], [0.01, 0.8, 0], [0.04, 1.45, 0], [0.05, 1.85, 0]], 0.21, 0.18, 40, 28, 0.03),
      // three main limbs, each starting inside the trunk below the fork
      taperedLimb([[0.03, 1.3, 0.0], [-0.05, 1.7, 0.04], [-0.35, 2.15, 0.13], [-0.6, 2.5, 0.2]], 0.14, 0.06),
      taperedLimb([[0.05, 1.3, 0.0], [0.15, 1.72, -0.05], [0.38, 2.2, -0.14], [0.6, 2.6, -0.2]], 0.14, 0.06),
      taperedLimb([[0.04, 1.35, 0.02], [0.06, 1.8, 0.14], [0.08, 2.3, 0.34], [0.1, 2.8, 0.5]], 0.13, 0.055),
    ])!,
  );

// lowest canopy clump height kept (local): below it the leaves crowded the chameleon
const LOW_LEAVES = 2.15;

// Mango tree: thick trunk, dense rounded canopy and ripe mangoes hanging from it.
export function MangoTree() {
  // Each mango hangs from the underside of a real canopy sphere, so none float.
  const mangoes = useMemo(() => {
    // (Dec 21, Ocee: no leaves or mangoes down at the chameleon's height)
    const spheres = [
      ...leafPoints([0, 3.0, 0], 18, 1.35, 0.6),
      ...leafPoints([0, 2.5, 0], 8, 1.5, 0.42).filter((q) => q[1] >= LOW_LEAVES),
    ];
    let seed = 11;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const colors = ["#ffb703", "#fb8500", "#f26a1b", "#e63946", "#ffb703", "#a7c957"];
    return Array.from({ length: 26 }, () => {
      const [x, y, z, r] = spheres[Math.floor(rnd() * spheres.length)];
      // a point on the lower half of the sphere, facing outward
      const az = rnd() * Math.PI * 2;
      const el = -(0.35 + rnd() * 0.75); // radians below the equator
      const d = r * 0.66; // just outside the dense core, inside the leaves
      return {
        p: [x + Math.cos(az) * Math.cos(el) * d, y + Math.sin(el) * d - 0.04, z + Math.sin(az) * Math.cos(el) * d] as V3,
        c: colors[Math.floor(rnd() * colors.length)],
        tilt: (rnd() - 0.5) * 0.6,
      };
    }).filter((m) => m.p[1] >= 2.05);
  }, []);
  return (
    <group>
      <group position={[5.5, 0, FRONT + 1.6]}>
        {/* raised round planter the trunk rises out of (Dec 21, Ocee:
            replaces the flared roots) */}
        {/* a raised ring: outer wall, inner wall, cream rim, and dark soil
            filled up near the rim, with the trunk rising out of it */}
        <mesh position={[0, 0.13, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.42, 0.46, 0.26, 56, 1, true]} />
          <meshStandardMaterial color="#f2b49b" roughness={0.9} />
        </mesh>
        <mesh position={[0, 0.13, 0]} receiveShadow>
          <cylinderGeometry args={[0.38, 0.38, 0.26, 56, 1, true]} />
          <meshStandardMaterial color="#d9997f" roughness={0.9} side={THREE.BackSide} />
        </mesh>
        <mesh position={[0, 0.26, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <torusGeometry args={[0.4, 0.03, 10, 56]} />
          <meshStandardMaterial color="#fff6ec" roughness={0.8} />
        </mesh>
        <mesh position={[0, 0.22, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <circleGeometry args={[0.385, 48]} />
          <meshStandardMaterial color="#5b3a29" roughness={1} />
        </mesh>
        {/* trunk + main limbs: one smooth, tapering mesh */}
        <mesh geometry={mangoWood()} castShadow receiveShadow>
          <meshStandardMaterial color={BARK} roughness={0.9} />
        </mesh>
        {/* canopy */}
        <Leaves
          at={[0, 3.0, 0]}
          n={18}
          spread={1.35}
          size={0.6}
          color="#2f8f46"
        />
        <Leaves
          at={[0, 3.7, 0]}
          n={8}
          spread={0.9}
          size={0.5}
          color="#74c75c"
        />
        <Leaves
          at={[0, 2.5, 0]}
          n={8}
          spread={1.5}
          size={0.42}
          color="#2a7a3f"
          above={LOW_LEAVES}
        />
        {/* (Dec 21, Ocee: the low branch's leaf clump that hung over the
            bench is gone, and its branch with it) */}
        {/* mangoes */}
        {/* all mangoes in one draw call, all stems in another */}
        <Instanced
          geometry={mangoGeometry}
          roughness={0.4}
          castShadow
          items={mangoes.map((m) => ({
            p: [m.p[0], m.p[1] - 0.077, m.p[2]] as V3,
            s: [0.48, 0.64, 0.448] as V3, // 64% of the first size (two 20% trims)
            r: [0, 0, m.tilt] as V3,
            c: m.c,
          }))}
        />
        <Instanced
          geometry={unitCylinder}
          roughness={0.8}
          items={mangoes.map((m) => ({
            p: [m.p[0], m.p[1] + 0.12, m.p[2]] as V3,
            s: [0.01, 0.22, 0.01] as V3,
            c: "#5b3a29",
          }))}
        />
      </group>
      {/* bench under the tree */}
      <group position={[3.95, 0.12, FRONT + 2.3]}>
        <Box p={[0, 0.42, 0]} s={[1.4, 0.08, 0.4]} c={C.wood} surface="wood" />
        <Box p={[0, 0.7, -0.18]} s={[1.4, 0.35, 0.06]} c={C.wood} surface="wood" />
        {[-0.6, 0.6].map((x) => (
          <Box key={x} p={[x, 0.2, 0]} s={[0.06, 0.4, 0.36]} c={C.iron} />
        ))}
        {/* a girl reading on the bench */}
        <AvatarErrorBoundary fallback={<Reader position={[0.25, 0, 0.02]} />}>
          <Suspense fallback={<Reader position={[0.25, 0, 0.02]} />}>
            <Deferred ms={12000} atStop={3} fallback={<Reader position={[0.25, 0, 0.02]} />}>
              <ReaderAvatar position={[0.25, 0, 0.02]} />
            </Deferred>
          </Suspense>
        </AvatarErrorBoundary>
        {/* desktop: warm sunlit-sidewalk bounce on her face and book under the canopy */}
        {!LITE && <pointLight position={[0.25, 1.2, 0.95]} intensity={0.6 * light.rooms} distance={2.6} decay={2} color="#fff0d8" />}
        {/* one ripe mango resting on the bench */}
        <mesh position={[-0.35, 0.497, 0.04]} scale={[0.48, 0.64, 0.448]} rotation={[0, 0.4, 1.3]} castShadow>
          <sphereGeometry args={[0.08, 32, 24]} />
          <meshStandardMaterial color="#fb8500" roughness={0.45} />
        </mesh>
      </group>
    </group>
  );
}

// Community garden on the ground in front of the bike rack: raised beds,
// veggies, sunflowers, a vine trellis along the back and a sign.
export function CommunityGarden({ position }: { position: V3 }) {
  // crushed-limestone bed that fades softly into the sand (no hard edge)
  const gravel = useMemo(
    () =>
      canvasTexture(256, 256, (g) => {
        const grad = g.createRadialGradient(128, 128, 70, 128, 128, 127);
        grad.addColorStop(0, "rgba(160,142,112,1)");
        grad.addColorStop(0.7, "rgba(160,142,112,0.9)");
        grad.addColorStop(1, "rgba(160,142,112,0)");
        g.fillStyle = grad;
        g.fillRect(0, 0, 256, 256);
        let seed = 9;
        const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
        for (let i = 0; i < 2500; i++) {
          const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * 100;
          g.fillStyle = rnd() > 0.5 ? "rgba(225,214,190,0.55)" : "rgba(110,95,75,0.45)";
          g.fillRect(128 + Math.cos(a) * r, 128 + Math.sin(a) * r, 2, 2);
        }
      }),
    [],
  );
  // garden sign in both languages; it follows the page's EN/ES toggle
  const signs = useMemo(() => {
    const make = (big: string, small: string) =>
      canvasTexture(512, 160, (g) => {
        g.fillStyle = "#fff6ec";
        g.beginPath();
        g.roundRect(0, 0, 512, 160, 24);
        g.fill();
        g.strokeStyle = "#1fab89";
        g.lineWidth = 8;
        g.beginPath();
        g.roundRect(6, 6, 500, 148, 20);
        g.stroke();
        g.fillStyle = "#1fab89";
        g.font = "bold 58px system-ui, sans-serif";
        g.textAlign = "center";
        g.textBaseline = "middle";
        g.fillText(big, 256, 56);
        g.font = "bold 40px system-ui, sans-serif";
        g.fillStyle = "#ff8a5c";
        g.fillText(small, 256, 116);
      });
    return { es: make("HUERTA", "comunitaria 🌱"), en: make("COMMUNITY", "garden 🌱") };
  }, []);
  const signMat = useRef<THREE.MeshStandardMaterial>(null);
  useLangMap(signMat, signs);
  const beds = [-0.95, 0, 0.95];
  return (
    <group position={position}>
      {/* gravel ground patch */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0.01, 0]}
        receiveShadow
      >
        <circleGeometry args={[2.4, 48]} />
        <meshStandardMaterial map={gravel} roughness={1} transparent opacity={0.5} depthWrite={false} />
      </mesh>
      {beds.map((x, bi) => (
        <group key={x} position={[x, 0, 0]}>
          {/* raised bed */}
          <Box p={[0, 0.2, 0]} s={[0.7, 0.4, 2.4]} c="#c99a6b" />
          <Box p={[0, 0.39, 0]} s={[0.6, 0.04, 2.3]} c="#5c3d2e" sharp />
          {/* crops */}
          {Array.from({ length: 5 }, (_, i) => {
            const z = -0.95 + i * 0.47;
            if (bi === 0)
              return (
                <Leaves
                  key={i}
                  at={[0, 0.5, z]}
                  n={3}
                  spread={0.12}
                  size={0.1}
                  color="#a7e36b"
                />
              );
            if (bi === 1)
              return (
                <group key={i} position={[0, 0.42, z]}>
                  <Tube
                    a={[0, 0, 0]}
                    b={[0, 0.5, 0]}
                    r={0.01}
                    c="#d9b38c"
                    metal={0}
                  />
                  <Leaves at={[0, 0.35, 0]} n={4} spread={0.14} size={0.08} />
                  {[0.2, 0.32, 0.44].map((y, k) => (
                    <mesh key={k} position={[k % 2 ? 0.06 : -0.06, y, 0.05]}>
                      <sphereGeometry args={[0.045, 10, 8]} />
                      <meshStandardMaterial color="#e63946" roughness={0.35} />
                    </mesh>
                  ))}
                </group>
              );
            return (
              <group key={i} position={[0, 0.42, z]}>
                <Leaves
                  at={[0, 0.06, 0]}
                  n={2}
                  spread={0.06}
                  size={0.07}
                  color="#3ddc97"
                />
                <mesh position={[0, 0.02, 0.08]} rotation={[0.3, 0, 0]}>
                  <coneGeometry args={[0.025, 0.14, 8]} />
                  <meshStandardMaterial color="#fb8500" />
                </mesh>
              </group>
            );
          })}
        </group>
      ))}
      {/* sunflowers: a fourth straight row, parallel to the beds and the same
          0.95 apart, five plants spaced like the crops in the beds */}
      {([1.55, 1.3, 1.45, 1.4, 1.5]).map((h, i) => [-1.9, -0.95 + i * 0.475, h] as V3).map(([x, z, h], i) => (
        <Sunflower key={i} p={[x, 0, z]} h={h} seed={i + 1} faceSun={sunFacing([position[0] + x, h, position[2] + z], i)} />
      ))}
      {/* vine trellis along the back of the beds */}
      <group position={[0, 0, -1.5]}>
        {[-1.3, -0.45, 0.45, 1.3].map((x) => (
          <Box key={x} p={[x, 0.9, 0]} s={[0.07, 1.8, 0.07]} c={C.wood} />
        ))}
        <Box p={[0, 1.83, 0]} s={[2.75, 0.07, 0.2]} c={C.wood} />
        {/* lattice slats the vines climb */}
        {[0.55, 0.95, 1.35].map((y) => (
          <Box key={y} p={[0, y, 0]} s={[2.6, 0.03, 0.03]} c={C.wood} />
        ))}
        {/* vines: kept tight so every leaf sits on the frame, none floating
            off to the side */}
        {[-0.9, 0, 0.9].map((x) => (
          <Leaves key={`t${x}`} at={[x, 1.9, 0]} n={5} spread={0.36} size={0.12} tight />
        ))}
        <Leaves at={[-1.3, 1.2, 0.05]} n={3} spread={0.1} size={0.1} tight />
        <Leaves at={[-0.45, 0.8, 0.05]} n={3} spread={0.12} size={0.1} tight />
        <Leaves at={[0.45, 1.5, 0.05]} n={3} spread={0.1} size={0.1} tight />
        <Leaves at={[1.3, 1.0, 0.05]} n={3} spread={0.12} size={0.1} tight />
      </group>
      {/* sign + watering can */}
      <group position={[-1.2, 0, 1.75]} rotation={[0, -0.95, 0]}>
        <Tube a={[0, 0, 0]} b={[0, 0.7, 0]} r={0.025} c="#c99a6b" metal={0} />
        <mesh position={[0, 0.85, 0.03]} userData={{ dynamic: true }}>
          <planeGeometry args={[0.88, 0.28]} />
          <meshStandardMaterial ref={signMat} map={signs.en} side={THREE.DoubleSide} />
        </mesh>
      </group>
      <group position={[0.5, 0, 1.0]}>
        <mesh position={[0, 0.12, 0]}>
          <cylinderGeometry args={[0.1, 0.11, 0.22, 16]} />
          <meshStandardMaterial
            color="#2ec4b6"
            metalness={0.4}
            roughness={0.4}
          />
        </mesh>
        <Tube a={[0.08, 0.1, 0]} b={[0.25, 0.25, 0]} r={0.015} c="#2ec4b6" />
      </group>
    </group>
  );
}

// A palm frond: a long leaf that tapers to a point and arcs downward,
// with a fold down the middle. Built once and shared by every palm.
export const frondGeometry = (() => {
  const g = new THREE.PlaneGeometry(2.4, 1.15, 18, 4);
  g.rotateX(-Math.PI / 2);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) + 1.2; // 0 at the trunk → 2.4 at the tip
    const t = x / 2.4;
    // leaflets in the texture taper the frond; the card itself stays wide
    const z = pos.getZ(i) * (1 - t * 0.2);
    const y = 0.5 * t - 1.25 * t * t - Math.abs(z) * 0.55; // arc + V fold
    pos.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals();
  // B10: soften the V-fold normals upward so each palm frond shades as 2 clean
  // flat tone masses (lit upper arch, shaded drooping tip) instead of sharp creases.
  const nrm = g.attributes.normal;
  const v = new THREE.Vector3();
  for (let i = 0; i < nrm.count; i++) {
    const t = pos.getX(i) / 2.4;
    v.set(t * 0.45, 1.0 - t * 0.35, nrm.getZ(i) * 0.25).normalize();
    nrm.setXYZ(i, v.x, v.y, v.z);
  }
  return g;
})();

// Palm tree: a gently curved, ringed trunk with drooping fronds.
const frondMats = ["#1f9a6e", "#34b97f", "#2aa877"].map(
  (c) =>
    new THREE.MeshStandardMaterial({
      color: c,
      map: frondTexture(),
      alphaTest: 0.5,
      roughness: 0.65,
      side: THREE.DoubleSide,
    }),
);
const frondMat = (i: number) => frondMats[i];
// Smooth, gently curved palm trunk that tapers upward, with the ridged leaf
// scars real palms have. Cached per height/lean.
const trunkCache = new Map<string, THREE.BufferGeometry>();
function palmTrunk(height: number, lean: number) {
  const key = `${height}|${lean}`;
  let g = trunkCache.get(key);
  if (g) return g;
  const rings = 32;
  const sides = 10;
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= rings; i++) {
    const t = i / rings;
    const cx = Math.sin(t * 1.4) * lean * height * 0.5;
    const cy = t * height;
    const ridge = 1 + 0.07 * Math.pow(Math.abs(Math.sin(t * Math.PI * 26)), 3);
    const r = (0.22 - t * 0.08 + (t < 0.06 ? (0.06 - t) * 1.5 : 0)) * ridge;
    for (let j = 0; j <= sides; j++) {
      const a = (j / sides) * Math.PI * 2;
      pos.push(cx + Math.cos(a) * r, cy, Math.sin(a) * r);
      uv.push(j / sides, t);
    }
  }
  for (let i = 0; i < rings; i++)
    for (let j = 0; j < sides; j++) {
      const a = i * (sides + 1) + j;
      const b = a + sides + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  trunkCache.set(key, g);
  return g;
}

// Banded bark with plum-inked leaf scars, shared by every palm.
let barkMat: THREE.MeshStandardMaterial | null = null;
function palmBarkMat() {
  if (barkMat) return barkMat;
  const map = canvasTexture(64, 512, (g) => {
    g.fillStyle = "#cfa982";
    g.fillRect(0, 0, 64, 512);
    for (let i = 0; i < 28; i++) {
      const y = (i + 0.5) * (512 / 28);
      // lighter band, then a wavy plum scar line under it
      g.fillStyle = "rgba(240,214,176,0.35)";
      g.fillRect(0, y - 9, 64, 6);
      g.strokeStyle = "rgba(42,27,61,0.42)";
      g.lineWidth = 2.2;
      g.beginPath();
      for (let x = 0; x <= 64; x += 8) {
        const yy = y + Math.sin(x * 0.2 + i * 1.7) * 1.6;
        if (x === 0) g.moveTo(x, yy);
        else g.lineTo(x, yy);
      }
      g.stroke();
    }
  });
  map.wrapS = THREE.RepeatWrapping;
  barkMat = new THREE.MeshStandardMaterial({ map, roughness: 0.92 });
  barkMat.userData.surface = "wood";
  return barkMat;
}

export function Palm({
  position,
  height = 5,
  lean = 0.12,
  turn = 0,
}: {
  position: V3;
  height?: number;
  lean?: number;
  turn?: number;
}) {
  const fronds = 11;
  return (
    <group position={position} rotation={[0, turn, 0]}>
      <mesh
        geometry={palmTrunk(height, lean)}
        material={palmBarkMat()}
        castShadow
        receiveShadow
      />
      <group position={[Math.sin(1.4) * lean * height * 0.5, height, 0]}>
        {Array.from({ length: fronds }, (_, i) => (
          <group
            key={i}
            rotation={[0, (i / fronds) * Math.PI * 2 + (i % 2) * 0.2, 0]}
          >
            <mesh
              geometry={frondGeometry}
              rotation={[0.15 * ((i % 3) - 1), 0, 0.15 - (i % 3) * 0.12]}
              scale={0.85 + (i % 3) * 0.1}
              castShadow
            >
              <primitive object={frondMat(i % 3)} attach="material" />
            </mesh>
          </group>
        ))}
        {[0, 2.1, 4.2].map((a) => (
          <mesh
            key={a}
            position={[Math.cos(a) * 0.18, -0.15, Math.sin(a) * 0.18]}
          >
            <sphereGeometry args={[0.12, 12, 12]} />
            <meshStandardMaterial color="#8a5a44" roughness={0.8} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

export function Palms() {
  const spots: { p: V3; h: number; lean: number; turn: number }[] = [
    { p: [-6.6, 0, -4.6], h: 5.4, lean: 0.14, turn: 2.6 },
    { p: [-4.6, 0, -5.2], h: 6.4, lean: 0.1, turn: 3.4 },
    { p: [6.9, 0, -2.4], h: 6.0, lean: 0.16, turn: 0.4 },
    { p: [8.6, 0, 4.8], h: 4.8, lean: 0.18, turn: 0 },
    { p: [-10, 0, -8], h: 7.0, lean: 0.1, turn: 2.8 },
    { p: [12, 0, -10], h: 6.6, lean: 0.12, turn: 0.2 },
    { p: [-15.8, 0, 1.2], h: 5.8, lean: 0.15, turn: 3.0 },
  ];
  return (
    <>
      {spots.map((s, i) => (
        <Palm key={i} position={s.p} height={s.h} lean={s.lean} turn={s.turn} />
      ))}
    </>
  );
}

// ── Sustainability details ────────────────────────────────────────
// Rain chain from the roof into a barrel.
export function RainCatcher({ position }: { position: V3 }) {
  // (no falling drops: they blinked in and out beside the door)
  return (
    <group position={position}>
      {/* gutter spout */}
      <Box p={[0, 3.35, -0.15]} s={[0.12, 0.08, 0.4]} c={C.cornice} />
      {/* chain of cups */}
      {Array.from({ length: 11 }, (_, i) => (
        <mesh key={i} position={[0, 3.2 - i * 0.22, 0]}>
          <cylinderGeometry args={[0.06, 0.035, 0.1, 10]} />
          <meshStandardMaterial
            color="#d4a373"
            metalness={0.8}
            roughness={0.3}
          />
        </mesh>
      ))}
      {/* barrel */}
      <mesh position={[0, 0.55, 0]} castShadow>
        <cylinderGeometry args={[0.32, 0.3, 0.8, 20]} />
        <meshStandardMaterial color="#2ec4b6" roughness={0.6} />
      </mesh>
      {/* staves round the barrel: flat strips 2 mm proud of it, leaning with
          its taper. As raised boxes their edges were too shallow to ink all
          the way, and the line broke into crawling dashes */}
      {Array.from({ length: 8 }, (_, i) => (
        <group key={i} position={[0, 0.55, 0]} rotation={[0, (i / 8) * Math.PI * 2 + Math.PI / 8, 0]}>
          <mesh position={[0, 0, 0.3125]} rotation={[0.025, 0, 0]} receiveShadow>
            <planeGeometry args={[0.05, 0.78]} />
            <meshStandardMaterial color="#1f9488" roughness={0.9} />
          </mesh>
        </group>
      ))}
      {[0.3, 0.8].map((y) => (
        <mesh key={y} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.325, 0.015, 6, 24]} />
          <meshStandardMaterial color="#ffffff" />
        </mesh>
      ))}
      <mesh position={[0, 0.955, 0]}>
        <cylinderGeometry args={[0.3, 0.3, 0.02, 20]} />
        <meshStandardMaterial color="#5fd0c3" />
      </mesh>
      {/* brass level gauge on the front */}
      <group position={[0, 0.68, 0.326]}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.06, 0.06, 0.012, 20]} />
          <meshStandardMaterial color="#c8a04a" metalness={0.8} roughness={0.3} />
        </mesh>
        <mesh position={[0, 0, 0.0065]}>
          <circleGeometry args={[0.048, 20]} />
          <meshStandardMaterial color="#fff4dc" roughness={0.6} />
        </mesh>
        <Box p={[0.012, 0.012, 0.009]} r={[0, 0, -0.8]} s={[0.004, 0.036, 0.002]} c="#2a1b3d" sharp />
      </group>
      {/* tap for the garden */}
      <Box
        p={[0, 0.3, 0.33]}
        s={[0.05, 0.05, 0.08]}
        c="#d4a373"
        metalness={0.8}
      />
    </group>
  );
}

// Round cream badges with a plum-inked pictogram: paper sheet (blue bin),
// bottle (yellow), jar (green).
const badgeMats: THREE.MeshStandardMaterial[] = [];
function binBadge(i: number) {
  if (badgeMats[i]) return badgeMats[i];
  const map = canvasTexture(128, 128, (g) => {
    g.clearRect(0, 0, 128, 128);
    g.fillStyle = "#fffaf0";
    g.strokeStyle = "#2a1b3d";
    g.lineWidth = 6;
    g.beginPath();
    g.arc(64, 64, 58, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.lineWidth = 5;
    g.lineJoin = "round";
    g.beginPath();
    if (i === 0) {
      // sheet with a folded corner and text lines
      g.moveTo(42, 30); g.lineTo(76, 30); g.lineTo(88, 42); g.lineTo(88, 98); g.lineTo(42, 98); g.closePath();
      g.moveTo(76, 30); g.lineTo(76, 42); g.lineTo(88, 42);
      for (const y of [56, 68, 80]) { g.moveTo(50, y); g.lineTo(80, y); }
    } else if (i === 1) {
      // bottle
      g.moveTo(58, 24); g.lineTo(70, 24); g.lineTo(70, 40);
      g.quadraticCurveTo(84, 48, 84, 62); g.lineTo(84, 100); g.lineTo(44, 100); g.lineTo(44, 62);
      g.quadraticCurveTo(44, 48, 58, 40); g.closePath();
      g.moveTo(48, 70); g.lineTo(80, 70);
    } else {
      // jar with a lid
      g.rect(48, 30, 32, 10);
      g.moveTo(46, 44); g.lineTo(82, 44); g.quadraticCurveTo(90, 46, 90, 56); g.lineTo(90, 92);
      g.quadraticCurveTo(90, 100, 82, 100); g.lineTo(46, 100); g.quadraticCurveTo(38, 100, 38, 92);
      g.lineTo(38, 56); g.quadraticCurveTo(38, 46, 46, 44);
    }
    g.stroke();
  });
  return (badgeMats[i] = new THREE.MeshStandardMaterial({ map, transparent: true, alphaTest: 0.5, roughness: 0.6 }));
}

// Recycling bins (blue paper, yellow plastic, green glass) and a compost box.
export function Bins({ position }: { position: V3 }) {
  const bins: [string, string][] = [
    ["#3a86ff", "PAPEL"],
    ["#ffbe0b", "PLÁSTICO"],
    ["#38b000", "VIDRIO"],
  ];
  return (
    <group position={position}>
      {bins.map(([c], i) => (
        <group key={c} position={[i * 0.42, 0, 0]}>
          <Box p={[0, 0.33, 0]} s={[0.36, 0.54, 0.36]} c={c} roughness={0.5} />
          <Box
            p={[0, 0.63, -0.02]}
            s={[0.39, 0.05, 0.4]}
            c={c}
            roughness={0.5}
          />
          {/* inked badge: what goes in this bin */}
          <mesh position={[0, 0.36, 0.184]} material={binBadge(i)}>
            <planeGeometry args={[0.19, 0.19]} />
          </mesh>
        </group>
      ))}
      {/* compost box: wooden slats with soil and a sprout */}
      <group position={[1.35, 0, 0]}>
        {[0.12, 0.26, 0.4].map((y) => (
          <Box key={y} p={[0, y, 0]} s={[0.5, 0.1, 0.45]} c="#c99a6b" />
        ))}
        {[-0.24, 0.24].map((x) =>
          [-0.21, 0.21].map((z) => (
            <Box
              key={`${x}${z}`}
              p={[x, 0.26, z]}
              s={[0.04, 0.5, 0.04]}
              c="#a5784f"
            />
          )),
        )}
        <Box p={[0, 0.44, 0]} s={[0.44, 0.04, 0.4]} c="#5c3d2e" />
        <Leaves at={[0.05, 0.55, 0]} n={3} spread={0.08} size={0.06} />
      </group>
    </group>
  );
}

// ── Everglades swamp around the island ────────────────────────────
export const SAWGRASS = ["#9cae54", "#b5b862", "#7f9a45", "#c2b46a"];

// The whole sawgrass field is one instanced mesh: every blade is a thin
// tilted cone (base at the origin), with its own height and colour.
const bladeGeometry = new THREE.ConeGeometry(0.04, 1, 4).translate(0, 0.5, 0);
const padGeometry = new THREE.CircleGeometry(1, 14, 0.3, Math.PI * 2 - 0.3);
const flowerGeometry = new THREE.ConeGeometry(0.07, 0.08, 6);
export function SawgrassField({
  clumps,
  blades = 6,
}: {
  clumps: { p: V3; h: number }[];
  blades?: number;
}) {
  const items = useMemo(() => {
    const out: Inst[] = [];
    clumps.forEach(({ p, h }) => {
      for (let i = 0; i < blades; i++) {
        const a = (i / blades) * Math.PI * 2 + p[0];
        const bh = h * (0.8 + (i % 3) * 0.2);
        out.push({
          p: [p[0] + Math.cos(a) * 0.12, p[1], p[2] + Math.sin(a) * 0.12],
          r: [Math.sin(a) * 0.35, 0, Math.cos(a) * 0.35],
          s: [1, bh, 1],
          c: SAWGRASS[i % 4],
        });
      }
    });
    return out;
  }, [clumps, blades]);
  return <Instanced geometry={bladeGeometry} items={items} roughness={1} />;
}

// Bald cypress: flared trunk, layered flat canopy, hanging Spanish moss.
export function Cypress({ at, h = 7 }: { at: V3; h?: number }) {
  return (
    <group position={at}>
      <mesh position={[0, 0.5, 0]}>
        <coneGeometry args={[0.7, 1.2, 10]} />
        <meshStandardMaterial color="#6b5446" roughness={1} />
      </mesh>
      {/* trunk tapers and ends inside the crown, so no bare stump shows */}
      <Tube a={[0, 0, 0]} b={[0, h * 0.6, 0]} r={0.28} c="#6b5446" metal={0} />
      <Tube a={[0, h * 0.58, 0]} b={[0.05, h * 0.9, 0]} r={0.17} c="#6b5446" metal={0} />
      {/* a few limbs reaching out into the foliage */}
      {[
        [1.0, 0.62, 0.3],
        [-0.9, 0.7, -0.2],
        [0.5, 0.8, -0.6],
        [-0.4, 0.86, 0.6],
      ].map(([x, t, z], i) => (
        <Tube key={i} a={[0, h * (t - 0.08), 0]} b={[x, h * t, z]} r={0.07} c="#6b5446" metal={0} />
      ))}
      {/* flat-topped tiers of feathery foliage, with a full crown on top */}
      {[0.55, 0.68, 0.8, 0.92].map((t, i) => (
        <Leaves
          key={t}
          at={[i % 2 ? 0.3 : -0.2, h * t, 0]}
          n={9 - i}
          spread={1.25 - i * 0.12}
          size={0.6 - i * 0.04}
          color={["#4f7a3a", "#5f8a44", "#6e9a4c", "#77a352"][i]}
          density={1}
        />
      ))}
      <Leaves at={[0.05, h * 0.99, 0]} n={7} spread={0.75} size={0.55} color="#6e9a4c" density={1} />
      {/* Spanish moss: two crossed cut-out cards per strand */}
      {[-1.2, -0.5, 0.4, 1.1].map((x, i) => (
        <group key={x} position={[x, h * 0.55 - 0.75, (i % 2) * 0.6 - 0.3]} rotation={[0, i * 0.9, 0]}>
          {[0, Math.PI / 2].map((r) => (
            <mesh key={r} rotation={[0, r, 0]} material={mossMat()}>
              <planeGeometry args={[0.45, 1.35]} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
}

// Hanging Spanish moss: grey-green tendrils with a thin plum ink edge.
let mossM: THREE.MeshStandardMaterial | null = null;
function mossMat() {
  if (mossM) return mossM;
  const map = canvasTexture(128, 256, (g) => {
    g.clearRect(0, 0, 128, 256);
    g.lineCap = "round";
    for (let k = 0; k < 2; k++)
      for (let i = 0; i < 16; i++) {
        const x0 = 14 + ((i * 37) % 100);
        const len = 120 + ((i * 53) % 120);
        g.strokeStyle = k === 0 ? "rgba(42,27,61,0.55)" : "#8ea082";
        g.lineWidth = k === 0 ? 5 : 3;
        g.beginPath();
        g.moveTo(x0, 0);
        for (let y = 0; y <= len; y += 12)
          g.lineTo(x0 + Math.sin(y * 0.05 + i) * 6 * (y / len), y);
        g.stroke();
      }
    // a denser clump at the top where it hangs from the branch
    g.fillStyle = "#8ea082";
    g.beginPath();
    g.ellipse(64, 10, 54, 14, 0, 0, Math.PI * 2);
    g.fill();
  });
  mossM = new THREE.MeshStandardMaterial({
    map,
    alphaTest: 0.4,
    side: THREE.DoubleSide,
    roughness: 1,
  });
  return mossM;
}

// American alligator. `swimming` sinks it so only the head ridge and back show.
// ── American alligator ─────────────────────────────────────────────
// Smooth sculpted shapes with an armoured scute texture (also used as a bump
// map), dark olive back fading to a cream belly, a hinged head: the upper jaw
// tips up and the lower jaw drops, each carrying its own skin, teeth, palate
// and tongue, so the whole mouth opens together.
// Dec 21 (Ocee): an Everglades gator, drawn the Moebius way: long, low and
// slim (no pot belly), near-black olive back over a pale belly in two flat
// bands, light texture so the ink outline carries the form.
const GATOR_TOP = new THREE.Color("#2f3626");
// a muted olive-tan belly (Ocee, Dec 21: the pale cream stood out too much
// when the basking gator shows its side)
const GATOR_BELLY = new THREE.Color("#6f6b4e");
let scuteTex: THREE.CanvasTexture | null = null;
function scutes() {
  if (scuteTex) return scuteTex;
  scuteTex = canvasTexture(256, 512, (g) => {
    g.fillStyle = "#6e6e6e";
    g.fillRect(0, 0, 256, 512);
    let seed = 3;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const rows = 22, cols = 10;
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < cols; c++) {
        const w = 256 / cols, h = 512 / rows;
        const x = c * w + (r % 2) * w * 0.5, y = r * h;
        const v = 150 + rnd() * 70;
        const grad = g.createRadialGradient(x + w / 2, y + h * 0.4, 1, x + w / 2, y + h / 2, w * 0.6);
        grad.addColorStop(0, `rgb(${v},${v},${v})`);
        grad.addColorStop(1, `rgb(${v * 0.55},${v * 0.55},${v * 0.55})`);
        g.fillStyle = grad;
        g.beginPath();
        g.roundRect(x + 1.5, y + 1.5, w - 3, h - 3, 4);
        g.fill();
      }
  });
  scuteTex.colorSpace = THREE.NoColorSpace;
  scuteTex.wrapS = scuteTex.wrapT = THREE.RepeatWrapping;
  return scuteTex;
}
let gatorMatCache: THREE.MeshStandardMaterial | null = null;
const gatorMat = () =>
  (gatorMatCache ??= new THREE.MeshStandardMaterial({
    map: scutes(),
    bumpMap: scutes(),
    bumpScale: 0.9,
    vertexColors: true,
    roughness: 0.8,
  }));

// A sphere with its poles along x, reshaped by `shape` (works in unit space),
// then coloured olive on top and cream underneath.
function gatorShape(
  key: string,
  shape: (x: number, y: number, z: number) => [number, number, number],
  bellyFrom = -0.25,
  segs: [number, number] = [32, 20],
) {
  return cached(`gator-${key}`, () => {
    const g = new THREE.SphereGeometry(1, segs[0], segs[1]);
    g.rotateZ(Math.PI / 2);
    const p = g.attributes.position;
    const col = new Float32Array(p.count * 3);
    const c = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const t = THREE.MathUtils.smoothstep(-y, -bellyFrom - 0.02, -bellyFrom + 0.22);
      c.copy(GATOR_TOP).lerp(GATOR_BELLY, t);
      col.set([c.r, c.g, c.b], i * 3);
      const [nx, ny, nz] = shape(x, y, z);
      p.setXYZ(i, nx, ny, nz);
    }
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    g.computeVertexNormals();
    return g;
  });
}
// body: a long, even, low trunk (no pot belly) with a flat underside
const gBody = () =>
  gatorShape("body2", (x, y, z) => {
    const w = 1 - 0.3 * Math.pow(Math.abs(x), 4);
    return [x, (y < 0 ? y * 0.4 : y) * w, z * w];
  });
// upper jaw: broad rounded snout (alligator, not crocodile), flat underside
const gUpper = () =>
  gatorShape(
    "upper",
    (x, y, z) => {
      const tip = THREE.MathUtils.smoothstep(x, -0.4, 1);
      const w = 1 - 0.3 * tip;
      const h = 1 - 0.55 * tip;
      return [x, (y < 0 ? y * 0.15 : y) * h, z * w];
    },
    0.6,
  );
const gLower = () =>
  gatorShape(
    "lower",
    (x, y, z) => {
      const tip = THREE.MathUtils.smoothstep(x, -0.4, 1);
      const w = 1 - 0.45 * tip;
      return [x, (y > 0 ? y * 0.12 : y) * (1 - 0.4 * tip), z * w];
    },
    0.2,
  );
const gLimb = () =>
  gatorShape("limb", (x, y, z) => [x, y * 0.8, z], 0.2);
// tiny back and neck scutes: low-poly is plenty at this size
const gScute = () =>
  gatorShape("scute", (x, y, z) => [x, y * 0.8, z], 0.2, [8, 6]);
const toothGeo = new THREE.ConeGeometry(0.008, 0.028, 6);

// teeth along both sides of a jaw (unit jaw space mapped to its scale)
function Teeth({ len, half, y, down }: { len: number; half: number; y: number; down: boolean }) {
  const items = useMemo<Inst[]>(() => {
    const out: Inst[] = [];
    for (let i = 0; i < 11; i++) {
      const u = -0.25 + (i / 10) * 1.15; // along the jaw, unit space
      const tip = THREE.MathUtils.smoothstep(u, -0.4, 1);
      const w = half * (1 - 0.45 * tip) * Math.sqrt(Math.max(0, 1 - u * u * 0.85));
      for (const sd of [-1, 1])
        out.push({
          p: [u * len, y, sd * w * 0.94],
          s: 1 + (i % 3 === 0 ? 0.4 : 0),
          r: [down ? Math.PI : 0, 0, 0],
          c: "#f1ead2",
        });
    }
    return out;
  }, [len, half, y, down]);
  return <Instanced geometry={toothGeo} items={items} roughness={0.4} />;
}

// A leg: upper and lower limb plus a splayed four-toed foot.
// capsule between two points (gator limbs)
const UPV = new THREE.Vector3(0, 1, 0);
function GLimbSeg({ a, b, r, m }: { a: V3; b: V3; r: number; m: THREE.Material }) {
  const { pos, quat, len } = useMemo(() => {
    const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b);
    const d = vb.clone().sub(va);
    return { pos: va.clone().add(vb).multiplyScalar(0.5), quat: new THREE.Quaternion().setFromUnitVectors(UPV, d.clone().normalize()), len: d.length() };
  }, [a, b]);
  const geo = cached(`gcap${r}|${len.toFixed(3)}`, () => new THREE.CapsuleGeometry(r, len, 6, 16));
  return <mesh geometry={geo} material={m} position={pos} quaternion={quat} castShadow />;
}
let legMatCache: THREE.MeshStandardMaterial | null = null;
const legMat = () => {
  if (legMatCache) return legMatCache;
  const t = scutes().clone();
  t.repeat.set(2, 2);
  t.needsUpdate = true;
  return (legMatCache = new THREE.MeshStandardMaterial({ map: t, bumpMap: t, bumpScale: 0.8, color: "#3c4530", roughness: 0.8 }));
};
// A leg: upper leg out sideways, lower leg down to a splayed four-toed foot.
function GatorLeg({ at, side, front }: { at: V3; side: 1 | -1; front: boolean }) {
  const d = front ? 1 : -1;
  const m = legMat();
  const sh: V3 = [0, 0, side * 0.08];
  const el: V3 = [0.05 * d, -0.03, side * 0.24];
  const ft: V3 = [0.09 * d, -0.125, side * 0.27];
  return (
    <group position={at}>
      <GLimbSeg a={sh} b={el} r={0.045} m={m} />
      <GLimbSeg a={el} b={ft} r={0.032} m={m} />
      <mesh position={ft} scale={[0.05, 0.014, 0.04]} material={m}>
        <sphereGeometry args={[1, 16, 10]} />
      </mesh>
      {[-0.55, -0.18, 0.18, 0.55].map((a) => (
        <GLimbSeg key={a} a={ft} b={[ft[0] + Math.cos(a) * 0.075 * d, ft[1] - 0.005, ft[2] + Math.sin(a) * 0.07 * side]} r={0.008} m={m} />
      ))}
    </group>
  );
}

export function Gator({ swimming = false }: { swimming?: boolean }) {
  const tail = useRef<THREE.Group>(null);
  const upper = useRef<THREE.Group>(null);
  const lower = useRef<THREE.Group>(null);
  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (tail.current)
      tail.current.children.forEach((seg, i) => {
        seg.rotation.y =
          Math.sin(t * (swimming ? 2.2 : 0.8) - i * 0.6) *
          (swimming ? 0.22 : 0.06);
      });
    // basking gape every 10 s: opens over 0.6 s, holds just half a second
    // (Ocee's ask), closes over 0.6 s
    const gc = t % 10;
    const open = swimming
      ? 0
      : gc < 1.1
        ? THREE.MathUtils.smoothstep(gc, 0, 0.6)
        : 1 - THREE.MathUtils.smoothstep(gc, 1.1, 1.7);
    // half the old gape (Ocee's ask): 0.32/0.14 rad became 0.16/0.07
    if (lower.current) lower.current.rotation.z = -open * 0.16;
    if (upper.current) upper.current.rotation.z = open * 0.07;
  });
  const mat = gatorMat();
  return (
    <group position={[0, swimming ? -0.18 : 0, 0]} userData={{ dynamic: true }}>
      {/* always far across the water: an outline there is under a pixel */}
      <StaticBatch outline={false}>
        {/* body */}
        <mesh geometry={gBody()} material={mat} position={[0, 0.15, 0]} scale={[1.2, 0.14, 0.27]} castShadow receiveShadow />
        {/* rows of raised, keeled back osteoderms */}
        {Array.from({ length: 12 }, (_, i) =>
          [-0.11, -0.065, -0.022, 0.022, 0.065, 0.11].map((z) => (
            <mesh key={`${i}${z}`} geometry={gScute()} material={mat} position={[0.9 - i * 0.165, 0.285 - z * z * 2.4 - Math.pow((i - 5) / 7, 2) * 0.03, z]} scale={[0.05, 0.026, 0.02]} />
          )),
        )}
        {/* neck */}
        <mesh geometry={gBody()} material={mat} position={[1.0, 0.17, 0]} scale={[0.26, 0.1, 0.2]} />
        {[0, 1, 2].map((i) => (
          <mesh key={i} geometry={gScute()} material={mat} position={[1.02 + i * 0.08, 0.28, (i % 2 ? 1 : -1) * 0.06]} scale={[0.035, 0.03, 0.03]} />
        ))}
        {/* head: both jaws hinge at the back of the skull */}
        <group position={[1.14, 0.18, 0]}>
          <group ref={upper} userData={{ dynamic: true }}>
            <mesh geometry={gUpper()} material={mat} position={[0.34, 0.01, 0]} scale={[0.46, 0.13, 0.2]} castShadow />
            {/* pale palate, upper teeth */}
            <mesh position={[0.32, -0.006, 0]} scale={[0.4, 0.01, 0.16]}>
              <sphereGeometry args={[1, 24, 10]} />
              <meshStandardMaterial color="#e8c7a6" roughness={0.7} />
            </mesh>
            <group position={[0.34, 0, 0]}>
              <Teeth len={0.46} half={0.2} y={-0.012} down />
            </group>
            {/* raised eyes with yellow-green irises and slit pupils */}
            {[-0.09, 0.09].map((z) => (
              <group key={z} position={[0.08, 0.1, z]}>
                <mesh geometry={gLimb()} material={mat} scale={[0.06, 0.04, 0.045]} />
                <mesh position={[0.025, 0.018, z > 0 ? 0.012 : -0.012]}>
                  <sphereGeometry args={[0.024, 16, 12]} />
                  <meshStandardMaterial color="#b8a93a" roughness={0.15} />
                </mesh>
                <mesh position={[0.045, 0.024, z > 0 ? 0.017 : -0.017]} rotation={[0, z > 0 ? -0.5 : 0.5, 0]}>
                  <boxGeometry args={[0.004, 0.026, 0.006]} />
                  <meshStandardMaterial color="#111" />
                </mesh>
              </group>
            ))}
            {/* nostril mound at the snout tip */}
            <mesh geometry={gLimb()} material={mat} position={[0.74, 0.055, 0]} scale={[0.05, 0.025, 0.05]} />
            {[-0.015, 0.015].map((z) => (
              <mesh key={z} position={[0.76, 0.075, z]}>
                <sphereGeometry args={[0.008, 8, 6]} />
                <meshStandardMaterial color="#14170e" />
              </mesh>
            ))}
          </group>
          <group ref={lower} position={[0, -0.005, 0]} userData={{ dynamic: true }}>
            <mesh geometry={gLower()} material={mat} position={[0.33, -0.012, 0]} scale={[0.45, 0.075, 0.19]} castShadow />
            {/* tongue + lower teeth */}
            <mesh position={[0.25, -0.006, 0]} scale={[0.3, 0.012, 0.12]}>
              <sphereGeometry args={[1, 24, 10]} />
              <meshStandardMaterial color="#d99f8a" roughness={0.6} />
            </mesh>
            <group position={[0.33, 0, 0]}>
              <Teeth len={0.45} half={0.19} y={0.008} down={false} />
            </group>
          </group>
        </group>
        {/* legs, splayed out to the sides */}
        <GatorLeg at={[0.62, 0.13, 0.16]} side={1} front />
        <GatorLeg at={[0.62, 0.13, -0.16]} side={-1} front />
        <GatorLeg at={[-0.68, 0.13, 0.16]} side={1} front={false} />
        <GatorLeg at={[-0.68, 0.13, -0.16]} side={-1} front={false} />
        {/* tail: chained segments that sway */}
        <group ref={tail} position={[-1.08, 0.14, 0]} userData={{ dynamic: true }}>
          <StaticBatch outline={false}>
            <TailSegment k={0} />
          </StaticBatch>
        </group>
      </StaticBatch>
    </group>
  );
}

export function TailSegment({ k }: { k: number }) {
  if (k > 6) return null;
  const s = 1 - k * 0.13;
  const mat = gatorMat();
  return (
    <group position={[k === 0 ? 0 : -0.3, 0, 0]}>
      <mesh geometry={gBody()} material={mat} position={[-0.16, 0, 0]} scale={[0.24, 0.12 * s, 0.14 * s]} castShadow />
      {/* double crest of upright scutes, merging into one toward the tip */}
      {(k < 3 ? [-0.05, 0.05] : [0]).map((z) => (
        <mesh key={z} position={[-0.16, 0.115 * s, z * s]} scale={[1, 1, 0.35]}>
          <coneGeometry args={[0.04 * s + 0.01, 0.07 * s + 0.02, 4]} />
          <meshStandardMaterial color="#20261a" roughness={0.8} />
        </mesh>
      ))}
      <TailSegment k={k + 1} />
    </group>
  );
}

const tmpDir = new THREE.Vector3();

// Swimming gator: glides along a line; at each end it sinks under the water,
// stays down for 5 seconds, then rises facing the other way and swims back.
const SINK = 1.6; // seconds to go under (and to come back up)
const UNDER = 5; // seconds out of sight
const DEPTH = 0.75;
export function SwimmingGator({
  from,
  to,
  speed = 0.05,
}: {
  from: V3;
  to: V3;
  speed?: number;
}) {
  const ref = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const ripple = useRef<THREE.Mesh>(null);
  const a = useMemo(() => new THREE.Vector3(...from), [from]);
  const b = useMemo(() => new THREE.Vector3(...to), [to]);
  const yaw = useMemo(() => {
    const d = tmpDir.subVectors(b, a);
    return Math.atan2(-d.z, d.x);
  }, [a, b]);
  useFrame((state) => {
    if (!ref.current || !body.current) return;
    const swim = 1 / speed; // seconds per leg
    const leg = swim + 2 * SINK + UNDER;
    const T = state.clock.elapsedTime % (2 * leg);
    const forward = T < leg;
    const s = forward ? T : T - leg;
    // position along the leg: swim, then hold still while it dives and rises
    const u = Math.min(s / swim, 1);
    const e = u * u * (3 - 2 * u);
    if (forward) ref.current.position.lerpVectors(a, b, e);
    else ref.current.position.lerpVectors(b, a, e);
    // dive at the far end, then come up already turned around
    let depth = 0;
    let turned = false;
    if (s > swim) {
      const d = s - swim;
      if (d < SINK) depth = THREE.MathUtils.smoothstep(d, 0, SINK);
      else if (d < SINK + UNDER) {
        depth = 1;
        turned = true;
      } else {
        depth = 1 - THREE.MathUtils.smoothstep(d - SINK - UNDER, 0, SINK);
        turned = true;
      }
    }
    const goingBack = forward ? turned : !turned;
    ref.current.rotation.y = yaw + (goingBack ? Math.PI : 0);
    body.current.position.y = -depth * DEPTH;
    // nose dips going down, lifts coming up
    body.current.rotation.z = (turned ? 0.15 : -0.15) * Math.sin(depth * Math.PI);
    body.current.visible = depth < 0.98;
    if (ripple.current) {
      const k = (state.clock.elapsedTime * 0.3) % 1 /* half as often (Ocee, Dec 21) */;
      ripple.current.scale.setScalar(1 + k * 1.5);
      const busy = depth > 0 && depth < 1 ? 1.6 : 1;
      (ripple.current.material as THREE.MeshBasicMaterial).opacity =
        0.7 * Math.min(1, 0.5 * (1 - k) * busy) /* 30% fainter (Ocee, Dec 21) */ * (depth >= 1 ? 0.25 : 1);
    }
  });
  return (
    <group ref={ref} userData={{ dynamic: true }}>
      <group ref={body}>
        <Gator swimming />
      </group>
      <mesh
        ref={ripple}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0.2, 0.0, 0]}
      >
        <ringGeometry args={[1.0, 1.08, 40]} />
        <meshBasicMaterial color="#d6f0e6" transparent opacity={0.4} />
      </mesh>
    </group>
  );
}

// A tight, crisp plum contact shade tucked under the basking gator's belly.
let gatorShadeCache: THREE.MeshBasicMaterial | null = null;
const gatorShade = () =>
  (gatorShadeCache ??= new THREE.MeshBasicMaterial({
    map: canvasTexture(128, 64, (g) => {
      g.scale(1, 0.5);
      const grd = g.createRadialGradient(64, 64, 0, 64, 64, 58);
      grd.addColorStop(0, "rgba(42,27,61,0.58)");
      grd.addColorStop(0.72, "rgba(42,27,61,0.48)");
      grd.addColorStop(0.92, "rgba(42,27,61,0.12)");
      grd.addColorStop(1, "rgba(42,27,61,0)");
      g.fillStyle = grd;
      g.fillRect(0, 0, 128, 128);
    }),
    transparent: true,
    depthWrite: false,
  }));

// where the basking gator lies on the shore (reeds are kept clear of it)
const BASK: V3 = [2.66, -0.02, -17.0];

export function Swamp() {
  const clumps = useMemo(() => {
    let seed = 21;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const out: { p: V3; h: number }[] = [];
    // marshy edge of the island
    for (let i = 0; i < 70; i++) {
      const a = rnd() * Math.PI * 2;
      const r = ISLAND - 0.5 + rnd() * 3.5;
      if (onRoad(Math.cos(a) * r, Math.sin(a) * r)) continue;
      if (Math.hypot(Math.cos(a) * r - BASK[0], Math.sin(a) * r - BASK[2]) < 2.4) continue;
      out.push({
        p: [Math.cos(a) * r, -0.05, Math.sin(a) * r],
        h: 0.7 + rnd() * 0.8,
      });
    }
    // scattered out in the water
    for (let i = 0; i < 45; i++) {
      const a = rnd() * Math.PI * 2;
      const r = ISLAND + 5 + rnd() * 30;
      if (onRoad(Math.cos(a) * r, Math.sin(a) * r)) continue;
      out.push({
        p: [Math.cos(a) * r, -0.08, Math.sin(a) * r],
        h: 0.8 + rnd() * 1.0,
      });
    }
    // one clump by the road stood right in front of the phone's opening view,
    // behind the bio (taken out at the end, so the others keep their places)
    return out.filter(({ p }) => Math.hypot(p[0] + 12.46, p[2] - 13.52) > 0.5);
  }, []);
  const pads = useMemo(() => {
    let seed = 5;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    return Array.from({ length: 40 }, () => {
      const a = rnd() * Math.PI * 2;
      const r = ISLAND + 2.5 + rnd() * 10;
      return {
        p: [Math.cos(a) * r, -0.045, Math.sin(a) * r] as V3,
        s: 0.2 + rnd() * 0.25,
        flower: rnd() > 0.8,
      };
    }).filter((q) => !onRoad(q.p[0], q.p[2]));
  }, []);
  return (
    <group>
      {/* murky green swamp water */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, -0.07, 0]}
        receiveShadow
      >
        <circleGeometry args={[85, 64]} />
        <meshStandardMaterial
          color={light.water}
          roughness={0.07}
          envMapIntensity={1.2}
          metalness={0}
          userData={{ surface: "water" }}
        />
      </mesh>
      {/* marshy shoreline ring */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.03, 0]} receiveShadow>
        <ringGeometry args={[ISLAND - 0.6, ISLAND + 1.6, 64]} />
        <meshStandardMaterial color="#8fa865" roughness={1} />
      </mesh>
      {/* a thin pale water line just off the shore, like an inked contour */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.05, 0]}>
        <ringGeometry args={[ISLAND + 1.62, ISLAND + 1.8, 72]} />
        <meshBasicMaterial color="#e8f5ee" transparent opacity={0.45} depthWrite={false} />
      </mesh>
      {/* hammock islands with cypress */}
      {[
        [-24, -30, 8],
        [-12, -38, 9],
        [6, -34, 7.5],
        [22, -28, 8.5],
        [34, -18, 7],
        [-34, -14, 7.5],
        [30, 6, 6.5],
        [-30, 10, 7],
      ].map(([x, z, h], i) => (
        <group key={i}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[x, -0.04, z]}>
            <circleGeometry args={[3.2, 24]} />
            <meshStandardMaterial color="#7f9a52" roughness={1} />
          </mesh>
          <Cypress at={[x, 0, z]} h={h} />
          <Cypress at={[x + 2, 0, z + 1.2]} h={h * 0.75} />
        </group>
      ))}
      {/* anhinga drying its wings toward the sun on the ground of the back-left hammock island (day/dawn only) */}
      {light.lamps === 0 && <Anhinga at={[-11.4, -0.04, -35.2]} />}
      <SawgrassField clumps={clumps} />
      {/* lily pads + flowers, instanced */}
      <Instanced
        geometry={padGeometry}
        roughness={0.6}
        items={pads.map((p, i) => ({
          p: p.p,
          s: p.s,
          r: [-Math.PI / 2, 0, i] as V3,
          c: "#5fa35a",
        }))}
      />
      <Instanced
        geometry={flowerGeometry}
        roughness={0.6}
        items={pads
          .filter((p) => p.flower)
          .map((p) => ({
            p: [p.p[0], p.p[1] + 0.05, p.p[2]] as V3,
            s: 1,
            c: "#ffd1e3",
          }))}
      />
      {/* a few larger water lilies with blooms, close enough to see */}
      <Lilies />
      {/* one gator swimming, one basking on the bank */}
      <group scale={1.4}>
        <SwimmingGator
          from={[-12, -0.05, -14.5]}
          to={[-3, -0.05, -17]}
          speed={0.035}
        />
      </group>
      {/* basking gator on the shoreline, seen in the mango-tree view, in the
          gap between the house's side wall and the mango trunk. Dec 21 (Ocee):
          shorter and stockier, head turned toward the back of the kiosco for
          a three-quarter view, with the reeds round it cleared away */}
      <group position={BASK} rotation={[0, -1.8, 0]} scale={[1.05, 1.45, 1.6]}>
        <Gator />
        {/* tight belly contact shade: real directional shadow casts behind it */}
        <mesh position={[0.15, 0.012, 0]} rotation={[-Math.PI / 2, 0, 0]} material={gatorShade()} renderOrder={1} userData={{ dynamic: true }}>
          <planeGeometry args={[3.3, 0.7]} />
        </mesh>
      </group>
    </group>
  );
}

// B7: Moebius painted sky — one custom shader on the sky dome replaces the
// gradient canvas and all 17 3D cloud meshes (18 draws → 1 draw, zero sun disc).
// Hard-edged gouache colour bands, long sweeping cirrus brushstrokes, and flat
// inked cumulus/stratus cloud shapes with crisp lilac undersides.
const SKY_VERT = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = normalize( position );
  gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
}
`;

// Moon and stars (daylight.ts). The stars keep to the open bands, and stay out
// from behind the opening words while the page is at the top (uWords).
const TALL = typeof window !== "undefined" && window.innerWidth < window.innerHeight;
const NIGHT_SKY =
  light.stars < 0.01
    ? ""
    : /* glsl */ `
  {
    vec2 sp = vec2( az * 46.0, y * 60.0 );
    vec2 si = floor( sp );
    vec2 sf = fract( sp ) - 0.5;
    vec2 off = ( vec2( hash2( si + 3.0 ), hash2( si + 9.0 ) ) - 0.5 ) * 0.6;
    float r = 0.05 + 0.09 * hash2( si + 5.0 );
    float star = step( 0.86, hash2( si ) ) * ( 1.0 - smoothstep( r * 0.6, r, length( sf - off ) ) ) * smoothstep( 0.06, 0.25, y );
    star *= min( step( length( col - cZenith ), 0.03 ) + step( length( col - cHigh ), 0.03 ) + step( length( col - cMid ), 0.03 ), 1.0 );
    vec2 suv = gl_FragCoord.xy / uRes;
    float words = ${TALL ? "smoothstep( 0.62, 0.68, suv.y )" : "smoothstep( 0.60, 0.66, suv.y ) * ( 1.0 - smoothstep( 0.46, 0.54, suv.x ) )"};
    star *= 1.0 - words * uWords;
    col += vec3( 0.95, 0.9, 0.75 ) * star * ${glNum(light.stars)};
    vec3 md = normalize( ${glVec(MOON_DIR)} );
    float am = acos( clamp( dot( dir, md ), -1.0, 1.0 ) );
    float am2 = acos( clamp( dot( dir, normalize( md + vec3( 0.035, 0.018, 0.0 ) ) ), -1.0, 1.0 ) );
    col += vec3( 0.063, 0.07, 0.147 ) * ( 1.0 - smoothstep( 0.05, 0.30, am ) ) * ${glNum(light.stars)};
    float moon = ( 1.0 - smoothstep( 0.052, 0.055, am ) ) * smoothstep( 0.043, 0.047, am2 );
    col = mix( col, vec3( 1.0, 0.93, 0.74 ), moon * ${glNum(Math.max(0, light.stars * 1.4 - 0.4))} );
  }`;

const SKY_FRAG = /* glsl */ `
uniform vec2 uRes;
uniform float uWords;
uniform float uTime;
varying vec3 vDir;

const float PI = 3.14159265;
const float TAU = 6.28318530;

vec3 toLin( vec3 s ) { return pow( s, vec3( 2.2 ) ); }

float hash1( float p ) { return fract( sin( p * 127.1 ) * 43758.5453 ); }
float noise1( float x ) {
  float i = floor( x );
  float f = fract( x );
  f = f * f * ( 3.0 - 2.0 * f );
  return mix( hash1( i ), hash1( i + 1.0 ), f );
}
float hash2( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }
float noise2( vec2 p ) {
  vec2 i = floor( p );
  vec2 f = fract( p );
  f = f * f * ( 3.0 - 2.0 * f );
  return mix(
    mix( hash2( i ), hash2( i + vec2( 1.0, 0.0 ) ), f.x ),
    mix( hash2( i + vec2( 0.0, 1.0 ) ), hash2( i + vec2( 1.0, 1.0 ) ), f.x ),
    f.y
  );
}

// Signed distance to a flat-bottomed Moebius cumulus cloud in normalized
// cloud space p = ( (az - cx) / sx, (y - cy) / sy ). Negative = inside.
float cumulusSdf( vec2 p, float seed ) {
  float k1 = 0.85 + 0.3 * hash1( seed + 1.0 );
  float k2 = 0.85 + 0.3 * hash1( seed + 2.0 );
  // five overlapping rounded puffs on a flat horizontal shelf (y = 0)
  float d = length( ( p - vec2( 0.0, 0.32 ) ) / vec2( 0.42, 0.52 * k1 ) ) - 1.0;
  d = min( d, length( ( p - vec2( -0.46, 0.16 ) ) / vec2( 0.34, 0.36 * k2 ) ) - 1.0 );
  d = min( d, length( ( p - vec2(  0.48, 0.18 ) ) / vec2( 0.36, 0.38 ) ) - 1.0 );
  d = min( d, length( ( p - vec2( -0.82, 0.04 ) ) / vec2( 0.26, 0.22 ) ) - 1.0 );
  d = min( d, length( ( p - vec2(  0.84, 0.05 ) ) / vec2( 0.25, 0.21 ) ) - 1.0 );
  // flat Moebius base cut cleanly at p.y = 0
  return max( d, -p.y * 2.4 );
}

// Signed distance to a long flat stratus cloud ribbon.
float stratusSdf( vec2 p ) {
  float d = length( ( p - vec2( 0.0, 0.18 ) ) / vec2( 0.95, 0.28 ) ) - 1.0;
  d = min( d, length( ( p - vec2( 0.55, 0.22 ) ) / vec2( 0.60, 0.22 ) ) - 1.0 );
  d = min( d, length( ( p - vec2( -0.60, 0.14 ) ) / vec2( 0.55, 0.18 ) ) - 1.0 );
  return max( d, -p.y * 3.5 );
}

// Wrap angular difference cleanly around [-PI, PI] (no sky seam).
float wrapAz( float a ) { return mod( a + PI, TAU ) - PI; }

void main() {
  vec3 dir = normalize( vDir );
  float y = dir.y;
  float az = atan( dir.x, -dir.z );

  // Subtle hand-painted waviness on the sky band edges
  float w = ( noise1( az * 4.5 + 1.2 ) - 0.5 ) * 0.012 + ( noise1( az * 11.0 + 4.7 ) - 0.5 ) * 0.005;
  float yb = y + w;
  float fw = max( fwidth( y ) * 1.5, 0.0025 );

  // Hard-edged gouache colour bands, for the hour (daylight.ts)
  vec3 cGround = toLin( ${glHex(light.bands[0])} );
  vec3 cHoriz  = toLin( ${glHex(light.bands[1])} );
  vec3 cLow    = toLin( ${glHex(light.bands[2])} );
  vec3 cMid    = toLin( ${glHex(light.bands[3])} );
  vec3 cHigh   = toLin( ${glHex(light.bands[4])} );
  vec3 cZenith = toLin( ${glHex(light.bands[5])} );

  vec3 col = cGround;
  col = mix( col, cHoriz,  smoothstep( -0.015 - fw, -0.015 + fw, yb ) );
  // the lowest step is a soft gradient (Ocee: mist fades, it doesn't step)
  col = mix( col, cLow,    smoothstep(  0.0,  0.13, y ) );
  col = mix( col, cMid,    smoothstep(  0.140 - fw,  0.140 + fw, yb ) );
  col = mix( col, cHigh,   smoothstep(  0.270 - fw,  0.270 + fw, yb ) );
  col = mix( col, cZenith, smoothstep(  0.440 - fw,  0.440 + fw, yb ) );

  // Long sweeping cirrus brushstrokes across the mid-upper sky
  float drift = uTime * 0.0045;
  vec2 cUv = vec2( az * 1.1 - drift, y * 30.0 );
  float warp = ( noise2( vec2( az * 2.2 - drift * 0.7, y * 10.0 ) ) - 0.5 ) * 1.3;
  float nA = noise2( vec2( cUv.x + warp * 0.4, cUv.y + warp ) );
  float nB = noise2( vec2( az * 2.6 - drift * 1.3, y * 46.0 + 3.1 ) );
  float cirrusBand = smoothstep( 0.07, 0.15, y ) * ( 1.0 - smoothstep( 0.36, 0.50, y ) );
  float cirrus = smoothstep( 0.63, 0.69, nA * 0.65 + nB * 0.35 ) * cirrusBand;
  col = mix( col, toLin( ${glVec(light.cirrus)} ), cirrus * ${glNum(light.cirrusAmount)} );

  // Flat inked Moebius clouds (cumulus + low stratus ribbons)
  vec3 cTop  = toLin( ${glHex(light.cloud[0])} ); // warm gouache cream
  vec3 cBase = toLin( ${glHex(light.cloud[1])} ); // cool lilac underside
  vec3 cInk  = toLin( ${glHex(light.cloud[2])} ); // plum ink outline

  // Low stratus ribbons first (behind cumulus, also visible on the Works stop)
  // Avoid fwidth() inside branches so mobile GPU quads never show a box seam.
  for ( int i = 0; i < 4; i++ ) {
    float cx = ( i == 0 ? 0.02 : i == 1 ? 0.58 : i == 2 ? -0.45 : 1.15 ) + sin( uTime * 0.025 + float( i ) * 1.7 ) * 0.08;
    float cy = ( i == 0 ? 0.042 : i == 1 ? 0.095 : i == 2 ? 0.115 : 0.078 );
    vec2 sc = ( i == 0 ? vec2( 0.28, 0.032 ) : i == 1 ? vec2( 0.25, 0.030 ) : i == 2 ? vec2( 0.24, 0.028 ) : vec2( 0.26, 0.030 ) );
    vec2 p = vec2( wrapAz( az - cx ) / sc.x, ( y - cy ) / sc.y );
    if ( abs( p.x ) < 1.8 && p.y > -0.2 && p.y < 1.0 ) {
      float d = stratusSdf( p );
      float e = 0.032;
      float fill = 1.0 - smoothstep( -e, e, d );
      float edge = smoothstep( -e * 2.2, -e * 0.3, d ) * ( 1.0 - smoothstep( 0.0, e * 1.4, d ) );
      vec3 scCol = mix( cBase, cTop, smoothstep( 0.09, 0.13, p.y ) );
      col = mix( col, scCol, fill * 0.72 );
      col = mix( col, cInk, edge * 0.30 );
    }
  }

  // Iconic flat-bottomed Moebius cumulus clouds with crisp plum outlines
  for ( int i = 0; i < 7; i++ ) {
    float cx = ( i == 0 ? 0.18 : i == 1 ? 0.66 : i == 2 ? 1.10 : i == 3 ? -0.34 : i == 4 ? 0.36 : i == 5 ? -0.88 : 1.78 )
             + sin( uTime * ( 0.02 + float( i ) * 0.003 ) + float( i ) * 1.3 ) * 0.07;
    float cy = ( i == 0 ? 0.205 : i == 1 ? 0.145 : i == 2 ? 0.245 : i == 3 ? 0.175 : i == 4 ? 0.062 : i == 5 ? 0.21 : 0.18 );
    vec2 sc = ( i == 0 ? vec2( 0.20, 0.072 ) : i == 1 ? vec2( 0.16, 0.056 ) : i == 2 ? vec2( 0.22, 0.076 )
              : i == 3 ? vec2( 0.19, 0.066 ) : i == 4 ? vec2( 0.14, 0.044 ) : i == 5 ? vec2( 0.21, 0.068 ) : vec2( 0.18, 0.062 ) );
    vec2 p = vec2( wrapAz( az - cx ) / sc.x, ( y - cy ) / sc.y );
    if ( abs( p.x ) < 1.35 && p.y > -0.15 && p.y < 1.25 ) {
      float d = cumulusSdf( p, float( i ) * 3.7 );
      float e = 0.024;
      float fill = 1.0 - smoothstep( -e, e, d );
      // crisp two-tone gouache: lilac belly along the flat bottom, cream domes above
      float bellyCut = 0.15 + 0.04 * sin( p.x * 5.0 + float( i ) );
      float isTop = smoothstep( bellyCut - 0.025, bellyCut + 0.025, p.y );
      vec3 clCol = mix( cBase, cTop, isTop );
      // delicate plum ink contour around the silhouette and along the belly seam
      float outline = smoothstep( -e * 2.4, -e * 0.4, d ) * ( 1.0 - smoothstep( 0.0, e * 1.2, d ) );
      float seam = ( 1.0 - smoothstep( 0.0, 0.028, abs( p.y - bellyCut ) ) ) * fill * 0.35;
      col = mix( col, clCol, fill );
      col = mix( col, cInk, clamp( outline * 0.62 + seam * 0.45, 0.0, 0.65 ) );
    }
  }

${NIGHT_SKY}
  gl_FragColor = vec4( col, 1.0 );
  #include <colorspace_fragment>
}
`;

export function SunsetSky() {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: SKY_VERT,
        fragmentShader: SKY_FRAG,
        uniforms: { uTime: { value: 0 }, uRes: { value: new THREE.Vector2(1, 1) }, uWords: { value: 1 } },
        side: THREE.BackSide,
        fog: false,
      }),
    [],
  );
  useFrame((st) => {
    mat.uniforms.uTime.value = st.clock.elapsedTime;
    st.gl.getDrawingBufferSize(mat.uniforms.uRes.value);
    mat.uniforms.uWords.value = Math.max(0, 1 - scrollState.progress * (STOP_COUNT - 1) * 2);
  });
  return (
    <mesh scale={90} material={mat}>
      <sphereGeometry args={[1, 32, 16]} />
    </mesh>
  );
}
