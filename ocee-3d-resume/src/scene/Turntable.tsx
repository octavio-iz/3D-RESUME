import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { canvasTexture } from "./Primitives";
import type { V3 } from "./palette";

// Record player on the kiosco counter, a Technics SL-1200 seen through
// Moebius (Dec 21): silver deck with a mint band, START/STOP button, pop-up
// strobe and target lights, a terracotta counterweight. Earlier notes: plinth, aluminium platter with
// strobe dots, a spinning black LP with a Kiosco-aqua label, an S-shaped
// tonearm resting in the groove, counterweight, pitch slider and a red
// power light. The record turns at 33⅓ rpm; the arm drifts inward slowly.

const RPM = 33.333;
const W = 0.44; // plinth width (x)
const D = 0.34; // plinth depth (z)
const H = 0.07; // plinth height
const PX = -0.055; // platter centre, left of middle (arm sits on the right)

function vinylTexture() {
  return canvasTexture(512, 512, (g) => {
    const c = 256;
    g.fillStyle = "#0b0b0c";
    g.fillRect(0, 0, 512, 512);
    // fine grooves with a couple of gaps between tracks
    for (let r = 250; r > 92; r -= 1.6) {
      const gap = [210, 176, 140].some((t) => Math.abs(r - t) < 2.2);
      g.strokeStyle = gap
        ? "#050505"
        : `rgba(${40 + (r % 3) * 6},${40 + (r % 3) * 6},${44 + (r % 3) * 6},0.9)`;
      g.lineWidth = gap ? 2.4 : 0.8;
      g.beginPath();
      g.arc(c, c, r, 0, Math.PI * 2);
      g.stroke();
    }
    // soft sheen wedge so the spin reads
    const sheen = g.createConicGradient(0, c, c);
    sheen.addColorStop(0, "rgba(255,255,255,0.10)");
    sheen.addColorStop(0.08, "rgba(255,255,255,0)");
    sheen.addColorStop(0.5, "rgba(255,255,255,0.07)");
    sheen.addColorStop(0.58, "rgba(255,255,255,0)");
    sheen.addColorStop(1, "rgba(255,255,255,0.10)");
    g.fillStyle = sheen;
    g.beginPath();
    g.arc(c, c, 252, 0, Math.PI * 2);
    g.arc(c, c, 92, 0, Math.PI * 2, true);
    g.fill();
    // label
    g.fillStyle = "#5ee0c8";
    g.beginPath();
    g.arc(c, c, 90, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "#ff6f61";
    g.beginPath();
    g.arc(c, c, 90, Math.PI * 0.15, Math.PI * 0.85);
    g.lineTo(c, c);
    g.fill();
    g.fillStyle = "#111";
    g.font = "italic bold 44px Georgia, serif";
    g.textAlign = "center";
    g.fillText("Kiosco", c, c - 26);
    g.font = "bold 15px Helvetica, Arial, sans-serif";
    g.fillText("LO-FI SESSIONS · 33⅓", c, c + 52);
    // spindle hole
    g.fillStyle = "#222";
    g.beginPath();
    g.arc(c, c, 6, 0, Math.PI * 2);
    g.fill();
  });
}

function strobeTexture() {
  return canvasTexture(512, 64, (g) => {
    g.fillStyle = "#b9bdc2";
    g.fillRect(0, 0, 512, 64);
    g.fillStyle = "#6d7278";
    for (let i = 0; i < 64; i++) g.fillRect(i * 8, 8, 4, 10);
    for (let i = 0; i < 80; i++) g.fillRect(i * 6.4, 30, 3, 10);
    for (let i = 0; i < 96; i++) g.fillRect(i * 5.33, 50, 2.6, 8);
  });
}

// "Lo-Fi" cover, original art in a Moebius vein: flat pastel desert, a
// floating ringed moon, a tiny walker and clean ink lines.
function sleeveTexture() {
  return canvasTexture(256, 256, (g) => {
    const ink = (lw = 2) => {
      g.strokeStyle = "#2a1b3d";
      g.lineWidth = lw;
      g.stroke();
    };
    const sky = g.createLinearGradient(0, 0, 0, 256);
    sky.addColorStop(0, "#a8ddd6");
    sky.addColorStop(0.6, "#fbe8cc");
    sky.addColorStop(1, "#f6c3a0");
    g.fillStyle = sky;
    g.fillRect(0, 0, 256, 256);
    // floating moon with a thin ring
    g.beginPath();
    g.arc(170, 92, 34, 0, Math.PI * 2);
    g.fillStyle = "#f5c22e";
    g.fill();
    ink(2.5);
    g.beginPath();
    g.ellipse(170, 92, 56, 11, -0.25, 0, Math.PI * 2);
    ink(2);
    // mesa and dunes
    g.beginPath();
    g.moveTo(0, 176);
    g.lineTo(40, 176);
    g.lineTo(52, 150);
    g.lineTo(120, 150);
    g.lineTo(132, 176);
    g.lineTo(256, 176);
    g.lineTo(256, 256);
    g.lineTo(0, 256);
    g.closePath();
    g.fillStyle = "#c7b3dd";
    g.fill();
    ink(2.5);
    g.beginPath();
    g.moveTo(0, 210);
    g.bezierCurveTo(80, 190, 160, 230, 256, 200);
    g.lineTo(256, 256);
    g.lineTo(0, 256);
    g.closePath();
    g.fillStyle = "#f2d6a2";
    g.fill();
    ink(2.5);
    // hatching on the dune
    g.strokeStyle = "rgba(42,27,61,0.45)";
    g.lineWidth = 1;
    for (let x = 140; x < 250; x += 7) {
      g.beginPath();
      g.moveTo(x, 222);
      g.lineTo(x + 8, 232);
      g.stroke();
    }
    // tiny walker with a long shadow
    g.fillStyle = "rgba(42,27,61,0.3)";
    g.fillRect(62, 214, 40, 3);
    g.beginPath();
    g.moveTo(58, 216);
    g.lineTo(61, 196);
    g.lineTo(67, 196);
    g.lineTo(70, 216);
    g.closePath();
    g.fillStyle = "#b8694c";
    g.fill();
    ink(1.5);
    g.beginPath();
    g.ellipse(64, 192, 10, 2.5, 0, 0, Math.PI * 2);
    g.fillStyle = "#fff1dc";
    g.fill();
    ink(1.5);
    // title in a tall Deco-ish hand
    g.fillStyle = "#2a1b3d";
    g.font = "bold 52px 'Futura', 'Avenir Next', 'Trebuchet MS', sans-serif";
    g.textAlign = "left";
    g.fillText("Lo-Fi", 18, 60);
    g.font = "bold 12px Helvetica, Arial, sans-serif";
    g.fillText("KIOSCO SESSIONS", 20, 80);
    // thin frame line
    g.strokeStyle = "#2a1b3d";
    g.lineWidth = 3;
    g.strokeRect(6, 6, 244, 244);
  });
}

// The playing record's sleeve, standing on the sidewalk and leaning back
// against the counter (position = its bottom edge, against the counter face).
let _sleeveTex: THREE.Texture | null = null;
export function LeaningSleeve({ position, ry = 0 }: { position: V3; ry?: number }) {
  const tex = useMemo(() => (_sleeveTex ??= sleeveTexture()), []);
  const S = 0.31;
  const tilt = 0.2;
  return (
    <group position={position} rotation={[0, ry, 0]}>
      <mesh position={[0, (S / 2) * Math.cos(tilt), -(S / 2) * Math.sin(tilt)]} rotation={[-tilt, 0, 0]} castShadow>
        <boxGeometry args={[S, S, 0.004]} />
        <meshStandardMaterial attach="material-0" color="#e9e4d8" />
        <meshStandardMaterial attach="material-1" color="#e9e4d8" />
        <meshStandardMaterial attach="material-2" color="#e9e4d8" />
        <meshStandardMaterial attach="material-3" color="#e9e4d8" />
        <meshStandardMaterial attach="material-4" map={tex} roughness={0.7} />
        <meshStandardMaterial attach="material-5" color="#e9e4d8" />
      </mesh>
    </group>
  );
}

export function Turntable({ position, ry = 0 }: { position: V3; ry?: number }) {
  const disc = useRef<THREE.Group>(null);
  const arm = useRef<THREE.Group>(null);
  const t0 = useRef(0);

  const tex = useMemo(
    () => ({
      vinyl: vinylTexture(),
      strobe: strobeTexture(),
    }),
    [],
  );
  const geo = useMemo(() => {
    // S-shaped tonearm tube from the pivot to the headshell
    const path = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(-0.02, 0, 0.06),
      new THREE.Vector3(-0.005, 0, 0.13),
      new THREE.Vector3(-0.04, 0, 0.19),
      new THREE.Vector3(-0.075, 0, 0.215),
    ]);
    const tube = new THREE.TubeGeometry(path, 40, 0.0038, 10, false);
    return { tube };
  }, []);

  useFrame((_, dt) => {
    t0.current += dt;
    if (disc.current) disc.current.rotation.y -= dt * ((RPM * Math.PI * 2) / 60);
    // the arm creeps inward across a side, then lifts back (40 s loop)
    if (arm.current) {
      const k = (t0.current % 40) / 40;
      arm.current.rotation.y = -0.15 - k * 0.33;
    }
  });

  const top = H + 0.006;
  return (
    <group position={position} rotation={[0, ry, 0]} userData={{ dynamic: true }}>
      {/* plinth: an SL-1200-style silver deck, drawn Moebius-flat, with a
          thin mint band round its sides */}
      <mesh position={[0, H / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[W, H, D]} />
        <meshStandardMaterial color="#b9bdc3" metalness={0.35} roughness={0.55} />
      </mesh>
      <mesh position={[0, H * 0.38, 0]}>
        {/* all but flush: a raised lip here drew as a row of moving dots */}
        <boxGeometry args={[W + 0.001, 0.012, D + 0.001]} />
        <meshStandardMaterial color="#9fd8c9" roughness={0.7} />
      </mesh>
      <mesh position={[0, H + 0.002, 0]} receiveShadow>
        <boxGeometry args={[W - 0.006, 0.004, D - 0.006]} />
        <meshPhysicalMaterial color="#d7dade" metalness={0.5} roughness={0.35} clearcoat={0.4} envMapIntensity={0.5} />
      </mesh>
      {/* rubber feet */}
      {[-1, 1].flatMap((sx) =>
        [-1, 1].map((sz) => (
          <mesh key={`${sx}${sz}`} position={[sx * (W / 2 - 0.04), -0.008, sz * (D / 2 - 0.04)]}>
            <cylinderGeometry args={[0.022, 0.026, 0.016, 20]} />
            <meshStandardMaterial color="#141414" roughness={0.9} />
          </mesh>
        )),
      )}

      {/* platter + record (spin together) */}
      <group ref={disc} position={[PX, top, 0]}>
        <mesh position={[0, 0.009, 0]} castShadow>
          <cylinderGeometry args={[0.152, 0.152, 0.018, 64, 1, true]} />
          <meshStandardMaterial map={tex.strobe} metalness={0.85} roughness={0.3} side={THREE.DoubleSide} />
        </mesh>
        <mesh position={[0, 0.0185, 0]}>
          <cylinderGeometry args={[0.15, 0.15, 0.003, 64]} />
          <meshStandardMaterial color="#1a1a1a" roughness={0.95} />
        </mesh>
        {/* the LP */}
        <mesh position={[0, 0.0215, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.149, 96]} />
          <meshPhysicalMaterial map={tex.vinyl} roughness={0.42} clearcoat={0.5} clearcoatRoughness={0.3} envMapIntensity={0.4} />
        </mesh>
        <mesh position={[0, 0.026, 0]}>
          <cylinderGeometry args={[0.0028, 0.0028, 0.014, 12]} />
          <meshStandardMaterial color="#d8d8d8" metalness={1} roughness={0.2} />
        </mesh>
      </group>

      {/* tonearm: pivot base, counterweight, S-tube, headshell + cartridge */}
      <group position={[0.15, top, -0.1]}>
        <mesh position={[0, 0.012, 0]}>
          <cylinderGeometry args={[0.026, 0.03, 0.024, 32]} />
          <meshStandardMaterial color="#c9ccd1" metalness={0.9} roughness={0.25} />
        </mesh>
        {/* arm rest post */}
        <mesh position={[0.035, 0.022, 0.1]}>
          <cylinderGeometry args={[0.005, 0.006, 0.044, 12]} />
          <meshStandardMaterial color="#c9ccd1" metalness={0.9} roughness={0.25} />
        </mesh>
        <group ref={arm} position={[0, 0.042, 0]}>
          <mesh>
            <sphereGeometry args={[0.011, 20, 14]} />
            <meshStandardMaterial color="#d6d8dc" metalness={1} roughness={0.2} />
          </mesh>
          {/* counterweight behind the pivot */}
          <mesh position={[0, 0, -0.05]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.019, 0.019, 0.032, 20]} />
            <meshStandardMaterial color="#b8694c" roughness={0.6} />
          </mesh>
          <mesh position={[0, 0, -0.022]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.004, 0.004, 0.05, 10]} />
            <meshStandardMaterial color="#d6d8dc" metalness={1} roughness={0.2} />
          </mesh>
          <mesh geometry={geo.tube}>
            <meshStandardMaterial color="#e3e5e8" metalness={1} roughness={0.18} />
          </mesh>
          {/* headshell, cartridge (aqua) and finger lift */}
          <group position={[-0.075, -0.004, 0.215]} rotation={[0, 0.45, 0]}>
            <mesh position={[0, 0, 0.012]}>
              <boxGeometry args={[0.018, 0.004, 0.034]} />
              <meshStandardMaterial color="#1d1d1d" metalness={0.5} roughness={0.4} />
            </mesh>
            <mesh position={[0, -0.009, 0.016]}>
              <boxGeometry args={[0.014, 0.014, 0.022]} />
              <meshStandardMaterial color="#2ec4b6" roughness={0.45} />
            </mesh>
            <mesh position={[0.014, 0.002, -0.004]} rotation={[0, 0, -0.5]}>
              <boxGeometry args={[0.014, 0.002, 0.004]} />
              <meshStandardMaterial color="#d6d8dc" metalness={1} roughness={0.2} />
            </mesh>
          </group>
        </group>
        {/* cue lever */}
        <mesh position={[0.045, 0.02, -0.02]} rotation={[0, 0, 0.3]}>
          <boxGeometry args={[0.006, 0.026, 0.006]} />
          <meshStandardMaterial color="#c9ccd1" metalness={0.9} roughness={0.25} />
        </mesh>
      </group>

      {/* controls along the front edge */}
      {/* big flat START/STOP button, front left */}
      <mesh position={[-W / 2 + 0.05, top + 0.002, D / 2 - 0.03]}>
        <boxGeometry args={[0.065, 0.008, 0.035]} />
        <meshStandardMaterial color="#fff1dc" roughness={0.6} />
      </mesh>
      {/* pop-up strobe light at the front-left corner, glowing on the platter edge */}
      <mesh position={[-W / 2 + 0.03, top + 0.009, D / 2 - 0.1]}>
        <cylinderGeometry args={[0.013, 0.015, 0.02, 12]} />
        <meshBasicMaterial color="#ff9a3c" toneMapped={false} />
      </mesh>
      {/* target light on its little post by the pitch slider */}
      <mesh position={[W / 2 - 0.03, top + 0.018, D / 2 - 0.02]}>
        <cylinderGeometry args={[0.004, 0.004, 0.036, 8]} />
        <meshStandardMaterial color="#d6d8dc" metalness={0.8} roughness={0.3} />
      </mesh>
      <mesh position={[W / 2 - 0.03, top + 0.038, D / 2 - 0.02]}>
        <sphereGeometry args={[0.007, 10, 8]} />
        <meshBasicMaterial color="#fff6e0" toneMapped={false} />
      </mesh>
      <mesh position={[-W / 2 + 0.09, top, D / 2 - 0.035]}>
        <cylinderGeometry args={[0.005, 0.005, 0.004, 12]} />
        <meshBasicMaterial color="#ff3b30" toneMapped={false} />
      </mesh>
      {/* pitch slider */}
      <mesh position={[W / 2 - 0.045, top - 0.001, 0.07]}>
        <boxGeometry args={[0.008, 0.002, 0.1]} />
        <meshStandardMaterial color="#0c0c0c" roughness={0.8} />
      </mesh>
      <mesh position={[W / 2 - 0.045, top + 0.004, 0.075]}>
        <boxGeometry args={[0.022, 0.009, 0.013]} />
        <meshStandardMaterial color="#6f9874" roughness={0.6} />
      </mesh>
    </group>
  );
}
