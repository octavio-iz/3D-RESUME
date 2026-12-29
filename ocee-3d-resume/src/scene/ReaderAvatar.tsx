import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import type { V3 } from "./palette";
import { LITE } from "../lite";
import { Book, PAGE_EVERY, PAGE_RELEASE, pageClock, type BookGrip } from "./Reader";
import { surfaceAll, tagAvatarSurfaces } from "./surface";
import { useCompiledBeforeShow } from "./WarmUp";
import { refreshSunShadow } from "./sunShadow";
import { addInkHulls } from "./Primitives";
import { boundPose } from "./posedBounds";
import { bend, dup, FINGERS, makeRig, midJoint, modelPos, orient, resetRig, startPose, V, v } from "./avatarRig";

// The reader on the mango-tree bench, from Ocee's avatar file (compressed to
// reader.glb), posed in code: sitting, the book in both hands, head bowed
// over it. Local origin = the bench seat centre at ground level (seat top at
// y≈0.46); she faces +z. House/Environment fall back to the code-built
// reader if the file can't load.
const READER_URL: string = import.meta.env.VITE_READER_GLB || "./reader.glb";
const SEAT = 0.46;
// where the book sits (its centre; Book() draws it at [0, 0.77, 0.34])
const BOOK: V3 = [0, 0.8, 0.31];
const BOOK_QUAT = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.98, Math.PI, 0));
// finger curl tables [j1, j2, j3] for [Index, Middle, Ring, Pinky]
const REST_CURL = [
  [0.34, 0.44, 0.25],
  [0.44, 0.54, 0.34],
  [0.52, 0.62, 0.40],
  [0.58, 0.68, 0.45],
] as const;
const PINCH_CURL = [
  [0.68, 0.88, 0.42],
  [1.04, 1.24, 0.88],
  [1.12, 1.26, 0.90],
  [1.18, 1.28, 0.92],
] as const;
const OPEN_CURL = [
  [0.35, 0.46, 0.26],
  [0.68, 0.84, 0.52],
  [0.78, 0.94, 0.60],
  [0.86, 1.00, 0.66],
] as const;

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
  const b = rig.bones;
  // a wide, flat-brimmed desert hat in a pale straw colour (Dec 21, Ocee's
  // ask), pinned to her head bone so it moves with her nod. Built in model
  // space at rest (head top ≈ y 1.73) and handed to the bone with attach(),
  // which keeps where it sits. The brim tips up at the front so her face
  // stays clear while she reads.
  useMemo(() => {
    if (b.Head.getObjectByName("readerHat")) return;
    const straw = new THREE.MeshStandardMaterial({ color: "#efe2c4", roughness: 0.9 });
    const band = new THREE.MeshStandardMaterial({ color: "#c98f5a", roughness: 0.8 });
    const hat = new THREE.Group();
    hat.name = "readerHat";
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.008, 40), straw);
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.1, 0.085, 32), straw);
    crown.position.y = 0.045;
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.088, 0.012, 32), straw);
    top.position.y = 0.092;
    const ribbon = new THREE.Mesh(new THREE.CylinderGeometry(0.101, 0.101, 0.02, 32), band);
    ribbon.position.y = 0.014;
    // a few strands lie a couple of millimetres outside the crown: the hat is
    // drawn just in front of them, so none show through it
    for (const m of [straw, band]) {
      m.polygonOffset = true;
      m.polygonOffsetFactor = 0;
      m.polygonOffsetUnits = -400;
    }
    for (const m of [brim, crown, top, ribbon]) {
      m.castShadow = true;
      hat.add(m);
    }
    const head = rig.restPos.get(b.Head)!;
    hat.position.set(0, head.y + 0.113, head.z + 0.004); // same hat, down on her hairline (Ocee, Dec 24)
    hat.rotation.x = -0.22; // front of the brim lifted
    scene.add(hat);
    scene.updateMatrixWorld(true);
    b.Head.attach(hat);
    surfaceAll(hat, LITE); // the scene's own passes may be over before this file arrives
    if (LITE) addInkHulls(hat);
  }, [rig, b, scene]);
  // stay on the stand-in until this model's shaders are compiled
  useCompiledBeforeShow(scene);
  // phones: the stand-in is gone, so draw the shadows again with this model
  useEffect(() => refreshSunShadow(), []);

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
    bend(rig, b.Head, v(1, 0, 0), 0.22 + Math.sin(t * 0.7) * 0.03);
    b.Head.quaternion.multiply(yaw.q.setFromAxisAngle(yaw.axis, Math.sin(t * 0.23) * 0.08));
  };

  // Her book hold, and (right hand, sd −1) the page turn: w 0 = holding the
  // book's outer edge (four fingers behind the back cover, thumb resting on
  // the front margin), w 1 = thumb on the front and index behind the lower
  // corner pinching the turning page as it lifts, with the other fingers
  // tucked clear outside the edge.
  const grip = useMemo<BookGrip>(() => ({ pinch: null, angle: 0.12 }), []);
  // origin of Book's page group in model space, matching Book()'s transform
  const bookOrigin = useMemo(
    () => V(BOOK[0], BOOK[1], BOOK[2]).add(V(0, 0, 0.0035).applyQuaternion(BOOK_QUAT)).sub(offset),
    [offset],
  );
  // wrist shift that locks the thumb–index pinch midpoint onto the page corner
  const nudge = useMemo(() => V(0, 0, 0), []);
  const tips = useMemo(() => ({
    thumb: b.RightHandThumb3.getObjectByName("RightHandThumb4") ?? b.RightHandThumb3,
    index: b.RightHandIndex3.getObjectByName("RightHandIndex4") ?? b.RightHandIndex3,
  }), [b]);

  const pinchTargetBook = () => {
    const a = grip.angle;
    const eOut = v(Math.cos(a), 0, Math.sin(a));
    const eNrm = v(-Math.sin(a), 0, Math.cos(a));
    const lowLift = 1 - THREE.MathUtils.smoothstep(a, 0.25, 0.95);
    return dup(grip.pinch!.position)
      .addScaledVector(eOut, 0.004 + 0.011 * lowLift)
      .addScaledVector(eNrm, 0.007 * lowLift);
  };

  const arm = (sd: number, w: number, arcX = 0, arcZ = 0, openAmt = 0) => {
    const side = sd > 0 ? "Left" : "Right";
    const bx = -sd; // +1 right half of book (+x in book space), −1 left half
    // resting hold in book space: wrist just outside the cover edge, fingers
    // angled cleanly behind the back cover (−z), thumb side up and front
    const Tb = v(bx * 0.188, -0.075, -0.008);
    const Fb = v(-bx * 0.24, 0.58, -0.78).normalize();
    const Ub = v(-bx * 0.14, 0.74, 0.66).normalize();
    const fUpB = v(-bx * 0.22, 0.70, 0.68).normalize();

    if (w > 0 && grip.pinch) {
      const Pbook = pinchTargetBook();
      const a = grip.angle;
      // follow the rising page smoothly, damped near vertical so wrist stays relaxed
      const ha = Math.min(a, 0.6) * 0.82 + 0.18 * a;
      const hOut = v(Math.cos(ha), 0, Math.sin(ha));
      const hNrm = v(-Math.sin(ha), 0, Math.cos(ha));
      const eUp = v(0, 1, 0);
      // palm faces front-inward toward the corner so thumb pads the front face,
      // index opposes behind the corner, and knuckles/other fingers stay outside
      const pF = dup(hOut).multiplyScalar(-0.42).addScaledVector(eUp, 0.68).addScaledVector(hNrm, -0.4).normalize();
      const palmN = dup(hNrm).multiplyScalar(0.68).addScaledVector(hOut, -0.7).addScaledVector(eUp, -0.18).normalize();
      const pU = v(0, 0, 0).crossVectors(pF, palmN).normalize();
      const pT = dup(Pbook).addScaledVector(pF, -0.105).addScaledVector(palmN, -0.05).addScaledVector(pU, -0.03);
      Tb.lerp(pT, w);
      Fb.lerp(pF, w).normalize();
      Ub.lerp(pU, w).normalize();
      fUpB.lerp(pU, w).normalize();
    }

    // on reach and return, swing outside the right cover edge (+x) and above
    // the pages (+z) so no finger clips the turning page or the right stack
    if (arcX > 0 || arcZ > 0) {
      Tb.x += 0.082 * arcX;
      Tb.y += -0.01 * arcZ;
      Tb.z += 0.048 * arcZ;
      Fb.add(v(0.08 * arcX, 0.1 * arcZ, 0.28 * arcZ)).normalize();
    }

    const T = dup(Tb).applyQuaternion(BOOK_QUAT).add(bookOrigin);
    if (w > 0) T.addScaledVector(nudge, w);
    const F = dup(Fb).applyQuaternion(BOOK_QUAT).normalize();
    const U = dup(Ub).applyQuaternion(BOOK_QUAT).normalize();
    const foreUp = dup(fUpB).applyQuaternion(BOOK_QUAT).normalize();

    const S = modelPos(rig, b[side + "Arm"]);
    // never past arm's length
    const reach = (len.upper + len.fore) * 0.97;
    const d = dup(T).sub(S);
    if (d.length() > reach) T.copy(S).addScaledVector(d.normalize(), reach);
    const E = midJoint(S, T, len.upper, len.fore, v(sd * 0.7, -1, -0.2));
    const f0 = v(sd, 0, 0), u0 = v(0, 0, 1);
    orient(rig, b[side + "Arm"], f0, u0, dup(E).sub(S), v(-sd * 0.3, 0, 1));
    const fore = dup(T).sub(modelPos(rig, b[side + "ForeArm"])).normalize();
    orient(rig, b[side + "ForeArm"], f0, u0, fore, foreUp);
    // keep the wrist bend natural
    const maxBend = 0.85;
    const ang = fore.angleTo(F);
    if (ang > maxBend) {
      const axis = v(0, 0, 0).crossVectors(fore, F).normalize();
      F.copy(fore).applyAxisAngle(axis, maxBend);
    }
    orient(rig, b[side + "Hand"], f0, u0, F, U);

    // fingers: gentle curve behind the cover at rest; index meets thumb in a
    // pad-to-pad pinch while middle, ring and pinky tuck softly out of the way
    const curl = v(0, 0, -sd);
    FINGERS.forEach((f, fi) => {
      for (let j = 1; j <= 3; j++) {
        const base = REST_CURL[fi][j - 1] * (1 - w) + PINCH_CURL[fi][j - 1] * w;
        const val = base * (1 - openAmt) + OPEN_CURL[fi][j - 1] * openAmt;
        bend(rig, b[`${side}Hand${f}${j}`], curl, val);
      }
    });
    // thumb opposes the index pad cleanly on the front face of the corner
    const ta1 = v(0, sd, 0);
    const ta2 = v(0, sd * 0.6, -sd * 0.8).normalize();
    const t1 = (0.28 * (1 - w) + 0.5 * w) * (1 - openAmt) + 0.22 * openAmt;
    const t2 = (0.12 * (1 - w) + 0.35 * w) * (1 - openAmt) + 0.14 * openAmt;
    const t3 = (0.08 * (1 - w) + 0.25 * w) * (1 - openAmt) + 0.08 * openAmt;
    bend(rig, b[`${side}HandThumb1`], ta1, t1);
    bend(rig, b[`${side}HandThumb2`], ta2, t2);
    bend(rig, b[`${side}HandThumb3`], ta2, t3);
  };

  const touchPage = () => {
    if (!grip.pinch) return;
    nudge.set(0, 0, 0);
    const Pmod = pinchTargetBook().applyQuaternion(BOOK_QUAT).add(bookOrigin);
    for (let i = 0; i < 3; i++) {
      arm(-1, 1);
      const mid = modelPos(rig, tips.thumb).add(modelPos(rig, tips.index)).multiplyScalar(0.5);
      nudge.add(dup(Pmod).sub(mid)).clampLength(0, 0.14);
    }
  };

  const lastW = useRef(0);
  const turnPhase = (t: number) => {
    const c = pageClock(t);
    const ss = THREE.MathUtils.smoothstep;
    let w = 0, arcX = 0, arcZ = 0, openAmt = 0;
    if (c >= PAGE_EVERY - 1.0) {
      w = ss(c, PAGE_EVERY - 1.0, PAGE_EVERY - 0.25);
      if (c < PAGE_EVERY - 0.25) {
        const u = (c - (PAGE_EVERY - 1.0)) / 0.75;
        // slide fingers out past the cover edge early before lifting to the corner
        arcX = Math.sin(Math.PI * Math.pow(u, 0.55)) * 0.75;
        arcZ = Math.sin(Math.PI * Math.pow(u, 0.85)) * 0.35;
        openAmt = Math.sin(Math.PI * u) * 0.65;
      }
    } else if (c < PAGE_RELEASE) {
      w = 1;
    } else if (c < PAGE_RELEASE + 1.0) {
      w = 1 - ss(c, PAGE_RELEASE, PAGE_RELEASE + 1.0);
      const u = (c - PAGE_RELEASE) / 1.0;
      // release cleanly, arc out past the right cover edge, lower behind it, then tuck in
      arcX = Math.sin(Math.PI * Math.pow(u, 1.65)) * 1.0;
      arcZ = Math.sin(Math.PI * Math.pow(u, 0.62)) * 0.65;
      openAmt = Math.sin(Math.PI * u) * 0.75;
    }
    return { w, arcX, arcZ, openAmt };
  };

  useFrame((st) => {
    const t = st.clock.elapsedTime;
    startPose();
    if (posed.current) {
      moveHead(t);
      const { w, arcX, arcZ, openAmt } = turnPhase(t);
      if (w > 0) touchPage();
      if (w > 0 || lastW.current > 0) arm(-1, w, arcX, arcZ, openAmt);
      lastW.current = w;
      return;
    }
    posed.current = true;
    resetRig(rig);
    // leaning back against the bench, relaxed, head tipped down to the book
    bend(rig, b.Spine, v(1, 0, 0), -0.34);
    bend(rig, b.Spine1, v(1, 0, 0), -0.08);
    bend(rig, b.Spine2, v(1, 0, 0), 0.04);
    bend(rig, b.Neck, v(1, 0, 0), 0.44);
    moveHead(t);

    for (const sd of [1, -1]) {
      const side = sd > 0 ? "Left" : "Right";
      // legs: thighs forward along the seat, shins down, feet on the ground
      const hip = modelPos(rig, b[side + "UpLeg"]);
      const ankle = v(hip.x + sd * 0.02, len.ankle - offset.y, hip.z + len.thigh * 1.0);
      const knee = midJoint(hip, ankle, len.thigh, len.shin, v(0, 1, 1));
      const down = v(0, -1, 0), front = v(0, 0, 1);
      orient(rig, b[side + "UpLeg"], down, front, dup(knee).sub(hip), v(0, 1, 0));
      orient(rig, b[side + "Leg"], down, front, dup(ankle).sub(modelPos(rig, b[side + "Leg"])), v(0, 0, 1));

      arm(sd, 0);
    }
    boundPose(scene);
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
