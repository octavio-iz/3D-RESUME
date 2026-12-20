import sys
from PIL import Image, ImageDraw, ImageFont
logo = Image.open(sys.argv[1]).convert("RGB")
bg = logo.getpixel((10, 10))
W, H = 1024, 320
out = Image.new("RGB", (W, H), bg)
# crop the logo's empty margins a little, then fit it into the top 240px
l = logo.crop((20, 40, 880, 320))
l.thumbnail((900, 232))
out.paste(l, ((W - l.width) // 2, 8))
g = ImageDraw.Draw(out)
f = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 46)
g.text((W // 2, 278), "CREATE. WEAR. SUSTAIN.", font=f, fill="#111111", anchor="mm")
out.save(sys.argv[2], quality=90)
print(bg)
