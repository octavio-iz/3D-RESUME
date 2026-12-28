import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { LITE } from "../lite";
import { FRONT } from "./palette";
import { BAR, COUNTER, LANTERN, SHADES, light } from "./daylight";
import { Tube } from "./Primitives";

// Soft halos round the bulbs after dark: flat washes, all in one mesh, so they
// cost one draw. The light the lamps throw is worked out on the surfaces
// themselves (daylight.ts). Phones have no bloom pass, so they also get a wash
// behind the Kiosco sign; the halos are half as strong there, since a phone
// adds them after the screen curve.
type Spot = { at: [number, number, number]; size: number; color: string; power: number; tall?: number };
const SPOTS: Spot[] = [
  ...Array.from({ length: 13 }, (_, i): Spot => {
    const t = (i + 1) / 14; // the bulbs of the string lights (Solarpunk.tsx)
    return { at: [0.05 + 3.4 * t, 3.27 - Math.sin(Math.PI * t) * 0.16, FRONT + 0.32], size: 0.3, color: "#ffb14e", power: 0.5 };
  }),
  ...SHADES.map(([x, y, z]): Spot => ({ at: [x, y - 0.03, z], size: 0.5, color: "#ffb35c", power: 0.3 })),
  { at: [BAR[0], BAR[1] - 0.02, BAR[2] + 0.03], size: 1.9, tall: 0.22, color: "#ffb35c", power: 0.35 },
  ...COUNTER.map(({ at }): Spot => ({ at, size: 0.32, color: "#ffb35c", power: 0.25 })),
  { at: [LANTERN[0], LANTERN[1], LANTERN[2]], size: 0.8, color: "#ff9d3e", power: 0.5 },
  ...(LITE ? [{ at: [-1.6, 2.95, FRONT + 0.03], size: 4.6, tall: 1.7, color: "#2fb7d8", power: 0.32 } as Spot] : []),
];

export function NightGlow() {
  const { geo, mat } = useMemo(() => {
    const pos: number[] = [], uv: number[] = [], col: number[] = [], idx: number[] = [];
    const c = new THREE.Color();
    SPOTS.forEach(({ at: [x, y, z], size, color, power, tall = size }, i) => {
      c.set(color).multiplyScalar(power * light.lamps * (LITE && z !== FRONT + 0.03 ? 0.5 : 1));
      for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const h = size / 2;
        pos.push(x + u * h, y + (v * tall) / 2, z);
        uv.push(u, v);
        col.push(c.r, c.g, c.b);
      }
      const o = i * 4;
      idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    geo.setAttribute("glow", new THREE.Float32BufferAttribute(col, 3));
    geo.setIndex(idx);
    const mat = new THREE.ShaderMaterial({
      vertexShader: /* glsl */ `
attribute vec3 glow;
varying vec3 vGlow;
varying vec2 vAt;
void main() {
  vGlow = glow;
  vAt = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
}`,
      fragmentShader: /* glsl */ `
varying vec3 vGlow;
varying vec2 vAt;
void main() {
  float f = max( 1.0 - dot( vAt, vAt ), 0.0 );
  gl_FragColor = vec4( vGlow * f * f, 1.0 );
  #include <colorspace_fragment>
}`,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    });
    return { geo, mat };
  }, []);
  useEffect(
    () => () => {
      geo.dispose();
      mat.dispose();
    },
    [geo, mat],
  );
  return (
    <mesh
      geometry={geo}
      material={mat}
      userData={{ dynamic: true }}
      // light has no edges: stay out of the pass the ink lines are drawn from
      onBeforeRender={(_r, _s, _c, g, m) => g.setDrawRange(0, m === mat ? Infinity : 0)}
    />
  );
}

// The lamps themselves, there only when they are lit: three enamel shades on
// swan-neck arms over the mural, a slim bar under the solar panels over the
// sign, two little ones behind the clipped-up tees, and a paper lantern in the mango tree.
const BULB = "#ffe3ae";
export function NightLamps() {
  return (
    <group>
      {SHADES.map(([x, y, z]) => (
        <group key={z} position={[x, y, z]}>
          <Tube a={[0.61, 0.16, 0]} b={[0.42, 0.33, 0]} r={0.014} c="#1f3d2b" />
          <Tube a={[0.42, 0.33, 0]} b={[0.14, 0.33, 0]} r={0.014} c="#1f3d2b" />
          <Tube a={[0.14, 0.33, 0]} b={[-0.03, 0.12, 0]} r={0.014} c="#1f3d2b" />
          {/* tipped toward the wall, like the light it throws */}
          <group rotation={[0, 0, 0.29]}>
            <mesh position={[0, 0.07, 0]}>
              <cylinderGeometry args={[0.045, 0.17, 0.14, 24, 1, true]} />
              <meshStandardMaterial color="#1f3d2b" roughness={0.6} />
            </mesh>
            <mesh position={[0, 0.069, 0]}>
              <cylinderGeometry args={[0.043, 0.166, 0.138, 24, 1, true]} />
              <meshBasicMaterial color="#ffcf8a" side={THREE.BackSide} toneMapped={false} />
            </mesh>
            <mesh position={[0, 0.02, 0]}>
              <sphereGeometry args={[0.05, 16, 12]} />
              <meshBasicMaterial color={BULB} toneMapped={false} />
            </mesh>
          </group>
        </group>
      ))}
      {COUNTER.map(({ at: [x, y, z], aim }) => (
        <group key={x} position={[x, y, z]}>
          <Tube a={[0, 0.07, 0]} b={[0, 0.4, -0.08]} r={0.006} c="#2a1b3d" metal={0} />
          <group quaternion={new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), new THREE.Vector3(...aim).normalize())}>
            <mesh position={[0, 0.035, 0]}>
              <cylinderGeometry args={[0.022, 0.075, 0.09, 20, 1, true]} />
              <meshStandardMaterial color="#1f3d2b" roughness={0.6} />
            </mesh>
            <mesh position={[0, 0.034, 0]}>
              <cylinderGeometry args={[0.02, 0.073, 0.088, 20, 1, true]} />
              <meshBasicMaterial color="#ffcf8a" side={THREE.BackSide} toneMapped={false} />
            </mesh>
            <mesh>
              <sphereGeometry args={[0.024, 12, 10]} />
              <meshBasicMaterial color={BULB} toneMapped={false} />
            </mesh>
          </group>
        </group>
      ))}
      <mesh position={[BAR[0], BAR[1] + 0.03, BAR[2]]}>
        <boxGeometry args={[2.2, 0.035, 0.06]} />
        <meshStandardMaterial color="#2a2a2e" roughness={0.6} />
      </mesh>
      <mesh position={[BAR[0], BAR[1] + 0.008, BAR[2]]}>
        <boxGeometry args={[2.1, 0.014, 0.04]} />
        <meshBasicMaterial color={BULB} toneMapped={false} />
      </mesh>
      <Tube a={[LANTERN[0], LANTERN[1] + 0.1, LANTERN[2]]} b={[LANTERN[0], LANTERN[1] + 0.62, LANTERN[2]]} r={0.005} c="#2a1b3d" metal={0} />
      <mesh position={LANTERN} scale={[1, 1.15, 1]}>
        <sphereGeometry args={[0.105, 20, 14]} />
        <meshBasicMaterial color="#ffc777" toneMapped={false} />
      </mesh>
      {[-1, 1].map((k) => (
        <mesh key={k} position={[LANTERN[0], LANTERN[1] + k * 0.112, LANTERN[2]]}>
          <cylinderGeometry args={[0.045, 0.045, 0.025, 16]} />
          <meshStandardMaterial color="#2a1b3d" roughness={0.8} />
        </mesh>
      ))}
    </group>
  );
}
