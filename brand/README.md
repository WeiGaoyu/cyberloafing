# Brand artwork · 2026-12-08

Built-in imagegen produced both transparent RGBA masters. The tool exposed a transparency option and returned no model revision or quality control. Review at full resolution showed a chest-up blue-haired character cradling a mint fish and a separate simplified fish facing left.

**Mascot prompt**

Use case: logo-brand. Create an original premium Windows desktop app mascot icon for cyberloafing. A chibi-style young adult anime woman with short sky-blue hair and a white everyday shirt gently cradles one large friendly mint fish across her chest, eyes relaxed and playful. The fish has a bold, simple oval body, tiny eye and tail, visible enough to inform a separate tiny tray motif. Compact balanced bust, deliberate ink-blue outlines and two levels of restrained cel shading. Fresh sky blue, mint, warm white, a little peach. Polished hand-drawn flat illustration, consistent strokes, natural coherent small hands. Square icon-safe composition with generous transparent perimeter. True alpha transparent background. No badge, background scene, lettering, watermark, other characters, existing IP, shine or 3D.

**Tray prompt using the mascot as a reference**

Isolate and simplify the large mint fish from the previous cyberloafing mascot for its separate 16 px Windows notification-area mark. Keep that fish's left-facing round body, forked right-hand tail, mint color, single dark navy dot eye and very small peach smile. One compact silhouette with a clean thick dark blue outline, flat solid fills, side profile. No person, hands, lettering, shadows or scenery. Center on a true transparent square canvas with a modest safe margin. Icon must be readable at 16px.

`derive.py` uses Pillow to crop the alpha bounds, pad, resize and assemble app.ico, tray.ico, logo PNGs and light/dark previews. The original raster files are mascot.png and fish.png.
