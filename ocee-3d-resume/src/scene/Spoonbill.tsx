import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { canvasTexture } from "./Primitives";

// A roseate spoonbill gliding slowly across the far sky behind the house
// (seen from the opening view). Neck stretched out, legs trailing, a few slow
// wingbeats then a glide. Flight is along +x.
//
// Realism: high-res sculpted body with white lower neck, golden-buff breast
// tuft and black nape collar; beveled mottled spatulate bill; bare greenish
// head with ruby eyes; 3D cambered two-jointed wings with 512px painted
// carmine/rose feather textures and 7 tapered upturned primaries; fanned
// tawny-orange tail feathers; and trailing red legs with splayed toes.

const keep = { keepColor: true };
const lam = (map: THREE.Texture | null, color = "#ffffff", r = 0.82, doubleSide = false) =>
  new THREE.MeshStandardMaterial({
    map,
    color,
    roughness: r,
    side: doubleSide || map ? THREE.DoubleSide : THREE.FrontSide,
    alphaTest: map ? 0.38 : 0,
    userData: keep,
  });

function featherTexture(kind: "arm" | "hand") {
  let seed = kind === "arm" ? 5 : 17;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  return canvasTexture(512, 512, (g) => {
    // x runs root -> tip, y runs leading edge (top) -> trailing edge (bottom)
    const base = g.createLinearGradient(0, 0, 0, 512);
    if (kind === "arm") {
      base.addColorStop(0, "#b81d46"); // rich carmine lesser coverts
      base.addColorStop(0.24, "#d93c68"); // bright rose median coverts
      base.addColorStop(0.52, "#ee7a9b"); // blush-rose greater coverts
      base.addColorStop(1, "#f9c5d4"); // luminous pale rose secondaries
    } else {
      base.addColorStop(0, "#d84870");
      base.addColorStop(0.32, "#eb7699");
      base.addColorStop(0.75, "#f5a8bf");
      base.addColorStop(1, "#e06088"); // slightly deeper rose primary tips
    }
    g.fillStyle = base;
    g.fillRect(0, 0, 512, 512);

    // flight feathers: individual overlapping vanes, rachis shafts & fine barb sheen
    for (let x = 0; x < 512; x += 22) {
      g.fillStyle = x % 44 === 0 ? "rgba(255,235,242,0.16)" : "rgba(185,55,95,0.12)";
      g.beginPath();
      g.moveTo(x, 210);
      g.lineTo(x + 22, 210);
      g.lineTo(x + 34, 508);
      g.lineTo(x + 12, 508);
      g.closePath();
      g.fill();

      // bright central shaft (rachis)
      g.strokeStyle = "rgba(255,244,248,0.78)";
      g.lineWidth = 2.0;
      g.beginPath();
      g.moveTo(x + 8, 195);
      g.lineTo(x + 20, 504);
      g.stroke();

      // vane shadow edge
      g.strokeStyle = "rgba(130,30,65,0.28)";
      g.lineWidth = 1.6;
      g.beginPath();
      g.moveTo(x + 20, 195);
      g.lineTo(x + 32, 504);
      g.stroke();
    }

    // layered overlapping covert feather rows (lesser -> median -> greater)
    for (let row = 0; row < 4; row++) {
      const step = row < 2 ? 26 : 30;
      const ry = row === 0 ? 28 : row === 1 ? 34 : 40;
      const y = 32 + row * 48;
      for (let x = -16; x < 528; x += step) {
        const cx = x + (row % 2) * (step * 0.5);
        g.fillStyle =
          kind === "arm" && row < 2
            ? row === 0
              ? "rgba(155,14,52,0.68)"
              : "rgba(205,36,84,0.48)"
            : row === 3
              ? "rgba(255,232,240,0.26)"
              : "rgba(255,255,255,0.18)";
        g.beginPath();
        g.ellipse(cx, y, step * 0.54, ry, 0.06, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = "rgba(120,24,58,0.26)";
        g.lineWidth = 1.8;
        g.stroke();
        // subtle covert shaft highlight
        g.strokeStyle = "rgba(255,240,246,0.38)";
        g.lineWidth = 1.1;
        g.beginPath();
        g.moveTo(cx - 2, y - ry * 0.65);
        g.lineTo(cx + 2, y + ry * 0.72);
        g.stroke();
      }
    }

    // naturally scalloped & notched trailing feather tips
    g.globalCompositeOperation = "destination-out";
    for (let x = 0; x < 512; x += 22) {
      g.beginPath();
      g.moveTo(x + 22, 512);
      g.lineTo(x + 11, 474 + rnd() * 16);
      g.lineTo(x + 24, 480);
      g.closePath();
      g.fill();
    }
  });
}

function bodyTexture() {
  return canvasTexture(256, 512, (g) => {
    // y=0 is tail/rump (-x), y=512 is upper chest/neck root (+x)
    const grd = g.createLinearGradient(0, 0, 0, 512);
    grd.addColorStop(0.0, "#df5c85"); // deep rose rump
    grd.addColorStop(0.28, "#f08aaa"); // vibrant pink flanks & belly
    grd.addColorStop(0.58, "#f7b5c9"); // soft blush mid-breast
    grd.addColorStop(0.76, "#f7d49c"); // warm golden-buff breeding breast tuft
    grd.addColorStop(0.9, "#fcf3f5"); // pearlescent white upper chest
    grd.addColorStop(1.0, "#fff8fa");
    g.fillStyle = grd;
    g.fillRect(0, 0, 256, 512);

    // subtle layered body plumage contour strokes
    g.strokeStyle = "rgba(180,65,105,0.14)";
    g.lineWidth = 2;
    for (let y = 30; y < 440; y += 22) {
      for (let x = 0; x < 256; x += 28) {
        g.beginPath();
        g.arc(x + ((y / 22) % 2) * 14, y, 13, 0.25, Math.PI - 0.25);
        g.stroke();
      }
    }
  });
}

function billTexture() {
  return canvasTexture(256, 128, (g) => {
    const grd = g.createLinearGradient(0, 0, 256, 0);
    grd.addColorStop(0, "#7c8876"); // olive-grey base
    grd.addColorStop(0.55, "#9ea596"); // pale greenish-grey shaft
    grd.addColorStop(0.85, "#879082"); // mottled spatula
    grd.addColorStop(1, "#666e64"); // darker paddle rim
    g.fillStyle = grd;
    g.fillRect(0, 0, 256, 128);
    // subtle mottled bands characteristic of a spoonbill's bill
    for (let x = 22; x < 245; x += 18) {
      g.fillStyle = x % 36 === 0 ? "rgba(62,70,58,0.22)" : "rgba(220,226,210,0.22)";
      g.fillRect(x, 0, 7, 128);
    }
    // central culmen ridge
    g.strokeStyle = "rgba(235,240,226,0.45)";
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(0, 64);
    g.lineTo(235, 64);
    g.stroke();
  });
}

// Sculpted 3D cambered airfoil wing panel: root at z=0, tip at z=len,
// leading edge toward +x, smooth airfoil camber and organic sweep.
function panel(len: number, rootChord: number, tipChord: number, sweep: number, tipSweepCurve = 0, tipDrop = 0) {
  const g = new THREE.PlaneGeometry(1, 1, 18, 6);
  const pos = g.attributes.position;
  const uv = g.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const u = uv.getX(i); // 0 root -> 1 tip
    const v = uv.getY(i); // 1 leading -> 0 trailing
    const s = 1 - v; // 0 leading -> 1 trailing
    const chord = THREE.MathUtils.lerp(rootChord, tipChord, Math.pow(u, 0.92));
    const leadSweep = -u * sweep - Math.pow(u, 2.2) * tipSweepCurve;
    const camber = Math.sin(Math.pow(s, 0.72) * Math.PI) * (0.03 * (1 - 0.55 * u));
    const arch = Math.sin(u * Math.PI) * 0.018 - u * u * tipDrop;
    pos.setXYZ(i, 0.055 + leadSweep - s * chord, arch + camber - s * 0.012, u * len);
  }
  g.computeVertexNormals();
  return g;
}

// Tapered curved primary flight feather pointing along +x (rotated onto wingtip)
function primaryFeather() {
  const s = new THREE.Shape();
  s.moveTo(0, -0.016);
  s.bezierCurveTo(0.08, -0.021, 0.17, -0.013, 0.23, 0);
  s.bezierCurveTo(0.17, 0.013, 0.08, 0.021, 0, 0.016);
  s.closePath();
  const g = new THREE.ShapeGeometry(s, 10);
  g.rotateX(-Math.PI / 2);
  // subtle aeroelastic upward curl at the very feather tip
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    pos.setY(i, pos.getY(i) + x * x * 0.52);
  }
  g.computeVertexNormals();
  return g;
}

// Sculpted variable-radius curved neck tapering smoothly from broad white chest
// to slender upper neck behind the bare greenish head.
function taperedNeck() {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.24, 0.008, 0),
    new THREE.Vector3(0.36, 0.026, 0),
    new THREE.Vector3(0.47, 0.035, 0),
    new THREE.Vector3(0.575, 0.038, 0),
  ]);
  const segs = 22, radSegs = 14;
  const frames = curve.computeFrenetFrames(segs, false);
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const p = curve.getPointAt(t);
    const r = THREE.MathUtils.lerp(0.056, 0.024, Math.pow(t, 0.72));
    const N = frames.normals[i], B = frames.binormals[i];
    for (let j = 0; j <= radSegs; j++) {
      const a = (j / radSegs) * Math.PI * 2;
      const ca = Math.cos(a), sa = Math.sin(a);
      positions.push(
        p.x + r * (ca * N.x + sa * B.x),
        p.y + r * 0.92 * (ca * N.y + sa * B.y),
        p.z + r * (ca * N.z + sa * B.z),
      );
      uvs.push(j / radSegs, t);
    }
  }
  const stride = radSegs + 1;
  for (let i = 0; i < segs; i++) {
    for (let j = 0; j < radSegs; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

// One sculpted tail feather (rectrix) pointing along -x
function tailFeather() {
  const s = new THREE.Shape();
  s.moveTo(0, -0.014);
  s.bezierCurveTo(-0.07, -0.026, -0.17, -0.028, -0.21, 0);
  s.bezierCurveTo(-0.17, 0.028, -0.07, 0.026, 0, 0.014);
  s.closePath();
  const g = new THREE.ShapeGeometry(s, 8);
  g.rotateX(-Math.PI / 2);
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
        [0.001, -0.35],
        [0.048, -0.3],
        [0.098, -0.18],
        [0.122, -0.02],
        [0.114, 0.13],
        [0.078, 0.24],
        [0.046, 0.3],
      ].map(([r, y]) => new THREE.Vector2(r, y)),
    ).getPoints(36);
    const body = new THREE.LatheGeometry(prof, 28);
    body.rotateZ(-Math.PI / 2);
    body.scale(1, 0.84, 0.96);

    const billShape = new THREE.Shape();
    billShape.moveTo(0, -0.014);
    billShape.bezierCurveTo(0.06, -0.012, 0.13, -0.009, 0.165, -0.01);
    billShape.bezierCurveTo(0.2, -0.036, 0.252, -0.036, 0.26, 0);
    billShape.bezierCurveTo(0.252, 0.036, 0.2, 0.036, 0.165, 0.01);
    billShape.bezierCurveTo(0.13, 0.009, 0.06, 0.012, 0, 0.014);
    billShape.closePath();
    const bill = new THREE.ExtrudeGeometry(billShape, {
      depth: 0.009,
      bevelEnabled: true,
      bevelThickness: 0.0035,
      bevelSize: 0.003,
      bevelSegments: 4,
      curveSegments: 16,
    });
    bill.rotateX(Math.PI / 2);
    bill.translate(0, 0.0045, 0);
    // normalize UVs on extruded bill to [0..1] along its length
    const bPos = bill.attributes.position;
    const bUv = bill.attributes.uv;
    for (let i = 0; i < bPos.count; i++) {
      bUv.setXY(i, THREE.MathUtils.clamp(bPos.getX(i) / 0.265, 0, 1), THREE.MathUtils.clamp((bPos.getZ(i) + 0.04) / 0.08, 0, 1));
    }

    return {
      body,
      neck: taperedNeck(),
      bill,
      primary: primaryFeather(),
      tailFeather: tailFeather(),
      arm: panel(0.37, 0.28, 0.23, 0.025, 0, 0.004),
      hand: panel(0.31, 0.23, 0.125, 0.085, 0.025, 0.012),
      mats: {
        arm: lam(featherTexture("arm"), "#ffffff", 0.82, true),
        hand: lam(featherTexture("hand"), "#ffffff", 0.82, true),
        body: lam(bodyTexture(), "#ffffff", 0.86, false),
        neck: lam(null, "#fcf3f5", 0.88),
        nape: lam(null, "#1d1b22", 0.72),
        head: lam(null, "#8ea67a", 0.65),
        bill: lam(billTexture(), "#ffffff", 0.42, false),
        tail: lam(null, "#ee9b52", 0.84, true),
        tailWarm: lam(null, "#f4b168", 0.84, true),
        tibia: lam(null, "#f2b6c8", 0.85),
        leg: lam(null, "#b82d49", 0.55),
        eye: lam(null, "#cf1e28", 0.2),
        pupil: lam(null, "#110e12", 0.15),
        tip: lam(null, "#e8789b", 0.84, true),
      },
    };
  }, []);
  const { mats } = parts;
  useFrame((st) => {
    const t = st.clock.elapsedTime;
    const u = ((t + period * 0.35) % period) / period; // starts already in view
    // 4.5 s cycle: ~1.8 s of slow deep flaps, then a graceful glide with gentle dihedral
    const c = t % 4.5;
    const flapping = c < 1.8;
    const ph = (c / 1.8) * Math.PI * 3;
    const armAngle = flapping ? Math.sin(ph) * 0.52 : 0.09;
    // the hand lags the arm, folds slightly on the upstroke, and twists gently on downstroke
    const handAngle = flapping ? Math.sin(ph - 0.72) * 0.38 - (Math.cos(ph) > 0 ? 0 : 0.16) : 0.04;
    const handTwist = flapping ? Math.cos(ph - 0.5) * 0.12 : 0.02;
    if (root.current) {
      root.current.position.lerpVectors(FROM, TO, u);
      root.current.position.y += Math.sin(t * 0.3) * 0.5 - (flapping ? Math.sin(ph) * 0.035 : 0);
      root.current.rotation.set(0, Math.atan2(-(TO.z - FROM.z), TO.x - FROM.x), Math.sin(t * 0.3 + 1) * 0.05);
    }
    [1, -1].forEach((s, i) => {
      const a = arms.current[i];
      const h = hands.current[i];
      if (a) a.rotation.x = -s * armAngle;
      if (h) {
        h.rotation.x = -handAngle; // inside the mirrored group: same sign both sides
        h.rotation.z = handTwist;
      }
    });
  });
  return (
    <group ref={root} scale={2.3} userData={{ dynamic: true }}>
      <mesh geometry={parts.body} material={mats.body} />
      <mesh geometry={parts.neck} material={mats.neck} />
      {/* characteristic thin black hindneck/nape band of adult breeding roseate spoonbill */}
      <mesh material={mats.nape} position={[0.562, 0.058, 0]} rotation={[0, 0, -0.35]} scale={[0.036, 0.016, 0.028]}>
        <sphereGeometry args={[1, 14, 10]} />
      </mesh>
      {/* bare greenish-gold head, ruby eyes with dark pupils, beveled mottled spoon bill */}
      <mesh material={mats.head} position={[0.608, 0.04, 0]} scale={[0.068, 0.046, 0.042]}>
        <sphereGeometry args={[1, 24, 18]} />
      </mesh>
      {[-1, 1].map((s) => (
        <group key={s} position={[0.632, 0.051, s * 0.035]}>
          <mesh material={mats.eye}>
            <sphereGeometry args={[0.0082, 12, 10]} />
          </mesh>
          <mesh material={mats.pupil} position={[0.003, 0, s * 0.0055]}>
            <sphereGeometry args={[0.0042, 8, 6]} />
          </mesh>
        </group>
      ))}
      <mesh geometry={parts.bill} material={mats.bill} position={[0.648, 0.034, 0]} rotation={[0, 0, -0.075]} />

      {/* fanned tawny-orange tail: 7 overlapping sculpted rectrices */}
      <group position={[-0.3, 0.004, 0]} rotation={[0, 0, 0.03]}>
        {[-3, -2, -1, 0, 1, 2, 3].map((k) => (
          <mesh
            key={k}
            geometry={parts.tailFeather}
            material={Math.abs(k) % 2 === 0 ? mats.tail : mats.tailWarm}
            position={[Math.abs(k) * 0.006, -Math.abs(k) * 0.002, k * 0.008]}
            rotation={[0, k * 0.135, 0]}
          />
        ))}
      </group>

      {/* trailing crimson legs: feathered tibia -> slender tarsus -> connected splayed toes */}
      {[-0.028, 0.028].map((zz) => (
        <group key={zz} position={[0, 0, zz]}>
          {/* feathered upper tibia */}
          <mesh material={mats.tibia} position={[-0.31, -0.024, 0]} rotation={[0, 0, Math.PI / 2 - 0.14]}>
            <cylinderGeometry args={[0.011, 0.018, 0.11, 10]} />
          </mesh>
          {/* long slender carmine tarsus */}
          <mesh material={mats.leg} position={[-0.49, -0.044, 0]} rotation={[0, 0, Math.PI / 2 - 0.09]}>
            <cylinderGeometry args={[0.0055, 0.0085, 0.28, 10]} />
          </mesh>
          {/* foot joint + splayed trailing toes connected directly to tarsus tip */}
          <group position={[-0.625, -0.056, 0]}>
            {[-0.24, 0, 0.24].map((a) => (
              <mesh
                key={a}
                material={mats.leg}
                position={[-Math.cos(a) * 0.032, -0.003, Math.sin(a) * 0.032]}
                rotation={[0, -a, Math.PI / 2 - 0.08]}
              >
                <cylinderGeometry args={[0.0022, 0.004, 0.068, 6]} />
              </mesh>
            ))}
          </group>
        </group>
      ))}

      {/* wings: sculpted cambered arm (carmine shoulder) -> seamless jointed hand -> 7 tapered upturned primaries */}
      {[1, -1].map((s, i) => (
        <group key={s} ref={(g) => { arms.current[i] = g; }} position={[0.08, 0.052, s * 0.072]}>
          <group scale={[1, 1, s]}>
            <mesh geometry={parts.arm} material={mats.arm} />
            <group position={[-0.025, -0.004, 0.362]}>
              <group ref={(g) => { hands.current[i] = g; }}>
                <mesh geometry={parts.hand} material={mats.hand} />
                {[0, 1, 2, 3, 4, 5, 6].map((f) => (
                  <mesh
                    key={f}
                    geometry={parts.primary}
                    material={mats.tip}
                    position={[-0.062 - f * 0.022, -0.002 * f, 0.292 - f * 0.012]}
                    rotation={[0.05 * (3 - f), -Math.PI / 2 + 0.32 - f * 0.145, 0]}
                    scale={[1 - f * 0.045, 1, 1]}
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
