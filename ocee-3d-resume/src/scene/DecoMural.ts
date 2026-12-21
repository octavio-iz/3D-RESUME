// The mural on the side wall (Ocee, Dec 21): Art Deco for the composition,
// the frame and the thin gold lines; solarpunk for the subject; Moebius for
// the drawing and the soft desert pastels. A traveller in a wide hat looks
// across the dunes at a garden city with wind sails and solar fields, under a
// big stepped sun whose thin gold rays fan out to the frame.
// Drawn in 1500 × 1020 units (left edge = the wall's back corner).
const INK = "#2a1b3d";
const GOLD = "#d9b45a";
const GREEN = "#3f6b4f";
const SAGE = "#6f9874";
const CREAM = "#fff1dc";
const TERRA = "#b8694c";
const LILAC = "#c7b3dd";
const MINT = "#9fd8c9";
const NAVY = "#23306e";

export function drawDecoMural(g: CanvasRenderingContext2D) {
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

  // ── frame: deep green band, stepped Deco corners, thin gold lines ──
  g.fillStyle = GREEN;
  g.fillRect(0, 0, W, H);
  const F = 58; // frame width
  const S = 34; // corner step
  // the inner panel, with two-step notches cut into each corner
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
  // a soft second green inside the band, and fine gold rules
  g.fillStyle = SAGE;
  g.fillRect(14, 14, W - 28, H - 28);
  g.fillStyle = GREEN;
  g.fillRect(26, 26, W - 52, H - 52);
  g.strokeStyle = GOLD;
  g.lineWidth = 3;
  g.strokeRect(20, 20, W - 40, H - 40);
  g.strokeRect(38, 38, W - 76, H - 76);
  // chevron studs along the top and bottom band
  g.fillStyle = GOLD;
  for (let x = 160; x < W - 140; x += 120) {
    for (const y of [32, H - 32]) {
      g.beginPath();
      g.moveTo(x - 10, y);
      g.lineTo(x, y - 8);
      g.lineTo(x + 10, y);
      g.lineTo(x, y + 8);
      g.closePath();
      g.fill();
    }
  }

  g.save();
  panel();
  g.clip();

  // ── sky: pale turquoise into cream and peach at the horizon ──
  const sky = g.createLinearGradient(0, F, 0, 640);
  sky.addColorStop(0, "#a8ddd6");
  sky.addColorStop(0.55, "#fbe8cc");
  sky.addColorStop(1, "#f6c3a0");
  g.fillStyle = sky;
  g.fillRect(0, 0, W, H);

  // ── sun with fanning gold rays (Deco sunburst) ──
  const sx = 640, sy = 400;
  g.strokeStyle = GOLD;
  g.lineWidth = 3;
  for (let i = 0; i < 30; i++) {
    const a = Math.PI + 0.08 + (i / 29) * (Math.PI - 0.16);
    g.beginPath();
    g.moveTo(sx + Math.cos(a) * 205, sy + Math.sin(a) * 205);
    g.lineTo(sx + Math.cos(a) * 1200, sy + Math.sin(a) * 1200);
    g.stroke();
  }
  // pale wedges between every other pair of rays
  g.fillStyle = "rgba(255,246,220,0.35)";
  for (let i = 0; i < 29; i += 2) {
    const a0 = Math.PI + 0.08 + (i / 29) * (Math.PI - 0.16);
    const a1 = Math.PI + 0.08 + ((i + 1) / 29) * (Math.PI - 0.16);
    g.beginPath();
    g.moveTo(sx + Math.cos(a0) * 205, sy + Math.sin(a0) * 205);
    g.lineTo(sx + Math.cos(a0) * 1200, sy + Math.sin(a0) * 1200);
    g.lineTo(sx + Math.cos(a1) * 1200, sy + Math.sin(a1) * 1200);
    g.lineTo(sx + Math.cos(a1) * 205, sy + Math.sin(a1) * 205);
    g.closePath();
    g.fill();
  }
  // stepped sun: three rings
  for (const [r, c] of [
    [190, "#f08a24"],
    [150, "#f5a623"],
    [108, "#f5c22e"],
  ] as const) {
    g.beginPath();
    g.arc(sx, sy, r, 0, Math.PI * 2);
    fillInk(c, 5);
  }
  // thin horizontal Deco bands across the lower half of the sun
  g.save();
  g.beginPath();
  g.arc(sx, sy, 190, 0, Math.PI * 2);
  g.clip();
  g.fillStyle = "rgba(255,241,220,0.7)";
  for (let i = 0; i < 5; i++) g.fillRect(sx - 200, sy + 40 + i * 30, 400, 5 + i * 2);
  g.restore();

  // ── long flat Moebius clouds ──
  const cloud = (x: number, y: number, w: number, h: number) => {
    g.beginPath();
    g.moveTo(x - w / 2, y);
    g.bezierCurveTo(x - w / 4, y - h, x + w / 4, y - h, x + w / 2, y);
    g.bezierCurveTo(x + w / 4, y + h * 0.35, x - w / 4, y + h * 0.35, x - w / 2, y);
    fillInk(CREAM, 4);
    g.beginPath();
    g.moveTo(x - w / 3, y + 2);
    g.lineTo(x + w / 3, y + 2);
    ink(2);
  };
  cloud(1130, 200, 380, 44);
  cloud(1280, 290, 220, 28);
  cloud(230, 240, 260, 32);

  // a little solar airship far off (an echo of the one in the sky)
  {
    const x = 1060, y = 120;
    g.beginPath();
    g.ellipse(x, y, 70, 22, 0, 0, Math.PI * 2);
    fillInk(CREAM, 4);
    g.fillStyle = NAVY;
    for (let i = -2; i <= 2; i++) g.fillRect(x + i * 20 - 7, y - 24, 14, 6);
    g.beginPath();
    g.rect(x - 16, y + 24, 32, 10);
    fillInk(TERRA, 3);
  }
  // birds
  g.strokeStyle = INK;
  g.lineWidth = 3;
  for (const [x, y] of [
    [330, 150],
    [370, 130],
    [400, 160],
  ]) {
    g.beginPath();
    g.moveTo(x - 12, y);
    g.quadraticCurveTo(x - 5, y - 8, x, y);
    g.quadraticCurveTo(x + 5, y - 8, x + 12, y);
    g.stroke();
  }

  // ── mesas on the horizon, flat-topped, lilac with plum shadow ──
  g.beginPath();
  g.moveTo(0, 640);
  g.lineTo(0, 560);
  g.lineTo(140, 560);
  g.lineTo(175, 600);
  g.lineTo(820, 605);
  g.lineTo(850, 545);
  g.lineTo(1500, 545);
  g.lineTo(1500, 640);
  g.closePath();
  fillInk(LILAC, 5);
  g.strokeStyle = "rgba(42,27,61,0.35)";
  g.lineWidth = 2;
  for (let x = 860; x < 1480; x += 14) {
    g.beginPath();
    g.moveTo(x, 560);
    g.lineTo(x - 10, 600);
    g.stroke();
  }

  // ── garden city on the right mesa: towers, domes, terraces, wind sails ──
  const tower = (x: number, w: number, top: number, dome: string) => {
    const base = 548;
    g.beginPath();
    g.moveTo(x - w / 2, base);
    g.lineTo(x - w / 2 + 6, top);
    g.lineTo(x + w / 2 - 6, top);
    g.lineTo(x + w / 2, base);
    g.closePath();
    fillInk(CREAM, 4);
    // dome
    g.beginPath();
    g.arc(x, top, w / 2 - 6, Math.PI, 0);
    g.closePath();
    fillInk(dome, 4);
    // green terraces spilling over
    for (let y = top + 40; y < base - 20; y += 55) {
      g.beginPath();
      g.ellipse(x, y, w / 2 + 6, 10, 0, 0, Math.PI * 2);
      fillInk(SAGE, 3);
    }
    // windows
    g.fillStyle = INK;
    for (let y = top + 22; y < base - 20; y += 55) g.fillRect(x - 4, y, 8, 12);
  };
  tower(930, 70, 360, TERRA);
  tower(1010, 90, 300, MINT);
  tower(1110, 64, 390, TERRA);
  tower(1200, 100, 330, "#f5a623");
  tower(1310, 60, 410, MINT);
  // wind sails: tall triangles on masts
  const sail = (x: number, y: number, h: number, c: string) => {
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x, y - h);
    ink(4);
    g.beginPath();
    g.moveTo(x + 3, y - h);
    g.quadraticCurveTo(x + h * 0.45, y - h * 0.55, x + 3, y - h * 0.12);
    g.closePath();
    fillInk(c, 4);
  };
  sail(970, 300, 120, CREAM);
  sail(1160, 330, 140, MINT);
  sail(1260, 320, 110, CREAM);
  sail(1380, 545, 170, MINT);

  // ── foreground dunes with Moebius hatching, and a field of solar panels ──
  g.beginPath();
  g.moveTo(0, 640);
  g.bezierCurveTo(300, 600, 520, 700, 760, 650);
  g.bezierCurveTo(1000, 600, 1250, 660, 1500, 620);
  g.lineTo(1500, H);
  g.lineTo(0, H);
  g.closePath();
  fillInk("#f2d6a2", 5);
  g.beginPath();
  g.moveTo(0, 760);
  g.bezierCurveTo(260, 700, 600, 800, 900, 760);
  g.bezierCurveTo(1150, 730, 1350, 790, 1500, 760);
  g.lineTo(1500, H);
  g.lineTo(0, H);
  g.closePath();
  fillInk("#e9c48c", 5);
  // hatched dune shadows
  g.strokeStyle = "rgba(42,27,61,0.4)";
  g.lineWidth = 2;
  for (let x = 40; x < 700; x += 12) {
    g.beginPath();
    g.moveTo(x, 780 + Math.sin(x / 90) * 18);
    g.lineTo(x + 18, 800 + Math.sin(x / 90) * 18);
    g.stroke();
  }
  // solar field: rows of tilted panels on the near dune, in Deco rhythm
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 7; i++) {
      const x = 150 + i * 62 + row * 22, y = 680 + row * 36;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + 46, y);
      g.lineTo(x + 38, y - 18);
      g.lineTo(x - 8, y - 18);
      g.closePath();
      fillInk(NAVY, 3);
      g.strokeStyle = GOLD;
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(x + 19, y);
      g.lineTo(x + 15, y - 18);
      g.moveTo(x - 4, y - 9);
      g.lineTo(x + 42, y - 9);
      g.stroke();
    }
  }
  // path winding from the traveller toward the city
  g.beginPath();
  g.moveTo(1240, 760);
  g.bezierCurveTo(1150, 700, 1080, 660, 1000, 640);
  g.strokeStyle = "#fff1dc";
  g.lineWidth = 14;
  g.stroke();
  g.beginPath();
  g.moveTo(1240, 760);
  g.bezierCurveTo(1150, 700, 1080, 660, 1000, 640);
  ink(2);

  // ── the traveller: long coat, scarf in the wind, wide hat, staff ──
  {
    const x = 1270, y = 760; // feet
    // shadow
    g.beginPath();
    g.ellipse(x - 30, y + 4, 60, 8, 0, 0, Math.PI * 2);
    g.fillStyle = "rgba(42,27,61,0.25)";
    g.fill();
    // coat
    g.beginPath();
    g.moveTo(x - 26, y);
    g.lineTo(x - 16, y - 110);
    g.lineTo(x + 16, y - 110);
    g.lineTo(x + 28, y);
    g.closePath();
    fillInk(TERRA, 4);
    // scarf streaming left
    g.beginPath();
    g.moveTo(x - 10, y - 112);
    g.bezierCurveTo(x - 60, y - 120, x - 90, y - 95, x - 130, y - 108);
    g.bezierCurveTo(x - 95, y - 85, x - 60, y - 105, x - 8, y - 100);
    g.closePath();
    fillInk(MINT, 3);
    // head and hat
    g.beginPath();
    g.arc(x, y - 124, 14, 0, Math.PI * 2);
    fillInk("#e8b48f", 3);
    g.beginPath();
    g.ellipse(x, y - 136, 40, 8, 0, 0, Math.PI * 2);
    fillInk(CREAM, 3);
    g.beginPath();
    g.moveTo(x - 14, y - 138);
    g.quadraticCurveTo(x, y - 166, x + 14, y - 138);
    g.closePath();
    fillInk(CREAM, 3);
    // staff
    g.beginPath();
    g.moveTo(x + 34, y + 2);
    g.lineTo(x + 26, y - 150);
    ink(5);
    g.beginPath();
    g.arc(x + 26, y - 156, 7, 0, Math.PI * 2);
    fillInk(GOLD, 3);
  }

  // a few desert plants in the near sand
  const agave = (x: number, y: number, s: number) => {
    for (let i = -3; i <= 3; i++) {
      const a = -Math.PI / 2 + i * 0.32;
      g.beginPath();
      g.moveTo(x - 6 * s, y);
      g.quadraticCurveTo(x + Math.cos(a) * 30 * s, y + Math.sin(a) * 30 * s, x + Math.cos(a) * 60 * s, y + Math.sin(a) * 60 * s);
      g.quadraticCurveTo(x + Math.cos(a) * 30 * s + 6, y + Math.sin(a) * 30 * s, x + 6 * s, y);
      fillInk(i % 2 ? SAGE : "#4f8a5c", 3);
    }
  };
  agave(1400, 860, 1.1);
  agave(820, 880, 0.9);
  agave(100, 900, 1);

  g.restore();
  // inner panel outline: ink, then a fine gold rule just inside it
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

// Uneven sun-wear (Ocee, Dec 21): patches bleached by the sun (more toward
// the top, where it hits longest) next to areas that kept their colour,
// chipped flecks where the plaster shows through, a few hairline cracks and
// faint rain streaks. The wall's stucco grain is added on top in the shader.
export function weather(g: CanvasRenderingContext2D, W: number, H: number) {
  let seed = 23;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  g.save();
  // bleached patches
  for (let i = 0; i < 26; i++) {
    const x = rnd() * W;
    const y = Math.pow(rnd(), 1.6) * H; // biased toward the top
    const r = 60 + rnd() * 220;
    const a = 0.08 + rnd() * 0.22 * (1 - y / H);
    const grd = g.createRadialGradient(x, y, 0, x, y, r);
    grd.addColorStop(0, `rgba(255,244,226,${a.toFixed(3)})`);
    grd.addColorStop(1, "rgba(255,244,226,0)");
    g.fillStyle = grd;
    g.beginPath();
    g.ellipse(x, y, r, r * (0.5 + rnd() * 0.6), rnd() * Math.PI, 0, Math.PI * 2);
    g.fill();
  }
  // a few spots that stayed rich: a light warm glaze
  for (let i = 0; i < 6; i++) {
    const x = rnd() * W, y = H * (0.3 + rnd() * 0.6), r = 80 + rnd() * 140;
    const grd = g.createRadialGradient(x, y, 0, x, y, r);
    grd.addColorStop(0, "rgba(120,60,40,0.07)");
    grd.addColorStop(1, "rgba(120,60,40,0)");
    g.fillStyle = grd;
    g.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  // chipped flecks showing pale plaster
  g.fillStyle = "rgba(250,238,220,0.85)";
  for (let i = 0; i < 90; i++) {
    const x = rnd() * W, y = rnd() * H, r = 1.5 + rnd() * 5;
    g.beginPath();
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2, rr = r * (0.6 + rnd() * 0.8);
      const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr;
      if (k) g.lineTo(px, py);
      else g.moveTo(px, py);
    }
    g.closePath();
    g.fill();
  }
  // hairline cracks
  g.strokeStyle = "rgba(42,27,61,0.28)";
  g.lineWidth = 1.5;
  for (let i = 0; i < 7; i++) {
    let x = rnd() * W, y = rnd() * H;
    g.beginPath();
    g.moveTo(x, y);
    for (let k = 0; k < 7; k++) {
      x += (rnd() - 0.5) * 40;
      y += 8 + rnd() * 22;
      g.lineTo(x, y);
    }
    g.stroke();
  }
  // faint rain streaks running down from the top
  for (let i = 0; i < 40; i++) {
    const x = rnd() * W, len = 60 + rnd() * 260;
    const grd = g.createLinearGradient(0, 0, 0, len);
    grd.addColorStop(0, "rgba(60,45,50,0.07)");
    grd.addColorStop(1, "rgba(60,45,50,0)");
    g.fillStyle = grd;
    g.fillRect(x, 0, 2 + rnd() * 5, len);
  }
  g.restore();
}
