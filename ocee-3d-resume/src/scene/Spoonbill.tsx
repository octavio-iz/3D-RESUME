import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { canvasTexture } from "./Primitives";

// A roseate spoonbill gliding slowly across the far sky behind the house
// (seen from the opening view). Neck stretched out, legs trailing, a few slow
// wingbeats then a glide. Flight is along +x.
//
// Realism: each wing is two jointed parts (arm + hand) that bend through the
// stroke; the hand ends in separated "fingered" primaries; the wings use a
// painted feather texture (pink with carmine coverts), the tail is tawny,
// the head is bare greenish-grey and the bill is a long grey spatula.

const lam = (map: THREE.Texture | null, color = "#ffffff", r = 0.85) =>
  new THREE.MeshStandardMaterial({ map, color, roughness: r, side: THREE.DoubleSide, alphaTest: map ? 0.4 : 0 });

function featherTexture(kind: "arm" | "hand") {
  let seed = kind === "arm" ? 5 : 17;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  return canvasTexture(256, 256, (g) => {
    // x runs root → tip, y runs leading edge (top) → trailing edge (bottom)
    const base = g.createLinearGradient(0, 0, 0, 256);
    base.addColorStop(0, kind === "arm" ? "#c8264f" : "#e88aa6");
    base.addColorStop(0.35, kind === "arm" ? "#e45f86" : "#f3a9bf");
    base.addColorStop(1, "#f7c4d3");
    g.fillStyle = base;
    g.fillRect(0, 0, 256, 256);
    // coverts: rows of overlapping rounded feathers
    for (let row = 0; row < 3; row++) {
      for (let x = -10; x < 266; x += 18) {
        g.fillStyle = row === 0 && kind === "arm" ? "rgba(170,20,60,0.55)" : "rgba(255,255,255,0.18)";
        g.beginPath();
        g.ellipse(x + row * 9, 30 + row * 34, 11, 20, 0, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = "rgba(120,30,60,0.25)";
        g.lineWidth = 1.5;
        g.stroke();
      }
    }
    // flight feathers: long vanes with shafts
    for (let x = 0; x < 256; x += 13) {
      g.strokeStyle = "rgba(255,240,245,0.7)";
      g.lineWidth = 1.2;
      g.beginPath();
      g.moveTo(x, 120);
      g.lineTo(x + 6, 250);
      g.stroke();
      g.strokeStyle = "rgba(150,50,80,0.25)";
      g.beginPath();
      g.moveTo(x + 6.5, 120);
      g.lineTo(x + 12.5, 250);
      g.stroke();
    }
    // ragged trailing edge
    g.globalCompositeOperation = "destination-out";
    for (let x = 0; x < 256; x += 13) {
      g.beginPath();
      g.moveTo(x + 13, 256);
      g.lineTo(x + 7, 234 + rnd() * 10);
      g.lineTo(x + 13, 236);
      g.fill();
    }
  });
}

// One wing part in the x–z plane, root at z=0, tip at z=len (z out from the
// body), leading edge toward +x, with a little camber.
function panel(len: number, rootChord: number, tipChord: number, sweep: number) {
  const g = new THREE.PlaneGeometry(1, 1, 8, 2);
  const pos = g.attributes.position;
  const uv = g.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const u = uv.getX(i); // 0 root → 1 tip
    const v = uv.getY(i); // 1 leading → 0 trailing
    const chord = THREE.MathUtils.lerp(rootChord, tipChord, u);
    pos.setXYZ(
      i,
      0.04 - (1 - v) * chord - u * sweep,
      Math.sin(u * Math.PI) * 0.015 - (1 - v) * 0.01,
      u * len,
    );
  }
  g.computeVertexNormals();
  return g;
}

// Further out than before: ~60 m behind the house, crossing the opening view.
// flies in front of the airship's loop (which stays behind z -37), so its size
// reads right (Ocee, Dec 21)
// tall screens have the opening words higher up, so the bird passes below them
const UP = window.innerWidth < window.innerHeight ? 11.3 : 15.2;
const FROM = new THREE.Vector3(-21, UP, -28);
const TO = new THREE.Vector3(53, UP, 12);
export function Spoonbill({ period = 130 }: { period?: number }) {
  const root = useRef<THREE.Group>(null);
  const arms = useRef<(THREE.Group | null)[]>([]);
  const hands = useRef<(THREE.Group | null)[]>([]);
  const parts = useMemo(() => {
    const prof = new THREE.SplineCurve(
      [
        [0.001, -0.34],
        [0.05, -0.3],
        [0.1, -0.16],
        [0.12, 0.0],
        [0.105, 0.14],
        [0.06, 0.26],
        [0.03, 0.31],
      ].map(([r, y]) => new THREE.Vector2(r, y)),
    ).getPoints(30);
    const body = new THREE.LatheGeometry(prof, 24);
    body.rotateZ(-Math.PI / 2);
    body.scale(1, 0.85, 1);
    const neck = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.26, 0.01, 0),
        new THREE.Vector3(0.4, 0.03, 0),
        new THREE.Vector3(0.56, 0.035, 0),
      ]),
      12,
      0.028,
      10,
      false,
    );
    const billShape = new THREE.Shape();
    billShape.moveTo(0, -0.012);
    billShape.lineTo(0.16, -0.009);
    billShape.bezierCurveTo(0.19, -0.03, 0.24, -0.03, 0.245, 0);
    billShape.bezierCurveTo(0.24, 0.03, 0.19, 0.03, 0.16, 0.009);
    billShape.lineTo(0, 0.012);
    const bill = new THREE.ExtrudeGeometry(billShape, { depth: 0.008, bevelEnabled: false, curveSegments: 10 });
    bill.rotateX(Math.PI / 2);
    const primary = new THREE.PlaneGeometry(0.2, 0.035, 4, 1);
    primary.translate(0.1, 0, 0);
    primary.rotateX(-Math.PI / 2);
    return {
      body,
      neck,
      bill,
      primary,
      arm: panel(0.36, 0.26, 0.22, 0.02),
      hand: panel(0.3, 0.22, 0.12, 0.08),
      mats: {
        arm: lam(featherTexture("arm")),
        hand: lam(featherTexture("hand")),
        body: lam(null, "#f08aaa", 0.9),
        neck: lam(null, "#fbeef1", 0.9),
        head: lam(null, "#9bab8a", 0.7),
        bill: lam(null, "#9a9a8c", 0.45),
        tail: lam(null, "#f0a25a", 0.85),
        leg: lam(null, "#b8364f", 0.6),
        eye: lam(null, "#c0262f", 0.25),
        tip: lam(null, "#e77f9f", 0.85),
      },
    };
  }, []);
  const { mats } = parts;
  useFrame((st) => {
    const t = st.clock.elapsedTime;
    const u = ((t + period * 0.35) % period) / period; // starts already in view
    // 4.5 s cycle: ~1.8 s of slow deep flaps, then a glide with wings level
    const c = t % 4.5;
    const flapping = c < 1.8;
    const ph = (c / 1.8) * Math.PI * 3;
    const arm = flapping ? Math.sin(ph) * 0.5 : 0.08;
    // the hand lags the arm and folds a little on the upstroke
    const hand = flapping ? Math.sin(ph - 0.7) * 0.35 - (Math.cos(ph) > 0 ? 0 : 0.15) : 0.04;
    if (root.current) {
      root.current.position.lerpVectors(FROM, TO, u);
      root.current.position.y += Math.sin(t * 0.3) * 0.5 - (flapping ? Math.sin(ph) * 0.03 : 0);
      root.current.rotation.set(0, Math.atan2(-(TO.z - FROM.z), TO.x - FROM.x), Math.sin(t * 0.3 + 1) * 0.05);
    }
    [1, -1].forEach((s, i) => {
      const a = arms.current[i];
      const h = hands.current[i];
      if (a) a.rotation.x = -s * arm;
      if (h) h.rotation.x = -hand; // inside the mirrored group: same sign both sides
    });
  });
  return (
    <group ref={root} scale={2.3} userData={{ dynamic: true }}>
      <mesh geometry={parts.body} material={mats.body} />
      <mesh geometry={parts.neck} material={mats.neck} />
      {/* bare greenish head, red eye, grey spoon bill */}
      <mesh material={mats.head} position={[0.6, 0.038, 0]} scale={[0.065, 0.045, 0.042]}>
        <sphereGeometry args={[1, 16, 12]} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} material={mats.eye} position={[0.625, 0.05, s * 0.034]}>
          <sphereGeometry args={[0.007, 8, 6]} />
        </mesh>
      ))}
      <mesh geometry={parts.bill} material={mats.bill} position={[0.64, 0.035, 0]} rotation={[0, 0, -0.06]} />
      {/* tawny-orange tail */}
      <mesh material={mats.tail} position={[-0.36, 0, 0]} scale={[0.11, 0.018, 0.075]}>
        <sphereGeometry args={[1, 14, 8]} />
      </mesh>
      {/* trailing red legs with feet */}
      {[-0.025, 0.025].map((zz) => (
        <group key={zz}>
          <mesh material={mats.leg} position={[-0.47, -0.035, zz]} rotation={[0, 0, Math.PI / 2 - 0.12]}>
            <cylinderGeometry args={[0.006, 0.008, 0.3, 6]} />
          </mesh>
          <mesh material={mats.leg} position={[-0.63, -0.055, zz]} scale={[0.04, 0.008, 0.02]}>
            <sphereGeometry args={[1, 8, 6]} />
          </mesh>
        </group>
      ))}
      {/* wings: arm (carmine shoulder) → jointed hand → fingered primaries */}
      {[1, -1].map((s, i) => (
        <group key={s} ref={(g) => { arms.current[i] = g; }} position={[0.08, 0.05, s * 0.07]}>
          <group scale={[1, 1, s]}>
            <mesh geometry={parts.arm} material={mats.arm} />
            <group position={[-0.02, 0, 0.36]}>
              <group ref={(g) => { hands.current[i] = g; }}>
                <mesh geometry={parts.hand} material={mats.hand} />
                {[0, 1, 2, 3, 4].map((f) => (
                  <mesh
                    key={f}
                    geometry={parts.primary}
                    material={mats.tip}
                    position={[-0.08 - f * 0.025, -0.003 * f, 0.27]}
                    rotation={[0, -Math.PI / 2 + 0.25 - f * 0.17, 0]}
                  />
                ))}
              </group>
            </group>
          </group>
        </group>
      ))}
    </group>
  );
}
