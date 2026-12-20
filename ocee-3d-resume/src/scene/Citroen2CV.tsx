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
// 2CV's sloping tail, upright windscreen and long rounded bonnet; separate
// black front wings, rear wheel spats, round lamps on a bar, a rolled canvas
// roof and tall thin tyres.

const BODY = "#1f3a6d"; // dark blue
const WING = "#1f3a6d"; // wings in the body colour
const ACCENT = "#f6f4ee"; // white accents
const CANVAS = "#f6f4ee"; // white canvas roof
const CHROME = { color: "#dfe4ea", metalness: 1, roughness: 0.18 };

function sideProfile() {
  const s = new THREE.Shape();
  s.moveTo(-1.84, 0.34);
  s.lineTo(1.8, 0.34);
  s.quadraticCurveTo(1.93, 0.36, 1.92, 0.58); // nose
  s.quadraticCurveTo(1.9, 0.86, 1.55, 0.94); // top of the grille
  s.quadraticCurveTo(0.95, 1.08, 0.5, 1.1); // long bonnet
  s.lineTo(0.18, 1.52); // windscreen
  s.quadraticCurveTo(0.12, 1.58, 0.0, 1.58);
  s.lineTo(-0.95, 1.57); // roof
  s.quadraticCurveTo(-1.6, 1.5, -1.82, 1.02); // sloping tail
  s.quadraticCurveTo(-1.93, 0.75, -1.9, 0.5);
  s.quadraticCurveTo(-1.9, 0.36, -1.84, 0.34);
  return s;
}

// side window outlines (x, y) — a front door window and a rear window
const WINDOWS: [number, number][][] = [
  [
    [0.12, 1.12],
    [0.12, 1.5],
    [-0.55, 1.5],
    [-0.55, 1.12],
  ],
  [
    [-0.65, 1.12],
    [-0.65, 1.5],
    [-1.05, 1.49],
    [-1.4, 1.3],
    [-1.4, 1.12],
  ],
];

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

// While the car drives by, phones redraw the sun's shadow map every frame
// (see PhoneClock), so its shadow doesn't trail and jump behind it.
export const carShadow = { live: false };

export function Citroen2CV({ lane }: { lane: V3 }) {
  const ref = useRef<THREE.Group>(null);
  const wheels = useRef<THREE.Group[]>([]);
  const held = useRef(0);
  const prevX = useRef(-99);
  const parts = useMemo(() => {
    const body = new THREE.ExtrudeGeometry(sideProfile(), {
      depth: 1.2,
      bevelEnabled: true,
      bevelThickness: 0.14,
      bevelSize: 0.08,
      bevelSegments: 6,
      curveSegments: 24,
    });
    body.translate(0, 0, -0.6);
    body.computeVertexNormals();
    // front wing: an arch over the wheel, bulging out from the body side
    const ws = new THREE.Shape();
    ws.moveTo(-0.5, 0.4);
    ws.quadraticCurveTo(-0.46, 0.98, 0.05, 1.0);
    ws.quadraticCurveTo(0.45, 0.98, 0.62, 0.6);
    ws.lineTo(0.62, 0.42);
    ws.lineTo(0.42, 0.42);
    ws.absarc(0, 0.32, 0.4, 0.25, Math.PI - 0.15, false);
    ws.lineTo(-0.5, 0.4);
    const wing = new THREE.ExtrudeGeometry(ws, {
      depth: 0.12,
      bevelEnabled: true,
      bevelThickness: 0.06,
      bevelSize: 0.05,
      bevelSegments: 5,
      curveSegments: 20,
    });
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
    const onProfile = (p0: [number, number], c: [number, number], p1: [number, number], t0: number, t1: number, lift = 0.085) => {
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
    // boot lid ribs following the sloping tail
    const tailCurve = onProfile([-0.95, 1.57], [-1.6, 1.5], [-1.82, 1.02], 0.1, 0.9);
    const tailRib = new THREE.TubeGeometry(tailCurve, 24, 0.016, 8, false);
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
    return { body, wing, win, screen, tyre, rim, hub, rib, tailRib, swage, bucket };
  }, []);
  const mats = useMemo(
    () => ({
      body: new THREE.MeshPhysicalMaterial({ color: BODY, roughness: 0.32, metalness: 0.15, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 1.3 }),
      wing: new THREE.MeshPhysicalMaterial({ color: WING, roughness: 0.3, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.1 }),
      glass: new THREE.MeshPhysicalMaterial({ color: "#1c2733", roughness: 0.03, metalness: 0.6, clearcoat: 1, envMapIntensity: 1.6, side: THREE.DoubleSide }),
      canvas: new THREE.MeshStandardMaterial({ color: CANVAS, roughness: 0.95 }),
      chrome: new THREE.MeshStandardMaterial(CHROME),
      tyre: new THREE.MeshStandardMaterial({ color: "#1d1d20", roughness: 0.9 }),
      rim: new THREE.MeshStandardMaterial({ color: ACCENT, roughness: 0.35 }),
      accent: new THREE.MeshPhysicalMaterial({ color: ACCENT, roughness: 0.3, clearcoat: 1 }),
      lamp: new THREE.MeshPhysicalMaterial({ color: "#fff8e6", emissive: "#fff1c9", emissiveIntensity: 0.9, roughness: 0.05, clearcoat: 1 }),
      reflector: new THREE.MeshStandardMaterial({ color: "#f2f4f7", metalness: 1, roughness: 0.08 }),
      red: new THREE.MeshStandardMaterial({ color: "#c81d25", emissive: "#7a0a10", emissiveIntensity: 0.6 }),
      seat: new THREE.MeshStandardMaterial({ color: "#5a4a3c", roughness: 0.9 }),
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
      {/* rolled-back canvas roof */}
      <mesh position={[-0.42, 1.6, 0]} scale={[1, 0.6, 1]} material={mats.canvas}>
        <boxGeometry args={[1.05, 0.1, 1.28]} />
      </mesh>
      <mesh position={[-0.95, 1.63, 0]} rotation={[Math.PI / 2, 0, 0]} material={mats.canvas}>
        <cylinderGeometry args={[0.07, 0.07, 1.22, 16]} />
      </mesh>
      {/* door roundels */}
      {[1, -1].map((s) => (
        <mesh key={s} position={[-0.22, 0.84, s * 0.752]} rotation={[0, s > 0 ? 0 : Math.PI, 0]} material={mats.emblem}>
          <planeGeometry args={[0.24, 0.24]} />
        </mesh>
      ))}
      {/* strapped travel roll on the rear deck */}
      <group position={[-1.45, 1.48, 0]} rotation={[0, 0, -0.55]}>
        <mesh rotation={[Math.PI / 2, 0, 0]} material={mats.canvas} castShadow>
          <cylinderGeometry args={[0.11, 0.11, 0.88, 18]} />
        </mesh>
        {[-0.26, 0.26].map((z) => (
          <mesh key={z} position={[0, 0, z]} material={mats.seat}>
            <torusGeometry args={[0.114, 0.012, 6, 24]} />
          </mesh>
        ))}
      </group>
      {/* front wings (black) and rear wheel spats */}
      {[1, -1].map((s) => (
        <group key={s}>
          <mesh geometry={parts.wing} material={mats.wing} position={[1.2, 0, s > 0 ? 0.7 : -0.82]} castShadow />
          <mesh position={[-1.2, 0.56, s * 0.81]} scale={[0.48, 0.24, 0.04]} material={mats.body}>
            <sphereGeometry args={[1, 24, 12]} />
          </mesh>
        </group>
      ))}
      {/* side windows, both sides */}
      {[1, -1].map((s) =>
        parts.win.map((w, i) => (
          <mesh key={`${s}${i}`} geometry={w} material={mats.glass} position={[0, 0, s * 0.746]} />
        )),
      )}
      {/* windscreen and rear window */}
      <group position={[0.41, 1.36, 0]} rotation={[0, 0, 0.65]}>
        <mesh geometry={parts.screen} material={mats.glass} rotation={[0, Math.PI / 2, 0]} />
      </group>
      <group position={[-1.48, 1.3, 0]} rotation={[0, 0, -0.85]}>
        <mesh material={mats.glass} rotation={[0, -Math.PI / 2, 0]}>
          <planeGeometry args={[0.8, 0.3]} />
        </mesh>
      </group>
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
        <group key={s} position={[1.72, 1.1, s * 0.6]}>
          {/* stalk down to the bar / wing */}
          <mesh position={[-0.05, -0.09, 0]} material={mats.chrome}>
            <cylinderGeometry args={[0.014, 0.02, 0.13, 10]} />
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
      {/* ribbed boot lid */}
      {[-0.4, -0.24, -0.08, 0.08, 0.24, 0.4].map((z) => (
        <mesh key={z} geometry={parts.tailRib} material={mats.body} position={[0, 0.0, z]} />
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

