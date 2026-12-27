import { useEffect, useRef } from "react";
import { useThree } from "@react-three/fiber";
import {
  EffectComposer,
  SSAO,
  Bloom,
} from "@react-three/postprocessing";
import { BlendFunction, type EffectComposer as Composer } from "postprocessing";
import { light } from "./daylight";
import { LigneClaire } from "./LigneClaire";
import { FinishPass } from "./FinishPass";

// Desktop-only finishing pass: ambient occlusion (soft shading where things
// meet), the ink lines, a gentle bloom on the neon and string lights, then the
// finishing touches (see FinishPass). No lens blur: every line stays sharp,
// like a printed page.
export default function Effects() {
  const { size, viewport } = useThree();
  // The composer only resizes itself when the window does. When a slow
  // machine drops to 1x pixels (see SceneCanvas) it kept drawing at the old
  // size, so nothing got faster, and the contact shading, out of step with
  // the canvas, drew a blocky dark band across the sand.
  const composer = useRef<Composer>(null);
  useEffect(() => {
    const c = composer.current;
    if (!c) return;
    // Only the scene itself needs smoothed (4x) edges. The effects after it
    // paint flat rectangles, and smoothing those too cost more than all the
    // effects together.
    if (c.outputBuffer.samples) {
      c.outputBuffer.samples = 0;
      c.outputBuffer.dispose();
    }
    c.setSize(size.width, size.height);
  }, [viewport.dpr, size]);
  return (
    <EffectComposer ref={composer} multisampling={4} enableNormalPass>
      <SSAO
        blendFunction={BlendFunction.MULTIPLY}
        samples={24}
        rings={5}
        radius={0.06}
        intensity={2.4}
        luminanceInfluence={0.65}
        depthAwareUpsampling
        // computed at half resolution and upsampled along depth edges: about
        // a quarter of the cost, and the soft contact shading looks the same
        resolutionScale={0.5}
        bias={0.04}
        worldDistanceThreshold={30}
        worldDistanceFalloff={8}
        worldProximityThreshold={0.6}
        worldProximityFalloff={0.3}
        color={"#2c2463" as never}
      />
      {/* Moebius ink lines */}
      <LigneClaire />
      <Bloom luminanceThreshold={light.bloomFrom} luminanceSmoothing={light.bloomSoft} intensity={light.bloom} mipmapBlur />
      <FinishPass />
    </EffectComposer>
  );
}
