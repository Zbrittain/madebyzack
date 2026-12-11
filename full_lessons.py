"""Full lessons (2026-12-11, Zack): ready-to-teach lessons, one JSON file each in content/lessons/full/<sub>-<n>.json.
Lesson shape (Zack's): Fast Four starter, what we are learning, 3 key words (one focus word), then explain + Try it
+ task, up to 6 times to fill a 50 minute lesson (each task has Bronze, Silver and Gold questions with a hint and a model answer), exit ticket, Play.
From each file the build makes:
  /teach/lessons/<sub>/<n>/                 the lesson page (Present full screen via assets/lesson.js, tasks via fullesson.js)
  .../<sub>-<n>-slides.pptx                 teaching slides, teacher notes in the speaker notes, answers after each task
  .../<sub>-<n>-worksheet.pptx              student worksheet (answer boxes to type in; Google Classroom: make a copy each)
  .../<sub>-<n>-worksheet-answers.pptx      the same worksheet with the model answers filled in
The format is written up for Gemini in docs/gemini/lesson-format.md. PowerPoints need python-pptx (pip install
python-pptx); without it the pages still build and the download buttons are left out."""
import glob, hashlib, json, os, re

try:
    from pptx import Presentation
    from pptx.util import Inches, Pt
    from pptx.dml.color import RGBColor
    from pptx.enum.shapes import MSO_SHAPE
    from pptx.enum.text import PP_ALIGN, MSO_ANCHOR
    HAVE_PPTX = True
except ImportError:   # the site still builds, without the downloads
    HAVE_PPTX = False

LEVELS = [("Bronze", "Get going"), ("Silver", "Build up"), ("Gold", "Stretch")]
BLOCKS = {"text", "cards", "compare", "steps"}


def load(root):
    """Every lesson file, checked. A mistake stops the build with a plain message (the file name and what is wrong)."""
    out = []
    for path in sorted(glob.glob(os.path.join(root, "content", "lessons", "full", "*.json"))):
        name = os.path.basename(path)
        raw = open(path, encoding="utf-8").read()
        try:
            L = json.loads(raw)
        except ValueError as ex:
            raise SystemExit(f"Lesson file {name} is not valid JSON: {ex}")

        def need(ok, msg):
            if not ok:
                raise SystemExit(f"Lesson file {name}: {msg}")
        for k in ("sub", "n", "title", "aim", "keywords", "parts", "fastfour"):
            need(k in L, f'missing "{k}"')
        need(len(L["keywords"]) == 3, "needs exactly 3 keywords")
        need(sum(1 for k in L["keywords"] if k.get("focus")) == 1, 'one keyword needs "focus": true')
        need(len(L["fastfour"].get("questions", [])) == 4, "the Fast Four needs 4 questions")
        for q in L["fastfour"]["questions"]:
            need(len(q.get("wrong", [])) == 3, f'Fast Four question "{q.get("q")}" needs 3 wrong answers')
        need(1 <= len(L["parts"]) <= 6, "needs 1 to 6 parts (enough to fill a 50 minute lesson)")
        for i, p in enumerate(L["parts"], 1):
            for b in p.get("explain", []):
                need(b.get("type") in BLOCKS, f'part {i}: explain block type must be one of {sorted(BLOCKS)}')
            need(len(p.get("task", {}).get("levels", [])) == 3, f"part {i}: the task needs 3 levels (Bronze, Silver, Gold)")
            for lv in p["task"]["levels"]:
                for q in lv.get("q", []):
                    need(q.get("q") and q.get("answer"), f"part {i}: every task question needs q and answer")
        need(chr(0x2192) not in raw, "please don't use the arrow character")
        L["slug"] = f'{L["sub"]}-{L["n"]}'
        L["url"] = f'/teach/lessons/{L["sub"]}/{L["n"]}/'
        out.append(L)
    return out


def ff_options(q):
    """The Fast Four options in a fixed shuffled order (the same on the page and in the PowerPoint)."""
    opts = [q["a"]] + list(q["wrong"])
    return sorted(opts, key=lambda o: hashlib.md5((q["q"] + o).encode()).hexdigest())


def strip_tags(s):
    return re.sub(r"<[^>]+>", "", s or "")


def good_bad(point):
    m = re.match(r"(Good|Bad):\s*(.*)", point)
    return (m.group(1).lower(), m.group(2)) if m else ("", point)


# ---------------------------------------------------------------- the lesson page
def build(ctx, lessons):
    e, svg, badge, page, write, sub_url, BUILD = (ctx[k] for k in ("e", "svg", "badge", "page", "write", "sub_url", "BUILD"))
    out_dir = ctx["OUT"]
    for L in lessons:
        sub = L["sub"]
        subname = ctx["subname"](sub)
        files = {}
        if HAVE_PPTX:
            d = os.path.join(out_dir, L["url"].strip("/"))
            os.makedirs(d, exist_ok=True)
            for kind in ("slides", "worksheet", "worksheet-answers"):
                fn = f'{L["slug"]}-{kind}.pptx'
                make_pptx(L, kind, os.path.join(d, fn), subname, sub_url(sub))
                files[kind] = L["url"] + fn

        def tnote(t):
            return f'<div class="fl-tn t-show"><span class="tonly">{svg("key")}Teacher notes</span><p>{t}</p></div>' if t else ""

        S = []
        S.append(f'''<section class="ls-s ls-title fl-cover" data-part="Lesson"><p class="fl-kick">{e(sub)} {e(subname)} &middot; Lesson {L["n"]}</p>
<h2>{e(L["title"])}</h2><p class="muted">{L.get("minutes", 50)} minutes</p></section>''')
        # Fast Four
        ff = L["fastfour"]
        qs = "".join(f'''<li class="fl-ffq"><p><b>{i}.</b> {e(q["q"])}</p><ol class="fl-opts" type="A">{"".join(f'<li{" data-ok" if o == q["a"] else ""}>{e(o)}</li>' for o in ff_options(q))}</ol>
<p class="fl-why" hidden>{svg("checkcircle")}{e(q.get("why", ""))}</p></li>''' for i, q in enumerate(ff["questions"], 1))
        S.append(f'''<section class="ls-s fl-ff" data-part="Starter: Fast Four"><h2>{badge("zap")}Fast Four</h2>
<p class="muted">Four quick questions on last lesson{(" (" + e(ff["from"]) + ")") if ff.get("from") else ""}.</p><ol class="fl-ffl">{qs}</ol>
<div class="fl-btns"><button type="button" class="stepbtn fl-ffans" aria-pressed="false">{svg("checkcircle")}<span>Show answers</span></button>
<a class="stepbtn t-show" href="/teach/fast-four/">{svg("file")}<span>Make it a Google Form</span></a></div>{tnote(L.get("teacher", ""))}</section>''')
        # Aim + success
        lv = "".join(f'<li class="fl-lv{i}"><b>{e(c.split(":", 1)[0])}</b><span>{e(c.split(":", 1)[1].strip() if ":" in c else c)}</span></li>' for i, c in enumerate(L.get("success", []), 1))
        S.append(f'''<section class="ls-s fl-aim" data-part="What we are learning"><h2>{badge("target")}What we are learning</h2>
<p class="fl-big">{e(L["aim"])}</p>{f'<ul class="fl-succ">{lv}</ul>' if lv else ""}</section>''')
        # Key words
        kw = []
        for k in L["keywords"]:
            if k.get("focus"):
                kw.append(f'''<div class="fl-kw fl-focus"><span class="fl-ftag">Focus word</span><h3>{badge(k.get("icon", "bulb"))}{e(k["word"])}</h3><p>{e(k["def"])}</p>
{f'<p class="fl-eg"><b>Example:</b> {e(k["example"])}</p>' if k.get("example") else ""}{f'<p class="fl-not"><b>Careful:</b> {e(k["not"])}</p>' if k.get("not") else ""}</div>''')
            else:
                kw.append(f'<div class="fl-kw"><h3>{badge(k.get("icon", "bulb"))}{e(k["word"])}</h3><p>{e(k["def"])}</p></div>')
        S.append(f'<section class="ls-s fl-kws" data-part="Key words"><h2>{badge("book")}Key words</h2><div class="fl-kwg">{"".join(kw)}</div></section>')
        # Parts
        for pi, p in enumerate(L["parts"], 1):
            S.append(f'''<section class="ls-s fl-ex" data-part="Part {pi}: {e(p["title"])}"><h2>{badge(p.get("icon", "bulb"))}{e(p["title"])}</h2>
{"".join(block_html(b, e, svg, badge) for b in p.get("explain", []))}{tnote(p.get("teacher", ""))}</section>''')
            t = p.get("try")
            if t and t.get("embed"):
                src = f'{sub_url(sub)}?embed={e(t["embed"])}' + (f'&amp;part={e(t["part"])}' if t.get("part") else "")
                S.append(f'''<section class="ls-s ls-ex fl-try" data-part="Part {pi}: Try it"><p class="ls-exh">{svg("play")}Try it: {e(t.get("label", ""))}</p>
<iframe class="ls-frame" data-e="{e(t["embed"])}" src="{src}" title="{e(t.get("label", "Try it"))}" loading="lazy"></iframe></section>''')
            task = p["task"]
            tabs = "".join(f'<button type="button" class="fl-tab fl-lv{i}" aria-pressed="{"true" if i == 1 else "false"}" data-lv="{i}"><b>{n}</b><span>{s}</span></button>' for i, (n, s) in enumerate(LEVELS, 1))
            pans = []
            qn = 0
            for i, lvl in enumerate(task["levels"], 1):
                items = []
                for q in lvl["q"]:
                    qn += 1
                    items.append(f'''<li class="fl-q"><p>{e(q["q"])}</p><div class="ls-lines" data-n="{int(q.get("lines", 2))}"></div>
<div class="fl-btns">{f'<button type="button" class="stepbtn fl-bh" aria-pressed="false">{svg("bulb")}<span>Hint</span></button>' if q.get("hint") else ""}<button type="button" class="stepbtn fl-ba" aria-pressed="false">{svg("checkcircle")}<span>Model answer</span></button></div>
{f'<p class="fl-hint" hidden>{svg("bulb")}{e(q["hint"])}</p>' if q.get("hint") else ""}<p class="fl-ans" hidden>{svg("checkcircle")}{e(q["answer"])}</p></li>''')
                pans.append(f'<ol class="fl-qs fl-lv{i}" data-lv="{i}"{"" if i == 1 else " hidden"}>{"".join(items)}</ol>')
            S.append(f'''<section class="ls-s fl-task" data-part="Part {pi}: Task"><h2>{badge("pen")}Task {pi}: {e(task.get("title", p["title"]))}</h2>
<div class="fl-tabs" role="group" aria-label="Pick a level">{tabs}</div>{"".join(pans)}</section>''')
        # Exit ticket + play
        ex = L.get("exit", [])
        if ex:
            items = "".join(f'<li><p>{e(q["q"])}</p><p class="fl-ans" hidden>{svg("checkcircle")}{e(q["a"])}</p></li>' for q in ex)
            S.append(f'''<section class="ls-s fl-exit" data-part="Exit ticket"><h2>{badge("checklist")}Exit ticket</h2><ol class="fl-exl">{items}</ol>
<div class="fl-btns"><button type="button" class="stepbtn fl-exans" aria-pressed="false">{svg("checkcircle")}<span>Show answers</span></button></div></section>''')
        if L.get("play"):
            cards = "".join(f'<a class="fl-play" href="{sub_url(sub) if x["href"] == "sub" else e(x["href"])}">{badge(x.get("icon", "play"))}<span><b>{e(x["label"])}</b><span>{e(x.get("text", ""))}</span></span></a>' for x in L["play"])
            S.append(f'<section class="ls-s fl-plays" data-part="Play and revise"><h2>{badge("play")}Play and revise</h2><div class="fl-playg">{cards}</div></section>')

        dl = ""
        if files:
            dl = (f'<a class="stepbtn" href="{files["slides"]}" download>{svg("monitor")}<span>Teaching slides</span></a>'
                  f'<a class="stepbtn" href="{files["worksheet"]}" download>{svg("file")}<span>Student worksheet</span></a>'
                  f'<a class="stepbtn" href="{files["worksheet-answers"]}" download>{svg("checkcircle")}<span>Worksheet answers</span></a>')
        body = f'''<div class="h1i">{badge(L.get("icon", "book"), "lg")}<h1>{e(L["title"])}</h1></div>
<p class="lede">{e(sub)} {e(subname)}, lesson {L["n"]}. Starter, key words, then explain, try it and a task for each part. Every task has three levels, hints and model answers.</p>
<p class="tzone ls-bar fl-bar"><span class="tonly">{svg("key")}Teacher only</span>{dl}</p>
<p class="muted small t-show fl-gs">PowerPoints open in Google Slides too (File, Open, Upload). For Google Classroom, attach the worksheet and pick "Make a copy for each student".</p>
<div class="ls fl" id="ls" data-title="{e(L["title"])}" data-nopptx>
{"".join(S)}
</div>
<script src="/assets/fullesson.js?v={BUILD}" defer></script><script src="/assets/lesson.js?v={BUILD}" defer></script>'''
        write(L["url"], page(L["title"], body, [("Home", "/"), ("Teach", "/teach/"), ("Full lessons", "/teach/lessons/"), (f'{sub} lesson {L["n"]}', None)],
                             nav="teach", main_cls="tcwide", desc=f'Ready-to-teach lesson on {subname}: slides, worksheet, answers and hints.'))
    # the list of every full lesson
    write("/teach/lessons/", page("Full lessons", f'''<div class="h1i">{badge("book", "lg")}<h1>Full lessons</h1></div>
<p class="lede">Ready-to-teach lessons: a Fast Four starter, key words, explanations with live activities, and tasks at three levels with hints and model answers. Each one has teaching slides, a student worksheet and an answer sheet to download.</p>
{cards_html(lessons, e, badge, ctx["subname"])}''', [("Home", "/"), ("Teach", "/teach/"), ("Full lessons", None)], nav="teach", desc="Ready-to-teach GCSE computer science lessons."))


def cards_html(lessons, e, badge, subname):
    if not lessons:
        return '<p class="muted">No full lessons yet.</p>'
    return '<div class="fl-list">' + "".join(
        f'<a class="fl-card" href="{L["url"]}">{badge(L.get("icon", "book"))}<span><span class="fl-code">{e(L["sub"])} &middot; Lesson {L["n"]}</span><b>{e(L["title"])}</b><span class="muted">{e(subname(L["sub"]))}</span></span></a>'
        for L in lessons) + "</div>"


def block_html(b, e, svg, badge):
    t = b["type"]
    if t == "text":
        return f'<p class="fl-text">{b["text"]}</p>'   # may hold <b> tags
    if t == "cards":
        return '<div class="fl-cards">' + "".join(f'<div class="fl-c">{badge(c.get("icon", "bulb"))}<b>{e(c["title"])}</b><span>{e(c.get("text", ""))}</span></div>' for c in b["items"]) + "</div>"
    if t == "steps":
        return '<ol class="fl-steps">' + "".join(f"<li><span>{e(s)}</span></li>" for s in b["items"]) + "</ol>"
    if t == "compare":
        cols = []
        for c in b["cols"]:
            pts = "".join(f'<li class="fl-{k or "pt"}">{e(x)}</li>' for k, x in map(good_bad, c["points"]))
            cols.append(f'<div class="fl-col"><h3>{badge(c.get("icon", "bulb"))}{e(c["title"])}</h3><ul>{pts}</ul></div>')
        return f'<div class="fl-cmp">{"".join(cols)}</div>'
    return ""


# ---------------------------------------------------------------- PowerPoints (python-pptx)
W, H = 13.333, 7.5
C = {"bg": "F5F2F9", "fg": "211A2E", "muted": "5D5470", "accent": "6A3FB0", "soft": "ECE3F8", "white": "FFFFFF",
     "good": "1A7A57", "goodsoft": "DCF2E8", "bad": "B0372F", "badsoft": "FBE4E1", "gold": "7A5600", "goldsoft": "FDF3D4",
     "line": "D9D0E8", "Bronze": "A4501A", "Silver": "56607A", "Gold": "8A6500"}
SOFT = {"Bronze": "FBE6D6", "Silver": "E6EAF2", "Gold": "FDF3D4"}
FONT = "Lexend"


def rgb(h):
    return RGBColor.from_string(h)


def fit_pt(text, w, h, big=28, small=12):
    """A font size that fits the text in a w x h inch box (roughly: Lexend is wide, so ~0.55 em a letter)."""
    n = max(1, len(text))
    for s in range(big, small - 1, -1):
        per_line = max(1, int(w * 72 / (s * 0.55)))
        lines = sum(max(1, -(-len(p) // per_line)) for p in text.split("\n"))
        if lines * s * 1.3 / 72 <= h:
            return s
    return small


def box(slide, x, y, w, h, fill=None, line=None, shape=None, radius=True):
    sh = slide.shapes.add_shape(shape or (MSO_SHAPE.ROUNDED_RECTANGLE if radius else MSO_SHAPE.RECTANGLE), Inches(x), Inches(y), Inches(w), Inches(h))
    if radius and (shape is None):
        sh.adjustments[0] = min(0.5, 0.18 / min(w, h))
    if fill:
        sh.fill.solid(); sh.fill.fore_color.rgb = rgb(fill)
    else:
        sh.fill.background()
    if line:
        sh.line.color.rgb = rgb(line); sh.line.width = Pt(1.5)
    else:
        sh.line.fill.background()
    sh.shadow.inherit = False
    return sh


def text(slide, x, y, w, h, paras, size=None, color="fg", bold=False, align=None, anchor=None, shape=None, big=28, small=12):
    """paras: a string or a list of strings / (string, {bold, color, size}) pairs."""
    if isinstance(paras, str):
        paras = [paras]
    paras = [p if isinstance(p, tuple) else (p, {}) for p in paras]
    if size is None:
        size = fit_pt("\n".join(strip_tags(p) for p, _ in paras), w - 0.2, h - 0.15, big, small)
    tb = shape or slide.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h))
    tf = tb.text_frame
    tf.word_wrap = True
    tf.margin_left = tf.margin_right = Inches(0.1); tf.margin_top = tf.margin_bottom = Inches(0.05)
    if anchor:
        tf.vertical_anchor = anchor
    for i, (p, o) in enumerate(paras):
        para = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
        para.alignment = align or PP_ALIGN.LEFT
        para.space_after = Pt(size * 0.35)
        # **bold** from <b> tags
        for j, bit in enumerate(re.split(r"</?b>", p)):
            if not bit:
                continue
            r = para.add_run(); r.text = bit
            f = r.font; f.name = FONT; f.size = Pt(o.get("size", size)); f.bold = bold or o.get("bold", False) or (j % 2 == 1)
            f.color.rgb = rgb(C.get(o.get("color", color), o.get("color", color)))
    return tb


def new_slide(prs, title, kicker="", notes=""):
    s = prs.slides.add_slide(prs.slide_layouts[6])
    bg = s.background.fill; bg.solid(); bg.fore_color.rgb = rgb(C["bg"])
    box(s, 0, 0, W, 0.12, fill=C["accent"], radius=False)
    if kicker:
        text(s, 0.6, 0.3, 9, 0.4, kicker, size=13, color="muted", bold=True)
    if title:
        text(s, 0.6, 0.62 if kicker else 0.4, W - 1.2, 0.8, title, size=30, bold=True, color="accent")
    text(s, W - 3.6, H - 0.45, 3.2, 0.35, "MadeByZack.co.uk", size=11, color="muted", align=PP_ALIGN.RIGHT)
    if notes:
        s.notes_slide.notes_text_frame.text = strip_tags(notes)
    return s


def blocks_pptx(s, blocks, y0=1.6):
    room = H - 0.7 - y0
    n = len(blocks)
    # the big visual block gets most of the room, a text block a strip
    hs = []
    for b in blocks:
        hs.append(0.9 if b["type"] == "text" else (1.3 if b["type"] == "steps" else None))
    fixed = sum(h for h in hs if h)
    free = max(1.5, room - fixed - 0.15 * (n - 1))
    nfree = sum(1 for h in hs if h is None) or 1
    y = y0
    for b, h in zip(blocks, hs):
        h = h or free / nfree
        t = b["type"]
        if t == "text":
            box(s, 0.6, y, W - 1.2, h, fill=C["goldsoft"])
            text(s, 0.75, y + 0.05, W - 1.5, h - 0.1, b["text"], anchor=MSO_ANCHOR.MIDDLE, big=20, small=12)
        elif t == "cards":
            k = len(b["items"]); gap = 0.2; cw = (W - 1.2 - gap * (k - 1)) / k
            for i, c in enumerate(b["items"]):
                x = 0.6 + i * (cw + gap)
                box(s, x, y, cw, h, fill=C["white"], line=C["line"])
                box(s, x + 0.2, y + 0.2, 0.6, 0.12, fill=C["accent"])
                text(s, x + 0.1, y + 0.4, cw - 0.2, 0.7, c["title"], bold=True, color="accent", big=22, small=13)
                text(s, x + 0.1, y + 1.05, cw - 0.2, h - 1.15, c.get("text", ""), big=18, small=11)
        elif t == "steps":
            k = len(b["items"]); gap = 0.2; cw = (W - 1.2 - gap * (k - 1)) / k
            for i, it in enumerate(b["items"]):
                x = 0.6 + i * (cw + gap)
                box(s, x, y, cw, h, fill=C["soft"])
                c = box(s, x + 0.15, y + h / 2 - 0.3, 0.6, 0.6, fill=C["accent"], shape=MSO_SHAPE.OVAL)
                text(s, 0, 0, 0, 0, str(i + 1), size=18, bold=True, color="white", align=PP_ALIGN.CENTER, anchor=MSO_ANCHOR.MIDDLE, shape=c)
                text(s, x + 0.85, y + 0.05, cw - 0.95, h - 0.1, it, anchor=MSO_ANCHOR.MIDDLE, big=18, small=11)
        elif t == "compare":
            k = len(b["cols"]); gap = 0.3; cw = (W - 1.2 - gap * (k - 1)) / k
            for i, c in enumerate(b["cols"]):
                x = 0.6 + i * (cw + gap)
                box(s, x, y, cw, h, fill=C["white"], line=C["line"])
                text(s, x + 0.15, y + 0.1, cw - 0.3, 0.6, c["title"], size=24, bold=True, color="accent")
                paras = []
                for kind, pt in map(good_bad, c["points"]):
                    mark = {"good": "✓ ", "bad": "✗ "}.get(kind, "• ")
                    paras.append((mark + pt, {"color": {"good": "good", "bad": "bad"}.get(kind, "fg")}))
                text(s, x + 0.15, y + 0.75, cw - 0.3, h - 0.85, paras, big=20, small=11)
        y += h + 0.15


def make_pptx(L, kind, path, subname, sub_link):
    prs = Presentation()
    prs.slide_width, prs.slide_height = Inches(W), Inches(H)
    site = "https://madebyzack.co.uk"
    head = f'{L["sub"]} {subname} · Lesson {L["n"]}'
    ws = kind != "slides"
    ans = kind == "worksheet-answers"

    # Title
    s = new_slide(prs, "", notes=L.get("teacher", ""))
    box(s, 0.6, 1.6, W - 1.2, 3.6, fill=C["soft"])
    text(s, 1, 1.9, W - 2, 0.5, head, size=18, color="muted", bold=True)
    text(s, 1, 2.5, W - 2, 1.5, L["title"], size=44, bold=True, color="accent")
    if ws:
        text(s, 1, 4.1, W - 2, 0.6, "Student worksheet" + (": ANSWERS" if ans else ""), size=22, bold=True)
        nm = box(s, 0.6, 5.5, W - 1.2, 0.9, fill=C["white"], line=C["line"])
        text(s, 0, 0, 0, 0, "Name:", size=20, color="muted", shape=nm, anchor=MSO_ANCHOR.MIDDLE)
    else:
        text(s, 1, 4.1, W - 2, 0.6, f'{L.get("minutes", 50)} minutes', size=20, color="muted")

    def answer_box(s, x, y, w, h, a):
        b = box(s, x, y, w, h, fill=C["goodsoft"] if ans else C["white"], line=C["good"] if ans else C["line"])
        if ans:
            text(s, 0, 0, 0, 0, a, color="good", shape=b, anchor=MSO_ANCHOR.TOP, size=fit_pt(a, w - 0.2, h - 0.1, 18, 10))
        else:
            text(s, 0, 0, 0, 0, "Type your answer here", color="muted", shape=b, anchor=MSO_ANCHOR.TOP, size=12)

    # Fast Four
    ff = L["fastfour"]["questions"]
    if not ws:
        for show in (False, True):
            s = new_slide(prs, "Fast Four" + (": answers" if show else ""), "Starter", L.get("teacher", ""))
            for i, q in enumerate(ff):
                x = 0.6 + (i % 2) * 6.2; y = 1.6 + (i // 2) * 2.7
                box(s, x, y, 5.95, 2.5, fill=C["white"], line=C["line"])
                text(s, x + 0.15, y + 0.1, 5.65, 0.75, f'{i + 1}. {q["q"]}', bold=True, big=18, small=12)
                for j, o in enumerate(ff_options(q)):
                    ok = show and o == q["a"]
                    ob = box(s, x + 0.15 + (j % 2) * 2.85, y + 0.9 + (j // 2) * 0.75, 2.75, 0.65, fill=C["goodsoft"] if ok else C["soft"])
                    text(s, 0, 0, 0, 0, f'{"ABCD"[j]}  {o}', shape=ob, anchor=MSO_ANCHOR.MIDDLE, bold=ok, color="good" if ok else "fg",
                         size=fit_pt(o + "ABC", 2.55, 0.6, 14, 9))
    # Aim
    s = new_slide(prs, "What we are learning", head)
    box(s, 0.6, 1.6, W - 1.2, 1.6, fill=C["soft"])
    text(s, 0.8, 1.7, W - 1.6, 1.4, L["aim"], anchor=MSO_ANCHOR.MIDDLE, big=26, small=16)
    for i, c in enumerate(L.get("success", [])):
        lv, _, rest = c.partition(":")
        y = 3.5 + i * 1.15
        box(s, 0.6, y, W - 1.2, 1.0, fill=SOFT.get(lv.strip(), C["white"]))
        text(s, 0.8, y + 0.1, 1.8, 0.8, lv.strip(), size=20, bold=True, color=C.get(lv.strip(), C["fg"]), anchor=MSO_ANCHOR.MIDDLE)
        text(s, 2.6, y + 0.1, W - 3.4, 0.8, rest.strip() or c, anchor=MSO_ANCHOR.MIDDLE, big=20, small=12)
    # Key words
    s = new_slide(prs, "Key words", head)
    others = [k for k in L["keywords"] if not k.get("focus")]
    focus = next(k for k in L["keywords"] if k.get("focus"))
    for i, k in enumerate(others):
        y = 1.6 + i * 2.6
        box(s, 0.6, y, 4.6, 2.4, fill=C["white"], line=C["line"])
        text(s, 0.75, y + 0.1, 4.3, 0.6, k["word"], size=24, bold=True, color="accent")
        text(s, 0.75, y + 0.75, 4.3, 1.55, k["def"], big=18, small=11)
    box(s, 5.5, 1.6, W - 6.1, 5.0, fill=C["goldsoft"], line="D9AD2B")
    text(s, 5.7, 1.7, 3, 0.4, "FOCUS WORD", size=13, bold=True, color="gold")
    text(s, 5.7, 2.1, W - 6.5, 0.7, focus["word"], size=32, bold=True, color="accent")
    fp = [focus["def"]]
    if focus.get("example"):
        fp.append(("<b>Example:</b> " + focus["example"], {}))
    if focus.get("not"):
        fp.append(("<b>Careful:</b> " + focus["not"], {}))
    if ws:
        fp.append(("Now write it in your own words:", {"bold": True}))
    text(s, 5.7, 2.85, W - 6.5, 2.4 if ws else 3.6, fp, big=20, small=11)
    if ws:
        answer_box(s, 5.7, 5.3, W - 6.5, 1.15, focus["def"])

    # Parts
    for pi, p in enumerate(L["parts"], 1):
        task = p["task"]
        if not ws:
            s = new_slide(prs, p["title"], f"Part {pi}", p.get("teacher", ""))
            blocks_pptx(s, p.get("explain", []))
            t = p.get("try")
            if t and t.get("embed"):
                s = new_slide(prs, "Try it: " + t.get("label", ""), f"Part {pi}", p.get("teacher", ""))
                url = f'{site}{sub_link}#{t["embed"]}'
                b = box(s, 0.6, 1.8, W - 1.2, 3.2, fill=C["soft"])
                text(s, 0, 0, 0, 0, ["Open the live activity on MadeByZack.co.uk", (url, {"color": "accent", "size": 18})], size=26, bold=False,
                     align=PP_ALIGN.CENTER, anchor=MSO_ANCHOR.MIDDLE, shape=b)
                tb = text(s, 0.6, 5.3, W - 1.2, 0.6, "Click here to open it", size=20, bold=True, color="accent", align=PP_ALIGN.CENTER)
                tb.text_frame.paragraphs[0].runs[0].hyperlink.address = url
            # task: all three levels on one slide
            for show in (False, True):
                s = new_slide(prs, f'Task {pi}: {task.get("title", p["title"])}' + (": model answers" if show else ""), f"Part {pi}",
                              p.get("teacher", "") + ("\nHints: " + " | ".join(q["hint"] for lv in task["levels"] for q in lv["q"] if q.get("hint")) if not show else ""))
                cw = (W - 1.2 - 0.4) / 3
                for i, (lvl, (nm, sub)) in enumerate(zip(task["levels"], LEVELS)):
                    x = 0.6 + i * (cw + 0.2)
                    box(s, x, 1.6, cw, 5.1, fill=SOFT[nm])
                    text(s, x + 0.15, 1.65, cw - 0.3, 0.5, f"{nm}: {sub}", size=18, bold=True, color=C[nm])
                    paras = []
                    for q in lvl["q"]:
                        paras.append((q["q"], {"bold": show}))
                        if show:
                            paras.append((q["answer"], {"color": "good"}))
                    text(s, x + 0.15, 2.2, cw - 0.3, 4.4, paras, big=18, small=9)
        else:
            # worksheet: one slide per level, answer boxes under each question
            n = 0
            for lvl, (nm, sub) in zip(task["levels"], LEVELS):
                s = new_slide(prs, f'Task {pi}: {task.get("title", p["title"])}', f"{nm}: {sub}")
                box(s, 0.6, 1.45, 1.6, 0.08, fill=C[nm])
                qs = lvl["q"]
                lines = [max(1, int(q.get("lines", 2))) for q in qs]
                hint_h = 0.55
                room = H - 0.6 - 1.65 - hint_h
                per = room / sum(l + 0.9 for l in lines)
                y = 1.65
                for q, ln in zip(qs, lines):
                    n += 1
                    qh = 0.9 * per
                    text(s, 0.6, y, W - 1.2, qh, q["q"], bold=True, big=20, small=13)
                    answer_box(s, 0.6, y + qh, W - 1.2, ln * per - 0.1, q["answer"])
                    y += (ln + 0.9) * per
                hints = " ".join(q["hint"] for q in qs if q.get("hint"))
                if hints:
                    text(s, 0.6, H - 0.6 - hint_h, W - 4.5, hint_h, [("<b>Stuck?</b> " + hints, {"color": "muted"})], big=13, small=9)
    # Exit ticket
    ex = L.get("exit", [])
    if ex:
        s = new_slide(prs, "Exit ticket", head)
        per = (H - 0.7 - 1.6) / len(ex)
        for i, q in enumerate(ex):
            y = 1.6 + i * per
            text(s, 0.6, y, W - 1.2, 0.55, f'{i + 1}. {q["q"]}', bold=True, big=20, small=12)
            if ws:
                answer_box(s, 0.6, y + 0.6, W - 1.2, per - 0.75, q["a"])
        if not ws:
            s = new_slide(prs, "Exit ticket: answers", head)
            for i, q in enumerate(ex):
                y = 1.6 + i * per
                text(s, 0.6, y, W - 1.2, per - 0.1, [(f'{i + 1}. {q["q"]}', {"bold": True}), (q["a"], {"color": "good"})], big=20, small=12)
    if not ws and L.get("play"):
        s = new_slide(prs, "Play and revise on MadeByZack.co.uk", head)
        for i, x in enumerate(L["play"]):
            y = 1.6 + i * 1.3
            href = site + (sub_link if x["href"] == "sub" else x["href"])
            b = box(s, 0.6, y, W - 1.2, 1.1, fill=C["white"], line=C["line"])
            tb = text(s, 0.8, y + 0.1, W - 1.6, 0.9, [(x["label"], {"bold": True, "color": "accent"}), (x.get("text", ""), {})], big=20, small=12)
            tb.text_frame.paragraphs[0].runs[0].hyperlink.address = href
    prs.save(path)
