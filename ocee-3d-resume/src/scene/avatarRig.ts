import * as THREE from "three";

// Small posing kit for the rigged avatar models (Mixamo-style bone names).
// Everything works in the model's own space: +y up, +z toward the camera.
export type Rig = {
  scene: THREE.Object3D;
  bones: Record<string, THREE.Bone>;
  restLocal: Map<THREE.Object3D, THREE.Quaternion>;
  restModel: Map<THREE.Object3D, THREE.Quaternion>;
  restPos: Map<THREE.Object3D, THREE.Vector3>;
};

const _m = new THREE.Matrix4();
const _inv = new THREE.Matrix4();

export function makeRig(scene: THREE.Object3D): Rig {
  scene.updateMatrixWorld(true);
  _inv.copy(scene.matrixWorld).invert();
  const rig: Rig = { scene, bones: {}, restLocal: new Map(), restModel: new Map(), restPos: new Map() };
  scene.traverse((o) => {
    if (!(o as THREE.Bone).isBone) return;
    const b = o as THREE.Bone;
    rig.bones[b.name] = b;
    rig.restLocal.set(b, b.quaternion.clone());
    const p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
    _m.multiplyMatrices(_inv, b.matrixWorld).decompose(p, q, s);
    rig.restModel.set(b, q);
    rig.restPos.set(b, p);
  });
  return rig;
}

export function resetRig(rig: Rig) {
  rig.restLocal.forEach((q, b) => b.quaternion.copy(q));
}

// rotation of an object relative to the model root
function modelQuat(rig: Rig, o: THREE.Object3D, out: THREE.Quaternion) {
  out.copy(o.quaternion);
  for (let p = o.parent; p && p !== rig.scene; p = p.parent) out.premultiply(p.quaternion);
  return out;
}

// where a bone is now, in model space
// Walks only the bone's own parent chain (not the whole model) and keeps
// everything relative to the model root, so it's cheap to call per frame.
const _mp = new THREE.Matrix4();
export function modelPos(rig: Rig, b: THREE.Object3D, out = v(0, 0, 0)) {
  _mp.compose(b.position, b.quaternion, b.scale);
  for (let p = b.parent; p && p !== rig.scene; p = p.parent) {
    _m.compose(p.position, p.quaternion, p.scale);
    _mp.premultiply(_m);
  }
  return out.setFromMatrixPosition(_mp);
}

const _b0 = new THREE.Matrix4();
const _b1 = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _pq = new THREE.Quaternion();
const _r = new THREE.Quaternion();
const _bx = new THREE.Vector3();
const _by = new THREE.Vector3();
const _bz = new THREE.Vector3();
function basis(f: THREE.Vector3, u: THREE.Vector3, out: THREE.Matrix4) {
  const x = _bx.copy(f).normalize();
  const y = _by.copy(u).addScaledVector(x, -u.dot(x)).normalize();
  const z = _bz.crossVectors(x, y);
  return out.makeBasis(x, y, z);
}

// Turns a bone so the direction f0 (at rest, model space) points along F and
// the side u0 faces U. Parents must be posed first.
export function orient(rig: Rig, b: THREE.Object3D, f0: THREE.Vector3, u0: THREE.Vector3, F: THREE.Vector3, U: THREE.Vector3) {
  basis(f0, u0, _b0);
  basis(F, U, _b1);
  _r.setFromRotationMatrix(_b1.multiply(_b0.transpose()));
  _q.copy(rig.restModel.get(b)!).premultiply(_r);
  if (b.parent && b.parent !== rig.scene) modelQuat(rig, b.parent, _pq);
  else _pq.identity();
  b.quaternion.copy(_pq.invert().multiply(_q));
}

const _ax = new THREE.Vector3();
const _iq = new THREE.Quaternion();
// Bends a bone from its rest pose about an axis given in model space (rest).
export function bend(rig: Rig, b: THREE.Object3D | undefined, axis: THREE.Vector3, angle: number) {
  if (!b) return;
  const a = _ax.copy(axis).applyQuaternion(_iq.copy(rig.restModel.get(b)!).invert()).normalize();
  b.quaternion.copy(rig.restLocal.get(b)!).multiply(_q.setFromAxisAngle(a, angle));
}

// Two-bone reach: where the middle joint goes for a chain of lengths a, b
// from S to T, bending toward `pole`.
export function midJoint(S: THREE.Vector3, T: THREE.Vector3, a: number, b: number, pole: THREE.Vector3) {
  const dir = dup(T).sub(S);
  const d = Math.min(Math.max(dir.length(), Math.abs(a - b) + 1e-3), a + b - 1e-3);
  dir.normalize();
  const along = (a * a - b * b + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(a * a - along * along, 0));
  const side = dup(pole).addScaledVector(dir, -pole.dot(dir)).normalize();
  return dup(S).addScaledVector(dir, along).addScaledVector(side, h);
}

// A vector to keep.
export const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

// Throwaway vectors for one pose: v() makes one and dup() copies one, both out
// of a pool that startPose() hands back, so posing every frame leaves nothing
// for the browser to clean up. Never keep one past the pose it was made in.
const pool: THREE.Vector3[] = [];
let used = 0;
export const startPose = () => {
  used = 0;
};
export const v = (x: number, y: number, z: number) => (pool[used++] ??= new THREE.Vector3()).set(x, y, z);
export const dup = (o: THREE.Vector3) => v(o.x, o.y, o.z);

export const FINGERS = ["Index", "Middle", "Ring", "Pinky"] as const;
