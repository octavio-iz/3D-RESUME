import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import type { V3 } from "./palette";
import { LITE } from "../lite";
import { Book, PAGE_EVERY, PAGE_RELEASE, pageClock, type BookGrip } from "./Reader";
import { tagAvatarSurfaces } from "./surface";
import { useCompiledBeforeShow } from "./WarmUp";
import { addInkHulls } from "./Primitives";
import { bend, makeRig, midJoint, modelPos, orient, resetRig, V } from "./avatarRig";

// The reader on the mango-tree bench, from Ocee's avatar file (compressed to
// reader.glb), posed in code: sitting, the book in both hands, head bowed
// over it. Local origin = the bench seat centre at ground level (seat top at
// y≈0.46); she faces +z. House/Environment fall back to the code-built
// reader if the file can't load.
const READER_URL: string = import.meta.env.VITE_READER_GLB || "./reader.glb";
const SEAT = 0.46;
// where the book sits (its centre; Book() draws it at [0, 0.77, 0.34]) and
// half its open width
const BOOK: V3 = [0, 0.8, 0.31];
const BOOK_HALF = 0.15;
// wrist to the tips of a light thumb–finger pinch
const HAND_REACH = 0.13;

export function ReaderAvatar({ position }: { position: V3 }) {
  const { scene } = useGLTF(READER_URL);

  const rig = useMemo(() => {
    scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      m.castShadow = true;
      m.receiveShadow = true;
      m.frustumCulled = false;
      if (m.name === "haircut") {
        const mat = m.material as THREE.MeshStandardMaterial;
        mat.alphaTest = 0.35;
        mat.transparent = false;
        mat.depthWrite = true;
      }
    });
    // same surface detail and ink edge as the rest of the world
    tagAvatarSurfaces(scene, LITE);
    // phones: bold ink outlines (desktop gets them from the ink-line pass)
    if (LITE) addInkHulls(scene);
    return makeRig(scene);
  }, [scene]);
  // stay on the stand-in until this model's shaders are compiled
  useCompiledBeforeShow(scene);
  const b = rig.bones;

  // sit the hips just above the seat, a little back from its middle
  const offset = useMemo(() => {
    const hips = rig.restPos.get(b.Hips)!;
    return V(0, SEAT + 0.08, 0.03).sub(hips);
  }, [rig, b]);
  const len = useMemo(() => {
    const p = (n: string) => rig.restPos.get(b[n])!;
    return {
      thigh: p("LeftUpLeg").distanceTo(p("LeftLeg")),
      shin: p("LeftLeg").distanceTo(p("LeftFoot")),
      ankle: p("LeftFoot").y,
      upper: p("LeftArm").distanceTo(p("LeftForeArm")),
      fore: p("LeftForeArm").distanceTo(p("LeftHand")),
    };
  }, [rig, b]);

  // The body pose never changes, so it's solved once; after that only the
  // head moves (a slow nod and glance), which is a single bone per frame.
  const posed = useRef(false);
  const yaw = useMemo(() => {
    const hb = rig.restModel.get(b.Head)!;
    return { axis: V(0, 1, 0).applyQuaternion(hb.clone().invert()).normalize(), q: new THREE.Quaternion() };
  }, [rig, b]);
  const moveHead = (t: number) => {
    bend(rig, b.Head, V(1, 0, 0), 0.22 + Math.sin(t * 0.7) * 0.03);
    b.Head.quaternion.multiply(yaw.q.setFromAxisAngle(yaw.axis, Math.sin(t * 0.23) * 0.08));
  };

  // Her book hold, and (right hand, sd −1) the page turn: w 0 = holding the
  // book's side, w 1 = palm down, thumb and fingers pinching the turning
  // page's corner from above.
  // The wrist stays to her side of the fingertips, the hand
  // never bends more than ~50° off the forearm, and the reach never asks for
  // more arm than she has, so the hand stays attached and the arm stays out
  // in front of her body.
  const grip = useMemo<BookGrip>(() => ({ pinch: null }), []);
  const tmp = useMemo(() => ({ a: V(0, 0, 0), q: new THREE.Quaternion() }), []);
  const arm = (sd: number, w: number) => {
    const side = sd > 0 ? "Left" : "Right";
    const S = modelPos(rig, b[side + "Arm"]);
    // wrists just outside the book's side edges, a little behind its middle
    const T = V(sd * (BOOK_HALF + 0.01), BOOK[1] - 0.075, BOOK[2] - 0.07).sub(offset);
    // palm against the book's edge, thumb on the cover's front
    const F = V(-sd * 0.45, 0.15, 1).normalize();
    const U = V(0, 1, -0.15).normalize();
    const foreUp = V(0, 1, 0);
    if (w > 0 && grip.pinch) {
      // fingertips on the corner (model space); wrist a hand's length below,
      // out to her side and a touch nearer her, so fingers point at the corner
      const P = rig.scene.worldToLocal(grip.pinch.getWorldPosition(tmp.a));
      const dir = V(-sd * 0.9, 0.1, 0.35).normalize();
      const Wr = P.clone().addScaledVector(dir, -HAND_REACH).add(V(0, 0.04, 0)); // wrist a little above the corner
      T.lerp(Wr, w);
      F.lerp(dir.clone().add(V(0, -0.25, 0)).normalize(), w).normalize(); // fingers tip down onto the page
      // palm down over the corner, thumb toward her: the fingertips come
      // down onto the page and pinch it with the thumb from above
      U.lerp(V(0, -0.25, -1).normalize(), w).normalize();
      foreUp.lerp(V(0, 0.3, -1).normalize(), w).normalize();
    }
    // never past arm's length
    const reach = (len.upper + len.fore) * 0.97;
    const d = T.clone().sub(S);
    if (d.length() > reach) T.copy(S).addScaledVector(d.normalize(), reach);
    const E = midJoint(S, T, len.upper, len.fore, V(sd * 0.7, -1, -0.2));
    const f0 = V(sd, 0, 0), u0 = V(0, 0, 1);
    orient(rig, b[side + "Arm"], f0, u0, E.clone().sub(S), V(-sd * 0.3, 0, 1));
    const fore = T.clone().sub(modelPos(rig, b[side + "ForeArm"])).normalize();
    orient(rig, b[side + "ForeArm"], f0, u0, fore, foreUp);
    // keep the wrist bend natural
    const maxBend = 0.9;
    const ang = fore.angleTo(F);
    if (ang > maxBend) {
      const axis = V(0, 0, 0).crossVectors(fore, F).normalize();
      F.copy(fore).applyAxisAngle(axis, maxBend);
    }
    orient(rig, b[side + "Hand"], f0, u0, F, U);
    // fingers wrap round behind the cover; for the page they ease to a light pinch
    const curl = V(0, 0, -sd);
    ["Index", "Middle", "Ring", "Pinky"].forEach((f, fi) => {
      const base = [1.0, 1.1, 1.15, 1.2][fi];
      const c = base * (1 - w) + [0.12, 0.28, 0.38, 0.48][fi] * w; // index slides under the corner, the rest relax
      for (let j = 1; j <= 3; j++) bend(rig, b[`${side}Hand${f}${j}`], curl, c * (j === 1 ? 0.8 : 0.75));
    });
    // thumb pressed onto the pages (mirrored axis for the left hand)
    for (let j = 1; j <= 3; j++) bend(rig, b[`${side}HandThumb${j}`], V(0, sd, 0), (j === 1 ? 0.35 : 0.45) * (1 - w) + 0.55 * w);
  };
  const lastW = useRef(0);
  const turnWeight = (t: number) => {
    const c = pageClock(t);
    const ss = THREE.MathUtils.smoothstep;
    if (c >= PAGE_EVERY - 1.0) return ss(c, PAGE_EVERY - 1.0, PAGE_EVERY - 0.15); // reach for the corner
    if (c < PAGE_RELEASE) return 1; // lifting it over
    return 1 - ss(c, PAGE_RELEASE, PAGE_RELEASE + 0.9); // lets go, back to holding
  };

  useFrame((st) => {
    const t = st.clock.elapsedTime;
    if (posed.current) {
      moveHead(t);
      const w = turnWeight(t);
      if (w > 0 || lastW.current > 0) arm(-1, w);
      lastW.current = w;
      return;
    }
    posed.current = true;
    resetRig(rig);
    // leaning back against the bench, relaxed, head tipped down to the book
    bend(rig, b.Spine, V(1, 0, 0), -0.34);
    bend(rig, b.Spine1, V(1, 0, 0), -0.08);
    bend(rig, b.Spine2, V(1, 0, 0), 0.04);
    bend(rig, b.Neck, V(1, 0, 0), 0.44);
    moveHead(t);

    for (const sd of [1, -1]) {
      const side = sd > 0 ? "Left" : "Right";
      // legs: thighs forward along the seat, shins down, feet on the ground
      const hip = modelPos(rig, b[side + "UpLeg"]);
      const ankle = V(hip.x + sd * 0.02, len.ankle - offset.y, hip.z + len.thigh * 1.0);
      const knee = midJoint(hip, ankle, len.thigh, len.shin, V(0, 1, 1));
      const down = V(0, -1, 0), front = V(0, 0, 1);
      orient(rig, b[side + "UpLeg"], down, front, knee.clone().sub(hip), V(0, 1, 0));
      orient(rig, b[side + "Leg"], down, front, ankle.clone().sub(modelPos(rig, b[side + "Leg"])), V(0, 0, 1));

      arm(sd, 0);
    }
  });

  return (
    <group position={position} userData={{ dynamic: true }}>
      <primitive object={scene} position={offset} />
      {/* the book, raised a little toward her as she leans back */}
      <group position={[BOOK[0], BOOK[1] - 0.77, BOOK[2] - 0.34]}>
        <Book grip={grip} />
      </group>
    </group>
  );
}

if (!LITE) useGLTF.preload(READER_URL);
