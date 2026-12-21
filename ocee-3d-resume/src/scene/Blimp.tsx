import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

// A Moebius solarpunk airship (Ocee, Dec 21, second pass). A soft, plump
// seed-pod envelope with terracotta bands, a tall dorsal solar sail and two
// rows of solar panels round its flanks, so the cells show from the ground; a
// woven gondola with round portholes and hanging plants; mint tail fins, a
// long streaming pennant and a lazy propeller. It drifts slowly round a wide
// oval behind the house, one lap every seven minutes.
const LAP = 420; // seconds per lap
// Dec 21 (Ocee): the orbit moved to the right of the opening view, so the
// airship starts right of centre on desktop (and on screen on phones), then
// drifts left (was -6, 13, -42)
const CENTRE = new THREE.Vector3(10.5, 13, -31);
const RX = 18, RZ = 5;
const A = 3.8, B = 1.3; // envelope half-length and radius
const SCALE = 1.15;

const mat = (color: string, extra: Partial<THREE.MeshStandardMaterialParameters> = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...extra });

// envelope radius along its length: an egg, fuller at the nose, with a
// slight waist, like a seed pod
const radiusAt = (x: number) => {
  const u = x / A;
  if (Math.abs(u) >= 1) return 0;
  return B * Math.sqrt(1 - u * u) * (1 + 0.08 * u) * (1 - 0.06 * Math.exp(-((u + 0.15) ** 2) / 0.02));
};

function sailTexture() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 128;
  const g = c.getContext("2d")!;
  g.fillStyle = "#23306e";
  g.fillRect(0, 0, 256, 128);
  g.strokeStyle = "#e8d27a";
  g.lineWidth = 2;
  for (let x = 0; x <= 256; x += 21) {
    g.beginPath();
    g.moveTo(x, 0);
    g.lineTo(x, 128);
    g.stroke();
  }
  for (let y = 0; y <= 128; y += 21) {
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(256, y);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function Blimp() {
  const ship = useRef<THREE.Group>(null);
  const prop = useRef<THREE.Group>(null);
  const pennant = useRef<THREE.Mesh>(null);
  const m = useMemo(
    () => ({
      skin: mat("#f4ead7"),
      band: mat("#b8694c"),
      belly: mat("#c7b3dd"),
      panel: mat("#2b3a86", { roughness: 0.4, metalness: 0.25 }),
      frame: mat("#f0d278", { roughness: 0.5, metalness: 0.3 }),
      sail: new THREE.MeshStandardMaterial({ map: sailTexture(), roughness: 0.45, metalness: 0.2, side: THREE.DoubleSide }),
      sailEdge: mat("#fff1dc"),
      gondola: mat("#d9a066"),
      port: new THREE.MeshBasicMaterial({ color: "#ffe2a8" }),
      leaf: mat("#3fae5c"),
      fin: mat("#9fd8c9"),
      pennant: mat("#f08a24", { side: THREE.DoubleSide }),
      dark: mat("#5b5f6e", { metalness: 0.3 }),
    }),
    [],
  );

  const g = useMemo(() => {
    const place = (geo: THREE.BufferGeometry, p: THREE.Vector3, q = new THREE.Quaternion(), s = new THREE.Vector3(1, 1, 1)) =>
      geo.applyMatrix4(new THREE.Matrix4().compose(p, q, s));
    const rotX = (a: number) => new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), a);
    const rotZ = (a: number) => new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), a);
    // envelope as a lathe around the x axis
    const prof: THREE.Vector2[] = [];
    for (let i = 0; i <= 40; i++) {
      const x = -A + (2 * A * i) / 40;
      prof.push(new THREE.Vector2(radiusAt(x), x));
    }
    const env = new THREE.LatheGeometry(prof, 36);
    env.applyQuaternion(rotZ(-Math.PI / 2));
    // terracotta bands
    const bands = mergeGeometries(
      [-2.2, 1.9].map((x) =>
        place(new THREE.TorusGeometry(radiusAt(x) + 0.01, 0.05, 6, 36), new THREE.Vector3(x, 0, 0), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2)),
      ),
    );
    // flank panels: two rows each side, facing out and a little down so
    // the cells show from the ground
    const frames: THREE.BufferGeometry[] = [];
    const cells: THREE.BufferGeometry[] = [];
    const up = new THREE.Vector3(0, 1, 0);
    for (const side of [-1, 1]) {
      for (const lat of [-0.12, 0.3]) {
        for (let i = 0; i < 8; i++) {
          const x = -2.45 + i * 0.66;
          const r = radiusAt(x);
          const p = new THREE.Vector3(x, r * Math.sin(lat), side * r * Math.cos(lat));
          const n = new THREE.Vector3(0, Math.sin(lat), side * Math.cos(lat)).normalize();
          const q = new THREE.Quaternion().setFromUnitVectors(up, n);
          frames.push(place(new THREE.BoxGeometry(0.58, 0.03, 0.44), p.clone().addScaledVector(n, 0.02), q));
          cells.push(place(new THREE.BoxGeometry(0.52, 0.012, 0.38), p.clone().addScaledVector(n, 0.04), q));
        }
      }
    }
    // dorsal solar sail: a curved-top shape standing on the spine
    const sh = new THREE.Shape();
    sh.moveTo(-1.6, 0);
    sh.lineTo(1.4, 0);
    sh.quadraticCurveTo(1.2, 1.1, 0.2, 1.45);
    sh.quadraticCurveTo(-1.0, 1.2, -1.6, 0);
    const sail = new THREE.ShapeGeometry(sh, 16);
    // UVs so the cell grid tiles over the sail
    const uv = sail.getAttribute("uv");
    const pos = sail.getAttribute("position");
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (pos.getX(i) + 1.6) / 1.0, pos.getY(i) / 0.5);
    sail.translate(0, B - 0.05, 0);
    const edge = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3(sh.getPoints(24).map((v) => new THREE.Vector3(v.x, v.y + B - 0.05, 0))),
      60,
      0.035,
      6,
      true,
    );
    // gondola struts and portholes
    const struts = mergeGeometries([-0.5, 0.5].map((x) => place(new THREE.CylinderGeometry(0.025, 0.025, 0.45, 6), new THREE.Vector3(x, -B - 0.2, 0))));
    const ports = mergeGeometries(
      [-0.45, -0.15, 0.15, 0.45].flatMap((x) =>
        [-1, 1].map((s) => place(new THREE.CircleGeometry(0.07, 12), new THREE.Vector3(x, -B - 0.55, s * 0.29), s < 0 ? new THREE.Quaternion().setFromAxisAngle(up, Math.PI) : new THREE.Quaternion())),
      ),
    );
    // little hanging plants under the gondola
    const leaves = mergeGeometries(
      [-0.55, -0.2, 0.25, 0.6].map((x, i) => place(new THREE.SphereGeometry(0.11, 8, 6), new THREE.Vector3(x, -B - 0.82 - (i % 2) * 0.08, (i % 2 ? 1 : -1) * 0.12), new THREE.Quaternion(), new THREE.Vector3(1, 1.4, 1))),
    );
    const fins = mergeGeometries([0, 1, 2, 3].map((i) => place(new THREE.BoxGeometry(1.0, 0.05, 1.9), new THREE.Vector3(-A + 0.6, 0, 0), rotX((i * Math.PI) / 2 + Math.PI / 4))));
    const blades = mergeGeometries([0, 1, 2].map((i) => place(new THREE.BoxGeometry(0.05, 1.0, 0.14), new THREE.Vector3(), rotX((i * Math.PI * 2) / 3))));
    // pennant: a long ribbon streaming off the tail
    const pen = new THREE.PlaneGeometry(2.4, 0.22, 24, 1);
    pen.translate(-1.2, 0, 0);
    return { env, bands, frames: mergeGeometries(frames), cells: mergeGeometries(cells), sail, edge, struts, ports, leaves, fins, blades, pen };
  }, []);

  const tmp = useMemo(() => new THREE.Vector3(), []);
  const penBase = useMemo(() => Float32Array.from(g.pen.getAttribute("position").array as Float32Array), [g]);
  useFrame((state, dt) => {
    const t = state.clock.elapsedTime;
    const th = (t / LAP) * Math.PI * 2;
    const s = ship.current;
    if (s) {
      s.position.set(CENTRE.x + RX * Math.cos(th), CENTRE.y + Math.sin(th * 3) * 0.3, CENTRE.z + RZ * Math.sin(th));
      // nose along the path (counter-clockwise seen from above)
      tmp.set(-RX * Math.sin(th), 0, RZ * Math.cos(th));
      s.rotation.y = Math.atan2(-tmp.z, tmp.x);
    }
    if (prop.current) prop.current.rotation.x += dt * 1.6;
    // the pennant ripples in a slow wave
    const p = pennant.current;
    if (p) {
      const pos = p.geometry.getAttribute("position") as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i++) {
        const x = penBase[i * 3];
        pos.setZ(i, Math.sin(x * 2.2 + t * 1.5) * 0.12 * (-x / 2.4));
      }
      pos.needsUpdate = true;
    }
  });

  return (
    <group ref={ship} userData={{ dynamic: true }} scale={SCALE}>
      <mesh material={m.skin} geometry={g.env} />
      {/* lilac belly band */}
      <mesh material={m.belly} position={[0.1, -0.2, 0]} scale={[A * 0.9, B * 0.86, B * 1.005]}>
        <sphereGeometry args={[1, 32, 16, 0, Math.PI * 2, Math.PI * 0.66, Math.PI * 0.34]} />
      </mesh>
      <mesh material={m.band} geometry={g.bands} />
      {/* solar panels on the flanks and a dorsal solar sail */}
      <mesh material={m.frame} geometry={g.frames} />
      <mesh material={m.panel} geometry={g.cells} />
      <mesh material={m.sail} geometry={g.sail} />
      <mesh material={m.sailEdge} geometry={g.edge} />
      {/* woven gondola with portholes and hanging plants */}
      <mesh material={m.dark} geometry={g.struts} />
      <mesh material={m.gondola} position={[0, -B - 0.55, 0]} scale={[0.85, 0.28, 0.3]}>
        <sphereGeometry args={[1, 20, 12]} />
      </mesh>
      <mesh material={m.port} geometry={g.ports} />
      <mesh material={m.leaf} geometry={g.leaves} />
      {/* tail fins, propeller and the streaming pennant */}
      <mesh material={m.fin} geometry={g.fins} />
      <group ref={prop} position={[-A - 0.1, 0, 0]}>
        <mesh material={m.dark} geometry={g.blades} />
      </group>
      <mesh ref={pennant} material={m.pennant} geometry={g.pen} position={[-A - 0.15, 0.25, 0]} />
    </group>
  );
}
