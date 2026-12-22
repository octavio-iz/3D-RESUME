import * as THREE from "three";

// Leaf textures drawn in code (no downloads). They are near-white with
// shading, so per-leaf tints (instance or vertex colours) give the final green.
function makeCanvas(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// One pointed leaf from (0,0) to (len,0), painted as a flat gouache shape
// with a crisp plum-inked outer edge and a clean midrib (B10).
function leaf(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  ang: number,
  len: number,
  wid: number,
  shade: number,
) {
  g.save();
  g.translate(x, y);
  g.rotate(ang);
  const v = Math.round(248 * shade);
  g.fillStyle = `rgb(${v},${v},${v})`;
  g.beginPath();
  g.moveTo(0, 0);
  g.bezierCurveTo(len * 0.25, -wid, len * 0.7, -wid * 0.9, len, 0);
  g.bezierCurveTo(len * 0.7, wid * 0.9, len * 0.25, wid, 0, 0);
  g.closePath();
  g.fill();
  // plum ink outer contour so foliage clusters read as inked graphic shapes
  g.strokeStyle = "rgba(42, 29, 64, 0.85)";
  g.lineWidth = Math.max(1.8, wid * 0.16);
  g.lineJoin = "round";
  g.stroke();
  // delicate midrib
  g.strokeStyle = "rgba(42, 29, 64, 0.35)";
  g.lineWidth = Math.max(1, wid * 0.07);
  g.beginPath();
  g.moveTo(0, 0);
  g.lineTo(len * 0.88, 0);
  g.stroke();
  g.restore();
}

let sprig: THREE.Texture | null = null;
// A small sprig of 7 leaves on a twig, for tree canopies and shrubs.
export function sprigTexture() {
  if (sprig) return sprig;
  sprig = makeCanvas(256, 256, (g) => {
    let seed = 3;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    g.strokeStyle = "rgb(120,110,100)";
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(128, 250);
    g.quadraticCurveTo(122, 160, 132, 40);
    g.stroke();
    const leaves: [number, number, number, number][] = [];
    for (let i = 0; i < 6; i++) {
      const t = i / 6;
      const y = 225 - t * 175;
      const side = i % 2 ? 1 : -1;
      leaves.push([128 + side * 2, y, -Math.PI / 2 + side * (0.75 + rnd() * 0.3), 95 - t * 25]);
    }
    leaves.push([132, 50, -Math.PI / 2 + (rnd() - 0.5) * 0.3, 80]);
    leaves.forEach(([x, y, a, l]) => leaf(g, x, y, a, l, l * 0.22, 0.78 + rnd() * 0.22));
  });
  sprig.userData.surface = "leaf";
  return sprig;
}

let frond: THREE.Texture | null = null;
// A palm frond seen from above: a rachis along u with narrow leaflets angled
// toward the tip. u runs from the trunk (0) to the tip (1), v across.
export function frondTexture() {
  if (frond) return frond;
  frond = makeCanvas(512, 128, (g) => {
    let seed = 5;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 46; i++) {
      const t = 0.06 + (i / 46) * 0.9;
      const x = t * 512;
      const reach = 60 * Math.sin(Math.PI * Math.min(1, t * 1.1 + 0.05)) * (1 - t * 0.3);
      for (const side of [-1, 1]) {
        const ang = side * (1.05 + (rnd() - 0.5) * 0.25);
        leaf(g, x, 64, ang, reach + rnd() * 6, 4.2, 0.75 + rnd() * 0.25);
      }
    }
    g.strokeStyle = "rgb(150,140,110)";
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(0, 64);
    g.lineTo(505, 64);
    g.stroke();
  });
  frond.userData.surface = "leaf";
  return frond;
}

// Material for leaf cards: tinted per instance / vertex, cut out by alpha.
export function leafCardMaterial() {
  const m = new THREE.MeshStandardMaterial({
    map: sprigTexture(),
    alphaTest: 0.5,
    side: THREE.DoubleSide,
    roughness: 0.7,
  });
  m.userData.tintable = true;
  return m;
}
let cardMat: THREE.MeshStandardMaterial | null = null;
export const sharedLeafCardMaterial = () => (cardMat ??= leafCardMaterial());

export const leafCardGeometry = (() => {
  const g = new THREE.PlaneGeometry(1, 1);
  // slight curve for silhouette volume, but keep vertex normals pointing
  // uniformly outward (+z) so each card inherits its crown-shell normal
  // cleanly instead of creating speckled per-card shading (B10).
  const p = g.attributes.position;
  const n = g.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    p.setZ(i, -0.09 * p.getX(i) * p.getX(i) * 4);
    n.setXYZ(i, 0, 0, 1);
  }
  return g;
})();

// Leaf cards scattered over the shell of each canopy sphere.
// Cards align smoothly with the overall crown's outward normal (B10) and step
// into 2-3 clean value masses (sunlit top, mid band, deep underside) so trees
// and shrubs shade like Moebius gouache shapes rather than noisy leaves.
const tmpN = new THREE.Vector3();
const tmpCrown = new THREE.Vector3();
const tmpQ = new THREE.Quaternion();
const tmpQ2 = new THREE.Quaternion();
const up = new THREE.Vector3(0, 0, 1);
export function cardsForSpheres(
  spheres: readonly (readonly [number, number, number, number, boolean])[],
  color: string,
  dark: string,
  density = 1,
) {
  let seed = 17;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const out: { p: [number, number, number]; q: THREE.Quaternion; s: number; c: string }[] = [];
  const base = new THREE.Color(color);
  const dk = new THREE.Color(dark);
  const hi = base.clone().lerp(new THREE.Color("#8fe07a"), 0.3);
  // the belly stays in the crown's own green: the teal `dark` alone goes navy
  // once the lavender shade is laid over it
  const belly = base.clone().lerp(dk, 0.35);
  const [hiHex, baseHex, bellyHex] = [hi, base, belly].map((x) => "#" + x.getHexString());
  // crown centroid so normals wrap the whole canopy as one cohesive mass
  let cx = 0, cy = 0, cz = 0;
  for (const [x, y, z] of spheres) { cx += x; cy += y; cz += z; }
  const invLen = spheres.length ? 1 / spheres.length : 1;
  cx *= invLen; cy *= invLen; cz *= invLen;

  for (const [x, y, z, r] of spheres) {
    const n = Math.round(Math.min(110, Math.max(16, r * r * 200)) * density);
    const size = Math.min(0.75, Math.max(0.15, r * 1.05));
    for (let i = 0; i < n; i++) {
      // uniform direction, biased upward a little (more leaves in the light)
      const u = rnd() * 2 - 1 + 0.15;
      const th = rnd() * Math.PI * 2;
      const s = Math.sqrt(Math.max(0, 1 - Math.min(1, u * u)));
      tmpN.set(s * Math.cos(th), Math.min(1, u), s * Math.sin(th)).normalize();
      const d = r * (0.58 + rnd() * 0.44);
      const px = x + tmpN.x * d;
      const py = y + tmpN.y * d;
      const pz = z + tmpN.z * d;
      // blend sphere normal with whole-crown outward normal so the canopy
      // shades in 2-3 clean coherent masses rather than choppy per-card facets
      tmpCrown.set(px - cx, py - cy + r * 0.25, pz - cz);
      if (tmpCrown.lengthSq() > 1e-4) tmpCrown.normalize();
      else tmpCrown.copy(tmpN);
      tmpN.lerp(tmpCrown, 0.72);
      // enough scatter that cards at the outline still face the camera;
      // too little turns them edge-on and the crown ends in dark streaks
      tmpN.x += (rnd() - 0.5) * 1.1;
      tmpN.y += (rnd() - 0.5) * 1.1;
      tmpN.z += (rnd() - 0.5) * 1.1;
      tmpN.normalize();
      tmpQ.setFromUnitVectors(up, tmpN);
      tmpQ2.setFromAxisAngle(up, rnd() * Math.PI * 2);
      const q = tmpQ.clone().multiply(tmpQ2);
      // 3 crisp tone masses by crown elevation: sunlit crown top, mid foliage, shaded belly
      const c = tmpCrown.y > 0.32 ? hiHex : tmpCrown.y > -0.18 ? baseHex : bellyHex;
      out.push({
        p: [px, py, pz],
        q,
        s: size * (0.82 + rnd() * 0.36),
        c,
      });
    }
  }
  return out;
}
