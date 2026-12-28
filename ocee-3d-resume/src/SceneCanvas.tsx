import { memo, useEffect, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { PerformanceMonitor } from "@react-three/drei";
import * as THREE from "three";
import Scene from "./Scene";
import { onScrollMove, reducedMotion, popup, scrollState } from "./scroll";
import { carShadow } from "./scene/Citroen2CV";
import { WarmUp } from "./scene/WarmUp";
import { refreshSunShadow, takeSunShadow } from "./scene/sunShadow";
import { markDrawn } from "./scene/drawn";

import { light } from "./scene/daylight";
import { LITE } from "./lite";
export { LITE };

// visitors whose system asks for reduced motion: no frames unless they scroll
const still = reducedMotion();

// Loaded lazily (its own chunk with three.js), so the page text shows right away.
const SceneCanvas = memo(function SceneCanvas({ onReady }: { onReady: () => void }) {
  // No frames until the pieces are merged and the shaders are ready: the still
  // of the opening view covers them, and drawing 2,400 separate pieces once was a good part of the wait.
  const [live, setLive] = useState(false);
  const [dpr, setDpr] = useState<number | [number, number]>(LITE ? [1, 1.25] : [1, 1.75]);
  return (
    <Canvas
      eventSource={document.getElementById("root")!}
      eventPrefix="client"
      // "soft" is gone from three.js (it falls back to this one, with a warning)
      shadows="percentage"
      // phones draw at most 30 frames a second (see PhoneClock), which
      // leaves the main thread free for touch and scrolling; desktop runs at
      // full rate while things move and rests at half rate (DesktopClock)
      frameloop={live ? "demand" : "never"}
      dpr={dpr}
      gl={{ toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: light.exposure, antialias: LITE }}
      // near/far kept tight (sky dome is 90 m) so the depth buffer has the
      // precision to stop close surfaces and the AO pass from shimmering
      camera={{ position: [-11.3, 3.1, 10.9], fov: 50, near: 0.2, far: 220 }}
      onCreated={(state) => {
        const { gl } = state;
        // dev builds (or ?stats): lets the browser console read draw calls and frame stats
        if (import.meta.env.DEV || location.search.includes("stats")) (window as unknown as { __r3f: typeof state }).__r3f = state;
        // reduced motion: the clock everything sways, flies and swims by stands still
        if (still) {
          const tick = state.clock.getDelta.bind(state.clock);
          state.clock.getDelta = () => {
            const dt = tick();
            state.clock.elapsedTime = 2.5; // the moment the opening stills show
            return dt;
          };
        }
        // iOS can drop the GL context when the tab is backgrounded: let it restore
        gl.domElement.addEventListener("webglcontextlost", (e) => e.preventDefault(), false);
        // ...and once it's back, redraw (shadows included)
        gl.domElement.addEventListener("webglcontextrestored", () => {
          gl.shadowMap.needsUpdate = true;
          refreshSunShadow();
        });
      }}
    >
      {/* any device that can't hold the frame rate drops to 1x pixels */}
      <PerformanceMonitor onDecline={() => setDpr(1)} />
      {live && (LITE ? <PhoneClock /> : <DesktopClock />)}
      <Scene lite={LITE} />
      {live && <FirstFrames onDrawn={onReady} />}
      {/* starts drawing once every shader is compiled (or after 4 s) */}
      <WarmUp
        onDone={() => {
          refreshSunShadow();
          setLive(true);
        }}
        lite={LITE}
      />
    </Canvas>
  );
});
export default SceneCanvas;

// Nothing to draw: the Projects sheet covers the screen, or a project page is
// open in its pop-up.
const resting = () => popup.open || (scrollState.occluded && !carShadow.live);

// Fades the scene in once the first two frames are on screen.
function FirstFrames({ onDrawn }: { onDrawn: () => void }) {
  const { invalidate } = useThree();
  const cb = useRef(onDrawn);
  const drawn = useRef(0);
  useEffect(() => invalidate(), [invalidate]);
  useFrame(() => {
    const need = LITE ? 1 : 2;
    if (++drawn.current < need) invalidate();
    else if (drawn.current === need)
      requestAnimationFrame(() => {
        cb.current();
        markDrawn();
      });
  });
  return null;
}

// Desktop: every display frame while the visitor scrolls or moves the mouse (and on the kiosk
// or while the 2CV is driving), but once the page has been still for 2 s elsewhere, every other
// frame. When the opaque Projects sheet completely covers the screen, rendering pauses altogether
// so reading and image decoding don't compete with WebGL.
function DesktopClock() {
  const { invalidate, gl } = useThree();
  const busy = useRef(true);
  // the sun and the house never move: redraw the shadows on every fourth
  // frame, and on every frame only while the car drives by
  const frame = useRef(0);
  useEffect(() => {
    gl.shadowMap.autoUpdate = false;
    gl.shadowMap.needsUpdate = true;
    return () => {
      gl.shadowMap.autoUpdate = true;
    };
  }, [gl]);
  useFrame(() => {
    if (carShadow.live || frame.current++ % 4 === 0) gl.shadowMap.needsUpdate = true;
  });
  // while busy, each frame asks for the next one: full display rate
  useFrame(() => {
    if (busy.current && !resting()) invalidate();
  });
  useEffect(() => {
    let raf = 0;
    let movedAt = performance.now();
    const moved = () => {
      if (resting()) return;
      movedAt = performance.now();
      if (!busy.current) {
        busy.current = true;
        invalidate();
      }
    };
    const offScroll = onScrollMove(moved);
    // the camera follows the mouse a little, so pointer moves count as motion
    const wake = still ? "pointerdown" : "pointermove"; // reduced motion: the camera ignores the mouse
    window.addEventListener(wake, moved, { passive: true });
    const tick = (t: number) => {
      raf = requestAnimationFrame(tick);
      if (document.hidden || resting()) {
        busy.current = false;
        return;
      }
      const scrolling = t - movedAt < 2000;
      busy.current = scrolling || (!still && (scrollState.activeIndex === 1 || carShadow.live));
      // reduced motion: draw only while the visitor scrolls
      if (still && !busy.current) return;
      // at rest, asking from outside the render loop on every display frame
      // lands a render every other frame: half rate
      if (!busy.current) invalidate();
    };
    raf = requestAnimationFrame(tick);
    invalidate();
    return () => {
      offScroll();
      window.removeEventListener(wake, moved);
      cancelAnimationFrame(raf);
    };
  }, [invalidate]);
  return null;
}

// Phones: a frame every ~33 ms instead of every vsync, and the sun's shadow
// map drawn only when something new appears (scene/sunShadow.ts).
// Once the page has been still for 2 s, stops without much motion drop to
// ~15 frames a second, which saves battery and heat;
// the kiosk (wave) and active 2CV drive keep 30, and reading inside the
// opaque Projects sheet pauses WebGL completely.
function PhoneClock() {
  const { invalidate, gl } = useThree();
  useEffect(() => {
    gl.shadowMap.autoUpdate = false;
    gl.shadowMap.needsUpdate = true;
    let raf = 0;
    let last = 0;
    let movedAt = performance.now();
    const off = onScrollMove(() => {
      movedAt = performance.now();
    });
    const tick = (t: number) => {
      raf = requestAnimationFrame(tick);
      if (document.hidden || resting()) return;
      const scrolling = t - movedAt < 2000;
      // reduced motion: no frames unless the visitor is scrolling
      if (still && !scrolling) return;
      const busy = scrolling || scrollState.activeIndex === 1 || carShadow.live;
      if (t - last < (busy ? 32 : 64)) return;
      last = t;
      // never while the car drives by, or its shadow would stay on the road
      if (!carShadow.live && takeSunShadow()) gl.shadowMap.needsUpdate = true;
      invalidate();
    };
    raf = requestAnimationFrame(tick);
    return () => {
      off();
      cancelAnimationFrame(raf);
      gl.shadowMap.autoUpdate = true;
    };
  }, [gl, invalidate]);
  return null;
}
