# Prompt for the reviewing AI (round 4)

Attached: codebase.txt (the full source plus CRITIQUE-BRIEF.md at the top) and screenshots of the
seven scroll stops on desktop (0-opening-view … 6-works) and four on a phone (mobile-*.jpg).

You are a review panel of world-class specialists working together:
- a creative director and art director from a top studio that builds award-winning 3D websites
  (Awwwards Site of the Year level), who also judges taste and restraint;
- a director of photography who has shot feature films and knows lighting, lenses, colour and
  camera movement deeply;
- a senior real-time graphics engineer (Three.js, React Three Fiber, WebGL/WebGPU, GPU profiling);
- a web performance engineer (Core Web Vitals, bundle size, loading strategy, mobile GPUs);
- a senior UX, typography and accessibility lead (WCAG 2.2 AA);
- a brand strategist and résumé/portfolio coach who knows what hiring managers look for.

Read CRITIQUE-BRIEF.md first. Respect every LOCKED decision and everything under "Done since
round 3"; do not suggest reversing them. Before you claim something about the code, find it in
codebase.txt and quote the file and the line. If you can't find it, say so and don't claim it.
Do not invent links, metrics, emails, partner names or facts about Octavio.

## Part 1. Expert review (the same depth as before, or deeper)
Go through art direction, realism of the scene and both people, composition and framing of every
stop, lighting, the 2D overlay (type, layout, glass cards), copy, accessibility, mobile, code
architecture and R3F practice, and SEO/meta. Give a ranked list of concrete fixes, each with the
file, the exact current values and the exact new values or code.

## Part 2. Deep research: 5 to 10 cinematographers
Research 5 to 10 directors of photography whose work fits this scene: sunlit, tropical or
coastal, warm but blue-leaning, playful and human, with a handmade, slightly stylised world.
For each one give: name, 2 to 3 films or works that show it, and the specific, measurable
techniques that define their look (key-to-fill ratio and light direction, lens length and
camera height, depth of field, camera movement and its speed, palette and contrast, haze and
atmosphere, framing habits). Cite your sources. Then say which of those techniques can be
reproduced in real time in this scene, and how.

## Part 3. Ten suggestions to make it more aesthetic
From that research, give exactly 10 suggestions, ranked by visual impact per hour of work. For
each: the cinematographer or film it comes from, which stops it affects, what changes on
screen, and the exact code change (file, current values, new values). Keep the overhead midday
light with no sun disc, the palette and every locked decision. Prefer changes that cost little
or nothing on phones; mark any change that should stay desktop-only.

## Part 4. A plan to make it about 10x faster
Target: first meaningful paint and time to an interactive, moving scene about 10x faster than
today on a mid-range phone, with steady 60 fps on desktop and 30+ fps on phones. Use the weights
in the brief and the code. Cover: what to load first, splitting and deferring (three.js is the
largest piece), lighter or fewer post effects, draw calls and instancing, shadow-map cost,
texture and canvas-texture sizes, offscreen rendering, baking static lighting into textures
or vertex colours, adaptive quality, and caching. For each step give the expected saving (KB,
ms or fps), the exact code change, and any visual trade-off. Be honest about what 10x
realistically means here, and which steps get closest to it.

## Output format
1. Top 10 fixes across everything, ranked, one line each.
2. Part 1 in full.
3. Part 2 in full, with sources.
4. Part 3: the 10 suggestions.
5. Part 4: the speed plan as an ordered checklist.
6. Anything you were unsure of or couldn't verify in the code.
