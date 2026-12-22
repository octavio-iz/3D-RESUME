import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { measure, OceeWears, useOcee } from "./OceeAvatar";
import { useCompiledBeforeShow } from "./WarmUp";
import { addInkHulls } from "./Primitives";
import { LITE } from "../lite";
import type { V3 } from "./palette";
import { bend, dup, FINGERS, midJoint, modelPos, orient, resetRig, startPose, v } from "./avatarRig";

// Ocee at the wheel of the 2CV (Ocee, Dec 22): the shopkeeper's avatar again,
// sitting in the left front seat with the window down. Passing the kiosco, the
// left hand goes up out of the window while the right one presses the horn.

/** The hello, each 0 to 1: left hand raised, glance at the kiosco,
 *  right hand over the horn, horn pressed. */
export type Hail = { up: number; look: number; reach: number; press: number };

// In the car's own metres, facing +x, driver on the left (-z).
const HIPS: V3 = [-0.02, 0.63, -0.32];
const SIZE = 0.93; // a touch smaller, so his head sits below the low roof like in the real car
export const WHEEL_AT: V3 = [0.4, 0.97, -0.32];
const TILT = 0.55; // the steering wheel leans back, its top away from him
const RIM = 0.18;
const HAT = [0.112, 0.012]; // above and ahead of the head joint

// A white cotton bucket hat (Ocee, Dec 22): flat top, sloping crown, and a
// short brim that turns down all round, with two rows of stitching.
function bucketHat() {
  const cotton = new THREE.MeshStandardMaterial({ color: "#fbfaf5", roughness: 0.95, side: THREE.DoubleSide, userData: { surface: "fabric" } });
  const thread = new THREE.MeshStandardMaterial({ color: "#d9d5ca", roughness: 0.95 });
  const hat = new THREE.Group();
  hat.name = "bucketHat";
  const line = [[0.156, -0.052], [0.154, -0.055], [0.133, -0.022], [0.116, 0.004], [0.113, 0.014], [0.109, 0.045], [0.103, 0.072], [0.095, 0.081], [0.06, 0.085], [0.0001, 0.086]];
  const shape = new THREE.Mesh(new THREE.LatheGeometry(line.map(([x, y]) => new THREE.Vector2(x, y)), 40), cotton);
  hat.add(shape);
  for (const [x, y] of [[0.1445, -0.039], [0.1265, -0.012], [0.1155, 0.012], [0.1015, 0.075]]) {
    const row = new THREE.Mesh(new THREE.TorusGeometry(x, 0.0016, 4, 40), thread);
    row.rotation.x = Math.PI / 2;
    row.position.y = y;
    hat.add(row);
  }
  hat.scale.z = 1.1; // heads are longer than they are wide
  hat.traverse((o) => (o.castShadow = !LITE));
  return hat;
}

export function Driver({ hail }: { hail?: React.MutableRefObject<Hail> }) {
  const { scene, rig } = useOcee(true);
  useCompiledBeforeShow(scene);
  const b = rig.bones;
  const geo = useMemo(() => measure(rig), [rig]);
  // on the head bone, so it turns with his look out of the window. attach()
  // keeps where it sits; the model is still in its rest pose here.
  useMemo(() => {
    if (b.Head.getObjectByName("bucketHat")) return;
    const hat = bucketHat();
    const head = rig.restPos.get(b.Head)!;
    hat.position.set(0, head.y + HAT[0], head.z + HAT[1]);
    hat.rotation.x = -0.08;
    scene.add(hat);
    scene.updateMatrixWorld(true);
    b.Head.attach(hat);
    if (LITE) addInkHulls(hat);
    // the avatar file stops at the tee (the counter hides the rest), so he
    // gets dark trousers: from the street you can look down onto his lap
    const denim = new THREE.MeshStandardMaterial({ color: "#2b3350", roughness: 0.95, userData: { surface: "fabric" } });
    for (const side of ["Left", "Right"])
      for (const [from, to, r0, r1] of [["UpLeg", "Leg", 0.105, 0.082], ["Leg", "Foot", 0.082, 0.07]] as const) {
        const p = rig.restPos.get(b[side + from])!, q = rig.restPos.get(b[side + to])!;
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, p.distanceTo(q), 16), denim);
        const knee = new THREE.Mesh(new THREE.SphereGeometry(r1, 16, 10), denim);
        leg.position.copy(p).lerp(q, 0.5);
        leg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), p.clone().sub(q).normalize());
        knee.position.copy(q);
        scene.add(leg, knee);
        scene.updateMatrixWorld(true);
        b[side + from].attach(leg);
        b[side + from].attach(knee);
      }
  }, [rig, b, scene]);
  // the avatar faces +z, so he's turned a quarter to face +x
  const at = useMemo<V3>(() => {
    const h = rig.restPos.get(b.Hips)!;
    return [HIPS[0] - h.z * SIZE, HIPS[1] - h.y * SIZE, HIPS[2] + h.x * SIZE];
  }, [rig, b]);
  const root = useRef<THREE.Group>(null);
  const seen = useRef("");

  useFrame((st) => {
    // nothing to do while the car is parked out of sight, or he hasn't moved
    for (let o: THREE.Object3D | null = root.current; o; o = o.parent) if (!o.visible) return;
    const { up = 0, look = 0, reach = 0, press = 0 } = hail?.current ?? {};
    const sway = up > 0 ? Math.sin(st.clock.elapsedTime * 9) * 0.32 * up : 0;
    const now = `${up},${look},${reach},${press},${sway}`;
    if (now === seen.current) return;
    seen.current = now;

    startPose();
    resetRig(rig);
    // car metres to the avatar's space
    const car = (x: number, y: number, z: number) => v(at[2] - z, y - at[1], x - at[0]).divideScalar(SIZE);
    bend(rig, b.Spine, v(1, 0, 0), -0.1);
    bend(rig, b.Neck, v(1, 0, 0), 0.1);
    // for the hello he leans toward his window to reach over the roof,
    // with a brief, slight glance at the kiosco on the passenger side
    bend(rig, b.Spine1, v(0, 0, 1), -0.16 * up);
    bend(rig, b.LeftShoulder, v(0, 0, 1), 0.35 * up);
    bend(rig, b.Head, v(0, 1, 0), -0.38 * look);
    for (const sd of [1, -1]) {
      const side = sd > 0 ? "Left" : "Right";
      // knees up, feet at the pedals (all below the window line)
      orient(rig, b[side + "UpLeg"], v(0, -1, 0), v(0, 0, 1), v(sd * 0.12, 0.3, 0.95), v(0, 1, -0.3));
      orient(rig, b[side + "Leg"], v(0, -1, 0), v(0, 0, 1), v(0, -0.7, 0.7), v(0, 0.7, 0.7));
    }

    // the steering wheel's plane: `top` runs up it, `out` points at his chest
    const hub = car(...WHEEL_AT);
    const top = v(0, Math.cos(TILT), Math.sin(TILT));
    const out = v(0, Math.sin(TILT), -Math.cos(TILT));
    for (const sd of [1, -1]) {
      const side = sd > 0 ? "Left" : "Right";
      const arm = b[side + "Arm"], fore = b[side + "ForeArm"], hand = b[side + "Hand"];
      const S = modelPos(rig, arm);
      const T = v(0, 0, 0), F = v(0, 0, 0), thumb = v(-sd, 0, 0), pole = v(0, 0, 0);
      let curl: number;
      if (sd > 0) {
        // left arm resting on the window's edge, elbow out over the door and
        // the hand hanging out loosely, wrist nearly straight; for the hello it goes straight up, the
        // hand above the roof with its palm to the kiosco, and waves
        const turn = -0.9;
        const palm = v(Math.sin(turn), 0, Math.cos(turn));
        T.copy(car(0.31, 1.085, -0.765)).lerp(car(0.12, 1.575, -0.75), up);
        F.set(0.42, -0.32, 0.85).lerp(v(0.12, 1, 0.05), up).normalize().applyAxisAngle(palm, sway);
        thumb.lerp(v(-Math.cos(turn), 0, Math.sin(turn)), up).applyAxisAngle(palm, sway);
        pole.set(1, -0.15, -0.6).lerp(v(1, 0, 0.3), up);
        curl = 0.28 - 0.21 * up;
      } else {
        // right hand on the rim; for the horn, the flat of the hand goes to the
        // middle of the wheel and pushes twice
        T.copy(hub).add(v((-RIM * 0.97) / SIZE, 0, 0)).addScaledVector(out, 0.045).addScaledVector(top, -0.03);
        T.lerp(dup(hub).addScaledVector(out, 0.085 - 0.045 * press).addScaledVector(top, -0.085), reach);
        F.copy(top).addScaledVector(out, -0.35).normalize();
        F.lerp(dup(top).addScaledVector(out, 0.25 - 0.3 * press).normalize(), reach).normalize();
        pole.set(-0.6, -1, -0.2);
        curl = 0.75 - 0.63 * reach;
      }
      const f0 = v(sd, 0, 0), u0 = v(0, 0, 1);
      const E = midJoint(S, T, geo.upper, geo.fore, pole);
      orient(rig, arm, f0, u0, dup(E).sub(S), v(-sd * 0.4, 0, 1));
      const dir = dup(T).sub(modelPos(rig, fore)).normalize();
      orient(rig, fore, f0, u0, dir, dup(thumb).addScaledVector(dir, -thumb.dot(dir)).normalize());
      orient(rig, hand, f0, u0, F, thumb.addScaledVector(F, -thumb.dot(F)).normalize());
      const axis = v(0, 0, -sd);
      for (const f of FINGERS) for (let j = 1; j <= 3; j++) bend(rig, b[`${side}Hand${f}${j}`], axis, curl);
    }
  });

  return (
    <group ref={root} position={at} rotation={[0, Math.PI / 2, 0]} scale={SIZE} userData={{ dynamic: true }}>
      <primitive object={scene} />
      <OceeWears rig={rig} />
    </group>
  );
}
