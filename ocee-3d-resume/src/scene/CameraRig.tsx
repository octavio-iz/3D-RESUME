import { useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { reducedMotion, scrollState } from "../scroll";

const target = new THREE.Vector3();
const targetLook = new THREE.Vector3();
const portraitLook = new THREE.Vector3();
const portraitPos = new THREE.Vector3();
import { STOPS, smooth, stops } from "./stops";

// Where the camera is looking right now; the depth-of-field pass focuses here.
export const cameraTarget = new THREE.Vector3(...STOPS[0].look);
// What the depth-of-field pass keeps sharp.
export const cameraFocus = new THREE.Vector3(...STOPS[0].look);
const targetFocus = new THREE.Vector3();

export function CameraRig() {
  const { camera, pointer, size } = useThree();
  const framed = useRef("");
  const placed = useRef(false);
  const still = useMemo(reducedMotion, []);
  const rest = useRef(0); // 0 on the move, 1 once settled at a stop
  const lastP = useRef(0);

  useFrame((st, dt) => {
    const at = THREE.MathUtils.clamp(scrollState.progress, 0, 1) * (stops.length - 1);
    // reduced motion: the camera cuts from stop to stop, never in between
    const p = still ? Math.round(at) : at;
    const i = Math.min(Math.floor(p), stops.length - 2);
    const t = smooth(p - i);
    target.lerpVectors(stops[i].pos, stops[i + 1].pos, t);
    targetLook.lerpVectors(stops[i].look, stops[i + 1].look, t);
    // Portrait screens: widen the lens, step back a little, and shift the
    // picture up so the props sit above the cards at the bottom.
    const f = THREE.MathUtils.clamp((1 - size.width / size.height) / 0.54, 0, 1);
    const key = `${size.width}x${size.height}`;
    const o = 0.3 * f;
    // a change of pixel density resets the camera's aspect, which would squeeze
    // the picture sideways, so the framing is put back then too
    const reset = o > 0 && Math.abs((camera as THREE.PerspectiveCamera).aspect - size.width / (size.height * (1 + o))) > 1e-4;
    if (framed.current !== key || reset) {
      framed.current = key;
      const cam = camera as THREE.PerspectiveCamera;
      if (o > 0) cam.setViewOffset(size.width, size.height * (1 + o), 0, size.height * o, size.width, size.height);
      else cam.clearViewOffset();
      cam.updateProjectionMatrix();
    }
    if (f > 0) {
      portraitLook.lerpVectors(stops[i].mlook, stops[i + 1].mlook, t);
      targetLook.lerp(portraitLook, f);
      portraitPos.lerpVectors(stops[i].mpos, stops[i + 1].mpos, t);
      target.lerp(portraitPos, f);
    }
    // some ways curve round the house (see stops.ts); same timing as the straight line
    target.addScaledVector(stops[i].bend, 4 * t * (1 - t));
    if (f > 0) target.sub(targetLook).multiplyScalar(1 + 0.4 * f).add(targetLook);
    // A little parallax from the mouse.
    // (none when the visitor asked for reduced motion: the camera just cuts)
    // Plus a slow drift once the camera has settled at a stop (Ocee, Dec 24):
    // under a degree round what it looks at, near or far. It eases in, and
    // goes as soon as the page scrolls.
    if (!still) {
      const settled = p === lastP.current && Math.abs(p - Math.round(p)) < 0.01;
      lastP.current = p;
      rest.current += ((settled ? 1 : 0) - rest.current) * (1 - Math.exp((settled ? -0.7 : -5) * Math.min(dt, 0.1)));
      const time = st.clock.elapsedTime;
      const sway = target.distanceTo(targetLook) * rest.current;
      target.x += pointer.x * 0.35 + Math.sin(time * 0.4) * 0.012 * sway;
      target.y += pointer.y * 0.2 + Math.sin(time * 0.31) * 0.006 * sway;
    }
    // clamp the frame time so a slow first frame can't make the camera jump
    // the very first frame starts in place, wherever the link points
    const k = still || !placed.current ? 1 : 1 - Math.exp(-4 * Math.min(dt, 0.05));
    placed.current = true;
    const raw = p - i; // 0 at a stop, 1 at the next
    // Lens per stop (wider on portrait screens).
    const cam = camera as THREE.PerspectiveCamera;
    // the lens widens up to 3° mid-move and settles back at each stop
    const fov =
      THREE.MathUtils.lerp(stops[i].fov, stops[i + 1].fov, t) +
      20 * f +
      (still ? 0 : 3 * Math.sin(Math.PI * raw));
    if (Math.abs(cam.fov - fov) > 0.01) {
      cam.fov = THREE.MathUtils.lerp(cam.fov, fov, k);
      cam.updateProjectionMatrix();
    }
    camera.position.lerp(target, k);
    cameraTarget.lerp(targetLook, k);
    camera.lookAt(cameraTarget);
    // bank gently into the turn (about 2°), level at each stop
    if (!still) camera.rotateZ(Math.sin(Math.PI * raw) * 0.035 * (stops[i + 1].pos.x > stops[i].pos.x ? -1 : 1));
    targetFocus.lerpVectors(stops[i].focus, stops[i + 1].focus, t);
    cameraFocus.lerp(targetFocus, k);
  });
  return null;
}
