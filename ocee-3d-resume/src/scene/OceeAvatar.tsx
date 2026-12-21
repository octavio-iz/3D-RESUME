import { useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal, useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import type { V3 } from "./palette";
import { LITE } from "../lite";
import { kioscoFocus, Sunglasses } from "./Ocee";
import { laMonaPrint } from "./body";
import { tagAvatarSurfaces } from "./surface";
import { useCompiledBeforeShow } from "./WarmUp";
import { flattenChest, slimSleeves } from "./sleeves";
import { addInkHulls } from "./Primitives";
import { bend, makeRig, midJoint, modelPos, orient, resetRig, V } from "./avatarRig";

// Ocee's own 3D avatar (from their model.glb, compressed to ocee-avatar.glb),
// posed in code: leaning on the counter, hands flat, and the same shaka
// rhythm as the code-built shopkeeper. If the file can't load, House.tsx
// falls back to the code-built Ocee.
// On the hosted preview the models are stored as artifact assets (set at
// build time); everywhere else they sit next to index.html.
const AVATAR_URL: string = import.meta.env.VITE_OCEE_GLB || "./ocee-avatar.glb";
const FINGERS = ["Index", "Middle", "Ring", "Pinky"] as const;

const tmp = { S: V(0, 0, 0), T: V(0, 0, 0), P: V(0, 0, 0), F: V(0, 0, 0) };

export function OceeAvatar({ position, standIn }: { position: V3; standIn?: ReactNode }) {
  const { scene } = useGLTF(AVATAR_URL);
  // Swap the stand-in for this model only while the kiosk isn't being zoomed
  // into or looked at, so the visitor never sees one figure turn into the
  // other mid zoom.
  const [shown, setShown] = useState(() => !standIn || kioscoFocus() < 0.02);
  const k = useRef(0);
  const held = useRef(0);
  // true while the resting pose is already set, so a still shopkeeper costs nothing per frame
  const resting = useRef(false);

  const rig = useMemo(() => {
    scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      m.castShadow = true;
      m.receiveShadow = true;
      m.frustumCulled = false; // skinned: the bind-pose bounds don't follow the pose
      const mat = m.material as THREE.MeshStandardMaterial;
      if (m.name === "outfit_top") {
        // the white tee instead of the avatar's grey one
        mat.map = null;
        // no baked cloth relief: it shaded the chest like a bust
        mat.normalMap = null;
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
    // tee sleeves follow the arm instead of puffing out, and a flat chest
    slimSleeves(scene);
    flattenChest(scene);
    // same surface detail and ink edge as the rest of the world
    tagAvatarSurfaces(scene, LITE);
    // phones: bold ink outlines (desktop gets them from the ink-line pass)
    if (LITE) addInkHulls(scene);
    const r = makeRig(scene);
    // Ocee's ask: the pinky on his shaka hand (right) 20% shorter. Scaling
    // the finger from its knuckle keeps the joints and skin in step.
    r.bones.RightHandPinky1?.scale.setScalar(0.8);
    return r;
  }, [scene]);
  // stay on the stand-in until this model's shaders are compiled
  useCompiledBeforeShow(scene);

  const b = rig.bones;
  // fixed measurements from the rest (T) pose
  const geo = useMemo(() => {
    const p = (n: string) => rig.restPos.get(b[n])!;
    const eyes = p("LeftEye").clone().add(p("RightEye")).multiplyScalar(0.5);
    return {
      upper: p("LeftArm").distanceTo(p("LeftForeArm")),
      fore: p("LeftForeArm").distanceTo(p("LeftHand")),
      eyes,
      ipd: p("LeftEye").distanceTo(p("RightEye")),
      chestY: p("Spine2").y,
      neckY: p("Neck").y,
    };
  }, [rig, b]);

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

  useFrame((st, dt) => {
    if (!shown) {
      if (kioscoFocus() < 0.02) setShown(true);
      return;
    }
    // Once per visit to the kiosk (Ocee's ask): wait 1 s after the zoom, hold
    // the shaka 2 s, then hands stay on the counter until the next visit.
    held.current = kioscoFocus() > 0.9 ? held.current + dt : 0;
    const ph = held.current - 1;
    const target = ph >= 0 && ph < 2 ? 1 : 0;
    k.current += (target - k.current) * Math.min(1, dt * 7);
    const t = k.current * k.current * (3 - 2 * k.current);
    const wiggle = Math.sin(st.clock.elapsedTime * 7) * 0.22 * t; // half the old range (Ocee's ask)
    if (target === 0 && k.current < 0.001) {
      if (resting.current) return;
      k.current = 0;
      resting.current = true;
    } else resting.current = false;

    resetRig(rig);
    // lean in a little over the counter, head level again
    bend(rig, b.Spine, V(1, 0, 0), 0.06);
    bend(rig, b.Spine1, V(1, 0, 0), 0.05);
    bend(rig, b.Neck, V(1, 0, 0), -0.08);

    for (const sd of [1, -1]) {
      const side = sd > 0 ? "Left" : "Right";
      const up = sd < 0 ? t : 0; // his right arm (−x) does the shaka
      const arm = b[side + "Arm"], fore = b[side + "ForeArm"], hand = b[side + "Hand"];
      const S = modelPos(rig, arm, tmp.S);
      // hands flat on the counter ledge, or up by the face for the shaka
      const rest = V(sd * 0.21, REST_Y, 0.25);
      // wrist at shoulder height in front of him: the forearm slopes up from an
      // outward, lower elbow, which puts the thumb above the pinky (Ocee's ask)
      const shaka = S.clone().add(V(sd * 0.02, 0.02, 0.32));
      const T = tmp.T.lerpVectors(rest, shaka, up);
      const pole = tmp.P.lerpVectors(V(sd, -0.25, -0.7), V(sd, -1, 0.1), up);
      const E = midJoint(S, T, geo.upper, geo.fore, pole);
      const f0 = V(sd, 0, 0), u0 = V(0, 0, 1);
      orient(rig, arm, f0, u0, E.clone().sub(S), V(-sd * 0.4, 0, 1));
      const thumbIn = V(-sd, 0, 0);
      const E2 = modelPos(rig, fore);
      // for the shaka the forearm turns over (pronates) half a turn, so the
      // back of the hand, knuckles out, faces the street (Ocee's ask)
      const foreDir = T.clone().sub(E2).normalize();
      const turn = sd < 0 ? -Math.PI * up : 0;
      const foreUp = thumbIn.clone().addScaledVector(foreDir, -thumbIn.dot(foreDir)).normalize().applyAxisAngle(foreDir, turn);
      orient(rig, fore, f0, u0, foreDir, foreUp);
      // hand: fingers forward along the counter, or up for the shaka
      // shaka hand straight on from the forearm, no wrist bend (Ocee's ask)
      const shakaF = foreDir.clone();
      tmp.F.lerpVectors(V(sd * 0.25, -0.06, 1), shakaF, up).normalize();
      // the shaka shake: a pure roll of the hand about its own long axis,
      // rocking thumb and pinky back and forth. The fingers keep pointing
      // the same way, so there's no side-to-side swing at all.
      const handUp = thumbIn.clone();
      if (sd < 0 && (wiggle !== 0 || up > 0)) {
        const axis = tmp.F.clone().normalize();
        handUp.addScaledVector(axis, -handUp.dot(axis)).normalize().applyAxisAngle(axis, turn + wiggle);
      }
      orient(rig, hand, f0, u0, tmp.F, handUp);
      // fingers: relaxed on the counter, a touch more curl toward the pinky;
      // the shaka curls the middle three
      const curlAxis = V(0, 0, -sd);
      FINGERS.forEach((f, fi) => {
        const base = 0.16 + fi * 0.05;
        const c = fi < 3 ? base + up * (1.57 - base) : base * (1 - up);
        for (let j = 1; j <= 3; j++) bend(rig, b[`${side}Hand${f}${j}`], curlAxis, c * (j === 1 ? 0.9 : 1.1));
      });
    }
  });

  if (!shown) return <>{standIn}</>;
  return (
    <group position={position} userData={{ dynamic: true }}>
      <primitive object={scene} />
      {createPortal(
        <group position={glasses.p} quaternion={glasses.q} scale={glasses.s}>
          <Sunglasses />
        </group>,
        b.Head,
      )}
      {createPortal(
        // the forearm runs along x at rest, so the rings turn to face it
        <group position={band.p} quaternion={band.q}>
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
        <group position={print.p} quaternion={print.q}>
          <mesh geometry={print.g} material={print.mat} />
        </group>,
        b.Spine2,
      )}
    </group>
  );
}

// front of the tee at chest height, and the counter ledge, in model space
const PRINT_Z = 0.178;
const REST_Y = 1.065;

// start fetching as soon as the 3D scene's code arrives
if (!LITE) useGLTF.preload(AVATAR_URL);
