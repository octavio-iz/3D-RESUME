import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// base "./" keeps asset paths relative, so the build works on GitHub Pages
// under /<repo>/ as well as at a domain root.
export default defineConfig({
  plugins: [react()],
  base: "./",
  build: {
    chunkSizeWarningLimit: 800,
    rollupOptions: {
      output: {
        // Vendor libraries get their own long-lived chunks, so editing the scene
        // or the text doesn't make returning visitors re-download three.js.
        manualChunks(id) {
          // Vite's preload helper must not ride in a vendor chunk, or the entry
          // has to load three.js before the page can show anything
          if (id.includes("vite/preload-helper")) return "preload";
          if (!id.includes("node_modules")) return;
          // post-processing (ambient occlusion, bloom) only loads on desktop
          if (id.includes("postprocessing") || id.includes("n8ao")) return "fx";
          if (id.includes("/three/")) return "three";
          if (id.includes("@react-three") || id.includes("three-stdlib") || id.includes("troika") || id.includes("camera-controls") || id.includes("maath") || id.includes("zustand") || id.includes("its-fine") || id.includes("suspend-react")) return "r3f";
          if (id.includes("react-reconciler")) return "r3f";
          if (/node_modules\/(react|react-dom|scheduler)\//.test(id)) return "react";
        },
      },
    },
  },
});
