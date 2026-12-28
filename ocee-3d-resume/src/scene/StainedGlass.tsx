import { useMemo } from "react";
import { Beautyberry } from "./NativePlants";
import * as THREE from "three";
import { light } from "./daylight";
import { Leaves, Tube } from "./Primitives";

// Stained-glass window beside the front door (Ocee, Dec 21), in the spirit of
// the vitrales in Córdoba's neo-Gothic churches: jewel-toned cells of cobalt,
// ruby, amber and emerald held in dark lead lines, with a tiled border. The
// motif is solarpunk: a sunflower whose seed head is a little solar panel,
// throwing rays across the sky, on a stem with leaves and two small flowers.
// The glass is see-through, so the studio room shows behind it.
const LEAD = "#241c2b";
const A = 0.62; // how solid the glass looks; the lead lines are opaque

function rgba(hex: string, a = A) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

function drawGlass(w: number, h: number) {
  const cv = document.createElement("canvas");
  cv.width = w;
  cv.height = h;
  const g = cv.getContext("2d")!;
  g.lineJoin = "round";
  g.lineCap = "round";
  const lead = (lw = 6) => {
    g.strokeStyle = LEAD;
    g.lineWidth = lw;
    g.stroke();
  };
  const B = 34; // border width
  // tiled border, as in church vitrales
  const tiles = ["#b3243a", "#f0a81e", "#2a4fb5", "#2f9e5a"];
  let k = 0;
  const tile = (x: number, y: number, s: number) => {
    g.beginPath();
    g.rect(x, y, s, s);
    g.fillStyle = rgba(tiles[k++ % tiles.length]);
    g.fill();
    lead(4);
  };
  for (let x = 0; x < w; x += B) {
    tile(x, 0, B);
    tile(x, h - B, B);
  }
  for (let y = B; y < h - B; y += B) {
    tile(0, y, B);
    tile(w - B, y, B);
  }
  // sky: rays fanning out from the sun, alternating cobalt and turquoise
  const cx = w / 2, cy = h * 0.36;
  g.save();
  g.beginPath();
  g.rect(B, B, w - 2 * B, h - 2 * B);
  g.clip();
  const rays = 18;
  for (let i = 0; i < rays; i++) {
    const a0 = (i / rays) * Math.PI * 2, a1 = ((i + 1) / rays) * Math.PI * 2;
    g.beginPath();
    g.moveTo(cx, cy);
    g.lineTo(cx + Math.cos(a0) * 900, cy + Math.sin(a0) * 900);
    g.lineTo(cx + Math.cos(a1) * 900, cy + Math.sin(a1) * 900);
    g.closePath();
    g.fillStyle = rgba(i % 2 ? "#2fb5b0" : "#2f56c0");
    g.fill();
    lead(5);
  }
  // a ring of pale glass around the flower, cut into panes
  g.beginPath();
  g.arc(cx, cy, 150, 0, Math.PI * 2);
  g.fillStyle = rgba("#bfe6f2");
  g.fill();
  lead(6);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    g.beginPath();
    g.moveTo(cx + Math.cos(a) * 120, cy + Math.sin(a) * 120);
    g.lineTo(cx + Math.cos(a) * 150, cy + Math.sin(a) * 150);
    lead(4);
  }
  // rolling green hill along the bottom
  g.beginPath();
  g.moveTo(B, h - B);
  g.lineTo(B, h - 150);
  g.quadraticCurveTo(w * 0.3, h - 210, w * 0.55, h - 160);
  g.quadraticCurveTo(w * 0.8, h - 115, w - B, h - 175);
  g.lineTo(w - B, h - B);
  g.closePath();
  g.fillStyle = rgba("#2c8a48");
  g.fill();
  lead(6);
  // stem and leaves
  g.beginPath();
  g.moveTo(cx, cy + 90);
  g.bezierCurveTo(cx - 20, h * 0.6, cx + 20, h * 0.75, cx, h - B);
  g.strokeStyle = LEAD;
  g.lineWidth = 30;
  g.stroke();
  g.strokeStyle = rgba("#3fae5c", 1);
  g.lineWidth = 18;
  g.stroke();
  const leaf = (x: number, y: number, dx: number, dy: number, c: string) => {
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + dx * 0.5 - dy * 0.35, y + dy * 0.5 + dx * 0.35, x + dx, y + dy);
    g.quadraticCurveTo(x + dx * 0.5 + dy * 0.35, y + dy * 0.5 - dx * 0.35, x, y);
    g.fillStyle = rgba(c);
    g.fill();
    lead(6);
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + dx * 0.85, y + dy * 0.85);
    lead(3);
  };
  leaf(cx - 4, h * 0.6, -150, -40, "#3fae5c");
  leaf(cx + 4, h * 0.68, 150, -55, "#2f9e5a");
  leaf(cx - 2, h * 0.77, -120, -20, "#2f9e5a");
  // two small ruby flowers on the hill
  const bloom = (x: number, y: number, r: number) => {
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
      g.beginPath();
      g.ellipse(x + Math.cos(a) * r, y + Math.sin(a) * r, r * 0.85, r * 0.55, a, 0, Math.PI * 2);
      g.fillStyle = rgba("#c8324a");
      g.fill();
      lead(4);
    }
    g.beginPath();
    g.arc(x, y, r * 0.55, 0, Math.PI * 2);
    g.fillStyle = rgba("#f0a81e");
    g.fill();
    lead(4);
  };
  bloom(B + 70, h - 120, 22);
  bloom(w - B - 75, h - 140, 18);
  // sunflower petals, gold and orange
  const petals = 16;
  for (let i = 0; i < petals; i++) {
    const a = (i / petals) * Math.PI * 2;
    g.beginPath();
    g.ellipse(cx + Math.cos(a) * 82, cy + Math.sin(a) * 82, 40, 17, a, 0, Math.PI * 2);
    g.fillStyle = rgba(i % 2 ? "#f08a24" : "#f5c22e");
    g.fill();
    lead(5);
  }
  // seed head as a small solar panel: deep blue cells in a gold grid
  g.beginPath();
  g.arc(cx, cy, 56, 0, Math.PI * 2);
  g.fillStyle = rgba("#23306e", 0.85);
  g.fill();
  g.save();
  g.clip();
  g.strokeStyle = "rgba(240,210,120,0.95)";
  g.lineWidth = 3;
  for (let d = -56; d <= 56; d += 19) {
    g.beginPath();
    g.moveTo(cx + d, cy - 60);
    g.lineTo(cx + d, cy + 60);
    g.moveTo(cx - 60, cy + d);
    g.lineTo(cx + 60, cy + d);
    g.stroke();
  }
  g.restore();
  g.beginPath();
  g.arc(cx, cy, 56, 0, Math.PI * 2);
  lead(7);
  g.restore();
  // outer lead frame
  g.beginPath();
  g.rect(B, B, w - 2 * B, h - 2 * B);
  lead(6);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function StainedGlass({ w, h }: { w: number; h: number }) {
  const mat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        map: drawGlass(512, Math.round((512 * h) / w)),
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    [w, h],
  );
  return (
    <mesh material={mat}>
      <planeGeometry args={[w, h]} />
    </mesh>
  );
}

// A few low-poly things in the studio that show through the glass: a woven
// pendant lamp, a tall potted plant and a framed print on the side wall.
// Positions are in the window group's frame (window centre on the facade).
export function WindowNook({ lite = false }: { lite?: boolean }) {
  return (
    <group>
      {/* pendant lamp: cord, rattan-coloured shade, warm bulb */}
      <Tube a={[-0.05, 3.27, -1.2]} b={[-0.05, 2.35, -1.2]} r={0.006} c="#2a1b3d" metal={0} />
      <mesh position={[-0.05, 2.28, -1.2]}>
        <coneGeometry args={[0.2, 0.18, 10, 1, true]} />
        <meshStandardMaterial color="#d9a066" roughness={0.9} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[-0.05, 2.2, -1.2]}>
        <sphereGeometry args={[0.05, 10, 8]} />
        <meshBasicMaterial color="#ffe2a8" toneMapped={false} />
      </mesh>
      {!lite && <pointLight position={[-0.05, 2.1, -1.2]} intensity={0.55 * light.rooms} distance={7} decay={2} color="#ffcf8c" />}
      {/* tall plant in a terracotta pot, near the window */}
      <mesh position={[0.3, 0.22, -0.75]}>
        <cylinderGeometry args={[0.16, 0.12, 0.4, 10]} />
        <meshStandardMaterial color="#c8653e" roughness={0.9} />
      </mesh>
      {/* American beautyberry, a native Florida shrub (Ocee, Dec 23) */}
      <Tube a={[0.3, 0.4, -0.75]} b={[0.27, 0.85, -0.78]} r={0.015} c="#6b5446" metal={0} />
      <Beautyberry p={[0.28, 0.95, -0.77]} r={0.24} seed={4} />
      {/* framed print on the right inner wall */}
      <group position={[0.57, 1.75, -1.4]} rotation={[0, -Math.PI / 2, 0]}>
        <mesh>
          <boxGeometry args={[0.5, 0.62, 0.025]} />
          <meshStandardMaterial color="#fff6ec" roughness={0.7} />
        </mesh>
        <mesh position={[0, 0.05, 0.014]}>
          <circleGeometry args={[0.13, 16]} />
          <meshStandardMaterial color="#f5a623" roughness={0.8} />
        </mesh>
        <mesh position={[0, -0.16, 0.014]}>
          <planeGeometry args={[0.38, 0.12]} />
          <meshStandardMaterial color="#2ec4b6" roughness={0.8} />
        </mesh>
      </group>
    </group>
  );
}

// Fanlight over the front door (Ocee, Dec 21): small enough to sit fully
// below the solar pergola, with an Art Deco sunburst whose rays are slim
// solar panels, stepped Deco arcs, and a sprouting leaf rising from a half
// sun at the centre. Same glass palette as the stained-glass window.
function drawFanlight(s: number) {
  const cv = document.createElement("canvas");
  cv.width = s;
  cv.height = s;
  const g = cv.getContext("2d")!;
  const c = s / 2;
  const lead = (lw: number) => {
    g.strokeStyle = LEAD;
    g.lineWidth = lw;
    g.stroke();
  };
  // outer turquoise band with three thin gold Deco arcs
  g.beginPath();
  g.arc(c, c, c - 2, Math.PI, 0);
  g.closePath();
  g.fillStyle = "#2fb5b0";
  g.fill();
  g.strokeStyle = "#f0d278";
  g.lineWidth = 3;
  for (const r of [c - 14, c - 24, c - 34]) {
    g.beginPath();
    g.arc(c, c, r, Math.PI, 0);
    g.stroke();
  }
  // sunburst: eleven rays, solar-panel blue and amber glass in turn
  const R = c - 42;
  const n = 11;
  for (let i = 0; i < n; i++) {
    const a0 = Math.PI + (i / n) * Math.PI, a1 = Math.PI + ((i + 1) / n) * Math.PI;
    g.beginPath();
    g.moveTo(c, c);
    g.arc(c, c, R, a0, a1);
    g.closePath();
    const panel = i % 2 === 0;
    g.fillStyle = panel ? "#23306e" : "#f5c22e";
    g.fill();
    if (panel) {
      // cell lines across the panel ray
      g.save();
      g.clip();
      g.strokeStyle = "rgba(240,210,120,0.9)";
      g.lineWidth = 2;
      for (let r = 40; r < R; r += 22) {
        g.beginPath();
        g.arc(c, c, r, a0, a1);
        g.stroke();
      }
      const am = (a0 + a1) / 2;
      g.beginPath();
      g.moveTo(c, c);
      g.lineTo(c + Math.cos(am) * R, c + Math.sin(am) * R);
      g.stroke();
      g.restore();
    }
    g.beginPath();
    g.moveTo(c, c);
    g.arc(c, c, R, a0, a1);
    g.closePath();
    lead(5);
  }
  // little leaves between the rays, near their outer ends
  for (let i = 1; i < n; i++) {
    const a = Math.PI + (i / n) * Math.PI;
    const x = c + Math.cos(a) * R * 0.8, y = c + Math.sin(a) * R * 0.8;
    g.beginPath();
    g.ellipse(x, y, 15, 7, a, 0, Math.PI * 2);
    g.fillStyle = "#3fae5c";
    g.fill();
    lead(3);
  }
  // stepped half sun at the centre
  for (const [r, col] of [
    [s * 0.2, "#f08a24"],
    [s * 0.15, "#f5a623"],
    [s * 0.1, "#ffd166"],
  ] as const) {
    g.beginPath();
    g.arc(c, c, r, Math.PI, 0);
    g.closePath();
    g.fillStyle = col;
    g.fill();
    lead(4);
  }
  // sprout: a stem and two leaves rising out of the sun
  g.beginPath();
  g.moveTo(c, c);
  g.lineTo(c, c - s * 0.17);
  g.strokeStyle = LEAD;
  g.lineWidth = 12;
  g.stroke();
  g.strokeStyle = "#3fae5c";
  g.lineWidth = 6;
  g.stroke();
  for (const sd of [-1, 1]) {
    const x = c, y = c - s * 0.13;
    const dx = sd * s * 0.11, dy = -s * 0.07;
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + dx * 0.5 - dy * 0.4, y + dy * 0.5 + dx * 0.4 * sd * sd, x + dx, y + dy);
    g.quadraticCurveTo(x + dx * 0.5 + dy * 0.4, y + dy * 0.5 - dx * 0.4, x, y);
    g.fillStyle = sd < 0 ? "#3fae5c" : "#2f9e5a";
    g.fill();
    lead(4);
  }
  // outer lead edge and base line
  g.beginPath();
  g.arc(c, c, c - 3, Math.PI, 0);
  g.closePath();
  lead(6);
  g.beginPath();
  g.arc(c, c, R, Math.PI, 0);
  lead(5);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function DecoFanlight({ r }: { r: number }) {
  const mat = useMemo(() => new THREE.MeshBasicMaterial({ map: drawFanlight(512) }), []);
  return (
    <mesh material={mat}>
      <circleGeometry args={[r, 40, 0, Math.PI]} />
    </mesh>
  );
}
