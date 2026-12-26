#!/usr/bin/env python3
"""子集化开源圆体并生成 base64 @font-face（保证 file:// 环境下字体可用）。"""
import base64
import os
import re
import subprocess
import sys

WEB = "/workspace/app/src/main/assets/web"
OUT = os.path.join(WEB, "css", "fonts.css")
TMP = "/tmp/fontout"
os.makedirs(TMP, exist_ok=True)


def used_chars():
    chars = set()
    for root, _, files in os.walk(WEB):
        for f in files:
            if not f.endswith((".js", ".html", ".css")):
                continue
            p = os.path.join(root, f)
            with open(p, encoding="utf-8", errors="ignore") as fh:
                text = fh.read()
            chars.update(ch for ch in text if ord(ch) > 0x2000)
    return chars


def gb2312_level1():
    try:
        import codecs
        s = []
        for hi in range(0xB0, 0xD8):
            for lo in range(0xA1, 0xFF):
                try:
                    ch = bytes([hi, lo]).decode("gb2312")
                    s.append(ch)
                except Exception:
                    pass
        return s
    except Exception:
        return []


def build_text():
    base = used_chars()
    base.update(gb2312_level1())
    extra = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz" \
            " .,:;/\\|-–—_+=*&%#@!?()[]{}<>'\"`~^$¥" \
            "，。！？：；、（）《》“”‘’…—～·「」【】￥℃±×÷№♪★☆♥♡✦✧"
    base.update(extra)
    base = {c for c in base if c.strip() or c == " "}
    return "".join(sorted(base))


def subset(src, text, out, flavor="woff2"):
    cmd = [sys.executable, "-m", "fontTools.subset", src,
           "--text=" + text, "--flavor=" + flavor,
           "--layout-features=*", "--no-hinting", "--desubroutinize",
           "--output-file=" + out]
    subprocess.run(cmd, check=True)


def b64(path):
    with open(path, "rb") as f:
        return base64.b64encode(f.read()).decode("ascii")


text = build_text()
print("chars:", len(text))

kuaile = "/tmp/kuaile.ttf"
baloo = "/tmp/baloo.ttf"

# 中文圆体：站酷快乐体（SIL OFL）
k_out = os.path.join(TMP, "round.woff2")
subset(kuaile, text, k_out)
print("round.woff2", os.path.getsize(k_out))

# 数字圆体：Baloo 2 固定 800 字重，只保留数字与常见符号
num_out = os.path.join(TMP, "num.woff2")
num_text = "0123456789:.,-+/ %年月日天时分秒"
subset(baloo, num_text, num_out)
print("num.woff2", os.path.getsize(num_out))

css = """/* 本地内嵌字体（base64），离线可用：站酷快乐体 + Baloo 2，均为 SIL OFL 授权 */
@font-face {
  font-family: "RoundCN";
  src: url(data:font/woff2;base64,%s) format("woff2");
  font-weight: 400;
  font-display: swap;
}
@font-face {
  font-family: "RoundNum";
  src: url(data:font/woff2;base64,%s) format("woff2");
  font-weight: 400 900;
  font-display: swap;
}
""" % (b64(k_out), b64(num_out))

with open(OUT, "w", encoding="utf-8") as f:
    f.write(css)
print("fonts.css", os.path.getsize(OUT))
