import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { reducedMotion, scrollState } from "../scroll";
import { STOP_COUNT } from "./stops";
import { light } from "./daylight";

// While the camera travels between stops, a warm shaft of sunlight sweeps
// across the scene and its colour drifts (gold → peach → pink → aqua), so
// surfaces like Ocee's polo pick up a passing tint, then it fades out once
// the camera settles. The murals ignore it (see surface.ts), which relies on
// this staying the last directional light in Scene.tsx.
const HUES = ["#ffd27a", "#ffb48a", "#ff9ec4", "#9fe7ff", "#ffe39a", "#ffc0a0", "#b8f0ff"];
const still = reducedMotion(); // no passing light then
const ca = new THREE.Color(), cb = new THREE.Color();
export function SunSweep() {
  const light = useRef<THREE.DirectionalLight>(null);
  const glow = useRef(0);
  useFrame((st, dt) => {
    const l = light.current;
    if (!l) return;
    const p = scrollState.progress * (STOP_COUNT - 1);
    const i = Math.min(Math.floor(p), STOP_COUNT - 2);
    const f = p - i;
    const between = Math.sin(Math.PI * f);
    glow.current += (between - glow.current) * Math.min(1, dt * 6);
    l.intensity = still ? 0 : glow.current * 2.4 * light.sweep;
    // stays "on" at zero intensity: switching it off and on would change the
    // scene's light count, and every material would recompile its shader the
    // first time the camera moves (a long freeze on phones)
    ca.set(HUES[i % HUES.length]);
    cb.set(HUES[(i + 1) % HUES.length]);
    l.color.copy(ca).lerp(cb, f);
    // the shaft swings across overhead as you travel
    const cam = st.camera.position;
    l.position.set(cam.x + Math.cos(f * Math.PI) * 8, cam.y + 10, cam.z - 4 + Math.sin(f * Math.PI) * 3);
    l.target.position.set(cam.x, 0, cam.z - 8);
    l.target.updateMatrixWorld();
  });
  return <directionalLight ref={light} intensity={0} />;
}
