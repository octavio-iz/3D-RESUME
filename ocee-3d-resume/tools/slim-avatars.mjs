// Slims the two avatar models (ocee-avatar.glb, reader.glb) for the web.
//   node tools/slim-avatars.mjs <in.glb> <out.glb> [--meshopt]
// - simplifies the heavy hair cards and eyelashes (they're seen from a few
//   metres away, never close up)
// - drops the teeth (the mouths are closed)
// - drops the normal and roughness maps: the figures are painted flat and
//   matte to match the gouache scene, so those maps no longer show
// - removes anything left unused, reorders for the GPU cache
// - with --meshopt, compresses the geometry (EXT_meshopt_compression; three's
//   GLTFLoader decodes it with the decoder drei's useGLTF already loads)
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS, EXTMeshoptCompression } from "@gltf-transform/extensions";
import { dedup, prune, simplify, weld, reorder } from "@gltf-transform/functions";
import { MeshoptEncoder, MeshoptSimplifier } from "meshoptimizer";

const [input, output, ...flags] = process.argv.slice(2);
await MeshoptSimplifier.ready;
await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.encoder": MeshoptEncoder });
const doc = await io.read(input);
const root = doc.getRoot();

// how much of each mesh to keep (by node name)
const ERR = Number(process.env.ERR || 0.02);
const KEEP = { haircut: 0.3, AvatarEyelashes: 0.4 };
const DROP = new Set(["AvatarTeethLower", "AvatarTeethUpper"]);

for (const node of root.listNodes()) {
  const name = node.getName();
  const mesh = node.getMesh();
  if (!mesh) continue;
  if (DROP.has(name)) {
    node.setMesh(null);
    node.dispose();
    continue;
  }
}
for (const mat of root.listMaterials()) {
  mat.setNormalTexture(null);
  mat.setMetallicRoughnessTexture(null);
  mat.setOcclusionTexture(null);
  mat.setMetallicFactor(0);
  mat.setRoughnessFactor(Math.max(mat.getRoughnessFactor(), 0.85));
}
await doc.transform(dedup(), prune(), weld());
for (const node of root.listNodes()) {
  const ratio = KEEP[node.getName()];
  const mesh = node.getMesh();
  if (!ratio || !mesh) continue;
  // simplify only this mesh: run it on a temporary doc-wide pass filtered by mesh
  for (const prim of mesh.listPrimitives()) {
    const before = prim.getAttribute("POSITION").getCount();
    const { simplifyPrimitive } = await import("@gltf-transform/functions");
    simplifyPrimitive(prim, { simplifier: MeshoptSimplifier, ratio, error: ERR, lockBorder: false });
    console.log(node.getName(), before, "->", prim.getAttribute("POSITION").getCount());
  }
}
await doc.transform(prune(), reorder({ encoder: MeshoptEncoder }));
if (flags.includes("--meshopt")) {
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
}
await io.write(output, doc);
