import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { LITE } from "../lite";
import { FRONT } from "./palette";
import { light } from "./daylight";

// Soft halos round the string lights and pools of lamplight on the sidewalk,
// at dusk and after dark. Flat washes, all in one mesh, so they cost one draw.
// Phones have no bloom pass, so they also get a wash behind the Kiosco sign.
type Spot = { at: [number, number, number]; size: number; color: string; power: number; flat?: boolean; tall?: number };
const SPOTS: Spot[] = [
  ...Array.from({ length: 13 }, (_, i): Spot => {
    const t = (i + 1) / 14; // the bulbs of the string lights (Solarpunk.tsx)
    return { at: [0.05 + 3.4 * t, 3.27 - Math.sin(Math.PI * t) * 0.16, FRONT + 0.32], size: 0.34, color: "#ffb14e", power: 0.7 };
  }),
  { at: [-1.6, 0.135, 4.1], size: 5.2, color: "#ff9d3e", power: 0.34, flat: true },
  { at: [2.4, 0.135, 3.6], size: 4.2, color: "#ff9d3e", power: 0.26, flat: true },
  ...(LITE ? [{ at: [-1.6, 2.95, FRONT + 0.03], size: 4.6, tall: 1.7, color: "#2fb7d8", power: 0.5 } as Spot] : []),
];

export function NightGlow() {
  const { geo, mat } = useMemo(() => {
    const pos: number[] = [], uv: number[] = [], col: number[] = [], idx: number[] = [];
    const c = new THREE.Color();
    SPOTS.forEach(({ at: [x, y, z], size, color, power, flat, tall = size }, i) => {
      c.set(color).multiplyScalar(power * light.lamps);
      for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const h = size / 2;
        pos.push(x + u * h, flat ? y : y + (v * tall) / 2, flat ? z - v * h : z);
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
