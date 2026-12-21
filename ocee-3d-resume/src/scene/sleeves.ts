import * as THREE from "three";

// Slimmer, draped tee sleeves (Ocee, Dec 21: "fix the overly frumpy
// sleeves"). The avatar's tee stands well off the upper arm, so the sleeve
// reads as a puffed tube. For each sleeve vertex we find how far it stands off
// the arm, compare that with how thick the arm itself is there (measured from
// the body mesh), and take away most of the extra gap, a little more toward
// the hem, so the cloth follows the arm and hangs instead of ballooning.
const TAKE = 0.6; // share of the extra gap removed
const HEM = 0.15; // extra slimming toward the hem
const EASE = 1.07; // the sleeve never comes closer than 7% over the arm

type Seg = { a: THREE.Vector3; b: THREE.Vector3; ia: number; ib: number };

function boneSeg(sk: THREE.Skeleton, side: string): Seg | null {
  const ia = sk.bones.findIndex((b) => b.name === side + "Arm");
  const ib = sk.bones.findIndex((b) => b.name === side + "ForeArm");
  if (ia < 0 || ib < 0) return null;
  const at = (i: number) => new THREE.Vector3().setFromMatrixPosition(sk.boneInverses[i].clone().invert());
  return { a: at(ia), b: at(ib), ia, ib };
}

// weight a vertex puts on the two arm bones
function armWeight(si: THREE.BufferAttribute, sw: THREE.BufferAttribute, k: number, s: Seg) {
  let w = 0;
  for (let j = 0; j < 4; j++) {
    const i = si.getComponent(k, j);
    if (i === s.ia || i === s.ib) w += sw.getComponent(k, j);
  }
  return w;
}

const v = new THREE.Vector3(), c = new THREE.Vector3(), ab = new THREE.Vector3();
function closest(s: Seg, p: THREE.Vector3) {
  ab.subVectors(s.b, s.a);
  const t = THREE.MathUtils.clamp(v.subVectors(p, s.a).dot(ab) / ab.lengthSq(), 0, 1.3);
  c.copy(s.a).addScaledVector(ab, t);
  return t;
}

export function slimSleeves(root: THREE.Object3D) {
  let tee: THREE.SkinnedMesh | null = null, body: THREE.SkinnedMesh | null = null;
  root.traverse((o) => {
    const m = o as THREE.SkinnedMesh;
    if (!m.isSkinnedMesh) return;
    if (m.name === "outfit_top") tee = m;
    if (m.name === "AvatarBody") body = m;
  });
  if (!tee || !body) return;
  const T = tee as THREE.SkinnedMesh, Bd = body as THREE.SkinnedMesh;
  if (T.geometry.userData.slimmed) return;
  T.geometry.userData.slimmed = true;
  for (const side of ["Left", "Right"]) {
    const sT = boneSeg(T.skeleton, side), sB = boneSeg(Bd.skeleton, side);
    if (!sT || !sB) continue;
    // arm thickness along the upper arm, from the body mesh, in 6 bins
    const bins = Array.from({ length: 6 }, () => [] as number[]);
    {
      const g = Bd.geometry, pos = g.getAttribute("position") as THREE.BufferAttribute;
      const si = g.getAttribute("skinIndex") as THREE.BufferAttribute, sw = g.getAttribute("skinWeight") as THREE.BufferAttribute;
      const p = new THREE.Vector3();
      for (let k = 0; k < pos.count; k++) {
        if (armWeight(si, sw, k, sB) < 0.6) continue;
        p.fromBufferAttribute(pos, k).applyMatrix4(Bd.bindMatrix);
        const t = closest(sB, p);
        if (t > 1) continue;
        bins[Math.min(5, Math.floor(t * 6))].push(p.distanceTo(c));
      }
    }
    const armR = bins.map((b) => (b.length ? b.sort((x, y) => x - y)[Math.floor(b.length * 0.6)] : 0));
    if (armR.every((r) => r === 0)) continue;
    const fill = armR.find((r) => r > 0)!;
    for (let i = 0; i < 6; i++) if (!armR[i]) armR[i] = i ? armR[i - 1] || fill : fill;
    // pull the sleeve in
    const g = T.geometry, pos = g.getAttribute("position") as THREE.BufferAttribute;
    const si = g.getAttribute("skinIndex") as THREE.BufferAttribute, sw = g.getAttribute("skinWeight") as THREE.BufferAttribute;
    const inv = T.bindMatrixInverse;
    const p = new THREE.Vector3(), r = new THREE.Vector3();
    for (let k = 0; k < pos.count; k++) {
      const w = armWeight(si, sw, k, sT);
      if (w < 0.25) continue; // the tee's body
      p.fromBufferAttribute(pos, k).applyMatrix4(T.bindMatrix);
      const t = closest(sT, p);
      r.subVectors(p, c);
      const d = r.length();
      const floor = armR[Math.min(5, Math.floor(Math.min(t, 0.999) * 6))] * EASE;
      if (d <= floor) continue;
      // blend in where the sleeve meets the shoulder (low arm weight)
      const k2 = TAKE * THREE.MathUtils.smoothstep(w, 0.25, 0.7) * (1 + HEM * Math.min(t, 1));
      const nd = d - (d - floor) * Math.min(0.85, k2);
      p.copy(c).addScaledVector(r, nd / d).applyMatrix4(inv);
      pos.setXYZ(k, p.x, p.y, p.z);
    }
    pos.needsUpdate = true;
  }
  T.geometry.computeVertexNormals();
  T.geometry.computeBoundingSphere();
}

// A flat, masculine chest for the shopkeeper (Ocee, Dec 21: the shading read
// as breasts). On the tee, and on the body under it, the front of the chest
// is capped at the depth of the breastbone line with only a slight curve to
// the sides, so there are no rounded bulges left to catch the light.
export function flattenChest(root: THREE.Object3D) {
  const meshes: THREE.SkinnedMesh[] = [];
  root.traverse((o) => {
    const m = o as THREE.SkinnedMesh;
    if (m.isSkinnedMesh && (m.name === "outfit_top" || m.name === "AvatarBody")) meshes.push(m);
  });
  const tee = meshes.find((m) => m.name === "outfit_top");
  if (!tee || tee.geometry.userData.flatChest) return;
  const sk = tee.skeleton;
  const bonePos = (name: string) => {
    const i = sk.bones.findIndex((b) => b.name === name);
    return i < 0 ? null : new THREE.Vector3().setFromMatrixPosition(sk.boneInverses[i].clone().invert());
  };
  const spine = bonePos("Spine2"), neck = bonePos("Neck");
  if (!spine || !neck) return;
  const y0 = spine.y - 0.14, y1 = neck.y - 0.03;
  const XMAX = 0.17;
  // breastbone depth per 1 cm slice, from the tee
  const N = Math.max(2, Math.ceil((y1 - y0) / 0.01));
  const mid: (number | null)[] = Array(N).fill(null);
  const p = new THREE.Vector3();
  {
    const pos = tee.geometry.getAttribute("position") as THREE.BufferAttribute;
    for (let k = 0; k < pos.count; k++) {
      p.fromBufferAttribute(pos, k).applyMatrix4(tee.bindMatrix);
      if (p.y < y0 || p.y > y1 || Math.abs(p.x - spine.x) > 0.025 || p.z < spine.z) continue;
      const i = Math.min(N - 1, Math.floor(((p.y - y0) / (y1 - y0)) * N));
      mid[i] = mid[i] === null ? p.z : Math.max(mid[i]!, p.z);
    }
  }
  if (mid.every((m) => m === null)) return;
  for (let i = 0; i < N; i++) {
    if (mid[i] !== null) continue;
    let a = i - 1, b = i + 1;
    while (a >= 0 && mid[a] === null) a--;
    while (b < N && mid[b] === null) b++;
    mid[i] = a >= 0 && b < N ? (mid[a]! + mid[b]!) / 2 : a >= 0 ? mid[a] : mid[b];
  }
  for (const m of meshes) {
    const inset = m === tee ? 0.004 : -0.006; // the body stays just under the tee
    const pos = m.geometry.getAttribute("position") as THREE.BufferAttribute;
    for (let k = 0; k < pos.count; k++) {
      p.fromBufferAttribute(pos, k).applyMatrix4(m.bindMatrix);
      const dx = Math.abs(p.x - spine.x);
      if (p.y < y0 || p.y > y1 || dx > XMAX || p.z < spine.z) continue;
      const i = Math.min(N - 1, Math.floor(((p.y - y0) / (y1 - y0)) * N));
      const cap = mid[i]! + inset - 0.9 * dx * dx;
      if (p.z <= cap) continue;
      // fade the cap out at the band's edges so no ridge forms
      const fy = Math.min(THREE.MathUtils.smoothstep(p.y, y0, y0 + 0.05), 1 - THREE.MathUtils.smoothstep(p.y, y1 - 0.04, y1));
      const fx = 1 - THREE.MathUtils.smoothstep(dx, XMAX - 0.04, XMAX);
      p.z -= (p.z - cap) * fy * fx;
      p.applyMatrix4(m.bindMatrixInverse);
      pos.setXYZ(k, p.x, p.y, p.z);
    }
    pos.needsUpdate = true;
    m.geometry.computeVertexNormals();
  }
  tee.geometry.userData.flatChest = true;
}
