import { reducedMotion } from "../scroll";
import { Coontie, Firebush } from "./NativePlants";
import { langState, useLangMap } from "../lang";
import { Suspense, useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { StaticBatch } from "./StaticBatch";
import diplomaUrl from "../assets/diploma-frame.webp";
import poloUrl from "../assets/polo-frame.webp";
import { LITE } from "../lite";
import elNinoUrl from "../assets/el-nino-screen.webp";
import { Ocee } from "./Ocee";
import { OceeAvatar } from "./OceeAvatar";
import { Deferred } from "./Deferred";
import { AvatarErrorBoundary } from "./AvatarErrorBoundary";
import { AmericasMap } from "./MapFlags";
import { MateSet } from "./MateSet";
import { LeaningSleeve, Turntable } from "./Turntable";
import { PottedPlant } from "./PottedPlant";
import { SolarpunkDetails } from "./Solarpunk";
import { KioscoVine } from "./KioscoVine";
import { Pigeon, ProductDisplay, RaisedLetters, useCategoryBand, useNewsstandSign } from "./Newsstand";
import { musicLevel } from "../audio";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { scrollState } from "../scroll";
import {
  Box,
  Instanced,
  cached,
  Tube,
  canvasTexture,
  roundedGeometry,
  type Inst,
} from "./Primitives";
import {
  BACK,
  C,
  D,
  DOOR_H,
  DOOR_L,
  DOOR_R,
  DOOR_X,
  FRONT,
  H,
  type V3,
  W,
} from "./palette";
import { STOP_COUNT } from "./stops";
import { drawDecoMural } from "./DecoMural";
import { light } from "./daylight";
import { drawEvergladesMural } from "./EvergladesMural";
import { DecoFanlight, StainedGlass, WindowNook } from "./StainedGlass";

// the neon round the sign; it shines after dark
const NEON = new THREE.Color("#7df9ff").multiplyScalar(light.glow);

// Folded tees on one kiosco shelf: one instanced draw call per shelf.
const TEE_COLORS = [
  "#ff4f8b",
  "#ffd166",
  "#2ec4b6",
  "#b388eb",
  "#ff9f68",
  "#ffffff",
  "#3ddc97",
];
function TeeStacks({ row, y, z = 0.06 }: { row: number; y: number; z?: number }) {
  const items = useMemo(() => {
    const out: Inst[] = [];
    for (let i = 0; i < 6; i++)
      for (let k = 0; k < 2 + ((i + row) % 3); k++)
        out.push({
          p: [-0.88 + i * 0.35, y + k * 0.065, z],
          s: 1,
          c: TEE_COLORS[(i * 3 + row + k * 2) % 7],
        });
    return out;
  }, [row, y, z]);
  return (
    <Instanced geometry={roundedGeometry([0.28, 0.06, 0.12])} items={items} />
  );
}

// Weathered stucco: base colour with soft patches where paint has faded.
export function useStucco() {
  return useMemo(() => {
    const tex = canvasTexture(512, 512, (g) => {
      g.fillStyle = C.stucco;
      g.fillRect(0, 0, 512, 512);
      let seed = 7;
      const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      for (let i = 0; i < 70; i++) {
        const x = rnd() * 512,
          y = rnd() * 512,
          r = 10 + rnd() * 60;
        const grad = g.createRadialGradient(x, y, 0, x, y, r);
        const tone = rnd() > 0.5 ? "255,250,245" : "230,120,150";
        grad.addColorStop(0, `rgba(${tone},${0.12 + rnd() * 0.18})`);
        grad.addColorStop(1, `rgba(${tone},0)`);
        g.fillStyle = grad;
        g.fillRect(x - r, y - r, r * 2, r * 2);
      }
      // ink hairline cracks, mostly near the top and bottom edges (where
      // walls really crack), with clusters of pen stipple around them, drawn
      // bold enough to survive mipmaps and the film grain
      g.strokeStyle = "rgba(52,35,68,0.42)";
      g.lineWidth = 1.8;
      const seeds: [number, number][] = [];
      for (let i = 0; i < 10; i++) {
        let x = rnd() * 512,
          y = rnd() > 0.5 ? rnd() * 90 : 420 + rnd() * 80;
        seeds.push([x, y]);
        g.beginPath();
        g.moveTo(x, y);
        for (let j = 0; j < 6; j++)
          g.lineTo((x += (rnd() - 0.5) * 30), (y += (rnd() - 0.3) * 18));
        g.stroke();
      }
      g.fillStyle = "rgba(52,35,68,0.34)";
      for (let i = 0; i < 40; i++) {
        const [sx, sy] = seeds[i % seeds.length];
        const cx = sx + (rnd() - 0.5) * 70,
          cy = sy + (rnd() - 0.5) * 50;
        for (let d = 0; d < 6; d++) g.fillRect(cx + (rnd() - 0.5) * 14, cy + (rnd() - 0.5) * 14, 2.2, 2.2);
      }
    });
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 1);
    tex.userData.surface = "stucco";
    return tex;
  }, []);
}

// Stained-glass window right of the door (a hole through the front wall)
const WIN_L = 2.3, WIN_R = 3.2, WIN_B = 1.0, WIN_T = 2.4;

// The kiosco window: a hole in the front wall, so the kiosco is a little room.
// The studio behind the door: deeper than the rest of the hollow front strip,
// and running right up to the side wall behind the window.
const STUDIO_BACK = -0.7;
const STUDIO_L = 0.05;
const STUDIO_R = 3.35;
const KO_L = -2.75, KO_R = -0.45, KO_B = 0.9, KO_T = 2.4;

// Inside the kiosco (coordinates relative to the kiosco centre on the front
// wall): a shopkeeper at the counter facing the street, shelves of folded tees
// on the back wall.
function KioscoRoom({ lite = false }: { lite?: boolean }) {
  const back = BACK - FRONT; // back wall, local z
  return (
    <group>
      {/* floor, back wall and side wall of the room */}
      {/* stop 0.16 behind the front wall so no face sits on the facade plane */}
      <Box p={[0, 0.02, (back - 0.16) / 2]} s={[3.4, 0.04, -back - 0.16]} c="#c99a6b" sharp />
      <mesh position={[0, 1.7, back + 0.006]}>
        <planeGeometry args={[3.4, 3.4]} />
        <meshStandardMaterial color="#1f3d2b" roughness={0.9} />
      </mesh>
      <Box p={[1.62, 1.7, (back - 0.16) / 2]} s={[0.06, 3.4, -back - 0.16]} c="#24503a" sharp />
      {/* right side wall, brought in to the window edge so it shows from the
          street, with a map of the Americas */}
      <Box p={[1.17, 1.7, back / 2 - 0.15]} s={[0.04, 3.4, -back - 0.3]} c="#24503a" sharp />
      <AmericasMap p={[1.145, 1.5, -0.75]} ry={-Math.PI / 2} />
      {/* shelves of folded streetwear on the back wall */}
      {[1.0, 1.45, 1.9].map((y, row) => (
        <group key={row}>
          <Box p={[0, y - 0.04, back + 0.1]} s={[2.2, 0.03, 0.2]} c="#fff6ec" sharp />
          <TeeStacks row={row} y={y} z={back + 0.1} />
        </group>
      ))}
      {/* inside ledge of the counter, for the shopkeeper's arms */}
      <Box p={[0, 0.88, -0.3]} s={[2.3, 0.06, 0.32]} c={C.wood} />
      <Box p={[0, 0.44, -0.3]} s={[2.3, 0.84, 0.28]} c="#24806f" />
      {/* shopkeeper: Ocee, arms folded on the counter, facing the street */}
      <AvatarErrorBoundary fallback={<group userData={{ dynamic: true }}><Ocee position={[-0.15, 0, -0.62]} /></group>}>
        {/* the code-built Ocee stands in until the avatar file is ready */}
        <Suspense fallback={<group userData={{ dynamic: true }}><Ocee position={[-0.15, 0, -0.62]} /></group>}>
          <Deferred fallback={<group userData={{ dynamic: true }}><Ocee position={[-0.15, 0, -0.62]} /></group>}>
            <OceeAvatar position={[-0.15, -0.13, -0.62]} standIn={<group userData={{ dynamic: true }}><Ocee position={[-0.15, 0, -0.62]} /></group>} />
          </Deferred>
        </Suspense>
      </AvatarErrorBoundary>
      {/* warm fill from the front, at chest height just inside the window, so
          the shopkeeper is lit face-on. (The room light used to hang straight
          above him, and that top-down light shaded his chest like a bust.) */}
      {/* Dec 21 (Ocee): a spotlight now, 5% softer, from just in front of
          the counter and aimed at him, so the cone falls on him and not on
          the product photos clipped up above the window */}
      <ShopkeeperSpot intensity={(lite ? 0.76 : 0.52) * light.rooms} distance={lite ? 4 : 2.6} />
      {/* warm light over the back shelves, behind him: lights the tees and
          rims his hair and shoulders off the dark back wall (desktop only) */}
      {!lite && <pointLight position={[0, 2.1, -1.3]} intensity={1.6 * light.rooms} distance={3} decay={2} color="#ffd6a4" />}
    </group>
  );
}

function ShopkeeperSpot({ intensity, distance }: { intensity: number; distance: number }) {
  const light = useMemo(() => {
    const l = new THREE.SpotLight("#ffcb8e", intensity, distance, 0.5, 0.75, 2);
    l.position.set(-0.15, 1.35, 0.3);
    l.target.position.set(-0.15, 1.3, -0.62);
    return l;
  }, [intensity, distance]);
  return (
    <>
      <primitive object={light} />
      <primitive object={light.target} />
    </>
  );
}

// ── The house ─────────────────────────────────────────────────────
export function Facade({ lite = false }: { lite?: boolean }) {
  const stucco = useStucco();
  const sign = useNewsstandSign();
  const band = useCategoryBand();
  const bandMat = useRef<THREE.MeshStandardMaterial>(null);
  useLangMap(bandMat, band);
  const z = FRONT;
  const kx = -1.6; // kiosco centre
  const dx = DOOR_X; // door centre
  const wx = 2.75; // window centre

  return (
    <group>
      {/* walls: a solid back block, then a hollow front strip so the
          door can open onto a little studio behind it */}
      <Box
        p={[0, H / 2, (-D / 2 + STUDIO_BACK) / 2]}
        s={[W, H, STUDIO_BACK + D / 2]}
        c="#ffffff"
        map={stucco}
        sharp
      />
      {/* the rest of the solid block beside the deeper studio */}
      <Box
        p={[(-W / 2 + STUDIO_L) / 2, H / 2, (STUDIO_BACK + BACK) / 2]}
        s={[STUDIO_L + W / 2, H, BACK - STUDIO_BACK]}
        c="#ffffff"
        map={stucco}
        sharp
      />
      <Box
        p={[0, H - 0.065, (STUDIO_BACK + BACK) / 2]}
        s={[W - 0.3, 0.12, BACK - STUDIO_BACK]}
        c={C.stucco}
        sharp
      />
      {/* front wall with a hole for the door */}
      {/* left of the kiosco window, right of it, and below/above it */}
      {[
        [-W / 2, KO_L, 0, H],
        [KO_R, DOOR_L, 0, H],
        [KO_L, KO_R, 0, KO_B],
        [KO_L, KO_R, KO_T, H],
      ].map(([x0, x1, y0, y1], i) => (
        <Box
          key={i}
          p={[(x0 + x1) / 2, (y0 + y1) / 2, z - 0.075]}
          s={[x1 - x0, y1 - y0, 0.15]}
          c="#ffffff"
          map={stucco}
          sharp
        />
      ))}
      {/* right of the door, with a hole for the stained-glass window so the
          studio shows through it: left of it, right of it, below, above */}
      {[
        [DOOR_R, WIN_L, 0, H],
        [WIN_R, W / 2, 0, H],
        [WIN_L, WIN_R, 0, WIN_B],
        [WIN_L, WIN_R, WIN_T, H],
      ].map(([x0, x1, y0, y1], i) => (
        <Box
          key={`w${i}`}
          p={[(x0 + x1) / 2, (y0 + y1) / 2, z - 0.075]}
          s={[x1 - x0, y1 - y0, 0.15]}
          c="#ffffff"
          map={stucco}
          sharp
        />
      ))}
      <Box
        p={[dx, (DOOR_H + H) / 2, z - 0.075]}
        s={[DOOR_R - DOOR_L, H - DOOR_H, 0.15]}
        c="#ffffff"
        map={stucco}
        sharp
      />
      {/* backing behind the seams of the front wall: where two pieces only
          touch, single pixels saw through, and each got its own ink speck */}
      {[
        [KO_L, 0, KO_B],
        [KO_R, 0, KO_B],
        [KO_L, KO_T, H],
        [KO_R, KO_T, H],
        [WIN_L, 0, WIN_B],
        [WIN_R, 0, WIN_B],
        [WIN_L, WIN_T, H],
        [WIN_R, WIN_T, H],
        [DOOR_L, DOOR_H, H],
        [DOOR_R, DOOR_H, H],
      ].map(([x, y0, y1]) => (
        <Box
          key={`b${x},${y0}`}
          p={[x, (y0 + y1) / 2, z - 0.05]}
          s={[0.04, y1 - y0 - 0.01, 0.096]}
          c="#ffffff"
          map={stucco}
          sharp
        />
      ))}
      {/* side walls + roof slab over the hollow strip */}
      {[-W / 2 + 0.075, W / 2 - 0.075].map((x) => (
        <Box
          key={x}
          p={[x, H / 2, ((x > 0 ? STUDIO_BACK : BACK) + z - 0.15) / 2]}
          s={[0.15, H, z - 0.15 - (x > 0 ? STUDIO_BACK : BACK)]}
          c="#ffffff"
          map={stucco}
          sharp
        />
      ))}
      <Box
        p={[0, H - 0.065, (BACK + z - 0.15) / 2]}
        s={[W - 0.3, 0.12, z - 0.15 - BACK]}
        c={C.stucco}
        sharp
      />
      <Studio />
      {/* zócalo: darker base band (split around the door) */}
      <Box
        p={[(-W / 2 - 0.02 + DOOR_L - 0.1) / 2, 0.3, z + 0.02]}
        s={[DOOR_L - 0.1 + W / 2 + 0.02, 0.6, 0.06]}
        c={C.zocalo}
      />
      <Box
        p={[(DOOR_R + 0.1 + W / 2 + 0.02) / 2, 0.3, z + 0.02]}
        s={[W / 2 + 0.02 - DOOR_R - 0.1, 0.6, 0.06]}
        c={C.zocalo}
      />
      {/* one continuous roof membrane over the slabs and wall tops, so the
          roof reads as a single surface with no seams (and no shared planes) */}
      <Box p={[0, H + 0.012, 0]} s={[W - 0.3, 0.02, 2 * z - 0.26]} c={C.stucco} sharp />
      {/* cornice + parapet */}
      <Box p={[0, H + 0.08, z + 0.1]} s={[W + 0.3, 0.16, 0.24]} c={C.cornice} />
      <Box
        p={[0, H + 0.4, z - 0.05]}
        s={[W, 0.5, 0.15]}
        c={C.stucco}
        map={stucco}
      />
      <Box
        p={[0, H + 0.4, -z + 0.05]}
        s={[W, 0.5, 0.15]}
        c={C.stucco}
        map={stucco}
      />
      <Box
        p={[-W / 2 + 0.07, H + 0.398, 0]}
        s={[0.15, 0.496, D - 0.24]}
        c={C.stucco}
        map={stucco}
      />
      <Box
        p={[W / 2 - 0.07, H + 0.398, 0]}
        s={[0.15, 0.496, D - 0.24]}
        c={C.stucco}
        map={stucco}
      />
      {/* Ocean Drive style Art Deco frontispiece (stepped parapet, fluted
          central pylon, eyebrow ledges, frozen-fountain relief) */}
      <DecoCrown z={z} />
      {/* pilasters */}
      {[-W / 2 + 0.15, -0.15, W / 2 - 0.15].map((x) => (
        <group key={x}>
          {/* sharp, a hair proud of the side wall and sunk into the front one:
              the ink in the groove behind its rounded edge broke into dashes
              that crawled up the corner */}
          <Box p={[x, H / 2, z + 0.055]} s={[0.304, H, 0.13]} c={C.cornice} sharp />
          {/* three Deco flutes, drawn flat on the face (2 mm proud, never
              coplanar); the middle pilaster breaks them around the OPEN sign.
              As thin raised strips, the ink pass caught their edges only in
              places, and those dashes ran up and down as the camera moved */}
          {[-0.07, 0, 0.07].map((dx) =>
            (x === -0.15
              ? [
                  [0.25, 1.12],
                  [1.32, 3.15],
                ]
              : [[0.25, 3.15]]
            ).map(([y0, y1]) => (
              <mesh key={`${dx}-${y0}`} position={[x + dx, (y0 + y1) / 2, z + 0.122]} receiveShadow>
                <planeGeometry args={[0.02, y1 - y0]} />
                <meshStandardMaterial color="#d5cbc2" roughness={0.9} />
              </mesh>
            )),
          )}
        </group>
      ))}

      {/* ── Kiosco ── */}
      <group position={[kx, 0, z]}>
        <KioscoRoom lite={lite} />
        {/* counter */}
        <Box p={[0, 0.85, 0.2]} s={[2.5, 0.12, 0.5]} c={C.wood} />
        <Box p={[0, 0.42, 0.1]} s={[2.4, 0.78, 0.2]} c="#2ec4b6" />
        {/* mate and termo on the inside ledge where his hands rest, in the gap
            between his hand on the street-view right and the record player
            (Ocee, Dec 23). Same size and turn as before. */}
        <group position={[0.32, 0.91, -0.3]} scale={1.45}>
          <MateSet position={[0, 0, 0]} ry={-0.25} />
        </group>
        {/* record player spinning an LP at the right end of the counter */}
        <Turntable position={[0.72, 0.918, 0.22]} ry={-0.12} />
        {/* its "Lo-Fi" sleeve, standing on the counter at the right end, by the
            column, leaning back against the wall */}
        <LeaningSleeve position={[1.11, 0.91, 0.08]} />
        {/* neon frame around the sign */}
        {[
          [0, 3.25, 2.56, 0.04],
          [0, 2.4, 2.56, 0.04],
          [-1.26, 2.825, 0.04, 0.89],
          [1.26, 2.825, 0.04, 0.89],
        ].map(([x, y, w, h], i) => (
          <mesh key={i} position={[x, y, 0.16]}>
            <boxGeometry args={[w, h, 0.04]} />
            <meshBasicMaterial color={NEON} toneMapped={false} />
          </mesh>
        ))}
        {/* newsstand category band (replaces the roll-up shutter) */}
        <mesh position={[0, 2.29, 0.15]} rotation={[0.12, 0, 0]} userData={{ dynamic: true }}>
          <planeGeometry args={[2.45, 0.2]} />
          <meshStandardMaterial ref={bandMat} map={langState.current === "es" ? band.es : band.en} roughness={0.7} />
        </mesh>
        <Box p={[0, 2.29, 0.11]} s={[2.5, 0.24, 0.06]} c="#1f3d2b" sharp />
        {/* Ocee's real Kiosco products, clipped up and on the counter rack */}
        <ProductDisplay />
        {/* wall-mounted speakers either side of the window (they pump to the beat) */}
        <Speaker p={[1.45, 1.75, 0.12]} ry={-0.3} />
        <Speaker p={[-1.75, 1.75, 0.12]} ry={0.3} />
        <Pigeon p={[-0.7, 3.56, 0.14]} ry={0.5} />
        <Pigeon p={[0.35, 3.56, 0.16]} ry={-0.9} />
        {/* sign */}
        <Box p={[0, 2.825, 0.09]} s={[2.48, 0.86, 0.05]} c="#1f3d2b" sharp />
        <mesh position={[0, 2.825, 0.12]}>
          <planeGeometry args={[2.4, 0.75]} />
          <meshStandardMaterial map={sign} roughness={0.6} />
        </mesh>
        {/* the Kiosco script stands proud of the board */}
        <RaisedLetters position={[0, 2.825, 0.124]} w={2.4} h={0.75} />
        {/* solar panel awning above the sign */}
        <SignSolarAwning />
        {/* pink wash on the window (desktop only: phones skip extra lights) */}
        {!lite && (
          <pointLight
            position={[0, 2.0, 0.6]}
            intensity={1.6 * light.rooms}
            distance={4}
            color="#ff9ecf"
          />
        )}
        {/* neon OPEN / ABIERTO plaque on the wall below the right speaker */}
        <NeonOpen position={[1.45, 1.22, 0.145]} />
      </group>

      {/* ── Front door: tall wooden door with arched fanlight ── */}
      <group position={[dx, 0, z]}>
        {/* the door swings open (inward) when the camera reaches it */}
        <SwingDoor />
        {/* Art Deco solar sunburst fanlight, sized to sit fully below the
            solar pergola (it used to run up under the louvers) */}
        <group position={[0, 2.5, 0.04]}>
          <DecoFanlight r={0.36} />
          <mesh position={[0, 0, -0.005]}>
            <torusGeometry args={[0.385, 0.028, 6, 32, Math.PI]} />
            <meshStandardMaterial color={C.cornice} roughness={0.7} />
          </mesh>
        </group>
        {/* door frame */}
        {/* frame overlaps the opening's edge, so its faces never sit flush
            with the wall's cut faces (that z-fight showed as flicker). Sharp,
            like the window casing: a rounded corner is under a pixel wide from
            the street, and its ink came out as dashes crawling up the post */}
        <Box p={[-0.6, DOOR_H / 2, 0.067]} s={[0.13, DOOR_H, 0.14]} c={C.cornice} sharp />
        <Box p={[0.6, DOOR_H / 2, 0.067]} s={[0.13, DOOR_H, 0.14]} c={C.cornice} sharp />
        {/* steps */}
        <Box p={[0, 0.161, 0.35]} s={[1.4, 0.08, 0.5]} c="#fff6ec" />
        {/* WELCOME / BIENVENIDO doormat on the step, outside the door */}
        <Doormat p={[0, 0.203, 0.36]} size={[0.8, 0.46]} />
      </group>

      {/* ── Stained-glass window with a sill of flower pots ── */}
      <group position={[wx, 0, z]}>
        <Awning position={[0, 2.62, 0.25]} width={1.15} />
        {/* stained glass in a slim iron frame; the room shows through it */}
        <group position={[0, 1.7, -0.06]}>
          <StainedGlass w={WIN_R - WIN_L} h={WIN_T - WIN_B} />
        </group>
        {/* a real casement (Ocee, Dec 21): cream casing round the opening,
            and a terracotta sash that looks like it swings open, hinged on
            the left with a brass lever handle on the right */}
        {[
          [-0.49, 0, 0.08, 1.56],
          [0.49, 0, 0.08, 1.56],
          [0, 0.74, 1.06, 0.08],
          [0, -0.74, 1.06, 0.08],
        ].map(([x, y, w, h], i) => (
          <Box key={`c${i}`} p={[x, 1.7 + y, 0.035]} s={[w, h, 0.08]} c={C.cornice} sharp />
        ))}
        {/* two sashes that open from the middle (Ocee, Dec 21): outer stiles,
            rails, and a pair of meeting stiles down the centre */}
        {[
          [-0.42, 0, 0.06, 1.38],
          [0.42, 0, 0.06, 1.38],
          [0, 0.665, 0.9, 0.07],
          [0, -0.655, 0.9, 0.09],
          [-0.028, 0, 0.05, 1.38],
          [0.028, 0, 0.05, 1.38],
        ].map(([x, y, w, h], i) => (
          <Box key={`s${i}`} p={[x, 1.7 + y, -0.02]} s={[w, h, 0.045]} c={DOOR_PAINT} sharp />
        ))}
        {/* hinges, on both outer edges */}
        {[-0.5, 0.5].flatMap((y) => [-0.452, 0.452].map((x) => [x, y])).map(([x, y]) => (
          <mesh key={`${x}${y}`} position={[x, 1.7 + y, 0.006]}>
            <cylinderGeometry args={[0.012, 0.012, 0.09, 12]} />
            <meshStandardMaterial color="#c9a44c" metalness={0.8} roughness={0.35} />
          </mesh>
        ))}
        {/* lever handle on the right-hand meeting stile */}
        <group position={[0.03, 1.7, 0.006]}>
          <mesh>
            <boxGeometry args={[0.03, 0.1, 0.008]} />
            <meshStandardMaterial color="#c9a44c" metalness={0.8} roughness={0.35} />
          </mesh>
          <mesh position={[0, 0.02, 0.014]}>
            <cylinderGeometry args={[0.008, 0.008, 0.022, 10]} />
            <meshStandardMaterial color="#c9a44c" metalness={0.8} roughness={0.35} />
          </mesh>
          <mesh position={[-0.004, -0.025, 0.026]} rotation={[0, 0, 0.12]}>
            <boxGeometry args={[0.012, 0.1, 0.012]} />
            <meshStandardMaterial color="#c9a44c" metalness={0.8} roughness={0.35} />
          </mesh>
        </group>
        <WindowNook lite={lite} />
        <Box
          p={[0, 1.0, 0.16]}
          s={[1.0, 0.06, 0.3]}
          c={C.iron}
          metalness={0.5}
        />
        {[-0.3, 0, 0.3].map((x) => (
          <group key={x}>
            <Box p={[x, 1.1, 0.18]} s={[0.18, 0.16, 0.18]} c="#ff9f68" />
            {/* firebush, a native Florida shrub (Ocee, Dec 23) */}
            <Firebush p={[x, 1.27, 0.2]} r={0.095} seed={x + 2} />
          </group>
        ))}
      </group>

      {/* one climbing plant, from the corner planter up the column and along
          the top (Ocee, Dec 27; it replaces the separate leaf clumps) */}
      <KioscoVine />
      <SolarpunkDetails />
    </group>
  );
}

export function Roof() {
  const top = H;
  // solar hot-water loop: copper supply + insulated return from the
  // evacuated-tube heater across the roof and up into the tanque
  const loop = (dz: number, c: string, r: number) => (
    <>
      <Tube a={[0.6, top + 0.08, 1.47 + dz]} b={[2.4 + dz, top + 0.08, 1.47 + dz]} r={r} c={c} metal={c === "#b87333" ? 0.8 : 0} />
      <Tube a={[2.4 + dz, top + 0.08, 1.47 + dz]} b={[2.4 + dz, top + 0.08, -0.78]} r={r} c={c} metal={c === "#b87333" ? 0.8 : 0} />
      <Tube a={[2.4 + dz, top + 0.08, -0.78]} b={[2.4 + dz, top + 0.98, -0.78]} r={r} c={c} metal={c === "#b87333" ? 0.8 : 0} />
    </>
  );
  return (
    <group>
      {loop(0, "#b87333", 0.018)}
      {loop(0.09, "#2a2a2e", 0.028)}
      {/* solar array, tilted toward the sun */}
      <group position={[-1.2, top, -0.4]}>
        {[0, 1].map((row) =>
          [-1.15, 0, 1.15].map((x) => (
            <group
              key={`${row}${x}`}
              position={[x, 0.55 + row * 0.55, -row * 1.1]}
              rotation={[0.55, 0, 0]}
            >
              <Box
                p={[0, 0, 0]}
                s={[1.1, 0.06, 1.0]}
                c="#d8d8d8"
                metalness={0.6}
              />
              <Box
                p={[0, 0.035, 0]}
                s={[1.02, 0.02, 0.92]}
                c={C.panel}
                metalness={0.5}
                roughness={0.15}
              />
              {[-0.25, 0, 0.25].map((gx) => (
                <Box
                  key={gx}
                  p={[gx, 0.05, 0]}
                  s={[0.012, 0.006, 0.92]}
                  c="#8fa6d8"
                />
              ))}
              {[-0.23, 0.23].map((gz) => (
                <Box
                  key={gz}
                  p={[0, 0.05, gz]}
                  s={[1.02, 0.006, 0.012]}
                  c="#8fa6d8"
                />
              ))}
            </group>
          )),
        )}
        {/* frame legs */}
        {[-1.6, 1.6].map((x) =>
          [0, -1.1].map((zz) => (
            <Box
              key={`${x}${zz}`}
              p={[x, 0.3 + -zz * 0.25, zz]}
              s={[0.06, 0.6 + -zz * 0.5, 0.06]}
              c="#888"
              metalness={0.6}
            />
          )),
        )}
      </group>

      {/* tanque de agua on its stand: an Argentine rooftop classic */}
      <group position={[2.4, top, -1.3]}>
        {[-0.4, 0.4].map((x) =>
          [-0.4, 0.4].map((zz) => (
            <Box
              key={`${x}${zz}`}
              p={[x, 0.45, zz]}
              s={[0.08, 0.9, 0.08]}
              c="#7a7a7a"
              metalness={0.5}
            />
          )),
        )}
        <Box
          p={[0, 0.92, 0]}
          s={[1.0, 0.06, 1.0]}
          c="#7a7a7a"
          metalness={0.5}
        />
        <mesh position={[0, 1.45, 0]} castShadow>
          <cylinderGeometry args={[0.48, 0.52, 1.0, 48]} />
          <meshStandardMaterial color="#2b2f38" roughness={0.55} />
        </mesh>
        {/* X-bracing on the front and left sides of the stand */}
        <Tube a={[-0.4, 0.05, 0.4]} b={[0.4, 0.88, 0.4]} r={0.014} c="#636872" metal={0.6} />
        <Tube a={[0.4, 0.05, 0.4]} b={[-0.4, 0.88, 0.4]} r={0.014} c="#636872" metal={0.6} />
        <Tube a={[-0.4, 0.05, -0.4]} b={[-0.4, 0.88, 0.4]} r={0.014} c="#636872" metal={0.6} />
        {/* two raised hoop ribs, sized to the tapering shell */}
        {[1.22, 1.68].map((y) => (
          <mesh key={y} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.52 - (y - 0.95) * 0.04 + 0.004, 0.014, 8, 36]} />
            <meshStandardMaterial color="#1d2028" roughness={0.6} />
          </mesh>
        ))}
        {/* sight glass: an aqua tube showing the water level, on copper brackets */}
        <Tube a={[-0.2, 1.08, 0.5]} b={[-0.2, 1.72, 0.5]} r={0.016} c="#7df9ff" metal={0.1} />
        <Box p={[-0.2, 1.06, 0.48]} s={[0.06, 0.04, 0.07]} c="#c8794a" metalness={0.7} sharp />
        <Box p={[-0.2, 1.74, 0.48]} s={[0.06, 0.04, 0.07]} c="#c8794a" metalness={0.7} sharp />
        {/* small service ladder up the left side (clear of the platform edge) */}
        {[-0.12, 0.12].map((dx) => (
          <Tube key={dx} a={[-0.56, 0, 0.18 + dx]} b={[-0.56, 1.95, 0.18 + dx]} r={0.01} c="#9aa1aa" metal={0.6} />
        ))}
        {[0.35, 0.7, 1.05, 1.4, 1.75].map((y) => (
          <Tube key={y} a={[-0.56, y, 0.06]} b={[-0.56, y, 0.3]} r={0.008} c="#9aa1aa" metal={0.6} />
        ))}
        {/* flat lid: the tank is just the cylinder, no dome */}
        <mesh position={[0, 1.965, 0]}>
          <cylinderGeometry args={[0.49, 0.49, 0.03, 48]} />
          <meshStandardMaterial color="#2b2f38" roughness={0.55} />
        </mesh>
        {/* rain-water pipe */}
        <mesh position={[0.55, 0.9, 0]}>
          <cylinderGeometry args={[0.04, 0.04, 1.6, 8]} />
          <meshStandardMaterial color="#2ec4b6" />
        </mesh>
      </group>

      {/* small wind turbine */}
      <WindTurbine position={[-3.0, top, -2.0]} />
    </group>
  );
}

const STILL = reducedMotion();

// Hub height over the roof (Ocee, Dec 21: raised 0.8 m, from 2.2, so the rotor
// clears the solar panels).
const HUB = 3.0;

export function WindTurbine({ position }: { position: V3 }) {
  const blades = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    if (blades.current && !STILL) blades.current.rotation.z += dt * 2;
  });
  return (
    <group position={position}>
      <mesh position={[0, HUB / 2, 0]}>
        <cylinderGeometry args={[0.03, 0.05, HUB, 16]} />
        <meshStandardMaterial color="#e9e9e9" />
      </mesh>
      {/* bolted base plate */}
      <mesh position={[0, 0.03, 0]}>
        <boxGeometry args={[0.24, 0.06, 0.24]} />
        <meshStandardMaterial color="#7a7a7a" metalness={0.6} roughness={0.5} />
      </mesh>
      {/* nacelle, tail vane */}
      <mesh position={[0, HUB, -0.04]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <capsuleGeometry args={[0.055, 0.22, 8, 20]} />
        <meshStandardMaterial color="#f2f4f8" roughness={0.35} metalness={0.3} />
      </mesh>
      {/* stepped two-tone tail fin */}
      <Box p={[0, HUB + 0.05, -0.34]} s={[0.014, 0.2, 0.24]} c="#2ec4b6" sharp />
      <Box p={[0, HUB + 0.05, -0.35]} s={[0.02, 0.04, 0.25]} c="#fff6ec" sharp />
      {/* aerodynamic shroud round the blades: a cream rim in the blade plane,
          a copper rim behind it held by three spokes from the nacelle, and
          short ties between the rims (all outside the 0.8 m blade tips) */}
      <mesh position={[0, HUB, 0.12]}>
        <torusGeometry args={[0.86, 0.022, 10, 48]} />
        <meshStandardMaterial color="#f6efe2" roughness={0.65} />
      </mesh>
      <mesh position={[0, HUB, -0.02]}>
        <torusGeometry args={[0.86, 0.01, 8, 48]} />
        <meshStandardMaterial color="#c8794a" metalness={0.65} roughness={0.35} />
      </mesh>
      {[0, 1, 2].map((i) => {
        const an = (i * Math.PI * 2) / 3 + Math.PI / 6;
        const x = Math.cos(an) * 0.86, y = HUB + Math.sin(an) * 0.86;
        return (
          <group key={i}>
            <Tube a={[0, HUB, -0.02]} b={[x, y, -0.02]} r={0.009} c="#c8794a" metal={0.6} />
            <Tube a={[x, y, -0.02]} b={[x, y, 0.12]} r={0.009} c="#c8794a" metal={0.6} />
          </group>
        );
      })}
      <group
        ref={blades}
        position={[0, HUB, 0.12]}
        userData={{ dynamic: true }}
      >
        <mesh>
          <sphereGeometry args={[0.05, 20, 14]} />
          <meshStandardMaterial color="#2ec4b6" roughness={0.4} />
        </mesh>
        {[0, 1, 2].map((i) => (
          <group key={i} rotation={[0, 0, (i * Math.PI * 2) / 3]}>
            {/* blade from the hub outward, slightly pitched */}
            <mesh position={[0, 0.42, 0]} rotation={[0, 0.25, 0]} scale={[1, 1, 0.25]} castShadow>
              <cylinderGeometry args={[0.012, 0.035, 0.76, 12]} />
              <meshStandardMaterial color="#ffffff" roughness={0.35} />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  );
}

// From the opening view the tank stands in front of Ocee. After dark its blue
// turned his white tee dark between the sleeves, so at night the water is clear.
const NIGHT = light.lamps > 0.01;

// Free water refill tap on the kiosco counter, with a sign.
export function RefillStation({ position }: { position: V3 }) {
  const signs = useMemo(() => {
    const make = (title: string, sub: string) =>
      canvasTexture(512, 192, (g) => {
        g.fillStyle = "#2ec4b6";
        g.beginPath();
        g.roundRect(0, 0, 512, 192, 36);
        g.fill();
        g.fillStyle = "#ffffff";
        g.textAlign = "center";
        g.textBaseline = "middle";
        g.font = "bold 64px system-ui, sans-serif";
        g.fillText(title, 256, 70);
        g.font = "bold 40px system-ui, sans-serif";
        g.fillText(sub, 256, 140);
      });
    return { es: make("💧 AGUA GRATIS", "recargá tu botella"), en: make("💧 FREE WATER", "refill your bottle") };
  }, []);
  const signMat = useRef<THREE.MeshStandardMaterial>(null);
  // follow the page's EN/ES toggle
  useLangMap(signMat, signs);
  // Modern countertop dispenser: slim brushed-steel tower with a recessed,
  // softly lit dispensing niche, a drip-tray grille, a glowing touch button
  // and a glass reservoir of water on top. The refill sign sits on its plinth.
  return (
    <group position={position}>
      {/* plinth with the sign */}
      <Box p={[0, 0.04, 0.02]} s={[0.3, 0.08, 0.26]} c="#f4f6f8" roughness={0.35} />
      <mesh position={[0, 0.045, 0.152]} userData={{ dynamic: true }}>
        <planeGeometry args={[0.24, 0.07]} />
        <meshStandardMaterial ref={signMat} map={signs.en} />
      </mesh>
      {/* steel base */}
      <Box p={[0, 0.19, 0]} s={[0.2, 0.22, 0.18]} c="#c9d0d6" metalness={0.85} roughness={0.28} surface="metal" />
      {/* recessed niche, lit from above */}
      <Box p={[0, 0.2, 0.07]} s={[0.15, 0.15, 0.05]} c="#2a3540" roughness={0.4} />
      <mesh position={[0, 0.27, 0.09]}>
        <boxGeometry args={[0.12, 0.006, 0.02]} />
        <meshBasicMaterial color="#bff4ff" toneMapped={false} />
      </mesh>
      {/* spout */}
      <mesh position={[0, 0.25, 0.085]}>
        <cylinderGeometry args={[0.009, 0.011, 0.03, 16]} />
        <meshStandardMaterial color="#e6ebef" metalness={1} roughness={0.15} />
      </mesh>
      {/* drip tray grille */}
      <Box p={[0, 0.125, 0.11]} s={[0.15, 0.012, 0.06]} c="#9aa3ab" metalness={0.9} roughness={0.3} />
      {[-0.05, -0.025, 0, 0.025, 0.05].map((x) => (
        <Box key={x} p={[x, 0.132, 0.11]} s={[0.006, 0.004, 0.055]} c="#5b636b" sharp />
      ))}
      {/* steel collar with a glowing touch button */}
      <Box p={[0, 0.31, 0]} s={[0.206, 0.02, 0.186]} c="#b7bfc6" metalness={0.9} roughness={0.22} />
      <mesh position={[0, 0.31, 0.0935]}>
        <circleGeometry args={[0.007, 16]} />
        <meshBasicMaterial color="#4fd8ff" toneMapped={false} />
      </mesh>
      {/* glass reservoir: clear walls with the water showing through */}
      <group userData={{ dynamic: true }}>
        <mesh position={[0, 0.41, 0]} renderOrder={2}>
          <boxGeometry args={[0.172, 0.18, 0.152]} />
          <meshStandardMaterial color={NIGHT ? "#a9e2ee" : "#38b8e4"} transparent opacity={NIGHT ? 0.2 : 0.68} roughness={0.1} depthWrite={false} />
        </mesh>
        <mesh position={[0, 0.5, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={2}>
          <planeGeometry args={[0.172, 0.152]} />
          <meshStandardMaterial color="#bff0ff" transparent opacity={NIGHT ? 0.25 : 0.6} roughness={0.05} depthWrite={false} />
        </mesh>
        {[[-0.04, 0.36, 0.03], [0.03, 0.42, -0.02], [0.05, 0.46, 0.04], [-0.02, 0.47, -0.04]].map((b, i) => (
          <mesh key={i} position={b as V3} renderOrder={2}>
            <sphereGeometry args={[0.006, 8, 6]} />
            <meshStandardMaterial color="#ffffff" transparent opacity={0.7} depthWrite={false} />
          </mesh>
        ))}
        <mesh position={[0, 0.46, 0]} renderOrder={3}>
          <boxGeometry args={[0.19, 0.28, 0.17]} />
          <meshPhysicalMaterial color="#eefaff" transparent opacity={0.18} roughness={0.04} clearcoat={1} depthWrite={false} />
        </mesh>
      </group>
      {/* frosted top cap */}
      <Box p={[0, 0.61, 0]} s={[0.2, 0.03, 0.18]} c="#eef3f6" roughness={0.6} />
    </group>
  );
}

// Evacuated-tube solar water heater: a row of glass tubes and a tank on top.
export function SolarHeater({ position }: { position: V3 }) {
  return (
    <group position={position}>
      {/* tubes lean back so their face points at the street and the camera;
          the tank at the top rests on the two back posts */}
      <group rotation={[-0.39, 0, 0]} position={[0, 0.58, 0]}>
        {Array.from({ length: 9 }, (_, i) => (
          <mesh key={i} position={[-0.56 + i * 0.14, 0, 0]}>
            <cylinderGeometry args={[0.045, 0.045, 1.2, 10]} />
            <meshStandardMaterial
              color="#a9d6ff"
              metalness={0.3}
              roughness={0.08}
              transparent
              opacity={0.85}
            />
          </mesh>
        ))}
        <mesh position={[0, 0.66, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.16, 0.16, 1.4, 20]} />
          <meshStandardMaterial
            color="#ffffff"
            metalness={0.4}
            roughness={0.3}
          />
        </mesh>
        <Box
          p={[0, -0.62, 0.02]}
          s={[1.35, 0.06, 0.12]}
          c="#d0d0d0"
          metalness={0.6}
        />
      </group>
      {[-0.6, 0.6].map((x) => (
        <Box
          key={x}
          p={[x, 0.515, -0.25]}
          s={[0.05, 1.03, 0.05]}
          c="#cccccc"
          metalness={0.6}
        />
      ))}
    </group>
  );
}

// Home battery on the facade: bars fill and glow like it's charging.
export function Battery({ position }: { position: V3 }) {
  // Grey inverter box below, a small battery pack mounted above it. The
  // charge bars fill one by one, fading in smoothly (no hard blinking), then
  // hold full for a beat and start again. Reduced motion: four bars, steady.
  const still = useMemo(reducedMotion, []);
  const bars = useRef<(THREE.MeshStandardMaterial | null)[]>([]);
  useFrame((state) => {
    if (still) return;
    const t = (state.clock.elapsedTime % 4.5) / 0.6; // 5 bars × 0.6 s, then hold
    bars.current.forEach((m, i) => {
      if (!m) return;
      const k = THREE.MathUtils.clamp(t - i, 0, 1);
      const on = k * k * (3 - 2 * k);
      m.emissiveIntensity = 0.06 + on * 0.6;
      m.color.setRGB(0.12 + on * 0.12, 0.35 + on * 0.51, 0.27 + on * 0.32);
    });
  });
  return (
    <group position={position}>
      {/* inverter */}
      <Box p={[0, 0, 0.0]} s={[0.26, 0.34, 0.1]} c="#c9ced6" metalness={0.5} roughness={0.4} surface="metal" />
      <Box p={[0, 0.09, 0.052]} s={[0.12, 0.04, 0.005]} c="#24305e" sharp />
      {/* battery pack */}
      <group position={[0, 0.46, 0.01]}>
        <Box p={[0, 0, 0]} s={[0.24, 0.42, 0.1]} c="#ffffff" roughness={0.4} />
        {Array.from({ length: 5 }, (_, i) => (
          <mesh key={i} position={[0, -0.15 + i * 0.065, 0.055]} userData={{ dynamic: true }}>
            <boxGeometry args={[0.16, 0.042, 0.01]} />
            <meshStandardMaterial
              ref={(m) => (bars.current[i] = m)}
              color="#3ddc97"
              emissive="#3ddc97"
              emissiveIntensity={i < 4 ? 0.5 : 0.08}
            />
          </mesh>
        ))}
        <Box p={[0, 0.23, 0]} s={[0.08, 0.04, 0.06]} c="#ffffff" />
      </group>
      {/* cable up to the roof array */}
      <mesh position={[0, 1.25, 0]}>
        <cylinderGeometry args={[0.012, 0.012, 1.0, 6]} />
        <meshStandardMaterial color="#2a1b3d" />
      </mesh>
    </group>
  );
}

// Striped pink-and-white awning with a scalloped valance hanging from its front edge.
export function Awning({ position, width }: { position: V3; width: number }) {
  const stripes = 7;
  const w = width / stripes;
  return (
    <group position={position} rotation={[0.45, 0, 0]}>
      {Array.from({ length: stripes }, (_, i) => (
        <group key={i} position={[-width / 2 + w / 2 + i * w, 0, 0]}>
          <mesh castShadow>
            <boxGeometry args={[w, 0.03, 0.55]} />
            <meshStandardMaterial
              color={i % 2 ? "#ffffff" : "#ff4f8b"}
              roughness={0.8}
            />
          </mesh>
          {/* valance hanging straight down from the front edge, each
              stripe ending in a scallop whose round side points down */}
          <group position={[0, 0, 0.275]} rotation={[-0.45, 0, 0]}>
            <mesh position={[0, -0.05, 0]}>
              <boxGeometry args={[w, 0.1, 0.02]} />
              <meshStandardMaterial color={i % 2 ? "#ffffff" : "#ff4f8b"} roughness={0.8} />
            </mesh>
            <mesh position={[0, -0.1, 0]}>
              <circleGeometry args={[w / 2, 16, Math.PI, Math.PI]} />
              <meshStandardMaterial color={i % 2 ? "#ffffff" : "#ff4f8b"} roughness={0.8} side={THREE.DoubleSide} />
            </mesh>
          </group>
        </group>
      ))}
    </group>
  );
}

// Small neon open sign: "ABIERTO" in Spanish, "OPEN" in English (follows the
// page's language toggle), flickering now and then.
function neonTexture(word: string) {
  return canvasTexture(256, 96, (g) => {
    g.fillStyle = "#2a1b3d";
    g.beginPath();
    g.roundRect(0, 0, 256, 96, 20);
    g.fill();
    g.shadowColor = "#ff4f8b";
    g.shadowBlur = 18;
    g.fillStyle = "#ff8fc0";
    g.font = `bold ${word.length > 4 ? 46 : 54}px system-ui, sans-serif`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(word, 128, 50);
  });
}
export function NeonOpen({ position }: { position: V3 }) {
  const tex = useMemo(() => ({ es: neonTexture("ABIERTO"), en: neonTexture("OPEN") }), []);
  const mat = useRef<THREE.MeshBasicMaterial>(null);
  useLangMap(mat, tex);
  return (
    <group position={position}>
      {/* dark acrylic backing, mounted proud of the pilaster */}
      <mesh position={[0, 0, -0.012]}>
        <boxGeometry args={[0.27, 0.115, 0.012]} />
        <meshStandardMaterial color="#14161a" roughness={0.4} metalness={0.2} />
      </mesh>
      <mesh userData={{ dynamic: true }}>
        <planeGeometry args={[0.25, 0.095]} />
        <meshBasicMaterial ref={mat} map={tex.en} transparent toneMapped={false} />
      </mesh>
    </group>
  );
}

// Mural on the left side wall: a Miami sunset over the sierras, big tropical
// leaves, a sprout in a hand-drawn sun, and the kiosco tagline.
export function Mural({ lite = false }: { lite?: boolean }) {
  const tex = useMemo(
    () =>
      // Power-of-two texture; the drawing is in 1500×1020 units, scaled down.
      {
        const t = canvasTexture(2048, 1024, (g) => {
          g.scale(2048 / 1500, 1024 / 1020);
          drawDecoMural(g);
        });
        // painted on the stucco wall: the shader adds the same plaster grain
        // and bump the facade and door get up close
        t.userData.surface = "stucco";
        return t;
      },
    [],
  );
  return (
    <group>
      <mesh
        position={[-W / 2 - 0.011, H / 2, 0]}
        rotation={[0, -Math.PI / 2, 0]}
        receiveShadow
      >
        <planeGeometry args={[D - 0.1, H - 0.05]} />
        {/* lit only by the scene (Ocee, Dec 21: the soft self-glow is off). The
            wall is in shade, so the paint itself is lifted (Ocee, Dec 24) */}
        <meshStandardMaterial map={tex} color={[1.5, 1.5, 1.5]} roughness={0.85} userData={{ noSweep: true }} />
      </mesh>
    </group>
  );
}

// Second mural, on the right side wall (Ocee, Dec 21): protecting the
// Everglades, in the same Deco + solarpunk + Moebius styling. It shows in
// the mango-tree view, which now looks along that wall.
export function EvergladesMural() {
  const tex = useMemo(() => {
    const t = canvasTexture(2048, 1024, (g) => {
      g.scale(2048 / 1500, 1024 / 1020);
      drawEvergladesMural(g);
    });
    t.userData.surface = "stucco";
    return t;
  }, []);
  return (
    <mesh position={[W / 2 + 0.011, H / 2, 0]} rotation={[0, Math.PI / 2, 0]} receiveShadow>
      <planeGeometry args={[D - 0.1, H - 0.05]} />
      <meshStandardMaterial map={tex} roughness={0.85} userData={{ noSweep: true }} />
    </mesh>
  );
}

// The awning over the Kiosco sign is a real PV module: aluminium frame,
// a grid of blue cells with silver busbars, and two steel arms to the wall.
function SignSolarAwning() {
  const cells = useMemo(
    () =>
      canvasTexture(1024, 288, (g) => {
        g.fillStyle = "#e9edf2"; // backsheet showing between cells
        g.fillRect(0, 0, 1024, 288);
        const cols = 16,
          rows = 4,
          gap = 4;
        const cw = (1024 - gap) / cols - gap,
          ch = (288 - gap) / rows - gap;
        for (let r = 0; r < rows; r++)
          for (let c = 0; c < cols; c++) {
            const x = gap + c * (cw + gap),
              y = gap + r * (ch + gap);
            const grd = g.createLinearGradient(x, y, x + cw, y + ch);
            grd.addColorStop(0, "#22336e");
            grd.addColorStop(0.55, "#1a2858");
            grd.addColorStop(1, "#2c4386");
            g.fillStyle = grd;
            g.fillRect(x, y, cw, ch);
            // fine fingers + 3 busbars
            g.fillStyle = "rgba(170,190,230,0.18)";
            for (let fy = y + 4; fy < y + ch; fy += 5) g.fillRect(x, fy, cw, 1);
            g.fillStyle = "rgba(220,226,236,0.85)";
            [0.25, 0.5, 0.75].forEach((t) => g.fillRect(x + cw * t - 1, y, 2, ch));
          }
      }),
    [],
  );
  return (
    <group position={[0, 3.36, 0.4]} rotation={[0.25, 0, 0]}>
      {/* aluminium frame */}
      <Box p={[0, 0, 0]} s={[2.62, 0.05, 0.74]} c="#c8ccd2" metalness={0.75} roughness={0.3} />
      {/* glass + cells */}
      <mesh position={[0, 0.027, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[2.54, 0.66]} />
        <meshPhysicalMaterial
          map={cells}
          metalness={0.2}
          roughness={0.12}
          clearcoat={1}
          clearcoatRoughness={0.05}
        />
      </mesh>
      {/* junction box underneath */}
      <Box p={[0, -0.045, -0.2]} s={[0.16, 0.04, 0.1]} c="#2a2a2e" />
      {/* steel support arms back to the wall */}
      {[-1.1, 1.1].map((x) => (
        <Tube key={x} a={[x, -0.02, 0.3]} b={[x, -0.45, -0.32]} r={0.014} c="#9aa1aa" metal={0.8} />
      ))}
    </group>
  );
}

// Door leaf hinged on its left edge; opens while the camera is at the door stop.
const DOOR_PAINT = "#b8694c";
const DOOR_PANEL = "#a95c40";
// A raised door panel: a flat square field with bevelled sides, built as a
// four-sided frustum (scaled to the panel's size where it is used).
const bevelPanel = (() => {
  const g = new THREE.CylinderGeometry(0.43 * Math.SQRT2, 0.5 * Math.SQRT2, 0.03, 4, 1);
  g.rotateY(Math.PI / 4);
  g.rotateX(Math.PI / 2);
  return g;
})();

export function SwingDoor() {
  const ref = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    if (!ref.current) return;
    const atDoor = Math.abs(scrollState.progress * (STOP_COUNT - 1) - 2) < 0.6;
    const k = STILL ? 1 : 1 - Math.exp(-3 * dt); // reduced motion: open or shut, no swing
    // Opens a full 90° and slides its hinge into the jamb, so the open leaf
    // tucks behind the frame instead of showing as a thin edge.
    ref.current.rotation.y = THREE.MathUtils.lerp(
      ref.current.rotation.y,
      atDoor ? Math.PI / 2 : 0,
      k,
    );
    const open = ref.current.rotation.y / (Math.PI / 2);
    ref.current.position.x = -0.55 - 0.11 * open;
  });
  return (
    <group ref={ref} position={[-0.55, 0, -0.06]} userData={{ dynamic: true }}>
      <StaticBatch>
        <group position={[0.55, 0, 0]}>
          {/* sun-faded terracotta, as on old Córdoba and Miami doors, flat
              shaded so the ink pass reads it Moebius-style */}
          <Box
            p={[0, 1.25, 0]}
            s={[1.08, 2.48, 0.08]}
            c={DOOR_PAINT}
            roughness={0.85}
          />
          {/* four raised panels with slight bevelled edges */}
          {[-0.25, 0.25].map((x) =>
            [0.7, 1.7].map((y) => (
              <mesh key={`${x}${y}`} geometry={bevelPanel} position={[x, y, 0.04]} scale={[0.4, 0.75, 1]}>
                <meshStandardMaterial color={DOOR_PANEL} roughness={0.85} flatShading />
              </mesh>
            )),
          )}
          {/* old-school brass lever handle on a backplate, with a keyhole */}
          <Box p={[0.38, 1.12, 0.05]} s={[0.06, 0.26, 0.014]} c="#b8892e" metalness={0.8} roughness={0.35} />
          <Tube a={[0.38, 1.18, 0.055]} b={[0.38, 1.18, 0.1]} r={0.011} c="#c9a043" metal={0.8} />
          <Tube a={[0.38, 1.18, 0.1]} b={[0.24, 1.165, 0.1]} r={0.011} c="#c9a043" metal={0.8} />
          <mesh position={[0.235, 1.165, 0.1]}>
            <sphereGeometry args={[0.016, 10, 8]} />
            <meshStandardMaterial color="#c9a043" metalness={0.8} roughness={0.3} />
          </mesh>
          <Box p={[0.38, 1.05, 0.058]} s={[0.012, 0.03, 0.004]} c="#2a1b3d" sharp />
        </group>
      </StaticBatch>
    </group>
  );
}

// The El Niño Américas map on the studio computer (Ocee, Dec 24: it replaces
// the pitchfork). A picture of the live dashboard's own map.
let mapTex: THREE.Texture | null = null;
function elNinoScreen() {
  if (mapTex) return mapTex;
  const map = new THREE.TextureLoader().load(elNinoUrl);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return (mapTex = map);
}

function matTexture(word: string) {
  return canvasTexture(512, 320, (g) => {
    // coir doormat: light sandy brown with a darker woven border
    g.fillStyle = "#dcb98a";
    g.fillRect(0, 0, 512, 320);
    g.fillStyle = "rgba(140,90,60,0.18)";
    for (let y = 0; y < 320; y += 6) g.fillRect(0, y, 512, 2);
    g.strokeStyle = "#8c5a3c";
    g.lineWidth = 18;
    g.strokeRect(20, 20, 472, 280);
    g.fillStyle = "#8c5a3c";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.font = `800 ${word.length > 8 ? 62 : 80}px Inter, system-ui, sans-serif`;
    g.fillText(word, 256, 166);
  });
}
function useRugTexture() {
  return useMemo(
    () =>
      canvasTexture(256, 192, (g) => {
        g.fillStyle = "#f3e6d3";
        g.fillRect(0, 0, 256, 192);
        g.strokeStyle = "#2ec4b6";
        g.lineWidth = 10;
        g.strokeRect(12, 12, 232, 168);
        g.fillStyle = "#ff8a5c";
        for (let i = 0; i < 6; i++) g.fillRect(40 + i * 31, 60, 14, 72);
      }),
    [],
  );
}

// Doormat that says WELCOME / BIENVENIDO, following the language toggle.
function Doormat({ p, size = [1.5, 0.94] }: { p: V3; size?: [number, number] }) {
  const tex = useMemo(() => ({ en: matTexture("WELCOME"), es: matTexture("BIENVENIDO") }), []);
  const mat = useRef<THREE.MeshStandardMaterial>(null);
  useLangMap(mat, tex);
  return (
    <mesh position={p} rotation={[-Math.PI / 2, 0, 0]} userData={{ dynamic: true }}>
      <planeGeometry args={size} />
      <meshStandardMaterial ref={mat} map={tex.en} roughness={1} />
    </mesh>
  );
}

// One of Ocee's own polo photos (web/polo-02 in the Polo gallery), for the
// frame on the shelf (Ocee, Dec 21). Keeps its black and white as shot.
let poloMat: THREE.MeshStandardMaterial | null = null;
function poloPhoto() {
  if (poloMat) return poloMat;
  const map = new THREE.TextureLoader().load(poloUrl);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return (poloMat = new THREE.MeshStandardMaterial({ map, roughness: 0.8, userData: { keepColor: true } }));
}

// Tall open bookshelf: five shelves of books in mixed sizes and colours,
// a few lying flat or leaning, a framed photo and a small cactus.
const BOOK_COLS = ["#2a1b3d", "#ff6f61", "#2ec4b6", "#ffd166", "#24305e", "#fff6ec", "#1f3d2b", "#ff9ecf", "#8c5a3c", "#5fa8d3"];
function Bookshelf({ p }: { p: V3 }) {
  const books = useMemo(() => {
    const out: { p: V3; s: V3; r: number; c: string }[] = [];
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const shelves = [0.12, 0.52, 0.92, 1.32, 1.72];
    shelves.forEach((y, row) => {
      let x = -0.4;
      const end = row === 2 ? 0.05 : 0.4; // leave room for the photo
      // the top row has 0.255 m under the top board (the others 0.365), so
      // its books are shorter and none pokes through
      const fit = row === 4 ? 0.7 : 1;
      while (x < end) {
        const w = 0.025 + rnd() * 0.03;
        const h = (0.22 + rnd() * 0.12) * fit;
        const c = BOOK_COLS[Math.floor(rnd() * BOOK_COLS.length)];
        if (rnd() < 0.08 && x < end - 0.25) {
          // a short stack lying flat
          for (let k = 0; k < 3; k++)
            out.push({ p: [x + 0.11, y + 0.02 + k * 0.04, 0], s: [0.22, 0.035, 0.2], r: 0, c: BOOK_COLS[Math.floor(rnd() * BOOK_COLS.length)] });
          x += 0.25;
          continue;
        }
        out.push({ p: [x + w / 2, y + h / 2, 0.01 - rnd() * 0.03], s: [w, h, 0.17 + rnd() * 0.05], r: 0, c });
        x += w + 0.003;
      }
      // a leaning book at the end of the row
      if (row !== 2) out.push({ p: [0.43, 0.13 * fit + y, 0], s: [0.03, 0.27 * fit, 0.2], r: -0.35, c: BOOK_COLS[row + 2] });
    });
    return out;
  }, []);
  const wood = "#c99a6b";
  return (
    <group position={p}>
      {/* carcass */}
      <Box p={[-0.48, 1.0, 0]} s={[0.04, 2.0, 0.32]} c={wood} />
      <Box p={[0.48, 1.0, 0]} s={[0.04, 2.0, 0.32]} c={wood} />
      <Box p={[0, 1.0, -0.15]} s={[0.96, 2.0, 0.02]} c="#b58558" />
      {[0.03, 0.1, 0.5, 0.9, 1.3, 1.7, 1.99].map((y) => (
        <Box key={y} p={[0, y, 0]} s={[0.96, 0.03, 0.32]} c={wood} />
      ))}
      {books.map((b, i) => (
        <Box key={i} p={b.p} s={b.s} r={[0, 0, b.r]} c={b.c} roughness={0.85} />
      ))}
      {/* framed photo + cactus */}
      <group position={[0.255, 0.915, 0.05]} rotation={[-0.12, -0.12, 0]}>
        <Box p={[0, 0.14, 0]} s={[0.35, 0.275, 0.02]} c="#2a1b3d" />
        <mesh position={[0, 0.14, 0.0115]} material={poloPhoto()}>
          <planeGeometry args={[0.312, 0.234]} />
        </mesh>
      </group>
      {/* potted plant: a stem out of the middle of the soil, leaves round it */}
      <Box p={[0.3, 2.065, 0]} s={[0.13, 0.12, 0.13]} c="#ff8a5c" />
      <Box p={[0.3, 2.122, 0]} s={[0.1, 0.012, 0.1]} c="#5a3b2a" sharp />
      {/* a small coontie (native Florida cycad, Ocee, Dec 23) */}
      <Coontie p={[0.3, 2.128, 0]} size={0.13} seed={3} cone={false} />
    </group>
  );
}

// Ocee's ASU diploma, for the frame above the computer (Ocee, Dec 22). A
// photo of the paper, straightened and evenly lit. The file is only 72 px wide
// on purpose: Ocee wants the small text and signatures unreadable even when
// the image is opened by itself, so don't swap in a sharper one.
let diplomaMat: THREE.MeshStandardMaterial | null = null;
function diploma() {
  if (diplomaMat) return diplomaMat;
  const map = new THREE.TextureLoader().load(diplomaUrl);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return (diplomaMat = new THREE.MeshStandardMaterial({ map, roughness: 0.8, userData: { keepColor: true } }));
}

// A round spot of light that fades smoothly to nothing at its edge.
function useGlowTexture() {
  const tex = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const g = c.getContext("2d")!;
    const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (let i = 0; i <= 8; i++) {
      const f = 1 - (i / 8) ** 2;
      grd.addColorStop(i / 8, `rgba(255,255,255,${(f * f).toFixed(3)})`);
    }
    g.fillStyle = grd;
    g.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, []);
  useEffect(() => () => tex.dispose(), [tex]);
  return tex;
}
const WASH = {
  transparent: true,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
  toneMapped: false,
} as const;

// A small studio behind the front door: desk, computer, chair, lamp, plant.
export function Studio() {
  const screen = elNinoScreen();
  const x0 = DOOR_X + 0.5; // desk centre, nudged right so it frames in the doorway
  const zb = STUDIO_BACK; // back wall of the studio
  const cx = (STUDIO_L + STUDIO_R) / 2;
  const wd = STUDIO_R - STUDIO_L;
  const rug = useRugTexture();
  const glow = useGlowTexture();
  // stop inside walls/floor at the back face of the front wall (no shared plane)
  const IN_FRONT = FRONT - 0.15;
  return (
    <group>
      {/* interior walls + floor */}
      <Box
        p={[0.1, H / 2, (zb + IN_FRONT) / 2]}
        s={[0.1, H, IN_FRONT - zb]}
        c="#fff6ec"
        sharp
      />
      <mesh position={[cx, H / 2, zb + 0.005]}>
        <planeGeometry args={[wd, H]} />
        <meshStandardMaterial color="#d6f5f1" />
      </mesh>
      <Box
        p={[cx, 0.02, (zb + IN_FRONT) / 2]}
        s={[wd, 0.04, IN_FRONT - zb]}
        c="#c99a6b"
        sharp
      />
      {/* desk */}
      <Box p={[x0, 0.74, zb + 0.32]} s={[1.3, 0.05, 0.55]} c="#fff6ec" />
      {[-0.6, 0.6].map((x) => (
        <Box
          key={x}
          p={[x0 + x, 0.37, zb + 0.32]}
          s={[0.05, 0.72, 0.5]}
          c="#2ec4b6"
        />
      ))}
      {/* monitor showing the El Niño Américas map */}
      <Box p={[x0, 1.17, zb + 0.18]} s={[0.78, 0.5, 0.04]} c="#2a1b3d" />
      <mesh position={[x0, 1.17, zb + 0.205]}>
        <planeGeometry args={[0.72, 0.45]} />
        <meshBasicMaterial map={screen} toneMapped={false} />
      </mesh>
      <Box
        p={[x0, 0.86, zb + 0.18]}
        s={[0.06, 0.2, 0.06]}
        c="#cfcfd6"
        metalness={0.6}
      />
      <Box
        p={[x0, 0.775, zb + 0.2]}
        s={[0.24, 0.02, 0.16]}
        c="#cfcfd6"
        metalness={0.6}
      />
      {/* framed diploma above the desk */}
      <Box p={[x0, 1.85, zb + 0.02]} s={[0.61, 0.49, 0.02]} c="#ffffff" />
      <mesh position={[x0, 1.85, zb + 0.0315]} material={diploma()}>
        <planeGeometry args={[0.52, 0.402]} />
      </mesh>
      {/* keyboard + mug */}
      <Box p={[x0, 0.775, zb + 0.42]} s={[0.46, 0.02, 0.14]} c="#ffffff" />
      <mesh position={[x0 + 0.45, 0.82, zb + 0.4]}>
        <cylinderGeometry args={[0.04, 0.035, 0.09, 12]} />
        <meshStandardMaterial color="#ff8a5c" />
      </mesh>
      {/* desk lamp */}
      <group position={[x0 - 0.5, 0.77, zb + 0.25]}>
        <Tube a={[0, 0, 0]} b={[0.05, 0.32, 0.05]} r={0.012} c="#2a1b3d" />
        <Tube
          a={[0.05, 0.32, 0.05]}
          b={[0.18, 0.38, 0.12]}
          r={0.012}
          c="#2a1b3d"
        />
        {/* the shade hangs from the end of the arm and tips toward the
            keyboard: plain painted metal outside, lit inside, with the bulb
            just showing under the rim */}
        <group position={[0.18, 0.385, 0.12]} rotation={[-0.3, 0, 0.32]}>
          <mesh position={[0, -0.045, 0]}>
            <cylinderGeometry args={[0.024, 0.07, 0.09, 24, 1, true]} />
            <meshStandardMaterial color="#ffd166" roughness={0.7} />
          </mesh>
          <mesh position={[0, -0.045, 0]}>
            <cylinderGeometry args={[0.024, 0.07, 0.09, 24, 1, true]} />
            <meshBasicMaterial color="#ffdf9e" side={THREE.BackSide} toneMapped={false} />
          </mesh>
          <mesh position={[0, 0.004, 0]}>
            <cylinderGeometry args={[0.018, 0.026, 0.016, 16]} />
            <meshStandardMaterial color="#2a1b3d" />
          </mesh>
          <mesh position={[0, -0.074, 0]}>
            <sphereGeometry args={[0.022, 16, 12]} />
            <meshBasicMaterial color="#fff3d6" toneMapped={false} />
          </mesh>
        </group>
      </group>
      {/* the light it throws, as two soft washes instead of another light (one
          more would slow every surface in the scene): a pool on the desk,
          just above the keyboard, and a faint halo on the screen and wall
          behind the shade. Each lies along the surface it lights, so the ink
          lines and contact shading don't pick it up. */}
      <mesh
        userData={{ dynamic: true }}
        position={[x0 - 0.2, 0.788, zb + 0.33]}
        rotation={[-Math.PI / 2, 0, 0]}
      >
        <planeGeometry args={[0.84, 0.5]} />
        <meshBasicMaterial map={glow} color="#ffb050" opacity={0.42} {...WASH} />
      </mesh>
      {/* the halo looks half as bright as it did (Ocee, Dec 24; it was 0.09).
          Desktop adds light before the screen curve and phones after it, so
          the same look needs a smaller number on desktop */}
      <mesh userData={{ dynamic: true }} position={[x0 - 0.3, 1.1, zb + 0.212]}>
        <planeGeometry args={[0.6, 0.6]} />
        <meshBasicMaterial map={glow} color="#ffc070" opacity={LITE ? 0.045 : 0.022} {...WASH} />
      </mesh>
      {/* desk lamp glow: held a metre off the back wall, softer and with a
          long reach, so it washes the wall instead of painting a hard disc */}
      <pointLight
        position={[x0 - 0.3, 1.5, zb + 1.0]}
        intensity={0.45 * light.rooms}
        distance={7}
        decay={2}
        color="#ffcf8c"
      />
      {/* chair */}
      <group position={[x0 + 0.42, 0, zb + 0.8]} rotation={[0, 1.0, 0]}>
        <Box p={[0, 0.48, 0]} s={[0.42, 0.06, 0.42]} c="#ff8a5c" />
        <Box p={[0, 0.75, 0.2]} s={[0.42, 0.45, 0.06]} c="#ff8a5c" />
        <Tube
          a={[0, 0.06, 0]}
          b={[0, 0.46, 0]}
          r={0.025}
          c="#cfcfd6"
          metal={0.7}
        />
        {[0, 1, 2, 3, 4].map((i) => {
          const a = (i / 5) * Math.PI * 2;
          return (
            <Tube
              key={i}
              a={[0, 0.06, 0]}
              b={[Math.cos(a) * 0.25, 0.04, Math.sin(a) * 0.25]}
              r={0.015}
              c="#2a1b3d"
            />
          );
        })}
      </group>
      {/* rug, bookshelf and plant */}
      <mesh position={[x0 + 0.3, 0.045, zb + 1.3]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[1.8, 1.3]} />
        <meshStandardMaterial map={rug} roughness={1} />
      </mesh>
      <Bookshelf p={[2.82, 0, zb + 0.19]} />
      <PottedPlant p={[0.62, 0.04, zb + 0.36]} />
      <Box p={[0.6, 1.95, zb + 0.1]} s={[0.6, 0.03, 0.18]} c="#fff6ec" />
      {["#ff4f8b", "#2ec4b6", "#ffd166"].map((c, i) => (
        <Box
          key={c}
          p={[0.42 + i * 0.12, 2.06, zb + 0.1]}
          s={[0.07, 0.2, 0.14]}
          c={c}
        />
      ))}
    </group>
  );
}


// Art Deco crown in the manner of the Ocean Drive hotels, kept low and simple.
function DecoCrown({ z }: { z: number }) {
  // Low, simple Art Deco step in the building's own colours: coral stucco
  // tiers with white trim caps, a short centre pylon and one aqua band.
  const zf = z - 0.05 + 0.075; // front face of the parapet wall
  const tiers = [
    { w: 2.4, h: 0.2, y: H + 0.65, d: 0.08 },
    { w: 1.3, h: 0.18, y: H + 0.85, d: 0.12 },
  ];
  return (
    <group>
      {tiers.map((t, i) => (
        <group key={i}>
          <Box p={[0, t.y + t.h / 2, zf + t.d / 2 - 0.02]} s={[t.w, t.h, t.d]} c={C.stucco} />
          <Box p={[0, t.y + t.h + 0.02, zf + t.d / 2 - 0.01]} s={[t.w + 0.06, 0.04, t.d + 0.05]} c={C.cornice} />
        </group>
      ))}
      {/* one aqua band across the lower step, like the zócalo */}
      <Box p={[0, H + 0.74, zf + 0.063]} s={[2.2, 0.035, 0.01]} c={C.zocalo} sharp />
      {/* short centre pylon */}
      <Box p={[0, H + 0.98, zf + 0.1]} s={[0.24, 0.5, 0.1]} c={C.cornice} />
      <Box p={[0, H + 1.25, zf + 0.1]} s={[0.3, 0.04, 0.13]} c={C.cornice} />
      {/* small sun-portal medallion: a gold disc in a plum ink ring */}
      <mesh position={[0, H + 0.96, zf + 0.155]}>
        <torusGeometry args={[0.085, 0.012, 8, 32]} />
        <meshStandardMaterial color="#2a1b3d" roughness={0.7} />
      </mesh>
      <mesh position={[0, H + 0.96, zf + 0.153]}>
        <circleGeometry args={[0.075, 24]} />
        <meshStandardMaterial color="#ffd166" roughness={0.75} />
      </mesh>
      {/* rounded corner eyebrows */}
      {[-1, 1].map((sd) => (
        <group key={sd} position={[sd * (W / 2 - 0.25), 2.55, z]}>
          <Box p={[0, 0, 0.17]} s={[0.5, 0.05, 0.34]} c={C.cornice} />
          <mesh position={[sd * 0.25, 0, 0.17]}>
            <cylinderGeometry args={[0.17, 0.17, 0.05, 32, 1, false, sd > 0 ? 0 : Math.PI, Math.PI]} />
            <meshStandardMaterial color={C.cornice} roughness={0.7} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

// Wall-mounted speaker box on a bracket: woofer and tweeter cones that pump
// with the music (see audio.ts). Local +z faces the street.
const coneGeo = new THREE.ConeGeometry(1, 0.35, 40, 1, true);
export function Speaker({ p, ry = 0 }: { p: V3; ry?: number }) {
  const woofer = useRef<THREE.Group>(null);
  const tweeter = useRef<THREE.Group>(null);
  const level = useRef(0);
  useFrame(() => {
    const l = musicLevel();
    // fast attack, slower release, so it reads as "thump"
    level.current = l > level.current ? l : level.current * 0.85;
    const k = level.current;
    if (woofer.current) woofer.current.position.z = 0.115 + k * 0.025;
    if (woofer.current) woofer.current.scale.setScalar(1 + k * 0.06);
    if (tweeter.current) tweeter.current.position.z = 0.115 + k * 0.01;
  });
  return (
    <group position={p}>
      {/* wall bracket */}
      <Box p={[0, 0.27, -0.01]} s={[0.12, 0.03, 0.12]} c="#2a2a2e" metalness={0.6} sharp />
      <Box p={[0, 0.24, 0.04]} s={[0.03, 0.06, 0.03]} c="#2a2a2e" metalness={0.6} sharp />
      <group rotation={[0.12, ry, 0]} position={[0, 0, 0.1]}>
        {/* cabinet with small rounded edges, so its front face stays flat
            almost to the edge */}
        <mesh geometry={cached("spk-body", () => new RoundedBoxGeometry(0.3, 0.46, 0.22, 4, 0.02))} castShadow receiveShadow>
          <meshStandardMaterial color="#1d1f24" roughness={0.6} />
        </mesh>
        {/* front baffle trim: sits inside the flat part of the front face */}
        <mesh position={[0, 0, 0.112]} geometry={cached("spk-baffle", () => new RoundedBoxGeometry(0.25, 0.41, 0.006, 2, 0.002))}>
          <meshStandardMaterial color="#2b2e35" roughness={0.8} />
        </mesh>
        <group ref={woofer} position={[0, -0.07, 0.115]} userData={{ dynamic: true }}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} scale={[0.1, 0.1, 0.1]} geometry={coneGeo}>
            <meshStandardMaterial color="#141518" roughness={0.9} side={THREE.DoubleSide} />
          </mesh>
          <mesh position={[0, 0, 0.004]}>
            <sphereGeometry args={[0.028, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshStandardMaterial color="#2ec4b6" roughness={0.4} />
          </mesh>
        </group>
        <mesh position={[0, -0.07, 0.114]}>
          <torusGeometry args={[0.105, 0.01, 10, 40]} />
          <meshStandardMaterial color="#2ec4b6" roughness={0.4} metalness={0.3} />
        </mesh>
        <group ref={tweeter} position={[0, 0.13, 0.115]} userData={{ dynamic: true }}>
          <mesh>
            <sphereGeometry args={[0.03, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshStandardMaterial color="#c9ced6" metalness={0.7} roughness={0.25} />
          </mesh>
        </group>
        <mesh position={[0, 0.13, 0.114]}>
          <torusGeometry args={[0.045, 0.008, 10, 32]} />
          <meshStandardMaterial color="#2ec4b6" roughness={0.4} metalness={0.3} />
        </mesh>
      </group>
    </group>
  );
}
