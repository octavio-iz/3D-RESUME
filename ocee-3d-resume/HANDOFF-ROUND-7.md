# Handoff: finish the Moebius upgrades, then A1 and A2 (round 7)

You are taking over work on Octavio (Ocee) Izaurralde's 3D résumé site: a scroll-through solarpunk
"Kiosco" kiosk scene built with React Three Fiber and three.js. Ocee is the owner. They review on a
real phone and a desktop, give short visual notes, and expect each change to be tested before it ships.

Read this whole file before you touch anything. Then read `CRITIQUE-BRIEF.md` (same folder), especially
the **LOCKED decisions** section.

---

## 1. Where things are

- Repo: `github.com/octavio-iz/3D-RESUME`, checked out at `/Users/oc/Projects/site3d`.
- **The repo root is the published site** (`index.html`, `assets/`, `hero-*.webp`, `ocee-avatar.glb`,
  `reader.glb`). Never edit those by hand: they're build output.
- **Source**: `/Users/oc/Projects/site3d/ocee-3d-resume` (Vite 5, React 18, @react-three/fiber 8,
  drei 9.122, @react-three/postprocessing, three 0.187, TypeScript).
- Node v26 is at `/usr/local/bin` (`export PATH=/usr/local/bin:$PATH` if your shell doesn't find it).
- Publish = `cd ocee-3d-resume && npm run build`, then replace the repo root's `index.html` and
  `assets/` with the contents of `ocee-3d-resume/dist/` (`git rm -r assets index.html`, then
  `cp -R ocee-3d-resume/dist/. .`). Commit that as its own "Rebuild the published site …" commit.

## 2. Branch state when you start

- `main` (on GitHub) has everything up to the merge commit `c3fdb5e`.
- Branch **`moebius-speed-round6`** is 3 commits ahead of main:
  - `688bb7e` A3: lighter shading on phones (sky light probe instead of a reflection map)
  - `7604718` Rebuild the published site with A3
  - `HANDOFF` commit: this file and the perf harness in `tools/perf/`.
- **First step:** check that A3 looks right (run the harness, look at the phone screenshots), then
  fast-forward `main` to `moebius-speed-round6` and push. Ocee approves pushes to main; if your
  environment blocks the push, give Ocee the exact command instead of working around the block:
  `git checkout main && git merge --ff-only moebius-speed-round6 && git push origin main`

## 3. Workflow rules (Ocee's)

- Work on a git branch, **one commit per item**, and **test each item in a browser** (desktop and
  phone profiles, every stop) before moving to the next.
- **A1 and A2 each get their own branch, one at a time**: branch A1 off main, finish and test it, merge
  it into main; only then branch A2 off the updated main. Test each one before merging.
- Commit messages: what changed and why, plus measured numbers when it's a speed item.
- Don't create pull requests unless Ocee asks.
- Keep the code comments' tone: short, plain, explain *why*.
- Don't invent links, metrics, emails, partner names or a domain. Sound stays off by default.

## 3b. Keep the cards and text easy to edit (Ocee still has changes to make)

- All copy lives in `src/content.ts` (EN and ES) and the cards are plain HTML/CSS (`src/App.tsx`,
  `src/styles.css`). Editing a card or a line of text must stay a one-file change plus a normal build.
- **A1 and A2 must not bake any card text, `content.ts` copy, or the EN/ES sign text into
  `world.glb` or a lightmap.** Anything that shows words stays live and is built from code at runtime.
- Editing text must never require re-running the world bake. If a change could make it so, stop and
  ask Ocee first.
- After A1 and after A2, prove it: change one card's text in `content.ts`, run `npm run build` (no
  bake), check the new text shows on desktop and phone, then revert.

## 4. Locked choices (don't reverse without asking Ocee)

Everything under LOCKED in `CRITIQUE-BRIEF.md`, plus:
- The avatars are Ocee's own GLB models (`public/ocee-avatar.glb`, `public/reader.glb`, slimmed with
  `tools/slim-avatars.mjs`). Never replace them. The code-built people are fallbacks only.
- Spoonbill stays far. Reader's lean stays. Strong film grain on desktop. **No sun disc.** Overhead
  midday light. Phone antialias stays ON.
- **Shaka** (`src/scene/OceeAvatar.tsx`), signed off after many rounds: wrist at shoulder height in
  front of him, forearm sloping up from a lower outward elbow, thumb above the pinky, knuckles toward
  the street (forearm turned over half a turn), hand straight on the forearm (no wrist bend), the shake
  is a small roll about the hand's own axis (0.22 rad). Happens once per kiosk visit, 1 s after arrival.
- Kiosk category band (TEES / CAPS / TOTES / PRINTS / ART): coral and lavender panels.
- Reader turns the page palm down. Alligator gape is the halved one.
- **Works view**: the 2CV starts 1 s after arrival and drives right to left; each Works card fades in
  (1.8 s) as the car passes it; the "Works" heading fades in with the middle card
  (`src/scene/workPops.ts`, driven from `Citroen2CV.tsx`). No pop-ups.
- Sunflowers face the sun (`SUN_POS` in `Sunflower.tsx`, shared with the light in `Scene.tsx`).
  Trellis vines use `tight` leaf clumps so they stay on the frame.

## 5. What's already done (don't redo)

Speed (LIST A):
- **A6** shader warm-up: `src/scene/WarmUp.tsx` compiles every program before the poster lifts;
  avatars stay on the stand-in (Suspense) until their own shaders compile. `SunSweep` keeps its light
  on at zero intensity (toggling `visible` changed the light count and recompiled ~34 programs).
- **A4** fewer draws: `StaticBatch.tsx` merges plain materials by a per-vertex `aSurf` attribute
  (roughness, metalness, surface kind), splits heavy batches into 9 m cells, folds big instanced sets
  into per-cell InstancedMeshes; clouds merged per kind; sphere/rounded-box detail capped on phones.
- **A5** avatars slimmed with meshopt (2.0 / 2.3 MB → 0.68 / 0.74 MB). drei's `useGLTF` decodes it.
- **A7** desktop rests: `frameloop="demand"` everywhere; `DesktopClock` in `SceneCanvas.tsx` renders
  every frame while scrolling, moving the mouse, or on the kiosk/Works stops, else about half rate.
  SSAO at `resolutionScale={0.5}`.
- **A3** phones: `SkyLight.tsx` turns the sky panels into a `LightProbe` (no per-pixel environment
  map); metal capped at 0.2 metalness on phones (`FRAG_METAL` in `surface.ts`).
- Not done: **A1, A2** (yours), and A8–A10 (SEO pre-render, phone bottom-sheet cards, per-stop URLs
  and focus). **Ask Ocee before starting A8–A10.**

Moebius look (LIST B):
- **B3** cel shading: `FRAG_TOON` in `surface.ts`: sun snapped to three flat tones, flat highlight
  dabs, sky reflections at 55%, shade cooled to lavender. Phones too.
- **B1** desktop ink: `LigneClaire.tsx` draws bold depth outlines (2 px), creases from the normal pass
  and depth curvature, lighter colour-edge lines, with pen wobble and distance fade.
- **B2** phone ink: inverted-hull outlines (`INK_HULL` / `addInkHulls` in `Primitives.tsx`), merged
  per cell in `StaticBatch`, plus body/head/clothes hulls on both avatars.

## 6. Your work, in this order

### Part 1: the remaining Moebius items (one branch, e.g. `moebius-look-round7`, one commit each)

Ranked by impact. For each: technique, what it touches, and the phone budget.

- **B4 Locked pastel palette.** Snap every colour to a 14–16 swatch palette while `StaticBatch`
  merges (vertex colours), plus a colour-lookup pass on desktop to pull lights and fog together.
  The blue-leaning Miami palette stays. Phone cost: none.
- **B5 Ink along shadow edges.** Shader patch: a thin plum line along the edge of cast shadows, and
  cast shadows become flat lavender instead of just darker. Touches ground, walls, awnings, pergola.
  Phone cost: low.
- **B6 Visible hatching, phones too.** Two-direction cross-hatching in deep shade, heavier where
  darker. Today's hatching (`FRAG_TOON`, `#ifndef SURF_LITE`) is desktop only, 18%, within 14 m.
  Phone cost: low.
- **B7 Painted sky.** Replace the sky with a custom shader: hard-edged colour bands, long cirrus
  brushstrokes, flat inked cloud shapes instead of 3D puffs. **Still no sun disc.** Fewer draws than
  now. Touches `SunsetSky` and the clouds in `Environment.tsx`.
- **B8 Stepped distance haze.** Patch the fog into 3–4 flat pastel bands (lilac to mint) so swamp,
  palms and far shore read as layered cut-outs. Phone cost: about zero.
- **B9 People in the same style.** Flatten avatar textures to flat colour fills at load, same shading
  and outline as the world, flat white highlight on hair. **Poses stay exactly as they are.**
- **B10 Foliage as clean shapes.** Tweak leaf-card normals (`foliage.ts`) so each crown shades as 2–3
  clean tone masses with an inked outer edge. Mango tree, palms, garden plants, sunflowers.

Show Ocee screenshots after each (desktop and phone, at least the opening view and the stop that
changed most). Merge the branch into main when Ocee is happy.

### Part 2: A1, pre-build the static world (own branch, e.g. `a1-prebuilt-world`)

Goal: phones stop building ~600 meshes, drawing canvas textures, generating noise and merging on the
main thread at startup. Do that once at build time and ship one compressed model.

Suggested approach (you decide the details):
- Keep the code as the source of truth. Add a bake mode (for example `?bake`) that renders the scene,
  lets `StaticBatch` merge, then exports the merged static result with `GLTFExporter`, and a script in
  `tools/` that drives it in headless Chrome and compresses the output with gltf-transform + meshopt
  (already dev dependencies) into `public/world.glb`.
- At runtime, load `world.glb` instead of mounting the static components. Keep a `?live` flag that
  builds from code, for development.
- What must stay live (not baked): anything with `userData.dynamic` (avatars, door, 2CV, spoonbill,
  turntable, the EN/ES signs via `useLangMap`, shaka, Works fade), animated water, swaying palms and
  leaves if they animate, the alligator, `SunSweep`.
- Things the bake must keep working: the `aSurf` vertex attribute and `userData.surfAttr` path in
  `surface.ts` (custom attributes need to survive export: name it `_ASURF` in glTF or similar), vertex
  colours, the per-cell split (culling), the phone ink hulls, `castShadow` / `receiveShadow`, and the
  shader warm-up.
- Canvas textures (signs, sticker panels, gravel) need to be exported as images. Keep them small
  (webp/ktx2) and check the total download size against today's.
- Test: identical screenshots (desktop and phone, all 7 stops) compared with main, and the startup
  numbers below. Commit message with before/after numbers. Then merge into main.

### Part 3: A2, bake the sun shadows (own branch off the updated main, e.g. `a2-baked-shadows`)

Goal: every shadow-map update redraws the whole scene. Bake the sun shadow and soft shading for the
static world, so only moving things need live shadows. Phones could then update them every frame
(today: every 3rd, `PhoneClock` in `SceneCanvas.tsx`), and desktop could lighten its shading pass.

Suggested approach:
- Bake in the A1 bake step: sun visibility toward `SUN_POS`, plus ambient occlusion, into a lightmap
  texture for big flat surfaces (ground, walls, roof) and a vertex attribute for detailed props.
- At runtime the static world stops casting/receiving the live shadow map. A small live shadow map
  with a tight camera covers only the moving things (avatars, door, 2CV, spoonbill), and those
  shadows must still land on the baked ground.
- The overhead midday light and the B3/B5 shading must look the same as before. Compare screenshots.
- Merge into main only after testing.

## 7. Testing and numbers

The harness is in `ocee-3d-resume/tools/perf/`:

```bash
cd /Users/oc/Projects/site3d/ocee-3d-resume
bash tools/perf/run.sh <tag> 5180 shots
```

It builds to a temp folder, serves it, and runs headless Chrome (needs Google Chrome installed) on a
desktop profile (1600×1000) and a phone profile (390×844, DPR 2, touch, 4× CPU throttle). It clicks
through all 7 stops, prints JSON per profile, and saves `desktop-<i>.jpg` / `mobile-<i>.jpg` to
`tools/perf/out/<tag>/` (git-ignored). The `?stats` URL flag exposes the R3F state as `window.__r3f`.

JSON fields: `readyMs` (poster lifts), `loadLongTasks`, `programsAtReady` / `programs` (shader count;
should not grow after ready), `geos`, `tex`, and per stop: long tasks on arrival, draw calls and
triangles per render, renders per 60 display frames, median and p95 frame time.

Numbers on main today (headless, Apple M4):
- Desktop: ready about 1.3 s, 127 programs, no long tasks on arrival, 9–19 draws per render.
- Phone: ready about 1.9–2.0 s, 59 programs, load long tasks about 1.7 s in total, opening view
  about 250–290 draws and 515–555k triangles, kiosk about 190 draws.

Known harmless console noise: React `fetchPriority` warning, THREE.Clock deprecation, and
PCFSoftShadowMap falling back to PCF.

## 8. Key files

- `src/SceneCanvas.tsx`: Canvas setup, `DesktopClock`, `PhoneClock`, warm-up.
- `src/Scene.tsx`: lights (`SUN_POS`), sky, fog, the world composition, `StaticBatch`.
- `src/scene/StaticBatch.tsx`: merging, cells, instancing, phone ink hulls.
- `src/scene/surface.ts`: the shader patch for every material (surface detail, toon, hatching, metal).
- `src/scene/LigneClaire.tsx`, `Effects.tsx`: desktop post pass (ink lines, SSAO, DOF, bloom).
- `src/scene/SkyLight.tsx`: sky light (PMREM on desktop, light probe on phones).
- `src/scene/Environment.tsx`: sky, clouds, palms, garden, alligator, swamp.
- `src/scene/House.tsx`, `Newsstand.tsx`, `Solarpunk.tsx`: the kiosk and its dressing.
- `src/scene/OceeAvatar.tsx`, `ReaderAvatar.tsx`, `avatarRig.ts`: the posed avatars.
- `src/scene/Citroen2CV.tsx`, `workPops.ts`: the Works drive-by and card fades.
- `src/scene/foliage.ts`, `Primitives.tsx`: leaf cards, boxes, ink lines and hulls.
- `src/lite.ts`: the phone flag (`LITE`: coarse pointer or width < 700).
- `tools/slim-avatars.mjs`: avatar slimming. `tools/perf/`: the harness.

When you finish, give Ocee a short summary: what changed, the before/after numbers, screenshots, and
whatever is waiting on them (pushes, decisions).
