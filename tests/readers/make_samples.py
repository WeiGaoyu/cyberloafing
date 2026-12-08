# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 Wei Gaoyu. Source: https://github.com/WeiGaoyu/cyberloafing
"""Draw the three original A Bottle at Sea plates bundled with cyberloafing."""
from math import sin, pi
from pathlib import Path
from random import Random
from PIL import Image, ImageDraw
from xml.sax.saxutils import escape
from zipfile import ZipFile, ZipInfo, ZIP_STORED, ZIP_DEFLATED

DEST = Path(__file__).resolve().parents[2] / "src/ui/readers/samples"
WIDTH, HEIGHT, SCALE = 610, 780, 2
PALETTES = [
    ("#c9e3df", "#edf1d6", "#efb27d", "#a1bcb7", "#627f80", "#35656c", "#b8d8c8", "#254d57", "#f0d8a9"),
    ("#edcbb1", "#ffe4bc", "#dc8967", "#ae999b", "#866f80", "#5f657a", "#e5bf9e", "#41495e", "#f4cf9f"),
    ("#a9c1d0", "#dedacc", "#f0c78a", "#8299a6", "#5d7585", "#456876", "#a6c5c2", "#374f5e", "#d5c1a5"),
]

def run(number, colors):
    sky, light, sun, far, middle, sea, ripple, dark, sand = colors
    rng = Random(517 + number)
    im = Image.new("RGB", (WIDTH*SCALE, HEIGHT*SCALE), sky)
    d = ImageDraw.Draw(im)
    def poly(points, color):
        d.polygon([(int(x*SCALE), int(y*SCALE)) for x,y in points], fill=color)
    def line(points, color, width=2):
        d.line([(int(x*SCALE), int(y*SCALE)) for x,y in points], fill=color, width=width*SCALE, joint="curve")
    def oval(x, y, w, h, color):
        d.ellipse((int(x*SCALE), int(y*SCALE), int((x+w)*SCALE), int((y+h)*SCALE)),fill=color)
    horizon=[352,333,370][number]
    sun_x=[421,320,192][number]
    oval(sun_x-43,horizon-142,86,86,sun)
    for k in range(6):
        y=horizon-200+rng.randrange(-40,48); x=rng.randrange(-40,570)
        span=rng.randrange(46,180)
        poly([(x,y),(x+span*.44,y-4),(x+span*.78,y-2),(x+span,y+1),(x+span*.35,y+3)], light)
    for layer,color in enumerate([far,middle]):
        ridge=[]
        for x in range(-10,WIDTH+15,10):
            y=horizon-18+layer*13+16*sin(x/81+number)+11*sin(x/52+layer*3)
            ridge.append((x,y))
        poly(ridge+[(WIDTH,horizon+8),(0,horizon+8)],color)
    poly([(0,horizon),(WIDTH,horizon),(WIDTH,HEIGHT),(0,HEIGHT)],sea)
    line([(0,horizon),(WIDTH,horizon)],ripple,2)
    for j in range(145):
        y=rng.uniform(horizon+3,HEIGHT);x=rng.uniform(-20,WIDTH);length=rng.uniform(4,44)*(0.4+(y-horizon)/300)
        if abs(x-sun_x)<25+(y-horizon)*.28 and j%3:color=light
        else:color=ripple if j%5 else middle
        line([(x,y),(x+length*.45,y-1),(x+length,y)],color,1 if y<horizon+90 else 2)
    # A headland and the same tiny navigation light recur throughout the sequence.
    coast=[[(0,225),(50,217),(92,240),(130,270),(168,280),(210,310),(245,319),(280,349),(0,390)],
           [(0,281),(66,265),(119,281),(170,298),(200,315),(244,328),(0,361)],
           [(0,304),(43,298),(89,311),(136,332),(176,343),(216,366),(0,387)]][number]
    poly(coast,dark)
    lx,ly=[(59,222),(70,266),(43,300)][number]
    line([(lx-12,ly),(lx+12,ly)],middle,3)
    poly([(lx-7,ly),(lx-4,ly-42),(lx+5,ly-42),(lx+9,ly)],light)
    poly([(lx-4,ly-42),(lx+5,ly-42),(lx+9,ly),(lx+3,ly)],far)
    poly([(lx-7,ly-45),(lx-7,ly-54),(lx+8,ly-54),(lx+8,ly-45)],dark)
    poly([(lx-8,ly-54),(lx,ly-61),(lx+9,ly-54)],sun)
    line([(lx-9,ly-44),(lx+10,ly-44)],dark,2)
    for bx,by in [(335,158),(355,148),(486,181)]:
        x=bx-number*47;y=by+number*4
        line([(x-6,y-2),(x-3,y-2),(x,y+1),(x+3,y-2),(x+6,y-3)],dark,1)
    if number!=0:
        ground=[(0,HEIGHT),(0,751),(85,710),(148,695),(224,659),(326,642),(402,610),(488,602),(560,580),(WIDTH,577),(WIDTH,HEIGHT)]
        if number==2:ground=[(x,y-66) for x,y in ground]+[(WIDTH,HEIGHT),(0,HEIGHT)]
        poly(ground,sand)
        line(ground[1:10],light,4)
        for j in range(25):
            x=rng.randrange(155,608);y=rng.randrange(690,775);r=rng.randrange(1,4)
            oval(x,y,r*2,r,middle)
    # The pale bottle and its rolled note travel towards the near shore.
    bx,by,sz=[(422,508,.72),(381,561,1.0),(308,639,1.65)][number]
    coords=[(-27,8),(-23,-2),(-5,-6),(4,-14),(12,-19),(18,-13),(13,-6),(11,1),(2,13),(-13,18),(-23,16)]
    pts=[(bx+x*sz,by+y*sz) for x,y in coords]
    line(pts+[pts[0]],dark,4)
    poly(pts,"#acd5be")
    poly([(bx-18*sz,by+7*sz),(bx-1*sz,by-3*sz),(bx+3*sz,by+2*sz),(bx-15*sz,by+13*sz)],light)
    line([(bx-19*sz,by+11*sz),(bx-7*sz,by+4*sz)],sand,2)
    poly([(bx+11*sz,by-20*sz),(bx+14*sz,by-24*sz),(bx+23*sz,by-17*sz),(bx+19*sz,by-12*sz)],sun)
    line([(bx+10*sz,by-18*sz),(bx+18*sz,by-12*sz)],dark,2)
    if number<2:line([(bx-36*sz,by+18*sz),(bx-17*sz,by+21*sz),(bx+8*sz,by+16*sz),(bx+23*sz,by+15*sz)],ripple,2)
    im.resize((WIDTH,HEIGHT),Image.Resampling.LANCZOS).save(DEST/f"bottle-{number+1:02}.png",optimize=True)

def add(archive, name, data, method=ZIP_DEFLATED):
    info = ZipInfo(name, (2026, 1, 1, 0, 0, 0))
    info.compress_type = method
    archive.writestr(info, data)

def book(lang):
    parts = (DEST/f"tide.{lang}.txt").read_text(encoding="utf-8").strip().split("\n\n")
    title = escape(parts.pop(0))
    sections = []
    for part in parts:
        if part.startswith(("Chapter", "第")):
            sections.append([part, []])
        else:
            sections[-1][1].append(part)
    def xhtml(name, body):
        return f'<?xml version="1.0" encoding="UTF-8"?><html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="{lang}"><head><title>{name}</title></head><body>{body}</body></html>'
    with ZipFile(DEST/f"tide.{lang}.epub","w") as archive:
        add(archive,"mimetype","application/epub+zip",ZIP_STORED)
        add(archive,"META-INF/container.xml",'<container xmlns="urn:oasis:names:tc:opendocument:xmlns:container" version="1.0"><rootfiles><rootfile full-path="Book/title.opf" media-type="application/oebps-package+xml"/></rootfiles></container>')
        manifest = ['<item id="nav" href="contents.xhtml" media-type="application/xhtml+xml" properties="nav"/>']
        spine, nav = [], []
        for i,(label,pars) in enumerate(sections,1):
            label = escape(label)
            manifest.append(f'<item id="s{i}" href="chapter-{i}.xhtml" media-type="application/xhtml+xml"/>')
            spine.append(f'<itemref idref="s{i}"/>')
            nav.append(f'<li><a href="chapter-{i}.xhtml#heading">{label}</a></li>')
            body = f'<h1 id="heading">{label}</h1>'+''.join(f'<p id="p{j}">{escape(p)}</p>' for j,p in enumerate(pars))
            add(archive,f"Book/chapter-{i}.xhtml",xhtml(label,body))
        add(archive,"Book/contents.xhtml",xhtml(title,'<nav epub:type="toc"><ol>'+''.join(nav)+'</ol></nav>'))
        add(archive,"Book/title.opf",f'<package xmlns="http://www.idpf.org/2007/opf" unique-identifier="id" version="3.0"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="id">cyberloafing-tide-{lang}</dc:identifier><dc:title>{title}</dc:title><dc:language>{lang}</dc:language><dc:creator>Wei Gaoyu</dc:creator><meta property="dcterms:modified">2026-12-08T00:00:00Z</meta></metadata><manifest>'+''.join(manifest)+'</manifest><spine>'+''.join(spine)+'</spine></package>')

if __name__ == "__main__":
    for index,palette in enumerate(PALETTES):
        run(index,palette)
    for language in ["en","zh"]:
        book(language)
    with ZipFile(DEST/"bottle.cbz","w") as comic:
        for image in sorted(DEST.glob("bottle-*.png")):
            add(comic,image.name,image.read_bytes(),ZIP_STORED)
