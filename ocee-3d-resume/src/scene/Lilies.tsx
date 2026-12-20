import { useMemo } from "react";
import * as THREE from "three";
import { canvasTexture } from "./Primitives";
import type { V3 } from "./palette";

// A few clusters of swamp water lilies: notched round pads with radiating
// veins and a slightly turned-up rim, and white-to-pink blooms of pointed
// petals in two rings around a yellow centre.

function padGeometry() {
  const g = new THREE.CircleGeometry(1, 40, 0.22, Math.PI * 2 - 0.22);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i);
    const r = Math.hypot(x, y);
    pos.setZ(i, Math.pow(r, 6) * 0.06); // rim curls up a touch
  }
  g.computeVertexNormals();
  return g;
}
function petalGeometry() {
  // a pointed, cupped petal lying along +x
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.quadraticCurveTo(0.05, 0.035, 0.11, 0);
  s.quadraticCurveTo(0.05, -0.035, 0, 0);
  const g = new THREE.ShapeGeometry(s, 8);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    pos.setZ(i, y * y * 12); // cup the sides up
  }
  g.rotateX(-Math.PI / 2);
  g.computeVertexNormals();
  return g;
}

const CLUSTERS: { at: V3; pads: number; blooms: number; seed: number }[] = [
  { at: [-10, -0.045, -17.8], pads: 6, blooms: 2, seed: 3 },
  { at: [-15, -0.045, -15.4], pads: 5, blooms: 1, seed: 7 },
  { at: [-5.5, -0.045, -19.2], pads: 4, blooms: 1, seed: 11 },
  { at: [2.5, -0.045, -19.8], pads: 5, blooms: 2, seed: 19 },
  { at: [-18.6, -0.045, -7.6], pads: 4, blooms: 1, seed: 23 },
];

export function Lilies() {
  const { pad, petal, padMat, petalMat, innerMat, centreMat, items } = useMemo(() => {
    const veins = canvasTexture(256, 256, (g) => {
      const grd = g.createRadialGradient(128, 128, 10, 128, 128, 128);
      grd.addColorStop(0, "#6fae56");
      grd.addColorStop(0.8, "#4f8f45");
      grd.addColorStop(1, "#3b6f3a");
      g.fillStyle = grd;
      g.fillRect(0, 0, 256, 256);
      g.strokeStyle = "rgba(190,230,150,0.35)";
      g.lineWidth = 2;
      for (let a = 0; a < Math.PI * 2; a += Math.PI / 14) {
        g.beginPath();
        g.moveTo(128, 128);
        g.lineTo(128 + Math.cos(a) * 126, 128 + Math.sin(a) * 126);
        g.stroke();
      }
    });
    const items: { kind: "pad" | "bloom"; p: V3; s: number; r: number }[] = [];
    CLUSTERS.forEach(({ at, pads, blooms, seed }) => {
      let sd = seed;
      const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
      for (let i = 0; i < pads; i++) {
        const a = rnd() * Math.PI * 2, r = rnd() * 1.4;
        items.push({ kind: "pad", p: [at[0] + Math.cos(a) * r, at[1] + rnd() * 0.012, at[2] + Math.sin(a) * r], s: 0.28 + rnd() * 0.22, r: rnd() * 6.28 });
      }
      for (let i = 0; i < blooms; i++) {
        const a = rnd() * Math.PI * 2, r = rnd() * 0.9;
        items.push({ kind: "bloom", p: [at[0] + Math.cos(a) * r, at[1] + 0.02, at[2] + Math.sin(a) * r], s: 1.6 + rnd() * 0.6, r: rnd() * 6.28 });
      }
    });
    return {
      pad: padGeometry(),
      petal: petalGeometry(),
      padMat: new THREE.MeshStandardMaterial({ map: veins, roughness: 0.35, side: THREE.DoubleSide }),
      petalMat: new THREE.MeshStandardMaterial({ color: "#fff3f6", roughness: 0.5, side: THREE.DoubleSide, emissive: "#ffd6e4", emissiveIntensity: 0.12 }),
      innerMat: new THREE.MeshStandardMaterial({ color: "#ffc2d6", roughness: 0.5, side: THREE.DoubleSide }),
      centreMat: new THREE.MeshStandardMaterial({ color: "#ffcf3f", roughness: 0.6 }),
      items,
    };
  }, []);
  return (
    <group>
      {items.map((it, i) =>
        it.kind === "pad" ? (
          <mesh key={i} geometry={pad} material={padMat} position={it.p} rotation={[-Math.PI / 2, 0, it.r]} scale={it.s} receiveShadow />
        ) : (
          <group key={i} position={it.p} rotation={[0, it.r, 0]} scale={it.s}>
            {/* its own pad underneath */}
            <mesh geometry={pad} material={padMat} position={[0.02, -0.015, 0.01]} rotation={[-Math.PI / 2, 0, 1]} scale={0.17} />
            {Array.from({ length: 10 }, (_, k) => (
              <mesh key={`o${k}`} geometry={petal} material={petalMat} rotation={[0, (k / 10) * Math.PI * 2, 0.35]} />
            ))}
            {Array.from({ length: 8 }, (_, k) => (
              <mesh key={`n${k}`} geometry={petal} material={innerMat} position={[0, 0.012, 0]} rotation={[0, (k / 8) * Math.PI * 2 + 0.3, 0.8]} scale={0.75} />
            ))}
            <mesh material={centreMat} position={[0, 0.02, 0]} scale={[1, 0.6, 1]}>
              <sphereGeometry args={[0.022, 14, 8]} />
            </mesh>
          </group>
        ),
      )}
    </group>
  );
}
