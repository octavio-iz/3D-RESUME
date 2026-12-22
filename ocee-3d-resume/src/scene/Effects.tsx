import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import {
  EffectComposer,
  SSAO,
  Bloom,
  Vignette,
  DepthOfField,
  ChromaticAberration,
} from "@react-three/postprocessing";
import { BlendFunction, type DepthOfFieldEffect, type EffectComposer as Composer } from "postprocessing";
import { cameraFocus } from "./CameraRig";
import { LigneClaire } from "./LigneClaire";
import { PaletteLut } from "./PaletteLut";

const CA_OFFSET = new THREE.Vector2(0.0005, 0.0005);

// Desktop-only finishing pass: ambient occlusion (soft shading where things
// meet), rack focus on whatever the camera looks at, a gentle bloom on the
// neon and string lights, a hair of lens fringe at the edges, and a vignette.
export default function Effects() {
  const dof = useRef<DepthOfFieldEffect>(null);
  // Auto-focus: the effect measures the distance to this point every frame
  // (in metres, as this postprocessing version expects).
  useEffect(() => {
    if (dof.current) dof.current.target = cameraFocus;
  }, []);
  // Deeper zone of sharpness on far views, so the whole house stays crisp.
  const { camera, size, viewport } = useThree();
  // The composer only resizes itself when the window does. When a slow
  // machine drops to 1x pixels (see SceneCanvas) it kept drawing at the old
  // size, so nothing got faster, and the contact shading, out of step with
  // the canvas, drew a blocky dark band across the sand.
  const composer = useRef<Composer>(null);
  useEffect(() => {
    composer.current?.setSize(size.width, size.height);
  }, [viewport.dpr, size]);
  useFrame(() => {
    if (!dof.current) return;
    dof.current.cocMaterial.focusRange = Math.max(4, camera.position.distanceTo(cameraFocus) * 0.4);
  });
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
      {/* Moebius ink lines, before depth of field so far lines soften with the focus */}
      <LigneClaire strength={0.7} />
      <DepthOfField ref={dof} focusRange={4} bokehScale={1.76} height={480} />
      <Bloom luminanceThreshold={0.85} luminanceSmoothing={0.25} intensity={0.52} mipmapBlur />
      <ChromaticAberration
        blendFunction={BlendFunction.NORMAL}
        offset={CA_OFFSET}
        radialModulation
        modulationOffset={0.45}
      />
      <PaletteLut strength={0.85} />
      <Vignette offset={0.22} darkness={0.42} />
    </EffectComposer>
  );
}
