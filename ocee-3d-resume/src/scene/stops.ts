import * as THREE from "three";
import { FRONT } from "./palette";

// ── Camera stops: hero → five parts of the house → works ──────────
// For each stop the subject sits right of centre, leaving room for the text card.
// `mlook` (optional) is where to look on portrait phones, when the default framing crops the subject.
// `mpos` (optional) is where to stand on portrait phones, to slide the view sideways without turning it.
// `bend` (optional) pushes the way to the next stop off the straight line, by this much halfway there.
// `focus` (optional) is what stays sharp, when it isn't the look point.
// `fov` (optional) is the lens per stop: wide for establishing views, tighter for close-ups.
export type Stop = { pos: [number, number, number]; look: [number, number, number]; mlook?: [number, number, number]; mpos?: [number, number, number]; fov?: number; bend?: [number, number, number]; focus?: [number, number, number] };

export const STOPS: Stop[] = [
  { pos: [-11.3, 3.1, 10.9], look: [-3.3, 2.4, -0.4], mlook: [-1.1, 2.9, 0.6], fov: 50, bend: [0.9, 0, 1.3] }, // hero: three-quarter view of the mural wall, a little closer (Ocee, Dec 24)
  { pos: [-3.6, 1.85, 7.5], look: [-2.6, 1.68, FRONT], mlook: [-1.6, 1.82, FRONT], fov: 40 }, // kiosco: far enough back for the whole sign
  { pos: [1.0, 1.45, 4.02], look: [1.125, 1.25, 1.3], mlook: [1.3, 1.24, 1.3], fov: 34 }, // door: it opens onto the studio
  // roof + garden in one view (trial): high and looking down, the garden near
  // the middle and the rooftop (solar, turbine) to its right, clear of the card
  // on phones the same angle slides to the right: less sand by the garden, more
  // of the house (Ocee, Dec 24)
  { pos: [-11.6, 10.0, 11.2], look: [-6.6, 1.8, -1.0], mpos: [-10.53, 10.0, 11.85], mlook: [-2.53, 2.2, -0.35], fov: 50 },
  { pos: [5.7, 2.0, 9.95], look: [3.4, 1.43, 3.8], mlook: [4.3, 1.7, 3.8], fov: 38 }, // mango tree + bench, from the right so the side wall shows
  { pos: [0, 7.8, 21.5], look: [0, -2.0, 0], mlook: [0, -0.8, 0], fov: 44, focus: [-0.5, 1.6, FRONT] }, // works: house high on screen, cards below
];

export const STOP_COUNT = STOPS.length;

export const stops = STOPS.map((s) => ({
  pos: new THREE.Vector3(...s.pos),
  look: new THREE.Vector3(...s.look),
  mlook: new THREE.Vector3(...(s.mlook ?? s.look)),
  mpos: new THREE.Vector3(...(s.mpos ?? s.pos)),
  bend: new THREE.Vector3(...(s.bend ?? [0, 0, 0])),
  fov: s.fov ?? 42,
  // what the lens focuses on (defaults to where the camera looks)
  focus: new THREE.Vector3(...(s.focus ?? s.look)),
}));

export const smooth = (t: number) => t * t * (3 - 2 * t);
