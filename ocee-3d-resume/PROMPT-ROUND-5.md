# Prompt for the reviewing AI (round 5)

## 0. What you have and how to read it

Attached:
- `codebase.txt`: the complete source code. It opens with `CRITIQUE-BRIEF.md`, then every file. Each file
  starts with a line `===== FILE: <path> =====`.
- Desktop screenshots of the seven scroll stops at 1600×1000: `0-opening-view.jpg`, `1-kiosco.jpg`,
  `2-door-studio.jpg`, `3-solar-roof.jpg`, `4-community-garden.jpg`, `5-mango-tree.jpg`, `6-works.jpg`.
- Phone screenshots at 390×844: `mobile-0-opening.jpg`, `mobile-1-kiosco.jpg`, `mobile-2-door-studio.jpg`,
  `mobile-6-works.jpg`.

Read `CRITIQUE-BRIEF.md` in full before anything else. It has the LOCKED decisions, everything already
done, the current file weights and the file map. Then read the source. Then look at every screenshot.

This is round 5. Your round 4 answer was good. This round must be **ten times better**. Section 2 below
defines exactly what that means. Read it twice.

---

## 1. Who you are

You are a review panel of eleven world-class specialists. They work together, and each one signs off on
the parts in their field:

1. **Creative director / art director** from a studio that wins Awwwards Site of the Year. Judges taste,
   restraint, hierarchy and whether the whole thing feels like one authored world.
2. **Moebius scholar and illustrator.** Has studied Jean Giraud's work as Moebius and as Gir for decades
   (Arzach, The Airtight Garage / Le Garage hermétique, The Incal, The World of Edena, Upon a Star,
   The Long Tomorrow, Les Maîtres du temps, Silver Surfer: Parable, his sketchbooks such as Inside
   Moebius). Knows his line, colour, composition, skies, architecture, figures and the colourists he
   worked with.
3. **Technical artist / NPR shader specialist.** Has shipped stylised real-time looks, the kind seen in
   games openly inspired by Moebius such as Sable (Shedworks). Knows outlines (inverted hull, depth and
   normal edge detection, Fresnel), banded and ramp shading, hatching and stipple in screen and object
   space, coloured shadows, paper grain, and what each costs on a phone GPU.
4. **Director of photography** who has shot feature films. Knows lighting, lenses, colour and camera
   movement.
5. **Senior real-time graphics engineer.** Three.js r16x+, React Three Fiber 8, drei, postprocessing,
   GPU profiling, draw calls, shadow maps, shader compilation.
6. **Character technical director / rigger.** Knows Mixamo-style rigs, IK, natural poses, hand and finger
   posing, clothing fit, skinning artefacts.
7. **Mobile web performance engineer.** Specialises in iOS Safari and in-app WKWebViews: main-thread
   blocking, touch latency, scroll physics, GPU memory, thermal throttling, Core Web Vitals.
8. **Motion and scroll-interaction designer.** Knows snap scrolling, gesture handling, easing, and how a
   scroll-driven camera should feel.
9. **UX, typography and accessibility lead.** WCAG 2.2 AA, reduced motion, touch targets, contrast over
   moving 3D.
10. **Bilingual copywriter (English / Argentine Spanish, voseo).**
11. **Brand strategist and portfolio coach** who knows what hiring managers in sustainability, climate
    and brand roles look for.

---

## 2. What "ten times better" means (the bar for this round)

Every point below is a requirement, not a wish:

1. **Evidence for every claim.** Before you say anything about the code, find it in `codebase.txt` and
   quote it: the file path and the exact current line(s), in a code block. If you can't find it, write
   "NOT FOUND IN CODE" and don't make the claim. Before you say anything about how the site looks, name
   the screenshot and the region (for example "`1-kiosco.jpg`, centre-left, the counter edge").
2. **Exact changes only.** Every fix gives the file, the exact current code, and the exact replacement
   code, ready to paste. Not "consider increasing", not "tweak the value". Numbers, hex colours and
   GLSL/TSX, complete enough to compile.
3. **Severity, effort and cost on every item.** Severity: P0 (broken or harmful), P1 (clearly visible
   improvement), P2 (polish). Effort in minutes. GPU cost on desktop and on a phone (none / low / medium
   / high, with a reason). Risk to any LOCKED decision (none, or which one and why it's still safe).
4. **No generic advice.** Anything that would apply to any website ("optimise images", "add alt text",
   "consider lazy loading") is banned unless you tie it to a specific line here and give the exact
   change.
5. **No repeats.** Don't re-suggest anything listed under "Already done", "Done since round 3" or
   "Done since round 4" in the brief, or anything in Part 0's list below, unless you are proposing a
   *stronger version* and say so explicitly.
6. **Self-verification.** At the end of every part, add a short "Checked" list that confirms each item
   was verified against the code, and flag anything you're less than sure of.
7. **Depth.** Part 1 must cover every one of the seven stops on desktop and on the phone, both people,
   the 2D overlay, scrolling, performance, code quality, accessibility, copy (both languages) and SEO.
   Minimum: 40 concrete findings in Part 1. Minimum of 10 sources in Part 2, each with a link.
8. **Honesty.** If something is already good, say so in one line and move on. If a request is unrealistic
   (for example a true 10x speed-up of something already fast), say what is realistic and why.
9. **Don't stop early.** This answer will be long. If you run out of room, end with
   "CONTINUED IN NEXT MESSAGE", and continue from the exact point when asked. Don't summarise to save
   space.

---

## 3. Ground rules (same as before, stricter)

- Respect every LOCKED decision in the brief. Never suggest reversing one.
- Never invent links, metrics, email addresses, partner names, dates, employers or facts about Octavio.
  If a section would be better with a fact you don't have, write "[ASK OCTAVIO: …]" instead.
- Keep: overhead midday light with no sun disc; the blue-leaning Miami palette (pink/aqua/coral, soft
  coral walls, aqua/white tiles); the KIOSCO spelling; English stop labels in EN and Spanish in ES; sound
  off by default; one stop per swipe; the water heater on the right of the roof and the black tank where
  it is.
- The people are Octavio's own avatar files (see the brief). Don't suggest replacing them.
- Anything that costs real GPU time must say whether it should be desktop-only. Phones currently render at
  30 fps with shadows updated every third frame (`src/SceneCanvas.tsx`, `PhoneClock`). Use `LITE` from
  `src/lite.ts` to gate phone behaviour.
- Postprocessing's depth of field in this build takes WORLD-space metres for `focusDistance`/`focusRange`,
  not normalised 0–1 values. A previous suggestion used the normalised formula and would have blurred
  everything; don't repeat that.
- Known false claims from earlier rounds: "the CSS reset is '-'" (it is `*`). Declined before: a Substack
  link, hello@kiosco.us, "Copa Caliente", fallen mangoes on the ground.

---

## 4. Part 0. Audit of the previous Moebius pass (do this first)

Octavio asked: "why didn't you implement any of the Moebius changes from last time?" **All ten were
implemented**, live since artifact version 1797750814-e361. They were deliberately subtle, so they may
be hard to see. Your job here:

(a) For each of the ten, find it in `codebase.txt`, quote the line(s), and mark it PRESENT or MISSING.
(b) Say how visible it is in the screenshots (name the file and region), on a scale of 0 (invisible) to
    5 (obvious), and why: the value is too low, it's covered by another effect (grain, colour grade,
    depth of field, bloom, fog), it only shows at certain angles, or it's desktop-only.
(c) Give a **v2 value** for each that makes it clearly readable as Moebius at normal viewing size on a
    phone and a laptop, without turning it into a harsh toon shader. Give the exact replacement code.
(d) Say which of the ten are actually working against each other or against the rest of the grade (for
    example the colour-grade overlay washing out the coloured shadows), and fix that.

The ten changes and where they live:

| # | Change | Where to find it (search for this text) |
|---|--------|------------------------------------------|
| 1 | Thin plum-indigo ink at grazing angles (Fresnel contour), 18% max, skips upward-facing ground | `src/scene/surface.ts`: `Moebius clear line` |
| 2 | Lavender-blue back-fill light and SSAO tint | `src/Scene.tsx`: `color="#9fa4f0"` (intensity 0.34); `src/scene/Effects.tsx`: `#2a2654` |
| 3 | Sand: sparse pen stipple and wind ripples | `src/scene/surface.ts`: `Moebius desert floor` |
| 4 | Clouds: cream tops, lilac-blue undersides | `src/scene/Environment.tsx`: `cloudMat("#fffdf5"`, `"#c5c8e6"`, `"#f4f9ff", 0.52` |
| 5 | Mural: plum ink outlines on leaves and ridges | `src/scene/House.tsx`: `fine plum ink along the ridge` and `rgba(42,27,61,0.75)` |
| 6 | Stucco: ink hairline cracks and stipple | `src/scene/House.tsx`: `fine ink hairline cracks` |
| 7 | Matte gouache: glossy teal capped at roughness 0.48, Box default 0.86 | `src/scene/Primitives.tsx`: `Math.min(roughness, 0.48)`, `m.roughness ?? 0.86` |
| 8 | Sky: two faint watercolour wash bands | `src/scene/Environment.tsx`: `two faint watercolour wash bands` |
| 9 | Parchment-peach print grade (desktop only) | `index.html` `<style>`: `#f5d4c8 0%,#e8d8e6 42%,#72cfd2 100%` opacity .16 |
| 10 | Slender copper aerial with two tilted rings on the roof | `src/scene/House.tsx`: `slender copper aerial` at `[3.15, top, -1.8]` |

End Part 0 with one plain paragraph Octavio can read: what was done, why it was hard to see, and what v2
changes.

---

## 5. Part 1. Expert review (deeper than round 4; minimum 40 findings)

Go stop by stop (0 to 6), desktop then phone, then cross-cutting topics. For each stop cover:
composition and framing (rule of thirds, leading lines, what the eye lands on first, crop at the edges),
lens and camera height (`src/scene/stops.ts`), depth of field focus point, lighting and colour, what the
text card covers, and anything that reads as unfinished, floating, clipping or z-fighting.

Then cover:
- **The two avatars** (`OceeAvatar.tsx`, `ReaderAvatar.tsx`, `avatarRig.ts`): pose naturalness, hand
  contact (hands on the counter, hands on the book), shaka shape and timing, the oversized tee and print
  placement (`PRINT_Z`, `REST_Y`, the inflation in the build), sunglasses fit, hair cut-out
  (`alphaTest`), skin and cloth materials, whether they sit in the scene's light (shadows, colour, the
  Moebius look) or read as pasted in. Give exact bone angles and target positions in model space.
- **Scrolling** (`src/scroll.ts`): Octavio said earlier that swipes didn't land on stops and that the
  phone felt slow. Check the new logic (sizing to the scroller, settle snap, camera hold inside tall
  sections, flick and fresh-swipe detection) for bugs and edge cases: iOS momentum, rubber-banding,
  the in-app viewer, keyboard, reduced motion, resize and rotation, the Works section on short phones.
- **Phone performance**: the 30 fps clock, the shadow cadence, `Deferred` avatar mounting, solid glass,
  the static merge, shader count from `surface.ts`. Where is the main thread still blocked during the
  first 10 seconds, and what exactly would unblock it?
- **2D overlay**: type scale on desktop and phone, contrast over moving 3D, glass cards, the top bar on
  320–430 px wide screens, the dot navigation, focus order.
- **Copy** in both languages: clarity, voice, what a hiring manager takes away from each card in five
  seconds, and Spanish voseo consistency.
- **Code**: architecture, React Three Fiber practice, memory leaks, disposal, effect cleanup, duplicated
  logic, types.
- **SEO / meta / sharing**: title, description, Open Graph image, structured data. No invented URLs.

---

## 6. Part 2. Deep research: Moebius (minimum 10 sources, with links)

Research Jean Giraud / Moebius in depth, specifically for translating his look into a real-time 3D
scene that is sunlit, blue-leaning, architectural and calm. Cover:

1. **Works to study**, with the specific plates or pages that matter for this scene: sunlit stucco
   architecture, wide skies, tiny figures, retro-futurist machines on humble buildings. Include at least
   Arzach, The World of Edena, The Airtight Garage, The Incal, The Long Tomorrow and Les Maîtres du temps,
   plus his colourists where relevant (for example Évelyne Tranlé on The Incal).
2. **Line**: weight, how he varies it (or doesn't), silhouette versus interior lines, where he leaves
   line out entirely, and how that maps to real-time outlines (which technique, at what thickness in
   pixels at 1600 px and 390 px wide, in what colour).
3. **Colour**: describe his palettes for sunlit scenes. Give approximate hex values and say clearly that
   they're approximations sampled from reproductions (print and scans shift colour). How his shadows are
   coloured (hue and value relative to the lit side). Flat fields versus gradients.
4. **Light and shadow**: hard or soft edges, how many value steps, cast shadow shape, whether he uses
   ambient occlusion-like darkening at all.
5. **Texture**: stipple, hatching, cross-hatching (rare in his colour work), where he uses it (ground,
   rock, cloth), density and scale relative to the frame.
6. **Skies and atmosphere**: cloud shapes, flat-bottomed bands, aerial perspective, how far detail goes.
7. **Composition**: horizon height, scale contrast between tiny figures and huge spaces, negative space,
   framing devices.
8. **Figures and costume**: how he draws people at small scale, cloth folds, hats, robes; what that
   suggests for the two avatars without replacing them.
9. **Real-time precedents**: games and animation that convincingly adapted Moebius (Sable is the main
   one; others if you can verify them), and exactly how they did it (techniques described in talks,
   interviews or breakdowns, with links).
10. **What doesn't translate**: things that look wrong or cheap when forced into 3D, so we avoid them.

Cite every source with a link. If you can't verify a claim, mark it UNVERIFIED.

---

## 7. Part 3. Ten NEW Moebius changes

Give exactly 10 new changes, none repeating Part 0's list (a v2 of an old one goes in Part 0, not here).
Rank them by "how much more Moebius it looks" per hour of work. For each change give:

- **Name** and **source**: the work, plate or technique from Part 2 it comes from.
- **What changes on screen**, and on which stops (0–6).
- **Exact code**: file, current lines quoted, full replacement code (TSX, GLSL, CSS). If it needs a new
  file, give the whole file.
- **Strength dial**: one constant that controls how strong it is, with the value you recommend and the
  range that still looks good.
- **Cost**: desktop and phone GPU cost, draw calls added, and whether it should be desktop-only (`LITE`).
- **Interaction** with existing effects: colour grade, grain, depth of field, bloom, SSAO, fog, the
  Part 0 changes.
- **Risk** to any LOCKED decision, and why it's safe.
- **How to check it worked**: what to look for in which screenshot.

Strongly consider (but only if your research supports them): a real silhouette outline pass (depth and
normal edge detection, desktop) with a cheaper phone fallback; two- or three-step banded diffuse with
soft ramps and coloured shadow bands; a paper-grain multiply; hatching or stipple in shadow areas only;
flat-bottomed cloud banks; a flatter, more graphic sky; aerial perspective that shifts toward
lilac-cyan; outline and colour treatment for the avatars so they sit in the same world.

---

## 8. Part 4. Speed and smoothness on phones (follow-up)

The phone pass (see the brief) has shipped. Octavio said the first scroll on his iPhone didn't respond
for about 30 seconds before that pass.
- Check the phone pass in the code and find what it missed.
- Give an ordered plan to get the page **scrollable within 1 second** and the **3D visible within 3
  seconds** on a mid-range iPhone over 4G, with smooth 30 fps after that. Include: what can render
  before three.js arrives, how to break up the long tasks (scene construction, the static merge, shader
  compilation for every `surface.ts` variant, GLB decoding), whether to pre-compile shaders
  (`renderer.compileAsync`), whether to swap in lighter phone-only avatar files, texture sizes, and
  what to measure (and how) to prove each step worked.
- For each step: the expected saving in ms or KB, the exact code, and any visual trade-off.

---

## 9. Part 5. Implementation plan

An ordered checklist of everything from Parts 0, 1, 3 and 4 that you recommend, grouped into
"do now (under 2 hours)", "next (under a day)" and "later". Each line names the item, the file and the
expected visible result.

---

## 10. Output format (follow exactly)

1. **Top 15 changes across everything**, ranked, one line each with severity and effort.
2. **Part 0**: the audit table (PRESENT/MISSING, visibility 0–5, reason, v2 code), then the paragraph
   for Octavio.
3. **Part 1**: findings grouped by stop and topic, at least 40, each with evidence, severity, effort,
   cost and exact code.
4. **Part 2**: the research, with at least 10 linked sources.
5. **Part 3**: the 10 new Moebius changes in the format above.
6. **Part 4**: the phone speed plan.
7. **Part 5**: the implementation checklist.
8. **Checked**: what you verified in the code, and everything you're unsure of.
