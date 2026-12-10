"""Small pictures for the KS3 skill cards (Zack, 2026-12-10: "too reliant on text").

ART[name] is an inline SVG: a picture of what the card is about (tiles on the set page) or, for a challenge,
of the thing you will make. 3D things are drawn in the same simple isometric style; Inkscape things are flat.
"""

import colorsys

_n = [0]


def _uid():
    _n[0] += 1
    return f"a{_n[0]}"


def shade(hx, f):
    """Lighter (f > 1) or darker (f < 1) version of a #rrggbb colour."""
    if len(hx) == 4:
        hx = "#" + "".join(c * 2 for c in hx[1:])
    r, g, b = (int(hx[i:i + 2], 16) / 255 for i in (1, 3, 5))
    h, l, s = colorsys.rgb_to_hls(r, g, b)
    l = max(0, min(1, l * f if f < 1 else l + (1 - l) * (f - 1)))
    r, g, b = colorsys.hls_to_rgb(h, l, s)
    return "#%02x%02x%02x" % (round(r * 255), round(g * 255), round(b * 255))


def P(ox, oy, x, y, z, k=1):
    return (ox + (x - y) * 0.866 * k, oy - (x + y) * 0.5 * k - z * k)


def _pts(ps):
    return " ".join(f"{x:.1f},{y:.1f}" for x, y in ps)


def box(ox, oy, w, d, h, col, k=1, face=None, edge="#2a2a2a"):
    """An isometric box. (ox, oy) is the front bottom corner. face="top"/"left"/"right" paints that face red-orange (picked)."""
    def q(*c):
        return _pts([P(ox, oy, *a, k=k) for a in c])
    top = q((0, 0, h), (w, 0, h), (w, d, h), (0, d, h))
    left = q((0, 0, 0), (0, 0, h), (0, d, h), (0, d, 0))
    right = q((0, 0, 0), (w, 0, 0), (w, 0, h), (0, 0, h))
    fc = {"top": shade(col, 1.25), "left": shade(col, .82), "right": shade(col, .62)}
    out = ""
    for nm, pts in (("top", top), ("left", left), ("right", right)):
        c = "#ff8a3d" if face == nm else fc[nm]
        out += f'<polygon points="{pts}" fill="{c}" stroke="{edge}" stroke-width="1.2" stroke-linejoin="round"/>'
    return out


def sphere(cx, cy, r, col, edge="#2a2a2a"):
    g = _uid()
    return (f'<defs><radialGradient id="{g}" cx=".35" cy=".3" r=".75"><stop offset="0" stop-color="{shade(col, 1.45)}"/>'
            f'<stop offset=".55" stop-color="{col}"/><stop offset="1" stop-color="{shade(col, .55)}"/></radialGradient></defs>'
            f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="url(#{g})" stroke="{edge}" stroke-width="1.2"/>')


def _side(col):
    g = _uid()
    return g, (f'<defs><linearGradient id="{g}" x1="0" x2="1"><stop offset="0" stop-color="{shade(col, .7)}"/>'
               f'<stop offset=".4" stop-color="{shade(col, 1.25)}"/><stop offset="1" stop-color="{shade(col, .55)}"/></linearGradient></defs>')


def cylinder(cx, by, r, h, col, edge="#2a2a2a"):
    """Upright cylinder; (cx, by) is the middle of the bottom."""
    g, d = _side(col)
    ry = r * .45
    return (d + f'<path d="M{cx - r},{by - h} L{cx - r},{by} A{r},{ry} 0 0 0 {cx + r},{by} L{cx + r},{by - h} Z" fill="url(#{g})" stroke="{edge}" stroke-width="1.2"/>'
            f'<ellipse cx="{cx}" cy="{by - h}" rx="{r}" ry="{ry}" fill="{shade(col, 1.2)}" stroke="{edge}" stroke-width="1.2"/>')


def cone(cx, by, r, h, col, edge="#2a2a2a"):
    g, d = _side(col)
    ry = r * .45
    return (d + f'<path d="M{cx - r},{by} L{cx},{by - h} L{cx + r},{by} A{r},{ry} 0 0 1 {cx - r},{by} Z" fill="url(#{g})" stroke="{edge}" stroke-width="1.2" stroke-linejoin="round"/>')


def ground(cx, cy, rx=70, ry=20):
    return f'<ellipse cx="{cx}" cy="{cy}" rx="{rx}" ry="{ry}" fill="#000" opacity=".10"/>'


def arrow(x1, y1, x2, y2, col, w=3.5):
    import math
    a = math.atan2(y2 - y1, x2 - x1)
    hx, hy = x2 - 9 * math.cos(a), y2 - 9 * math.sin(a)
    l = (hx + 5 * math.cos(a + 1.57), hy + 5 * math.sin(a + 1.57))
    r = (hx + 5 * math.cos(a - 1.57), hy + 5 * math.sin(a - 1.57))
    return (f'<line x1="{x1}" y1="{y1}" x2="{hx:.1f}" y2="{hy:.1f}" stroke="{col}" stroke-width="{w}" stroke-linecap="round"/>'
            f'<polygon points="{x2},{y2} {l[0]:.1f},{l[1]:.1f} {r[0]:.1f},{r[1]:.1f}" fill="{col}"/>')


def svg(inner, vb="0 0 160 110", label=""):
    lab = f' role="img" aria-label="{label}"' if label else ' aria-hidden="true"'
    return f'<svg viewBox="{vb}" xmlns="http://www.w3.org/2000/svg"{lab}>{inner}</svg>'


GREY = "#b4b4b4"
DIAMOND = lambda x, y, c="#f2c94c": f'<polygon points="{x},{y - 7} {x + 7},{y} {x},{y + 7} {x - 7},{y}" fill="{c}" stroke="#2a2a2a" stroke-width="1.2"/>'
DOT = lambda x, y, c="#111": f'<circle cx="{x}" cy="{y}" r="3.2" fill="{c}"/>'


def bulb(x, y):
    rays = "".join(f'<line x1="{x}" y1="{y}" x2="{x + dx}" y2="{y + dy}" stroke="#f2b705" stroke-width="3" stroke-linecap="round" transform="translate(0,0)"/>'
                   for dx, dy in [(0, -22), (16, -16), (22, 0), (-16, -16), (-22, 0)])
    return (rays + f'<circle cx="{x}" cy="{y}" r="11" fill="#ffe680" stroke="#2a2a2a" stroke-width="1.5"/>'
            f'<rect x="{x - 5}" y="{y + 9}" width="10" height="7" rx="2" fill="#888" stroke="#2a2a2a" stroke-width="1.2"/>')


def camera(x, y, s=1, col="#555555"):
    return (f'<g transform="translate({x},{y}) scale({s})"><rect x="-22" y="-14" width="34" height="28" rx="5" fill="{col}" stroke="#222" stroke-width="1.5"/>'
            f'<polygon points="12,-6 26,-14 26,14 12,6" fill="{shade(col, 1.3)}" stroke="#222" stroke-width="1.5"/>'
            f'<circle cx="-12" cy="-20" r="7" fill="{shade(col, 1.2)}" stroke="#222" stroke-width="1.5"/><circle cx="4" cy="-20" r="7" fill="{shade(col, 1.2)}" stroke="#222" stroke-width="1.5"/></g>')


# ---------------------------------------------------------------- Blender cards
B = {}
B["look"] = svg(ground(80, 88, 50, 12) + box(80, 86, 34, 34, 34, GREY, k=1)
                + '<path d="M30,40 A55,26 0 0 1 128,34" fill="none" stroke="#4772b3" stroke-width="4" stroke-linecap="round"/>' + '<polygon points="134,30 122,28 128,40" fill="#4772b3"/>'
                + '<circle cx="132" cy="80" r="11" fill="none" stroke="#333" stroke-width="4"/><line x1="140" y1="88" x2="150" y2="98" stroke="#333" stroke-width="5" stroke-linecap="round"/>')
B["move"] = svg(ground(78, 92, 44, 11) + box(78, 88, 30, 30, 30, GREY)
                + arrow(78, 58, 126, 32, "#e5484d") + arrow(78, 58, 32, 34, "#3fb950") + arrow(78, 58, 78, 8, "#4772b3"))
B["add"] = svg(ground(80, 94, 66, 12) + box(48, 90, 26, 26, 26, GREY) + box(112, 90, 26, 26, 26, GREY, face=None)
               + '<circle cx="80" cy="30" r="15" fill="#3fb950"/><path d="M80,22 V38 M72,30 H88" stroke="#fff" stroke-width="4" stroke-linecap="round"/>')
B["colour"] = svg(ground(80, 94, 70, 12) + box(36, 92, 22, 22, 22, "#e5484d") + box(80, 92, 22, 22, 22, "#3f7ee0") + box(124, 92, 22, 22, 22, "#f2c94c"))
B["light"] = svg(ground(64, 94, 48, 12) + box(64, 92, 28, 28, 28, GREY) + bulb(124, 34))
B["render"] = svg(camera(46, 60, 1.1) + '<rect x="84" y="24" width="64" height="58" rx="4" fill="#fff" stroke="#333" stroke-width="3"/>'
                  + '<rect x="90" y="30" width="52" height="46" fill="#dfe8f5"/>' + box(116, 70, 14, 14, 14, "#e5484d"))
B["smooth"] = svg('<polygon points="38,30 58,22 72,38 70,62 52,74 30,64 24,44" fill="#9a9a9a" stroke="#2a2a2a" stroke-width="1.5"/>'
                  + arrow(80, 50, 100, 50, "#4772b3") + sphere(128, 50, 26, "#9a9a9a"))
B["room"] = svg('<polygon points="20,40 80,10 80,70 20,100" fill="#e9dcc5" stroke="#555"/><polygon points="80,10 140,40 140,100 80,70" fill="#f3ead9" stroke="#555"/>'
                + '<polygon points="20,100 80,70 140,100 80,130" fill="#c9a77c" stroke="#555"/>' + box(82, 104, 22, 14, 3, "#8b5a2b") + box(70, 106, 3, 3, 14, "#8b5a2b")
                + box(92, 100, 3, 3, 14, "#8b5a2b") + box(88, 112, 3, 3, 14, "#8b5a2b"), vb="0 0 160 130")
B["name"] = svg(ground(60, 94, 40, 11) + box(60, 90, 26, 26, 26, GREY)
                + '<path d="M92,30 H146 V54 H92 L82,42 Z" fill="#fff" stroke="#333" stroke-width="2.5" stroke-linejoin="round"/><circle cx="92" cy="42" r="3" fill="#333"/>'
                + '<text x="119" y="47.5" text-anchor="middle" font-family="Arial" font-weight="700" font-size="14" fill="#222">Table</text>')
B["parent"] = svg(ground(80, 96, 66, 10) + box(96, 80, 60, 26, 18, "#3f7ee0") + cylinder(46, 96, 12, 8, "#333") + cylinder(94, 108, 12, 8, "#333")
                  + '<path d="M58,46 q10,-14 24,-6" fill="none" stroke="#f2b705" stroke-width="4" stroke-dasharray="6 5" stroke-linecap="round"/>', vb="0 0 160 115")
B["keys"] = svg('<path d="M24,84 Q80,4 136,84" fill="none" stroke="#999" stroke-width="2.5" stroke-dasharray="5 6"/>' + sphere(24, 78, 11, "#e5484d") + sphere(136, 78, 11, "#e5484d")
                + '<rect x="10" y="96" width="140" height="10" rx="5" fill="#333"/>' + DIAMOND(24, 101) + DIAMOND(136, 101), vb="0 0 160 112")
B["spin"] = svg(ground(80, 94, 44, 11) + box(80, 90, 30, 30, 30, "#f2c94c")
                + '<path d="M30,40 A52,22 0 1 0 74,20" fill="none" stroke="#4772b3" stroke-width="4" stroke-linecap="round"/><polygon points="82,20 70,13 70,27" fill="#4772b3"/>')
B["edit"] = svg(ground(80, 96, 50, 12) + box(80, 92, 36, 36, 36, "#9a9a9a", face="top")
                + "".join(DOT(*P(80, 92, x, y, z)) for x in (0, 36) for y in (0, 36) for z in (0, 36) if not (x == 36 and y == 36 and z == 0)))
B["extrude"] = svg(ground(70, 100, 50, 12) + box(70, 96, 36, 30, 20, "#9a9a9a") + box(70, 76, 18, 30, 26, "#9a9a9a", face="top")
                   + arrow(130, 70, 130, 24, "#ff8a3d"), vb="0 0 160 112")
B["loop"] = svg(ground(80, 98, 50, 12) + box(80, 94, 36, 36, 40, "#9a9a9a")
                + f'<polyline points="{_pts([P(80, 94, 0, 36, 20), P(80, 94, 0, 0, 20), P(80, 94, 36, 0, 20)])}" fill="none" stroke="#ffd94a" stroke-width="4"/>')
B["faceclr"] = svg(ground(80, 96, 50, 12) + box(80, 92, 36, 36, 36, "#f3f3f3", face=None)
                   + f'<polygon points="{_pts([P(80, 92, 0, 0, 36), P(80, 92, 36, 0, 36), P(80, 92, 36, 36, 36), P(80, 92, 0, 36, 36)])}" fill="#e5484d" stroke="#2a2a2a" stroke-width="1.2"/>')
B["soft"] = svg('<path d="M10,88 C40,88 55,20 80,20 C105,20 120,88 150,88" fill="#9a9a9a" stroke="#2a2a2a" stroke-width="1.5"/>'
                + "".join(f'<path d="M{10 + i * 14},{88} L{10 + i * 14},{100}" stroke="#777"/>' for i in range(11))
                + '<ellipse cx="80" cy="60" rx="56" ry="40" fill="none" stroke="#fff" stroke-width="2" stroke-dasharray="5 4"/>' + DOT(80, 20, "#ff8a3d") + arrow(80, 50, 80, 6, "#ff8a3d", 3))
B["knife"] = svg(ground(70, 98, 50, 12) + box(70, 94, 36, 36, 36, "#9a9a9a")
                 + f'<line x1="{P(70, 94, 0, 0, 36)[0]:.1f}" y1="{P(70, 94, 0, 0, 36)[1]:.1f}" x2="{P(70, 94, 36, 36, 36)[0]:.1f}" y2="{P(70, 94, 36, 36, 36)[1]:.1f}" stroke="#3fb950" stroke-width="4"/>'
                 + '<path d="M118,62 L150,30 L154,34 L124,68 Z" fill="#d0d4d8" stroke="#333" stroke-width="1.5"/><rect x="108" y="64" width="18" height="9" rx="3" transform="rotate(-45 117 68)" fill="#6b4b2b" stroke="#333"/>')
B["subdiv"] = svg(ground(80, 96, 50, 12) + box(80, 92, 36, 36, 36, "#9a9a9a")
                  + "".join(f'<line x1="{P(80, 92, t, 0, 36)[0]:.1f}" y1="{P(80, 92, t, 0, 36)[1]:.1f}" x2="{P(80, 92, t, 36, 36)[0]:.1f}" y2="{P(80, 92, t, 36, 36)[1]:.1f}" stroke="#2a2a2a"/>'
                            f'<line x1="{P(80, 92, 0, t, 36)[0]:.1f}" y1="{P(80, 92, 0, t, 36)[1]:.1f}" x2="{P(80, 92, 36, t, 36)[0]:.1f}" y2="{P(80, 92, 36, t, 36)[1]:.1f}" stroke="#2a2a2a"/>'
                            for t in (9, 18, 27)))
B["lights"] = svg('<circle cx="38" cy="34" r="16" fill="#ffd94a" stroke="#c99a00" stroke-width="2"/>'
                  + "".join(f'<line x1="{38 + 22 * c}" y1="{34 + 22 * s}" x2="{38 + 30 * c}" y2="{34 + 30 * s}" stroke="#f2b705" stroke-width="3" stroke-linecap="round"/>'
                            for c, s in [(1, 0), (-1, 0), (0, 1), (0, -1), (.7, .7), (-.7, .7), (.7, -.7), (-.7, -.7)])
                  + '<polygon points="118,14 104,30 132,30" fill="#555" stroke="#222"/><polygon points="104,30 132,30 156,98 80,98" fill="#ffe680" opacity=".55"/>'
                  + '<ellipse cx="118" cy="98" rx="38" ry="8" fill="#ffd94a" opacity=".8"/>')
B["camlock"] = svg(camera(60, 58, 1.2) + '<rect x="108" y="52" width="32" height="26" rx="4" fill="#f2b705" stroke="#333" stroke-width="2"/>'
                   + '<path d="M114,52 V44 a10,10 0 0 1 20,0 V52" fill="none" stroke="#333" stroke-width="4"/>')
B["video"] = svg('<rect x="16" y="24" width="128" height="62" rx="6" fill="#333"/>'
                 + "".join(f'<rect x="{22 + i * 18}" y="29" width="9" height="7" rx="1.5" fill="#eee"/><rect x="{22 + i * 18}" y="74" width="9" height="7" rx="1.5" fill="#eee"/>' for i in range(7))
                 + '<circle cx="80" cy="55" r="15" fill="#e5484d"/><polygon points="75,47 89,55 75,63" fill="#fff"/>')
B["bounce"] = svg('<line x1="8" y1="96" x2="152" y2="96" stroke="#777" stroke-width="3"/>'
                  + '<path d="M18,20 Q34,96 50,96 Q80,20 110,96 Q126,52 142,96" fill="none" stroke="#999" stroke-width="2" stroke-dasharray="4 5"/>'
                  + sphere(18, 22, 10, "#e5484d") + '<ellipse cx="50" cy="90" rx="13" ry="7" fill="#e5484d" stroke="#2a2a2a"/>' + sphere(110, 86, 10, "#e5484d"))

# ---------------------------------------------------------------- Blender challenges (bigger pictures of the finished model)
B["snowman"] = svg(ground(100, 150, 70, 14) + sphere(100, 118, 34, "#f4f6fa") + sphere(100, 70, 25, "#f4f6fa") + sphere(100, 32, 18, "#f4f6fa")
                   + DOT(93, 28) + DOT(107, 28) + '<polygon points="100,34 124,38 100,40" fill="#ff8a3d" stroke="#2a2a2a" stroke-width="1"/>'
                   + DOT(100, 62) + DOT(100, 74) + DOT(100, 86)
                   + '<line x1="76" y1="66" x2="48" y2="48" stroke="#6b4b2b" stroke-width="4" stroke-linecap="round"/><line x1="124" y1="66" x2="152" y2="48" stroke="#6b4b2b" stroke-width="4" stroke-linecap="round"/>',
                   vb="0 0 200 165", label="A snowman made of three white balls with a carrot nose")
B["house"] = svg(ground(100, 150, 80, 14) + box(100, 148, 60, 46, 44, "#f2c94c")
                 + f'<polygon points="{_pts([P(100, 148, -4, -4, 44), P(100, 148, 64, -4, 44), P(100, 148, 30, 23, 80)])}" fill="#c0392b" stroke="#2a2a2a" stroke-width="1.2"/>'
                 + f'<polygon points="{_pts([P(100, 148, -4, -4, 44), P(100, 148, -4, 50, 44), P(100, 148, 30, 23, 80)])}" fill="#e05a47" stroke="#2a2a2a" stroke-width="1.2"/>'
                 + f'<polygon points="{_pts([P(100, 148, 22, 0, 0), P(100, 148, 36, 0, 0), P(100, 148, 36, 0, 24), P(100, 148, 22, 0, 24)])}" fill="#6b4b2b" stroke="#2a2a2a"/>'
                 + f'<polygon points="{_pts([P(100, 148, 0, 14, 22), P(100, 148, 0, 30, 22), P(100, 148, 0, 30, 34), P(100, 148, 0, 14, 34)])}" fill="#bfe3ff" stroke="#2a2a2a"/>',
                 vb="0 0 200 165", label="A small yellow house with a red roof and a door")
B["tree"] = svg(ground(100, 152, 60, 12) + cylinder(100, 150, 10, 22, "#7a4b24") + cone(100, 134, 46, 42, "#2e8b57") + cone(100, 104, 36, 38, "#34a065")
                + cone(100, 76, 26, 34, "#3cb371")
                + '<polygon points="100,26 104,36 115,36 106,42 110,53 100,46 90,53 94,42 85,36 96,36" fill="#ffd94a" stroke="#b98d00" stroke-width="1.2"/>'
                + sphere(80, 120, 5, "#e5484d") + sphere(118, 98, 5, "#3f7ee0") + sphere(92, 92, 5, "#f2c94c") + sphere(112, 128, 5, "#a46be0"),
                vb="0 0 200 165", label="A Christmas tree made of three green cones, a brown trunk and a yellow star")
B["rocket"] = svg('<path d="M100,140 Q86,154 100,162 Q114,154 100,140" fill="#ff8a3d"/>' + cylinder(100, 140, 20, 74, "#e9edf2") + cone(100, 66, 20, 36, "#e5484d")
                  + '<polygon points="80,140 64,152 80,112" fill="#e5484d" stroke="#2a2a2a" stroke-width="1.2"/><polygon points="120,140 136,152 120,112" fill="#c0392b" stroke="#2a2a2a" stroke-width="1.2"/>'
                  + '<circle cx="100" cy="96" r="9" fill="#8ac6ff" stroke="#2a2a2a" stroke-width="2"/>'
                  + arrow(162, 140, 162, 30, "#4772b3", 4) + '<rect x="8" y="150" width="54" height="8" rx="4" fill="#333"/>' + DIAMOND(16, 154) + DIAMOND(52, 154),
                  vb="0 0 200 165", label="A rocket made of a cylinder, a cone and fins, flying up")
def boxat(ox, oy, x, y, z, w, d, h, col, **kw):
    return box(*P(ox, oy, x, y, z), w, d, h, col, **kw)


_o = (96, 152)
B["robot"] = svg(ground(96, 150, 60, 12) + boxat(*_o, 40, 8, 36, 10, 10, 30, "#7d8794") + boxat(*_o, 26, 8, 0, 10, 10, 36, "#7d8794") + boxat(*_o, 4, 8, 0, 10, 10, 36, "#7d8794")
                 + boxat(*_o, 0, 2, 36, 40, 24, 40, "#9aa6b4") + boxat(*_o, -10, 8, 46, 10, 10, 30, "#7d8794")
                 + boxat(*_o, 8, 6, 76, 24, 14, 22, "#b7c2cf")
                 + DOT(*P(*_o, 13, 6, 88), "#3fb950") + DOT(*P(*_o, 26, 6, 88), "#3fb950")
                 + f'<line x1="{P(*_o, 20, 13, 98)[0]:.1f}" y1="{P(*_o, 20, 13, 98)[1]:.1f}" x2="{P(*_o, 20, 13, 112)[0]:.1f}" y2="{P(*_o, 20, 13, 112)[1]:.1f}" stroke="#555" stroke-width="3"/>'
                 + sphere(round(P(*_o, 20, 13, 116)[0], 1), round(P(*_o, 20, 13, 116)[1], 1), 5, "#e5484d"),
                 vb="0 0 200 165", label="A robot made of grey boxes with green eyes")

# ---------------------------------------------------------------- Inkscape cards (flat, like the vector pictures they make)
I = {}
SEL = lambda x, y, w, h: (f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="none" stroke="#333" stroke-width="1.2" stroke-dasharray="4 3"/>'
                          + "".join(f'<path d="M{a},{b} l{6 * sx},{6 * sy} m0,0" stroke="#111" stroke-width="2.5" stroke-linecap="round"/>'
                                    for a, b, sx, sy in [(x - 2, y - 2, -1, -1), (x + w + 2, y - 2, 1, -1), (x - 2, y + h + 2, -1, 1), (x + w + 2, y + h + 2, 1, 1)]))
I["open"] = svg('<rect x="22" y="14" width="116" height="84" rx="4" fill="#fff" stroke="#999" stroke-width="2"/><rect x="40" y="26" width="80" height="60" fill="#fff" stroke="#333" stroke-width="1.5"/>'
                + '<circle cx="128" cy="84" r="12" fill="none" stroke="#333" stroke-width="4"/><line x1="136" y1="92" x2="148" y2="104" stroke="#333" stroke-width="5" stroke-linecap="round"/>')
I["rect"] = svg('<rect x="34" y="26" width="92" height="58" rx="14" fill="#3f7ee0" stroke="#1b3d73" stroke-width="3"/>' + SEL(30, 22, 100, 66)
                + '<circle cx="112" cy="26" r="4" fill="#fff" stroke="#333" stroke-width="1.5"/>')
I["ellipse"] = svg('<ellipse cx="58" cy="56" rx="38" ry="28" fill="#e5484d" stroke="#8b1d20" stroke-width="3"/><path d="M118,56 L118,26 A30,30 0 1 1 90,66 Z" fill="#f2c94c" stroke="#9a7300" stroke-width="3"/>')
I["star"] = svg('<polygon points="52,16 62,42 90,42 68,58 76,86 52,70 28,86 36,58 14,42 42,42" fill="#f2c94c" stroke="#9a7300" stroke-width="3"/>'
                + '<polygon points="122,22 148,38 148,70 122,86 96,70 96,38" fill="#3fb950" stroke="#1d6b31" stroke-width="3"/>')
I["fill"] = svg('<circle cx="56" cy="50" r="30" fill="#a46be0" stroke="#f2c94c" stroke-width="8"/>'
                + "".join(f'<rect x="{18 + i * 16}" y="92" width="14" height="12" fill="{c}"/>' for i, c in enumerate(["#e5484d", "#ff8a3d", "#f2c94c", "#3fb950", "#3f7ee0", "#a46be0", "#333", "#fff", "#999"]))
                + '<text x="112" y="44" font-family="Arial" font-size="12" font-weight="700">Click</text><text x="112" y="58" font-size="11" font-family="Arial">= fill</text>'
                + '<text x="104" y="76" font-family="Arial" font-size="11"><tspan font-weight="700">Shift</tspan> click</text><text x="104" y="88" font-size="11" font-family="Arial">= outline</text>', vb="0 0 160 110")
I["resize"] = svg('<rect x="44" y="30" width="72" height="50" fill="#3fb950" stroke="#1d6b31" stroke-width="3" transform="rotate(-12 80 55)"/>'
                  + SEL(36, 20, 88, 70) + arrow(124, 90, 146, 104, "#4772b3") + '<path d="M140,20 a16,16 0 0 1 10,22" fill="none" stroke="#e5484d" stroke-width="3.5"/><polygon points="146,46 156,38 144,36" fill="#e5484d"/>')
I["dup"] = svg('<rect x="22" y="30" width="54" height="54" rx="8" fill="#3f7ee0" stroke="#1b3d73" stroke-width="3"/><rect x="62" y="22" width="54" height="54" rx="8" fill="#3f7ee0" stroke="#1b3d73" stroke-width="3" opacity=".75"/>'
               + '<rect x="102" y="14" width="54" height="54" rx="8" fill="#3f7ee0" stroke="#1b3d73" stroke-width="3" opacity=".5"/>')
I["order"] = svg('<rect x="22" y="22" width="66" height="56" fill="#f2c94c" stroke="#9a7300" stroke-width="3"/><circle cx="92" cy="62" r="32" fill="#e5484d" stroke="#8b1d20" stroke-width="3"/>'
                 + arrow(140, 86, 140, 22, "#4772b3"))
I["group"] = svg('<circle cx="56" cy="56" r="24" fill="#f2c94c" stroke="#9a7300" stroke-width="3"/><rect x="74" y="34" width="44" height="44" fill="#3f7ee0" stroke="#1b3d73" stroke-width="3"/>'
                 + '<polygon points="120,82 136,56 152,82" fill="#3fb950" stroke="#1d6b31" stroke-width="3"/>' + SEL(28, 28, 126, 58), vb="0 0 166 110")
I["align"] = svg('<line x1="80" y1="8" x2="80" y2="104" stroke="#4772b3" stroke-width="2" stroke-dasharray="5 4"/><rect x="50" y="14" width="60" height="22" fill="#e5484d"/>'
                 + '<rect x="62" y="44" width="36" height="22" fill="#f2c94c"/><rect x="40" y="74" width="80" height="22" fill="#3fb950"/>')
I["combine"] = svg('<circle cx="30" cy="56" r="22" fill="#3f7ee0" opacity=".6"/><circle cx="50" cy="56" r="22" fill="#e5484d" opacity=".6"/>' + arrow(78, 56, 92, 56, "#333", 3)
                   + '<circle cx="114" cy="56" r="22" fill="#a46be0" stroke="#4b1f7a" stroke-width="5"/><circle cx="134" cy="56" r="22" fill="#a46be0" stroke="#4b1f7a" stroke-width="5"/>'
                   + '<circle cx="114" cy="56" r="19.5" fill="#a46be0"/><circle cx="134" cy="56" r="19.5" fill="#a46be0"/>')
I["pen"] = svg('<polyline points="16,86 56,24 96,74 142,22" fill="none" stroke="#333" stroke-width="3"/>' + "".join(
    f'<rect x="{x - 4}" y="{y - 4}" width="8" height="8" fill="#fff" stroke="#333" stroke-width="2"/>' for x, y in [(16, 86), (56, 24), (96, 74), (142, 22)]))
I["curve"] = svg('<path d="M16,80 C40,10 100,10 140,70" fill="none" stroke="#333" stroke-width="3"/><line x1="16" y1="80" x2="40" y2="10" stroke="#4772b3" stroke-width="1.5"/>'
                 + '<line x1="140" y1="70" x2="100" y2="10" stroke="#4772b3" stroke-width="1.5"/><circle cx="40" cy="10" r="5" fill="#4772b3"/><circle cx="100" cy="10" r="5" fill="#4772b3"/>'
                 + '<rect x="12" y="76" width="8" height="8" fill="#fff" stroke="#333" stroke-width="2"/><rect x="136" y="66" width="8" height="8" fill="#fff" stroke="#333" stroke-width="2"/>')
I["nodes"] = svg('<path d="M30,84 L52,20 L110,30 L134,84 Z" fill="#a8d8ff" stroke="#333" stroke-width="2.5"/>'
                 + "".join(f'<rect x="{x - 5}" y="{y - 5}" width="10" height="10" fill="{c}" stroke="#333" stroke-width="2" transform="rotate(45 {x} {y})"/>'
                           for x, y, c in [(30, 84, "#ccc"), (52, 20, "#ff8a3d"), (110, 30, "#ccc"), (134, 84, "#ccc")]) + arrow(52, 20, 70, 6, "#ff8a3d", 3))
I["topath"] = svg('<polygon points="40,16 50,42 78,42 56,58 64,86 40,70 16,86 24,58 2,42 30,42" fill="#f2c94c" stroke="#9a7300" stroke-width="3" transform="translate(6,4)"/>'
                  + arrow(84, 54, 100, 54, "#333", 3)
                  + '<polygon points="124,14 133,44 158,40 138,60 150,88 124,70 102,88 110,60 92,40 118,42" fill="#f2c94c" stroke="#9a7300" stroke-width="3"/>'
                  + "".join(f'<rect x="{x - 3.5}" y="{y - 3.5}" width="7" height="7" fill="#fff" stroke="#333" stroke-width="1.5"/>' for x, y in [(124, 14), (133, 44), (158, 40), (150, 88), (102, 88), (92, 40)]))
I["pencil"] = svg('<path d="M14,70 C30,30 50,90 70,50 S110,20 120,60 S140,80 148,40" fill="none" stroke="#3f7ee0" stroke-width="4" stroke-linecap="round"/>'
                  + '<polygon points="138,86 152,72 156,76 142,90" fill="#f2c94c" stroke="#333" stroke-width="1.5"/><polygon points="136,92 138,86 142,90" fill="#333"/>')
I["text"] = svg('<text x="80" y="70" text-anchor="middle" font-family="Georgia,serif" font-size="56" font-weight="700" fill="#a46be0">Aa</text><line x1="132" y1="26" x2="132" y2="80" stroke="#333" stroke-width="3"/>')
I["export"] = svg('<rect x="24" y="16" width="70" height="80" rx="6" fill="#fff" stroke="#333" stroke-width="3"/><circle cx="59" cy="48" r="18" fill="#f2c94c"/><polygon points="34,90 54,62 70,78 78,70 88,90" fill="#3fb950"/>'
                  + arrow(100, 56, 134, 56, "#4772b3") + '<text x="146" y="62" text-anchor="middle" font-family="Arial" font-size="13" font-weight="700">PNG</text>')
I["markup"] = svg('<rect x="8" y="14" width="96" height="84" rx="6" fill="#1f2329"/>'
                  + '<text x="16" y="36" font-family="monospace" font-size="10.5" fill="#79c0ff">&lt;circle</text><text x="22" y="52" font-family="monospace" font-size="10.5" fill="#ffa657">r=<tspan fill="#a5d6ff">"30"</tspan></text>'
                  + '<text x="22" y="68" font-family="monospace" font-size="10.5" fill="#ffa657">fill=<tspan fill="#a5d6ff">"red"</tspan></text><text x="16" y="84" font-family="monospace" font-size="10.5" fill="#79c0ff">/&gt;</text>'
                  + '<circle cx="134" cy="56" r="20" fill="#e5484d" stroke="#8b1d20" stroke-width="2"/>')
I["zoom"] = svg('<rect x="8" y="18" width="66" height="74" fill="#fff" stroke="#999"/>' + "".join(
    f'<rect x="{12 + (i % 6) * 10}" y="{22 + (i // 6) * 11}" width="10" height="11" fill="{c}"/>' for i, c in enumerate(
        ["#fff", "#fde3b0", "#f8b94a", "#f8b94a", "#fde3b0", "#fff"] * 1 + ["#fde3b0", "#f8b94a", "#f29e17", "#f29e17", "#f8b94a", "#fde3b0"] * 2 + ["#fff", "#fde3b0", "#f8b94a", "#f8b94a", "#fde3b0", "#fff"]))
                + '<text x="40" y="106" text-anchor="middle" font-family="Arial" font-size="10" font-weight="700">Bitmap</text>'
                + '<rect x="86" y="18" width="66" height="74" fill="#fff" stroke="#999"/><circle cx="119" cy="44" r="21" fill="#f29e17"/>'
                + '<text x="119" y="106" text-anchor="middle" font-family="Arial" font-size="10" font-weight="700">Vector</text>', vb="0 0 160 112")
I["trace"] = svg('<rect x="10" y="20" width="60" height="70" fill="#ddd"/>' + "".join(f'<rect x="{10 + (i % 6) * 10}" y="{20 + (i // 6) * 10}" width="10" height="10" fill="{"#333" if (i % 6 - 2.5) ** 2 + (i // 6 - 3) ** 2 < 7 else "#ddd"}"/>' for i in range(42))
                 + arrow(78, 55, 94, 55, "#333", 3) + '<rect x="100" y="20" width="56" height="70" fill="#fff" stroke="#999"/><circle cx="128" cy="56" r="22" fill="#333"/>')
I["badge"] = svg('<circle cx="80" cy="54" r="44" fill="#3f7ee0" stroke="#1b3d73" stroke-width="4"/><circle cx="80" cy="54" r="34" fill="#fff"/>'
                 + '<polygon points="80,28 87,46 106,46 91,57 96,76 80,65 64,76 69,57 54,46 73,46" fill="#f2c94c" stroke="#9a7300" stroke-width="2"/>', label="A round badge with a star")
I["icon"] = svg('<rect x="38" y="8" width="84" height="84" rx="22" fill="#3fb950"/><path d="M60,30 h40 v40 h-40 Z" fill="none" stroke="#fff" stroke-width="7" stroke-linejoin="round"/>'
                + '<path d="M68,50 l8,8 l16,-18" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>', label="A green app icon with a tick")

ART = {**{"blender-" + k: v for k, v in B.items()}, **{"inkscape-" + k: v for k, v in I.items()}}
