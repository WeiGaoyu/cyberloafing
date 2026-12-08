# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 Wei Gaoyu
"""Build the notification-area icon from its transparent master."""
from pathlib import Path
from struct import pack, unpack_from

from PIL import Image

root = Path(__file__).resolve().parent
sizes = (16, 20, 24, 32, 40, 48, 64, 128, 256)
with Image.open(root / "fish.png") as source:
    art = source.convert("RGBA")
    art = art.crop(art.getchannel("A").getbbox())
    art.thumbnail((996, 996), Image.Resampling.LANCZOS)
    icon = Image.new("RGBA", (1024, 1024))
    icon.alpha_composite(art, ((1024 - art.width) // 2, (1024 - art.height) // 2))
    icon.save(root / "tray.ico", sizes=[(n, n) for n in sizes])

def icon_frames(path):
    source = path.read_bytes()
    count = unpack_from("<H", source, 4)[0]
    frames = {}
    for index in range(count):
        start = 6 + 16 * index
        header = source[start : start + 8]
        size, offset = unpack_from("<II", source, start + 8)
        frames[header[0] or 256] = (header, source[offset : offset + size])
    return frames


# The shortcut and executable use the fish only at small sizes. Keep the
# original mascot frames (including their encoded bytes) at 48 px and above.
app_path = root / "app.ico"
app_frames = icon_frames(app_path)
fish_frames = icon_frames(root / "tray.ico")
entries = [fish_frames[n] if n < 48 else app_frames[n] for n in sorted(app_frames)]
directory = bytearray(pack("<HHH", 0, 1, len(entries)))
payload = bytearray()
for header, pixels in entries:
    offset = 6 + 16 * len(entries) + len(payload)
    directory.extend(header + pack("<II", len(pixels), offset))
    payload.extend(pixels)
app_path.write_bytes(directory + payload)
