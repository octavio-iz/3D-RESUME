import { useMemo } from "react";

// Subtle animated film grain over the whole page. A small noise tile is drawn
// once on a canvas; CSS jitters its position in steps so the grain "moves".
export default function Grain() {
  const url = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 160;
    const g = c.getContext("2d")!;
    const img = g.createImageData(160, 160);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = Math.random() * 255;
      // warm paper tooth rather than grey video noise
      img.data[i] = Math.min(255, v + 8);
      img.data[i + 1] = Math.min(255, v + 2);
      img.data[i + 2] = Math.max(0, v - 10);
      img.data[i + 3] = 30; // low alpha baked in: no blend mode needed
    }
    g.putImageData(img, 0, 0);
    return c.toDataURL("image/png");
  }, []);
  return <div className="grain" aria-hidden="true" style={{ backgroundImage: `url(${url})` }} />;
}
