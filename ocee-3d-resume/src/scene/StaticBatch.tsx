import { useEffect, useRef, type ReactNode } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { guessSurface, KIND, surfaceAll } from "./surface";
import { snapToPalette } from "./palette";
import { INK_HULL } from "./Primitives";
import { LITE } from "../lite";
import { stops } from "./stops";

// Merges every static mesh under it into one mesh per material, so the
// hundreds of small procedural pieces cost a handful of draw calls instead of
// one each. Anything animated is marked `userData={{ dynamic: true }}` and is
// left alone, as are instanced and transparent meshes.
// Size of the areas heavy batches are cut into (metres), and how heavy a
// batch must be before it is cut.
const CELL = 9;
const SPLIT_VERTS = 24000;
const cellOf = (p: THREE.Vector3) => `${Math.floor(p.x / CELL)},${Math.floor(p.z / CELL)}`;

// Which materials snap to the palette. Glowing ones don't, and leaves and water
// keep their own colours: snapping turned the mango tree olive and teal, and
// the swamp bright green.
const snaps = (m: THREE.MeshStandardMaterial) =>
  m.toneMapped !== false && !m.userData.keepColor && !["leaf", "water"].includes(guessSurface(m));

// A piece's own copy of a position or normal attribute, moved into place.
// Same sums as BufferGeometry.applyMatrix4, straight on the numbers: this runs
// for some 360,000 vertices while the page loads.
function placed(src: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, e: ArrayLike<number>, normal: boolean) {
  const n = src.count;
  const out = new Float32Array(n * 3);
  const plain = !(src as THREE.InterleavedBufferAttribute).isInterleavedBufferAttribute && !src.normalized && src.itemSize === 3;
  const a = src.array;
  for (let i = 0; i < n; i++) {
    const j = i * 3;
    const x = plain ? a[j] : src.getX(i), y = plain ? a[j + 1] : src.getY(i), z = plain ? a[j + 2] : src.getZ(i);
    if (normal) {
      // e is a 3x3 normal matrix
      const nx = e[0] * x + e[3] * y + e[6] * z;
      const ny = e[1] * x + e[4] * y + e[7] * z;
      const nz = e[2] * x + e[5] * y + e[8] * z;
      const l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
      out[j] = nx / l;
      out[j + 1] = ny / l;
      out[j + 2] = nz / l;
    } else {
      out[j] = e[0] * x + e[4] * y + e[8] * z + e[12];
      out[j + 1] = e[1] * x + e[5] * y + e[9] * z + e[13];
      out[j + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
    }
  }
  return new THREE.BufferAttribute(out, 3);
}

// The same three numbers on each of n vertices.
function flat3(n: number, a: number, b: number, c: number) {
  const out = new Float32Array(n * 3);
  for (let i = 0; i < out.length; i += 3) {
    out[i] = a;
    out[i + 1] = b;
    out[i + 2] = c;
  }
  return new THREE.BufferAttribute(out, 3);
}

// Once merged, the original pieces are never drawn again, but three.js would
// still walk all 2,400 of them every frame. Whole branches that hold nothing
// else are switched off, so it skips them.
const skip = () => {};
function sleepBranches(root: THREE.Object3D) {
  const asleep: THREE.Object3D[] = [];
  // returns true when nothing under o (o included) needs drawing or moving
  const idle = (o: THREE.Object3D): boolean => {
    if (o.userData.dynamic || (o as THREE.Light).isLight) return false;
    const drawn = o as THREE.Mesh;
    if ((drawn.isMesh || (o as THREE.LineSegments).isLine || (o as THREE.Points).isPoints || (o as THREE.Sprite).isSprite) && o.layers.isEnabled(0)) return false;
    const kids = o.children.map(idle);
    if (kids.every(Boolean)) return !!(drawn.isMesh || (o as THREE.LineSegments).isLine || kids.length);
    o.children.forEach((c, i) => kids[i] && asleep.push(c));
    return false;
  };
  root.children.forEach((c) => idle(c) && asleep.push(c));
  const awake = asleep.filter((o) => o.visible);
  awake.forEach((o) => {
    o.visible = false;
    o.updateMatrixWorld = skip;
  });
  return () =>
    awake.forEach((o) => {
      o.visible = true;
      Reflect.deleteProperty(o, "updateMatrixWorld");
    });
}

const isDynamic = (o: THREE.Object3D, root: THREE.Object3D | null) => {
  for (let p: THREE.Object3D | null = o; p && p !== root; p = p.parent)
    if (p.userData.dynamic) return true;
  return false;
};

// Phones: the camera's route from stop to stop, to tell how big a piece ever
// gets on screen.
const ROUTE = LITE
  ? stops.slice(1).flatMap((s, i) => Array.from({ length: 9 }, (_, k) => stops[i].pos.clone().lerp(s.pos, k / 8)))
  : [];
// A piece never seen larger than about a dozen pixels goes without an outline.
const OUTLINE_MIN = 0.012;

// `outline` false: no ink outlines on phones (for things that stay far away).
export function StaticBatch({ children, outline = true }: { children: ReactNode; outline?: boolean }) {
  const root = useRef<THREE.Group>(null);
  useEffect(() => {
    // Merge just after the first frame has painted, so the scene appears at
    // once instead of waiting on a long main-thread merge.
    let undo: void | (() => void);
    const id = window.setTimeout(() => {
      undo = merge();
    }, 0);
    return () => {
      window.clearTimeout(id);
      if (undo) undo();
    };
    function merge() {
    const g = root.current;
    if (!g) return;
    g.updateWorldMatrix(true, true);
    const inv = new THREE.Matrix4().copy(g.matrixWorld).invert();
    const rel = new THREE.Matrix4();
    const buckets = new Map<
      string,
      {
        mat: THREE.Material;
        cast: boolean;
        verts: number;
        geos: THREE.BufferGeometry[];
        src: THREE.Mesh[];
      }
    >();

    const hullGeos: THREE.BufferGeometry[] = [];
    const moves = isDynamic(g, null);
    const worldC = new THREE.Vector3();
    const outlined = (geo: THREE.BufferGeometry) => {
      if (!outline) return false;
      geo.computeBoundingSphere();
      if (moves) return true;
      const { center, radius } = geo.boundingSphere!;
      worldC.copy(center).applyMatrix4(g.matrixWorld);
      return ROUTE.some((p) => radius / p.distanceTo(worldC) > OUTLINE_MIN);
    };
    let hullVerts = 0;
    const im = new THREE.Matrix4();
    const ic = new THREE.Color();
    const tc = new THREE.Color();
    const nm = new THREE.Matrix3();

    // Bakes one copy of a mesh (or one instance of an instanced mesh) into its bucket.
    const add = (m: THREE.Mesh, matrix: THREE.Matrix4, tint?: THREE.Color) => {
      const src = m.geometry;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", placed(src.getAttribute("position"), matrix.elements, false));
      if (!src.getAttribute("normal")) src.computeVertexNormals();
      geo.setAttribute("normal", placed(src.getAttribute("normal"), nm.getNormalMatrix(matrix).elements, true));
      const uv = src.getAttribute("uv");
      if (uv) geo.setAttribute("uv", uv.clone());
      const vc = src.getAttribute("color");
      if (vc) geo.setAttribute("color", vc.clone());
      if (src.index) geo.setIndex(src.index.clone());
      else geo.setIndex([...Array(src.getAttribute("position").count).keys()]);
      // Plain materials that differ only in colour share one draw: the colour
      // moves into a vertex attribute. Textured materials batch per material.
      const mat = m.material as THREE.MeshStandardMaterial;
      const tintable = !!mat.userData.tintable;
      const plain =
        (!mat.map || tintable) &&
        (mat.type === "MeshStandardMaterial" ||
          mat.type === "MeshBasicMaterial");
      if (plain) {
        const c = tc.copy(mat.color);
        if (tint) c.multiply(tint);
        // B4: lock every non-glowing surface to the 16-swatch pastel palette
        if (snaps(mat)) snapToPalette(c);
        const n = geo.getAttribute("position").count;
        geo.setAttribute("color", flat3(n, c.r, c.g, c.b));
        if (!tintable) geo.deleteAttribute("uv");
        // finish and surface kind ride on the vertices too (see surface.ts,
        // SURF_ATTR), so plain pieces of any finish share one draw
        if (mat.type === "MeshStandardMaterial") {
          geo.setAttribute("aSurf", flat3(n, mat.roughness, mat.metalness, KIND[guessSurface(mat)] ?? 0));
        }
      }
      // Same-looking materials (apart from colour, for plain ones) share a bucket.
      const key = [
        mat.type,
        mat.map?.uuid,
        plain ? "" : mat.color.getHex(),
        plain ? "" : mat.roughness,
        plain ? "" : mat.metalness,
        mat.flatShading,
        mat.side,
        mat.emissive?.getHex(),
        mat.emissiveIntensity,
        mat.toneMapped,
        mat.fog,
        mat.transparent,
        mat.opacity,
        mat.depthWrite,
        uv ? 1 : 0,
        vc ? 1 : 0,
        plain ? "" : mat.userData.surface ?? "",
      ].join("|");
      let b = buckets.get(key);
      if (!b) {
        const shared = plain ? mat.clone() : mat;
        // the clone needs its own surface shader patch (see surface.ts)
        if (plain) delete shared.userData.surfDone;
        if (plain) {
          shared.color.set("#ffffff");
          shared.vertexColors = true;
          if (shared.type === "MeshStandardMaterial") {
            shared.userData.surface = "plaster";
            shared.userData.surfAttr = true;
          }
        }
        buckets.set(
          key,
          (b = { mat: shared, cast: false, verts: 0, geos: [], src: [] }),
        );
      }
      // a merged batch casts a shadow if any of its pieces did
      b.cast ||= m.castShadow;
      // phones: the bigger solid pieces (the ones that cast shadows) also
      // get an ink outline hull, merged per area like everything else
      if (LITE && m.castShadow && !mat.transparent && mat.side !== THREE.DoubleSide && outlined(geo)) {
        const h = new THREE.BufferGeometry();
        h.setAttribute("position", geo.getAttribute("position"));
        h.setAttribute("normal", geo.getAttribute("normal"));
        h.setIndex(geo.getIndex());
        h.boundingSphere = geo.boundingSphere;
        hullGeos.push(h);
        hullVerts += h.getAttribute("position").count;
      }
      b.verts += geo.getAttribute("position").count;
      b.geos.push(geo);
      if (b.src[b.src.length - 1] !== m) b.src.push(m);
    };

    const instBuckets = new Map<string, { src: THREE.InstancedMesh; mats: THREE.Matrix4[]; cols: THREE.Color[] | null; srcs: THREE.InstancedMesh[] }>();
    const ctr = new THREE.Vector3();
    const addInstanced = (inst: THREE.InstancedMesh, matrix: THREE.Matrix4) => {
      if (!inst.geometry.boundingSphere) inst.geometry.computeBoundingSphere();
      const c0 = inst.geometry.boundingSphere!.center;
      const kind = [inst.geometry.uuid, (inst.material as THREE.Material).uuid, inst.castShadow, !!inst.instanceColor].join("|");
      const snap = snaps(inst.material as THREE.MeshStandardMaterial);
      for (let i = 0; i < inst.count; i++) {
        inst.getMatrixAt(i, im);
        const mw = im.clone().premultiply(matrix);
        ctr.copy(c0).applyMatrix4(mw);
        const key = kind + "|" + cellOf(ctr);
        let b = instBuckets.get(key);
        if (!b) instBuckets.set(key, (b = { src: inst, mats: [], cols: inst.instanceColor ? [] : null, srcs: [] }));
        b.mats.push(mw);
        if (b.cols) {
          inst.getColorAt(i, ic);
          if (snap) snapToPalette(ic);
          b.cols.push(ic.clone());
        }
        if (b.srcs[b.srcs.length - 1] !== inst) b.srcs.push(inst);
      }
    };

    // phone ink edges (see Primitives): all merged into a single line draw
    const inkGeos: THREE.BufferGeometry[] = [];
    const inkSrc: THREE.Object3D[] = [];
    let inkMat: THREE.Material | null = null;
    g.traverseVisible((o) => {
      if ((o as THREE.LineSegments).isLineSegments && o.userData.ink) {
        if (isDynamic(o, g)) return;
        const l = o as THREE.LineSegments;
        const lg = new THREE.BufferGeometry();
        lg.setAttribute("position", l.geometry.getAttribute("position").clone());
        lg.applyMatrix4(rel.multiplyMatrices(inv, l.matrixWorld));
        inkGeos.push(lg);
        inkSrc.push(l);
        inkMat = l.material as THREE.Material;
        return;
      }
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      if (Array.isArray(m.material) || isDynamic(m, g)) return;
      rel.multiplyMatrices(inv, m.matrixWorld);
      if (rel.determinant() < 0) return; // mirrored: would flip faces
      const inst = m as THREE.InstancedMesh;
      if (!inst.isInstancedMesh) return add(m, rel);
      // Big instanced sets (leaf cards, sawgrass, hair) stay instanced, but
      // every set that shares a geometry and material is folded into one
      // (per area of the island), instead of one draw per plant.
      if (inst.count > 40) return addInstanced(inst, rel);
      const im0 = inst.material as THREE.MeshStandardMaterial;
      if (im0.map && !im0.userData.tintable) return;
      for (let i = 0; i < inst.count; i++) {
        inst.getMatrixAt(i, im);
        if (inst.instanceColor) inst.getColorAt(i, ic);
        add(m, im.premultiply(rel), inst.instanceColor ? ic : undefined);
      }
    });

    const merged: THREE.Mesh[] = [];
    const hidden: THREE.Mesh[] = [];
    buckets.forEach((b) => {
      if (b.geos.length < 2 && !b.mat.vertexColors)
        return b.geos.forEach((x) => x.dispose());
      // Heavy batches are cut into areas of the island, so the camera can
      // skip the parts behind it or off to the side; light ones stay whole
      // (one draw call beats culling a few hundred vertices).
      const groups = new Map<string, THREE.BufferGeometry[]>();
      for (const x of b.geos) {
        let k = "";
        if (b.verts > SPLIT_VERTS) {
          if (!x.boundingSphere) x.computeBoundingSphere();
          k = cellOf(x.boundingSphere!.center);
        }
        let arr = groups.get(k);
        if (!arr) groups.set(k, (arr = []));
        arr.push(x);
      }
      let made = false;
      groups.forEach((geos) => {
        const geo = mergeGeometries(geos);
        if (!geo) return;
        geo.computeBoundingSphere();
        const mesh = new THREE.Mesh(geo, b.mat);
        mesh.castShadow = b.cast;
        mesh.receiveShadow = true;
        g.add(mesh);
        merged.push(mesh);
        made = true;
      });
      b.geos.forEach((x) => x.dispose());
      if (!made) return;
      // Layer 31 is never rendered; unlike `visible`, it doesn't hide children.
      b.src.forEach((s) => s.layers.set(31));
      hidden.push(...b.src);
    });

    // ink hulls (phones), cut into areas so off-screen ones are skipped
    const hulls: THREE.Mesh[] = [];
    if (hullGeos.length) {
      const byCell = new Map<string, THREE.BufferGeometry[]>();
      for (const h of hullGeos) {
        const k = hullVerts > SPLIT_VERTS ? cellOf(h.boundingSphere!.center) : "";
        let arr = byCell.get(k);
        if (!arr) byCell.set(k, (arr = []));
        arr.push(h);
      }
      byCell.forEach((geos) => {
        const geo = mergeGeometries(geos);
        if (!geo) return;
        geo.computeBoundingSphere();
        const mesh = new THREE.Mesh(geo, INK_HULL);
        mesh.userData.inkHull = true;
        g.add(mesh);
        hulls.push(mesh);
      });
    }

    const instMade: THREE.InstancedMesh[] = [];
    const instHidden = new Set<THREE.InstancedMesh>();
    instBuckets.forEach((b) => {
      const n = b.mats.length;
      const out = new THREE.InstancedMesh(b.src.geometry, b.src.material, n);
      b.mats.forEach((mw, i) => out.setMatrixAt(i, mw));
      if (b.cols) b.cols.forEach((c, i) => out.setColorAt(i, c));
      out.castShadow = b.src.castShadow;
      out.receiveShadow = b.src.receiveShadow;
      out.computeBoundingSphere();
      g.add(out);
      instMade.push(out);
      b.srcs.forEach((s) => instHidden.add(s));
    });
    instHidden.forEach((s) => s.layers.set(31));

    let inkLines: THREE.LineSegments | null = null;
    if (inkGeos.length && inkMat) {
      const lg = mergeGeometries(inkGeos);
      inkGeos.forEach((x) => x.dispose());
      if (lg) {
        inkLines = new THREE.LineSegments(lg, inkMat);
        g.add(inkLines);
        inkSrc.forEach((s) => s.layers.set(31));
      }
    }

    const wake = sleepBranches(g);
    // a figure put in late (see Ocee.tsx) is merged after the scene's own passes
    surfaceAll(g, LITE);

    return () => {
      wake();
      hulls.forEach((m) => {
        g.remove(m);
        m.geometry.dispose();
      });
      instMade.forEach((m) => {
        g.remove(m);
        m.dispose();
      });
      instHidden.forEach((s) => s.layers.set(0));
      if (inkLines) {
        g.remove(inkLines);
        inkLines.geometry.dispose();
        inkSrc.forEach((s) => s.layers.set(0));
      }
      merged.forEach((m) => {
        g.remove(m);
        m.geometry.dispose();
        if ((m.material as THREE.Material).vertexColors)
          (m.material as THREE.Material).dispose();
      });
      hidden.forEach((s) => s.layers.set(0));
    };
    }
  }, []);
  return <group ref={root}>{children}</group>;
}
