import { Citroen2CV } from "./scene/Citroen2CV";
import { Spoonbill } from "./scene/Spoonbill";
import { SunSweep } from "./scene/SunSweep";
import { useFrame, useThree } from "@react-three/fiber";
import { lazy, memo, Suspense, useEffect } from "react";
import { surfaceAll, surfTime } from "./scene/surface";
// Composition root for the 3D scene. The pieces live in ./scene/.
import { ContactShadows } from "@react-three/drei";
import { SkyLight } from "./scene/SkyLight";
const Effects = lazy(() => import("./scene/Effects"));
import { CameraRig } from "./scene/CameraRig";
import {
  Bike,
  BikeRack,
  Bins,
  RainCatcher,
  CommunityGarden,
  MangoTree,
  Palms,
  Street,
  SunsetSky,
  Swamp,
} from "./scene/Environment";
import {
  Battery,
  Facade,
  Mural, EvergladesMural,
  RefillStation,
  Roof,
  SolarHeater,
} from "./scene/House";
import { FRONT, H } from "./scene/palette";
import { StaticBatch } from "./scene/StaticBatch";
import { GroundMarks } from "./scene/GroundMarks";
import { Blimp } from "./scene/Blimp";
import { MoebiusBike } from "./scene/MoebiusBike";
import { Chameleon } from "./scene/Chameleon";
import { SUN_POS } from "./scene/Sunflower";
import { light } from "./scene/daylight";
import { NightGlow, NightLamps } from "./scene/NightGlow";

// Gives every material its real-world surface detail (see scene/surface.ts).
// Re-checks for a few seconds so lazily loaded pieces get it too.
function SurfacePatcher({ lite }: { lite: boolean }) {
  const scene = useThree((s) => s.scene);
  // patch once on mount, then a few times as late pieces (lazy chunks,
  // merged batches) appear, instead of polling every 20 frames for 10 s
  useEffect(() => {
    surfaceAll(scene, lite);
    const ids = [300, 1200, 3500, 8000].map((ms) => window.setTimeout(() => surfaceAll(scene, lite), ms));
    return () => ids.forEach((id) => window.clearTimeout(id));
  }, [scene, lite]);
  useFrame((st) => {
    surfTime.value = st.clock.elapsedTime;
  });
  return null;
}

const Scene = memo(function Scene({ lite = false }: { lite?: boolean }) {
  return (
    <>
      <SurfacePatcher lite={lite} />
      <SunsetSky />
      <fog attach="fog" args={[light.fog, light.fogNear, light.fogFar]} />
      {/* image-based light: sky, horizon, low sun and ground bounce, made in code */}
      <SkyLight size={lite ? 128 : 256} lite={lite} />
      <hemisphereLight args={[...light.sky2, light.hemi]} />
      <directionalLight
        // the sun, or the moon: low and from the front (see daylight.ts);
        // placed 2x back along the same direction so near/far stay tight (6..72 m)
        // instead of the 500 m default, keeping shadow bias from detaching low shadows
        position={[SUN_POS[0] * 2, SUN_POS[1] * 2, SUN_POS[2] * 2]}
        intensity={light.sunPower}
        color={light.sunColor}
        castShadow
        shadow-mapSize={lite ? [1024, 1024] : [2048, 2048]}
        shadow-bias={lite ? -0.0004 : -0.0002}
        shadow-normalBias={lite ? 0.018 : 0.012}
        shadow-radius={2.5}
        // wide enough to take in the outer palms and their shadows (the far
        // left palm in the opening shot used to sit outside it)
        shadow-camera-near={6}
        shadow-camera-far={72}
        shadow-camera-left={-18}
        shadow-camera-right={18}
        shadow-camera-top={18}
        shadow-camera-bottom={-18}
      />
      <directionalLight
        position={[-6, 8, -12]}
        intensity={light.backPower}
        color={light.back}
      />
      {/* no ambient light: the sky light and hemisphere carry the bounce */}
      <CameraRig />
      {/* roseate spoonbill gliding across the far sky (opening view) */}
      <Spoonbill />
      {/* solarpunk airship drifting very slowly far behind the house */}
      <Blimp />
      <SunSweep />
      {light.lamps > 0.01 && <NightGlow />}
      {/* electric Citroën 2CV that drives by on the final (Works) view */}
      <Citroen2CV lane={[0, 0, FRONT + 4.6]} />
      <StaticBatch>
        <Facade lite={lite} />
        <Mural lite={lite} />
        {light.lamps > 0.01 && <NightLamps />}
        <EvergladesMural />
        {/* bike rack in front of the mural, bikes nosed in toward the wall */}
        <BikeRack position={[-4.55, 0, 0]} count={3} gap={1.15} />
        <Bike
          position={[-4.7, 0, -1.72]}
          rotation={Math.PI}
          color="#2ec4b6"
          accent="#fff6ec"
          basket
        />
        <Bike
          position={[-4.7, 0, -0.57]}
          rotation={Math.PI}
          color="#ffd166"
          accent="#ff4f8b"
          lean={0.04}
        />
        {/* the Moebius bike (tall, big front wheel, sun canopy) leans on the
            left end of the mango-tree bench, front wheel toward the street */}
        <group position={[3.12, 0.12, FRONT + 2.3]} rotation={[0, 0, -0.1]}>
          <MoebiusBike position={[0, 0, 0]} rotation={-Math.PI / 2} color="#b388eb" accent="#fff6ec" />
        </group>
        <Roof />
        <Street />
        <MangoTree />
        <Chameleon />
        <CommunityGarden position={[-7.0, 0, -1.3]} />
        <Palms />
        <RainCatcher position={[3.38, 0.12, FRONT + 0.35]} />
        <Bins position={[3.9, 0.12, FRONT + 0.4]} />
        <RefillStation position={[-2.68, 0.91, FRONT + 0.25]} />
        <SolarHeater position={[1.1, H, 1.05]} />
        <Battery position={[0.27, 1.55, FRONT + 0.07]} />
        <Swamp />
        {/* a few Moebius ink squiggles and pebbles on the sand */}
        <GroundMarks />
      </StaticBatch>
      {!lite && (
        <Suspense fallback={null}>
          <Effects />
        </Suspense>
      )}
      {!lite && (
      <ContactShadows
        frames={1}
        position={[0, 0.13, FRONT + 1.5]}
        opacity={0.25}
        scale={14}
        blur={2.5}
        far={4}
      />
      )}
    </>
  );
});
export default Scene;
