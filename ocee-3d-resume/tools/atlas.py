import json, sys
from PIL import Image, ImageDraw, ImageFont, ImageOps
src, out, meta = sys.argv[1], sys.argv[2], sys.argv[3]
d = json.load(open(f"{src}/p.json"))["products"]
B = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
f1 = ImageFont.truetype(B, 19); f2 = ImageFont.truetype(B, 22)
T = 256
atlas = Image.new("RGB", (1024, 1024), "#fff8ee")
info = []
short = {"Energetic Resilience": "Energetic", "Chuave Argento cap": "Chuave Cap", "73rd & Collins souvenir tshirt": "73rd & Collins", "Kiosco Polo Club T-Shirt": "Polo Club",
  "K26_001_LA Mona Angeles": "LA Mona", "TEC - Hombre Urbano Mirando al Este": "Hombre Urbano",
  "Zear Mugsy T-Shirt": "Zear Mugsy", "Fo_Estudio x Kiosco Tote bag": "Fo_Estudio Tote",
  "Chuave x Kiosco tote bag": "Chuave Tote", "Pussykat Corvette T-Shirt Black": "Pussykat",
  "SOUTH AMERICA T-Shirt Navy": "South America"}
for i, p in enumerate(d):
    tile = Image.new("RGB", (T, T), "#fff8ee")
    im = Image.open(f"{src}/img{i:02d}").convert("RGB")
    im = ImageOps.fit(im, (240, 188), centering=(0.5, 0.45))
    tile.paste(im, (8, 8))
    g = ImageDraw.Draw(tile)
    name = short.get(p["title"], p["title"])
    while g.textlength(name, font=f1) > 170: name = name[:-2]
    g.text((10, 204), name, font=f1, fill="#2a1b3d")
    price = "$" + p["variants"][0]["price"].split(".")[0]
    g.rounded_rectangle((T - 70, 200, T - 8, 230), 8, fill="#ff4f8b")
    g.text((T - 39, 215), price, font=f2, fill="white", anchor="mm")
    g.text((10, 230), p["product_type"].upper(), font=ImageFont.truetype(B, 13), fill="#0f7f73")
    x, y = (i % 4) * T, (i // 4) * T
    atlas.paste(tile, (x, y))
    info.append({"title": p["title"], "type": p["product_type"], "price": price, "handle": p["handle"]})
atlas.save(out, quality=86)
json.dump(info, open(meta, "w"), indent=1)
