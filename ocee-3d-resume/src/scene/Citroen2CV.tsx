import { Suspense, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { reducedMotion, scrollState } from "../scroll";
import { carSound, honk } from "../audio";
import { STOP_COUNT } from "./stops";
import { LITE } from "../lite";
import type { V3 } from "./palette";
import { canvasTexture } from "./Primitives";
import { StaticBatch } from "./StaticBatch";
import {
  along, BELT, cabin, COWL_SEAM, decal, DOOR_ARCH, DOOR_FOOT, DOOR_FRONT, DOOR_MID, DOOR_REAR,
  frontWing, hood, HOOD_SEAM, hoodGeometry, inside, mapSide, openCabin, openCloth, rearWing, ribbon, roundBox, sideZ, WIN_BACK_DOOR, WIN_FRONT_DOOR, WIN_REAR, windowFrame, wound,
  type P2,
} from "./deuxChevaux";
import { donkWheel, WHEEL_R } from "./donkWheel";
import { Driver, WHEEL_AT, type Hail } from "./Driver";
import { Deferred } from "./Deferred";
import { greeting } from "./greeting";
import { AvatarErrorBoundary } from "./AvatarErrorBoundary";

// An electric-converted Citroën 2CV that rolls along the street while the
// camera sits on the final (Works) view: 1 s after arriving it drives by
// once; it comes again only after leaving the view and returning. Its shape
// comes from deuxChevaux.ts, traced from the real car: one long arc for the
// roof, a fluted bonnet falling into the grille, domed wings, and round lamps
// on a bar. Sizes are real-world metres (3.83 m long, 1.48 m wide), riding a
// little high on tall, thin wheels.

const BODY = "#1f3a6d"; // dark blue
const ACCENT = "#f6f4ee"; // white accents
const CHROME = { color: "#dfe4ea", metalness: 1, roughness: 0.18 };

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
function shadowTexture() {
  // Plane is 4.4 m (x: -2.2..2.2) × 1.9 m (z: -0.95..0.95).
  return canvasTexture(256, 128, (g) => {
    // Centered body shade (scale before creating the gradient so the centre stays at y = 64).
    g.save();
    g.scale(1, 0.5);
    const body = g.createRadialGradient(128, 128, 12, 128, 128, 108);
    body.addColorStop(0, "rgba(24,18,38,0.48)");
    body.addColorStop(0.7, "rgba(24,18,38,0.28)");
    body.addColorStop(1, "rgba(24,18,38,0)");
    g.fillStyle = body;
    g.fillRect(0, 0, 256, 256);
    g.restore();
    // Tight contact shadows right under the four tyres so their shadows start at the rubber.
    for (const wx of [FRONT_AXLE, REAR_AXLE]) {
      for (const wz of [-0.63, 0.63]) {
        const cx = ((wx + 2.2) / 4.4) * 256;
        const cy = (0.5 - wz / 1.9) * 128;
        g.save();
        g.translate(cx, cy);
        g.scale(1, 0.45);
        const t = g.createRadialGradient(0, 0, 2, 0, 0, 22);
        t.addColorStop(0, "rgba(20,14,34,0.72)");
        t.addColorStop(0.65, "rgba(20,14,34,0.42)");
        t.addColorStop(1, "rgba(20,14,34,0)");
        g.fillStyle = t;
        g.fillRect(-24, -24, 48, 48);
        g.restore();
      }
    }
  });
}

const SIDES = [1, -1];
const SEE_THROUGH = 0.15; // how much of the cabin shows through the windows
const LIFT = 0.1; // how much the body is raised for the tall wheels: the front arches just clear the tyres
// The real car has its axles at 1.2 and -1.2. These wheels are bigger, so the rear ones sit
// a little further back, in the middle of the wing (Ocee, Dec 22).
const REAR_AXLE = -1.31;
const FRONT_AXLE = 1.185;
const WHEELS: V3[] = [
  [FRONT_AXLE, WHEEL_R, 0.63],
  [FRONT_AXLE, WHEEL_R, -0.63],
  [REAR_AXLE, WHEEL_R, 0.63],
  [REAR_AXLE, WHEEL_R, -0.63],
];
// Phones draw the shadows once and keep them, so there the car casts none (a
// frozen one would stay on the road); the soft patch under it does the job.
const LAMP: V3 = [1.56, 0.835, 0.52];

function buildParts() {
  const cloth0 = along(cabin, (r) => r.y > 1.455); // lip over the windscreen
  const cloth1 = along(cabin, (r) => r.x < -1.0 && r.y < 1.075); // bar over the boot lid
  const lid1 = along(cabin, (r) => r.x < -1.0 && r.y < 0.63); // foot of the boot lid
  const grilleAt = along(hood, (r) => r.x > 1.0 && r.y < 0.735);
  const onCabin = (lift: number) => (z: number, d: number) => cabin.at(d, z, lift);
  const onHood = (lift: number) => (z: number, d: number) => hood.at(d, z, lift);
  const screen = roundBox(1.02, 0.32, 0.05, -0.05, 0, cloth0 - 0.21);
  const back = roundBox(0.9, 0.3, 0.09, 0.1, 0, cloth1 - 0.24);
  // a line across or along one of the shells, as a thin tube
  const tube = (pts: V3[], r: number, seg = 24) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), seg, r, 6, false);
  const span = (k: number) => Array.from({ length: k + 1 }, (_, i) => -1 + (2 * i) / k);
  const grille = roundBox(0.5, 0.215, 0.045, -0.12, 0, grilleAt);
  const front = SIDES.map(frontWing), rear = SIDES.map(rearWing);
  const sides = (line: P2[], w: number, lift: number) => SIDES.map((s) => ribbon(line, w, lift, s));
  const windows = [WIN_FRONT_DOOR, WIN_BACK_DOOR, WIN_REAR];
  // the bumpers bow across the car, like the real blades
  const bumper = (mid: number, end: number) =>
    tube(span(8).map((u): V3 => [mid + (end - mid) * Math.pow(Math.abs(u), 2.4), 0, u * 0.71]), 0.03, 28).scale(1, 1.35, 1).translate(0, 0.43, 0);
  const bucket = new THREE.LatheGeometry(
    [[0.001, -0.15], [0.036, -0.143], [0.066, -0.115], [0.087, -0.065], [0.095, 0], [0.093, 0.008]].map(([r, y]) => new THREE.Vector2(r, y)),
    28,
  ).rotateZ(-Math.PI / 2); // open end forward (+x)
  const shellCut = openCabin([screen, back], windows);
  return {
    body: [shellCut, hoodGeometry(), ...front, ...rear],
    // dark lining: the wheel arches, and the cabin seen from inside
    arches: [...front, shellCut].map(inside),
    cloth: openCloth(cloth0 - 0.02, cloth1, back),
    glass: [
      decal(wound(screen, -1), onCabin(0.008)),
      decal(wound(back, -1), onCabin(0.017)),
      // the driver's own window (left, -z) is wound down
      ...windows.flatMap((w) => SIDES.filter((s) => !(w === WIN_FRONT_DOOR && s < 0)).map((s) => decal(wound(w, s), mapSide(s, 0.009)))),
    ],
    seals: [
      windowFrame(screen, onCabin(0.004), 0.018),
      windowFrame(back, onCabin(0.014), 0.014),
      ...windows.flatMap((w) => SIDES.map((s) => windowFrame(w, mapSide(s, 0.005), 0.016))),
      ...[DOOR_FRONT, DOOR_REAR, DOOR_MID, DOOR_FOOT].flatMap((l) => sides(l, 0.012, 0.003)),
      ...sides(COWL_SEAM, 0.01, 0.003),
      ...sides(HOOD_SEAM, 0.014, 0.005),
      decal(grille, onHood(0.012), 3),
    ],
    chrome: [
      ...sides(DOOR_ARCH, 0.02, 0.01),
      windowFrame(back, onCabin(0.012), 0.028),
      decal(grille, onHood(0.007), 3, 0.022),
      // bar at the top of the boot lid, slats of the grille
      tube(span(8).map((u) => cabin.at(cloth1, u * 0.52, 0.012)), 0.013),
      ...[-0.066, -0.033, 0, 0.033, 0.066].map((o) => tube(span(4).map((u) => hood.at(grilleAt + o, u * (0.237 + o * 0.25), 0.016)), 0.006, 10)),
      // the double chevron
      ...[-0.022, 0.03].map((o) => tube([hood.at(grilleAt + o + 0.028, -0.055, 0.026), hood.at(grilleAt + o - 0.02, -0.004, 0.026), hood.at(grilleAt + o - 0.02, 0.004, 0.026), hood.at(grilleAt + o + 0.028, 0.055, 0.026)], 0.0095, 14)),
      bumper(1.82, 1.65),
      bumper(-1.99, -1.87),
    ],
    // the moulding under the windows
    accent: sides(BELT, 0.03, 0.009),
    // three pressed ribs down the boot lid
    ribs: [-0.055, 0, 0.055].map((z) => tube([0.05, 0.3, 0.6, 0.95].map((f) => cabin.at(cloth1 + (lid1 - cloth1) * f, z, 0.004)), 0.008, 12)),
    lidEdge: tube(span(6).map((u) => cabin.at(lid1, u * 0.5, 0.002)), 0.005, 14),
    handle: cabin.at(lid1 - 0.06, 0, 0.02),
    bucket,
    // left and right wheels are mirror images, like a directional rim
    wheels: [donkWheel(1), donkWheel(-1)],
  };
}

/** The car itself, standing still, facing +x. */
export function CarBody({ wheels, hail }: { wheels?: React.MutableRefObject<THREE.Group[]>; hail?: React.MutableRefObject<Hail> }) {
  const parts = useMemo(buildParts, []);
  const mats = useMemo(
    () => ({
      body: new THREE.MeshPhysicalMaterial({ color: BODY, roughness: 0.32, metalness: 0.15, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 1.3, shadowSide: THREE.DoubleSide }),
      // tinted glass, 15% see-through (Ocee, Dec 22). Only the panes facing the
      // viewer draw, so the tint isn't doubled by the far side of the car.
      glass: new THREE.MeshPhysicalMaterial({ color: "#1c2733", roughness: 0.03, metalness: 0.6, clearcoat: 1, envMapIntensity: 1.6, transparent: true, opacity: 1 - SEE_THROUGH, depthWrite: false, userData: { surface: "metal" } }),
      seat: new THREE.MeshStandardMaterial({ color: "#e6d2ae", roughness: 0.9 }),
      soft: new THREE.MeshStandardMaterial({ color: "#1d1e26", roughness: 0.95, side: THREE.DoubleSide, shadowSide: THREE.DoubleSide }),
      chrome: new THREE.MeshStandardMaterial({ ...CHROME, side: THREE.DoubleSide }),
      tyre: new THREE.MeshStandardMaterial({ color: "#1d1d20", roughness: 0.9 }),
      rim: new THREE.MeshStandardMaterial({ color: "#eef2f7", metalness: 0.3, roughness: 0.22 }),
      accent: new THREE.MeshPhysicalMaterial({ color: ACCENT, roughness: 0.3, clearcoat: 1, side: THREE.DoubleSide }),
      lamp: new THREE.MeshPhysicalMaterial({ color: "#fff8e6", emissive: "#fff1c9", emissiveIntensity: 0.9, roughness: 0.05, clearcoat: 1 }),
      reflector: new THREE.MeshStandardMaterial({ color: "#f2f4f7", metalness: 1, roughness: 0.08 }),
      red: new THREE.MeshStandardMaterial({ color: "#c81d25", emissive: "#7a0a10", emissiveIntensity: 0.6, userData: { keepColor: true } }),
      amber: new THREE.MeshStandardMaterial({ color: "#f48c1e", roughness: 0.3, userData: { keepColor: true } }),
      seal: new THREE.MeshStandardMaterial({ color: "#1b1b1f", roughness: 0.7, side: THREE.DoubleSide }),
      lining: new THREE.MeshStandardMaterial({ color: "#1b1b1f", roughness: 0.9 }), // one-sided: seen only from inside
      plate: new THREE.MeshStandardMaterial({ map: plateTexture(), roughness: 0.4 }),
      shadow: new THREE.MeshBasicMaterial({ map: shadowTexture(), transparent: true, depthWrite: false, toneMapped: false }),
    }),
    [],
  );

  return (
    <>
      {/* the body moves as one piece: merge its static parts (wheels spin, so they stay out) */}
      <group position={[0, LIFT, 0]}>
      <StaticBatch>
        {parts.body.map((g, i) => <mesh key={i} geometry={g} material={mats.body} castShadow={!LITE} />)}
        {parts.arches.map((g, i) => <mesh key={i} geometry={g} material={mats.lining} />)}
        <mesh geometry={parts.cloth} material={mats.soft} castShadow={!LITE} />
        {parts.glass.map((g, i) => <mesh key={i} geometry={g} material={mats.glass} />)}
        {parts.seals.map((g, i) => <mesh key={i} geometry={g} material={mats.seal} />)}
        {parts.chrome.map((g, i) => <mesh key={i} geometry={g} material={mats.chrome} />)}
        {parts.accent.map((g, i) => <mesh key={i} geometry={g} material={mats.accent} />)}
        {parts.ribs.map((g, i) => <mesh key={i} geometry={g} material={mats.body} />)}
        <mesh geometry={parts.lidEdge} material={mats.seal} />
        <mesh position={parts.handle} material={mats.chrome}>
          <boxGeometry args={[0.02, 0.022, 0.09]} />
        </mesh>
        {/* floor and wheel housings, dark, so nothing shows through the arches */}
        <mesh position={[-0.1, 0.4, 0]} material={mats.seal}>
          <boxGeometry args={[3.2, 0.1, 0.92]} />
        </mesh>
        {/* cabin: bulkhead and dash, two front seats, rear bench, steering wheel */}
        <mesh position={[0.56, 0.72, 0]} material={mats.seal}>
          <boxGeometry args={[0.1, 0.6, 1.12]} />
        </mesh>
        <mesh position={[-0.45, 0.46, 0]} material={mats.seal}>
          <boxGeometry args={[2.1, 0.04, 1.16]} />
        </mesh>
        {[...SIDES.map((s) => [-0.12, s * 0.32, 0.46, -0.17]), [-0.95, 0, 1.04, 0]].map(([x, z, w, y]) => (
          <group key={x + z} position={[x, y, z]}>
            <mesh position={[0.2, 0.68, 0]} rotation={[0, 0, 0.1]} material={mats.seat}>
              <boxGeometry args={[0.46, 0.1, w]} />
            </mesh>
            <mesh position={[-0.08, 0.93, 0]} rotation={[0, 0, 0.2]} material={mats.seat}>
              <boxGeometry args={[0.08, 0.54, w]} />
            </mesh>
          </group>
        ))}
        {/* steering wheel: the 2CV's single spoke, and the horn in the middle */}
        <group position={WHEEL_AT} rotation={[0, Math.PI / 2, -0.55, "ZYX"]}>
          <mesh material={mats.accent}>
            <torusGeometry args={[0.18, 0.012, 8, 28]} />
          </mesh>
          <mesh position={[0, -0.09, 0]} material={mats.accent}>
            <boxGeometry args={[0.024, 0.18, 0.012]} />
          </mesh>
          <mesh rotation={[Math.PI / 2, 0, 0]} material={mats.accent}>
            <cylinderGeometry args={[0.042, 0.042, 0.03, 18]} />
          </mesh>
        </group>
        {SIDES.map((s) => (
          <group key={s}>
            {/* sill under the doors */}
            <mesh position={[-0.05, 0.372, s * 0.6]} material={mats.seal}>
              <boxGeometry args={[1.42, 0.055, 0.05]} />
            </mesh>
            {/* door handles, by the middle pillar and the rear edge */}
            {[-0.13, -0.86].map((x) => (
              <mesh key={x} position={[x, 0.93, s * (sideZ(x, 0.93) + 0.018)]} material={mats.chrome}>
                <boxGeometry args={[0.1, 0.018, 0.022]} />
              </mesh>
            ))}
            {/* round charging flap on the rear wing, where the filler cap was */}
            <mesh position={[-1.55, 0.735, s * 0.655]} rotation={[Math.PI / 2 - s * 0.5, 0, 0]} material={mats.chrome}>
              <cylinderGeometry args={[0.032, 0.032, 0.03, 16]} />
            </mesh>
            {/* round mirror on a stalk */}
            <group position={[0.5, 1.07, s * 0.6]}>
              <mesh position={[0, 0.02, s * 0.06]} rotation={[s * 1.2, 0, 0]} material={mats.chrome}>
                <cylinderGeometry args={[0.006, 0.006, 0.14, 6]} />
              </mesh>
              <mesh position={[0, 0.045, s * 0.15]} rotation={[0, 0, Math.PI / 2]} material={mats.chrome}>
                <cylinderGeometry args={[0.058, 0.04, 0.03, 20]} />
              </mesh>
            </group>
            {/* round headlamp beside the bonnet, on the end of the bar */}
            <group position={[LAMP[0], LAMP[1], s * LAMP[2]]}>
              <mesh position={[-0.06, -0.1, 0]} material={mats.chrome}>
                <cylinderGeometry args={[0.012, 0.016, 0.07, 10]} />
              </mesh>
              <mesh geometry={parts.bucket} material={mats.accent} castShadow={!LITE} />
              <mesh position={[0.006, 0, 0]} rotation={[0, Math.PI / 2, 0]} material={mats.chrome}>
                <torusGeometry args={[0.092, 0.011, 8, 32]} />
              </mesh>
              <mesh position={[0.006, 0, 0]} rotation={[0, 0, -Math.PI / 2]} scale={[1, 0.3, 1]} material={mats.lamp}>
                <sphereGeometry args={[0.088, 24, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
              </mesh>
            </group>
            {/* amber indicator on the front of the wing */}
            <mesh position={[1.6, 0.6, s * 0.59]} rotation={[0, 0, -Math.PI / 2 + 0.28]} material={mats.amber}>
              <cylinderGeometry args={[0.034, 0.038, 0.03, 18]} />
            </mesh>
            {/* bumper over-riders and tail lamps */}
            <mesh position={[1.84, 0.5, s * 0.36]} material={mats.chrome}>
              <capsuleGeometry args={[0.024, 0.2, 4, 10]} />
            </mesh>
            <mesh position={[-1.965, 0.545, s * 0.41]} rotation={[0, 0, -0.45]} material={mats.red}>
              <boxGeometry args={[0.05, 0.1, 0.13]} />
            </mesh>
            {/* rounded ends of the bumpers */}
            {[1.65, -1.87].map((x) => (
              <mesh key={x} position={[x, 0.43, s * 0.71]} scale={[0.03, 0.0405, 0.03]} material={mats.chrome}>
                <sphereGeometry args={[1, 10, 8]} />
              </mesh>
            ))}
            {/* wipers resting on the screen */}
            <mesh position={cabin.at(0.155, s * 0.2, 0.018)} rotation={[s * 0.1, 0, 0.71]} material={mats.seal}>
              <boxGeometry args={[0.01, 0.012, 0.34]} />
            </mesh>
          </group>
        ))}
        {/* the bar that carries the lamps */}
        <mesh position={[LAMP[0] - 0.06, 0.715, 0]} rotation={[Math.PI / 2, 0, 0]} material={mats.chrome}>
          <cylinderGeometry args={[0.014, 0.014, 1.06, 10]} />
        </mesh>
        <mesh position={[1.86, 0.53, 0]} rotation={[0, Math.PI / 2, 0]} material={mats.plate}>
          <planeGeometry args={[0.4, 0.1]} />
        </mesh>
        <mesh position={[-1.99, 0.55, 0]} rotation={[0, -Math.PI / 2, 0]} material={mats.plate}>
          <planeGeometry args={[0.4, 0.1]} />
        </mesh>
        {/* axles, in the gap under the lifted body */}
        {[FRONT_AXLE, REAR_AXLE].map((x) => (
          <mesh key={x} position={[x, WHEEL_R - LIFT, 0]} rotation={[Math.PI / 2, 0, 0]} material={mats.seal}>
            <cylinderGeometry args={[0.03, 0.03, 1.16, 8]} />
          </mesh>
        ))}
      </StaticBatch>
      {/* Ocee at the wheel; without the file the car simply drives by empty */}
      <AvatarErrorBoundary fallback={null}>
        <Suspense fallback={null}>
          <Deferred>
            <Driver hail={hail} />
          </Deferred>
        </Suspense>
      </AvatarErrorBoundary>
      </group>
      {/* soft contact shadow + per-tyre pads so it sits firmly on the road.
          Rides 2 cm up so it stays clear of the 1 cm lane dashes and crosswalk
          stripes even during ±6 mm body roll. */}
      <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]} material={mats.shadow} renderOrder={1}>
        <planeGeometry args={[4.4, 1.9]} />
      </mesh>
      {/* tall, thin show wheels (see donkWheel.ts) */}
      {WHEELS.map((p, i) => {
        const w = parts.wheels[p[2] > 0 ? 0 : 1];
        return (
          <group key={i} position={p} ref={(g) => { if (g && wheels) wheels.current[i] = g; }}>
            <group rotation={[0, p[2] > 0 ? 0 : Math.PI, 0]}>
              <mesh geometry={w.tyre} material={mats.tyre} castShadow={!LITE} />
              <mesh geometry={w.metal} material={mats.rim} />
              <mesh geometry={w.paint} material={mats.body} />
              <mesh geometry={w.dark} material={mats.seal} castShadow={!LITE} />
            </group>
          </group>
        );
      })}
    </>
  );
}

// True while the car drives by: phones hold off redrawing the sun's shadow map
// then (see PhoneClock), so the car's shadow isn't left behind on the road.
export const carShadow = { live: false };

// The hello, by where the car is along the street (it drives toward -x, and the
// kiosco stands at x -1.6): his hand goes up as the nose reaches the kiosco,
// waves past it and comes down once it's behind him. The other hand presses
// the horn twice on the way.
export const HORN_AT = [1, 0];
export function hailAt(x: number, out: Hail) {
  const ss = THREE.MathUtils.smoothstep;
  // eases in from metre a to b along the drive, and out again from c to d
  const during = (a: number, b: number, c: number, d: number) => ss(-x, a, b) * (1 - ss(-x, c, d));
  out.up = during(-3.4, -1.8, 3.4, 5);
  out.look = during(-1.6, -0.5, 0.9, 2.1); // about a second
  out.reach = during(-2.8, -1.6, 0.8, 2);
  out.press = Math.max(...HORN_AT.map((h) => during(-h - 0.3, -h, -h + 0.2, -h + 0.5)));
  return out;
}

const still = reducedMotion(); // reduced motion: the car stays away

// The shopkeeper answers a moment after the first honk and keeps the hand up
// until the car has passed the kiosco.
const REPLY = [0.6, -4.6];

export function Citroen2CV({ lane }: { lane: V3 }) {
  const ref = useRef<THREE.Group>(null);
  const wheels = useRef<THREE.Group[]>([]);
  // armed: ready to drive by once after arriving at Works
  // active: waiting the 1 s arrival delay or crossing the street
  // done: finished its single pass — stays off until the visitor returns to
  //       an anterior focus area (Mango Tree or earlier)
  const phase = useRef<"armed" | "active" | "done">("armed");
  const held = useRef(0);
  const prevX = useRef(-99);
  const hail = useRef<Hail>({ up: 0, look: 0, reach: 0, press: 0 });
  const honked = useRef(0);
  const soundLive = useRef(false);

  const SPEED = 2.8; // m/s (~10 km/h), half the earlier 5.6 (Ocee, Dec 22)
  const span = useRef(32); // metres from one end of the drive to the other
  useFrame((st, dt) => {
    const g = ref.current;
    if (!g) return;
    const p = scrollState.progress * (STOP_COUNT - 1);
    const atWorks = p > STOP_COUNT - 1.1;
    // Re-arm only after leaving Works back to an anterior focus area (stop 4 /
    // Mango Tree or earlier), so scroll bounce, mobile address-bar resizes, or
    // scrolling inside the Projects sheet never reset and replay the car.
    const atAnterior = p <= STOP_COUNT - 1.85;
    const stopCar = () => {
      g.visible = false;
      carShadow.live = false;
      greeting.carX = null;
      greeting.reply = false;
      prevX.current = -99;
      honked.current = 0;
      if (soundLive.current) {
        soundLive.current = false;
        carSound(0, 1, 0);
      }
    };

    if (atAnterior) {
      phase.current = "armed";
      held.current = 0;
      stopCar();
      return;
    }

    if (phase.current === "armed") {
      if (still || !atWorks || scrollState.sheetUp || scrollState.occluded) {
        stopCar();
        return;
      }
      phase.current = "active";
      held.current = 0;
      honked.current = 0;
      span.current = 13 * (st.camera as THREE.PerspectiveCamera).aspect + 10;
    }

    if (phase.current === "done") {
      stopCar();
      return;
    }

    // Active pass: if the visitor heads back toward the anterior stop or slides
    // the Projects sheet up over the street, end the pass quietly and stay done
    // until reloaded from an anterior focus area.
    if (p <= STOP_COUNT - 1.5 || scrollState.sheetUp || scrollState.occluded) {
      phase.current = "done";
      stopCar();
      return;
    }

    const stepDt = Math.min(dt, 0.1);
    held.current += stepDt;
    // one pass, 1 s after arriving on the view; it only drives by again
    // after returning to an anterior focus area and coming back
    const cyc = held.current - 1; // starts 1 s after arriving (Ocee's ask)
    // starts just out of sight, so a narrow screen doesn't wait for a slow car
    if (cyc < 0) {
      span.current = 13 * (st.camera as THREE.PerspectiveCamera).aspect + 10;
      stopCar();
      return;
    }

    const SPAN = span.current;
    if (cyc * SPEED >= SPAN) {
      phase.current = "done";
      stopCar();
      return;
    }

    g.visible = true;
    carShadow.live = true;
    const x = -SPAN / 2 + cyc * SPEED;
    // far lane, heading west (-x), as right-hand traffic would
    g.position.set(lane[0] - x, lane[1] + Math.abs(Math.sin(cyc * 9)) * 0.004, lane[2]);
    g.rotation.y = Math.PI;
    hailAt(g.position.x, hail.current);
    greeting.carX = g.position.x;
    greeting.reply = g.position.x < REPLY[0] && g.position.x > REPLY[1];
    if (honked.current < HORN_AT.length && g.position.x <= HORN_AT[honked.current]) {
      honked.current++;
      honk(THREE.MathUtils.clamp((g.position.x - st.camera.position.x) / 10, -1, 1));
    }
    // soft body roll on the famously bouncy suspension
    g.rotation.x = Math.sin(st.clock.elapsedTime * 3.1) * 0.006;
    wheels.current.forEach((w) => w && (w.rotation.z = (-cyc * SPEED) / WHEEL_R));
    // electric motor sound: louder and higher as it passes, panned with it
    const cam = st.camera.position;
    const dx = g.position.x - cam.x;
    const dz = g.position.z - cam.z;
    const dist = Math.hypot(dx, dz, g.position.y - cam.y);
    const vel = prevX.current > -90 ? (g.position.x - prevX.current) / Math.max(stepDt, 1e-3) : 0;
    prevX.current = g.position.x;
    const approach = -(vel * dx) / Math.max(dist, 1); // + when coming closer
    soundLive.current = true;
    carSound(
      Math.min(1, 9 / (dist * dist) + 0.02) * Math.min(1, (SPAN / 2 - Math.abs(x)) / 3),
      1 + approach / 60,
      THREE.MathUtils.clamp(dx / 10, -1, 1),
    );
  });

  return (
    <group ref={ref} userData={{ dynamic: true }} visible={false}>
      <CarBody wheels={wheels} hail={hail} />
    </group>
  );
}
