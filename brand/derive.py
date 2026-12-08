# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 Wei Gaoyu. Source: https://github.com/WeiGaoyu/cyberloafing
from pathlib import Path
from PIL import Image, ImageOps

root = Path(__file__).resolve().parent
def square(source, margin):
    art = Image.open(root / source).convert('RGBA')
    art = art.crop(art.getchannel('A').getbbox())
    art.thumbnail((1024 - 2 * margin, 1024 - 2 * margin), Image.Resampling.LANCZOS)
    tile = Image.new('RGBA', (1024, 1024))
    tile.alpha_composite(art, ((1024-art.width)//2, (1024-art.height)//2))
    return tile

mascot = square('mascot.png', 48)
fish = square('fish.png', 14)
sizes = [16, 20, 24, 32, 40, 48, 64, 128, 256]
def scaled(art, size):
    return art.resize((size, size), Image.Resampling.LANCZOS)
for size in sizes:
    scaled(fish if size < 48 else mascot, size).save(root / f'logo-{size}.png')
mascot.save(root/'app.ico', sizes=[(s,s) for s in sizes],
            append_images=[scaled(fish,s) for s in sizes if s<48])
fish.save(root/'tray.ico', sizes=[(s,s) for s in sizes])
for theme, color in [('light','#F7FAFD'),('dark','#172B3A')]:
    bg = Image.new('RGBA', (512,512),color)
    bg.alpha_composite(scaled(mascot,512))
    bg.convert('RGB').save(root/f'brand-{theme}.png')
