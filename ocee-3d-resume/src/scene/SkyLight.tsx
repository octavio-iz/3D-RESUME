import { useEffect } from "react";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";

// Image-based light built in code (no download): a little scene of glowing
// panels (blue sky dome, horizon, warm low sun, sandy ground bounce) is
// pre-filtered once into scene.environment, so every surface gets soft sky
// light and believable reflections.
export function SkyLight({ size = 256 }: { size?: number }) {
  const { gl, scene } = useThree();
  useEffect(() => {
    const env = new THREE.Scene();
    const panel = (color: string, intensity: number, w: number, h: number, pos: [number, number, number], rot: [number, number, number]) => {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(w, h),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity), side: THREE.DoubleSide }),
      );
      m.position.set(...pos);
      m.rotation.set(...rot);
      env.add(m);
    };
    env.background = new THREE.Color("#8fc4ec").multiplyScalar(0.6);
    panel("#bfe3ff", 1.4, 80, 80, [0, 20, 0], [Math.PI / 2, 0, 0]); // sky dome
    panel("#7cc6ff", 0.8, 80, 14, [0, 6, -30], [0, 0, 0]); // horizon
    panel("#9fd4ff", 0.7, 80, 14, [0, 6, 30], [0, Math.PI, 0]);
    panel("#a9dbff", 0.6, 80, 14, [-30, 6, 0], [0, Math.PI / 2, 0]);
    panel("#ffd9a8", 0.9, 80, 14, [30, 6, 0], [0, -Math.PI / 2, 0]); // warm side
    panel("#fff1dc", 12, 5, 5, [1.5, 19, 2.5], [Math.PI / 2, 0, 0]); // overhead sun
    panel("#e9d6bf", 0.5, 80, 80, [0, -3, 0], [-Math.PI / 2, 0, 0]); // ground bounce
    // studio reflection panels: key, strip and fill highlights on glossy surfaces
    panel("#fff4e6", 1.8, 8, 5, [14, 9, 10], [0, -2.19, 0]);
    panel("#e0e8ff", 2.4, 1.5, 14, [-14, 7, 6], [0, 1.98, 0]);
    panel("#e6d8f5", 0.9, 12, 6, [0, 4, 18], [0, Math.PI, 0]);
    const pmrem = new THREE.PMREMGenerator(gl);
    const rt = pmrem.fromScene(env, 0.03, 0.1, 100, { size });
    scene.environment = rt.texture;
    scene.environmentIntensity = 0.48;
    pmrem.dispose();
    env.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) {
        m.geometry.dispose();
        (m.material as THREE.Material).dispose();
      }
    });
    return () => {
      scene.environment = null;
      rt.dispose();
    };
  }, [gl, scene, size]);
  return null;
}
