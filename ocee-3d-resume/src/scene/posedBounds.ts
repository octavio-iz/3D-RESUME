import * as THREE from "three";

// A posed figure's file bounds don't follow its pose, so the camera can't tell
// when it is out of view. Measure the pose once, with room for sway and waves,
// and let the renderer skip the figure when nobody can see it.
export function boundPose(root: THREE.Object3D, room = 1.4) {
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    const m = o as THREE.SkinnedMesh;
    if (!m.isSkinnedMesh) return;
    m.computeBoundingSphere();
    m.boundingSphere!.radius *= room;
    m.frustumCulled = true;
  });
}
