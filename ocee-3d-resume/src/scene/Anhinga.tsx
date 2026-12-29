import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { V3 } from "./palette";
import { canvasTexture } from "./Primitives";
import { light } from "./daylight";
import { reducedMotion } from "../scroll";

// An Everglades anhinga ("snakebird") perched on a weathered cypress snag on
// one of the back hammock islands, spreading its dark, silver-streaked wings
// to dry in the sun. Faces `light.sun` in both day and dawn, and stays out of
// the night scene.

const STILL = reducedMotion();

function wingTexture() {
  let seed = 31;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  return canvasTexture(256, 256, (g) => {
    // x: 0 wing root -> 256 tip; y: 0 leading edge (top) -> 256 trailing edge (bottom)
    const base = g.createLinearGradient(0, 0, 0, 256);
    base.addColorStop(0, "#141820");
    base.addColorStop(0.55, "#1b202b");
    base.addColorStop(1, "#12151c");
    g.fillStyle = base;
    g.fillRect(0, 0, 256, 256);

    // flight feather shafts & subtle dark sheen
    for (let x = 0; x < 256; x += 12) {
      g.strokeStyle = "rgba(65, 80, 102, 0.35)";
      g.lineWidth = 1.4;
      g.beginPath();
      g.moveTo(x, 86);
      g.lineTo(x + 6, 252);
      g.stroke();
      g.strokeStyle = "rgba(8, 10, 14, 0.55)";
      g.beginPath();
      g.moveTo(x + 6, 86);
      g.lineTo(x + 11, 252);
      g.stroke();
    }

    // signature male anhinga silvery-white coverts & shoulder streaks
    for (let row = 0; row < 3; row++) {
      for (let x = 8; x < 178 - row * 12; x += 15) {
        g.fillStyle = row === 0 ? "rgba(232, 240, 244, 0.92)" : "rgba(218, 229, 236, 0.85)";
        g.beginPath();
        g.ellipse(x + row * 6, 36 + row * 24, 4.2, 13 - row * 1.5, 0.14, 0, Math.PI * 2);
        g.fill();
      }
    }
    // fine silvery scapular streaks near the inner leading edge
    for (let x = 4; x < 120; x += 9) {
      g.strokeStyle = "rgba(238, 244, 248, 0.88)";
      g.lineWidth = 2.2;
      g.beginPath();
      g.moveTo(x, 12);
      g.lineTo(x + 5, 42 + rnd() * 14);
      g.stroke();
    }

    // scalloped trailing edge and notched outer primary tips
    g.globalCompositeOperation = "destination-out";
    for (let x = 0; x < 256; x += 12) {
      g.beginPath();
      g.moveTo(x + 12, 256);
      g.lineTo(x + 6, 232 + rnd() * 10);
      g.lineTo(x + 12, 236);
      g.fill();
    }
  });
}

function tailTexture() {
  return canvasTexture(128, 256, (g) => {
    // x: across fan width; y: 0 tail root -> 256 tail tip
    g.fillStyle = "#171b24";
    g.fillRect(0, 0, 128, 256);
    // distinct pale buff-white terminal band ("water turkey" fan tail)
    g.fillStyle = "#e6dcc8";
    g.fillRect(0, 214, 128, 42);
    // individual fanned rectrix feather ribs
    for (let x = 8; x < 128; x += 14) {
      g.strokeStyle = "rgba(10, 12, 16, 0.55)";
      g.lineWidth = 1.6;
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x, 256);
      g.stroke();
    }
    // gently rounded fan tip cutout at the very edges
    g.globalCompositeOperation = "destination-out";
    g.beginPath();
    g.moveTo(0, 256);
    g.lineTo(0, 224);
    g.quadraticCurveTo(64, 268, 128, 224);
    g.lineTo(128, 256);
    g.closePath();
    g.fill();
  });
}

// One spread wing extending along +x (root x=0 -> tip x=0.64), broad surface
// facing +z (toward the sun), with an arched wrist and gracefully drooping tip.
function wingGeometry() {
  const g = new THREE.PlaneGeometry(1, 1, 12, 4);
  const pos = g.attributes.position;
  const uv = g.attributes.uv;
  const span = 0.64;
  for (let i = 0; i < pos.count; i++) {
    const u = uv.getX(i); // 0 root -> 1 tip
    const v = uv.getY(i); // 1 leading edge (top) -> 0 trailing edge (bottom)
    // broad inner wing tapering cleanly toward the outer primaries
    const chord = 0.34 * (1 - 0.52 * u * u) * (0.85 + 0.15 * Math.sin(u * Math.PI));
    // iconic anhinga sun-drying arch: rises smoothly from shoulder, droops slightly at tip
    const archY = Math.sin(u * Math.PI * 0.85) * 0.085 - u * u * 0.055;
    const y = archY - (1 - v) * chord;
    // slight forward cup (+z) to catch the sun like a solar dish
    const z = Math.sin(u * Math.PI) * 0.045 + u * u * 0.04 - (1 - v) * 0.025;
    pos.setXYZ(i, u * span, y, z);
  }
  g.computeVertexNormals();
  return g;
}

// Broad fan-shaped tail hanging downward behind the perch
function tailGeometry() {
  const g = new THREE.PlaneGeometry(1, 1, 8, 4);
  const pos = g.attributes.position;
  const uv = g.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const u = uv.getX(i) - 0.5; // -0.5 .. +0.5 across fan
    const t = 1 - uv.getY(i); // 0 root -> 1 tip
    const width = THREE.MathUtils.lerp(0.075, 0.28, Math.pow(t, 0.78));
    const len = 0.38;
    // gentle convex fan curve
    const z = -t * len * 0.42 - Math.abs(u) * 0.025;
    const y = -t * len * 0.91;
    pos.setXYZ(i, u * width, y, z);
  }
  g.computeVertexNormals();
  return g;
}

// Tapered primary flight feather extending along +x with a smooth pointed tip
function primaryGeometry() {
  const s = new THREE.Shape();
  s.moveTo(0, -0.015);
  s.quadraticCurveTo(0.09, -0.016, 0.16, 0);
  s.quadraticCurveTo(0.09, 0.016, 0, 0.015);
  s.closePath();
  return new THREE.ShapeGeometry(s, 8);
}

export function Anhinga({ at, scale = 1.85 }: { at: V3; scale?: number }) {
  // Never shown in the night scene
  if (light.lamps > 0) return null;
  return <AnhingaBird at={at} scale={scale} />;
}

function AnhingaBird({ at, scale }: { at: V3; scale: number }) {
  const leftWing = useRef<THREE.Group>(null);
  const rightWing = useRef<THREE.Group>(null);
  const neckHead = useRef<THREE.Group>(null);

  // Turn chest and spread wings directly toward the sun (works for both day & dawn)
  const facingSun = Math.atan2(light.sun[0] - at[0], light.sun[2] - at[2]);

  const parts = useMemo(() => {
    // sleek upright-tilted body
    const prof = new THREE.SplineCurve(
      [
        [0.001, -0.22],
        [0.055, -0.18],
        [0.095, -0.04],
        [0.092, 0.11],
        [0.062, 0.21],
        [0.028, 0.26],
      ].map(([r, y]) => new THREE.Vector2(r, y)),
    ).getPoints(24);
    const body = new THREE.LatheGeometry(prof, 20);
    body.scale(0.92, 1, 1.05);

    // long slender S-curved "snakebird" neck rising above the chest
    const neck = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.0, 0.0),
        new THREE.Vector3(0, 0.11, 0.055),
        new THREE.Vector3(0, 0.23, 0.015),
        new THREE.Vector3(0, 0.34, 0.045),
      ]),
      16,
      0.023,
      10,
      false,
    );

    // individual tapered outer primary feathers at wingtips
    const primary = primaryGeometry();

    // weathered cypress snag / driftwood perch anchored into the island bank
    const snag = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.08, -0.06, -0.04),
        new THREE.Vector3(-0.03, 0.22, -0.01),
        new THREE.Vector3(0.0, 0.52, 0.0),
      ]),
      10,
      0.052,
      8,
      false,
    );
    const fork = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.02, 0.28, -0.01),
        new THREE.Vector3(-0.14, 0.42, -0.05),
      ]),
      6,
      0.026,
      7,
      false,
    );

    const keep = { keepColor: true };
    return {
      body,
      neck,
      wing: wingGeometry(),
      tail: tailGeometry(),
      primary,
      snag,
      fork,
      mats: {
        body: new THREE.MeshStandardMaterial({ color: "#1a1f28", roughness: 0.62, userData: keep }),
        wing: new THREE.MeshStandardMaterial({
          map: wingTexture(),
          roughness: 0.72,
          side: THREE.DoubleSide,
          alphaTest: 0.4,
          userData: keep,
        }),
        tail: new THREE.MeshStandardMaterial({
          map: tailTexture(),
          roughness: 0.75,
          side: THREE.DoubleSide,
          alphaTest: 0.4,
          userData: keep,
        }),
        tip: new THREE.MeshStandardMaterial({ color: "#141820", roughness: 0.7, side: THREE.DoubleSide, userData: keep }),
        bill: new THREE.MeshStandardMaterial({ color: "#e8a838", roughness: 0.45, userData: keep }),
        foot: new THREE.MeshStandardMaterial({ color: "#c9963b", roughness: 0.65, userData: keep }),
        wood: new THREE.MeshStandardMaterial({ color: "#766253", roughness: 0.95, userData: keep }),
      },
    };
  }, []);

  useFrame((st) => {
    if (STILL) return;
    const t = st.clock.elapsedTime;
    // gentle wing-drying breath & occasional slow snake-neck glance
    const breathe = Math.sin(t * 0.85) * 0.04;
    if (leftWing.current) leftWing.current.rotation.z = 0.06 + breathe;
    if (rightWing.current) rightWing.current.rotation.z = -(0.06 + breathe);
    if (neckHead.current) {
      neckHead.current.rotation.y = Math.sin(t * 0.42) * 0.28 + Math.sin(t * 0.19) * 0.14;
      neckHead.current.rotation.x = Math.sin(t * 0.65) * 0.05;
    }
  });

  const { mats } = parts;
  return (
    <group position={at} rotation={[0, facingSun, 0]} scale={scale} userData={{ dynamic: true }}>
      {/* weathered cypress snag rising out of the island shore */}
      <mesh geometry={parts.snag} material={mats.wood} />
      <mesh geometry={parts.fork} material={mats.wood} />

      {/* perched anhinga on top of the snag */}
      <group position={[0, 0.52, 0]}>
        {/* legs and webbed ochre feet gripping the perch */}
        {[-0.04, 0.04].map((x) => (
          <group key={x} position={[x, 0, 0]}>
            <mesh material={mats.body} position={[0, 0.06, -0.01]} rotation={[0.15, 0, 0]}>
              <cylinderGeometry args={[0.011, 0.013, 0.13, 7]} />
            </mesh>
            <mesh material={mats.foot} position={[0, 0.005, 0.018]} scale={[0.032, 0.01, 0.045]}>
              <sphereGeometry args={[1, 8, 6]} />
            </mesh>
          </group>
        ))}

        {/* upright tilted body */}
        <group position={[0, 0.26, 0.01]} rotation={[0.24, 0, 0]}>
          <mesh geometry={parts.body} material={mats.body} />

          {/* long fanned black tail with buff-white tip hanging behind the perch */}
          <mesh geometry={parts.tail} material={mats.tail} position={[0, -0.17, -0.04]} rotation={[-0.12, 0, 0]} />

          {/* long S-curved neck, sleek head and yellow dagger bill */}
          <group ref={neckHead} position={[0, 0.22, 0.02]} rotation={[-0.22, 0, 0]}>
            <mesh geometry={parts.neck} material={mats.body} />
            {/* sleek dark head */}
            <mesh material={mats.body} position={[0, 0.355, 0.068]} scale={[0.029, 0.026, 0.056]}>
              <sphereGeometry args={[1, 12, 10]} />
            </mesh>
            {/* long sharp yellow-orange dagger bill pointing forward into the sun */}
            <mesh material={mats.bill} position={[0, 0.352, 0.165]} rotation={[Math.PI / 2 - 0.08, 0, 0]}>
              <coneGeometry args={[0.014, 0.135, 8]} />
            </mesh>
          </group>

          {/* wide spread wings drying in the sun, silver-streaked coverts facing forward */}
          {[1, -1].map((s) => (
            <group
              key={s}
              ref={s > 0 ? leftWing : rightWing}
              position={[s * 0.065, 0.11, -0.01]}
              rotation={[0, 0, s * 0.06]}
            >
              <group scale={[s, 1, 1]}>
                <mesh geometry={parts.wing} material={mats.wing} />
                {/* fingered outer primaries */}
                {[0, 1, 2, 3, 4].map((f) => (
                  <mesh
                    key={f}
                    geometry={parts.primary}
                    material={mats.tip}
                    position={[0.61 - f * 0.024, -0.02 - f * 0.036, 0.035 - f * 0.008]}
                    rotation={[0, 0, 0.12 - f * 0.18]}
                  />
                ))}
              </group>
            </group>
          ))}
        </group>
      </group>
    </group>
  );
}
