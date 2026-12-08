# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 Wei Gaoyu. Source: https://github.com/WeiGaoyu/cyberloafing
"""Build the interaction GIF from six frames photographed by Desktop.Acceptance."""
from pathlib import Path
import argparse
from PIL import Image, ImageDraw, ImageFont

parser = argparse.ArgumentParser()
parser.add_argument("evidence", type=Path)
parser.add_argument("destination", type=Path)
args = parser.parse_args()
captions = [
    ("1 / 6", "网页视频播放", "Playing the local field film"),
    ("2 / 6", "移出触发区，窗口隐藏", "Pointer leaves; the window hides"),
    ("3 / 6", "返回触发区，继续播放", "Pointer returns; playback resumes"),
    ("4 / 6", "锁定文档工作台", "Switch to the locked document"),
    ("5 / 6", "输入并保存草稿", "Edit the local draft"),
    ("6 / 6", "恢复同一网页会话", "Restore the same web session"),
]
font_file = Path("C:/Windows/Fonts/msyh.ttc")
font = ImageFont.truetype(str(font_file), 16) if font_file.exists() else ImageFont.load_default()
small = ImageFont.truetype(str(font_file), 12) if font_file.exists() else ImageFont.load_default()
frames = []
for index, (step, zh, en) in enumerate(captions, 1):
    with Image.open(args.evidence / f"frame-{index:02}.png") as source:
        target_width = min(source.width, 760)
        base = source.convert("RGB").resize((target_width, round(target_width * source.height / source.width)), Image.Resampling.LANCZOS)
    frame = Image.new("RGB", (base.width, base.height + 48), "#f4f8fa")
    frame.paste(base, (0, 0))
    draw = ImageDraw.Draw(frame)
    draw.line((0, base.height, base.width, base.height), fill="#d4dfe6")
    draw.text((12, base.height + 4), zh, fill="#17364b", font=font)
    draw.text((12, base.height + 27), en, fill="#526477", font=small)
    draw.text((base.width - 47, base.height + 17), step, fill="#526477", font=small)
    frames.append(frame.quantize(colors=160, method=Image.Quantize.MEDIANCUT))
if len({f.size for f in frames}) != 1:
    raise ValueError("Capture frames must use one client window size.")
args.destination.parent.mkdir(parents=True, exist_ok=True)
frames[0].save(args.destination, save_all=True, append_images=frames[1:], duration=[1600,1500,1400,1400,1900,1700], optimize=True, loop=0, disposal=2)
