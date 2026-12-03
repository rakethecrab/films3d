# usage: python3 scripts/sheet.py out.jpg img1 img2 ... (side by side, scaled to 360 wide)
import sys
from PIL import Image
ims = [Image.open(p).convert("RGB") for p in sys.argv[2:]]
w = 360; ims = [im.resize((w, int(im.height * w / im.width))) for im in ims]
cols = min(4, len(ims)); rows = (len(ims) + cols - 1) // cols
out = Image.new("RGB", (cols * w, rows * ims[0].height), "black")
for i, im in enumerate(ims): out.paste(im, ((i % cols) * w, (i // cols) * im.height))
out.save(sys.argv[1], quality=88)
