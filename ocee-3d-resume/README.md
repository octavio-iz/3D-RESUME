# Ocee · 3D résumé

A scroll-driven 3D résumé site in the style of the NextWork "3D résumé" project.
React + React Three Fiber + Vite + TypeScript.

- **Edit your content:** `src/content.ts` (every `PLACEHOLDER` is a guess to replace).
- **Run locally:** `npm install` then `npm run dev`.
- **Check and build:** `npm run typecheck`, then `npm run build` → `dist/`.

## How it works
The page has 7 full-height sections (hero, 5 résumé entries, works). Scrolling moves the camera from the
hero view to 5 spots on a Córdoba-style house whose facade is a streetwear kiosco, retrofitted solarpunk style
(kiosco, door into the studio, solar roof, community garden, mango tree bench), then pulls back for Works.
The island fades into an Everglades swamp with one gator swimming and one on the bank.
Everything is built from simple shapes in code, apart from the two avatar models (`public/ocee-avatar.glb`, `public/reader.glb`).

## Where things live
- `src/Scene.tsx`: composition root (lights, fog, which pieces go where).
- `src/scene/palette.ts`: colours `C` and house dimensions.
- `src/scene/stops.ts`: camera stops `STOPS` (`mlook` = optional look target on portrait phones) and label positions `LABEL_POS`.
- `src/scene/CameraRig.tsx`: camera movement, portrait framing, floating labels (they fade out after the hero).
- `src/scene/House.tsx`: facade, kiosco, door + studio, roof, mural, battery, refill tap, solar heater.
- `src/scene/Environment.tsx`: street, bikes, garden, mango tree, palms, swamp, gators, sky, clouds.
- `src/scene/deuxChevaux.ts`: the Citroën 2CV's curves, traced from a side view of the real car, and the surfaces built from them; `Citroen2CV.tsx` assembles and drives it, on the tall wheels in `donkWheel.ts`, with Ocee at the wheel (`Driver.tsx`).
- `src/scene/Primitives.tsx`: shared geometry/material caches, `Box`, `Tube`, `Leaves`, `Instanced`.
- `src/scene/StaticBatch.tsx`: merges all static meshes into a few draw calls at load (see below).
- `src/scroll.ts`: one stop per swipe; a link for each stop (`#intro` … `#works`, see `SLUGS`); tall panels scroll natively until their edge; `goToStop`, `onActiveIndex`.
- `src/App.tsx`, `src/styles.css`: page overlay, right-side dot nav, quick links, Sound and Motion buttons, safe-area padding.
- `src/SceneCanvas.tsx` (lazy chunk, wrapped in `ErrorBoundary`), `src/Grain.tsx` (film grain).
- `src/motion.ts`: the Motion button (pause the grain and the scene's ambient motion; starts paused with reduced motion).
- `index.html`: link previews (`public/og.jpg`, 1200×630) and a plain-HTML copy of the opening screen. Keep its words in step with `src/content.ts`.

## Performance
`StaticBatch` bakes every static mesh (and instanced mesh) into one mesh per material look, with the
colour moved into a vertex attribute. Anything animated is marked `userData={{ dynamic: true }}` and left alone
(door, turbine blades, battery bars, rain drops, clouds, gator tail and jaw); those are batched inside their own
moving group. Result at 1440×900: about 240 draw calls per frame including the shadow pass, down from about 4,100.
When you add an animated object inside the scene, give its moving group `userData={{ dynamic: true }}`.
Vendor code is split into `react`, `r3f` and `three` chunks so it caches across deploys. Vite's preload helper has its own tiny `preload` chunk, so the page text never waits for three.js: after a build, `dist/assets/index-*.js` should import only `react` and `preload`.

## Kiosco products and sign
The kiosco shows Ocee's real products from kiosco.us (`src/scene/Newsstand.tsx`), styled after a street-art newsstand:
the Kiosco logo sign, a TEES · CAPS · TOTES · PRINTS · ART band, product cards clipped on a wire and on the counter rack,
sticker panels, hanging sneakers and pigeons. The images are baked once into `src/assets/`:
- `tools/atlas.py <dir> src/assets/kiosco-products.webp meta.json` builds the 4×4 product atlas from `<dir>/p.json`
  (kiosco.us/products.json) and `<dir>/img00…` (each product's first image). Re-run it when the shop changes.
- `tools/sign.py logo.jpg src/assets/kiosco-sign.webp` builds the sign from the Kiosco logo plus the tagline.

## Realism pass (code only, no downloaded models)

- `src/scene/SkyLight.tsx`: image-based light (sky, low sun, ground bounce) built with PMREM.
- `src/scene/Effects.tsx`: desktop-only ambient occlusion, bloom and vignette (lazy "fx" chunk). Phones skip it (`LITE` in SceneCanvas).
- `src/scene/surface.ts`: one small generated noise texture, read in world space by a shader patch on every material. `userData.surface` (or Box's `surface` prop) picks the look: stucco, tile, asphalt, sand, wood, metal, leaf, fabric, skin, water (animated ripples). Untagged materials get a guess.
- `src/scene/foliage.ts`: alpha-cut leaf sprigs scattered over each leaf clump, leaflet palm fronds. StaticBatch merges the leaf cards (material `userData.tintable`).

## Review fixes (Gemini critique, verified against the code)

- Instant hero: `public/hero-*.webp` are stills of the opening view (UI hidden), one per screen shape so the 3D fades in without a jump. They show after one lap of the loading light, and stay as the fallback without WebGL. Re-render them after changing the opening view: each is drawn at the framing of its screen shape (0.47, 0.53, 0.57, 0.65, 0.76, 1.7 and 2.4 wide to high) and a little wider, once per light: `hero-p47.webp` is the day, `hero-p47-dawn.webp` and `-night` the others.
- StaticBatch leaves instanced sets bigger than 40 alone (faster startup); phones use a one-lookup surface shader (`SURF_LITE`).
- Reduced motion: no camera glide, parallax or neon flicker; Home/End keys; stop re-snaps after a resize. Nav dots have 44px hit areas.

## Light by the clock (src/scene/daylight.ts)

- The scene follows the time in Miami for everyone (America/New_York). The first script in `index.html` works out how high the sun is over Miami from the date and time (no location, nothing sent) and sets `window.daylight` and `data-light` on `<html>`.
- Three lights: `dawn` (first light to about an hour after sunrise), `day` (late sun, until sunset) and `night`. `daylight.ts` holds their values; they are baked into shaders and materials once, when the page opens. Coming back to a tab left open since another part of the day reloads it.
- The time in Miami stands beside "Miami, FL" in the opening line (`window.miamiTime`, `MiamiTime` in `App.tsx`).
- `styles.css` has the page colours per light: `[data-light="dawn"]`, `[data-light="night"]`. The still is picked the same way: `hero-<shape>.webp`, `-dawn`, `-night`.
- Night lamps are worked out inside the surface shader (`lampCode`), not as lights of the scene, which would cost every surface a full light each. Every lamp has a fixture you can see (`NightLamps`) and shines the way it would: shades over the mural, a bar under the solar panels, light through the kiosco's window, string lights, a lantern in the mango tree (it lights the reader), two small lamps behind the clipped-up tees that light Ocee, the desk lamp in the studio (which no outside lamp reaches). Pieces put in late (the two figures, merged batches) patch themselves with `surfaceAll`, or the lamps would miss them. Printed and see-through pieces get only the lamps (`lampsOnly`).
- On `*.workers.dev` and localhost, `?time=night` (or dawn, day) opens that light. The live address ignores it.
- The opening words stand in the sky, so the opening view looks up more (`stops.ts`), and stars are kept out from behind them.

## Sound (src/audio.ts)

All sound is synthesized with Web Audio, nothing to download: a 78 BPM lo-fi loop (kick/snare/swung hats, Dm9–G13–Cmaj9–Am9 electric piano through a low-pass with tape wow, bass, vinyl crackle) plus a sea/wind wash and the odd bird. It starts on the visitor's first click/tap/key (browsers block audio before that); the Sound pill top-right toggles it. The beat gets louder near the kiosco stop. `musicLevel()` drives the two wall speakers (`Speaker` in House.tsx).

## Latest round (2026-12-19)
- **Languages:** EN/ES toggle at the top right. All copy lives in `src/content.ts` as `copy.en` / `copy.es`; `?lang=es` in the link opens Spanish, otherwise the visitor's last pick or browser language.
- **Gators:** rebuilt with hinged jaws (skin moves with the mouth). The swimmer dives at each end, stays under 5 s, and resurfaces facing the other way (`SwimmingGator`).
- **Kiosco:** Ocee gives a shaka at the kiosco stop; Americas map on the inside wall, Canada/US/Argentina flags beside the left speaker; mate + termo on the counter (`MateSet.tsx`); the sign awning is a PV module.
- **Sky:** a roseate spoonbill crosses slowly (`Spoonbill.tsx`).
- **Sound:** the lo-fi loop changes slightly at each stop; waves are 50% quieter.
- **Removed:** scene labels, the mural tagline, the door-jamb flicker (frame no longer flush with the wall cut; the open door tucks into the jamb).
- **Garden:** trellis along the back of the beds, sunflowers on the left.

## Round 2026-12-19 (evening)
- Shaka: 1 s after zooming into the kiosco, held 2 s, 5 s rest, repeat; hands rest flat on the counter.
- Sky: retro sun removed; light is a near-overhead midday sun (short shadows). Two cloud types (opaque cumulus, see-through stratus) drift back and forth and never pop out; low horizon clouds stay in the Works view.
- Sun rays on focus change: CSS shafts (`SunRays.tsx`) + a coloured sweep light (`SunSweep.tsx`) that tints the scene while the camera travels.
- Spoonbill: jointed wings, fingered primaries, feather textures; flies further out.
- Music: every stop has its own lead melody and instrument (flute, plucks, rhodes, bells, marimba, sax, synth) in `audio.ts` VARIANTS.
- Works view: an electric Citroën 2CV (`Citroen2CV.tsx`) drives by with a synthesized motor whine (`carSound` in `audio.ts`).
- Swamp: a few lily clusters with blooms (`Lilies.tsx`). Garden teepee removed.
- Kiosco: flags are now small stickers on the map poster; neon sign moved below the right speaker and reads OPEN / ABIERTO with the language; modern steel water dispenser further left, sign FREE WATER / AGUA GRATIS with the language.
- Mango tree: pink bike parked to its right; a girl reads on the bench (`Reader.tsx`).
- Flicker fixes: battery bars no longer blink; rain-chain drops removed.

### Round 2026-12-19 (late)
- Turntable spinning a Kiosco LP at the right end of the counter (src/scene/Turntable.tsx), with the sleeve leaning behind.
- Sidewalk tiles toned down (cream/aqua with grout) so they no longer blow out to white.
- 2CV: dark blue with white accents, 75% speed, one pass 3 s after reaching Works; repeats only after leaving and coming back.
- Huerta sign/label in English in EN mode, more realistic sunflowers, green crowns on swamp cypresses, book angle + page flip every 8 s, mangoes at 80% size.
- English stop labels translated: The kiosk, The door, Solar panels, Community garden, The mango tree (Spanish unchanged).
- OPEN/ABIERTO neon pulled forward off the pilaster on a dark backing, sized to the column width; no longer blinks.
- Studio behind the door is deeper (back wall at STUDIO_BACK) and runs to the side wall; bookshelf, rug, desk shifted right to frame in the doorway.
- Pink folded tee and pink bottle removed from the counter; water dispenser top is a glass reservoir showing the water.
- Garden stop camera pulled back and left so the whole mural shows (phone mlook added).
- Product cards on the counter front removed.
- Hero line: "Sustainability · World builder · Visual artist" (ES: "Sustentabilidad · Constructor de mundos · Artista visual").
- Sidewalk and curb run the full length of the road.
- "Skip to Works" button removed from the hero.

### Gemini round 2 (2026-12-19, verified before applying)
- Ocee's calls: full name "Octavio Izaurralde"; hero "Sustainability Strategist · Brand Founder · Creative Technologist" (ES "Estratega en sustentabilidad · Fundador de marca · Tecnólogo creativo"); sound is opt-in (no autostart); quick-links bar top left (Works, Résumé once profile.resumeHref is set, LinkedIn, Contact). Footer kept as "© 2027 Kiosco Studios". Project links left blank for now.
- Muted audio now stops the scheduler and suspends the AudioContext; SunRays/audio no longer query the DOM each frame (STOPS in content.ts); SunRays off for reduced motion.
- Removed the unused floating Label (drei Billboard/Float). ContactShadows kept (it's visible).
- Accessibility: aria-live stop announcement, dot-nav labels on hover/focus, 44px phone dots, external links open in a new tab with noopener, kiosco.us is a link.
- Only linked Works cards lift on hover. Print stylesheet gives a one-column résumé. Open Graph title/description (no og:image/url until there's a domain).
- Framing: solar stop clears the wind turbine; garden stop shows the sunflowers and the whole mural.
- Not applied: CSS reset claim (it's already "*"), grain strength (Ocee's choice), poly reductions (Ocee wants high-poly), invented metrics/domain/PDF.
- Works footer: Email/LinkedIn links removed (they're in the top-left quick links); only the © line remains.
- 2CV: nine bonnet ribs and a ribbed boot lid that sit on the body surface, two swage ridges along each side, and the frog-eye headlamps (deep chrome-rimmed buckets on stalks above the wings, on a cross-bar).
- People: sculpted lathe torsos (src/scene/body.ts) instead of capsules, smoother limbs (more segments), tapered arms/legs for the reader. Shopkeeper wears Kiosco's "LA Mona" tee (print from the real product image on kiosco.us, src/assets/la-mona-print.webp).
- Kiosco bullet: "…shaped by a life lived across the Americas, from Argentina to the US and Canada."
- Kiosco Passport line removed (Ocee).
- LA Mona print: white keyed out (ink only, tee shows through) and enlarged to ~0.25 m wide.
- Kiosco bullet: product list sentence removed (Ocee, via comment).
- Hanging sneakers by the Kiosco sign removed (Ocee).
