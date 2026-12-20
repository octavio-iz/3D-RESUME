# 3D résumé · Octavio Izaurralde

A scroll-driven 3D résumé: a solarpunk kiosco house on a Miami street. Each scroll stop pairs a part of the house with a chapter of the résumé, in English and Spanish.

**Live site:** https://octavio-iz.github.io/3D-RESUME/

![The opening view: the kiosco house, garden and palms](ocee-3d-resume/preview-hero.jpg)

## How it's built

- React 18, React Three Fiber and three.js, with Vite and TypeScript.
- The house, street and garden are built from simple shapes in code. The two avatars are the only model files.
- Phones get a lighter render (30 frames a second, no ambient-occlusion pass). A still of the opening view shows at once and stays as the fallback where WebGL isn't available.
- Every link to a stop works on its own, for example [#works](https://octavio-iz.github.io/3D-RESUME/#works).

## Where things are

- `ocee-3d-resume/`: the source. All the words on the site are in `ocee-3d-resume/src/content.ts`.
- The repo root (`index.html`, `assets/`, the `.webp` and `.glb` files) is the built site that GitHub Pages publishes. Don't edit it by hand.
- To publish: `cd ocee-3d-resume && npm ci && npm run build`, then replace the root's `index.html` and `assets/` with the contents of `ocee-3d-resume/dist/`.
- The `HANDOFF-*`, `PROMPT-*` and `CRITIQUE-BRIEF.md` files in `ocee-3d-resume/` are the working notes from each build and review round.

## Built with AI

[I designed this site and built it with AI coding assistants. I set the look, the story and every locked decision, asked for each change and reviewed each round on a phone and a desktop. The handoff and critique files are the record. Edit this paragraph so it matches exactly what you did.]

## Author

Octavio Izaurralde · [LinkedIn](https://www.linkedin.com/in/oizaurra/) · [Kiosco](https://kiosco.us)
