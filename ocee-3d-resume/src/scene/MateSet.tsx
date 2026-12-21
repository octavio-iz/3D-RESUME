import { useMemo } from "react";
import * as THREE from "three";
import { canvasTexture } from "./Primitives";
import type { V3 } from "./palette";

// Mate and termo on the kiosco counter: a calabaza gourd with a silver rim,
// yerba heaped inside and a curved bombilla, next to a green hammertone
// thermos with a handle and pour spout. Lathe profiles keep them smooth.

const lathe = (pts: [number, number][], seg = 48) =>
  new THREE.LatheGeometry(
    pts.map(([r, y]) => new THREE.Vector2(r, y)),
    seg,
  );

// smooth a coarse profile with a Catmull-Rom curve
const smoothProfile = (pts: [number, number][], n = 40): [number, number][] =>
  new THREE.SplineCurve(pts.map(([r, y]) => new THREE.Vector2(r, y)))
    .getPoints(n)
    .map((v) => [Math.max(v.x, 0.0005), v.y]);

export function MateSet({ position, ry = 0 }: { position: V3; ry?: number }) {
  const geo = useMemo(() => {
    // calabaza: round belly, narrow waist, flared lip
    const gourd = lathe(
      smoothProfile([
        [0.001, 0],
        [0.026, 0.004],
        [0.046, 0.026],
        [0.052, 0.05],
        [0.044, 0.077],
        [0.034, 0.093],
        [0.036, 0.104],
      ]),
    );
    const rim = new THREE.TorusGeometry(0.037, 0.005, 10, 40);
    rim.rotateX(Math.PI / 2);
    const yerba = new THREE.SphereGeometry(0.033, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2);
    yerba.scale(1, 0.45, 1);
    // bombilla: a bent tube with a filter spoon at the bottom
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.05, 0),
      new THREE.Vector3(0.008, 0.12, 0.004),
      new THREE.Vector3(0.02, 0.17, 0.01),
      new THREE.Vector3(0.042, 0.19, 0.02),
    ]);
    const bombilla = new THREE.TubeGeometry(curve, 24, 0.0032, 8, false);
    const spoon = new THREE.SphereGeometry(0.011, 16, 10);
    spoon.scale(1, 0.4, 1.4);
    // termo: tall body with shoulders, cap, spout
    const body = lathe(
      smoothProfile([
        [0.001, 0],
        [0.041, 0.002],
        [0.044, 0.012],
        [0.044, 0.215],
        [0.04, 0.235],
        [0.028, 0.25],
        [0.026, 0.262],
      ]),
    );
    const cap = lathe(
      smoothProfile([
        [0.03, 0],
        [0.031, 0.03],
        [0.028, 0.045],
        [0.001, 0.05],
      ]),
    );
    const handleCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.205, 0),
      new THREE.Vector3(0.03, 0.2, 0),
      new THREE.Vector3(0.036, 0.13, 0),
      new THREE.Vector3(0.03, 0.06, 0),
      new THREE.Vector3(0, 0.055, 0),
    ]);
    const handle = new THREE.TubeGeometry(handleCurve, 24, 0.007, 8, false);
    return { gourd, rim, yerba, bombilla, spoon, body, cap, handle };
  }, []);

  // gourd skin: burnt-leather brown with a darker pyrographed band
  const gourdTex = useMemo(
    () =>
      canvasTexture(256, 128, (g) => {
        const grd = g.createLinearGradient(0, 0, 0, 128);
        grd.addColorStop(0, "#5a3420");
        grd.addColorStop(0.5, "#8a5532");
        grd.addColorStop(1, "#4a2a18");
        g.fillStyle = grd;
        g.fillRect(0, 0, 256, 128);
        g.strokeStyle = "rgba(40,20,10,0.7)";
        g.lineWidth = 3;
        for (let x = 0; x < 256; x += 32) {
          g.beginPath();
          g.moveTo(x, 40);
          g.lineTo(x + 16, 30);
          g.lineTo(x + 32, 40);
          g.stroke();
        }
        let s = 3;
        const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
        for (let i = 0; i < 900; i++) {
          g.fillStyle = `rgba(${rnd() > 0.5 ? "30,15,8" : "170,120,80"},0.18)`;
          g.fillRect(rnd() * 256, rnd() * 128, 2, 1);
        }
      }),
    [],
  );
  // hammertone powder coat for the termo
  const hammer = useMemo(
    () =>
      canvasTexture(128, 128, (g) => {
        g.fillStyle = "#2f6b45";
        g.fillRect(0, 0, 128, 128);
        let s = 11;
        const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
        for (let i = 0; i < 260; i++) {
          const x = rnd() * 128,
            y = rnd() * 128,
            r = 2 + rnd() * 5;
          const grd = g.createRadialGradient(x - 1, y - 1, 0, x, y, r);
          grd.addColorStop(0, "rgba(120,190,140,0.35)");
          grd.addColorStop(1, "rgba(10,40,20,0.25)");
          g.fillStyle = grd;
          g.beginPath();
          g.arc(x, y, r, 0, Math.PI * 2);
          g.fill();
        }
      }),
    [],
  );

  return (
    <group position={position} rotation={[0, ry, 0]}>
      {/* mate (20% smaller than it was, Ocee Dec 21; the termo is unchanged) */}
      <group position={[-0.07, 0, 0]} scale={0.8}>
        <mesh geometry={geo.gourd} castShadow>
          <meshStandardMaterial map={gourdTex} roughness={0.55} />
        </mesh>
        <mesh geometry={geo.rim} position={[0, 0.104, 0]}>
          <meshStandardMaterial color="#d8dde3" metalness={0.95} roughness={0.22} />
        </mesh>
        <mesh geometry={geo.yerba} position={[0, 0.094, 0]} rotation={[0.25, 0, 0.1]}>
          <meshStandardMaterial color="#7f9a3a" roughness={1} />
        </mesh>
        <mesh geometry={geo.bombilla}>
          <meshStandardMaterial color="#dfe3e8" metalness={0.95} roughness={0.18} />
        </mesh>
        <mesh geometry={geo.spoon} position={[0, 0.048, 0]}>
          <meshStandardMaterial color="#dfe3e8" metalness={0.95} roughness={0.25} />
        </mesh>
      </group>
      {/* termo */}
      <group position={[0.07, 0, -0.01]} rotation={[0, -0.6, 0]}>
        <mesh geometry={geo.body} castShadow>
          <meshStandardMaterial map={hammer} metalness={0.35} roughness={0.5} />
        </mesh>
        {/* steel neck band */}
        <mesh position={[0, 0.258, 0]}>
          <cylinderGeometry args={[0.027, 0.027, 0.012, 32]} />
          <meshStandardMaterial color="#c9ced4" metalness={0.95} roughness={0.25} />
        </mesh>
        <mesh geometry={geo.cap} position={[0, 0.264, 0]}>
          <meshStandardMaterial map={hammer} metalness={0.35} roughness={0.5} />
        </mesh>
        {/* pour spout */}
        <mesh position={[0, 0.27, -0.028]} rotation={[-1.1, 0, 0]}>
          <cylinderGeometry args={[0.006, 0.008, 0.02, 12]} />
          <meshStandardMaterial color="#1f2a22" roughness={0.6} />
        </mesh>
        <mesh geometry={geo.handle} position={[0.044, 0, 0]}>
          <meshStandardMaterial map={hammer} metalness={0.35} roughness={0.5} />
        </mesh>
        {/* little logo plate */}
        <mesh position={[0, 0.15, 0.0445]}>
          <planeGeometry args={[0.03, 0.012]} />
          <meshStandardMaterial color="#d8dde3" metalness={0.9} roughness={0.3} />
        </mesh>
      </group>
    </group>
  );
}
