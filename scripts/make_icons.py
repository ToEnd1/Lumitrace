#!/usr/bin/env python3
"""生成应用图标、通知小图标与启动背景。"""
import os
from PIL import Image, ImageDraw

ROOT = "/workspace/app/src/main/res"
S = 1024


def lerp(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))


def gradient(size, c1, c2, radius=0):
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    px = img.load()
    for y in range(size):
        for x in range(size):
            t = (x / size * 0.45 + y / size * 0.55)
            px[x, y] = lerp(c1, c2, t) + (255,)
    if radius:
        mask = Image.new("L", (size, size), 0)
        ImageDraw.Draw(mask).rounded_rectangle([0, 0, size - 1, size - 1], radius=radius, fill=255)
        img.putalpha(mask)
    return img


def star(draw, cx, cy, r, fill, points=5, inner=0.46, rot=-90):
    import math
    pts = []
    for i in range(points * 2):
        ang = math.radians(rot + i * 180 / points)
        rad = r if i % 2 == 0 else r * inner
        pts.append((cx + rad * math.cos(ang), cy + rad * math.sin(ang)))
    draw.polygon(pts, fill=fill)


def cloud(draw, cx, cy, w, fill):
    h = w * 0.52
    draw.rounded_rectangle([cx - w / 2, cy - h * 0.1, cx + w / 2, cy + h * 0.55],
                           radius=h * 0.32, fill=fill)
    draw.ellipse([cx - w * 0.42, cy - h * 0.55, cx - w * 0.02, cy + h * 0.2], fill=fill)
    draw.ellipse([cx - w * 0.12, cy - h * 0.85, cx + w * 0.34, cy + h * 0.2], fill=fill)


def heart(draw, cx, cy, r, fill):
    draw.ellipse([cx - r, cy - r * 0.9, cx, cy + r * 0.2], fill=fill)
    draw.ellipse([cx, cy - r * 0.9, cx + r, cy + r * 0.2], fill=fill)
    draw.polygon([(cx - r * 0.98, cy - r * 0.12), (cx + r * 0.98, cy - r * 0.12), (cx, cy + r)], fill=fill)


def make_icon(transparent=False, pad=0.0):
    img = gradient(S, (255, 205, 190), (150, 205, 232)) if not transparent else Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    k = 1 - pad
    # 云朵
    cloud(d, int(S * 0.40), int(S * 0.66), int(S * 0.52 * k), (255, 255, 255, 255))
    # 奶油星星
    star(d, int(S * 0.655), int(S * 0.33), int(S * 0.20 * k), (249, 231, 159, 255))
    # 蜜桃爱心
    heart(d, int(S * 0.775), int(S * 0.585), int(S * 0.055 * k), (255, 154, 162, 255))
    # 小圆点装饰
    d.ellipse([S * 0.19, S * 0.26, S * 0.245, S * 0.315], fill=(255, 255, 255, 150))
    d.ellipse([S * 0.30, S * 0.18, S * 0.335, S * 0.215], fill=(255, 255, 255, 110))
    if not transparent:
        mask = Image.new("L", (S, S), 0)
        ImageDraw.Draw(mask).rounded_rectangle([0, 0, S - 1, S - 1], radius=int(S * 0.22), fill=255)
        img.putalpha(mask)
    return img


def save(img, rel, size):
    path = os.path.join(ROOT, rel)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    img.resize((size, size), Image.LANCZOS).save(path, "PNG", optimize=True)


icon = make_icon()
for name, size in [("mipmap-mdpi", 48), ("mipmap-hdpi", 72), ("mipmap-xhdpi", 96),
                   ("mipmap-xxhdpi", 144), ("mipmap-xxxhdpi", 192)]:
    save(icon, f"{name}/ic_launcher.png", size)

fg = make_icon(transparent=True, pad=0.18)
save(fg, "drawable-nodpi/ic_launcher_fg.png", 432)
save(fg, "drawable-nodpi/ic_launcher_fg_large.png", 640)

# 通知小图标（纯白，系统会着色）
stat = Image.new("RGBA", (S, S), (0, 0, 0, 0))
d = ImageDraw.Draw(stat)
star(d, S * 0.5, S * 0.48, S * 0.40, (255, 255, 255, 255))
heart(d, S * 0.72, S * 0.75, S * 0.11, (255, 255, 255, 255))
for name, size in [("drawable-mdpi", 24), ("drawable-hdpi", 36), ("drawable-xhdpi", 48),
                   ("drawable-xxhdpi", 72), ("drawable-xxxhdpi", 96)]:
    save(stat, f"{name}/ic_stat.png", size)

print("icons ok")
