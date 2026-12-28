import { useMemo } from "react";
import { canvasTexture } from "./Primitives";
import type { V3 } from "./palette";

// ── Map of the Americas ───────────────────────────────────────────
// Hand-traced (lon, lat) outlines, drawn on a vintage-style poster with pins
// for the Kiosco corridor: Miami, Mexico City and Buenos Aires.
const AMERICAS: [number, number][] = [
  [-168, 66], [-162, 70], [-150, 71], [-140, 70], [-128, 70], [-115, 68], [-100, 68], [-95, 72], [-85, 70], [-80, 73],
  [-70, 67], [-62, 60], [-58, 54], [-56, 50], [-60, 46], [-66, 44], [-70, 42], [-74, 40], [-76, 36], [-80, 32],
  [-81, 28], [-80, 25.5], [-82, 27], [-83, 29.5], [-88, 30.5], [-94, 29.5], [-97, 26], [-97.5, 22], [-96, 19],
  [-94, 18.5], [-91, 19], [-90.5, 21], [-87, 21.5], [-88, 16], [-84, 15.5], [-83.5, 11], [-81, 9], [-78, 9],
  [-77, 8], [-75, 10.5], [-71, 12], [-64, 10.5], [-60, 8.5], [-55, 6], [-51, 4], [-50, 0], [-44, -2.5], [-38, -4],
  [-35, -7], [-35, -9], [-39, -14], [-39, -18], [-41, -22], [-45, -23.5], [-48, -26], [-52, -32], [-56, -35],
  [-58, -38], [-62, -39], [-65, -41], [-65, -45], [-68, -50], [-69, -52], [-68, -55], [-72, -54], [-74, -50],
  [-75, -45], [-73, -40], [-73, -35], [-71, -30], [-70, -20], [-70, -18], [-76, -14], [-81, -6], [-80, -2],
  [-80, 1], [-78, 4], [-77.5, 7], [-80, 7.5], [-83, 8.5], [-86, 11], [-88, 13], [-92, 14.5], [-95, 16], [-100, 17],
  [-105, 20], [-105.5, 22.5], [-109.5, 23], [-112, 26], [-115, 30], [-117, 32.5], [-120, 34.5], [-122.5, 37.5],
  [-124, 40], [-124, 46], [-124.5, 48.5], [-128, 51], [-133, 55], [-137, 58.5], [-142, 60], [-148, 60.5], [-152, 58],
  [-157, 57], [-163, 55], [-158, 58.5], [-162, 60], [-165, 62.5],
];
const GREENLAND: [number, number][] = [
  [-73, 78], [-60, 82], [-30, 83], [-20, 80], [-20, 72], [-25, 68], [-40, 63], [-45, 60], [-52, 64], [-55, 70], [-65, 76],
];
const CUBA: [number, number][] = [[-85, 22], [-80, 23.2], [-74, 20.2], [-77, 19.8], [-82, 21.6]];
const HUDSON: [number, number][] = [
  [-95, 60], [-94, 58.5], [-88, 56], [-82, 53], [-79, 55], [-77, 60], [-78, 62.5], [-86, 64], [-90, 64], [-95, 62],
];
const PINS: [string, number, number][] = [
  ["Miami", -80.2, 25.8],
  ["CDMX", -99.1, 19.4],
  ["Buenos Aires", -58.4, -34.6],
];

function useAmericasMap() {
  return useMemo(
    () =>
      canvasTexture(512, 720, (g) => {
        const W = 512, H = 720, pad = 34;
        const L = -172, R = -18, T = 86, B = -58;
        const px = (lon: number) => pad + ((lon - L) / (R - L)) * (W - 2 * pad);
        const py = (lat: number) => pad + 40 + ((T - lat) / (T - B)) * (H - 2 * pad - 70);
        // aged paper + sea
        g.fillStyle = "#f3e6cc";
        g.fillRect(0, 0, W, H);
        g.fillStyle = "#9fd8d0";
        g.fillRect(pad, pad + 40, W - 2 * pad, H - 2 * pad - 70);
        // graticule
        g.strokeStyle = "rgba(255,255,255,0.55)";
        g.lineWidth = 1;
        for (let lon = -160; lon <= -20; lon += 20) {
          g.beginPath(); g.moveTo(px(lon), py(T)); g.lineTo(px(lon), py(B)); g.stroke();
        }
        for (let lat = -40; lat <= 80; lat += 20) {
          g.beginPath(); g.moveTo(px(L), py(lat)); g.lineTo(px(R), py(lat)); g.stroke();
        }
        g.strokeStyle = "rgba(255,120,120,0.6)";
        g.setLineDash([6, 5]);
        g.beginPath(); g.moveTo(px(L), py(0)); g.lineTo(px(R), py(0)); g.stroke();
        g.setLineDash([]);
        const poly = (pts: [number, number][], fill: string) => {
          g.beginPath();
          pts.forEach(([lo, la], i) => (i ? g.lineTo(px(lo), py(la)) : g.moveTo(px(lo), py(la))));
          g.closePath();
          g.fillStyle = fill;
          g.fill();
          g.strokeStyle = "#7a4a3a";
          g.lineWidth = 2;
          g.stroke();
        };
        poly(AMERICAS, "#f4a582");
        poly(GREENLAND, "#f7d9c4");
        poly(CUBA, "#f4a582");
        poly(HUDSON, "#9fd8d0");
        // the Kiosco corridor
        g.strokeStyle = "#d6336f";
        g.lineWidth = 2.5;
        g.setLineDash([5, 5]);
        g.beginPath();
        PINS.forEach(([, lo, la], i) => (i ? g.lineTo(px(lo), py(la)) : g.moveTo(px(lo), py(la))));
        g.stroke();
        g.setLineDash([]);
        g.font = "bold 17px Georgia, serif";
        PINS.forEach(([name, lo, la]) => {
          g.fillStyle = "#d6336f";
          g.beginPath(); g.arc(px(lo), py(la), 7, 0, Math.PI * 2); g.fill();
          g.fillStyle = "#fff"; g.beginPath(); g.arc(px(lo), py(la), 2.5, 0, Math.PI * 2); g.fill();
          g.fillStyle = "#2a1b3d";
          g.fillText(name, px(lo) + 11, py(la) + 6);
        });
        // title + frame
        g.fillStyle = "#2a1b3d";
        g.font = "bold 34px Georgia, serif";
        g.textAlign = "center";
        g.fillText("LAS AMÉRICAS", W / 2, pad + 26);
        g.font = "italic 16px Georgia, serif";
        g.fillText("Miami · CDMX · Buenos Aires", W / 2, H - pad + 4);
        g.strokeStyle = "#2a1b3d";
        g.lineWidth = 3;
        g.strokeRect(pad - 10, pad - 10, W - 2 * pad + 20, H - 2 * pad + 20);
      }),
    [],
  );
}

export function AmericasMap({ p, ry }: { p: V3; ry: number }) {
  const tex = useAmericasMap();
  return (
    <group position={p} rotation={[0, ry, 0]}>
      {/* thin wooden frame, poster. The frame is flat: its thin side was under a
          pixel wide, and its ink came out as dashes crawling up the edge */}
      <mesh position={[0, 0, -0.002]}>
        <planeGeometry args={[0.84, 1.16]} />
        <meshStandardMaterial color="#8a5a3c" roughness={0.6} />
      </mesh>
      <mesh>
        <planeGeometry args={[0.78, 1.1]} />
        <meshStandardMaterial map={tex} roughness={0.85} />
      </mesh>
      {/* small flag stickers slapped on the poster's right edge */}
      <FlagSticker code="ca" p={[0.318, 0.312, 0.004]} rz={0.12} />
      <FlagSticker code="us" p={[0.328, 0.16, 0.005]} rz={-0.08} />
      <FlagSticker code="ar" p={[0.31, 0.004, 0.006]} rz={0.18} />
    </group>
  );
}

// A small glossy vinyl sticker of a flag, with a white die-cut border
// (50% bigger, Ocee, Dec 24).
function FlagSticker({ code, p, rz }: { code: "ca" | "us" | "ar"; p: V3; rz: number }) {
  const tex = useMemo(
    () =>
      canvasTexture(160, 112, (g) => {
        g.fillStyle = "#ffffff";
        g.beginPath();
        g.roundRect(0, 0, 160, 112, 14);
        g.fill();
        g.save();
        g.translate(10, 10);
        g.beginPath();
        g.roundRect(0, 0, 140, 92, 6);
        g.clip();
        FLAG_DRAW[code](g, 140, 92);
        g.restore();
      }),
    [code],
  );
  return (
    <mesh position={p} rotation={[0, 0, rz]}>
      <planeGeometry args={[0.165, 0.1155]} />
      <meshStandardMaterial map={tex} roughness={0.25} transparent />
    </mesh>
  );
}

// ── Flags: Canada, USA, Argentina ─────────────────────────────────
function maple(g: CanvasRenderingContext2D, cx: number, cy: number, s: number) {
  // simplified 11-point maple leaf
  const pts = [
    [0, -1], [0.12, -0.72], [0.3, -0.8], [0.25, -0.42], [0.62, -0.62], [0.55, -0.42], [0.9, -0.3], [0.78, -0.18],
    [0.84, 0.05], [0.45, 0.05], [0.5, 0.3], [0.08, 0.22], [0.06, 0.62], [-0.06, 0.62], [-0.08, 0.22], [-0.5, 0.3],
    [-0.45, 0.05], [-0.84, 0.05], [-0.78, -0.18], [-0.9, -0.3], [-0.55, -0.42], [-0.62, -0.62], [-0.25, -0.42],
    [-0.3, -0.8], [-0.12, -0.72],
  ];
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(cx + x * s, cy + y * s) : g.moveTo(cx + x * s, cy + y * s)));
  g.closePath();
  g.fill();
}
const FLAG_DRAW: Record<string, (g: CanvasRenderingContext2D, w: number, h: number) => void> = {
  ca: (g, w, h) => {
    g.fillStyle = "#fff"; g.fillRect(0, 0, w, h);
    g.fillStyle = "#d52b1e"; g.fillRect(0, 0, w / 4, h); g.fillRect((3 * w) / 4, 0, w / 4, h);
    maple(g, w / 2, h / 2 + 4, h * 0.36);
  },
  us: (g, w, h) => {
    for (let i = 0; i < 13; i++) { g.fillStyle = i % 2 ? "#fff" : "#b22234"; g.fillRect(0, (i * h) / 13, w, h / 13 + 1); }
    g.fillStyle = "#3c3b6e"; g.fillRect(0, 0, w * 0.4, (h * 7) / 13);
    g.fillStyle = "#fff";
    for (let r = 0; r < 9; r++)
      for (let c = 0; c < (r % 2 ? 5 : 6); c++) {
        g.beginPath();
        g.arc(((c + (r % 2 ? 1 : 0.5)) * w * 0.4) / 6.2, ((r + 0.7) * (h * 7) / 13) / 9.6, 2.6, 0, Math.PI * 2);
        g.fill();
      }
  },
  ar: (g, w, h) => {
    g.fillStyle = "#74acdf"; g.fillRect(0, 0, w, h);
    g.fillStyle = "#fff"; g.fillRect(0, h / 3, w, h / 3);
    // Sol de Mayo
    g.strokeStyle = "#f6b40e"; g.lineWidth = 2;
    for (let i = 0; i < 32; i++) {
      const a = (i / 32) * Math.PI * 2, r1 = h * 0.1, r2 = h * (i % 2 ? 0.15 : 0.18);
      g.beginPath(); g.moveTo(w / 2 + Math.cos(a) * r1, h / 2 + Math.sin(a) * r1); g.lineTo(w / 2 + Math.cos(a) * r2, h / 2 + Math.sin(a) * r2); g.stroke();
    }
    g.fillStyle = "#f6b40e"; g.beginPath(); g.arc(w / 2, h / 2, h * 0.09, 0, Math.PI * 2); g.fill();
    g.strokeStyle = "#85340a"; g.lineWidth = 1; g.stroke();
  },
};
