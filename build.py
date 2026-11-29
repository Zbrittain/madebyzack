"""Builds the MadeByZack website into the _site folder.

Run:  python3 build.py
All topic structure comes from content/gcse.json. Hand-written concept
content lives in content/pages/<topic>/<concept>.html (optional).
"""
import hashlib, html, json, os, re, shutil
from icons import ICONS, badge, svg
from icons import ICONS as ICON_SET

ROOT = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(ROOT, "_site")
DATA = json.load(open(os.path.join(ROOT, "content", "gcse.json"), encoding="utf-8"))
PAGES = os.path.join(ROOT, "content", "pages")
ACTS = DATA["activities"]
QUESTIONS = json.load(open(os.path.join(ROOT, "content", "questions.json"), encoding="utf-8"))
THEMES = DATA.get("themes", [])
CONCEPTS = {}
_cdir = os.path.join(ROOT, "content", "concepts")
if os.path.isdir(_cdir):
    for _f in sorted(os.listdir(_cdir)):
        if _f.endswith(".json"):
            CONCEPTS.update(json.load(open(os.path.join(_cdir, _f), encoding="utf-8")))
THEME_OF = {code: th for th in THEMES for code in th["subtopics"]}

def _build_id():
    """Changes whenever the styles, scripts or content change. Added to asset links
    (?v=...) so browsers fetch the new files straight away instead of an old cached copy."""
    h = hashlib.md5()
    for base in ("assets", "content"):
        for root, dirs, files in sorted(os.walk(os.path.join(ROOT, base))):
            dirs.sort()
            for f in sorted(files):
                if f.endswith((".css", ".js", ".json", ".html")):
                    h.update(open(os.path.join(root, f), "rb").read())
    for f in ("build.py", "icons.py"):
        h.update(open(os.path.join(ROOT, f), "rb").read())
    return h.hexdigest()[:10]
BUILD = _build_id()

# One icon per sub topic, topic and theme (icons.py has the set)
SUB_ICON = {"1.1.1": "cpu", "1.1.2": "gauge", "1.1.3": "washer", "1.2.1": "memory", "1.2.2": "hdd", "1.2.3": "ruler",
            "1.2.4": "binary", "1.2.5": "compress", "1.3.1": "network", "1.3.2": "wifi", "1.4.1": "bug", "1.4.2": "lock",
            "1.5.1": "window", "1.5.2": "wrench", "1.6.1": "scales", "2.1.1": "bulb", "2.1.2": "flowchart", "2.1.3": "bars",
            "2.2.1": "code", "2.2.2": "tag", "2.2.3": "grid", "2.3.1": "shieldcheck", "2.3.2": "checklist", "2.4.1": "gate",
            "2.5.1": "translate", "2.5.2": "terminal"}
TOPIC_ICON = {"1.1": "cpu", "1.2": "hdd", "1.3": "network", "1.4": "shield", "1.5": "window", "1.6": "scales",
              "2.1": "flowchart", "2.2": "code", "2.3": "checklist", "2.4": "gate", "2.5": "translate"}
THEME_ICON = {"How computers work": "cpu", "Binary, data and logic": "binary", "Networks and the internet": "globe",
              "Cyber security": "shield", "Software and languages": "window", "Problem solving and algorithms": "bulb",
              "Programming": "code", "Testing and robust programs": "checklist", "Technology and society": "scales"}

def sicon(m):
    """<sicon name="x" x="10" y="20" s="28"> inside a diagram: the icon drawn at that spot and size."""
    a = dict(re.findall(r'([a-z]+)="([^"]*)"', m.group(1)))
    size = a.get("s", "24")
    cls = ("si " + a["class"]).strip() if "class" in a else "si"
    return (f'<svg class="{cls}" x="{a.get("x", "0")}" y="{a.get("y", "0")}" width="{size}" height="{size}" viewBox="0 0 24 24" '
            f'aria-hidden="true">{ICON_SET[a["name"]]}</svg>')

def render_icons(text):
    """Swap <icon name="x"> (optionally with sm or lg) for the icon badge, and <sicon ...> for an icon inside a diagram."""
    text = re.sub(r"<sicon ([^>]*)>", sicon, text)
    return re.sub(r'<icon name="([a-z]+)"(?: (sm|lg))?>', lambda m: badge(m.group(1), m.group(2) or ""), text)
e = html.escape

# ---- index every concept in spec order --------------------------------------
order = []          # (topic, subtopic, concept) for owned concepts, in spec order
where = {}          # "topic/slug" -> (topic, subtopic, concept)
for t in DATA["topics"]:
    for st in t["subtopics"]:
        for c in st["concepts"]:
            if "slug" in c:
                key = f'{t["id"]}/{c["slug"]}'
                where[key] = (t, st, c)
                order.append(key)
pos = {k: i for i, k in enumerate(order)}
SUBS = [(t, st) for t in DATA["topics"] for st in t["subtopics"]]
SUBT = {st["code"]: (t, st) for t, st in SUBS}

def slugify(s):
    return re.sub(r"[^a-z0-9]+", "-", html.unescape(s).lower()).strip("-")

def load_overview(code):
    """Overview fragment with ids added to each chunk, plus its list of (id, title)."""
    frag = os.path.join(ROOT, "content", "subtopics", code + ".html")
    if not os.path.exists(frag):
        return '<section class="step soon"><h2>This overview is being written</h2></section>', []
    text = open(frag, encoding="utf-8").read().replace('<div class="spec">', '<div class="spec" id="spec">', 1)
    secs = []
    def add_id(m):
        sid = slugify(m.group(2))
        secs.append((sid, html.unescape(m.group(2))))
        ib = badge(m.group(1)) if m.group(1) else ""
        return f'<section class="ov" id="{sid}"><h2 class="hi">{ib}<span>{m.group(2)}</span></h2>'
    text = re.sub(r'<section class="ov"(?: data-icon="([a-z]+)")?><h2>([^<]*)</h2>', add_id, text)
    return text, secs

OV = {st["code"]: load_overview(st["code"]) for t, st in SUBS}

def ov_url(code, sid=""):
    return f'/gcse/{SUBT[code][0]["id"]}/{code}/' + (f"#{sid}" if sid else "")

def ov_target(st, c):
    """Where a concept is covered in the overviews: (href, label)."""
    code, head = st["code"], c.get("overview", "")
    m = re.match(r"^(\d\.\d\.\d):(.*)$", head)
    if m:
        code, head = m.group(1), m.group(2)
    return ov_url(code, slugify(head) if head else ""), f"{code} overview" + (f": {head}" if head else "")

ICONS = {
    "spec": '<path d="M4 6l2 2 4-4M4 13l2 2 4-4M13 6h7M13 14h7"/>',
    "learn": '<path d="M4 5c3-1 6-1 8 1 2-2 5-2 8-1v13c-3-1-6-1-8 1-2-2-5-2-8-1z M12 6v13"/>',
    "exam": '<path d="M4 20l1-4L16 5l3 3L8 19zM14 7l3 3"/>',
    "quiz": '<path d="M9 9a3 3 0 1 1 4 3c-1 .5-1 1-1 2M12 17v.5"/>',
    "try": '<path d="M9 11V5a2 2 0 0 1 4 0v5"/><path d="M13 10a2 2 0 0 1 4 0v1a2 2 0 0 1 4 0v4a6 6 0 0 1-6 6h-2a6 6 0 0 1-5-2.7L5 14a2 2 0 0 1 3.2-2.4L9 13"/>',
    "flash": '<path d="M4 7h12v12H4zM8 4h12v12"/>',
    "pages": '<path d="M5 6h14M5 12h14M5 18h14"/>',
    "sub": '<path d="M9 6l6 6-6 6"/>',
}
KIND_NAMES = {"learn": "Learn", "try": "Try it", "exam": "Exam practice", "quiz": "Quiz", "flash": "Flash cards"}

def icon(kind):
    return f'<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">{ICONS.get(kind, ICONS["sub"])}</svg>'

def toc(items, label="On this page"):
    """items: (id, name) or (id, name, kind). Kinds are colour coded with an icon."""
    rows, kinds = [], []
    for it in items:
        i, n, k = (it + ("sub",))[:3]
        if k in KIND_NAMES and k not in kinds:
            kinds.append(k)
        rows.append(f'<li><a class="k-{k}" href="#{i}">{icon(k)}<span>{e(n)}</span></a></li>')
    key = ""
    if len(kinds) > 1:
        key = '<p class="toc-key">' + "".join(f'<span class="k-{k}">{icon(k)}{KIND_NAMES[k]}</span>' for k in kinds) + "</p>"
    return f'<nav class="toc" aria-label="{e(label)}"><p class="toc-h">{e(label)}</p><ol>{"".join(rows)}</ol>{key}</nav>'

def exam_html(code):
    return questions_html(QUESTIONS.get(code, []))

def questions_html(qs, what="questions in the style of the OCR exam"):
    if not qs:
        return ""
    total = sum(q["marks"] for q in qs)
    out = []
    for n, q in enumerate(qs, 1):
        points = [m for m in q["ms"] if not m.startswith("Example:")]
        examples = [m[len("Example:"):] for m in q["ms"] if m.startswith("Example:")]
        ms = "".join(f"<li>{m}</li>" for m in points)
        ex = "".join(f'<p class="ex-h">Example answer</p>{x}' for x in examples)
        guide = f'<p class="guide">{e(q["guide"])}</p>' if q.get("guide") else ""
        mk = f'{q["marks"]} mark' + ("s" if q["marks"] != 1 else "")
        out.append(f'''<div class="eq"><div class="eq-top"><span class="eq-n">Question {n}</span><span class="eq-m">[{mk}]</span></div>
<div class="eq-q">{q["q"]}</div>
<details class="eq-ms"><summary>Show mark scheme</summary><ul>{ms}</ul>{ex}{guide}</details></div>''')
    return f'''<section class="exam" id="exam-practice"><h2>{icon("exam")}Exam practice</h2>
<p class="muted">{len(qs)} {what if len(qs) != 1 else what.replace("questions", "question", 1)}, {total} mark{"s" if total != 1 else ""} in total. Try each one, then check the mark scheme.</p>
{"".join(out)}</section>'''

def sub_chunk(t, st, show_topic=False):
    """A rounded chunk for one sub topic: summary, overview section links, and its pages."""
    items, group = [], None
    for c in st["concepts"]:
        if "shared" in c:
            t2, st2, c2 = where[c["shared"]]
            items.append(f'''<li class="row shared"><div><a class="ctitle" href="{url(c["shared"])}">{e(c2["title"])}</a>
<p class="needs">Shared page from <a href="{ov_url(st2["code"])}">{e(st2["code"])} {e(st2["name"])}</a></p></div></li>''')
            continue
        if c.get("group") and c["group"] != group:
            group = c["group"]
            items.append(f'<li class="group">{e(group)}</li>')
        k = f'{t["id"]}/{c["slug"]}'
        ready = os.path.exists(os.path.join(PAGES, t["id"], c["slug"] + ".html"))
        ready_chip = '<span class="chip ready">Ready</span>' if ready else ""
        items.append(f'''<li class="row"><div><a class="ctitle" href="{url(k)}">{e(c["title"])}</a>{ready_chip}
{needs_html(c, t["id"], pos[k])}</div></li>''')
    summary = f'<p class="subsum">{e(st.get("summary",""))}</p>' if st.get("summary") else ""
    jumps = "".join(f'<a class="jump k-learn" href="{ov_url(st["code"], sid)}">{e(n)}</a>' for sid, n in OV[st["code"]][1])
    nq = len(QUESTIONS.get(st["code"], []))
    if nq:
        jumps += f'<a class="jump k-exam" href="{ov_url(st["code"], "exam-practice")}">{icon("exam")}Exam practice ({nq})</a>'
    eyebrow = f'<p class="eyebrow">{e(t["code"])} {e(t["name"])} · Paper {t["paper"]}</p>' if show_topic else ""
    return f'''<section class="chunk" id="s{st["code"].replace(".", "-")}">{eyebrow}<h2 class="hi">{badge(SUB_ICON[st["code"]])}<span><span class="code">{e(st["code"])}</span> {e(st["name"])}</span></h2>{summary}
<div class="jumps"><a class="ovlink" href="{ov_url(st["code"])}">Read the overview{svg("arrowright")}</a>{jumps}</div>
<h3 class="rows-h">Pages</h3><ol class="rows">{"".join(items)}</ol></section>'''

def ref(r, topic_id):
    return r if "/" in r else f"{topic_id}/{r}"

def url(key):
    return f"/gcse/{key}/"

# ---- layout -----------------------------------------------------------------
# ---- settings menu (text size, colours, reading options) ---------------------
HEAD_JS = """<script>(function(){var d=document.documentElement,s={};try{s=JSON.parse(localStorage.getItem("mbz-settings")||"{}");if(!s.size&&localStorage.getItem("mbz-big")==="1")s.size="4"}catch(e){}
["size","theme","font","spacing","motion","contrast","tint"].forEach(function(k){if(s[k])d.setAttribute("data-"+k,s[k])});
d.setAttribute("data-mode",s.theme||(window.matchMedia&&matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"));
if(s.font==="easy"){var l=document.createElement("link");l.rel="stylesheet";l.id="easyfont";l.href="https://fonts.googleapis.com/css2?family=Atkinson+Hyperlegible:wght@400;700&display=swap";document.head.appendChild(l)}})()</script>"""

GEAR = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>'

def _seg(name, legend, opts, hint=""):
    items = "".join(f'<label><input type="radio" name="{name}" value="{v}"><span>{lab}</span></label>' for v, lab in opts)
    hint = f'<p class="sethint">{hint}</p>' if hint else ""
    return f'<fieldset class="set"><legend>{legend}</legend><div class="seg">{items}</div>{hint}</fieldset>'

_SIZES = [("1", "Small"), ("", "Normal"), ("3", "Large"), ("4", "Larger"), ("5", "Largest")]
SETTINGS_HTML = (
    f'<div class="settings"><button type="button" class="tool setbtn" id="setbtn" aria-expanded="false" aria-controls="setpanel" title="Settings">{GEAR}<span class="sr">Settings</span></button>'
    '<div class="setpanel" id="setpanel" role="dialog" aria-label="Settings" hidden><form id="setform">'
    + _seg("size", "Text size", [(v, f'<span class="sz sz{i}" aria-hidden="true">A</span><span class="sr">{n}</span>') for i, (v, n) in enumerate(_SIZES, 1)])
    + _seg("theme", "Colours", [("", "Auto"), ("light", "Light"), ("dark", "Dark")], "Auto matches your device.")
    + _seg("tint", "Page tint", [("", "None"), ("cream", "Cream"), ("blue", "Blue"), ("yellow", "Yellow")], "Some people find a tinted page easier to read. Light colours only.")
    + _seg("font", "Font", [("", "Standard"), ("easy", "Easy-read")])
    + _seg("spacing", "Spacing", [("", "Normal"), ("wide", "Wider")])
    + '<fieldset class="set"><legend>More</legend>'
      '<label class="tog"><input type="checkbox" name="contrast" value="high"><span>Higher contrast</span></label>'
      '<label class="tog"><input type="checkbox" name="motion" value="reduce"><span>Reduce motion</span></label></fieldset>'
      '<button type="button" class="resetbtn" id="setreset">Reset all</button></form></div></div>'
)

def crumb_label(n):
    if n == "Home":
        return f'{svg("home")}<span class="sr">Home</span>'
    if n.startswith("GCSE: "):
        return f'GCSE <span class="route">{e(n[6:])}</span>'
    m = re.match(r"(\d\.\d) (.+)$", n)
    if m:  # topic: on a phone only the code shows, to keep the trail short
        return f'{m.group(1)}<span class="cn"> {e(m.group(2))}</span>'
    return e(n)

def crumb_nav(crumbs, trail=None, hidden=False):
    parts = [f'<a href="{u}">{crumb_label(n)}</a>' if u else f'<span aria-current="page">{crumb_label(n)}</span>' for n, u in crumbs]
    attrs = (f' data-trail="{trail}"' if trail else "") + (" hidden" if hidden else "")
    return f'<nav class="crumbs" aria-label="Breadcrumb"{attrs}>' + f'<span class="sep" aria-hidden="true">{svg("chevright")}</span>'.join(parts) + "</nav>"

def page(title, body, crumbs=(), desc="", theme_crumbs=None, trail=None, nav=None):
    """crumbs: the OCR spec trail. theme_crumbs: the same page reached by theme
    (site.js shows whichever trail the student used). trail: set this trail on visit."""
    crumb_html = ""
    if crumbs:
        parent = [u for n, u in crumbs if u][-1]
        back = f'<a class="backbtn" href="{parent}">{svg("arrowleft")}<span>Back</span></a>'
        navs = crumb_nav(crumbs, "spec" if theme_crumbs else None)
        if theme_crumbs:
            navs += crumb_nav(theme_crumbs, "theme", hidden=True)
        crumb_html = f'<div class="locbar">{back}<div class="trail">{navs}</div></div>'
    body_attr = f' data-trail="{trail}"' if trail else ""
    if nav is None:
        nav = "gcse" if any(n.startswith("GCSE") for n, u in crumbs) else ""
    def navlink(key, href, label):
        cur = ' aria-current="page"' if nav == key else ""
        return f'<a href="{href}"{cur}>{label}</a>'
    mainnav = navlink("home", "/", "Home") + navlink("gcse", "/gcse/", "GCSE")
    scur = ' aria-current="page"' if nav == "search" else ""
    search_btn = f'<a class="tool searchtool" href="/search/"{scur}>{svg("search")}<span class="lbl">Search topics</span></a>'
    return f"""<!doctype html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{e(title)} · MadeByZack</title>
<meta name="description" content="{e(desc or 'Computer Science for OCR GCSE (J277).')}">
<link rel="icon" href="/assets/images/icon.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Lexend:wght@300;400;500;600&family=JetBrains+Mono:wght@500&display=swap">
<link rel="stylesheet" href="/assets/site.css?v={BUILD}">
{HEAD_JS}
</head>
<body{body_attr}>
<div class="progress" aria-hidden="true"><span id="progress"></span></div>
<a class="skip" href="#main">Skip to content</a>
<header class="top"><div class="inner topbar">
  <a class="brand" href="/"><img src="/assets/images/icon.png" alt="" width="32" height="32"><span>MadeByZack</span></a>
  <nav class="mainnav" aria-label="Main">{mainnav}</nav>
  <div class="tools">{search_btn}{SETTINGS_HTML}</div>
</div></header>
<main id="main" class="inner">
{crumb_html}
{body}
</main>
<footer class="inner foot"><nav aria-label="Footer"><a href="/">Home</a><a href="/gcse/">GCSE</a><a href="/search/">Search</a></nav><p>Made by Zack for OCR GCSE Computer Science (J277).</p></footer>
<script src="/assets/site.js?v={BUILD}" data-build="{BUILD}"></script>
</body>
</html>
"""

def chips(acts):
    return "".join(f'<span class="chip">{e(ACTS[a][0])}</span>' for a in acts)

# Zack dislikes the → character (it can show as an emoji): use the matching line icon instead.
ARROW = svg("arrowright").replace('class="ico" viewBox="0 0 24 24" aria-hidden="true"', 'class="ico arr" viewBox="0 0 24 24" role="img" aria-label="to"')

def no_arrow_chars(text):
    if "\u2192" not in text:
        return text
    text = re.sub(r"<title>.*?</title>", lambda m: m.group(0).replace("\u2192", "to"), text, flags=re.S)
    return re.sub(r"<[^>]*>|[^<]+", lambda m: m.group(0).replace("\u2192", "to") if m.group(0)[0] == "<" else m.group(0).replace("\u2192", ARROW), text)

def write(path, text):
    full = os.path.join(OUT, path.strip("/"), "index.html") if not path.endswith(".html") else os.path.join(OUT, path.strip("/"))
    os.makedirs(os.path.dirname(full), exist_ok=True)
    with open(full, "w", encoding="utf-8") as f:
        f.write(no_arrow_chars(render_icons(text)))

def needs_html(c, topic_id, here):
    if not c["needs"]:
        return ""
    items = []
    for r in c["needs"]:
        k = ref(r, topic_id)
        t2, st2, c2 = where[k]
        later = ' <span class="later">from ' + e(st2["code"]) + "</span>" if pos[k] > here else ""
        items.append(f'<a href="{url(k)}">{e(c2["title"])}</a>{later}')
    return '<p class="needs"><span>Before this:</span> ' + ", ".join(items) + "</p>"

# ---- pages ------------------------------------------------------------------
def search_form(value=""):
    return f'''<form class="searchform" action="/search/" role="search">
<input type="search" name="q" value="{e(value)}" placeholder="Search, e.g. binary, RAM or SQL" aria-label="Search the site" autocomplete="off">
<button type="submit" class="btn">Search</button></form>'''

def strip(h):
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", h or "")).replace("\u2192", " to ")).strip()

def ov_sections(code):
    """[(section id, heading, plain text)] for an overview, used by search."""
    text, secs = OV[code]
    out = []
    spec = re.search(r'<div class="spec" id="spec">(.*?)</div>\s*</div>', text, re.S)
    if spec:
        out.append(["spec", "What you need to know", strip(spec.group(1))[:600]])
    parts = re.split(r'<section class="ov" id="([^"]+)">', text)
    names = dict(secs)
    for i in range(1, len(parts), 2):
        body = re.sub(r"<h2[^>]*>.*?</h2>", " ", parts[i + 1], count=1, flags=re.S)
        out.append([parts[i], names.get(parts[i], ""), strip(body)])
    return out

def qtext(qs):
    return " ".join(strip(q["q"]) for q in qs)

def build_search():
    """search.json: one entry per theme, topic, overview and page.
    y type · t title · c where it sits · u link · n spec code · w key words · d key word meanings
    · s overview sections [id, heading, text] · b main text · q exam question wording."""
    idx = []
    for th in THEMES:
        idx.append({"y": "Theme", "t": th["name"], "c": f'{len(th["subtopics"])} sub topics', "u": f'/gcse/themes/{th["id"]}/',
                    "n": "", "b": th["blurb"]})
    for t in DATA["topics"]:
        idx.append({"y": "Topic", "t": t["name"], "c": f'Paper {t["paper"]}', "u": f'/gcse/{t["id"]}/', "n": t["code"],
                    "b": " ".join(st["name"] for st in t["subtopics"])})
    for t, st in SUBS:
        idx.append({"y": "Overview", "t": st["name"], "c": f'{t["code"]} {t["name"]}', "u": f'/gcse/{t["id"]}/{st["code"]}/',
                    "n": st["code"], "b": st.get("summary", ""), "s": ov_sections(st["code"]), "q": qtext(QUESTIONS.get(st["code"], []))})
    for k in order:
        t, st, c = where[k]
        d = CONCEPTS.get(k, {})
        idx.append({"y": "Page", "t": c["title"], "c": st["name"], "u": url(k), "n": st["code"],
                    "w": [a for a, b in d.get("k", [])], "d": " ".join(b for a, b in d.get("k", [])),
                    "b": strip(" ".join(d.get("p", [])) + " " + d.get("x", "")), "q": qtext(d.get("q", []))})
    with open(os.path.join(OUT, "assets", "search.json"), "w", encoding="utf-8") as f:
        json.dump(idx, f, ensure_ascii=False, separators=(",", ":"))
    tries = "".join(f'<a class="trychip" href="/search/?q={e(w)}">{e(w)}</a>' for w in ["binary", "RAM", "wifi", "phishing", "bubble sort", "SQL", "1.2.4"])
    body = f"""<h1>Search</h1>
{search_form()}
<p class="muted small" id="search-status" aria-live="polite">Type a word to find pages, overviews and topics.</p>
<div class="tries" id="search-tries"><span class="muted small">Try:</span>{tries}</div>
<ol class="results" id="search-results"></ol>"""
    write("/search/", page("Search", body, [("Home", "/"), ("Search", None)], nav="search"))

def build_home():
    n_over = len(SUBS)
    n_pages = len(order)
    n_q = sum(len(v) for v in QUESTIONS.values()) + sum(len(c.get("q", [])) for c in CONCEPTS.values())
    tiles = "".join(f'''<li><a class="tile" href="/gcse/themes/{th["id"]}/">{badge(THEME_ICON[th["name"]])}<span class="tt">{e(th["name"])}</span>
<span class="tc">{len(th["subtopics"])} sub topic{"s" if len(th["subtopics"]) != 1 else ""}</span></a></li>''' for th in THEMES)
    steps = [("book", "Read the overview", "Each sub topic starts with a short overview of the big picture."),
             ("list", "Learn the small pages", "Then work through the short pages, one idea at a time."),
             ("pen", "Try the exam questions", "Every overview and page ends with exam style questions and answers.")]
    how = "".join(f'<li>{badge(i)}<div><b>{e(h)}</b><span>{e(t)}</span></div></li>' for i, h, t in steps)
    body = f"""
<section class="hero">
  <h1>Computer Science, one idea at a time</h1>
  <p class="lede">Short pages, clear pictures and exam practice for OCR GCSE Computer Science.</p>
  {search_form()}
</section>
<div id="carryon" hidden></div>
<section class="homesec">
  <h2>Courses</h2>
  <div class="courses">
    <a class="course go" href="/gcse/">{badge("cpu", "lg")}
      <span class="cbody"><span class="eyebrow">KS4 · OCR J277</span><span class="cardtitle">GCSE Computer Science</span>
      <span class="stats"><span><b>{n_over}</b> overviews</span><span><b>{n_pages}</b> short pages</span><span><b>{n_q}</b> exam questions</span></span></span>
      <span class="gobtn">Start GCSE</span></a>
    <div class="course soon">{badge("book", "lg")}<span class="cbody"><span class="eyebrow">KS3 · Years 7 to 9</span><span class="cardtitle">Key Stage 3</span><span class="muted">Coming later.</span></span></div>
  </div>
</section>
<section class="homesec">
  <h2>Browse GCSE by theme</h2>
  <ul class="tiles">{tiles}</ul>
  <p class="specnote"><a href="/gcse/#spec">Or browse by the OCR specification</a></p>
</section>
<section class="homesec">
  <h2>How to use this site</h2>
  <ol class="how">{how}</ol>
  <p class="hometip">{GEAR} Text too small, or the colours hard to read? Use the settings button at the top of every page.</p>
</section>"""
    write("/", page("Home", body, nav="home"))

def sub_box(t, st):
    """A clickable box for one sub topic, used in both GCSE views."""
    return (f'<li><a class="subbox" href="/gcse/{t["id"]}/{st["code"]}/">'
            f'{badge(SUB_ICON[st["code"]], "sm")}<span class="code">{e(st["code"])}</span><span class="sbname">{e(st["name"])}</span></a></li>')

def build_course():
    parts = []
    for p, pname in DATA["course"]["papers"].items():
        rows = []
        for t in DATA["topics"]:
            if str(t["paper"]) != p:
                continue
            n = sum(1 for st in t["subtopics"] for c in st["concepts"] if "slug" in c)
            subs = "".join(sub_box(t, st) for st in t["subtopics"])
            rows.append(f'''<li><a class="topic" href="/gcse/{t["id"]}/">{badge(TOPIC_ICON[t["code"]])}<span class="code big">{e(t["code"])}</span>
<span class="tname">{e(t["name"])}</span><span class="muted small">{n} pages</span></a>
<ul class="subgrid">{subs}</ul></li>''')
        parts.append(f'<section class="paper"><h2><span class="eyebrow">Paper {p}</span>{e(pname)}</h2><ol class="topics">{"".join(rows)}</ol></section>')
    cards = "".join(f'''<li><a class="topic" href="/gcse/themes/{th["id"]}/">{badge(THEME_ICON[th["name"]])}<span class="tname">{e(th["name"])}</span>
<span class="muted small">{len(th["subtopics"])} sub topic{"s" if len(th["subtopics"]) != 1 else ""}</span></a><p class="tblurb">{e(th["blurb"])}</p>
<ul class="subgrid">{"".join(sub_box(*SUBT[c]) for c in th["subtopics"])}</ul></li>''' for th in THEMES)
    body = f"""<h1>GCSE Computer Science</h1>
<p class="lede">OCR J277. Pick how you want to browse: by theme, or by the OCR specification layout. Both lead to the same pages.</p>
{search_form()}
<div class="viewswitch" role="group" aria-label="Browse by">
  <button type="button" data-view="themes" aria-pressed="true">By theme</button>
  <button type="button" data-view="spec" aria-pressed="false">OCR specification</button>
</div>
<section class="view" id="view-themes"><h2 class="sr">By theme</h2><ol class="topics">{cards}</ol></section>
<section class="view" id="view-spec"><h2 class="sr">OCR specification</h2>{''.join(parts)}</section>"""
    write("/gcse/", page("GCSE Computer Science", body, [("Home", "/"), ("GCSE", None)]))

def build_theme(i, th):
    blocks = [sub_chunk(SUBT[c][0], SUBT[c][1], show_topic=True) for c in th["subtopics"]]
    nav = toc([(f's{c.replace(".", "-")}', f'{c} {SUBT[c][1]["name"]}') for c in th["subtopics"]], "Sub topics")
    prev = THEMES[i - 1] if i > 0 else None
    nxt = THEMES[i + 1] if i + 1 < len(THEMES) else None
    pager = '<nav class="pager">'
    pager += f'<a class="prev" href="/gcse/themes/{prev["id"]}/"><span class="muted small">Previous theme</span>{e(prev["name"])}</a>' if prev else "<span></span>"
    pager += f'<a class="next" href="/gcse/themes/{nxt["id"]}/"><span class="muted small">Next theme</span>{e(nxt["name"])}</a>' if nxt else "<span></span>"
    pager += "</nav>"
    body = f"""<p class="eyebrow">Theme {i + 1} of {len(THEMES)}</p>
<h1>{e(th["name"])}</h1>
<p class="lede">{e(th["blurb"])}</p>
{nav}
<div class="chunks">{''.join(blocks)}</div>
{pager}"""
    write(f'/gcse/themes/{th["id"]}/', page(th["name"], body, [("Home", "/"), ("GCSE: by theme", "/gcse/#themes"), (th["name"], None)], trail="theme"))

def build_topic(t):
    blocks = [sub_chunk(t, st) for st in t["subtopics"]]
    nav = toc([(f's{st["code"].replace(".", "-")}', f'{st["code"]} {st["name"]}') for st in t["subtopics"]], "Sub topics")
    body = f"""<h1><span class="code big">{e(t["code"])}</span> {e(t["name"])}</h1>
<p class="lede">Paper {t["paper"]}. Start with each overview, then the small pages below it. "Before this" shows what helps to know first.</p>
{nav}
<div class="chunks">{''.join(blocks)}</div>"""
    write(f'/gcse/{t["id"]}/', page(t["name"], body, [("Home", "/"), ("GCSE: OCR spec", "/gcse/#spec"), (f'{t["code"]} {t["name"]}', None)], trail="spec"))

def build_subtopic(i, t, st):
    content, secs = OV[st["code"]]
    items = []
    for c in st["concepts"]:
        k = c["shared"] if "shared" in c else f'{t["id"]}/{c["slug"]}'
        items.append(f'<li class="row"><div><a class="ctitle" href="{url(k)}">{e(where[k][2]["title"])}</a></div></li>')
    prev = SUBS[i - 1] if i > 0 else None
    nxt = SUBS[i + 1] if i + 1 < len(SUBS) else None
    def link(x, cls, label):
        if not x: return "<span></span>"
        return f'<a class="{cls}" href="/gcse/{x[0]["id"]}/{x[1]["code"]}/"><span class="muted small">{label}</span>{e(x[1]["code"])} {e(x[1]["name"])}</a>'
    th = THEME_OF.get(st["code"])
    theme = f' · Theme: <a href="/gcse/themes/{th["id"]}/">{e(th["name"])}</a>' if th else ""
    items_toc = [("spec", "What you need to know", "spec")] + [(i, n, "learn") for i, n in secs]
    if QUESTIONS.get(st["code"]):
        items_toc.append(("exam-practice", "Exam practice", "exam"))
    items_toc.append(("pages", f"Pages in {st['code']}", "pages"))
    body = f"""<p class="eyebrow">{e(t["code"])} {e(t["name"])} · Paper {t["paper"]}{theme}</p>
<div class="h1i">{badge(SUB_ICON[st["code"]], "lg")}<h1><span class="code big">{e(st["code"])}</span> {e(st["name"])}</h1></div>
{toc(items_toc)}
<div class="overview">{content}
{exam_html(st["code"])}
<section class="chunk" id="pages"><h2 class="hi">{badge("list")}<span>Pages in {e(st["code"])}</span></h2><ol class="rows">{"".join(items)}</ol></section></div>
<nav class="pager">{link(prev, "prev", "Previous")}{link(nxt, "next", "Next")}</nav>"""
    tail = [(st["code"], None)]
    write(f'/gcse/{t["id"]}/{st["code"]}/', page(f'{st["code"]} {st["name"]}', body,
          [("Home", "/"), ("GCSE: OCR spec", "/gcse/#spec"), (f'{t["code"]} {t["name"]}', f'/gcse/{t["id"]}/')] + tail,
          theme_crumbs=[("Home", "/"), ("GCSE: by theme", "/gcse/#themes"), (th["name"], f'/gcse/themes/{th["id"]}/')] + tail if th else None))

def build_concept(i, key):
    t, st, c = where[key]
    custom = os.path.join(PAGES, t["id"], c["slug"] + ".html")
    prev_k = order[i - 1] if i > 0 else None
    next_k = order[i + 1] if i + 1 < len(order) else None
    ov_href, ov_label = ov_target(st, c)
    pre = ""
    if c["needs"]:
        links = "".join(f'<li><a href="{url(ref(r, t["id"]))}">{e(where[ref(r, t["id"])][2]["title"])}</a></li>' for r in c["needs"])
        pre = f'<aside class="before"><h2>Before this page</h2><ul>{links}</ul></aside>'
    data = CONCEPTS.get(key)
    nav_items = []
    if os.path.exists(custom):
        content = f'<div id="learn">{open(custom, encoding="utf-8").read()}</div>'
        nav_items.append(("learn", "Learn and try", "learn"))
    elif data:
        # "vp": a visual version of the key points (the "p" list stays for search).
        # "try": an interactive to play with. "check": a quick self-check.
        points = data.get("vp") or '<ul class="keypoints">' + "".join(f"<li>{p}</li>" for p in data["p"]) + "</ul>"
        content = f'''<section class="ov" id="learn"><h2 class="hi">{badge("bulb")}<span>Key points</span></h2>{points}{data.get("x", "")}</section>'''
        nav_items.append(("learn", "Key points", "learn"))
        if data.get("try"):
            content += f'<section class="ov" id="try-it"><h2 class="hi">{badge("play")}<span>Try it</span></h2>{data["try"]}</section>'
            nav_items.append(("try-it", "Try it", "try"))
        if data.get("check"):
            content += f'<section class="ov" id="quick-check"><h2 class="hi">{badge("checkcircle")}<span>Quick check</span></h2>{data["check"]}</section>'
            nav_items.append(("quick-check", "Quick check", "quiz"))
    else:
        note = f'<p>{e(c["note"])}.</p>' if c["note"] else ""
        content = f"""<section class="step soon"><h2>This page is being written</h2>{note}
<p>For now, the <a href="{ov_href}">{e(ov_label)}</a> section covers this.</p></section>"""
    if data and data.get("k"):
        terms = "".join(f"<div><dt>{e(a)}</dt><dd>{b}</dd></div>" for a, b in data["k"])
        content += f'<section class="ov kw" id="key-words"><h2 class="hi">{badge("book")}<span>Key words</span></h2><dl>{terms}</dl></section>'
        nav_items.append(("key-words", "Key words", "learn"))
    if data and data.get("q"):
        content += questions_html(data["q"], "exam-style questions on this page")
        nav_items.append(("exam-practice", "Exam practice", "exam"))
    page_toc = toc(nav_items) if len(nav_items) > 1 else ""
    nav = '<nav class="pager">'
    nav += f'<a class="prev" href="{url(prev_k)}"><span class="muted small">Previous</span>{e(where[prev_k][2]["title"])}</a>' if prev_k else "<span></span>"
    nav += f'<a class="next" href="{url(next_k)}"><span class="muted small">Next</span>{e(where[next_k][2]["title"])}</a>' if next_k else "<span></span>"
    nav += "</nav>"
    body = f"""<p class="eyebrow">{e(st["code"])} {e(st["name"])}</p>
<h1>{e(c["title"])}</h1>
<a class="ovlink" href="{ov_href}">Read about this in the {e(ov_label)}{svg("arrowright")}</a>
{pre}
{page_toc}
<div class="overview">{content}</div>
{nav}"""
    th = THEME_OF.get(st["code"])
    tail = [(st["code"], f'/gcse/{t["id"]}/{st["code"]}/'), (c["title"], None)]
    write(url(key), page(c["title"], body, [("Home", "/"), ("GCSE: OCR spec", "/gcse/#spec"), (f'{t["code"]} {t["name"]}', f'/gcse/{t["id"]}/')] + tail,
          theme_crumbs=[("Home", "/"), ("GCSE: by theme", "/gcse/#themes"), (th["name"], f'/gcse/themes/{th["id"]}/')] + tail if th else None))

def main():
    if os.path.exists(OUT):
        shutil.rmtree(OUT)
    os.makedirs(OUT)
    shutil.copytree(os.path.join(ROOT, "assets"), os.path.join(OUT, "assets"))
    shutil.copy(os.path.join(ROOT, "CNAME"), OUT)
    open(os.path.join(OUT, ".nojekyll"), "w").close()
    build_home()
    build_course()
    for t in DATA["topics"]:
        build_topic(t)
    for i, th in enumerate(THEMES):
        build_theme(i, th)
    for i, (t, st) in enumerate(SUBS):
        build_subtopic(i, t, st)
    for i, k in enumerate(order):
        build_concept(i, k)
    build_search()
    write("404.html", page("Page not found", '<h1>Page not found</h1><p class="lede">That page does not exist. Try the <a href="/gcse/">GCSE topics</a>.</p>'))
    print(f"Built {len(order)} concept pages into _site/")

if __name__ == "__main__":
    main()
