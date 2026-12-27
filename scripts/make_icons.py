#!/usr/bin/env python3
"""生成应用图标、通知小图标与启动背景。

自适应图标的前景只保留中心 66% 直径的安全区内容，
所以所有元素都收在半径 0.31S 的圆里，避免被圆形 / 圆角遮罩切到。
"""
import os
from PIL import Image, ImageDraw, ImageFilter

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

    # 一道绕着星星的光弧：呼应「溯流光」
    d.arc([S * (0.5 - 0.31 * k), S * (0.5 - 0.31 * k), S * (0.5 + 0.31 * k), S * (0.5 + 0.31 * k)],
          start=-146, end=118, width=max(1, int(S * 0.026 * k)), fill=(255, 255, 255, 118))

    # 先铺一层柔和阴影，浅色背景上的白云才有轮廓
    cx, cy, cw = int(S * 0.5), int(S * 0.655), int(S * 0.50 * k)
    sh = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    sd = ImageDraw.Draw(sh)
    cloud(sd, cx, cy + int(S * 0.014), cw, (86, 116, 132, 68))
    star(sd, int(S * 0.635), int(S * 0.358), int(S * 0.155 * k), (150, 130, 80, 60))
    sh = sh.filter(ImageFilter.GaussianBlur(S * 0.014))
    if transparent:
        img.alpha_composite(sh)
    else:
        img = Image.alpha_composite(img, sh)
        d = ImageDraw.Draw(img)

    # 云朵
    cloud(d, cx, cy, cw, (255, 255, 255, 255))
    # 奶油星星，压在云朵右上
    star(d, int(S * 0.635), int(S * 0.345), int(S * 0.155 * k), (249, 231, 159, 255))
    # 蜜桃爱心
    heart(d, int(S * 0.685), int(S * 0.60), int(S * 0.050 * k), (255, 154, 162, 255))
    # 小圆点装饰
    d.ellipse([S * 0.335, S * 0.325, S * 0.378, S * 0.368], fill=(255, 255, 255, 165))
    d.ellipse([S * 0.395, S * 0.248, S * 0.423, S * 0.276], fill=(255, 255, 255, 120))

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

fg = make_icon(transparent=True, pad=0.0)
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
