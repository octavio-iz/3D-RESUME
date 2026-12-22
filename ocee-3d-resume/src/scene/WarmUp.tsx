import { useEffect, useRef } from "react";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { LITE } from "../lite";
import { surfaceAll } from "./surface";

// Starts compiling every shader under `root` as it will really be drawn, and
// resolves when they're ready.
// - Pieces already merged into a batch (on layer 31, never drawn) are left out.
// - Desktop draws through the effects, into an offscreen picture with its own
//   colour format, and that changes the shaders. Compiled for the page instead,
//   none of them were used, and the real ones were compiled during the first
//   frame.
let offscreen: THREE.WebGLRenderTarget | null = null;
function compileDrawn(gl: THREE.WebGLRenderer, root: THREE.Object3D, camera: THREE.Camera, scene: THREE.Scene) {
  const drawn: THREE.Object3D[] = [];
  root.traverse((o) => o.layers.test(camera.layers) && drawn.push(o));
  const list = new THREE.Group();
  list.traverse = (cb) => drawn.forEach(cb);
  const before = gl.getRenderTarget();
  if (!LITE) gl.setRenderTarget((offscreen ??= new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType })));
  const ready = gl.compileAsync(list, camera, scene);
  gl.setRenderTarget(before);
  return ready;
}

// Compiles every shader in the scene while the poster still covers it, so
// the first visit to each stop doesn't stall on a compile. Off-screen pieces
// (studio, roof, garden, the 2CV) would otherwise compile only when the
// camera first turns to them. Uses the browser's parallel compile where it
// has one, so the page stays responsive meanwhile. Reveals the scene when
// done, or after `maxMs` at the latest.
export function WarmUp({ onDone, lite, maxMs = 4000 }: { onDone: () => void; lite: boolean; maxMs?: number }) {
  const { gl, scene, camera } = useThree();
  const cb = useRef(onDone);
  cb.current = onDone;
  useEffect(() => {
    let finished = false;
    const done = () => {
      if (finished) return;
      finished = true;
      cb.current();
    };
    const cap = window.setTimeout(done, maxMs);
    // after StaticBatch has merged (it runs on a 0 ms timer) so the merged
    // materials are the ones compiled
    const start = window.setTimeout(() => {
      surfaceAll(scene, lite);
      compileDrawn(gl, scene, camera, scene).then(done, done);
    }, 30);
    return () => {
      window.clearTimeout(cap);
      window.clearTimeout(start);
    };
  }, [gl, scene, camera, lite, maxMs]);
  return null;
}

// For pieces that mount later (the avatar models): suspends until the
// model's shaders are compiled against the live scene's lights, so the
// stand-in (the Suspense fallback) stays up meanwhile and the model's first
// appearance doesn't freeze the page. Gives up waiting after `maxMs`.
const compiled = new WeakMap<THREE.Object3D, { done: boolean; promise: Promise<void> }>();
export function useCompiledBeforeShow(root: THREE.Object3D, maxMs = 2000) {
  const { gl, scene, camera } = useThree();
  let entry = compiled.get(root);
  if (!entry) {
    const e = { done: false, promise: Promise.resolve() };
    e.promise = Promise.race([
      compileDrawn(gl, root, camera, scene).then(() => undefined, () => undefined),
      new Promise<void>((r) => window.setTimeout(r, maxMs)),
    ]).then(() => {
      e.done = true;
    });
    compiled.set(root, (entry = e));
  }
  if (!entry.done) throw entry.promise;
}
