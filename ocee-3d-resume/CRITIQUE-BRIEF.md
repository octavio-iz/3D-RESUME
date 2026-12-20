# Octavio Izaurralde's 3D résumé site: brief for an expert critique (round 5)

## What it is
A personal résumé/portfolio website. A single full-screen 3D scene (React Three Fiber / Three.js,
Vite, TypeScript). Scrolling moves the camera through 7 stops, one stop per swipe; each résumé stop
pairs a frosted-glass text card (left) with a part of the scene. Bilingual EN/ES (Argentine voseo),
toggle top right. Moving film grain on top. Original build, inspired by NextWork's "3D résumé" and
Sen Zheng's about.senbuzy.com.

The scene: a Córdoba (Argentina) house whose facade is a walk-up streetwear kiosco for Octavio's real
brand Kiosco (kiosco.us), retrofitted solarpunk-style (PV, solar water heater, wind turbine, planters,
pergola), Miami palette leaning blue, on a sandy island that fades into an Everglades swamp.

## Scroll stops (see the 7 desktop screenshots; mobile-*.jpg are 390×844)
0. Opening: three-quarter view, sunset mural, bike rack, community garden, swamp with gators. Name + title.
1. The kiosk: shopkeeper (styled as Octavio, LA Mona tee) at the counter, tees on shelves, raised 3D
   "Kiosco" sign, category band, products clipped up, turntable, mate + termo, water dispenser, speakers.
2. The door: door swings open onto a studio (desk, monitor with an original pitchfork icon, bookshelf).
3. Solar panels: PV array, tube solar water heater, wind turbine, black water tank, battery + inverter.
4. Community garden: raised beds, trellis, sunflowers, mural behind.
5. The mango tree: a girl reading on the bench, pink bike, bins, rain barrel.
6. Works: three project cards + footer.

## LOCKED decisions (Octavio chose these; do NOT suggest changing them)
- Name "Octavio Izaurralde"; hero title "Sustainability Strategist · Brand Founder · Creative Technologist".
- Footer is only "© 2027 Kiosco Studios". No email/LinkedIn in the footer (they're in the top bar).
- Sound is OFF by default and opt-in only (Sound button). No autoplay.
- Top-left quick links: Works, LinkedIn, Contact. Résumé button appears only once a PDF link exists.
- No GitHub link for now. Project/résumé links stay blank until Octavio provides them; do not invent
  metrics, URLs, a domain, a PDF, email addresses or partner names.
- People: the shopkeeper and the reader are now Octavio's OWN rigged avatar models (GLB files he
  made and sent; Mixamo-style rig, posed in code by src/scene/avatarRig.ts). The code-built people
  (Ocee.tsx, Reader.tsx) stay only as fallbacks if a file can't load. Don't suggest other models,
  scans or generated people; critique the posing, materials, fit and integration.
- No "Skip to Works" button. No hanging sneakers. No sun disc in the sky (overhead midday light).
- The scene concept, palette (blue-leaning Miami), KIOSCO spelling, kiosk products and the
  English stop labels in EN / Spanish in ES are settled.
- Already declined or already verified false in earlier rounds: Substack link, hello@kiosco.us,
  "Copa Caliente", fallen mangoes on the ground, "the CSS reset is '-'" (it is `*`).

## Already done (rounds 1-2 + a UI UX Pro Max pass)
- Modular scene in `src/scene/`; static meshes merged (`StaticBatch`, ~240 draw calls); lazy 3D chunk;
  hero poster stills while the scene loads; error boundary; DPR cap; reduced-motion support.
- Dot nav with aria-current and labels; sr-only live stop announcement; 44px touch targets;
  keyboard focus rings; "opens in a new tab" for screen readers; print stylesheet; safe areas.
- Desktop-only SSAO/bloom/vignette; triplanar surface detail; PMREM sky lighting.
- Z-fighting flicker fixed across the facade, roof, studio and door (no coplanar faces).

## Done since round 3 (already live, do not re-suggest)
- Warm milk-glass cards; deeper midday shadows (no ambient light, env 0.48, exposure 0.94).
- Per-stop lenses (fov 50/40/34/46/52/38/44), slow handheld breathing, bank into turns (≤2°),
  lens widens up to +3° mid-move, frame-time clamp; all motion off with prefers-reduced-motion.
- Desktop-only depth of field auto-focused per stop (Works focuses on the kiosco), bokeh 1.76,
  faint chromatic aberration, vignette; CSS grade on the canvas (contrast/saturate 1.06 plus a
  20% pink-to-teal soft-light overlay).
- Mural self-glow with a gallery light and fixture; studio poster; studio reflection panels in
  the sky light; glossy teal trim; matte stucco.
- Basking gator moved to the right shoreline facing the camera; tube heater faces the street,
  tank rests on its posts; longer, closer-fitting skirt; speaker fronts fit their cabinets.
- Door stop camera: pos [1.0, 1.45, 4.02], look [1.125, 1.25, 1.3] (Octavio's choice).

## Done since round 4 (already live, do not re-suggest)
- Gemini round 4: colour grade desktop-only; lighter gators and palms; phones skip extra lights
  and contact shadows; static mesh merge after first paint; phone dpr [1, 1.25] + PerformanceMonitor;
  WebGL context-loss handler; printed book pages; cool kicker light in the kiosk.
- Octavio's avatar as shopkeeper (src/scene/OceeAvatar.tsx): leaning on the counter, hands flat,
  shaka every 7 s (1 s after arriving, 2 s on, 5 s off), white OVERSIZED LA Mona tee (shirt mesh
  inflated in the build), white sunglasses with blue mirror lenses on the head bone.
- "The lady" avatar as the reader (src/scene/ReaderAvatar.tsx): seated, leaning back, both hands
  gripping the book's side edges, a page turns every 8 s. Her outfit is what her file has
  (orange hoodie, jeans).
- Avatar files: no meshopt (it made skinned meshes invisible in this three/drei setup); quantized
  + webp textures. On the hosted preview they are served as artifact assets.
- Moebius pass 1 (10 changes, all applied; see PROMPT-ROUND-5 Part 0 for exact locations).
- Gator on the right shoreline now faces the kiosco (rotation y -2.57).
- Scroll (src/scroll.ts): sections sized to the scroller (not 100dvh), snap-to-nearest 140 ms after
  any native scroll, camera holds on its stop inside tall sections, quick flicks and fresh trackpad
  swipes count.
- Phone pass: 30 fps render clock on phones (frameloop "demand"), sun shadow map redrawn every 3rd
  frame, no backdrop-filter blur on phones (solid glass), static grain on phones, avatars mount
  3.5 s / 5 s after first paint with the code-built people meanwhile, smaller phone text, EN/ES +
  sound on a second row under 400 px.

## Current weight (gzip)
three 194 KB, react 47 KB, r3f 43 KB, SceneCanvas 46 KB, postprocessing 24 KB, app 10 KB,
CSS 3 KB, images ~210 KB (product atlas 86 KB, hero stills 98 KB). Avatar models: ocee-avatar.glb
2.0 MB (about 1.3 MB gzip), reader.glb 2.3 MB (about 1.5 MB gzip). Everything else is built in code.

## What to critique (go deep)
Art direction and realism of the scene and the two people, composition per stop, camera framing,
typography and layout of the 2D overlay, copy, accessibility (WCAG 2.2 AA), mobile, performance
(load size, GPU cost, frame time), code architecture and React Three Fiber practice, SEO/meta.
Give concrete, file-and-line-specific fixes, ranked by impact. Verify each claim against the code below
before stating it.

## Files (all source is in codebase.txt below)
- `src/Scene.tsx` composition root; `src/scene/*` (House, Environment, OceeAvatar, ReaderAvatar,
  avatarRig, Deferred, AvatarErrorBoundary, Ocee, Reader, Anatomy, surface.ts (shared shader patch),
  Newsstand, Solarpunk, Citroen2CV, stops, CameraRig, StaticBatch, Effects, palette…)
- `src/content.ts` all text (EN/ES); `src/App.tsx`, `src/styles.css` overlay; `src/scroll.ts`;
  `src/audio.ts` synthesized music; `src/SceneCanvas.tsx` (+ PhoneClock); `src/lite.ts`; `src/Grain.tsx`; `src/SunRays.tsx`
