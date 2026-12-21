import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

// A solarpunk airship (Ocee, Dec 21): a soft cream envelope with a saddle of
// solar panels along its back, a small warm gondola, mint tail fins and a
// lazy propeller. It drifts very slowly round a wide oval far behind the
// house, one lap every seven minutes, so the motion is barely noticeable.
// Flat pastel colours and clean shapes, so the ink pass draws it Moebius-style.
const LAP = 420; // seconds per lap
const CENTRE = new THREE.Vector3(-6, 17, -50);
const RX = 20, RZ = 6;
const A = 3.6, B = 1.15; // envelope half-length and radius

const mat = (color: string, extra: Partial<THREE.MeshStandardMaterialParameters> = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...extra });

export function Blimp() {
  const ship = useRef<THREE.Group>(null);
  const prop = useRef<THREE.Group>(null);
  const m = useMemo(
    () => ({
      skin: mat("#f4ead7"),
      belly: mat("#d9cbe8"),
      panel: mat("#34407a", { roughness: 0.35, metalness: 0.3 }),
      frame: mat("#e9edf2", { metalness: 0.4, roughness: 0.5 }),
      gondola: mat("#f0a46e"),
      window: mat("#2b3350", { roughness: 0.3 }),
      fin: mat("#9fd8c9"),
      dark: mat("#5b5f6e", { metalness: 0.4 }),
    }),
    [],
  );
  // solar panels on the envelope's back: three rows, each panel lying on the
  // curved skin and tilted to follow it
  const panels = useMemo(() => {
    const out: { p: THREE.Vector3; q: THREE.Quaternion }[] = [];
    const up = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i < 7; i++) {
      const x = -2.1 + i * 0.7;
      for (const z of [-0.5, 0, 0.5]) {
        const k = 1 - (x / A) ** 2 - (z / B) ** 2;
        if (k <= 0.05) continue;
        const y = B * Math.sqrt(k);
        const n = new THREE.Vector3(x / (A * A), y / (B * B), z / (B * B)).normalize();
        out.push({ p: new THREE.Vector3(x, y, z).addScaledVector(n, 0.02), q: new THREE.Quaternion().setFromUnitVectors(up, n) });
      }
    }
    return out;
  }, []);
  // repeated parts are merged into one geometry each, so the whole ship is
  // ten draw calls instead of about sixty
  const g = useMemo(() => {
    const place = (geo: THREE.BufferGeometry, p: THREE.Vector3, q = new THREE.Quaternion()) =>
      geo.applyMatrix4(new THREE.Matrix4().compose(p, q, new THREE.Vector3(1, 1, 1)));
    const lift = new THREE.Vector3(0, 0.018, 0);
    const rotX = (a: number) => new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), a);
    return {
      frames: mergeGeometries(panels.map(({ p, q }) => place(new THREE.BoxGeometry(0.62, 0.03, 0.46), p, q))),
      cells: mergeGeometries(
        panels.map(({ p, q }) => place(new THREE.BoxGeometry(0.56, 0.012, 0.4), p.clone().add(lift.clone().applyQuaternion(q)), q)),
      ),
      struts: mergeGeometries([-0.45, 0.45].map((x) => place(new THREE.CylinderGeometry(0.025, 0.025, 0.35, 6), new THREE.Vector3(x, -1.25, 0)))),
      windows: mergeGeometries([-0.45, -0.15, 0.15, 0.45].map((x) => place(new THREE.BoxGeometry(0.16, 0.09, 0.02), new THREE.Vector3(x, -1.48, 0.27)))),
      fins: mergeGeometries([0, 1, 2, 3].map((i) => place(new THREE.BoxGeometry(0.9, 0.04, 1.7), new THREE.Vector3(-A + 0.55, 0, 0), rotX((i * Math.PI) / 2)))),
      blades: mergeGeometries([0, 1, 2].map((i) => place(new THREE.BoxGeometry(0.04, 0.9, 0.12), new THREE.Vector3(), rotX((i * Math.PI * 2) / 3)))),
    };
  }, [panels]);
  const tmp = useMemo(() => new THREE.Vector3(), []);
  useFrame((state, dt) => {
    const th = (state.clock.elapsedTime / LAP) * Math.PI * 2;
    const s = ship.current;
    if (s) {
      s.position.set(CENTRE.x + RX * Math.cos(th), CENTRE.y + Math.sin(th * 3) * 0.3, CENTRE.z + RZ * Math.sin(th));
      // nose along the path (counter-clockwise seen from above)
      tmp.set(-RX * Math.sin(th), 0, RZ * Math.cos(th));
      s.rotation.y = Math.atan2(-tmp.z, tmp.x);
    }
    if (prop.current) prop.current.rotation.x += dt * 1.6;
  });
  return (
    <group ref={ship} userData={{ dynamic: true }}>
      {/* envelope, with a lilac belly band */}
      <mesh material={m.skin} scale={[A, B, B]}>
        <sphereGeometry args={[1, 40, 24]} />
      </mesh>
      <mesh material={m.belly} position={[0, -0.12, 0]} scale={[A * 0.985, B * 0.9, B * 1.01]}>
        <sphereGeometry args={[1, 40, 24, 0, Math.PI * 2, Math.PI * 0.62, Math.PI * 0.38]} />
      </mesh>
      {/* solar panels with pale frames */}
      <mesh material={m.frame} geometry={g.frames} />
      <mesh material={m.panel} geometry={g.cells} />
      {/* gondola on two struts */}
      <mesh material={m.dark} geometry={g.struts} />
      <mesh material={m.gondola} position={[0, -1.5, 0]} scale={[0.85, 0.22, 0.28]}>
        <sphereGeometry args={[1, 24, 12]} />
      </mesh>
      <mesh material={m.window} geometry={g.windows} />
      {/* tail fins, a cross of four */}
      <mesh material={m.fin} geometry={g.fins} />
      {/* propeller */}
      <group ref={prop} position={[-A - 0.1, 0, 0]}>
        <mesh material={m.dark} geometry={g.blades} />
      </group>
    </group>
  );
}
