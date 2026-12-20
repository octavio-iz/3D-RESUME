import * as THREE from "three";
import { cached } from "./Primitives";
import printUrl from "../assets/la-mona-print.webp";

// Sculpted torsos for the two people: a lathe of a real body outline
// (hips → waist → chest → shoulders → base of the neck), smoothed with a
// spline and finely segmented, then flattened front-to-back by the caller.
// The geometry is turned so the front (+z) sits at u = 0.5, away from the
// lathe seam, which lets a shirt print be painted straight onto the UVs.

type Profile = [number, number][]; // [radius, height]

const PROFILES: Record<"m" | "f", Profile> = {
  // shopkeeper: broad chest and shoulders, straight waist
  m: [
    [0.001, 0],
    [0.14, 0.02],
    [0.158, 0.08],
    [0.152, 0.17],
    [0.146, 0.25],
    [0.158, 0.32],
    [0.173, 0.38],
    [0.18, 0.42],
    [0.168, 0.46],
    [0.12, 0.505],
    [0.062, 0.53],
    [0.048, 0.54],
  ],
  // reader: fuller hips, narrow waist, soft bust, narrower shoulders
  f: [
    [0.001, 0],
    [0.125, 0.02],
    [0.135, 0.06],
    [0.118, 0.12],
    [0.1, 0.17],
    [0.112, 0.23],
    [0.126, 0.28],
    [0.12, 0.32],
    [0.124, 0.36],
    [0.092, 0.4],
    [0.046, 0.43],
    [0.038, 0.44],
  ],
};

function smooth(p: Profile, n = 56) {
  return new THREE.SplineCurve(p.map(([r, y]) => new THREE.Vector2(r, y)))
    .getPoints(n)
    .map((v) => new THREE.Vector2(Math.max(v.x, 0.0005), v.y));
}

export function torsoGeometry(kind: "m" | "f") {
  return cached(`torso-${kind}`, () => {
    const g = new THREE.LatheGeometry(smooth(PROFILES[kind]), 72);
    g.rotateY(Math.PI); // front at u = 0.5
    g.computeVertexNormals();
    return g;
  });
}

// v coordinate (0..1 along the profile) nearest a given height
function vAt(kind: "m" | "f", y: number) {
  const pts = smooth(PROFILES[kind]);
  let best = 0;
  pts.forEach((p, i) => {
    if (Math.abs(p.y - y) < Math.abs(pts[best].y - y)) best = i;
  });
  return best / (pts.length - 1);
}

// White tee with the Kiosco "LA Mona" print on the chest (the real product
// graphic from kiosco.us). Physical placement: centred on the chest, about
// 0.25 m wide, from y 0.235 to 0.485 of the torso.
let teeTex: THREE.CanvasTexture | null = null;
export function laMonaTee(base = "#f6f4ef") {
  if (teeTex) return teeTex;
  const W = 1024, H = 512; // plenty at the kiosk close-up, 1/4 the VRAM of 2048²
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d")!;
  g.fillStyle = base;
  g.fillRect(0, 0, W, H);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const img = new Image();
  img.onload = () => {
    const v0 = vAt("m", 0.235), v1 = vAt("m", 0.485);
    const yTop = (1 - v1) * H, yBot = (1 - v0) * H;
    // chest circumference ≈ 2π·0.17, flattened to 0.62 deep: at the front
    // x ≈ r·sin(φ), so a 0.25 m wide print spans about ±0.8 rad
    const halfU = 0.8 / (Math.PI * 2);
    const x0 = (0.5 - halfU) * W, x1 = (0.5 + halfU) * W;
    // keep the artwork's aspect inside that box
    const bw = x1 - x0, bh = yBot - yTop;
    const s = Math.min(bw / img.width, bh / img.height);
    const w = img.width * s, h = img.height * s;
    // the artwork's white was keyed out (transparent), so the tee colour
    // shows through the letters and around them: ink only, like a screen print
    g.drawImage(img, (x0 + x1) / 2 - w / 2, (yTop + yBot) / 2 - h / 2, w, h);
    tex.needsUpdate = true;
  };
  img.src = printUrl;
  teeTex = tex;
  return tex;
}

// The LA Mona artwork on its own (transparent around the ink), for placing on
// a tee that has its own UV layout, like the avatar's.
let printTex: THREE.Texture | null = null;
export function laMonaPrint() {
  if (printTex) return printTex;
  printTex = new THREE.TextureLoader().load(printUrl);
  printTex.colorSpace = THREE.SRGBColorSpace;
  printTex.anisotropy = 8;
  return printTex;
}
