import { Tube } from "./Primitives";
import { Wheel } from "./Environment";
import type { V3 } from "./palette";

// Ocee (Dec 21): one bike in the rack gets a Moebius twist. A tall, skinny
// frame, a big front wheel and a little sun canopy on a pole over the
// saddle. Same scale and parking spot as the other city bikes.
const WHEEL_R = 0.33; // Wheel's own radius

function ScaledWheel({ x, r }: { x: number; r: number }) {
  return (
    <group position={[x, 0, 0]} scale={r / WHEEL_R}>
      <Wheel x={0} />
    </group>
  );
}

export function MoebiusBike({
  position,
  rotation = 0,
  color = "#b388eb",
  accent = "#fff6ec",
  canopy = "#fff6ec",
  fringe = "#ff7b6b",
  lean = 0,
}: {
  position: V3;
  rotation?: number;
  color?: string;
  accent?: string;
  canopy?: string;
  fringe?: string;
  lean?: number;
}) {
  const rear: V3 = [-0.5, 0.3, 0];
  const front: V3 = [0.56, 0.46, 0];
  const bb: V3 = [-0.05, 0.32, 0];
  const seatTop: V3 = [-0.17, 1.08, 0];
  const headTop: V3 = [0.37, 1.16, 0];
  const headBot: V3 = [0.42, 0.96, 0];
  const steel = "#cfcfd6";
  return (
    <group position={position} rotation={[lean, rotation, 0]}>
      <ScaledWheel x={rear[0]} r={0.3} />
      <ScaledWheel x={front[0]} r={0.46} />
      {/* skinny tall frame */}
      <Tube a={bb} b={seatTop} r={0.017} c={color} />
      <Tube a={bb} b={headBot} r={0.019} c={color} />
      <Tube a={[-0.16, 1.0, 0]} b={[0.4, 1.06, 0]} r={0.014} c={color} />
      <Tube a={headBot} b={headTop} r={0.026} c={color} />
      {[-0.04, 0.04].map((z) => (
        <group key={z}>
          <Tube a={[bb[0], bb[1], z]} b={[rear[0], rear[1], z]} r={0.01} c={color} />
          <Tube a={[-0.16, 1.0, z * 0.6]} b={[rear[0], rear[1], z]} r={0.009} c={color} />
          <Tube a={[headBot[0], headBot[1], z * 0.8]} b={[front[0], front[1], z * 1.3]} r={0.012} c={color} />
        </group>
      ))}
      {/* tall stem and swept-up bars */}
      <Tube a={headTop} b={[0.33, 1.34, 0]} r={0.013} c={steel} metal={0.8} />
      <Tube a={[0.33, 1.34, -0.22]} b={[0.33, 1.34, 0.22]} r={0.011} c={steel} metal={0.8} />
      {[-1, 1].map((s) => (
        <Tube key={s} a={[0.33, 1.34, 0.22 * s]} b={[0.22, 1.41, 0.27 * s]} r={0.018} c={accent} metal={0} />
      ))}
      {/* seat post and saddle */}
      <Tube a={seatTop} b={[-0.2, 1.22, 0]} r={0.011} c={steel} metal={0.8} />
      <mesh position={[-0.2, 1.24, 0]} scale={[1.5, 0.35, 0.8]} castShadow>
        <sphereGeometry args={[0.085, 14, 8]} />
        <meshStandardMaterial color={accent} roughness={0.6} />
      </mesh>
      {/* chainring and chain */}
      <mesh position={[bb[0], bb[1], 0.055]}>
        <torusGeometry args={[0.075, 0.009, 6, 24]} />
        <meshStandardMaterial color="#b8b8c2" metalness={0.9} roughness={0.25} />
      </mesh>
      <Tube a={[bb[0], bb[1] + 0.075, 0.055]} b={[rear[0], rear[1] + 0.04, 0.055]} r={0.005} c="#555" metal={0.6} />
      <Tube a={[bb[0], bb[1] - 0.075, 0.055]} b={[rear[0], rear[1] - 0.04, 0.055]} r={0.005} c="#555" metal={0.6} />
      {/* rear rack, and the canopy pole rising from it */}
      <Tube a={[-0.18, 0.74, 0]} b={[-0.58, 0.72, 0]} r={0.008} c={steel} metal={0.8} />
      <Tube a={[-0.58, 0.72, 0]} b={rear} r={0.008} c={steel} metal={0.8} />
      <Tube a={[-0.5, 0.72, 0]} b={[-0.3, 1.78, 0]} r={0.011} c={color} />
      {/* little sun canopy: a shallow eight-sided shade with a coral fringe */}
      <group position={[-0.3, 1.8, 0]} rotation={[0, 0, -0.12]}>
        <mesh castShadow>
          <coneGeometry args={[0.36, 0.13, 8]} />
          <meshStandardMaterial color={canopy} roughness={0.8} />
        </mesh>
        <mesh position={[0, -0.065, 0]} rotation={[Math.PI / 2, 0, Math.PI / 8]}>
          <torusGeometry args={[0.36, 0.014, 4, 8]} />
          <meshStandardMaterial color={fringe} roughness={0.8} />
        </mesh>
        <mesh position={[0, 0.08, 0]}>
          <sphereGeometry args={[0.025, 8, 6]} />
          <meshStandardMaterial color={fringe} roughness={0.6} />
        </mesh>
      </group>
      {/* headlight */}
      <mesh position={[0.45, 1.06, 0]}>
        <sphereGeometry args={[0.028, 10, 8]} />
        <meshBasicMaterial color="#fff6c2" toneMapped={false} />
      </mesh>
    </group>
  );
}
