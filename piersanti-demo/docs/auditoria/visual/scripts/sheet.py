# Lámina de contacto: python3 -I sheet.py out.jpg cols ancho_celda a.jpg b.jpg ...
import sys, os
from PIL import Image, ImageDraw
out, cols, cw, fs = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4:]
ims = [Image.open(f).convert('RGB') for f in fs]
ch = max(int(i.size[1] * cw / i.size[0]) for i in ims) + 22
rows = (len(ims) + cols - 1) // cols
s = Image.new('RGB', (cols * cw, rows * ch), (255, 255, 255)); d = ImageDraw.Draw(s)
for k, (f, i) in enumerate(zip(fs, ims)):
    t = i.resize((cw, int(i.size[1] * cw / i.size[0]))); x, y = (k % cols) * cw, (k // cols) * ch
    s.paste(t, (x, y + 22)); d.text((x + 4, y + 5), os.path.basename(f)[:-4], fill=(0, 0, 0))
s.save(out, quality=80)
