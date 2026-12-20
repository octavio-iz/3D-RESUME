# Traces the "Kiosco" script out of src/assets/kiosco-sign.webp into outline
# polygons (with holes) for the raised 3D lettering: src/scene/kioscoLetters.json
import json, sys
import cv2, numpy as np
from PIL import Image
src = sys.argv[1] if len(sys.argv) > 1 else "src/assets/kiosco-sign.webp"
a = np.asarray(Image.open(src).convert("RGB")).astype(float)
H0, W0 = a.shape[:2]
lum = a.mean(2)
al = np.clip((lum.max() - lum) / (lum.max() - 20), 0, 1)
al[235:, :] = 0  # script only, not the tagline
S = 4
big = cv2.resize((al * 255).astype(np.uint8), (W0 * S, H0 * S), interpolation=cv2.INTER_CUBIC)
big = cv2.GaussianBlur(big, (5, 5), 0)
_, bw = cv2.threshold(big, 127, 255, cv2.THRESH_BINARY)
cs, hier = cv2.findContours(bw, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE)
hier = hier[0]
def pts(c):
    c = cv2.approxPolyDP(c, 1.2, True)[:, 0, :].astype(float) / S
    return [[round(x / W0, 5), round(1 - y / H0, 5)] for x, y in c]
shapes = []
for i, c in enumerate(cs):
    if hier[i][3] != -1 or cv2.contourArea(c) < 10 * S * S:
        continue
    holes = []
    j = hier[i][2]
    while j != -1:
        if cv2.contourArea(cs[j]) > 4 * S * S:
            holes.append(pts(cs[j]))
        j = hier[j][0]
    shapes.append({"outer": pts(c), "holes": holes})
json.dump(shapes, open("src/scene/kioscoLetters.json", "w"), separators=(",", ":"))  # then wrapped into kioscoLetters.ts
print(len(shapes), "shapes", sum(len(s["outer"]) for s in shapes), "pts")
