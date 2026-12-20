// Phones and small screens get the lighter render: no ambient-occlusion pass,
// smaller shadow map, lower pixel ratio, 30 fps, avatars loaded after the
// scene is up.
export const LITE =
  typeof window !== "undefined" &&
  (window.matchMedia("(pointer: coarse)").matches || window.innerWidth < 700);
