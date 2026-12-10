"""Делает терминальные аватарки из концепт-арта.

Пример:
    python tools/avatar.py "concept/кедр(концепт).png" kedr --crop 300,250,640

--crop X,Y,SIZE — квадрат на исходной картинке (левый верхний угол и сторона).
Без --crop берётся центральный квадрат.

Результат: data/avatars/<id>.js. В игре используются:
  dither — однобитный дизеринг Байера (96×96): аватарка в ленте
  full   — весь арт тем же фильтром (ширина --width): портрет во вкладке «Досье»
Для сравнения стилей (concept/avatars.html) там же лежат:
  ascii (56×28), px (32×32), px16 (16×16), edge (64×64).
После генерации подключите файл в index.html.
"""
import argparse, json, os
import numpy as np
from PIL import Image, ImageFilter, ImageOps

RAMP = " .:-=+*#%@"
BAYER = np.array([[0, 32, 8, 40, 2, 34, 10, 42], [48, 16, 56, 24, 50, 18, 58, 26],
                  [12, 44, 4, 36, 14, 46, 6, 38], [60, 28, 52, 20, 62, 30, 54, 22],
                  [3, 35, 11, 43, 1, 33, 9, 41], [51, 19, 59, 27, 49, 17, 57, 25],
                  [15, 47, 7, 39, 13, 45, 5, 37], [63, 31, 55, 23, 61, 29, 53, 21]]) / 64.0


def gray(im, w, h):
    g = ImageOps.autocontrast(im.convert("L"), cutoff=2).resize((w, h), Image.LANCZOS)
    return np.asarray(g, dtype=float) / 255.0


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("src"); ap.add_argument("id")
    ap.add_argument("--crop", help="X,Y,SIZE")
    ap.add_argument("--gamma", type=float, default=1.0, help=">1 темнее, <1 светлее")
    ap.add_argument("--width", type=int, default=320, help="ширина полного арта в точках")
    a = ap.parse_args()

    im = Image.open(a.src).convert("RGB")
    if a.crop:
        x, y, s = map(int, a.crop.split(","))
    else:
        s = min(im.size); x = (im.width - s) // 2; y = (im.height - s) // 2
    src = im
    im = im.crop((x, y, x + s, y + s))
    if a.gamma != 1.0:
        im = im.point(lambda v: int(255 * (v / 255) ** a.gamma))

    g = gray(im, 56, 28)
    ascii_rows = ["".join(RAMP[min(len(RAMP) - 1, int(v * len(RAMP)))] for v in row) for row in g]

    def levels(n):
        q = np.clip((gray(im, n, n) * 4).astype(int), 0, 3)
        return ["".join(map(str, r)) for r in q]

    d = gray(im, 96, 96)
    th = np.tile(BAYER, (12, 12))
    dither = ["".join("1" if v > t else "0" for v, t in zip(r, tr)) for r, tr in zip(d, th)]

    e = im.convert("L").resize((256, 256), Image.LANCZOS).filter(ImageFilter.GaussianBlur(3)).filter(ImageFilter.FIND_EDGES)
    e = np.asarray(ImageOps.autocontrast(e).resize((64, 64), Image.LANCZOS), dtype=float)
    e[:2, :] = e[-2:, :] = 0; e[:, :2] = e[:, -2:] = 0  # края кадра дают ложный контур
    cut = np.percentile(e, 82)
    edge = ["".join("1" if v > cut else "0" for v in r) for r in e]

    # Полный арт тем же фильтром, для вкладки «Досье». Строки упакованы в hex: 4 пикселя на символ.
    fw = a.width - a.width % 4
    fh = round(fw * src.height / src.width)
    fd = gray(src, fw, fh)
    fth = np.tile(BAYER, (fh // 8 + 1, fw // 8 + 1))[:fh, :fw]
    fb = (fd > fth).astype(int)
    full_rows = ["".join("%x" % (r[i] * 8 + r[i + 1] * 4 + r[i + 2] * 2 + r[i + 3]) for i in range(0, fw, 4)) for r in fb]

    data = {"ascii": ascii_rows, "px": levels(32), "px16": levels(16), "dither": dither, "edge": edge,
            "full": {"w": fw, "h": fh, "rows": full_rows}}
    out = os.path.join(os.path.dirname(__file__), "..", "data", "avatars")
    os.makedirs(out, exist_ok=True)
    path = os.path.join(out, a.id + ".js")
    with open(path, "w", encoding="utf-8") as f:
        f.write("window.AVATARS = window.AVATARS || {};\n")
        f.write(f"AVATARS[{json.dumps(a.id)}] = {json.dumps(data, ensure_ascii=False)};\n")
    print("ok:", os.path.normpath(path), f"(полный арт {fw}x{fh})")
    print("Не забудьте подключить файл в index.html: <script src=\"data/avatars/%s.js\"></script>" % a.id)


if __name__ == "__main__":
    main()
