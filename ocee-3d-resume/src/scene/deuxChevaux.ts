import * as THREE from "three";

// The Citroën 2CV's body, built from the real car's curves.
// Every table below is [x, y] in metres (x forward from the middle of the
// wheelbase, y up from the road), traced from a true side view of a 2CV6 (the
// public-domain drawing "Citroën 2CV.svg" on Wikimedia Commons, checked against
// photos) and scaled to the real 2.40 m wheelbase and 1.60 m height. Widths come
// from front and rear photos, scaled to the real 1.48 m.
export type P2 = [number, number];
export type P3 = [number, number, number];

// Centre line of the cabin, front to back: windscreen, the lip of the cloth
// roof, the single long arc of the roof, then the back down to the bumper. The
// first point is tucked under the bonnet.
const CABIN: P2[] = [[0.672, 0.965], [0.58, 1.085], [0.498, 1.181], [0.418, 1.282], [0.344, 1.382], [0.314, 1.45], [0.292, 1.484], [0.202, 1.514], [0.1, 1.544], [-0.003, 1.565], [-0.108, 1.58], [-0.213, 1.589], [-0.319, 1.595], [-0.424, 1.598], [-0.53, 1.6], [-0.635, 1.597], [-0.741, 1.591], [-0.846, 1.581], [-0.95, 1.565], [-1.053, 1.542], [-1.152, 1.509], [-1.247, 1.463], [-1.332, 1.405], [-1.409, 1.337], [-1.48, 1.262], [-1.544, 1.182], [-1.597, 1.101], [-1.639, 1.033], [-1.708, 0.914], [-1.772, 0.799], [-1.832, 0.685], [-1.891, 0.57], [-1.947, 0.454]];
// Centre line of the bonnet and nose, back to front: almost level at the
// windscreen, then falling ever faster into the grille.
const HOOD: P2[] = [[0.441, 1.067], [0.582, 1.067], [0.713, 1.069], [0.845, 1.067], [0.977, 1.061], [1.108, 1.048], [1.237, 1.024], [1.362, 0.983], [1.476, 0.921], [1.571, 0.837], [1.631, 0.735], [1.658, 0.62], [1.672, 0.496], [1.675, 0.394]];
// Front wing: its crest, then the edge of the wheel opening (both back to front).
// The crest is the real car's; the opening is an arc just clear of the tall wheels.
const WING_TOP: P2[] = [[0.684, 0.332], [0.727, 0.392], [0.776, 0.453], [0.825, 0.514], [0.869, 0.578], [0.906, 0.648], [0.95, 0.712], [1.006, 0.766], [1.073, 0.807], [1.147, 0.833], [1.225, 0.843], [1.303, 0.837], [1.378, 0.814], [1.446, 0.775], [1.505, 0.723], [1.554, 0.662], [1.592, 0.593], [1.614, 0.518], [1.615, 0.44], [1.61, 0.401]];
const WING_ARCH: P2[] = [[0.684, 0.332], [0.735, 0.338], [0.768, 0.372], [0.79, 0.421], [0.834, 0.518], [0.902, 0.601], [0.989, 0.664], [1.089, 0.702], [1.196, 0.713], [1.302, 0.696], [1.4, 0.653], [1.483, 0.586], [1.547, 0.5], [1.586, 0.4]];
// Rear wing outline, tail to door. It covers the top of the wheel.
const REAR_WING: P2[] = [[-1.837, 0.408], [-1.804, 0.487], [-1.761, 0.563], [-1.71, 0.633], [-1.651, 0.696], [-1.585, 0.751], [-1.512, 0.798], [-1.434, 0.834], [-1.351, 0.858], [-1.264, 0.867], [-1.178, 0.86], [-1.095, 0.836], [-1.018, 0.795], [-0.953, 0.737], [-0.899, 0.669], [-0.858, 0.592], [-0.828, 0.511], [-0.808, 0.426], [-0.799, 0.342]];
// Side windows.
export const WIN_REAR: P2[] = [[-0.995, 1.065], [-1.018, 1.033], [-1.056, 1.021], [-1.138, 1.014], [-1.22, 1.011], [-1.302, 1.007], [-1.342, 1.016], [-1.369, 1.046], [-1.371, 1.087], [-1.361, 1.127], [-1.346, 1.165], [-1.325, 1.2], [-1.299, 1.233], [-1.272, 1.263], [-1.242, 1.291], [-1.21, 1.317], [-1.177, 1.34], [-1.142, 1.362], [-1.106, 1.381], [-1.069, 1.399], [-1.031, 1.414], [-0.992, 1.426], [-0.951, 1.436], [-0.912, 1.428], [-0.88, 1.402], [-0.867, 1.363], [-0.88, 1.327], [-0.904, 1.293], [-0.924, 1.258], [-0.942, 1.221], [-0.957, 1.183], [-0.97, 1.144], [-0.983, 1.105]];
export const WIN_BACK_DOOR: P2[] = [[-0.861, 1.018], [-0.766, 1.019], [-0.671, 1.019], [-0.575, 1.019], [-0.481, 1.02], [-0.386, 1.021], [-0.29, 1.022], [-0.252, 1.044], [-0.246, 1.09], [-0.249, 1.185], [-0.251, 1.281], [-0.253, 1.375], [-0.258, 1.423], [-0.293, 1.452], [-0.34, 1.454], [-0.388, 1.451], [-0.435, 1.447], [-0.482, 1.44], [-0.528, 1.431], [-0.574, 1.418], [-0.618, 1.402], [-0.662, 1.383], [-0.703, 1.359], [-0.742, 1.332], [-0.777, 1.301], [-0.809, 1.265], [-0.835, 1.226], [-0.859, 1.185], [-0.879, 1.142], [-0.895, 1.097], [-0.895, 1.051]];
export const WIN_FRONT_DOOR: P2[] = [[-0.167, 1.069], [-0.145, 1.031], [-0.101, 1.023], [-0.01, 1.022], [0.081, 1.022], [0.172, 1.021], [0.263, 1.021], [0.353, 1.02], [0.398, 1.02], [0.436, 1.044], [0.442, 1.086], [0.426, 1.129], [0.407, 1.17], [0.384, 1.209], [0.357, 1.246], [0.327, 1.28], [0.294, 1.312], [0.258, 1.34], [0.221, 1.365], [0.181, 1.388], [0.14, 1.407], [0.097, 1.423], [0.054, 1.435], [0.009, 1.445], [-0.036, 1.452], [-0.081, 1.456], [-0.126, 1.457], [-0.163, 1.432], [-0.167, 1.387], [-0.167, 1.296], [-0.167, 1.206]];
// The arch over both doors, and the door seams.
export const DOOR_ARCH: P2[] = [[-0.938, 0.967], [-0.934, 1.048], [-0.919, 1.128], [-0.891, 1.204], [-0.848, 1.274], [-0.794, 1.333], [-0.729, 1.382], [-0.657, 1.421], [-0.581, 1.449], [-0.502, 1.469], [-0.422, 1.484], [-0.341, 1.493], [-0.219, 1.499], [-0.13, 1.498], [-0.042, 1.492], [0.046, 1.476], [0.13, 1.449], [0.209, 1.409], [0.28, 1.356], [0.346, 1.295], [0.405, 1.229], [0.46, 1.159], [0.512, 1.087], [0.561, 1.013], [0.608, 0.937], [0.636, 0.853]];
export const DOOR_FRONT: P2[] = [[0.636, 0.853], [0.638, 0.675], [0.638, 0.498], [0.638, 0.407]];
export const DOOR_REAR: P2[] = [[-0.938, 0.967], [-0.899, 0.809], [-0.851, 0.654], [-0.803, 0.497], [-0.779, 0.419]];
export const DOOR_MID: P2[] = [[-0.219, 1.499], [-0.213, 1.055], [-0.203, 0.401]];
export const DOOR_FOOT: P2[] = [[-0.779, 0.419], [-0.209, 0.401], [0.638, 0.407]];
// The moulding under the windows, sweeping down over the rear wing to the tail.
export const BELT: P2[] = [[-1.846, 0.457], [-1.803, 0.532], [-1.757, 0.607], [-1.707, 0.678], [-1.649, 0.744], [-1.585, 0.803], [-1.513, 0.852], [-1.435, 0.892], [-1.354, 0.924], [-1.27, 0.948], [-1.184, 0.966], [-1.097, 0.978], [-1.01, 0.986], [-0.923, 0.988], [-0.747, 0.986], [-0.573, 0.984], [-0.397, 0.982], [-0.222, 0.98], [-0.047, 0.98], [0.128, 0.981], [0.304, 0.981], [0.479, 0.981], [0.566, 0.98]];
// Seams between bonnet, scuttle and front wing.
export const COWL_SEAM: P2[] = [[0.66, 0.984], [0.727, 0.89], [0.793, 0.796], [0.858, 0.702], [0.903, 0.639]];
export const HOOD_SEAM: P2[] = [[0.696, 0.968], [0.791, 0.958], [0.886, 0.949], [0.98, 0.937], [1.075, 0.924], [1.169, 0.907], [1.261, 0.884], [1.351, 0.854], [1.435, 0.809]];

const clamp = THREE.MathUtils.clamp;
const smooth = THREE.MathUtils.smoothstep;

// Piecewise-linear lookup in a table of [x, value], x rising.
function look(t: P2[], x: number) {
  if (x <= t[0][0]) return t[0][1];
  for (let i = 1; i < t.length; i++)
    if (x <= t[i][0]) return t[i - 1][1] + ((t[i][1] - t[i - 1][1]) * (x - t[i - 1][0])) / (t[i][0] - t[i - 1][0]);
  return t[t.length - 1][1];
}
// The same with eased joints, so the car's sides have no kinks in plan view.
function plan(t: P2[]) {
  const c = new THREE.CatmullRomCurve3(t.map(([x, v]) => new THREE.Vector3(x, v, 0)), false, "centripetal");
  const fine = c.getPoints(t.length * 8).map((p) => [p.x, p.y] as P2);
  return (x: number) => look(fine, x);
}

// Half widths seen from above. The cabin is widest at the middle pillar and
// draws in toward the tail and the windscreen; the bonnet narrows to the grille.
const cabinPlan = plan([[-2.0, 0.575], [-1.6, 0.6], [-1.1, 0.625], [-0.6, 0.64], [-0.1, 0.643], [0.3, 0.63], [0.65, 0.602]]);
const hoodPlan = plan([[0.4, 0.606], [0.65, 0.596], [0.85, 0.56], [1.05, 0.505], [1.25, 0.447], [1.45, 0.395], [1.65, 0.352], [1.8, 0.33]]);
// the sides lean in above the belt line and tuck under a little at the sill
const lean = (y: number) => 0.072 * Math.pow(Math.max(0, y - 0.95) / 0.6, 1.25) + 0.022 * Math.pow(Math.max(0, 0.75 - y) / 0.35, 2);
const cabinSide = (x: number, y: number) => cabinPlan(x) - lean(y);
const hoodSide = (x: number, y: number) => hoodPlan(x) - 0.06 * Math.pow(Math.max(0, y - 0.9) / 0.2, 1.5) * smooth(x, 0.6, 1);
/** Where the car's side is (half width) at x, y: cabin, or bonnet ahead of it. */
export const sideZ = (x: number, y: number) => (x < 0.645 ? cabinSide(x, y) : hoodSide(x, y));

type Station = { x: number; y: number; nx: number; ny: number; w: number; d: number; drop: number; p: number };
/** A panel that wraps over the car: across, it follows a superellipse that is
 *  nearly flat in the middle and rolls round into the sides. */
export type Shell = { rows: Station[]; length: number; at: (d: number, z: number, lift?: number) => P3; geometry: (lo: number, across: number[], sideRows: number) => THREE.BufferGeometry };

function shell(path: P2[], n: number, side: (x: number, y: number) => number, edge: (x: number, y: number) => [drop: number, power: number], relief: (d: number, v: number, x: number) => number = () => 0): Shell {
  const curve = new THREE.CatmullRomCurve3(path.map(([x, y]) => new THREE.Vector3(x, y, 0)), false, "centripetal");
  curve.arcLengthDivisions = 600;
  const length = curve.getLength();
  const pts = curve.getSpacedPoints(n);
  // which way is out: up at the first point
  const flip = pts[1].x > pts[0].x ? 1 : -1;
  const rows = pts.map((q, i): Station => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n, i + 1)];
    const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1;
    const nx = (-dy / l) * flip, ny = (dx / l) * flip;
    const [drop, p] = edge(q.x, q.y);
    return { x: q.x, y: q.y, nx, ny, w: side(q.x - nx * drop, q.y - ny * drop), d: (i / n) * length, drop, p };
  });
  const fall = (s: Station, v: number) => s.drop * (1 - Math.pow(Math.max(0, 1 - Math.pow(Math.min(1, Math.abs(v)), s.p)), 1 / s.p));
  const on = (s: Station, v: number, lift: number): P3 => {
    const o = lift + relief(s.d, v, s.x) - fall(s, v);
    return [s.x + s.nx * o, s.y + s.ny * o, v * s.w];
  };
  const at = (d: number, z: number, lift = 0): P3 => {
    const f = clamp((d / length) * n, 0, n - 1e-6), i = Math.floor(f), t = f - i;
    const a = on(rows[i], z / rows[i].w, lift), b = on(rows[i + 1], z / rows[i + 1].w, lift);
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, z];
  };
  // one sheet from sill to sill: up one side, over the top, down the other
  const geometry = (lo: number, across: number[], sideRows: number) => {
    const grid = rows.map((s) => {
      const top = across.map((v) => on(s, v, 0));
      const [ex, ey] = top[top.length - 1];
      const down: P3[] = [];
      for (let k = 1; k <= sideRows; k++) {
        const y = ey + (Math.min(lo, ey) - ey) * (k / sideRows);
        down.push([ex, y, side(ex, y)]);
      }
      return [...down.map(([x, y, z]) => [x, y, -z] as P3).reverse(), ...top, ...down];
    });
    return sheet(grid, flip > 0);
  };
  return { rows, length, at, geometry };
}

/** Joins rows of points into one smooth surface. */
export function sheet(grid: P3[][], flip = false) {
  const m = grid[0].length;
  const idx: number[] = [];
  for (let i = 0; i < grid.length - 1; i++)
    for (let j = 0; j < m - 1; j++) {
      const a = i * m + j, b = a + m;
      if (flip) idx.push(a, a + 1, b, b, a + 1, b + 1);
      else idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(grid.flat(2), 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
/** The other side of a sheet, for the dark inside of a wheel arch. */
export function inside(g: THREE.BufferGeometry) {
  const b = new THREE.BufferGeometry();
  b.setAttribute("position", g.getAttribute("position").clone());
  const i = [...g.index!.array];
  for (let k = 0; k < i.length; k += 3) [i[k + 1], i[k + 2]] = [i[k + 2], i[k + 1]];
  b.setIndex(i);
  b.setAttribute("normal", g.getAttribute("normal").clone());
  const n = b.getAttribute("normal").array;
  for (let k = 0; k < n.length; k++) n[k] = -n[k];
  return b;
}

// points across a panel, bunched up where its edge rolls over
const across = (flat: number, inner: number, roll: number) => {
  const v: number[] = [];
  for (let i = 0; i <= inner; i++) v.push((flat * i) / inner);
  for (let i = 1; i <= roll; i++) v.push(1 - (1 - flat) * Math.pow(1 - i / roll, 2.2));
  return [...v.slice(1).reverse().map((x) => -x), ...v];
};

export const cabin = shell(CABIN, 84, cabinSide, (x) => {
  const screen = smooth(x, 0.26, 0.34);
  const tail = smooth(-x, 1.3, 1.6);
  return [0.105 - 0.05 * screen - 0.02 * tail, 3.1 + 3 * screen + 1.2 * tail];
});
// five broad flutes run the length of the bonnet and fade out before the grille
export const hood = shell(HOOD, 44, hoodSide, (x) => [0.13 - 0.04 * smooth(x, 1.3, 1.65), 3.2], (_, v, x) =>
  0.013 * Math.pow(0.5 + 0.5 * Math.cos(v * 2 * Math.PI * 2.9), 1.6) * (1 - smooth(Math.abs(v), 0.8, 0.88)) * smooth(x, 0.6, 0.72) * (1 - smooth(x, 1.3, 1.55)));

const cabinGeometry = () => cabin.geometry(0.39, across(0.6, 5, 7), 6);
export const hoodGeometry = () => hood.geometry(0.4, across(0.88, 17, 5), 4);
/** Distance along a shell's centre line at which `test` first holds. */
export const along = (s: Shell, test: (r: { x: number; y: number }) => boolean) => s.rows.find(test)?.d ?? s.length;

/** The cloth roof: a skin just over the cabin, from the lip above the
 *  windscreen to the bar at the top of the boot lid. */
const CLOTH_ROWS = 42;
function clothRoof(from: number, to: number) {
  const vs = across(0.6, 5, 6).map((v) => v * 0.985);
  const grid: P3[][] = [];
  const n = CLOTH_ROWS;
  for (let i = 0; i <= n; i++) {
    const d = from + ((to - from) * i) / n;
    const s = cabin.rows[Math.round((d / cabin.length) * (cabin.rows.length - 1))];
    grid.push(vs.map((v) => cabin.at(d, v * s.w, 0.009)));
  }
  return sheet(grid);
}

/** Where a corner of the cabin or the cloth sits, as [across, distance along]. */
const alongPanel = (g: THREE.BufferGeometry, rows: number, d: (row: number) => number) => {
  const count = g.getAttribute("position").count;
  // corners made by an earlier cut have no row; nothing needs cutting there twice
  return (_x: number, _y: number, z: number, i: number): P2 | null => (i < count ? [z, d(Math.floor(i / (count / rows)))] : null);
};
/** The cabin with its windows cut out: outlines across it ([across, along]),
 *  then outlines on its sides ([x, y]). */
export function openCabin(over: P2[][], side: P2[][]) {
  const g = cabinGeometry();
  const flat = alongPanel(g, cabin.rows.length, (row) => cabin.rows[row].d);
  return cut(g, [
    ...over.map((outline) => ({ outline, flat })),
    ...side.flatMap((outline) => [1, -1].map((s) => ({ outline, flat: (x: number, y: number, z: number): P2 | null => (z * s > 0.2 ? [x, y] : null) }))),
  ]);
}
export function openCloth(from: number, to: number, back: P2[]) {
  const g = clothRoof(from, to);
  return cut(g, [{ outline: back, flat: alongPanel(g, CLOTH_ROWS + 1, (row) => from + ((to - from) * row) / CLOTH_ROWS) }]);
}

const resample = (t: P2[], n: number) =>
  new THREE.CatmullRomCurve3(t.map(([x, y]) => new THREE.Vector3(x, y, 0)), false, "centripetal").getSpacedPoints(n).map((p) => [p.x, p.y] as P2);

/** Front wing (s = 1 or -1 for the side): a tall dome. From its crest it rolls
 *  out and down to the wheel opening, and slopes in to the bonnet. */
export function frontWing(s: number) {
  const n = 44;
  const top = resample(WING_TOP, n), arch = resample(WING_ARCH, n);
  const grid = top.map((o, i): P3[] => {
    const a = arch[i], t = i / n;
    const p = top[Math.max(0, i - 1)], q = top[Math.min(n, i + 1)];
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
    const nx = -(q[1] - p[1]) / l, ny = (q[0] - p[0]) / l;
    const out = 0.645 + 0.093 * smooth(t, 0, 0.42) - 0.02 * smooth(t, 0.8, 1);
    const crest = 0.56 - 0.05 * smooth(t, 0.1, 0.5);
    const row: P3[] = [];
    for (let k = 6; k >= 1; k--) {
      const f = k / 6;
      row.push([o[0] - nx * 0.075 * f * f, o[1] - ny * 0.075 * f * f, crest - (crest - 0.27) * f]);
    }
    for (let k = 0; k <= 11; k++) {
      const f = (k / 11) * (Math.PI / 2);
      const r = Math.pow(Math.cos(f), 0.85);
      row.push([a[0] + (o[0] - a[0]) * r, a[1] + (o[1] - a[1]) * r, crest + (out - crest) * Math.sin(f)]);
    }
    // rolled lip
    row.push([a[0] - nx * 0.004, a[1] - ny * 0.004, out - 0.018]);
    return row.map(([x, y, z]) => [x, y, z * s]);
  });
  return sheet(grid, s > 0);
}

/** Rear wing: a teardrop shell swelling out of the body, closed over the wheel. */
export function rearWing(s: number) {
  const top = resample(REAR_WING, 40);
  const c: P2 = [-1.28, 0.375];
  const rings = 14;
  const grid = top.map((o) => {
    const row: P3[] = [];
    for (let k = 0; k <= rings; k++) {
      // rings bunch up at the rim, where the shell turns fastest
      const f = Math.pow(k / rings, 1.7);
      const x = o[0] + (c[0] - o[0]) * f, y = o[1] + (c[1] - o[1]) * f;
      const u = Math.min(1, f / 0.8);
      const swell = Math.pow(1 - Math.pow(1 - u, 2.1), 0.62);
      const base = cabinSide(x, y);
      row.push([x, y, (base - 0.006 + (0.742 - base) * swell) * s]);
    }
    return row;
  });
  return sheet(grid, s > 0);
}

/** A flat shape laid onto a surface: `map` turns its 2D points into 3D. */
export function decal(outline: P2[], map: (x: number, y: number) => P3, rings = 3, grow = 0) {
  let cx = 0, cy = 0;
  outline.forEach(([x, y]) => ((cx += x / outline.length), (cy += y / outline.length)));
  const n = outline.length;
  const pos: number[] = [...map(cx, cy)], idx: number[] = [];
  for (let r = 1; r <= rings; r++)
    for (const [x, y] of outline) {
      const l = Math.hypot(x - cx, y - cy) || 1;
      const f = (r / rings) * (1 + grow / l);
      pos.push(...map(cx + (x - cx) * f, cy + (y - cy) * f));
    }
  for (let j = 0; j < n; j++) {
    const k = (j + 1) % n;
    idx.push(0, 1 + j, 1 + k);
    for (let r = 0; r < rings - 1; r++) {
      const a = 1 + r * n + j, b = 1 + r * n + k;
      idx.push(a, a + n, b, b, a + n, b + n);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

const area = (o: P2[]) => o.reduce((sum, [x, y], i) => sum + x * o[(i + 1) % o.length][1] - o[(i + 1) % o.length][0] * y, 0) / 2;
/** Turns an outline so that a decal of it faces out (dir 1) or in (dir -1). */
export const wound = (o: P2[], dir: number) => (area(o) * dir > 0 ? o : [...o].reverse());
const middle = (o: P2[]): P2 => [o.reduce((t, p) => t + p[0], 0) / o.length, o.reduce((t, p) => t + p[1], 0) / o.length];
const grown = (o: P2[], by: number): P2[] => {
  const [cx, cy] = middle(o);
  return o.map(([x, y]) => {
    const f = 1 + by / (Math.hypot(x - cx, y - cy) || 1);
    return [cx + (x - cx) * f, cy + (y - cy) * f];
  });
};

/** The rim of a window: a band around the outline, open in the middle. */
export function windowFrame(outline: P2[], map: (x: number, y: number) => P3, width: number) {
  const loops = [grown(outline, width), grown(outline, -0.004)].map((o) => [...o, o[0]].map(([x, y]) => map(x, y)));
  return sheet(loops);
}

/** Cuts window openings out of a panel. `flat` gives each corner of a triangle
 *  its place in the outline's own 2D space, or null where it can't be cut. */
function cut(g: THREE.BufferGeometry, holes: { outline: P2[]; flat: (x: number, y: number, z: number, i: number) => P2 | null }[]) {
  type V = { q: P2; a: number[] }; // place in 2D, then position and normal
  const pos = [...g.getAttribute("position").array], nor = [...g.getAttribute("normal").array];
  let idx = [...g.index!.array];
  // the part of a polygon on the left of the line a -> b (or the right)
  const clip = (poly: V[], a: P2, b: P2, left: boolean) => {
    const side = (v: V) => ((b[0] - a[0]) * (v.q[1] - a[1]) - (b[1] - a[1]) * (v.q[0] - a[0])) * (left ? 1 : -1);
    const out: V[] = [];
    poly.forEach((v, i) => {
      const w = poly[(i + 1) % poly.length], d = side(v), e = side(w);
      if (d >= 0) out.push(v);
      if ((d > 0 && e < 0) || (d < 0 && e > 0)) {
        const t = d / (d - e), mix = (m: number, n: number) => m + (n - m) * t;
        out.push({ q: [mix(v.q[0], w.q[0]), mix(v.q[1], w.q[1])], a: v.a.map((m, k) => mix(m, w.a[k])) });
      }
    });
    return out;
  };
  for (const { outline, flat } of holes) {
    const o = wound(grown(outline, 0.007), 1), c = middle(o);
    const xs = o.map((p) => p[0]), ys = o.map((p) => p[1]);
    const box = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const next: number[] = [];
    for (let k = 0; k < idx.length; k += 3) {
      const ids = idx.slice(k, k + 3);
      const tri = ids.map((i) => {
        const p = pos.slice(i * 3, i * 3 + 3);
        return { q: flat(p[0], p[1], p[2], i), a: [...p, ...nor.slice(i * 3, i * 3 + 3)] };
      });
      const far = (t: V[]) => t.every((v) => v.q[0] < box[0]) || t.every((v) => v.q[0] > box[1]) || t.every((v) => v.q[1] < box[2]) || t.every((v) => v.q[1] > box[3]);
      if (tri.some((v) => !v.q) || far(tri as V[])) {
        next.push(...ids);
        continue;
      }
      // take it apart slice by slice around the window's middle, keeping what
      // lies beyond the window's edge
      const parts: V[][] = [];
      let kept = 0;
      o.forEach((a, i) => {
        const b = o[(i + 1) % o.length];
        const part = clip(clip(clip(tri as V[], c, a, true), c, b, false), a, b, false);
        const size = part.length > 2 ? Math.abs(area(part.map((v) => v.q))) : 0;
        if (size > 1e-8) parts.push(part);
        kept += size;
      });
      if (kept > Math.abs(area(tri.map((v) => v.q!))) * 0.9999 || kept === 0 && area(tri.map((v) => v.q!)) === 0) {
        next.push(...ids);
        continue;
      }
      for (const part of parts) {
        const first = pos.length / 3;
        part.forEach((v) => (pos.push(...v.a.slice(0, 3)), nor.push(...v.a.slice(3))));
        for (let i = 1; i < part.length - 1; i++) next.push(first, first + i, first + i + 1);
      }
    }
    idx = next;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  out.setIndex(idx);
  return out;
}

/** A thin ribbon along a line drawn on the car's side (mouldings and seams). */
export function ribbon(line: P2[], width: number, lift: number, s: number, z: (x: number, y: number) => number = sideZ, n = 40) {
  const pts = line.length > 4 ? resample(line, n) : line.length > 2 ? resample(line, 14) : line;
  const grid = pts.map((p, i): P3[] => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const nx = (-(b[1] - a[1]) / l) * (width / 2), ny = ((b[0] - a[0]) / l) * (width / 2);
    return [-1, 0, 1].map((k) => {
      const x = p[0] + nx * k, y = p[1] + ny * k;
      return [x, y, s * (z(x, y) + (k ? lift * 0.3 : lift))];
    });
  });
  return sheet(grid, s < 0);
}
/** Puts a point drawn in side view onto the car's side. */
export const mapSide = (s: number, lift: number) => (x: number, y: number): P3 => [x, y, s * (sideZ(x, y) + lift)];

/** A box with rounded corners as an outline, [x, y] around its middle; `flare` widens the top. */
export function roundBox(w: number, h: number, r: number, flare = 0, cx = 0, cy = 0): P2[] {
  const out: P2[] = [];
  const corner = (x: number, y: number, a: number) => {
    for (let k = 0; k <= 5; k++) {
      const t = a + (k / 5) * (Math.PI / 2);
      const px = x + Math.cos(t) * r, py = y + Math.sin(t) * r;
      out.push([cx + px * (1 + (flare * py) / h), cy + py]);
    }
  };
  corner(w / 2 - r, h / 2 - r, 0);
  corner(-w / 2 + r, h / 2 - r, Math.PI / 2);
  corner(-w / 2 + r, -h / 2 + r, Math.PI);
  corner(w / 2 - r, -h / 2 + r, Math.PI * 1.5);
  // straight edges need points of their own to follow a curved surface
  return out.flatMap((p, i) => {
    const q = out[(i + 1) % out.length];
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]), m = Math.max(1, Math.round(l / 0.08));
    return Array.from({ length: m }, (_, k): P2 => [p[0] + ((q[0] - p[0]) * k) / m, p[1] + ((q[1] - p[1]) * k) / m]);
  });
}
