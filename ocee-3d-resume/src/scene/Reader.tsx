import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { LITE } from "../lite";
import { Ball, headGeometry } from "./Ocee";
import type { V3 } from "./palette";
import { torsoGeometry } from "./body";
import { StaticBatch } from "./StaticBatch";
import { canvasTexture } from "./Primitives";
import { Hand, PROFILES, TaperedLimb } from "./Anatomy";

const skinMat = new THREE.MeshStandardMaterial({ color: "#b57a5c", roughness: 0.5 });
skinMat.userData.surface = "skin";

// A girl sitting on the mango-tree bench, reading a book in her lap. Same
// smooth, stylised build as the shopkeeper. Local origin = the bench seat
// centre at ground level (seat top at y≈0.46); she faces +z.
const SKIN = "#b57a5c";
const HAIR = "#2b1a14";
const TOP = "#ffd166"; // sunny yellow top
const SKIRT = "#2ec4b6"; // aqua skirt
const SHOE = "#fff6ec";

export function Reader({ position }: { position: V3 }) {
  const head = useRef<THREE.Group>(null);
  const skirtGeo = useMemo(() => {
    // profile along the lap (y here = forward once rotated): waist → past the
    // knees, sitting close to the thighs (little flare)
    const pts = [
      [0.165, 0], [0.17, 0.1], [0.172, 0.25], [0.175, 0.4], [0.176, 0.46], [0.17, 0.465],
    ].map(([r, y]) => new THREE.Vector2(r, y));
    const g = new THREE.LatheGeometry(pts, 64);
    g.computeVertexNormals();
    return g;
  }, []);
  // curved panel wrapping the front of both knees
  const drapeGeo = useMemo(() => new THREE.CylinderGeometry(0.2, 0.205, 0.19, 40, 1, true, -0.95, 1.9), []);
  const noseGeo = useMemo(() => new THREE.CapsuleGeometry(0.011, 0.035, 8, 20), []);
  const bunCurls = useMemo(() => {
    let seed = 11;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    return Array.from({ length: 26 }, () => {
      const th = rnd() * Math.PI * 2, ph = rnd() * Math.PI * 0.85;
      const r = 0.058;
      return {
        p: [Math.sin(ph) * Math.cos(th) * r, 0.215 + Math.cos(ph) * r, -0.05 + Math.sin(ph) * Math.sin(th) * r] as V3,
        s: 0.016 + rnd() * 0.01,
      };
    });
  }, []);
  useFrame((st) => {
    const t = st.clock.elapsedTime;
    if (head.current) head.current.rotation.set(0.42 + Math.sin(t * 0.7) * 0.03, Math.sin(t * 0.23) * 0.08, 0);
  });
  return (
    <group position={position} userData={{ dynamic: true }}>
      {/* she sits still: merge the static parts; head and page animate */}
      <StaticBatch>
      {/* skirt over the lap: a snug tube lying forward over both thighs,
          covering the knees */}
      <mesh position={[0, 0.565, -0.03]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 1, 0.5]} geometry={skirtGeo}>
        <meshStandardMaterial color={SKIRT} roughness={0.85} side={THREE.DoubleSide} />
      </mesh>
      {/* closes the end of the lap tube so you can't see inside it */}
      <mesh position={[0, 0.565, 0.425]} scale={[1, 0.5, 1]}>
        <circleGeometry args={[0.175, 40]} />
        <meshStandardMaterial color={SKIRT} roughness={0.85} side={THREE.DoubleSide} />
      </mesh>
      {/* front drape: the hem falls over the knees, below the knee line */}
      <mesh position={[0, 0.53, 0.235]} geometry={drapeGeo}>
        <meshStandardMaterial color={SKIRT} roughness={0.85} side={THREE.DoubleSide} />
      </mesh>
      {/* hips on the seat */}
      <mesh position={[0, 0.56, -0.02]} scale={[0.2, 0.11, 0.18]}>
        <sphereGeometry args={LITE ? [1, 24, 16] : [1, 48, 30]} />
        <meshStandardMaterial color={SKIRT} roughness={0.85} />
      </mesh>
      {/* thighs forward, shins down, shoes */}
      {[-1, 1].map((sd) => (
        <group key={sd}>
          {/* thigh (mostly under the skirt), so the knee shows below the hem */}
          <TaperedLimb k="thighF" prof={PROFILES.thighF} a={[sd * 0.085, 0.55, 0.0]} b={[sd * 0.092, 0.55, 0.37]} material={skinMat} />
          {/* knee, calf (fuller up top), slim ankle */}
          <Ball p={[sd * 0.093, 0.545, 0.385]} s={[0.046, 0.044, 0.046]} c={SKIN} />
          <TaperedLimb k="shinF" prof={PROFILES.shinF} a={[sd * 0.094, 0.545, 0.39]} b={[sd * 0.1, 0.08, 0.42]} material={skinMat} />
          <Ball p={[sd * 0.1, 0.05, 0.47]} s={[0.05, 0.04, 0.1]} c={SHOE} />
        </group>
      ))}
      {/* torso, leaning forward a little over the book */}
      <group position={[0, 0.62, -0.04]} rotation={[0.18, 0, 0]}>
        {/* sculpted torso: narrow waist, soft bust, slim shoulders */}
        <mesh position={[0, -0.02, 0]} scale={[1, 1, 0.72]} geometry={torsoGeometry("f")}>
          <meshStandardMaterial color={TOP} roughness={0.9} />
        </mesh>
        {/* scoop neckline */}
        <mesh position={[0, 0.395, 0.03]} rotation={[-0.35, 0, 0]} scale={[1, 1, 0.6]}>
          <sphereGeometry args={[0.05, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshStandardMaterial color={SKIN} roughness={0.6} />
        </mesh>
        <mesh position={[0, 0.41, 0.005]}>
          <cylinderGeometry args={[0.04, 0.045, 0.08, 20]} />
          <meshStandardMaterial color={SKIN} roughness={0.6} />
        </mesh>
        {/* head, tilted down to read */}
        <group ref={head} position={[0, 0.47, 0.01]} userData={{ dynamic: true }}>
          <mesh position={[0, 0.1, 0.01]} scale={[0.09, 0.105, 0.097]} geometry={headGeometry()}>
            <meshStandardMaterial color={SKIN} roughness={0.6} />
          </mesh>
          {/* hair: cap, curly bun on top, a few loose curls */}
          <mesh position={[0, 0.115, -0.008]} rotation={[-0.3, 0, 0]} scale={[0.1, 0.112, 0.105]}>
            <sphereGeometry args={[1, LITE ? 24 : 40, LITE ? 12 : 20, 0, Math.PI * 2, 0, 1.75]} />
            <meshStandardMaterial color={HAIR} roughness={0.85} />
          </mesh>
          <Ball p={[0, 0.215, -0.05]} s={0.062} c={HAIR} rough={0.9} />
          {[-1, 1].map((sd) => (
            <Ball key={sd} p={[sd * 0.085, 0.06, 0.02]} s={[0.02, 0.05, 0.02]} c={HAIR} rough={0.9} />
          ))}
          {/* closed, downcast eyes and lips */}
          {[-1, 1].map((sd) => (
            <mesh key={sd} position={[sd * 0.032, 0.105, 0.094]} rotation={[0, 0, sd * 0.1]} scale={[0.017, 0.004, 0.006]}>
              <sphereGeometry args={[1, 12, 8]} />
              <meshStandardMaterial color="#2a1b18" />
            </mesh>
          ))}
          {/* nose, brows, lips and ears */}
          <mesh position={[0, 0.088, 0.098]} rotation={[-0.45, 0, 0]} scale={[0.5, 1, 0.75]} geometry={noseGeo} material={skinMat} />
          <Ball p={[0, 0.069, 0.108]} s={[0.012, 0.011, 0.011]} c={SKIN} rough={0.55} />
          {[-1, 1].map((sd) => (
            <Ball key={`n${sd}`} p={[sd * 0.011, 0.067, 0.101]} s={[0.007, 0.006, 0.007]} c={SKIN} rough={0.6} />
          ))}
          {[-1, 1].map((sd) => (
            <mesh key={`b${sd}`} position={[sd * 0.033, 0.126, 0.094]} rotation={[0, 0, sd * -0.15]} scale={[0.02, 0.0035, 0.006]}>
              <sphereGeometry args={[1, 16, 10]} />
              <meshStandardMaterial color="#2b1a14" roughness={0.9} />
            </mesh>
          ))}
          <Ball p={[0, 0.047, 0.093]} s={[0.018, 0.0048, 0.0075]} c="#8e4a3e" rough={0.45} />
          <Ball p={[0, 0.04, 0.091]} s={[0.016, 0.006, 0.008]} c="#9a5446" rough={0.4} />
          {[-1, 1].map((sd) => (
            <group key={`e${sd}`} position={[sd * 0.088, 0.088, 0.0]} rotation={[0, sd * 0.35, 0]}>
              <mesh scale={[0.007, 0.024, 0.016]}>
                <sphereGeometry args={[1, 24, 16]} />
                <meshStandardMaterial color={SKIN} roughness={0.6} />
              </mesh>
            </group>
          ))}
          {/* curly bun: a cluster of small curls */}
          {bunCurls.map((c, i) => (
            <Ball key={`c${i}`} p={c.p} s={c.s} c={HAIR} rough={0.9} />
          ))}
          {/* small gold hoop earrings */}
          {[-1, 1].map((sd) => (
            <mesh key={sd} position={[sd * 0.09, 0.06, 0.01]} rotation={[0, Math.PI / 2, 0]}>
              <torusGeometry args={[0.012, 0.0025, 6, 16]} />
              <meshStandardMaterial color="#d9b25a" metalness={0.9} roughness={0.3} />
            </mesh>
          ))}
        </group>
      </group>
      {/* arms: down at the sides, forearms forward, hands holding the book */}
      {[-1, 1].map((sd) => (
        <group key={sd}>
          <Ball p={[sd * 0.15, 0.95, 0.01]} s={0.05} c={TOP} />
          <TaperedLimb k="upperArmF" prof={PROFILES.upperArmF} a={[sd * 0.158, 0.95, 0.01]} b={[sd * 0.172, 0.75, 0.11]} material={skinMat} />
          <TaperedLimb k="forearmF" prof={PROFILES.forearmF} a={[sd * 0.172, 0.75, 0.11]} b={[sd * 0.15, 0.73, 0.3]} material={skinMat} />
          {/* hand gripping the side of the book: palm in, fingers forward and up */}
          <group position={[sd * 0.15, 0.73, 0.3]} rotation={[0, 0, -sd * 1.35]}>
            <group rotation={[Math.PI / 2 - 0.55, 0, 0]}>
              <Hand sd={sd} scale={0.85} curl={[0.75, 0.8, 0.85, 0.9]} thumb={0.55} material={skinMat} />
            </group>
          </group>
        </group>
      ))}
      <Book />
      </StaticBatch>
    </group>
  );
}

// The open book in her lap, pages tilted up toward her face; a page turns
// every 16 seconds. Shared by the code-built reader and the avatar one.
// Page turns: one every 16 s (Ocee, Dec 21: twice the wait, same turn speed), the turn itself takes FLIP seconds, and the
// turned page stays over on the left while her hand lets go (HOLD), then
// quietly resets (the pages look the same). ReaderAvatar moves her right hand
// on the same clock, so she turns the page.
export const PAGE_EVERY = 16;
export const PAGE_FLIP = 1.2;
export const PAGE_HOLD = 1.0;
// share of the turn (0..1) at which her fingers leave the page, and when
// that is in seconds into the turn
export const PAGE_LET_GO = 0.45;
export const PAGE_RELEASE = 0.56;
// seconds into the current page cycle
export const pageClock = (t: number) => t % PAGE_EVERY;
export type BookGrip = { pinch: THREE.Object3D | null };

let coverM: THREE.MeshStandardMaterial | null = null;
function coverMat() {
  if (coverM) return coverM;
  const map = canvasTexture(128, 168, (g) => {
    g.fillStyle = "#fdf3e4";
    g.fillRect(0, 0, 128, 168);
    g.strokeStyle = "#2a1b3d";
    g.lineWidth = 3;
    g.strokeRect(6, 6, 116, 156);
    g.lineWidth = 1.5;
    g.strokeRect(11, 11, 106, 146);
    // coral sun
    g.fillStyle = "#ff6f61";
    g.beginPath();
    g.arc(84, 52, 16, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    // turquoise pyramid with an inked diamond
    g.fillStyle = "#2ec4b6";
    g.beginPath();
    g.moveTo(24, 132);
    g.lineTo(64, 62);
    g.lineTo(104, 132);
    g.closePath();
    g.fill();
    g.lineWidth = 2;
    g.stroke();
    g.fillStyle = "#fdf3e4";
    g.beginPath();
    g.moveTo(64, 92); g.lineTo(74, 106); g.lineTo(64, 120); g.lineTo(54, 106);
    g.closePath();
    g.fill();
    g.stroke();
    // ground line
    g.beginPath();
    g.moveTo(16, 138); g.lineTo(112, 138);
    g.stroke();
  });
  return (coverM = new THREE.MeshStandardMaterial({ map, roughness: 0.6 }));
}

export function Book({ grip }: { grip?: BookGrip } = {}) {
  // printed page: cream paper with faint lines of text and margins
  const pageTex = useMemo(
    () =>
      canvasTexture(128, 160, (g) => {
        g.fillStyle = "#fbf5e8";
        g.fillRect(0, 0, 128, 160);
        g.fillStyle = "#8c8275";
        let seed = 3;
        const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
        for (let i = 0; i < 14; i++) {
          const y = 18 + i * 9;
          const end = i % 5 === 4 ? 40 + rnd() * 40 : 104 + rnd() * 8;
          g.fillRect(14, y, end, 2);
        }
      }),
    [],
  );
  const page = useRef<THREE.Group>(null);
  const hold = useRef<THREE.Group>(null);
  const pinch = useRef<THREE.Object3D | null>(null);
  // the turning page bends: its lower corner lifts first under her
  // fingertips, and once she lets go the free edge trails behind as it falls
  const pageGeo = useMemo(() => {
    const g = new THREE.PlaneGeometry(0.14, 0.19, 10, 4);
    g.translate(0.07, 0, 0);
    return { g, base: (g.attributes.position.array as Float32Array).slice() };
  }, []);
  const bent = useRef(true);
  useFrame((st) => {
    const c = pageClock(st.clock.elapsedTime);
    const a = c < PAGE_FLIP ? THREE.MathUtils.smoothstep(c, 0, PAGE_FLIP) : c < PAGE_FLIP + PAGE_HOLD ? 1 : 0;
    if (page.current) page.current.rotation.y = -Math.PI * a;
    // her fingers only travel with the page until it stands up; then she
    // lets go and it falls over on its own
    if (hold.current) hold.current.rotation.y = -Math.PI * Math.min(a, PAGE_LET_GO);
    const ss = THREE.MathUtils.smoothstep;
    const lift = c >= PAGE_EVERY - 0.35 ? ss(c, PAGE_EVERY - 0.35, PAGE_EVERY) : c < PAGE_RELEASE ? 1 : 1 - ss(c, PAGE_RELEASE, PAGE_RELEASE + 0.3);
    const trail = Math.sin(Math.PI * a) * (c < PAGE_RELEASE ? 0.25 : 1);
    const bendZ = (u: number, v: number) => 0.02 * lift * u * u * (0.35 + 0.65 * v) - 0.035 * trail * u * u;
    if (pinch.current) pinch.current.position.z = 0.012 + bendZ(0.125 / 0.14, (0.095 + 0.06) / 0.19);
    if (lift === 0 && trail === 0 && !bent.current) return;
    bent.current = lift > 0 || trail > 0;
    const pos = pageGeo.g.attributes.position as THREE.BufferAttribute;
    const arr = pos.array as Float32Array;
    for (let i = 0; i < arr.length; i += 3) {
      const u = pageGeo.base[i] / 0.14, v = (0.095 - pageGeo.base[i + 1]) / 0.19;
      arr[i + 2] = bendZ(u, v);
    }
    pos.needsUpdate = true;
    pageGeo.g.computeVertexNormals();
  });
  return (
    <>
      {/* the open book, pages tilted up toward her face (top edge away from her) */}
    <group position={[0, 0.77, 0.34]} rotation={[0.98, Math.PI, 0]}>
      {[-1, 1].map((sd) => (
        <group key={sd}>
          <mesh position={[sd * 0.075, 0, -0.003]} rotation={[0, sd * -0.12, 0]}>
            <boxGeometry args={[0.15, 0.2, 0.004]} />
            <meshStandardMaterial color="#b5179e" roughness={0.6} />
          </mesh>
          <mesh position={[sd * 0.072, 0, 0.004]} rotation={[0, sd * -0.12, 0]}>
            <boxGeometry args={[0.14, 0.19, 0.012]} />
            <meshStandardMaterial map={pageTex} roughness={0.9} />
          </mesh>
        </group>
      ))}
      {/* cover art on the outside of both boards (Moebius-style plate:
          turquoise pyramid and a coral sun inside a plum double border) */}
      {[-1, 1].map((sd) => (
        <mesh key={`c${sd}`} position={[sd * 0.075, 0, -0.0065]} rotation={[0, Math.PI + sd * -0.12, 0]} material={coverMat()}>
          <planeGeometry args={[0.146, 0.196]} />
        </mesh>
      ))}
      {/* coral ribbon bookmark hanging out at the foot of the spine */}
      <mesh position={[0.008, -0.118, 0.006]} rotation={[0, 0, 0.08]}>
        <boxGeometry args={[0.009, 0.05, 0.0015]} />
        <meshStandardMaterial color="#ff4f8b" roughness={0.7} />
      </mesh>
      {/* the page being turned, hinged at the spine */}
      <group ref={page} position={[0, 0, 0.011]} rotation={[0, 0, 0]} userData={{ dynamic: true }}>
        <mesh geometry={pageGeo.g}>
          <meshStandardMaterial map={pageTex} side={THREE.DoubleSide} roughness={0.9} />
        </mesh>
      </group>
      {/* where her fingertips hold the page's lower outer corner (on the
          side facing her), following the page only up to where she lets go */}
      {grip && (
        <group ref={hold} position={[0, 0, 0.011]} userData={{ dynamic: true }}>
          <object3D
            ref={(o) => {
              grip.pinch = o;
              pinch.current = o;
            }}
            position={[0.125, -0.06, 0.012]}
          />
        </group>
      )}
    </group>
    </>
  );
}
