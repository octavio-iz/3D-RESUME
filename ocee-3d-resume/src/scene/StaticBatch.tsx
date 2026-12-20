import { useEffect, useRef, type ReactNode } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

// Merges every static mesh under it into one mesh per material, so the
// hundreds of small procedural pieces cost a handful of draw calls instead of
// one each. Anything animated is marked `userData={{ dynamic: true }}` and is
// left alone, as are instanced and transparent meshes.
const isDynamic = (o: THREE.Object3D, root: THREE.Object3D) => {
  for (let p: THREE.Object3D | null = o; p && p !== root; p = p.parent)
    if (p.userData.dynamic) return true;
  return false;
};

export function StaticBatch({ children }: { children: ReactNode }) {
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
        geos: THREE.BufferGeometry[];
        src: THREE.Mesh[];
      }
    >();

    const im = new THREE.Matrix4();
    const ic = new THREE.Color();
    const tc = new THREE.Color();

    // Bakes one copy of a mesh (or one instance of an instanced mesh) into its bucket.
    const add = (m: THREE.Mesh, matrix: THREE.Matrix4, tint?: THREE.Color) => {
      const src = m.geometry;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", src.getAttribute("position").clone());
      if (!src.getAttribute("normal")) src.computeVertexNormals();
      geo.setAttribute("normal", src.getAttribute("normal").clone());
      const uv = src.getAttribute("uv");
      if (uv) geo.setAttribute("uv", uv.clone());
      const vc = src.getAttribute("color");
      if (vc) geo.setAttribute("color", vc.clone());
      if (src.index) geo.setIndex(src.index.clone());
      else geo.setIndex([...Array(src.getAttribute("position").count).keys()]);
      geo.applyMatrix4(matrix);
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
        const n = geo.getAttribute("position").count;
        const col = new Float32Array(n * 3);
        for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
        geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
        if (!tintable) geo.deleteAttribute("uv");
      }
      // Same-looking materials (apart from colour, for plain ones) share a bucket.
      const key = [
        mat.type,
        mat.map?.uuid,
        plain ? "" : mat.color.getHex(),
        mat.roughness,
        mat.metalness,
        mat.flatShading,
        mat.side,
        mat.emissive?.getHex(),
        mat.emissiveIntensity,
        mat.toneMapped,
        mat.fog,
        mat.transparent,
        mat.opacity,
        mat.depthWrite,
        m.castShadow,
        uv ? 1 : 0,
        vc ? 1 : 0,
        mat.userData.surface ?? "",
      ].join("|");
      let b = buckets.get(key);
      if (!b) {
        const shared = plain ? mat.clone() : mat;
        // the clone needs its own surface shader patch (see surface.ts)
        if (plain) delete shared.userData.surfDone;
        if (plain) {
          shared.color.set("#ffffff");
          shared.vertexColors = true;
        }
        buckets.set(
          key,
          (b = { mat: shared, cast: m.castShadow, geos: [], src: [] }),
        );
      }
      b.geos.push(geo);
      if (b.src[b.src.length - 1] !== m) b.src.push(m);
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
      // Big instanced sets (leaf cards, sawgrass, hair) already draw in one
      // call each; unrolling them would only slow down startup.
      if (inst.count > 40) return;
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
      const geo = mergeGeometries(b.geos);
      b.geos.forEach((x) => x.dispose());
      if (!geo) return;
      const mesh = new THREE.Mesh(geo, b.mat);
      mesh.castShadow = b.cast;
      mesh.receiveShadow = true;
      g.add(mesh);
      merged.push(mesh);
      // Layer 31 is never rendered; unlike `visible`, it doesn't hide children.
      b.src.forEach((s) => s.layers.set(31));
      hidden.push(...b.src);
    });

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

    return () => {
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
