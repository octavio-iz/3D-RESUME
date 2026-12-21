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
