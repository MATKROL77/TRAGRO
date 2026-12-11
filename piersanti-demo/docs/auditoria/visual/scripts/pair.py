# Une imágenes lado a lado (app vs referencia) para mirar: python3 -I pair.py out.jpg a.jpg b.jpg [...]
import sys
from PIL import Image
out, fs = sys.argv[1], sys.argv[2:]
ims = [Image.open(f).convert('RGB') for f in fs]
H = 620
ims = [i.resize((int(i.size[0] * H / i.size[1]), H)) for i in ims]
W = sum(i.size[0] for i in ims)
s = Image.new('RGB', (W, H), 'white'); x = 0
for i in ims: s.paste(i, (x, 0)); x += i.size[0]
s.thumbnail((2000, 2000)); s.save(out, quality=80)
