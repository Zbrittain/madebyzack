"""Builds the MadeByZack website into the _site folder.

Run:  python3 build.py
All topic structure comes from content/gcse.json. Hand-written concept
content lives in content/pages/<topic>/<concept>.html (optional).
"""
import html, json, os, re, shutil

ROOT = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(ROOT, "_site")
DATA = json.load(open(os.path.join(ROOT, "content", "gcse.json"), encoding="utf-8"))
PAGES = os.path.join(ROOT, "content", "pages")
ACTS = DATA["activities"]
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
        sid = slugify(m.group(1))
        secs.append((sid, html.unescape(m.group(1))))
        return f'<section class="ov" id="{sid}"><h2>{m.group(1)}</h2>'
    text = re.sub(r'<section class="ov"><h2>([^<]*)</h2>', add_id, text)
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

def toc(items, label="On this page"):
    links = "".join(f'<li><a href="#{i}">{e(n)}</a></li>' for i, n in items)
    return f'<nav class="toc" aria-label="{e(label)}"><p class="toc-h">{e(label)}</p><ol>{links}</ol></nav>'

def ref(r, topic_id):
    return r if "/" in r else f"{topic_id}/{r}"

def url(key):
    return f"/gcse/{key}/"

# ---- layout -----------------------------------------------------------------
def page(title, body, crumbs=(), desc=""):
    crumb_html = ""
    if crumbs:
        parts = [f'<a href="{u}">{e(n)}</a>' if u else f'<span aria-current="page">{e(n)}</span>' for n, u in crumbs]
        crumb_html = '<nav class="crumbs" aria-label="Breadcrumb">' + '<span aria-hidden="true">›</span>'.join(parts) + "</nav>"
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
<link rel="stylesheet" href="/assets/site.css">
<script>try{{if(localStorage.getItem("mbz-big")==="1")document.documentElement.classList.add("big")}}catch(e){{}}</script>
</head>
<body>
<div class="progress" aria-hidden="true"><span id="progress"></span></div>
<a class="skip" href="#main">Skip to content</a>
<header class="top"><div class="inner">
  <a class="brand" href="/"><img src="/assets/images/icon.png" alt="" width="32" height="32"><span>MadeByZack</span></a>
  <nav class="mainnav"><a href="/gcse/">GCSE</a></nav>
  <button type="button" class="bigbtn" id="bigbtn" aria-pressed="false">Bigger text</button>
</div></header>
<main id="main" class="inner">
{crumb_html}
{body}
</main>
<footer class="inner foot">Made by Zack for OCR GCSE Computer Science (J277).</footer>
<script src="/assets/site.js"></script>
</body>
</html>
"""

def chips(acts):
    return "".join(f'<span class="chip">{e(ACTS[a][0])}</span>' for a in acts)

def write(path, text):
    full = os.path.join(OUT, path.strip("/"), "index.html") if not path.endswith(".html") else os.path.join(OUT, path.strip("/"))
    os.makedirs(os.path.dirname(full), exist_ok=True)
    with open(full, "w", encoding="utf-8") as f:
        f.write(text)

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
def build_home():
    body = """
<section class="hero">
  <h1>Computer Science, one idea at a time</h1>
  <p class="lede">Short pages, things to try, and quick checks. Pick your course to start.</p>
</section>
<div class="cards">
  <a class="card go" href="/gcse/"><span class="eyebrow">KS4 · OCR J277</span><span class="cardtitle">GCSE Computer Science</span><span class="muted">Every part of the specification, broken into small steps.</span></a>
  <div class="card soon"><span class="eyebrow">KS3 · Years 7 to 9</span><span class="cardtitle">Key Stage 3</span><span class="muted">Coming later.</span></div>
</div>"""
    write("/", page("Home", body))

def build_course():
    parts = []
    for p, pname in DATA["course"]["papers"].items():
        rows = []
        for t in DATA["topics"]:
            if str(t["paper"]) != p:
                continue
            n = sum(1 for st in t["subtopics"] for c in st["concepts"] if "slug" in c)
            subs = "".join(f'<li><a href="/gcse/{t["id"]}/{st["code"]}/"><span class="code">{e(st["code"])}</span> {e(st["name"])}</a></li>' for st in t["subtopics"])
            rows.append(f'''<li><a class="topic" href="/gcse/{t["id"]}/"><span class="code big">{e(t["code"])}</span>
<span class="tname">{e(t["name"])}</span><span class="muted small">{n} pages</span></a>
<ul class="subs">{subs}</ul></li>''')
        parts.append(f'<section class="paper"><h2><span class="eyebrow">Paper {p}</span>{e(pname)}</h2><ol class="topics">{"".join(rows)}</ol></section>')
    body = f"""<h1>GCSE Computer Science</h1>
<p class="lede">OCR J277. Each topic follows the specification's own numbering, split into small pages.</p>
{''.join(parts)}"""
    write("/gcse/", page("GCSE Computer Science", body, [("Home", "/"), ("GCSE", None)]))

def build_topic(t):
    blocks = []
    for st in t["subtopics"]:
        items, group = [], None
        for c in st["concepts"]:
            if "shared" in c:
                t2, st2, c2 = where[c["shared"]]
                items.append(f'''<li class="row shared"><div><a class="ctitle" href="{url(c["shared"])}">{e(c2["title"])}</a>
<p class="needs">Shared page from <a href="/gcse/{t2["id"]}/">{e(st2["code"])} {e(st2["name"])}</a></p></div></li>''')
                continue
            if c.get("group") and c["group"] != group:
                group = c["group"]
                items.append(f'<li class="group">{e(group)}</li>')
            k = f'{t["id"]}/{c["slug"]}'
            ready = os.path.exists(os.path.join(PAGES, t["id"], c["slug"] + ".html"))
            badge = '<span class="chip ready">Ready</span>' if ready else ""
            items.append(f'''<li class="row"><div><a class="ctitle" href="{url(k)}">{e(c["title"])}</a>{badge}
{needs_html(c, t["id"], pos[k])}</div></li>''')
        summary = f'<p class="subsum">{e(st.get("summary",""))}</p>' if st.get("summary") else ""
        secs = OV[st["code"]][1]
        jumps = "".join(f'<a class="jump" href="{ov_url(st["code"], sid)}">{e(n)}</a>' for sid, n in secs)
        blocks.append(f'''<section class="chunk" id="s{st["code"].replace(".", "-")}"><h2><span class="code">{e(st["code"])}</span> {e(st["name"])}</h2>{summary}
<div class="jumps"><a class="ovlink" href="{ov_url(st["code"])}">Read the overview<span aria-hidden="true"> →</span></a>{jumps}</div>
<h3 class="rows-h">Pages</h3><ol class="rows">{"".join(items)}</ol></section>''')
    nav = toc([(f's{st["code"].replace(".", "-")}', f'{st["code"]} {st["name"]}') for st in t["subtopics"]], "Sub topics")
    body = f"""<h1><span class="code big">{e(t["code"])}</span> {e(t["name"])}</h1>
<p class="lede">Paper {t["paper"]}. Start with each overview, then the small pages below it. "Before this" shows what helps to know first.</p>
{nav}
<div class="chunks">{''.join(blocks)}</div>"""
    write(f'/gcse/{t["id"]}/', page(t["name"], body, [("Home", "/"), ("GCSE", "/gcse/"), (f'{t["code"]} {t["name"]}', None)]))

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
    body = f"""<p class="eyebrow">{e(t["code"])} {e(t["name"])} · Paper {t["paper"]}</p>
<h1><span class="code big">{e(st["code"])}</span> {e(st["name"])}</h1>
{toc([("spec", "What you need to know")] + secs + [("pages", f"Pages in {st['code']}")])}
<div class="overview">{content}
<section class="chunk" id="pages"><h2>Pages in {e(st["code"])}</h2><ol class="rows">{"".join(items)}</ol></section></div>
<nav class="pager">{link(prev, "prev", "Previous")}{link(nxt, "next", "Next")}</nav>"""
    write(f'/gcse/{t["id"]}/{st["code"]}/', page(f'{st["code"]} {st["name"]}', body,
          [("Home", "/"), ("GCSE", "/gcse/"), (f'{t["code"]} {t["name"]}', f'/gcse/{t["id"]}/'), (st["code"], None)]))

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
    if os.path.exists(custom):
        content = open(custom, encoding="utf-8").read()
    else:
        note = f'<p>{e(c["note"])}.</p>' if c["note"] else ""
        content = f"""<section class="step soon"><h2>This page is being written</h2>{note}
<p>For now, the <a href="{ov_href}">{e(ov_label)}</a> section covers this.</p></section>"""
    nav = '<nav class="pager">'
    nav += f'<a class="prev" href="{url(prev_k)}"><span class="muted small">Previous</span>{e(where[prev_k][2]["title"])}</a>' if prev_k else "<span></span>"
    nav += f'<a class="next" href="{url(next_k)}"><span class="muted small">Next</span>{e(where[next_k][2]["title"])}</a>' if next_k else "<span></span>"
    nav += "</nav>"
    body = f"""<p class="eyebrow">{e(st["code"])} {e(st["name"])}</p>
<h1>{e(c["title"])}</h1>
<a class="ovlink" href="{ov_href}">Read about this in the {e(ov_label)}<span aria-hidden="true"> →</span></a>
{pre}
{content}
{nav}"""
    write(url(key), page(c["title"], body, [("Home", "/"), ("GCSE", "/gcse/"), (f'{t["code"]} {t["name"]}', f'/gcse/{t["id"]}/'), (st["code"], f'/gcse/{t["id"]}/{st["code"]}/'), (c["title"], None)]))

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
    for i, (t, st) in enumerate(SUBS):
        build_subtopic(i, t, st)
    for i, k in enumerate(order):
        build_concept(i, k)
    write("404.html", page("Page not found", '<h1>Page not found</h1><p class="lede">That page does not exist. Try the <a href="/gcse/">GCSE topics</a>.</p>'))
    print(f"Built {len(order)} concept pages into _site/")

if __name__ == "__main__":
    main()
