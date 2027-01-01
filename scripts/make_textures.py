#!/usr/bin/env python3
"""生成界面用的贴图素材（磨砂底纹 + 预模糊光斑）。

界面里原先用 `filter: blur(42px)` 实时糊两团光、用 `backdrop-filter` 糊底部导航，
这两样在 WebView 里每次图层重建都要重新算，是「闪一下 / 卡一下」的主要来源。
这里把它们预先烘成小尺寸贴图，前端只做纹理采样。

用法：python3 scripts/make_textures.py
产物：app/src/main/assets/web/img/{frost,glow-peach,glow-blue}.png
"""
import os
import random
from PIL import Image, ImageDraw

OUT = os.path.join(os.path.dirname(__file__), '..',
                   'app', 'src', 'main', 'assets', 'web', 'img')
BG_W, BG_H = 720, 1560

THEMES = {
    'light': {
        'base': (250, 247, 242),
        'glows': [
            ((124, 185, 204), 0.18, 0.00, 0.00, 0.90, 0.48),
            ((226, 155, 137), 0.14, 1.00, 0.38, 0.82, 0.46),
            ((223, 202, 145), 0.12, 0.24, 1.00, 0.72, 0.36),
        ],
        'ring': ((103, 158, 174), 0.12),
    },
    'dark': {
        'base': (24, 26, 30),
        'glows': [
            ((77, 132, 150), 0.13, 0.00, 0.00, 0.90, 0.48),
            ((151, 93, 82), 0.10, 1.00, 0.38, 0.82, 0.46),
            ((139, 124, 82), 0.08, 0.24, 1.00, 0.72, 0.36),
        ],
        'ring': ((143, 198, 218), 0.08),
    },
}


def _ramp():
    """径向衰减遮罩，模拟 CSS radial-gradient(… , transparent) 的线性过渡。"""
    size = 192
    m = Image.new('L', (size, size))
    px = m.load()
    half = (size - 1) / 2.0
    for y in range(size):
        for x in range(size):
            d = (((x - half) / half) ** 2 + ((y - half) / half) ** 2) ** 0.5
            px[x, y] = 0 if d >= 1 else int(round(255 * (1 - d)))
    return m


RAMP = _ramp()


def _add_glow(base, rgb, peak, cx, cy, rx, ry):
    w, h = max(2, int(rx * 2)), max(2, int(ry * 2))
    mask = RAMP.resize((w, h), Image.BILINEAR)
    if peak < 1:
        mask = mask.point(lambda v: int(v * peak))
    layer = Image.new('RGBA', (w, h), rgb + (0,))
    layer.putalpha(mask)
    base.alpha_composite(layer, (int(cx - rx), int(cy - ry)))


def _add_ring(base, rgb, alpha):
    """原 .bg-deco::before：倾斜 -13° 的细椭圆 + 两圈很淡的外扩阴影。"""
    layer = Image.new('RGBA', base.size, rgb + (0,))
    d = ImageDraw.Draw(layer)
    cx, cy, rx, ry = 194, 796, 540, 515
    for spread, width, k in ((0, 3, 1.0), (55, 60, 0.20), (122, 124, 0.14)):
        box = [cx - rx - spread, cy - ry - spread, cx + rx + spread, cy + ry + spread]
        d.ellipse(box, outline=rgb + (max(0, min(255, int(255 * alpha * k))),), width=width)
    layer = layer.rotate(-13, center=(cx, cy), resample=Image.BICUBIC)
    base.alpha_composite(layer)


def bg(theme):
    cfg = THEMES[theme]
    img = Image.new('RGBA', (BG_W, BG_H), cfg['base'] + (255,))
    for rgb, peak, px, py, rw, rh in cfg['glows']:
        _add_glow(img, rgb, peak, px * BG_W, py * BG_H, rw * BG_W, rh * BG_H)
    rgb, alpha = cfg['ring']
    _add_ring(img, rgb, alpha)
    return img.convert('RGB')


def frost(size=96, max_alpha=12):
    """磨砂底纹：极淡的白色噪点，铺在实色卡片上伪装玻璃质感。"""
    random.seed(7)
    img = Image.new('RGBA', (size, size))
    px = img.load()
    for y in range(size):
        for x in range(size):
            px[x, y] = (255, 255, 255, random.randint(0, max_alpha))
    return img


def glow(rgb, peak, size=384):
    """预模糊光斑：从中心向外平滑衰减的圆形，边缘完全透明。"""
    img = Image.new('RGBA', (size, size))
    px = img.load()
    half = (size - 1) / 2.0
    r, g, b = rgb
    for y in range(size):
        for x in range(size):
            dx = (x - half) / half
            dy = (y - half) / half
            d = (dx * dx + dy * dy) ** 0.5
            if d >= 1:
                px[x, y] = (r, g, b, 0)
                continue
            a = peak * ((1 - d) ** 1.5)
            # 轻微抖动，避免大面积渐变出现色带
            a += random.uniform(-0.004, 0.004)
            px[x, y] = (r, g, b, max(0, min(255, int(round(a * 255)))))
    return img


def main():
    os.makedirs(OUT, exist_ok=True)
    jobs = [
        ('frost.png', frost()),
        ('glow-peach.png', glow((255, 178, 146), 0.72)),
        ('glow-blue.png', glow((146, 205, 238), 0.68)),
        ('bg-light.png', bg('light')),
        ('bg-dark.png', bg('dark')),
    ]
    for name, img in jobs:
        path = os.path.join(OUT, name)
        img.save(path, 'PNG', optimize=True)
        print('%-16s %6d B  %dx%d' % (name, os.path.getsize(path), img.width, img.height))


if __name__ == '__main__':
    main()
