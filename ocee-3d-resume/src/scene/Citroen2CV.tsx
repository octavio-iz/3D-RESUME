import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { scrollState } from "../scroll";
import { carSound } from "../audio";
import { STOP_COUNT } from "./stops";
import type { V3 } from "./palette";
import { canvasTexture } from "./Primitives";
import { StaticBatch } from "./StaticBatch";
import { updateWorkPops } from "./workPops";

// An electric-converted Citroën 2CV that rolls along the street while the
// camera sits on the final (Works) view: 1 s after arriving it drives by
// once; it comes again only after leaving the view and returning. Sizes are real-world metres (3.86 m
// long, 1.48 m wide). Body: an extruded, bevelled side profile with the
// 2CV's sloping tail, upright windscreen and long rounded bonnet, with deep
// rounded edges; bulging fenders over all four wheels, a rear window on the
// tail in a dark fabric soft top, round lamps on a bar and tall thin tyres.

const BODY = "#1f3a6d"; // dark blue
const WING = "#1f3a6d"; // wings in the body colour
const ACCENT = "#f6f4ee"; // white accents
const CHROME = { color: "#dfe4ea", metalness: 1, roughness: 0.18 };

// Dec 21 (Ocee: "more round overall, like the Citroën"): the body's edges
// are rounded with a much deeper bevel (16 cm, up from 8). To keep the car
// the same outside size, the profile below is drawn in the old coordinates
// and pulled in by T before extruding.
const BEVEL = 0.16;
const T = (x: number, y: number): [number, number] => [x * 0.958, 0.42 + (y - 0.34) * 0.871];
function sideProfile() {
  const s = new THREE.Shape();
  const m = (x: number, y: number) => s.moveTo(...T(x, y));
  const l = (x: number, y: number) => s.lineTo(...T(x, y));
  const q = (cx: number, cy: number, x: number, y: number) => s.quadraticCurveTo(...T(cx, cy), ...T(x, y));
  m(-1.84, 0.34);
  l(1.8, 0.34);
  q(1.93, 0.36, 1.92, 0.58); // nose
  q(1.9, 0.86, 1.55, 0.94); // top of the grille
  q(0.95, 1.08, 0.5, 1.1); // long bonnet
  l(0.18, 1.52); // windscreen
  q(0.12, 1.58, 0.0, 1.58);
  l(-0.95, 1.57); // roof
  // the 2CV's back (Ocee's photo): the roof runs on flat, rolls over a
  // rounded shoulder, drops steeply to the boot-lid line, then the boot lid
  // falls almost upright to the bumper
  l(...SHOULDER[0]);
  q(...SHOULDER[1], ...SHOULDER[2]);
  l(...BREAK);
  q(-1.78, 0.9, -1.86, 0.62); // boot lid
  q(-1.92, 0.42, -1.84, 0.34);
  return s;
}

// key points of the back, in the old coordinates
const SHOULDER: [number, number][] = [[-1.08, 1.57], [-1.43, 1.57], [-1.5, 1.38]];
const BREAK: [number, number] = [-1.66, 0.98]; // where the soft top meets the boot lid

// Side windows (Ocee's reference, Dec 21), drawn in the old coordinates and
// pulled in by T like the body. Each corner is [x, y, rounding]: a front door
// window with rounded corners, a rear door window whose top falls toward the
// back, and a D-shaped quarter window behind the rear door whose curved edge
// follows the sloping roofline.
type Corner = [number, number, number];
function rounded(c: Corner[]): [number, number][] {
  const out: [number, number][] = [];
  const n = c.length;
  for (let i = 0; i < n; i++) {
    const [x, y, r] = c[i];
    if (r <= 0) {
      out.push([x, y]);
      continue;
    }
    const [px, py] = c[(i + n - 1) % n], [nx, ny] = c[(i + 1) % n];
    const la = Math.hypot(px - x, py - y), lb = Math.hypot(nx - x, ny - y);
    const ra = Math.min(r, la / 2), rb = Math.min(r, lb / 2);
    const ax = x + ((px - x) / la) * ra, ay = y + ((py - y) / la) * ra;
    const bx = x + ((nx - x) / lb) * rb, by = y + ((ny - y) / lb) * rb;
    for (let k = 0; k <= 6; k++) {
      const t = k / 6, u = 1 - t;
      out.push([u * u * ax + 2 * u * t * x + t * t * bx, u * u * ay + 2 * u * t * y + t * t * by]);
    }
  }
  return out;
}
const WINDOWS: [number, number][][] = [
  // front door
  [[0.08, 1.12, 0.05], [0.08, 1.47, 0.07], [-0.53, 1.49, 0.07], [-0.53, 1.12, 0.05]],
  // rear door: top edge curving down toward the back
  [[-0.66, 1.12, 0.05], [-0.66, 1.49, 0.07], [-0.86, 1.485, 0.14], [-1.06, 1.4, 0.07], [-1.06, 1.12, 0.05]],
  // quarter window: straight front edge, curved rear edge along the roofline
  [[-1.17, 1.12, 0.03], [-1.17, 1.47, 0.05], [-1.3, 1.45, 0], [-1.38, 1.4, 0], [-1.43, 1.33, 0], [-1.47, 1.22, 0], [-1.49, 1.12, 0.03]],
].map((c) => rounded(c as Corner[]).map(([x, y]) => T(x, y)));

// The dark soft top (Ocee's reference): a fabric skin over the roof, round
// the shoulder and down the steep back to the boot-lid line. The path runs
// along the top of the profile in the old coordinates; the skin follows the
// body's rounded edge across the car.
function topPath() {
  const old: [number, number][] = [];
  for (let i = 0; i <= 16; i++) old.push([0.04 + (SHOULDER[0][0] - 0.04) * (i / 16), 1.58 - 0.01 * (i / 16)]);
  const [p0, c, p1] = SHOULDER;
  for (let i = 1; i <= 20; i++) {
    const t = i / 20, u = 1 - t;
    old.push([u * u * p0[0] + 2 * u * t * c[0] + t * t * p1[0], u * u * p0[1] + 2 * u * t * c[1] + t * t * p1[1]]);
  }
  for (let i = 1; i <= 10; i++) {
    const t = i / 10;
    old.push([p1[0] + (BREAK[0] - p1[0]) * t, p1[1] + (BREAK[1] - p1[1]) * t]);
  }
  const pts = old.map(([x, y]) => T(x, y));
  // outward normals (the path runs front to back, so (dy, -dx) points out)
  return pts.map((p, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
    return { p, n: [dy / l, -dx / l] as [number, number] };
  });
}
// how far the body's outer surface sits off the outline at a given z: the full
// bevel across the flat middle, rounding to nothing at the side (see BEVEL)
const HALF = 0.5, BT = 0.24;
const offAt = (z: number) => {
  const e = Math.abs(z) - HALF;
  if (e <= 0) return BEVEL;
  return BEVEL * Math.sin(Math.acos(Math.min(1, e / BT)));
};
function softTop() {
  const path = topPath();
  const cols = 28;
  const pos: number[] = [];
  const idx: number[] = [];
  for (const { p, n } of path)
    for (let j = 0; j <= cols; j++) {
      const z = (-1 + (2 * j) / cols) * (HALF + BT * 0.985);
      const o = offAt(z) + 0.007;
      pos.push(p[0] + n[0] * o, p[1] + n[1] * o, z);
    }
  for (let i = 0; i < path.length - 1; i++)
    for (let j = 0; j < cols; j++) {
      const a = i * (cols + 1) + j, b = a + cols + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
// a spot on the steep back (f = 0 at the shoulder's foot, 1 at the
// boot-lid line): centre lifted off the surface, and the turn about z
function onBack(f: number, lift: number) {
  const p1 = SHOULDER[2];
  const p = T(p1[0] + (BREAK[0] - p1[0]) * f, p1[1] + (BREAK[1] - p1[1]) * f);
  const a = T(...p1), b = T(...BREAK);
  const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy);
  const n: [number, number] = [dy / l, -dx / l];
  const o = BEVEL + lift;
  return { pos: [p[0] + n[0] * o, p[1] + n[1] * o, 0] as V3, rz: Math.atan2(-n[1], -n[0]) };
}

// a rounded rectangle, centred
function roundRect(w: number, h: number, r: number) {
  const s = new THREE.Shape();
  const x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

function plateTexture() {
  return canvasTexture(256, 64, (g) => {
    g.fillStyle = "#f4f4ef";
    g.fillRect(0, 0, 256, 64);
    g.fillStyle = "#1d4fa0";
    g.fillRect(0, 0, 28, 64);
    g.fillStyle = "#111";
    g.font = "bold 40px system-ui, sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText("EV · 2CV", 142, 34);
  });
}
// door roundel: cream ring with an eight-point aqua star
function emblemTexture() {
  const t = canvasTexture(128, 128, (g) => {
    g.clearRect(0, 0, 128, 128);
    g.fillStyle = "#fff4dc";
    g.beginPath();
    g.arc(64, 64, 60, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = "#2a1b3d";
    g.lineWidth = 4;
    g.stroke();
    g.fillStyle = "#5ee0c8";
    g.beginPath();
    for (let i = 0; i < 16; i++) {
      const r = i % 2 ? 20 : 46;
      const a = (i / 16) * Math.PI * 2 - Math.PI / 2;
      g.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r);
    }
    g.closePath();
    g.fill();
    g.lineWidth = 2.5;
    g.stroke();
  });
  return t;
}

function shadowTexture() {
  return canvasTexture(128, 64, (g) => {
    const grd = g.createRadialGradient(64, 32, 4, 64, 32, 62);
    grd.addColorStop(0, "rgba(10,12,20,0.55)");
    grd.addColorStop(1, "rgba(10,12,20,0)");
    g.save();
    g.scale(1, 0.5);
    g.fillStyle = grd;
    g.fillRect(0, 0, 128, 128);
    g.restore();
  });
}

// True while the car drives by: phones hold off redrawing the sun's shadow map
// then (see PhoneClock), so the car's shadow isn't left behind on the road.
export const carShadow = { live: false };

export function Citroen2CV({ lane }: { lane: V3 }) {
  const ref = useRef<THREE.Group>(null);
  const wheels = useRef<THREE.Group[]>([]);
  const held = useRef(0);
  const prevX = useRef(-99);
  const parts = useMemo(() => {
    const body = new THREE.ExtrudeGeometry(sideProfile(), {
      depth: 1.0,
      bevelEnabled: true,
      bevelThickness: 0.24,
      bevelSize: BEVEL,
      bevelSegments: 12,
      curveSegments: 32,
    });
    body.translate(0, 0, -0.5);
    body.computeVertexNormals();
    // fenders (Ocee, Dec 21): rounded shells that bulge out over each
    // wheel, open underneath so the tyre shows below the hub
    const fender = new THREE.SphereGeometry(1, 48, 20, 0, Math.PI * 2, 0, Math.PI / 2);
    const win = WINDOWS.map((pts) => new THREE.ShapeGeometry(new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)))));
    // windscreen: quad following the windscreen slope
    const screen = new THREE.PlaneGeometry(1.15, 0.47);
    const tyre = new THREE.TorusGeometry(0.25, 0.085, 14, 32);
    const rim = new THREE.CylinderGeometry(0.2, 0.2, 0.1, 28);
    rim.rotateX(Math.PI / 2);
    const hub = new THREE.SphereGeometry(0.11, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2);
    hub.rotateX(Math.PI / 2);
    // ribs that sit on a quadratic stretch of the side profile, lifted by the
    // extrusion bevel so they ride on the surface rather than sink into it
    const onProfile = (P0: [number, number], C0: [number, number], P1: [number, number], t0: number, t1: number, lift = BEVEL + 0.005) => {
      const p0 = T(...P0), c = T(...C0), p1 = T(...P1);
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= 16; i++) {
        const t = t0 + ((t1 - t0) * i) / 16;
        const u = 1 - t;
        const x = u * u * p0[0] + 2 * u * t * c[0] + t * t * p1[0];
        const y = u * u * p0[1] + 2 * u * t * c[1] + t * t * p1[1];
        const dx = 2 * u * (c[0] - p0[0]) + 2 * t * (p1[0] - c[0]);
        const dy = 2 * u * (c[1] - p0[1]) + 2 * t * (p1[1] - c[1]);
        const len = Math.hypot(dx, dy) || 1;
        // outward normal: both stretches run front-to-back over the top (dx < 0)
        pts.push(new THREE.Vector3(x + (dy / len) * lift, y - (dx / len) * lift, 0));
      }
      return new THREE.CatmullRomCurve3(pts);
    };
    const ribCurve = onProfile([1.55, 0.94], [0.95, 1.08], [0.5, 1.1], 0.02, 0.97);
    const rib = new THREE.TubeGeometry(ribCurve, 28, 0.02, 8, false);
    // swage lines pressed along the lower body sides
    const swage = new THREE.CapsuleGeometry(0.018, 3.1, 4, 10);
    swage.rotateZ(Math.PI / 2);
    // headlamp: a deep chrome-rimmed bucket, round at the front and
    // tapering to the back, like the 2CV's frog-eye lamps
    const bucket = new THREE.LatheGeometry(
      [
        [0.001, -0.2],
        [0.05, -0.19],
        [0.09, -0.14],
        [0.115, -0.07],
        [0.125, 0],
        [0.122, 0.01],
      ].map(([r, y]) => new THREE.Vector2(r, y)),
      40,
    );
    bucket.rotateZ(-Math.PI / 2); // point the open end forward (+x)
    const top = softTop();
    // chrome trim where the fabric meets the boot lid
    const trimAt = onBack(1, 0.004);
    return { body, fender, win, top, trimAt, screen, tyre, rim, hub, rib, swage, bucket };
  }, []);
  const mats = useMemo(
    () => ({
      body: new THREE.MeshPhysicalMaterial({ color: BODY, roughness: 0.32, metalness: 0.15, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 1.3 }),
      // double-sided: the fender shells are open underneath
      wing: new THREE.MeshPhysicalMaterial({ color: WING, roughness: 0.3, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.1, side: THREE.DoubleSide }),
      glass: new THREE.MeshPhysicalMaterial({ color: "#1c2733", roughness: 0.03, metalness: 0.6, clearcoat: 1, envMapIntensity: 1.6, side: THREE.DoubleSide }),
      soft: new THREE.MeshStandardMaterial({ color: "#1d1e26", roughness: 0.95, side: THREE.DoubleSide }),
      chrome: new THREE.MeshStandardMaterial(CHROME),
      tyre: new THREE.MeshStandardMaterial({ color: "#1d1d20", roughness: 0.9 }),
      rim: new THREE.MeshStandardMaterial({ color: ACCENT, roughness: 0.35 }),
      accent: new THREE.MeshPhysicalMaterial({ color: ACCENT, roughness: 0.3, clearcoat: 1 }),
      lamp: new THREE.MeshPhysicalMaterial({ color: "#fff8e6", emissive: "#fff1c9", emissiveIntensity: 0.9, roughness: 0.05, clearcoat: 1 }),
      reflector: new THREE.MeshStandardMaterial({ color: "#f2f4f7", metalness: 1, roughness: 0.08 }),
      red: new THREE.MeshStandardMaterial({ color: "#c81d25", emissive: "#7a0a10", emissiveIntensity: 0.6 }),
      seat: new THREE.MeshStandardMaterial({ color: "#5a4a3c", roughness: 0.9 }),
      seal: new THREE.MeshStandardMaterial({ color: "#1b1b1f", roughness: 0.7, side: THREE.DoubleSide }),
      plate: new THREE.MeshStandardMaterial({ map: plateTexture(), roughness: 0.4 }),
      emblem: new THREE.MeshStandardMaterial({ map: emblemTexture(), transparent: true, alphaTest: 0.5, roughness: 0.35 }),
      shadow: new THREE.MeshBasicMaterial({ map: shadowTexture(), transparent: true, depthWrite: false, toneMapped: false }),
    }),
    [],
  );

  const tmpV = new THREE.Vector3();
  const SPEED = 5.6; // m/s (~20 km/h), 75% of the first version
  const SPAN = 32; // metres from one end of the drive to the other
  useFrame((st, dt) => {
    const g = ref.current;
    if (!g) return;
    const p = scrollState.progress * (STOP_COUNT - 1);
    const atWorks = p > STOP_COUNT - 1.1;
    held.current = atWorks ? held.current + dt : 0;
    // one pass, 1 s after arriving on the view; it only drives by again
    // after you leave the view and come back (held resets to 0)
    const cyc = held.current - 1; // starts 1 s after arriving (Ocee's ask)
    const driving = cyc >= 0 && cyc * SPEED < SPAN;
    g.visible = driving;
    carShadow.live = driving;
    let x = -SPAN / 2;
    if (driving) x = -SPAN / 2 + cyc * SPEED;
    // far lane, heading west (-x), as right-hand traffic would
    g.position.set(lane[0] - x, lane[1] + Math.abs(Math.sin(cyc * 9)) * 0.004, lane[2]);
    g.rotation.y = Math.PI;
    // soft body roll on the famously bouncy suspension
    g.rotation.x = Math.sin(st.clock.elapsedTime * 3.1) * 0.006;
    // the Works cards pop up one by one as the car passes them on screen
    let carX: number | null = null;
    if (driving) {
      const ndc = tmpV.copy(g.position).project(st.camera);
      const r = st.gl.domElement.getBoundingClientRect();
      carX = r.left + ((ndc.x + 1) / 2) * r.width;
    }
    updateWorkPops(atWorks, carX, dt, cyc * SPEED > SPAN + 3);
    const spin = driving ? (SPEED * dt) / 0.33 : 0;
    wheels.current.forEach((w) => w && (w.rotation.z -= spin));
    // electric motor sound: louder and higher as it passes, panned with it
    const cam = st.camera.position;
    const dx = g.position.x - cam.x;
    const dz = g.position.z - cam.z;
    const dist = Math.hypot(dx, dz, g.position.y - cam.y);
    const vel = driving && prevX.current > -90 ? (g.position.x - prevX.current) / Math.max(dt, 1e-3) : 0;
    prevX.current = driving ? g.position.x : -99;
    const approach = -(vel * dx) / Math.max(dist, 1); // + when coming closer
    carSound(driving ? Math.min(1, 9 / (dist * dist) + 0.02) * Math.min(1, (SPAN / 2 - Math.abs(x)) / 3) : 0, driving ? 1 + approach / 60 : 1, THREE.MathUtils.clamp(dx / 10, -1, 1));
  });

  const wheelAt: V3[] = [
    [1.2, 0.33, 0.7],
    [1.2, 0.33, -0.7],
    [-1.2, 0.33, 0.7],
    [-1.2, 0.33, -0.7],
  ];
  return (
    <group ref={ref} userData={{ dynamic: true }} visible={false}>
      {/* the body moves as one piece: merge its static parts (wheels spin, so they stay out) */}
      <StaticBatch>
      <mesh geometry={parts.body} material={mats.body} castShadow />
      {/* dark fabric soft top over the roof and down the back */}
      <mesh geometry={parts.top} material={mats.soft} castShadow />
      <mesh position={parts.trimAt.pos} rotation={[Math.PI / 2, 0, 0]} material={mats.chrome}>
        <cylinderGeometry args={[0.012, 0.012, 1.0, 10]} />
      </mesh>
      {/* door roundels */}
      {[1, -1].map((s) => (
        <mesh key={s} position={[-0.22, 0.84, s * 0.752]} rotation={[0, s > 0 ? 0 : Math.PI, 0]} material={mats.emblem}>
          <planeGeometry args={[0.24, 0.24]} />
        </mesh>
      ))}
      {/* bulging fenders over all four wheels: long front wings that run
          forward toward the headlamps, shorter rounded rear spats */}
      {[1, -1].map((side) => (
        <group key={side}>
          <mesh geometry={parts.fender} material={mats.wing} position={[1.26, 0.33, side * 0.72]} scale={[0.74, 0.56, 0.22]} castShadow />
          <mesh geometry={parts.fender} material={mats.wing} position={[-1.2, 0.33, side * 0.72]} scale={[0.6, 0.5, 0.2]} castShadow />
        </group>
      ))}
      {/* side windows, both sides */}
      {[1, -1].map((s) =>
        parts.win.map((w, i) => (
          <mesh key={`${s}${i}`} geometry={w} material={mats.glass} position={[0, 0, s * 0.746]} />
        )),
      )}
      {/* windscreen and rear window */}
      <group position={[0.462, 1.368, 0]} rotation={[0, 0, 0.65]}>
        <mesh geometry={parts.screen} material={mats.glass} rotation={[0, Math.PI / 2, 0]} />
      </group>
      {/* rear window (Ocee's reference): a wide rounded pane set in the
          dark soft top, sloping with the back */}
      {(() => {
        // low on the steep back, with fabric above and a strip below
        const w = onBack(0.55, 0.014);
        return (
          <group position={w.pos} rotation={[0, 0, w.rz]}>
            <mesh material={mats.chrome} rotation={[0, -Math.PI / 2, 0]} position={[0.004, 0, 0]}>
              <shapeGeometry args={[roundRect(0.94, 0.26, 0.07)]} />
            </mesh>
            <mesh material={mats.seal} rotation={[0, -Math.PI / 2, 0]}>
              <shapeGeometry args={[roundRect(0.91, 0.23, 0.06)]} />
            </mesh>
            <mesh material={mats.glass} rotation={[0, -Math.PI / 2, 0]} position={[-0.004, 0, 0]}>
              <shapeGeometry args={[roundRect(0.86, 0.19, 0.05)]} />
            </mesh>
          </group>
        );
      })()}
      {/* rear door's back edge */}
      {[1, -1].map((s) => (
        <mesh key={s} position={[T(-1.12, 0)[0], 0.75, s * 0.745]} material={mats.wing}>
          <boxGeometry args={[0.012, 0.75, 0.005]} />
        </mesh>
      ))}
      {/* door seams + handles */}
      {[1, -1].map((s) =>
        [0.15, -0.6].map((x) => (
          <group key={`${s}${x}`}>
            <mesh position={[x, 0.75, s * 0.745]} material={mats.wing}>
              <boxGeometry args={[0.012, 0.75, 0.005]} />
            </mesh>
            <mesh position={[x - 0.1, 1.0, s * 0.76]} material={mats.chrome}>
              <boxGeometry args={[0.1, 0.02, 0.02]} />
            </mesh>
          </group>
        )),
      )}
      {/* grille with the double chevron, lamp bar and round headlamps */}
      <mesh position={[1.95, 0.72, 0]} material={mats.chrome}>
        <boxGeometry args={[0.03, 0.28, 0.5]} />
      </mesh>
      {[0, 0.08].map((y) => (
        <group key={y} position={[1.97, 0.75 + y, 0]}>
          {[1, -1].map((s) => (
            <mesh key={s} position={[0, 0, s * 0.06]} rotation={[s * 0.6, 0, 0]} material={mats.chrome}>
              <boxGeometry args={[0.02, 0.025, 0.14]} />
            </mesh>
          ))}
        </group>
      ))}
      {/* the iconic frog-eye headlamps: deep round buckets standing on
          stalks above the front wings, joined by a chrome cross-bar */}
      <mesh position={[1.7, 0.96, 0]} rotation={[Math.PI / 2, 0, 0]} material={mats.chrome}>
        <cylinderGeometry args={[0.016, 0.016, 1.24, 10]} />
      </mesh>
      {[1, -1].map((s) => (
        <group key={s} position={[1.72, 1.15, s * 0.6]}>
          {/* stalk down to the bar / wing */}
          <mesh position={[-0.05, -0.115, 0]} material={mats.chrome}>
            <cylinderGeometry args={[0.014, 0.02, 0.18, 10]} />
          </mesh>
          <mesh geometry={parts.bucket} material={mats.accent} castShadow />
          {/* chrome bezel, reflector and lens */}
          <mesh position={[0.008, 0, 0]} rotation={[0, Math.PI / 2, 0]} material={mats.chrome}>
            <torusGeometry args={[0.121, 0.014, 10, 40]} />
          </mesh>
          <mesh position={[-0.02, 0, 0]} rotation={[0, Math.PI / 2, 0]} material={mats.reflector}>
            <circleGeometry args={[0.112, 32]} />
          </mesh>
          <mesh position={[0.012, 0, 0]} rotation={[0, Math.PI / 2, 0]} scale={[1, 1, 0.25]} material={mats.lamp}>
            <sphereGeometry args={[0.112, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
          </mesh>
        </group>
      ))}
      {/* bumpers and tail lamps */}
      {[2.02, -1.98].map((x) => (
        <mesh key={x} position={[x, 0.42, 0]} rotation={[Math.PI / 2, 0, 0]} material={mats.chrome}>
          <cylinderGeometry args={[0.03, 0.03, 1.42, 12]} />
        </mesh>
      ))}
      {[1, -1].map((s) => (
        <mesh key={s} position={[-1.95, 0.72, s * 0.5]} rotation={[0, 0, Math.PI / 2]} material={mats.red}>
          <cylinderGeometry args={[0.045, 0.045, 0.03, 16]} />
        </mesh>
      ))}
      {/* seats glimpsed through the glass */}
      <mesh position={[-0.35, 0.95, 0]} material={mats.seat}>
        <boxGeometry args={[0.45, 0.5, 1.1]} />
      </mesh>
      {/* white accent stripe along each side, below the windows */}
      {[1, -1].map((s) => (
        <mesh key={s} position={[-0.1, 1.04, s * 0.748]} rotation={[0, s > 0 ? 0 : Math.PI, 0]} material={mats.accent}>
          <planeGeometry args={[3.0, 0.05]} />
        </mesh>
      ))}
      {/* the 2CV's corrugated bonnet: raised ribs following the bonnet curve */}
      {[-0.48, -0.36, -0.24, -0.12, 0, 0.12, 0.24, 0.36, 0.48].map((z) => (
        <mesh key={z} geometry={parts.rib} material={mats.body} position={[0, 0.005, z]} />
      ))}
      {/* pressed swage ridges along each side */}
      {[1, -1].flatMap((s) =>
        [0.62, 0.8].map((y) => (
          <mesh key={`${s}${y}`} geometry={parts.swage} material={mats.body} position={[-0.05, y, s * 0.745]} />
        )),
      )}
      {/* rain gutter along the roof edge */}
      {[1, -1].map((s) => (
        <mesh key={s} position={[-0.45, 1.52, s * 0.75]} rotation={[0, 0, Math.PI / 2]} material={mats.chrome}>
          <cylinderGeometry args={[0.01, 0.01, 1.2, 8]} />
        </mesh>
      ))}
      {/* door hinges (front doors are rear-hinged on early cars) */}
      {[1, -1].map((s) =>
        [0.95, 0.6].map((y) => (
          <mesh key={`${s}${y}`} position={[-0.58, y, s * 0.755]} material={mats.chrome}>
            <boxGeometry args={[0.05, 0.03, 0.02]} />
          </mesh>
        )),
      )}
      {/* round wing mirror on the driver's side */}
      <group position={[0.55, 1.12, 0.78]}>
        <mesh position={[0, 0.05, 0.03]} rotation={[0.4, 0, 0]} material={mats.chrome}>
          <cylinderGeometry args={[0.006, 0.006, 0.12, 6]} />
        </mesh>
        <mesh position={[0, 0.1, 0.06]} rotation={[0, Math.PI / 2, 0]} material={mats.chrome}>
          <cylinderGeometry args={[0.05, 0.05, 0.02, 20]} />
        </mesh>
      </group>
      {/* wipers resting on the screen */}
      {[0.25, -0.25].map((z) => (
        <mesh key={z} position={[0.47, 1.14, z]} rotation={[0.9, 0, 0.65]} material={mats.wing}>
          <boxGeometry args={[0.012, 0.012, 0.34]} />
        </mesh>
      ))}
      {/* front grille slats + number plates */}
      {[0.64, 0.7, 0.76, 0.82].map((y) => (
        <mesh key={y} position={[1.965, y, 0]} material={mats.wing}>
          <boxGeometry args={[0.01, 0.015, 0.44]} />
        </mesh>
      ))}
      <mesh position={[2.05, 0.5, 0]} rotation={[0, Math.PI / 2, 0]} material={mats.plate}>
        <planeGeometry args={[0.36, 0.09]} />
      </mesh>
      <mesh position={[-2.0, 0.55, 0]} rotation={[0, -Math.PI / 2, 0]} material={mats.plate}>
        <planeGeometry args={[0.36, 0.09]} />
      </mesh>
      {/* soft contact shadow so it sits on the road. It rides 3 cm up: the
          body roll tilts it by up to ±6 mm, and lower it dipped into the
          lane dashes and crosswalk stripes (1 cm tall) and flickered. */}
      <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]} material={mats.shadow} renderOrder={1}>
        <planeGeometry args={[4.4, 1.9]} />
      </mesh>
      </StaticBatch>
      {/* tall thin tyres, cream rims, chrome hub caps */}
      {wheelAt.map((p, i) => (
        <group key={i} position={p} ref={(g) => { if (g) wheels.current[i] = g; }}>
          <mesh geometry={parts.tyre} material={mats.tyre} castShadow />
          <mesh geometry={parts.rim} material={mats.rim} />
          <mesh geometry={parts.hub} material={mats.chrome} position={[0, 0, p[2] > 0 ? 0.05 : -0.05]} rotation={[p[2] > 0 ? 0 : Math.PI, 0, 0]} />
        </group>
      ))}
    </group>
  );
}

