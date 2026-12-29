"""16:9 news covers: the photo fills the whole frame, the extra height is cut off.
Run after adding a cover:
    python3 _build/covers.py && python3 _build/build.py
Makes img/site/<key>-16.webp (and -16-s for phones) and lists them in images.json.
TOP says how much of the cut goes from the top, in %: 0 keeps the whole top, 100 the whole bottom."""
import glob, json, os, re
from PIL import Image

R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
J = f'{R}/_build/images.json'
DIM = json.load(open(J))

TOP = {  # chosen by eye, so that no face or title is cut
    '0a0420618c': 0, '0b9e78c2ea': 35, '182585b71c': 60, '24c476a736': 70, '2c59e9d759': 10, '2ecb9898a3': 45, '2f69008f6c': 0,
    '4c65f201dc': 30, '4d1e11f0f0': 0, '68771ff79e': 0, '7545d67807': 40, '7765fd94db': 62, '81c879b2fb': 40, '954c74d91d': 15,
    '955045bea4': 45, 'a4a0b69448': 75, 'd3ff1fd939': 45, 'e7b9e391e2': 75,
}

def frame(i, k):
    w, h = i.size; W, H = min(w, round(h * 16 / 9)), min(h, round(w * 9 / 16))
    x, y = (w - W) // 2, round((h - H) * TOP.get(k, 50) / 100)
    return i.crop((x, y, x + W, y + H))

if __name__ == '__main__':
    keys = set()
    for f in glob.glob(f'{R}/_build/content/*.json'):
        # only the picture that heads a post
        keys |= set(re.findall(r'class=\\?"cover[^>]*>\s*(?:\\n)*\s*<img[^>]*?src=\\?"(?:site:)?([0-9a-f]{10})', open(f).read()))
    print(len(keys), 'covers')
    for k in sorted(keys):
        i = frame(Image.open(f'{R}/img/site/{k}.webp').convert('RGB'), k)
        for s, mx in (('-16', 1600), ('-16-s', 720)):
            W = min(mx, i.width); o = i.resize((W, round(W * 9 / 16)), Image.LANCZOS)
            o.save(f'{R}/img/site/{k}{s}.webp', quality=80, method=6); DIM[k + s] = list(o.size)
    json.dump(DIM, open(J, 'w'))
