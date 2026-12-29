"""16:9 news covers that never cut the photo: whatever is missing at the sides
is the photo's own edge, mirrored and blurred. Run after adding a cover:
    python3 _build/covers.py && python3 _build/build.py
Makes img/site/<key>-16.webp (and -16-s for phones) and lists them in images.json."""
import glob, json, os, re
from PIL import Image, ImageFilter, ImageOps

R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
J = f'{R}/_build/images.json'
DIM = json.load(open(J))

def frame(i):
    w, h = i.size
    if w / h >= 16 / 9 - 0.02:
        H = round(w * 9 / 16)
        return ImageOps.fit(i, (w, H)) if abs(H - h) <= 3 else pad(i.rotate(90, expand=True), h, H).rotate(-90, expand=True)
    return pad(i, w, round(h * 16 / 9))

def pad(i, w, W):
    h = i.height; l = (W - w) // 2; r = W - w - l
    b = Image.new('RGB', (W, h)); m = ImageOps.mirror(i)
    b.paste(i, (l, 0)); b.paste(m, (l - w, 0)); b.paste(m, (l + w, 0))
    b = b.filter(ImageFilter.GaussianBlur(h / 22)); b.paste(i, (l, 0))
    return b

if __name__ == '__main__':
    keys = set()
    for f in glob.glob(f'{R}/_build/content/*.json'):
        # only the picture that heads a post
        keys |= set(re.findall(r'class=\\?"cover[^>]*>\s*(?:\\n)*\s*<img[^>]*?src=\\?"(?:site:)?([0-9a-f]{10})', open(f).read()))
    print(len(keys), 'covers')
    for k in sorted(keys):
        i = frame(Image.open(f'{R}/img/site/{k}.webp').convert('RGB'))
        for s, mx in (('-16', 1600), ('-16-s', 720)):
            W = min(mx, i.width); o = i.resize((W, round(W * 9 / 16)), Image.LANCZOS)
            o.save(f'{R}/img/site/{k}{s}.webp', quality=80, method=6); DIM[k + s] = list(o.size)
    json.dump(DIM, open(J, 'w'))
