import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { copy } from "./src/content";

// base "./" keeps asset paths relative, so the build works on GitHub Pages
// under /<repo>/ as well as at a domain root.
// The 3D scene used to start downloading only after React had loaded and run.
// These hints let the browser fetch the scene's code (three.js, the React
// Three Fiber layer and the scene itself) while the page is still parsing, at
// low priority so the opening picture and the page's own script come first.
function preloadScene(): Plugin {
  return {
    name: "preload-scene",
    apply: "build",
    transformIndexHtml: {
      order: "post",
      handler(html, ctx) {
        const scene = Object.values(ctx.bundle ?? {}).find(
          (c) => c.type === "chunk" && c.name === "SceneCanvas",
        );
        if (!scene || scene.type !== "chunk") return html;
        const tags = [...scene.imports, scene.fileName]
          .filter((f) => f.endsWith(".js") && !html.includes(f))
          .map((f) => `<link rel="modulepreload" crossorigin href="./${f}" fetchpriority="low">`)
          .join("\n    ");
        return html.replace("</head>", `  ${tags}\n  </head>`);
      },
    },
  };
}

// Search engines and visitors without scripts used to get the opening
// paragraph and nothing else. This writes the English résumé cards and the
// project links into the page's plain HTML too, straight from
// src/content.ts. React replaces it.
function plainResume(): Plugin {
  const esc = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
  const { resume, works, ui } = copy.en;
  const cards = resume.map(
    (r) =>
      `<section class="panel"><article class="card"><h2>${esc(r.role)}</h2><p class="org">${esc(r.org)}</p><ul>${r.points.map((p) => `<li>${typeof p === "string" ? esc(p) : `<a href="${esc(p.href)}">${esc(p.text)}</a>`}</li>`).join("")}</ul></article></section>`,
  );
  const rows = works.map((w) => {
    const text = `<div class="row-text"><h3>${esc(w.title)}</h3><p class="row-line">${esc(w.description)}</p></div>`;
    const head = w.group ? `<h3 class="row-group">${esc(w.group)}</h3>` : "";
    return `<li>${head}${w.href ? `<a class="row" href="${esc(w.href)}">${text}</a>` : `<div class="row">${text}</div>`}</li>`;
  });
  const html = `${cards.join("")}<section class="panel works rise"><div class="sheet"><h2>${esc(ui.works)}</h2><ul class="rows">${rows.join("")}</ul></div></section>`;
  return {
    name: "plain-resume",
    transformIndexHtml: { order: "pre", handler: (page) => page.replace(/<!-- resume and projects:.*?-->/, () => html) },
  };
}

export default defineConfig({
  plugins: [react(), preloadScene(), plainResume()],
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
