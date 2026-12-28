import * as THREE from "three";

// The desktop ink lines and the contact shading both read a picture of the
// scene's normals (the lines read its depth too). The composer draws everything
// in it with one plain material, which knows nothing about cut-out textures: every leaf card went
// in as its whole square, and the empty corners were inked round the mango
// tree like a torn veil (Ocee, Dec 27). Here cut-out pieces keep their holes.
type Manager = {
  material: THREE.Material;
  render: (gl: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera) => void;
};

export function cutOutNormals(pass: unknown) {
  const manager = (pass as { renderPass?: { overrideMaterialManager?: Manager } } | null)?.renderPass?.overrideMaterialManager;
  if (!manager || manager.material.userData.cutOut) return;
  const plain = manager.material;
  plain.userData.cutOut = true;
  // soft shadows on the ground, glows and glass leave no depth in the scene, so
  // none here either: the edge of a shadow's invisible sheet would get a line
  const unseen = new THREE.MeshBasicMaterial({ visible: false });
  const made = new Map<string, THREE.Material>();
  const withHoles = (from: THREE.MeshStandardMaterial) => {
    const map = from.map!;
    const key = [map.uuid, from.alphaTest, from.side].join("|");
    const old = made.get(key);
    if (old) return old;
    const m = plain.clone();
    m.side = from.side;
    m.onBeforeCompile = (s) => {
      s.uniforms.uHoles = { value: map };
      s.uniforms.uHolesAt = { value: map.matrix };
      s.uniforms.uHolesCut = { value: from.alphaTest };
      s.vertexShader = s.vertexShader.replace(
        "void main() {",
        "uniform mat3 uHolesAt;\nvarying vec2 vHoles;\nvoid main() {\nvHoles = ( uHolesAt * vec3( uv, 1.0 ) ).xy;",
      );
      s.fragmentShader = s.fragmentShader.replace(
        "void main() {",
        "uniform sampler2D uHoles;\nuniform float uHolesCut;\nvarying vec2 vHoles;\nvoid main() {\nif ( texture2D( uHoles, vHoles ).a < uHolesCut ) discard;",
      );
    };
    m.customProgramCacheKey = () => "normals-with-holes";
    made.set(key, m);
    return m;
  };
  manager.render = (gl, scene, camera) => {
    const shadows = gl.shadowMap.enabled;
    const kept: [THREE.Mesh, THREE.Material | THREE.Material[]][] = [];
    gl.shadowMap.enabled = false;
    scene.traverseVisible((o) => {
      const mesh = o as THREE.Mesh;
      const m = mesh.material as THREE.MeshStandardMaterial;
      if (!mesh.isMesh || !m || m.visible === false) return;
      kept.push([mesh, m]);
      mesh.material = m.depthWrite === false ? unseen : m.alphaTest > 0 && m.map && mesh.geometry.getAttribute("uv") ? withHoles(m) : plain;
    });
    gl.render(scene, camera);
    kept.forEach(([mesh, m]) => (mesh.material = m));
    gl.shadowMap.enabled = shadows;
  };
}
