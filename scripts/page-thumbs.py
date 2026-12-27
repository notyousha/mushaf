"""Packs thumbs/1.png to 604.png in public/page-thumbs.bin: 605 offsets (uint32, little end first), then the pictures.
Each is a WebP whose colour is nothing and whose alpha is the ink, so the page's own ink fills it on any paper."""
import io, json, re, struct
from concurrent.futures import ThreadPoolExecutor
from PIL import Image, ImageOps

ink = [int(x) for x in re.findall(r"\d+", json.load(open("thumbs/look.json"))["ink"])[:3]]
dark = (ink[0] * 299 + ink[1] * 587 + ink[2] * 114) / 1000
pictures, thin = [], []
sheet = Image.new("L", (188 * 20, 284 * 6), 255)
for n in range(1, 605):
    a = ImageOps.invert(Image.open(f"thumbs/{n}.png").convert("L")).point(lambda v: min(255, round(v * 255 / (255 - dark))))
    # Six steps of ink look the same at this size as all of them, at a fraction of the weight.
    a = a.point(lambda v: round(v / 51) * 51)
    if sum(a.histogram()[128:]) < 600:
        thin.append(n)
    if n <= 60 or n > 544:
        i = n - 1 if n <= 60 else n - 485
        sheet.paste(ImageOps.invert(a), (i % 20 * 188, i // 20 * 284))
    pictures.append(Image.merge("RGBA", [Image.new("L", a.size, 0)] * 3 + [a]))


def pack(im):
    b = io.BytesIO()
    im.save(b, "WEBP", lossless=True, quality=60, method=4)
    return b.getvalue()


with ThreadPoolExecutor(4) as hands:
    blobs = list(hands.map(pack, pictures))
at, offsets = 605 * 4, []
for b in blobs:
    offsets.append(at)
    at += len(b)
open("public/page-thumbs.bin", "wb").write(struct.pack("<605I", *offsets, at) + b"".join(blobs))
sheet.save("thumbs/sheet.png")
print("PACK", at, "bytes; nearly empty:", thin)
assert not thin
