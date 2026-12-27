// Ocee as the kiosco shopkeeper, from Ocee's selfie: short wavy dark hair
// with a little grey, white square sunglasses with blue mirror lenses, light
// stubble, wearing Kiosco's "LA Mona" tee. Smooth (higher-poly) shapes, arms folded on the
// counter ledge. Coordinates are relative to where the person sits.
import { useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { scrollState } from "../scroll";
import { STOP_COUNT } from "./stops";
import * as THREE from "three";
import { LITE } from "../lite";
import { Instanced, cached, type Inst } from "./Primitives";
import type { V3 } from "./palette";
import { laMonaTee, torsoGeometry } from "./body";
import { surfaceAll } from "./surface";
import { Hand, PROFILES, limbGeometry, placeLimb } from "./Anatomy";

const SKIN = "#c89a7c";
const STUBBLE = "#b28a74";
const TEE = "#f6f4ef"; // white Kiosco "LA Mona" tee
const UP = new THREE.Vector3(0, 1, 0);

const mats = new Map<string, THREE.MeshStandardMaterial>();
const SURF: Record<string, string> = { [SKIN]: "skin", [STUBBLE]: "skin", [TEE]: "fabric" };
const mat = (c: string, roughness = 0.75, metalness = 0) => {
  const k = `${c}|${roughness}|${metalness}`;
  let m = mats.get(k);
  if (!m) {
    mats.set(k, (m = new THREE.MeshStandardMaterial({ color: c, roughness, metalness })));
    if (SURF[c]) m.userData.surface = SURF[c];
  }
  return m;
};

// A sculpted head instead of a plain ball: narrower jaw and chin, flatter
// sides, a brow ridge, eye sockets and cheekbones. Unit size; scaled in place.
const g2 = (a: number, b: number, w: number) => Math.exp(-((a - b) * (a - b)) / (w * w));
export const headGeometry = () =>
  cached("ocee-head", () => {
    const g = LITE ? new THREE.SphereGeometry(1, 36, 27) : new THREE.SphereGeometry(1, 56, 42);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const front = Math.max(0, z);
      if (y < 0) x *= 1 - 0.3 * Math.pow(-y, 1.6); // jaw taper
      if (y < -0.55 && z > 0) z *= 1 + 0.08 * (-y - 0.55); // chin forward
      x *= 0.93; // flatter temples
      if (z < 0) z *= 1.06; // rounder back of the head
      const ax = Math.abs(x);
      z += 0.06 * g2(y, 0.2, 0.1) * front * g2(ax, 0.3, 0.35); // brow ridge
      z -= 0.07 * g2(y, 0.04, 0.12) * g2(ax, 0.33, 0.14) * front; // eye sockets
      x += Math.sign(x) * 0.04 * g2(y, -0.12, 0.15) * g2(z, 0.6, 0.25); // cheekbones
      p.setXYZ(i, x, y, z);
    }
    g.computeVertexNormals();
    return g;
  });

// Small parts of the code-built people (eyes, lips, knuckles) don't need
// 4,600 triangles each: 32 segments on desktop, 18 on phones.
const sphere = (seg = 56) => {
  const n = Math.min(seg, LITE ? 18 : 32);
  return cached(`ocee-sphere-${n}`, () => new THREE.SphereGeometry(1, n, Math.round(n * 0.75)));
};

// A smooth capsule between two points (arms).
export function Limb({ a, b, r, c }: { a: V3; b: V3; r: number; c: string }) {
  const { pos, quat, len } = useMemo(() => {
    const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b);
    const d = vb.clone().sub(va);
    return { pos: va.clone().add(vb).multiplyScalar(0.5), quat: new THREE.Quaternion().setFromUnitVectors(UP, d.clone().normalize()), len: d.length() };
  }, [a, b]);
  const geo = cached(`limb${r}|${len.toFixed(3)}`, () => new THREE.CapsuleGeometry(r, len, 12, 40));
  return <mesh position={pos} quaternion={quat} geometry={geo} material={mat(c, 0.85)} castShadow />;
}

export function Ball({ p, s, c, rough = 0.8, metal = 0 }: { p: V3; s: V3 | number; c: string; rough?: number; metal?: number }) {
  return <mesh position={p} scale={s} geometry={sphere()} material={mat(c, rough, metal)} />;
}

// Short, wavy hair: small smooth curls hugging the top and back of the head.
function Hair({ c }: { c: V3 }) {
  const items = useMemo<Inst[]>(() => {
    let seed = 23;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const out: Inst[] = [];
    for (let k = 0; k < 380; k++) {
      const az = rnd() * Math.PI * 2;
      const front = Math.cos(az - Math.PI / 2) > 0.3; // facing the street (+z)
      const pol = rnd() * (front ? 0.55 : 1.25); // hairline higher at the front
      const r = 0.112;
      const x = Math.sin(pol) * Math.cos(az) * r * 0.95;
      const z = Math.sin(pol) * Math.sin(az) * r;
      const y = Math.cos(pol) * r * 1.1;
      out.push({ p: [c[0] + x, c[1] + y + 0.008, c[2] + z - 0.008], s: 0.011 + rnd() * 0.007, c: k % 11 === 5 ? "#8f8984" : k % 3 ? "#231d1a" : "#332a25" });
    }
    return out;
  }, [c]);
  return <Instanced geometry={sphere(8)} items={items} roughness={0.85} />;
}

// Kiosco focus: 1 at the kiosco stop, 0 a half-stop away.
export function kioscoFocus() {
  const p = scrollState.progress * (STOP_COUNT - 1);
  return THREE.MathUtils.clamp(1 - Math.abs(p - 1) * 2, 0, 1);
}

const v = () => new THREE.Vector3();
const tB = v(), tE = v(), tH = v();
function Arm({ sd, shaka = false }: { sd: number; shaka?: boolean }) {
  const upper = useRef<THREE.Mesh>(null);
  const sleeve = useRef<THREE.Group>(null);
  const fore = useRef<THREE.Mesh>(null);
  const fist = useRef<THREE.Group>(null);
  const hand = useRef<THREE.Group>(null);
  const k = useRef(0);
  const held = useRef(0); // seconds the camera has been settled on the kiosco
  const L1 = 0.2, L2 = 0.24;
  const S = useMemo(() => new THREE.Vector3(sd * 0.19, 1.27, 0), [sd]);
  // rest pose: both hands flat on the counter; shaka pose: hand up by the face
  const restE = useMemo(() => new THREE.Vector3(sd * 0.25, 1.09, 0.1), [sd]);
  const restH = useMemo(() => new THREE.Vector3(sd * 0.17, 0.94, 0.3), [sd]);
  // wave pose (Ocee, Dec 21, in place of the shaka): hand raised a little
  const upE = useMemo(() => new THREE.Vector3(sd * 0.3, 1.1, 0.14), [sd]);
  const upH = useMemo(() => new THREE.Vector3(sd * 0.3, 1.3, 0.28), [sd]);
  useFrame((st, dt) => {
    // Shaka rhythm once zoomed in: wait 1 s, hold the shaka 2 s, rest 5 s, repeat.
    let target = 0;
    if (shaka) {
      held.current = kioscoFocus() > 0.9 ? held.current + dt : 0;
      const ph = held.current - 1;
      target = ph >= 0 && ph % 7 < 2 ? 1 : 0;
    }
    k.current += (target - k.current) * Math.min(1, dt * 7);
    const t = k.current * k.current * (3 - 2 * k.current);
    tE.lerpVectors(restE, upE, t).sub(S).normalize().multiplyScalar(L1).add(S);
    tB.lerpVectors(restH, upH, t);
    // a small side-to-side wave once the hand is up
    const w = Math.sin(st.clock.elapsedTime * 6) * 0.3 * t;
    tH.copy(tB).sub(tE).normalize().multiplyScalar(L2).add(tE);
    placeLimb(upper.current, S, tE);
    placeLimb(fore.current, tE, tH);
    if (sleeve.current) {
      // tee sleeve over the top half of the upper arm
      placeLimb(sleeve.current, S, tE);
    }
    if (fist.current) {
      fist.current.position.copy(tH);
      fist.current.visible = t < 0.5;
    }
    if (hand.current) {
      hand.current.position.copy(tH);
      hand.current.visible = t >= 0.5;
      hand.current.rotation.set(0, sd * 0.1, w);
    }
  });
  const skin = mat(SKIN, 0.5);
  const tee = mat(TEE, 0.95);
  return (
    <group userData={{ dynamic: true }}>
      <Ball p={[sd * 0.17, 1.28, 0]} s={0.062} c={TEE} rough={0.95} />
      <mesh ref={upper} geometry={limbGeometry("upperArmM", PROFILES.upperArmM)} material={skin} castShadow />
      <group ref={sleeve}>
        {/* open sleeve tube with a slight flare and a folded hem */}
        <mesh position={[0, 0.27, 0]} scale={[1, 0.58, 1]} geometry={cached("ocee-sleeve2", () => new THREE.CylinderGeometry(0.058, 0.064, 1, 48, 1, true))} material={tee} castShadow />
        <mesh position={[0, 0.555, 0]} rotation={[Math.PI / 2, 0, 0]} geometry={cached("ocee-hem", () => new THREE.TorusGeometry(0.063, 0.0045, 10, 48))} material={tee} />
      </group>
      <mesh ref={fore} geometry={limbGeometry("forearmM", PROFILES.forearmM)} material={skin} castShadow />
      {/* resting hand: palm down on the counter, fingers relaxed toward the street */}
      <group ref={fist}>
        <group rotation={[0, -sd * 0.2, 0]}>
          <group rotation={[Math.PI / 2 - 0.08, 0, 0]}>
            <Hand sd={sd} curl={[0.14, 0.12, 0.14, 0.18]} thumb={0.25} splay={[-0.06, -0.02, 0.03, 0.08]} material={skin} />
          </group>
        </group>
      </group>
      {/* hello: open hand, palm to the street */}
      <group ref={hand}>
        <Hand sd={sd} curl={[0.08, 0.06, 0.08, 0.1]} thumb={0.3} splay={[-0.06, 0, 0.04, 0.1]} material={skin} />
      </group>
    </group>
  );
}

export function Ocee({ position }: { position: V3 }) {
  const head: V3 = [0, 1.53, 0.01];
  const teeMat = useMemo(() => {
    const m = new THREE.MeshStandardMaterial({ map: laMonaTee(TEE), roughness: 0.95 });
    m.userData.surface = "fabric";
    return m;
  }, []);
  // The figure is put in more than once while the model loads, the last time
  // after Scene has stopped looking for new pieces. Its tee then missed the
  // lamps and stood dark between its lit sleeves (Ocee, Dec 27).
  const figure = useRef<THREE.Group>(null);
  useLayoutEffect(() => {
    if (figure.current) surfaceAll(figure.current, LITE);
  }, []);
  return (
    <group ref={figure} position={position}>
      {/* sculpted torso in the white LA Mona tee, with a ribbed crew neck */}
      <mesh position={[0, 0.87, 0]} scale={[1, 1, 0.64]} geometry={torsoGeometry("m")} material={teeMat} castShadow />
      <mesh position={[0, 1.392, 0.004]} rotation={[Math.PI / 2 - 0.12, 0, 0]} scale={[1, 0.8, 1]} geometry={cached("ocee-crew", () => new THREE.TorusGeometry(0.052, 0.009, 16, 48))} material={mat(TEE, 0.95)} />
      {/* neck + head */}
      <mesh position={[0, 1.4, 0.005]} scale={[1, 1, 0.92]} geometry={cached("ocee-neck2", () => new THREE.CylinderGeometry(0.045, 0.058, 0.11, 48))} material={mat(SKIN, 0.5)} />
      <mesh position={head} scale={[0.112, 0.128, 0.118]} geometry={headGeometry()} material={mat(SKIN, 0.5)} castShadow />
      {/* stubble along the jaw and chin */}
      <Ball p={[0, 1.475, 0.04]} s={[0.094, 0.054, 0.08]} c={STUBBLE} rough={0.95} />
      {/* ears, nose, mouth */}
      {[-1, 1].map((sd) => (
        <group key={sd} position={[sd * 0.108, 1.527, 0.0]} rotation={[0, sd * 0.35, 0]}>
          {/* ear: a thin shell with a rolled outer rim and a lobe */}
          <mesh scale={[0.009, 0.031, 0.021]} geometry={sphere(32)} material={mat(SKIN, 0.5)} />
          <mesh position={[sd * 0.004, 0.002, 0]} rotation={[0, Math.PI / 2, 0]} scale={[0.95, 1.45, 1]} geometry={cached("ocee-helix", () => new THREE.TorusGeometry(0.018, 0.0042, 10, 32, Math.PI * 1.6))} material={mat(SKIN, 0.5)} />
          <Ball p={[sd * 0.002, -0.027, 0.004]} s={[0.007, 0.01, 0.008]} c={SKIN} rough={0.6} />
        </group>
      ))}
      {/* nose: bridge, rounded tip and the wings of the nostrils */}
      <mesh position={[0, 1.512, 0.118]} rotation={[-0.42, 0, 0]} scale={[0.55, 1, 0.8]} geometry={cached("ocee-nose2", () => new THREE.CapsuleGeometry(0.014, 0.05, 10, 24))} material={mat(SKIN, 0.5)} />
      <Ball p={[0, 1.49, 0.133]} s={[0.016, 0.014, 0.014]} c={SKIN} rough={0.55} />
      {[-1, 1].map((sd) => (
        <Ball key={sd} p={[sd * 0.014, 1.487, 0.124]} s={[0.009, 0.008, 0.009]} c={SKIN} rough={0.6} />
      ))}
      {/* short hair: a close cap, textured with small curls */}
      <mesh position={[0, head[1] + 0.006, head[2] - 0.012]} rotation={[-0.28, 0, 0]} scale={[0.118, 0.134, 0.124]} geometry={cached("ocee-haircap", () => new THREE.SphereGeometry(1, 48, 24, 0, Math.PI * 2, 0, 1.6))} material={mat("#2a221e", 0.8)} />
      <Hair c={head} />
      {/* eyebrows peeking over the frames, and lips */}
      {[-1, 1].map((sd) => (
        <mesh key={sd} position={[sd * 0.056, 1.588, 0.112]} rotation={[0, 0, sd * -0.12]} scale={[0.04, 0.008, 0.01]} geometry={sphere(16)} material={mat("#2a221e", 0.9)} />
      ))}
      {/* lips: thinner upper, fuller lower, soft corners */}
      <mesh position={[0, 1.4655, 0.116]} scale={[0.024, 0.0055, 0.009]} geometry={sphere(32)} material={mat("#a8705e", 0.45)} />
      <mesh position={[0, 1.458, 0.114]} scale={[0.021, 0.0068, 0.0095]} geometry={sphere(32)} material={mat("#b07a68", 0.4)} />
      <Sunglasses />
      {/* arms: polo sleeves, hands resting on the counter. His right arm
          (−x) lifts into a Ronaldinho-style shaka while you're at the kiosco. */}
      <Arm sd={1} />
      <Arm sd={-1} shaka />
      {/* stool */}
      <mesh position={[0, 0.7, -0.02]} geometry={cached("ocee-stool", () => new THREE.CylinderGeometry(0.17, 0.17, 0.05, 40))} material={mat("#ff9f1c", 0.6)} />
      <mesh position={[0, 0.35, -0.02]} geometry={cached("ocee-stoolleg", () => new THREE.CylinderGeometry(0.025, 0.03, 0.66, 20))} material={mat("#2a1b3d", 0.4, 0.5)} />
    </group>
  );
}

// White square acetate sunglasses with blue mirror lenses: rounded-square
// rims with real thickness and a soft bevel, a slight wrap around the face,
// keyhole bridge, hinge blocks and thin temples running back to the ears.
function roundRect(w: number, h: number, r: number) {
  const p = new THREE.Shape();
  const x = -w / 2, y = -h / 2;
  p.moveTo(x + r, y);
  p.lineTo(x + w - r, y);
  p.quadraticCurveTo(x + w, y, x + w, y + r);
  p.lineTo(x + w, y + h - r);
  p.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  p.lineTo(x + r, y + h);
  p.quadraticCurveTo(x, y + h, x, y + h - r);
  p.lineTo(x, y + r);
  p.quadraticCurveTo(x, y, x + r, y);
  return p;
}
const lensMat = new THREE.MeshPhysicalMaterial({
  color: "#5cc4f5",
  metalness: 0.85,
  roughness: 0.06,
  clearcoat: 1,
  clearcoatRoughness: 0.03,
  iridescence: 0.5,
  iridescenceIOR: 1.6,
  emissive: new THREE.Color("#1572b8"),
  emissiveIntensity: 0.28,
});
const frameMat = new THREE.MeshPhysicalMaterial({
  color: "#f7f6f2",
  roughness: 0.25,
  clearcoat: 0.8,
  clearcoatRoughness: 0.15,
});
const rivetMat = new THREE.MeshStandardMaterial({ color: "#3b2a4f", roughness: 0.4, metalness: 0.3 });
export function Sunglasses() {
  const rim = cached("ocee-rim", () => {
    const sh = roundRect(0.078, 0.052, 0.015);
    const hole = roundRect(0.063, 0.038, 0.01);
    sh.holes.push(hole as unknown as THREE.Path);
    const g = new THREE.ExtrudeGeometry(sh, {
      depth: 0.006,
      bevelEnabled: true,
      bevelThickness: 0.0025,
      bevelSize: 0.0018,
      bevelSegments: 3,
      curveSegments: 10,
    });
    g.translate(0, 0, -0.003);
    return g;
  });
  const lens = cached("ocee-lens2", () => new THREE.ShapeGeometry(roundRect(0.065, 0.04, 0.011), 10));
  const y = 1.548;
  const zc = 0.136; // in front of the nose, so it never pokes over the lenses
  return (
    <group>
      {[-1, 1].map((sd) => (
        // each eye wraps back a little toward the temple
        <group key={sd} position={[sd * 0.054, y, zc]} rotation={[0, sd * 0.2, 0]}>
          <mesh geometry={rim} material={frameMat} />
          <mesh geometry={lens} material={lensMat} position={[0, 0, 0.0005]} />
          {/* hinge block on the outer corner */}
          <mesh position={[sd * 0.042, 0.012, -0.004]} geometry={cached("ocee-hinge", () => new THREE.BoxGeometry(0.008, 0.016, 0.014))} material={frameMat} />
          {/* tiny plum rivet on the hinge's front corner */}
          <mesh position={[sd * 0.034, 0.016, 0.004]} geometry={cached("ocee-rivet", () => new THREE.BoxGeometry(0.004, 0.008, 0.015))} material={rivetMat} />
        </group>
      ))}
      {/* solid white bridge, only in the gap between the two rims */}
      <mesh position={[0, y + 0.018, zc + 0.002]} geometry={cached("ocee-bridge2", () => new THREE.BoxGeometry(0.031, 0.012, 0.009))} material={frameMat} />
      {/* temples: thin arms from the hinges back over the ears */}
      {[-1, 1].map((sd) => {
        const a = new THREE.Vector3(sd * 0.1, y + 0.012, zc - 0.012);
        const b = new THREE.Vector3(sd * 0.116, y + 0.004, -0.02);
        const mid = a.clone().add(b).multiplyScalar(0.5);
        const len = a.distanceTo(b);
        const dir = b.clone().sub(a).normalize();
        const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir);
        return (
          <mesh key={sd} position={mid} quaternion={q} geometry={cached("ocee-temple2", () => new THREE.BoxGeometry(0.005, 0.011, 1))} scale={[1, 1, len]} material={frameMat} />
        );
      })}
    </group>
  );
}
