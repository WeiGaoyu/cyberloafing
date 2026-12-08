# Brand artwork · 2026-12-08

Built-in ImageGen produced both transparent RGBA masters. The tool exposed a transparency option and returned no model revision or quality control. Review at full resolution showed a chest-up blue-haired character cradling a mint fish and a separate mint fish with a layered fan tail and a dark outline.

**Mascot prompt**

Use case: logo-brand. Create an original premium Windows desktop app mascot icon for cyberloafing. A chibi-style young adult anime woman with short sky-blue hair and a white everyday shirt gently cradles one large friendly mint fish across her chest, eyes relaxed and playful. The fish has a bold, simple oval body, tiny eye and tail, visible enough to inform a separate tiny tray motif. Compact balanced bust, deliberate ink-blue outlines and two levels of restrained cel shading. Fresh sky blue, mint, warm white, a little peach. Polished hand-drawn flat illustration, consistent strokes, natural coherent small hands. Square icon-safe composition with generous transparent perimeter. True alpha transparent background. No badge, background scene, lettering, watermark, other characters, existing IP, shine or 3D.

**Small fish · ImageGen prompt**

Create an original Japanese anime hand-drawn mint fish for the Windows notification area of cyberloafing. The reference is the existing simple fish only. Preserve the mint seafoam body, deep navy silhouette and restrained peach accent and its friendly left-facing identity. Redesign it as a charming palm-sized aquatic familiar, with an expressive midnight-blue eye and one crisp catchlight, a little coral cheek, two or three distinctive curved scales, a broad fan tail with tapered fin rays, a swept dorsal fin and small pectoral fin. Confident varied anime ink strokes, clean cel shading with turquoise shadows and one warm cream glint, sharp silhouette. One single complete fish centered on a square TRUE TRANSPARENT background and using almost all space. Legible at 16 and 24 Windows pixels, visually richer at 32–64. No text, border, badge, sparkle surrounding the fish, human character, props or scenery. Deliver the tray mark only.

The transparent raster masters are [mascot.png](mascot.png) and [fish.png](fish.png). Run `python brand/derive.py` with Pillow to export [tray.ico](tray.ico) at 16, 20, 24, 32, 40, 48, 64, 128 and 256 pixels. The app, About page and repository header share the original character artwork.

In the executable and shortcut icon, 16–40 px use the new fish. The 48–256 px entries retain the original encoded mascot frames.
