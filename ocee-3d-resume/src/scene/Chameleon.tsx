import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { scrollState } from "../scroll";
import { STOP_COUNT } from "./stops";
import * as THREE from "three";
import { Tube } from "./Primitives";
import { FRONT, type V3 } from "./palette";

// Ocee (Dec 21): a chameleon hanging onto the mango tree trunk, the kind you
// find in South Florida (the veiled chameleon) with a light Moebius touch:
// green with soft yellow bands, a tall helmet-like casque, a small crest down
// the back, turret eyes and a tightly curled tail. It sits on the side of the
// trunk the mango-tree camera sees, above the reader's head.
//
// Local frame: +y runs up the trunk (the head is on top), +z points out from
// the bark (its back), x is side to side. Feet sit at z = 0 on the bark.
const GREEN = "#5fbf5a";
const DEEP = "#3d9a52";
const BAND = "#f0bd45";
const CASQUE = "#4fb58a";

// Trunk of the mango tree: base at (5.5, 0, FRONT + 1.6), radius 0.2, leaning
// 0.05 in x over 1.7 m. The chameleon faces out at 43° (toward +x, +z) so the
// camera sees it side-on.
const TRUNK: V3 = [5.5, 0, FRONT + 1.6];
const Y = 1.48;
const ANGLE = (43 * Math.PI) / 180;
const N = [Math.sin(ANGLE), Math.cos(ANGLE)];
const POS: V3 = [
  TRUNK[0] + 0.05 * (Y / 1.7) + 0.195 * N[0],
  Y,
  TRUNK[2] + 0.195 * N[1],
];

function tailGeometry() {
  const pts: THREE.Vector3[] = [
    new THREE.Vector3(0, -0.07, 0.05),
    new THREE.Vector3(0, -0.13, 0.045),
    new THREE.Vector3(0, -0.18, 0.05),
  ];
  // a tight spiral curling outward, in the plane of the body
  const c = new THREE.Vector3(0, -0.205, 0.085);
  const turns = 1.6;
  for (let i = 1; i <= 22; i++) {
    const u = i / 22;
    const phi = Math.PI + u * turns * Math.PI * 2;
    const r = 0.04 * (1 - u) + 0.008 * u;
    pts.push(new THREE.Vector3(0, c.y + r * Math.sin(phi), c.z + r * Math.cos(phi)));
  }
  const tubular = 60;
  const radial = 6;
  const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), tubular, 1, radial, false);
  // taper from thick at the hips to thin at the tip
  const pos = geo.getAttribute("position");
  const curve = (geo as THREE.TubeGeometry).parameters.path;
  const v = new THREE.Vector3();
  for (let i = 0; i <= tubular; i++) {
    const t = i / tubular;
    const p = curve.getPointAt(t);
    const rad = 0.017 * (1 - t) + 0.004 * t;
    for (let j = 0; j <= radial; j++) {
      const k = i * (radial + 1) + j;
      v.fromBufferAttribute(pos, k).sub(p).multiplyScalar(rad).add(p);
      pos.setXYZ(k, v.x, v.y, v.z);
    }
  }
  geo.computeVertexNormals();
  return geo;
}

// Tongue strike (Ocee, Dec 21): five seconds after the camera settles on the
// mango tree, once, the chameleon fires its tongue at a small fly: a very fast
// shot out (about 0.07 s), a short stick, then a quick pull back that takes
// the fly with it. It doesn't repeat.
const MANGO_STOP = 4;
const MOUTH = new THREE.Vector3(0, 0.15, 0.06);
const AIM = new THREE.Vector3(0, 0.6, 0.8).normalize();
const REACH = 0.3; // about one and a half body lengths
const SHOOT = 0.07, STICK = 0.12, PULL = 0.3;

function Tongue() {
  const tongue = useRef<THREE.Group>(null);
  const fly = useRef<THREE.Group>(null);
  const tip = useRef<THREE.Mesh>(null);
  const st = useRef({ wait: 0, t: -1, done: false });
  const q = useMemo(() => new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), AIM), []);
  useFrame((state, dt) => {
    const s = st.current;
    const tg = tongue.current, f = fly.current;
    if (!tg || !f) return;
    const at = Math.abs(scrollState.progress * (STOP_COUNT - 1) - MANGO_STOP) < 0.3;
    if (!s.done && s.t < 0) {
      s.wait = at ? s.wait + dt : 0;
      if (s.wait >= 5) s.t = 0;
    }
    let len = 0;
    if (s.t >= 0 && !s.done) {
      s.t += dt;
      const t = s.t;
      if (t < SHOOT) len = REACH * (1 - (1 - t / SHOOT) ** 3);
      else if (t < SHOOT + STICK) len = REACH;
      else if (t < SHOOT + STICK + PULL) len = REACH * (1 - ((t - SHOOT - STICK) / PULL) ** 2);
      else s.done = true;
    }
    tg.visible = len > 0.002;
    tg.scale.set(1, Math.max(len, 0.001), 1);
    // the sticky club at the tip
    if (tip.current) {
      tip.current.visible = tg.visible;
      tip.current.position.copy(MOUTH).addScaledVector(AIM, len);
    }
    // the fly hovers until caught, then rides the tongue in and is gone
    if (s.done) f.visible = false;
    else if (s.t >= SHOOT) f.position.copy(MOUTH).addScaledVector(AIM, len + 0.012);
    else {
      const e = state.clock.elapsedTime;
      f.position.copy(MOUTH).addScaledVector(AIM, REACH + 0.012);
      f.position.x += Math.sin(e * 7) * 0.012;
      f.position.y += Math.sin(e * 11) * 0.008;
    }
  });
  return (
    <group userData={{ dynamic: true }}>
      <group ref={tongue} position={MOUTH.toArray() as V3} quaternion={q} visible={false}>
        <mesh position={[0, 0.5, 0]}>
          <cylinderGeometry args={[0.005, 0.006, 1, 6]} />
          <meshStandardMaterial color="#e8708e" roughness={0.5} />
        </mesh>
      </group>
      <mesh ref={tip} visible={false}>
        <sphereGeometry args={[0.011, 8, 6]} />
        <meshStandardMaterial color="#d95a7a" roughness={0.4} />
      </mesh>
      <group ref={fly}>
        <mesh>
          <sphereGeometry args={[0.009, 8, 6]} />
          <meshStandardMaterial color="#2a1b3d" roughness={0.6} />
        </mesh>
        {[-1, 1].map((s) => (
          <mesh key={s} position={[0.009 * s, 0.006, 0]} rotation={[0, 0, s * 0.5]}>
            <planeGeometry args={[0.014, 0.008]} />
            <meshBasicMaterial color="#dfe9f0" transparent opacity={0.7} side={THREE.DoubleSide} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

export function Chameleon() {
  const tail = useMemo(tailGeometry, []);
  // crest spikes along the back
  const crest = [-0.06, -0.03, 0, 0.03, 0.06];
  // casque: rises from the top of the head, slanting back toward the body
  const cAxis = new THREE.Vector3(0, -0.37, 0.93).normalize();
  const cH = 0.075;
  const cBase = new THREE.Vector3(0, 0.12, 0.085);
  const cMid = cBase.clone().addScaledVector(cAxis, cH / 2);
  const cRot = Math.atan2(cAxis.z, cAxis.y);
  return (
    <group position={POS} rotation={[0, ANGLE, 0]} scale={1.3}>
      {/* body, laterally flat, with two soft bands */}
      <mesh position={[0, 0, 0.055]} scale={[0.035, 0.085, 0.055]} castShadow>
        <sphereGeometry args={[1, 16, 12]} />
        <meshStandardMaterial color={GREEN} roughness={0.7} />
      </mesh>
      {[-0.032, 0.022].map((y) => (
        <mesh key={y} position={[0, y, 0.055]} scale={[0.0365, 0.011, 0.057]}>
          <sphereGeometry args={[1, 16, 6]} />
          <meshStandardMaterial color={BAND} roughness={0.7} />
        </mesh>
      ))}
      {crest.map((y) => (
        <mesh key={y} position={[0, y, 0.11 - Math.abs(y) * 0.35]} rotation={[Math.PI / 2, 0, 0]}>
          <coneGeometry args={[0.008, 0.022, 4]} />
          <meshStandardMaterial color={DEEP} roughness={0.7} />
        </mesh>
      ))}
      {/* head, snout pointing up the trunk */}
      <mesh position={[0, 0.11, 0.06]} rotation={[-0.25, 0, 0]} scale={[0.03, 0.048, 0.038]}>
        <sphereGeometry args={[1, 14, 10]} />
        <meshStandardMaterial color={GREEN} roughness={0.7} />
      </mesh>
      <mesh position={cMid.toArray() as V3} rotation={[cRot, 0, 0]} scale={[0.45, 1, 1]}>
        <coneGeometry args={[0.036, cH, 10]} />
        <meshStandardMaterial color={CASQUE} roughness={0.7} />
      </mesh>
      {/* turret eyes with dark pupils */}
      {[-1, 1].map((s) => (
        <group key={s} position={[0.026 * s, 0.112, 0.068]}>
          <mesh>
            <sphereGeometry args={[0.016, 12, 8]} />
            <meshStandardMaterial color={BAND} roughness={0.6} />
          </mesh>
          <mesh position={[0.014 * s, 0.004, 0.004]}>
            <sphereGeometry args={[0.005, 8, 6]} />
            <meshBasicMaterial color="#1d1726" />
          </mesh>
        </group>
      ))}
      {/* four legs gripping the bark */}
      {[-1, 1].map((s) => (
        <group key={s}>
          <Tube a={[0.02 * s, 0.05, 0.04]} b={[0.06 * s, 0.075, 0.03]} r={0.008} c={GREEN} metal={0} />
          <Tube a={[0.06 * s, 0.075, 0.03]} b={[0.055 * s, 0.11, 0.003]} r={0.007} c={GREEN} metal={0} />
          <Tube a={[0.02 * s, -0.05, 0.04]} b={[0.06 * s, -0.07, 0.03]} r={0.008} c={GREEN} metal={0} />
          <Tube a={[0.06 * s, -0.07, 0.03]} b={[0.05 * s, -0.1, 0.003]} r={0.007} c={GREEN} metal={0} />
        </group>
      ))}
      {/* the tongue, and the fly it goes after */}
      <Tongue />
      {/* curled tail */}
      <mesh geometry={tail} castShadow>
        <meshStandardMaterial color={GREEN} roughness={0.7} />
      </mesh>
    </group>
  );
}
