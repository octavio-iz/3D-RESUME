import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal, useFrame } from "@react-three/fiber";
import { clone } from "three/examples/jsm/utils/SkeletonUtils.js";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import type { V3 } from "./palette";
import { LITE } from "../lite";
import { kioscoFocus, Sunglasses } from "./Ocee";
import { laMonaPrint } from "./body";
import { surfaceAll, tagAvatarSurfaces } from "./surface";
import { useCompiledBeforeShow } from "./WarmUp";
import { refreshSunShadow } from "./sunShadow";
import { addInkHulls } from "./Primitives";
import { boundPose } from "./posedBounds";
import { greeting } from "./greeting";
import { bend, dup, FINGERS, makeRig, midJoint, modelPos, orient, resetRig, startPose, V, v, type Rig } from "./avatarRig";
import { reducedMotion } from "../scroll";

const still = reducedMotion();

// Ocee's own 3D avatar (from their model.glb, compressed to ocee-avatar.glb),
// posed in code: leaning on the counter, hands flat, and the same shaka
// rhythm as the code-built shopkeeper. If the file can't load, House.tsx
// falls back to the code-built Ocee.
// On the hosted preview the models are stored as artifact assets (set at
// build time); everywhere else they sit next to index.html.
const AVATAR_URL: string = import.meta.env.VITE_OCEE_GLB || "./ocee-avatar.glb";

type Figure = { scene: THREE.Object3D; rig: Rig };
const shopkeeper = new WeakMap<THREE.Object3D, Figure>();
const driver = new WeakMap<THREE.Object3D, Figure>();

// clothes, hair and surfaces, once per loaded file
function dress(scene: THREE.Object3D): Figure {
  const done = shopkeeper.get(scene);
  if (done) return done;
  scene.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    m.castShadow = true;
    // Ocee stands inside the spotlight-lit booth; receiving exterior sun shadows
    // casts blotchy patches from the water dispenser and his own waving arm onto
    // his forearm and white tee (directional cel shading still lights him cleanly).
    m.receiveShadow = false;
    m.frustumCulled = false; // skinned: the bind-pose bounds don't follow the pose
    const mat = m.material as THREE.MeshStandardMaterial;
    if (m.name === "outfit_top") {
      // the white tee instead of the avatar's grey one
      mat.map = null;
      mat.color.set("#f6f4ef");
      mat.roughness = 0.95;
      mat.needsUpdate = true;
    }
    if (m.name === "haircut") {
      // hair cards: cut out instead of sorted blending, so they never pop
      mat.alphaTest = 0.35;
      mat.transparent = false;
      mat.depthWrite = true;
      mat.needsUpdate = true;
    }
  });
  // same surface detail and ink edge as the rest of the world
  tagAvatarSurfaces(scene, LITE);
  // phones: bold ink outlines (desktop gets them from the ink-line pass)
  if (LITE) addInkHulls(scene);
  const rig = makeRig(scene);
  // Ocee's ask: the pinky on his shaka hand (right) 20% shorter. Scaling
  // the finger from its knuckle keeps the joints and skin in step.
  rig.bones.RightHandPinky1?.scale.setScalar(0.8);
  const f = { scene, rig };
  shopkeeper.set(scene, f);
  return f;
}

// A second figure for the car: its own bones, but the same geometry, textures
// and materials, so it adds nothing to the download. Copied from the rest
// pose, whatever the shopkeeper is doing at that moment.
function copyFigure(file: THREE.Object3D): Figure {
  const done = driver.get(file);
  if (done) return done;
  const src = dress(file);
  const pose = new Map([...src.rig.restLocal.keys()].map((o) => [o, o.quaternion.clone()]));
  resetRig(src.rig);
  const scene = clone(src.scene);
  pose.forEach((q, o) => o.quaternion.copy(q));
  // what he wears is added again by OceeWears
  const worn: THREE.Object3D[] = [];
  scene.traverse((o) => o.name === WORN && worn.push(o));
  worn.forEach((o) => o.removeFromParent());
  if (LITE) scene.traverse((o) => (o.castShadow = false)); // see Citroen2CV.tsx
  scene.traverse((o) => (o.frustumCulled = false)); // the shopkeeper's bounds don't fit the driver's pose
  const f = { scene, rig: makeRig(scene) };
  driver.set(file, f);
  return f;
}
const WORN = "ocee-wears";

/** Ocee's avatar, dressed and ready to pose. `second` gives the car's driver. */
export function useOcee(second = false) {
  const { scene } = useGLTF(AVATAR_URL);
  return second ? copyFigure(scene) : dress(scene);
}

// fixed measurements from the rest (T) pose
export function measure(rig: Rig) {
  const p = (n: string) => rig.restPos.get(rig.bones[n])!;
  return {
    upper: p("LeftArm").distanceTo(p("LeftForeArm")),
    fore: p("LeftForeArm").distanceTo(p("LeftHand")),
    eyes: p("LeftEye").clone().add(p("RightEye")).multiplyScalar(0.5),
    ipd: p("LeftEye").distanceTo(p("RightEye")),
    chestY: p("Spine2").y,
    neckY: p("Neck").y,
  };
}

/** Sunglasses, the LA Mona print and the wristband, riding on his bones. */
export function OceeWears({ rig }: { rig: Rig }) {
  const b = rig.bones;
  const geo = useMemo(() => measure(rig), [rig]);

  // turns a model-space placement into one local to a bone (at rest)
  const toBone = (bone: THREE.Object3D, pos: THREE.Vector3, scale = 1) => {
    const inv = new THREE.Matrix4().compose(rig.restPos.get(bone)!, rig.restModel.get(bone)!, V(1, 1, 1)).invert();
    const m = new THREE.Matrix4().compose(pos, new THREE.Quaternion(), V(scale, scale, scale)).premultiply(inv);
    const p = V(0, 0, 0), q = new THREE.Quaternion(), s = V(1, 1, 1);
    m.decompose(p, q, s);
    return { p, q, s };
  };

  // the code-built sunglasses, sized to these eyes, riding on the head bone
  const glasses = useMemo(() => {
    const s = (geo.ipd * 1.3) / 0.108; // code glasses: 0.108 m lens spacing at y 1.548
    const at = geo.eyes.clone().add(V(0, 0, 0.028));
    return toBone(b.Head, at.sub(V(0, 1.548 * s, 0.136 * s)), s);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [geo, rig]);

  // the LA Mona print on the chest, riding on the chest bone
  const print = useMemo(() => {
    const y = geo.chestY + (geo.neckY - geo.chestY) * 0.3;
    const R = 0.17, W = 0.18, arc = W / R;
    const mat = new THREE.MeshStandardMaterial({
      map: laMonaPrint(),
      transparent: true,
      alphaTest: 0.05,
      roughness: 0.9,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    // a strip of a cylinder, so it follows the curve of the chest
    const g = new THREE.CylinderGeometry(R, R, W * (470 / 430), 24, 1, true, -arc / 2, arc);
    return { ...toBone(b.Spine2, V(0, y, PRINT_Z - R)), mat, g };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [geo, rig]);

  // a woven teal-and-coral wristband just above his right wrist
  const band = useMemo(() => {
    const a = rig.restPos.get(b.RightForeArm)!, h = rig.restPos.get(b.RightHand)!;
    const at = a.clone().lerp(h, (geo.fore - 0.025) / geo.fore);
    return toBone(b.RightForeArm, at);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [geo, rig]);

  // the scene's own passes may be over before this arrives
  useEffect(() => surfaceAll(b.Hips, LITE), [b]);

  return (
    <>
      {createPortal(
        <group name={WORN} position={glasses.p} quaternion={glasses.q} scale={glasses.s}>
          <Sunglasses />
        </group>,
        b.Head,
      )}
      {createPortal(
        // the forearm runs along x at rest, so the rings turn to face it
        <group name={WORN} position={band.p} quaternion={band.q}>
          <mesh rotation={[0, Math.PI / 2, 0]}>
            <torusGeometry args={[0.036, 0.006, 8, 28]} />
            <meshStandardMaterial color="#2ec4b6" roughness={0.7} />
          </mesh>
          <mesh position={[0.011, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
            <torusGeometry args={[0.035, 0.004, 8, 28]} />
            <meshStandardMaterial color="#ff6f61" roughness={0.7} />
          </mesh>
        </group>,
        b.RightForeArm,
      )}
      {createPortal(
        <group name={WORN} position={print.p} quaternion={print.q}>
          <mesh geometry={print.g} material={print.mat} />
        </group>,
        b.Spine2,
      )}
    </>
  );
}

export function OceeAvatar({ position, standIn }: { position: V3; standIn?: ReactNode }) {
  const { scene, rig } = useOcee();
  // Swap the stand-in for this model only while the kiosk isn't being zoomed
  // into or looked at, so the visitor never sees one figure turn into the
  // other mid zoom.
  const [shown, setShown] = useState(() => !standIn || kioscoFocus() < 0.02);
  const k = useRef(0);
  const held = useRef(0);
  const high = useRef(0); // 0 the small hello at the counter, 1 the higher one for the street
  const turn = useRef(0);
  // true while the resting pose is already set, so a still shopkeeper costs nothing per frame
  const resting = useRef(false);
  const bounded = useRef(false);

  // stay on the stand-in until this model's shaders are compiled
  useCompiledBeforeShow(scene);
  // phones: the stand-in is gone, so draw the shadows again with this model
  useEffect(() => refreshSunShadow(), []);

  const b = rig.bones;
  const geo = useMemo(() => measure(rig), [rig]);

  useFrame((st, dt) => {
    if (!shown) {
      if (kioscoFocus() < 0.02) setShown(true);
      return;
    }
    // Once per visit to the kiosk: wait 1 s after the zoom, then a small
    // hello wave for 2 s (Ocee, Dec 21: in place of the shaka), then hands
    // stay on the counter until the next visit.
    held.current = kioscoFocus() > 0.9 ? held.current + dt : 0;
    const ph = held.current - 1;
    // and a wave back when the 2CV's driver greets him from the street
    const back = greeting.reply;
    high.current += ((back ? 1 : 0) - high.current) * Math.min(1, dt * 5);
    const target = !still && (back || (ph >= 0 && ph < 2)) ? 1 : 0; // reduced motion: hands stay on the counter
    k.current += (target - k.current) * Math.min(1, dt * 7);
    const t = k.current * k.current * (3 - 2 * k.current);
    // the wave: the open hand sways side to side from the wrist
    const wave = Math.sin(st.clock.elapsedTime * 6) * 0.3 * t;
    if (target === 0 && k.current < 0.001) {
      if (resting.current) return;
      k.current = 0;
      resting.current = true;
    } else resting.current = false;

    startPose();
    resetRig(rig);
    // lean in a little over the counter, head level again
    bend(rig, b.Spine, v(1, 0, 0), 0.06);
    bend(rig, b.Spine1, v(1, 0, 0), 0.05);
    bend(rig, b.Neck, v(1, 0, 0), -0.08);
    // his head follows the car a little while he waves
    const ahead = greeting.carX === null ? 0 : Math.atan2(greeting.carX - KIOSCO_X, 5.5);
    turn.current += (ahead * 0.5 * high.current - turn.current) * Math.min(1, dt * 5);
    bend(rig, b.Head, v(0, 1, 0), turn.current);

    for (const sd of [1, -1]) {
      const side = sd > 0 ? "Left" : "Right";
      const up = sd < 0 ? t : 0; // his right arm (−x) waves
      const arm = b[side + "Arm"], fore = b[side + "ForeArm"], hand = b[side + "Hand"];
      const S = modelPos(rig, arm);
      // hands flat on the counter ledge, or raised a little for the wave:
      // the wrist a bit below the shoulder, out to the side and forward
      const rest = v(sd * 0.21, REST_Y, 0.25);
      const hello = dup(S).add(v(sd * (0.12 + 0.17 * high.current), -0.08 + 0.31 * high.current, 0.2));
      const T = v(0, 0, 0).lerpVectors(rest, hello, up);
      const pole = v(0, 0, 0).lerpVectors(v(sd, -0.25, -0.7), v(sd, -1, 0.1), up);
      const E = midJoint(S, T, geo.upper, geo.fore, pole);
      const f0 = v(sd, 0, 0), u0 = v(0, 0, 1);
      orient(rig, arm, f0, u0, dup(E).sub(S), v(-sd * 0.4, 0, 1));
      const thumbIn = v(-sd, 0, 0);
      const E2 = modelPos(rig, fore);
      const foreDir = dup(T).sub(E2).normalize();
      const foreUp = dup(thumbIn).addScaledVector(foreDir, -thumbIn.dot(foreDir)).normalize();
      orient(rig, fore, f0, u0, foreDir, foreUp);
      // hand: fingers forward along the counter, or up with the palm to the
      // street for the wave (thumb toward the middle of his body), swaying
      // side to side about the palm's facing direction
      const helloF = v(0, 1, 0.12).normalize();
      const F = v(0, 0, 0).lerpVectors(v(sd * 0.25, -0.06, 1), helloF, up).normalize();
      const handUp = dup(thumbIn);
      if (sd < 0 && up > 0) {
        const palm = v(0, 0, 1);
        F.applyAxisAngle(palm, wave);
        handUp.applyAxisAngle(palm, wave);
        handUp.addScaledVector(F, -handUp.dot(F)).normalize();
      }
      orient(rig, hand, f0, u0, F, handUp);
      // fingers: relaxed on the counter, a touch more curl toward the pinky;
      // nearly straight and open for the wave
      const curlAxis = v(0, 0, -sd);
      FINGERS.forEach((f, fi) => {
        const base = 0.16 + fi * 0.05;
        const c = base + up * (0.06 - base);
        for (let j = 1; j <= 3; j++) bend(rig, b[`${side}Hand${f}${j}`], curlAxis, c * (j === 1 ? 0.9 : 1.1));
      });
    }
    if (!bounded.current) {
      bounded.current = true;
      boundPose(scene);
    }
  });

  if (!shown) return <>{standIn}</>;
  return (
    <group position={position} userData={{ dynamic: true }}>
      <primitive object={scene} />
      <OceeWears rig={rig} />
    </group>
  );
}

// front of the tee at chest height, and the counter ledge, in model space
const PRINT_Z = 0.178;
const REST_Y = 1.065;
const KIOSCO_X = -1.75; // where he stands along the street

// start fetching as soon as the 3D scene's code arrives
