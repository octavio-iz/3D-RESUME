// Newsstand dressing for the kiosco, after the street-art newsstand reference:
// the Kiosco logo sign, a category awning, Ocee's real Kiosco products clipped up
// like magazines, sticker-bombed panels, sneakers on a wire and a few pigeons.
import { useMemo } from "react";
import * as THREE from "three";
import productsUrl from "../assets/kiosco-products.webp";
import signUrl from "../assets/kiosco-sign.webp";
import { KIOSCO_LETTERS } from "./kioscoLetters";
import { Box, Tube, cached, canvasTexture } from "./Primitives";
import type { V3 } from "./palette";

const atlasMaterial = (() => {
  let m: THREE.MeshStandardMaterial | null = null;
  return () => {
    if (!m) {
      const tex = new THREE.TextureLoader().load(productsUrl);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      m = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.75 });
    }
    return m;
  };
})();

// A plane showing the photo of tile `i` of the atlas, without the name,
// "T-SHIRT" label and price under it (Ocee, Dec 21). Each tile is 256 px;
// its photo sits 8 px in, 240 × 188 px.
const PHOTO_W = 240, PHOTO_H = 188, PAD = 8, CELL = 256, ATLAS = 1024;
export const PHOTO_ASPECT = PHOTO_H / PHOTO_W;
function tileGeometry(i: number, w: number) {
  return cached(`photo${i}|${w}`, () => {
    const g = new THREE.PlaneGeometry(w, w * PHOTO_ASPECT);
    const cx = (i % 4) * CELL + PAD, cy = Math.floor(i / 4) * CELL + PAD;
    const uv = g.getAttribute("uv") as THREE.BufferAttribute;
    for (let k = 0; k < uv.count; k++) {
      const x = uv.getX(k), y = uv.getY(k);
      uv.setXY(k, (cx + x * PHOTO_W) / ATLAS, 1 - (cy + (1 - y) * PHOTO_H) / ATLAS);
    }
    return g;
  });
}

export function ProductCard({ i, p, w = 0.3, r = [0, 0, 0] }: { i: number; p: V3; w?: number; r?: V3 }) {
  const h = w * PHOTO_ASPECT;
  return (
    <group position={p} rotation={r}>
      {/* thin board behind the photo */}
      <Box p={[0, 0, -0.012]} s={[w + 0.02, h + 0.02, 0.015]} c="#1f3d2b" sharp />
      <mesh geometry={tileGeometry(i, w)} material={atlasMaterial()} />
    </group>
  );
}

// The kiosco sign: Ocee's real Kiosco logotype on its aqua-green background,
// with the tagline under it (baked by tools/sign.py from the logo on kiosco.us).
export function useNewsstandSign() {
  return useMemo(() => {
    const tex = new THREE.TextureLoader().load(signUrl);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }, []);
}

// Awning band of green panels, one per kind of product, in the page's
// language (Spanish on the Spanish version: Ocee, Dec 23).
const BAND_WORDS = {
  en: ["TEES", "CAPS", "TOTES", "PRINTS", "ART"],
  es: ["REMERAS", "GORRAS", "TOTES", "LÁMINAS", "ARTE"],
};
const bandTexture = (words: string[]) =>
  canvasTexture(1536, 128, (g) => {
    const w = 1536 / words.length;
    const font = (px: number) => `800 ${px}px Inter, 'Helvetica Neue', Arial, sans-serif`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    // one size for the whole band: as large as the longest word allows
    g.font = font(60);
    const widest = Math.max(...words.map((t) => g.measureText(t).width));
    g.font = font(Math.min(60, Math.floor((60 * (w - 44)) / widest)));
    words.forEach((t, i) => {
      // two calm greens in turn, with cream lettering (Ocee, Dec 21:
      // the coral and lavender stood out too much against the facade)
      g.fillStyle = i % 2 ? "#6f9874" : "#3f6b4f";
      g.fillRect(i * w, 0, w, 128);
      g.fillStyle = "#fff1dc";
      g.fillText(t, i * w + w / 2, 68);
    });
  });
export function useCategoryBand() {
  return useMemo(() => ({ en: bandTexture(BAND_WORDS.en), es: bandTexture(BAND_WORDS.es) }), []);
}

// Grey city pigeon, low-poly.
export function Pigeon({ p, ry = 0 }: { p: V3; ry?: number }) {
  return (
    <group position={p} rotation={[0, ry, 0]}>
      <mesh position={[0, 0.06, 0]} scale={[0.07, 0.055, 0.1]} castShadow>
        <sphereGeometry args={[1, 10, 8]} />
        <meshStandardMaterial color="#8a93a6" roughness={0.9} />
      </mesh>
      <mesh position={[0, 0.12, 0.07]} scale={0.035}>
        <sphereGeometry args={[1, 8, 6]} />
        <meshStandardMaterial color="#5b6378" roughness={0.9} />
      </mesh>
      <mesh position={[0, 0.115, 0.105]} rotation={[Math.PI / 2, 0, 0]}>
        <coneGeometry args={[0.01, 0.03, 4]} />
        <meshStandardMaterial color="#f2a65a" />
      </mesh>
      <mesh position={[0, 0.07, -0.11]} rotation={[-0.4, 0, 0]} scale={[0.05, 0.012, 0.06]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#5b6378" roughness={0.9} />
      </mesh>
      {/* iridescent neck */}
      <mesh position={[0, 0.095, 0.05]} scale={[0.04, 0.03, 0.03]}>
        <sphereGeometry args={[1, 8, 6]} />
        <meshStandardMaterial color="#4f8f7a" roughness={0.6} />
      </mesh>
      {[-0.02, 0.02].map((x) => (
        <mesh key={x} position={[x, 0.0, 0.01]}>
          <cylinderGeometry args={[0.004, 0.004, 0.03, 4]} />
          <meshStandardMaterial color="#f2a65a" />
        </mesh>
      ))}
    </group>
  );
}

const rows: { i: number; x: number; y: number; z: number; r: number }[] = [];
// Tees clipped up across the top of the opening, like magazines on a wire.
for (let k = 0; k < 7; k++) rows.push({ i: [0, 1, 2, 3, 4, 5, 6][k], x: -0.96 + k * 0.32, y: 2.0 + (0.29 - 0.29 * PHOTO_ASPECT) / 2, z: 0.09, r: (k % 2 ? 1 : -1) * 0.05 });

export function ProductDisplay() {
  return (
    <group>
      {/* the clip wire */}
      <Tube a={[-1.15, 2.18, 0.08]} b={[1.15, 2.18, 0.08]} r={0.006} c="#1c1c1c" metal={0.4} />
      {rows.map((c) => (
        <group key={c.i}>
          <ProductCard i={c.i} p={[c.x, c.y, c.z]} w={0.29} r={[0.08, 0, c.r]} />
          <Box p={[c.x, 2.16, c.z + 0.01]} s={[0.04, 0.05, 0.02]} c="#c9a227" sharp />
        </group>
      ))}
    </group>
  );
}

// The "Kiosco" script raised off the sign board: the lettering traced from the
// sign art (tools/letters.py) and extruded about 2.5 cm, with a soft bevel.
export function RaisedLetters({ position, w, h }: { position: [number, number, number]; w: number; h: number }) {
  const geo = useMemo(() => {
    const v = (p: number[]) => new THREE.Vector2((p[0] - 0.5) * w, (p[1] - 0.5) * h);
    const shapes = KIOSCO_LETTERS.map((sh) => {
      const s = new THREE.Shape(sh.outer.map(v));
      sh.holes.forEach((hl) => s.holes.push(new THREE.Path(hl.map(v))));
      return s;
    });
    const g = new THREE.ExtrudeGeometry(shapes, {
      depth: 0.02,
      bevelEnabled: true,
      bevelThickness: 0.004,
      bevelSize: 0.003,
      bevelSegments: 2,
      curveSegments: 4,
    });
    g.computeVertexNormals();
    return g;
  }, [w, h]);
  return (
    <mesh position={position} geometry={geo} castShadow>
      {/* keepColor: the logo stays its own near-black, no palette snap (Ocee) */}
      <meshStandardMaterial color="#141414" roughness={0.45} metalness={0.1} userData={{ keepColor: true, surface: "logo" }} />
    </mesh>
  );
}
