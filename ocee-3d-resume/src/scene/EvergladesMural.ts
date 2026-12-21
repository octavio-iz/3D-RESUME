import { weather } from "./DecoMural";

// The second mural, on the house's right side wall (Ocee, Dec 21): protecting
// the Everglades, in the same three influences as the first one. Art Deco for
// the stepped frame, the sunburst and the lettered plaque; solarpunk for the
// people in it (a solar canoe gliding down the slough, a ranger with a water
// sampling pole); Moebius for the drawing: flat pastel fields, clean ink
// lines and a wide, quiet horizon. Sawgrass "river of grass" runs to a low
// sun, with cypress domes, mangroves, a spoonbill, egrets and a gator.
// Drawn in 1500 × 1020 units (left edge = the street end of the wall).
const INK = "#2a1b3d";
const GOLD = "#d9b45a";
const TEAL = "#1f5a5a";
const DEEP = "#174646";
const CREAM = "#fff1dc";
const TERRA = "#b8694c";
const LILAC = "#c7b3dd";
const MINT = "#9fd8c9";
const SAGE = "#6f9874";
const GRASS = "#c9b77a";
const GRASS2 = "#a9a865";
const PINK = "#f29bb2";

export function drawEvergladesMural(g: CanvasRenderingContext2D) {
  const W = 1500, H = 1020;
  g.lineJoin = "round";
  g.lineCap = "round";
  const ink = (lw = 4) => {
    g.strokeStyle = INK;
    g.lineWidth = lw;
    g.stroke();
  };
  const fillInk = (c: string, lw = 4) => {
    g.fillStyle = c;
    g.fill();
    ink(lw);
  };

  // ── frame: deep teal band, stepped Deco corners, thin gold lines ──
  const F = 58, S = 34;
  const panel = () => {
    const x0 = F, y0 = F, x1 = W - F, y1 = H - F;
    g.beginPath();
    g.moveTo(x0 + 2 * S, y0);
    g.lineTo(x1 - 2 * S, y0);
    g.lineTo(x1 - 2 * S, y0 + S);
    g.lineTo(x1 - S, y0 + S);
    g.lineTo(x1 - S, y0 + 2 * S);
    g.lineTo(x1, y0 + 2 * S);
    g.lineTo(x1, y1 - 2 * S);
    g.lineTo(x1 - S, y1 - 2 * S);
    g.lineTo(x1 - S, y1 - S);
    g.lineTo(x1 - 2 * S, y1 - S);
    g.lineTo(x1 - 2 * S, y1);
    g.lineTo(x0 + 2 * S, y1);
    g.lineTo(x0 + 2 * S, y1 - S);
    g.lineTo(x0 + S, y1 - S);
    g.lineTo(x0 + S, y1 - 2 * S);
    g.lineTo(x0, y1 - 2 * S);
    g.lineTo(x0, y0 + 2 * S);
    g.lineTo(x0 + S, y0 + 2 * S);
    g.lineTo(x0 + S, y0 + S);
    g.lineTo(x0 + 2 * S, y0 + S);
    g.closePath();
  };
  g.fillStyle = TEAL;
  g.fillRect(0, 0, W, H);
  g.fillStyle = SAGE;
  g.fillRect(14, 14, W - 28, H - 28);
  g.fillStyle = TEAL;
  g.fillRect(26, 26, W - 52, H - 52);
  g.strokeStyle = GOLD;
  g.lineWidth = 3;
  g.strokeRect(20, 20, W - 40, H - 40);
  g.strokeRect(38, 38, W - 76, H - 76);
  g.fillStyle = GOLD;
  for (let x = 160; x < W - 140; x += 120)
    for (const y of [32, H - 32]) {
      g.beginPath();
      g.moveTo(x - 10, y);
      g.lineTo(x, y - 8);
      g.lineTo(x + 10, y);
      g.lineTo(x, y + 8);
      g.closePath();
      g.fill();
    }

  g.save();
  panel();
  g.clip();

  // ── sky: dawn lilac into peach at the horizon ──
  const HZ = 520; // horizon
  const sky = g.createLinearGradient(0, F, 0, HZ);
  sky.addColorStop(0, "#b9c9ea");
  sky.addColorStop(0.5, "#e9d2e6");
  sky.addColorStop(1, "#f9d3b0");
  g.fillStyle = sky;
  g.fillRect(0, 0, W, HZ);

  // ── low sun with a Deco sunburst ──
  const sx = 1010, sy = HZ;
  g.strokeStyle = GOLD;
  g.lineWidth = 3;
  for (let i = 0; i < 26; i++) {
    const a = Math.PI + 0.06 + (i / 25) * (Math.PI - 0.12);
    g.beginPath();
    g.moveTo(sx + Math.cos(a) * 175, sy + Math.sin(a) * 175);
    g.lineTo(sx + Math.cos(a) * 1300, sy + Math.sin(a) * 1300);
    g.stroke();
  }
  g.fillStyle = "rgba(255,246,220,0.32)";
  for (let i = 0; i < 25; i += 2) {
    const a0 = Math.PI + 0.06 + (i / 25) * (Math.PI - 0.12);
    const a1 = Math.PI + 0.06 + ((i + 1) / 25) * (Math.PI - 0.12);
    g.beginPath();
    g.moveTo(sx + Math.cos(a0) * 175, sy + Math.sin(a0) * 175);
    g.lineTo(sx + Math.cos(a0) * 1300, sy + Math.sin(a0) * 1300);
    g.lineTo(sx + Math.cos(a1) * 1300, sy + Math.sin(a1) * 1300);
    g.lineTo(sx + Math.cos(a1) * 175, sy + Math.sin(a1) * 175);
    g.closePath();
    g.fill();
  }
  for (const [r, c] of [
    [165, "#f08a24"],
    [128, "#f5a623"],
    [90, "#f5c22e"],
  ] as const) {
    g.beginPath();
    g.arc(sx, sy, r, Math.PI, 0);
    g.closePath();
    fillInk(c, 5);
  }

  // ── distant cypress domes and a hammock on the horizon ──
  const dome = (cx: number, w: number, h: number, c: string) => {
    g.beginPath();
    g.moveTo(cx - w, HZ + 4);
    g.bezierCurveTo(cx - w * 0.8, HZ - h * 0.9, cx - w * 0.3, HZ - h, cx, HZ - h);
    g.bezierCurveTo(cx + w * 0.3, HZ - h, cx + w * 0.8, HZ - h * 0.9, cx + w, HZ + 4);
    g.closePath();
    fillInk(c, 3);
    // a few thin cypress spires poking out of the dome
    for (let k = -2; k <= 2; k++) {
      const x = cx + k * w * 0.28;
      g.beginPath();
      g.moveTo(x - 8, HZ - h * 0.75 + Math.abs(k) * 12);
      g.lineTo(x, HZ - h * 1.18 + Math.abs(k) * 16);
      g.lineTo(x + 8, HZ - h * 0.75 + Math.abs(k) * 12);
      fillInk(c, 2);
    }
  };
  dome(330, 150, 70, "#7fa483");
  dome(620, 90, 46, "#8fb291");
  dome(1330, 120, 58, "#7fa483");

  // ── river of grass: flat sawgrass bands to the horizon ──
  const band = (y0: number, y1: number, c: string) => {
    g.fillStyle = c;
    g.fillRect(0, y0, W, y1 - y0);
  };
  band(HZ, 600, "#d8c78f");
  band(600, 700, GRASS);
  band(700, H, GRASS2);

  // the slough: a winding channel of open water from the foreground to the sun
  g.beginPath();
  g.moveTo(sx - 30, HZ + 2);
  g.bezierCurveTo(sx - 120, 570, 760, 590, 640, 650);
  g.bezierCurveTo(480, 730, 360, 790, 300, H);
  g.lineTo(760, H);
  g.bezierCurveTo(760, 820, 860, 720, 900, 660);
  g.bezierCurveTo(950, 590, sx + 10, 570, sx + 30, HZ + 2);
  g.closePath();
  const water = g.createLinearGradient(0, HZ, 0, H);
  water.addColorStop(0, "#f9d3b0");
  water.addColorStop(0.35, MINT);
  water.addColorStop(1, "#5fa8a3");
  g.fillStyle = water;
  g.fill();
  ink(4);
  // Deco ripples: thin cream lines across the water
  g.save();
  g.clip();
  g.strokeStyle = "rgba(255,241,220,0.75)";
  g.lineWidth = 3;
  for (let y = 560; y < H; y += 26 + (y - 560) * 0.06) {
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(W, y);
    g.stroke();
  }
  g.restore();

  // sawgrass tufts in ink, bigger toward the front
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const tuft = (x: number, y: number, s: number) => {
    for (let i = -3; i <= 3; i++) {
      const lean = i * 0.14 + (rnd() - 0.5) * 0.1;
      g.beginPath();
      g.moveTo(x + i * 2 * s, y);
      g.quadraticCurveTo(x + i * 4 * s, y - 20 * s, x + i * 4 * s + Math.sin(lean) * 40 * s, y - 38 * s * (1 - Math.abs(i) * 0.08));
      g.strokeStyle = i % 2 ? "#6e7a3e" : INK;
      g.lineWidth = Math.max(1.2, 2.2 * s);
      g.stroke();
    }
  };
  for (let i = 0; i < 170; i++) {
    const y = 560 + Math.pow(rnd(), 0.8) * (H - 560);
    const x = rnd() * W;
    // keep the channel clear (its banks, as straight runs between the curves)
    const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
    const edge = (top: number, mid: number, bot: number) =>
      y < 650 ? lerp(top, mid, (y - HZ) / (650 - HZ)) : lerp(mid, bot, (y - 650) / (H - 650));
    if (x > edge(sx - 60, 600, 260) && x < edge(sx + 60, 930, 800)) continue;
    tuft(x, y, 0.5 + ((y - 560) / (H - 560)) * 1.3);
  }

  // ── mangroves on the left bank: arched prop roots and a round crown ──
  const mangrove = (x: number, y: number, s: number) => {
    g.beginPath();
    g.ellipse(x, y - 190 * s, 150 * s, 95 * s, 0, 0, Math.PI * 2);
    fillInk("#4f8a5c", 4);
    g.beginPath();
    g.ellipse(x - 50 * s, y - 210 * s, 70 * s, 45 * s, 0, 0, Math.PI * 2);
    fillInk("#5f9c68", 3);
    for (let k = -3; k <= 3; k++) {
      g.beginPath();
      g.moveTo(x + k * 6 * s, y - 110 * s);
      g.quadraticCurveTo(x + k * 40 * s, y - 70 * s, x + k * 34 * s, y);
      g.strokeStyle = "#7a5440";
      g.lineWidth = 8 * s;
      g.stroke();
      g.beginPath();
      g.moveTo(x + k * 6 * s, y - 110 * s);
      g.quadraticCurveTo(x + k * 40 * s, y - 70 * s, x + k * 34 * s, y);
      ink(2);
    }
  };
  mangrove(190, 760, 1.25);
  mangrove(430, 640, 0.7);

  // ── a gator in the channel: snout, eyes and a ridged back above water ──
  {
    const x = 560, y = 790;
    g.beginPath();
    g.ellipse(x, y, 120, 16, -0.12, 0, Math.PI * 2);
    fillInk("#5d6b3a", 4);
    for (let k = 0; k < 7; k++) {
      g.beginPath();
      g.moveTo(x - 80 + k * 22, y - 8 + k * 2.5);
      g.lineTo(x - 72 + k * 22, y - 20 + k * 2.5);
      g.lineTo(x - 64 + k * 22, y - 8 + k * 2.5);
      fillInk("#4b5730", 2);
    }
    for (const ex of [x + 70, x + 92]) {
      g.beginPath();
      g.arc(ex, y - 12, 9, 0, Math.PI * 2);
      fillInk("#5d6b3a", 3);
      g.beginPath();
      g.arc(ex, y - 13, 3, 0, Math.PI * 2);
      g.fillStyle = GOLD;
      g.fill();
    }
    g.strokeStyle = "rgba(255,241,220,0.9)";
    g.lineWidth = 3;
    for (const r of [140, 170]) {
      g.beginPath();
      g.ellipse(x, y + 4, r, r * 0.14, -0.12, 0, Math.PI);
      g.stroke();
    }
  }

  // ── solar canoe gliding toward the sun: a slim hull, a solar canopy ──
  {
    const x = 760, y = 690;
    g.beginPath();
    g.moveTo(x - 110, y);
    g.quadraticCurveTo(x, y + 26, x + 110, y - 6);
    g.lineTo(x + 92, y - 16);
    g.lineTo(x - 96, y - 12);
    g.closePath();
    fillInk(TERRA, 4);
    // canopy posts and a blue solar panel roof
    for (const px of [x - 60, x + 50]) {
      g.beginPath();
      g.moveTo(px, y - 12);
      g.lineTo(px, y - 78);
      ink(4);
    }
    g.beginPath();
    g.moveTo(x - 80, y - 78);
    g.lineTo(x + 72, y - 86);
    g.lineTo(x + 64, y - 98);
    g.lineTo(x - 88, y - 90);
    g.closePath();
    fillInk("#23306e", 3);
    g.strokeStyle = "rgba(170,190,230,0.8)";
    g.lineWidth = 1.5;
    for (let k = 1; k < 6; k++) {
      const t = k / 6;
      g.beginPath();
      g.moveTo(x - 80 + t * 152, y - 78 - t * 8);
      g.lineTo(x - 88 + t * 152, y - 90 - t * 8);
      g.stroke();
    }
    // two paddlers in wide hats
    for (const [px, c] of [
      [x - 30, LILAC],
      [x + 30, CREAM],
    ] as const) {
      g.beginPath();
      g.moveTo(px - 12, y - 12);
      g.lineTo(px - 8, y - 46);
      g.lineTo(px + 8, y - 46);
      g.lineTo(px + 12, y - 12);
      g.closePath();
      fillInk(c, 3);
      g.beginPath();
      g.arc(px, y - 54, 9, 0, Math.PI * 2);
      fillInk("#e8b48f", 2);
      g.beginPath();
      g.ellipse(px, y - 62, 20, 5, 0, 0, Math.PI * 2);
      fillInk(CREAM, 2);
    }
    // wake
    g.strokeStyle = "rgba(255,241,220,0.9)";
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(x - 110, y + 4);
    g.quadraticCurveTo(x - 200, y + 20, x - 300, y + 60);
    g.stroke();
    g.beginPath();
    g.moveTo(x - 100, y + 10);
    g.quadraticCurveTo(x - 160, y + 40, x - 230, y + 90);
    g.stroke();
  }

  // ── ranger on a boardwalk, holding a water sampling pole ──
  {
    const bx0 = 1060, bx1 = W, by = 800;
    // boardwalk
    g.beginPath();
    g.moveTo(bx0, by);
    g.lineTo(bx1, by - 40);
    g.lineTo(bx1, by - 18);
    g.lineTo(bx0, by + 22);
    g.closePath();
    fillInk("#d9a066", 3);
    for (let k = 0; k <= 8; k++) {
      const x = bx0 + k * 55;
      g.beginPath();
      g.moveTo(x, by + 22 - k * 5);
      g.lineTo(x, by + 80 - k * 5);
      ink(5);
    }
    const x = 1250, y = by - 14;
    g.beginPath();
    g.moveTo(x - 20, y);
    g.lineTo(x - 13, y - 90);
    g.lineTo(x + 13, y - 90);
    g.lineTo(x + 22, y);
    g.closePath();
    fillInk(SAGE, 4);
    g.beginPath();
    g.arc(x, y - 103, 12, 0, Math.PI * 2);
    fillInk("#c98e6a", 3);
    g.beginPath();
    g.ellipse(x, y - 113, 34, 7, 0, 0, Math.PI * 2);
    fillInk(CREAM, 3);
    g.beginPath();
    g.moveTo(x - 12, y - 115);
    g.quadraticCurveTo(x, y - 138, x + 12, y - 115);
    g.closePath();
    fillInk(CREAM, 3);
    // sampling pole reaching down into the water, a small gold vial at the end
    g.beginPath();
    g.moveTo(x - 10, y - 70);
    g.lineTo(x - 190, y + 90);
    ink(4);
    g.beginPath();
    g.ellipse(x - 194, y + 96, 7, 13, 0.85, 0, Math.PI * 2);
    fillInk(GOLD, 2);
  }

  // ── birds: a roseate spoonbill flying, two great egrets standing ──
  {
    // spoonbill
    const x = 520, y = 260;
    g.beginPath();
    g.ellipse(x, y, 60, 18, -0.1, 0, Math.PI * 2);
    fillInk(PINK, 3);
    g.beginPath();
    g.moveTo(x - 30, y - 8);
    g.bezierCurveTo(x - 60, y - 70, x - 10, y - 110, x + 60, y - 96);
    g.bezierCurveTo(x + 30, y - 80, x + 40, y - 50, x + 22, y - 6);
    g.closePath();
    fillInk("#f6b8c8", 3);
    // feather lines
    for (let k = 0; k < 4; k++) {
      g.beginPath();
      g.moveTo(x - 20 + k * 10, y - 12);
      g.quadraticCurveTo(x - 30 + k * 18, y - 60, x + k * 16, y - 88 + k * 6);
      g.strokeStyle = "rgba(42,27,61,0.45)";
      g.lineWidth = 2;
      g.stroke();
    }
    g.beginPath();
    g.moveTo(x + 55, y - 6);
    g.lineTo(x + 110, y - 14);
    ink(4);
    g.beginPath();
    g.ellipse(x + 118, y - 15, 12, 6, -0.15, 0, Math.PI * 2);
    fillInk("#c9b48a", 2);
    g.beginPath();
    g.moveTo(x - 58, y + 4);
    g.lineTo(x - 120, y + 20);
    g.moveTo(x - 56, y + 8);
    g.lineTo(x - 118, y + 28);
    ink(3);
  }
  const egret = (x: number, y: number, s: number, flip = 1) => {
    g.save();
    g.translate(x, y);
    g.scale(s * flip, s);
    for (const lx of [-6, 6]) {
      g.beginPath();
      g.moveTo(lx, 0);
      g.lineTo(lx * 0.6, -60);
      ink(3);
    }
    g.beginPath();
    g.ellipse(0, -78, 30, 18, -0.3, 0, Math.PI * 2);
    fillInk("#fbfaf4", 3);
    g.beginPath();
    g.moveTo(22, -88);
    g.bezierCurveTo(50, -110, 20, -140, 36, -160);
    g.strokeStyle = INK;
    g.lineWidth = 11;
    g.stroke();
    g.strokeStyle = "#fbfaf4";
    g.lineWidth = 6;
    g.stroke();
    g.beginPath();
    g.moveTo(38, -162);
    g.lineTo(76, -156);
    g.strokeStyle = GOLD;
    g.lineWidth = 4;
    g.stroke();
    g.restore();
  };
  egret(980, 760, 0.95);
  egret(1110, 690, 0.65, -1);

  // ── Deco plaque across the bottom: PROTECT THE EVERGLADES ──
  {
    const pw = 900, ph = 92, px = (W - pw) / 2, py = H - F - ph - 30;
    g.beginPath();
    g.moveTo(px + 20, py);
    g.lineTo(px + pw - 20, py);
    g.lineTo(px + pw, py + 20);
    g.lineTo(px + pw, py + ph - 20);
    g.lineTo(px + pw - 20, py + ph);
    g.lineTo(px + 20, py + ph);
    g.lineTo(px, py + ph - 20);
    g.lineTo(px, py + 20);
    g.closePath();
    fillInk(DEEP, 5);
    g.strokeStyle = GOLD;
    g.lineWidth = 3;
    g.strokeRect(px + 14, py + 12, pw - 28, ph - 24);
    g.fillStyle = CREAM;
    let fs = 46;
    const setFont = () => (g.font = `700 ${fs}px 'Avenir Next', 'Futura', 'Gill Sans', sans-serif`);
    setFont();
    g.textAlign = "center";
    g.textBaseline = "middle";
    if ("letterSpacing" in g) (g as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = "6px";
    // shrink to fit inside the gold rule, whatever font the browser picks
    while (fs > 24 && g.measureText("PROTECT THE EVERGLADES").width > pw - 90) {
      fs -= 2;
      setFont();
    }
    g.fillText("PROTECT THE EVERGLADES", W / 2, py + ph / 2 + 2);
  }

  g.restore();
  panel();
  ink(8);
  g.save();
  g.translate(W / 2, H / 2);
  g.scale(0.985, 0.978);
  g.translate(-W / 2, -H / 2);
  panel();
  g.strokeStyle = GOLD;
  g.lineWidth = 3;
  g.stroke();
  g.restore();
  weather(g, W, H);
}
