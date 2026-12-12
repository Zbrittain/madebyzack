"""Full lessons (2026-12-11, Zack): ready-to-teach lessons, one JSON file each in content/lessons/full/<sub>-<n>.json.
Lesson shape (Zack's): Rapid Recall starter, what we are learning, 3 key words (one focus word), then explain + Try it
+ task, up to 6 times to fill a 50 minute lesson (each task has Bronze, Silver and Gold questions with a hint and a model answer), exit ticket, Play.
From each file the build makes:
  /teach/lessons/<sub>/<n>/                 the lesson page (Present full screen via assets/lesson.js, tasks via fullesson.js)
  .../<sub>-<n>-slides.pptx                 teaching slides, teacher notes in the speaker notes, answers after each task
  .../<sub>-<n>-worksheet.pptx              student worksheet (answer boxes to type in; Google Classroom: make a copy each)
  .../<sub>-<n>-worksheet-answers.pptx      the same worksheet with the model answers filled in
The format is written up for Gemini in docs/gemini/lesson-format.md. PowerPoints need python-pptx (pip install
python-pptx); without it the pages still build and the download buttons are left out."""
import glob, hashlib, json, os, re, urllib.parse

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
BLOCKS = {"text", "cards", "compare", "steps", "pic", "code"}

DIAGRAMS = os.path.join(os.path.dirname(os.path.abspath(__file__)), "assets", "diagrams")


def pic(i, cap=""):
    """A reusable diagram from assets/diagrams/<id>.svg (logged in content/diagrams.json), inlined so it follows light/dark."""
    body = open(os.path.join(DIAGRAMS, i + ".svg"), encoding="utf-8").read().strip()
    capt = f"<figcaption>{cap}</figcaption>" if cap else ""
    return f'<figure class="fl-pic" data-pic="{i}">{body}{capt}</figure>'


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
        need(len(L["fastfour"].get("questions", [])) == 4, "the Rapid Recall needs 4 questions")
        for q in L["fastfour"]["questions"]:
            need(len(q.get("wrong", [])) == 3, f'Rapid Recall question "{q.get("q")}" needs 3 wrong answers')
        need(1 <= len(L["parts"]) <= 6, "needs 1 to 6 parts (enough to fill a 50 minute lesson)")
        for i, p in enumerate(L["parts"], 1):
            for b in p.get("explain", []):
                need(b.get("type") in BLOCKS, f'part {i}: explain block type must be one of {sorted(BLOCKS)}')
            need(len(p.get("task", {}).get("levels", [])) == 3, f"part {i}: the task needs 3 levels (Bronze, Silver, Gold)")
            for lv in p["task"]["levels"]:
                for q in lv.get("q", []):
                    need(q.get("q") and q.get("answer"), f"part {i}: every task question needs q and answer")
            for a in p.get("activities", []):
                need(a.get("type") in ACTS, f'part {i}: activity type must be one of {sorted(ACTS)}')
                need(a.get("title") and a.get("do"), f'part {i}: every activity needs a title and a "do" instruction')
                for tk in ("bronze", "gold"):   # a different version of this activity for that level (any fields, even the type)
                    need(tk not in a or dict(a, **a[tk]).get("type") in ACTS, f'part {i}: the {tk} version of "{a.get("title")}" has an unknown type')
                need("stretch" not in a or (a["stretch"].get("q") and a["stretch"].get("answer")), f'part {i}: the stretch on "{a.get("title")}" needs q and answer')
        for k in L["keywords"]:
            need(not k.get("pic") or os.path.exists(os.path.join(DIAGRAMS, k["pic"] + ".svg")), f'diagram "{k.get("pic")}" not found in assets/diagrams')
        need(chr(0x2192) not in raw, "please don't use the arrow character")
        if L.get("times"):
            for k, want in enumerate(L.get("lengths", [50, 60])):
                tot = sum(st["m"][k] for st in stages(L))
                need(tot == want, f"the stage timings for the {want} minute version add up to {tot}")
        L["slug"] = f'{L["sub"]}-{L["n"]}'
        L["url"] = f'/teach/lessons/{L["sub"]}/{L["n"]}/'
        out.append(L)
    return out


ACTS = {"gaps", "match", "order", "table", "spot", "exam"}
KIND = {"starter": "check", "intro": "teach", "explain": "teach", "try": "do", "act": "do", "task": "do", "plenary": "check"}


def stages(L):
    """The timed stages of a lesson, in order: [{id, n (name), k (teach / do / check), m: [minutes in 50, minutes in 60]}].
    Times come from "times" (starter, intro, plenary) and each part's "min" (explain, try, task) and each activity's "min"."""
    T = L.get("times") or {}
    out = [{"id": "starter", "n": "Starter: Rapid Recall", "s": "Starter", "m": T.get("starter", [5, 6]), "g": "Starter",
            "ic": "zap", "d": "Rapid Recall: 4 quick questions on last lesson", "L": "Starter: Rapid Recall"},
           {"id": "intro", "n": "Goals and key words", "s": "Goals", "m": T.get("intro", [3, 4]), "g": "Starter",
            "ic": "target", "d": "What we are learning, goals and 3 key words", "L": "Learn: Goals and key words"}]
    an = 0
    for pi, p in enumerate(L["parts"], 1):
        M = p.get("min") or {}
        g = f'Part {pi}: {p["title"]}'
        out.append({"id": f"explain{pi}", "n": p["title"], "s": "Teach", "m": M.get("explain", [4, 5]), "g": g,
                    "ic": p.get("icon", "bulb"), "d": "I do: explain " + p["title"], "L": "Learn: " + p["title"]})
        if (p.get("try") or {}).get("embed"):
            out.append({"id": f"try{pi}", "n": "Try it", "s": "Try it", "m": M.get("try", [2, 2]), "g": g,
                        "ic": "play", "d": "We do: " + p["try"].get("label", "Try it together"), "L": "Learn: Try it"})
        for a in p.get("activities", []):
            an += 1
            out.append({"id": f"act{an}", "n": f'Activity {an}: {a["title"]}', "s": f"Activity {an}", "m": a.get("min", [3, 3]), "g": g,
                        "ic": ACT_ICON.get(a["type"], "pen"), "d": "You do: " + a.get("do", ""), "L": f'Activity {an}: {a["title"]}'})
        out.append({"id": f"task{pi}", "n": f"Task {pi}", "s": f"Task {pi}", "m": M.get("task", [5, 6]), "g": g,
                    "ic": "pen", "d": "You do: " + (p.get("task") or {}).get("title", "task") + " (Bronze, Silver and Gold questions)", "L": f'Task {pi}: ' + (p.get("task") or {}).get("title", p["title"])})
    out.append({"id": "plenary", "n": "Plenary", "s": "Plenary", "m": T.get("plenary", [4, 5]), "g": "Plenary",
                "ic": "checkcircle", "d": "Exit questions and goal check", "L": "Plenary: Exit ticket"})
    for st in out:
        st["k"] = KIND[re.sub(r"\d+$", "", st["id"])]
    return out



def parts_html(text, e):
    """Pin 26 (Zack 2026-12-12): a question with parts (a) (b) (c) shows its stem, then one row per part."""
    bits = re.split(r"\s*\(([a-f])\)\s+", text)
    if len(bits) < 5:
        return e(text)
    stem = bits[0].strip()
    rows = "".join(f'<span class="fl-part"><b>({bits[i]})</b><span>{e(bits[i + 1].strip())}</span></span>' for i in range(1, len(bits) - 1, 2))
    return (e(stem) + " " if stem else "") + f'<span class="fl-parts">{rows}</span>'

def shuf(items, salt=""):
    """A fixed shuffle (the same on the page and in the PowerPoints), never left in the starting order."""
    idx = sorted(range(len(items)), key=lambda i: hashlib.md5((salt + str(i) + str(items[i])).encode()).hexdigest())
    if idx == list(range(len(items))) and len(items) > 1:
        idx = idx[1:] + idx[:1]
    return idx


def gap_bits(text):
    """'A [[LAN]] is small' gives ['A ', ('LAN',), ' is small']."""
    return [(b,) if i % 2 else b for i, b in enumerate(re.split(r"\[\[(.+?)\]\]", text))]


def ff_options(q):
    """The Rapid Recall options in a fixed shuffled order (the same on the page and in the PowerPoint)."""
    opts = [q["a"]] + list(q["wrong"])
    return sorted(opts, key=lambda o: hashlib.md5((q["q"] + o).encode()).hexdigest())


def strip_tags(s):
    return re.sub(r"<[^>]+>", "", s or "")


def good_bad(point):
    m = re.match(r"(Good|Bad):\s*(.*)", point)
    if m:
        return (m.group(1).lower(), m.group(2))
    m = re.match(r"([+-]) (.*)", point)   # "+ point" and "- point" work too
    return ({"+": "good", "-": "bad"}[m.group(1)], m.group(2)) if m else ("", point)


# ---------------------------------------------------------------- the lesson page
def build(ctx, lessons):
    e, svg, badge, page, write, sub_url, BUILD = (ctx[k] for k in ("e", "svg", "badge", "page", "write", "sub_url", "BUILD"))
    out_dir = ctx["OUT"]
    try:   # the game server: live lessons are hosted like a game (assets/livelesson.js, backend/api/lesson.mjs)
        _a = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "content", "auth.json"), encoding="utf-8"))
        API, GCID = _a.get("api", ""), _a.get("google_client_id", "")
    except (OSError, ValueError):
        API = GCID = ""
    for L in lessons:
        sub = L["sub"]
        subname = ctx["subname"](sub)
        files = {}
        if HAVE_PPTX:
            d = os.path.join(out_dir, L["url"].strip("/"))
            os.makedirs(d, exist_ok=True)
            for kind in ("slides", "slides-60", "worksheet", "worksheet-answers") if L.get("times") else ("slides", "worksheet", "worksheet-answers"):
                fn = f'{L["slug"]}-{kind}.pptx'
                make_pptx(L, kind, os.path.join(d, fn), subname, sub_url(sub))
                if kind == "worksheet":
                    lock_workbook(os.path.join(d, fn), L)
                files[kind] = L["url"] + fn

        def tnote(t):
            return f'<div class="fl-tn t-show"><span class="tonly">{svg("key")}Teacher notes</span><p>{t}</p></div>' if t else ""

        # Cover mode (Zack 2026-12-12: cover lessons and schools without a specialist): a fuller teacher guide on every
        # slide, shown on the page only when the teacher turns Cover mode on (never on the projected Present screen)
        def guide(rows):
            rows = [(t, x) for t, x in rows if x]
            if not rows:
                return ""
            dl = "".join(f'<div><dt>{svg(ic)}{t}</dt><dd>{x}</dd></div>' for (t, x), ic in zip(rows, ["users", "book", "warning", "list"]))
            return f'<div class="fl-guide t-show"><span class="tonly">{svg("idcard")}Cover guide</span><dl>{dl}</dl></div>'

        ST = stages(L)
        sid = {st["id"]: i for i, st in enumerate(ST)}
        timed = bool(L.get("times"))

        def st(k):
            return f' data-st="{sid[k]}"' if timed else ""
        S = []
        S.append(f'''<section class="ls-s ls-title fl-cover" data-part="Lesson"><p class="fl-date" aria-label="Today's date"></p><p class="fl-kick">{e(sub)} {e(subname)} &middot; Lesson {L["n"]}</p>
<h2>{e(L["title"])}</h2><p class="fl-mins">{'<span data-len="0">50 minutes</span><span data-len="1">60 minutes</span>' if timed else str(L.get("minutes", 50)) + " minutes"}</p></section>''')
        # Rapid Recall
        ff = L["fastfour"]
        qs = "".join(f'''<li class="fl-ffq"><p><b>{i}.</b> {e(q["q"])}</p><ol class="fl-opts" type="A">{"".join(f'<li{" data-ok" if o == q["a"] else ""}>{e(o)}</li>' for o in ff_options(q))}</ol>
<p class="fl-why" hidden>{svg("checkcircle")}{e(q.get("why", ""))}</p></li>''' for i, q in enumerate(ff["questions"], 1))
        S.append(f'''<section class="ls-s fl-ff" data-part="Starter: Rapid Recall"{st("starter")}><h2>{badge("zap")}Rapid Recall</h2>
<p class="muted">Four quick questions on last lesson{(" (" + e(ff["from"]) + ")") if ff.get("from") else ""}.</p><ol class="fl-ffl">{qs}</ol>
<div class="fl-btns"><button type="button" class="stepbtn main fl-ffnext has-tip tip-up" data-tip="Next answer (N)">{svg("checkcircle")}<span>Go through the answers</span></button>
<button type="button" class="stepbtn fl-ffans has-tip tip-up" data-tip="Show all answers (A)" aria-pressed="false">{svg("eye")}<span>Show all answers</span></button>
<button type="button" class="stepbtn t-show fl-ffchg">{svg("cycle")}<span>Change topic</span></button></div>
<div class="fl-ffpick" hidden></div>{tnote(L.get("teacher", ""))}</section>''')
        # Aim + success
        lv = "".join(f'<li class="fl-lv{i}"><b>{e(c.split(":", 1)[0])}</b><span>{e(c.split(":", 1)[1].strip() if ":" in c else c)}</span></li>' for i, c in enumerate(L.get("success", []), 1))
        S.append(f'''<section class="ls-s fl-aim" data-part="What we are learning"{st("intro")}><h2>{badge("target")}What we are learning</h2>
<p class="fl-big">{e(L["aim"])}</p>{f'<ul class="fl-succ">{lv}</ul>' if lv else ""}</section>''')
        # Key words
        kw = []
        # Present: Next shows the words one at a time in their places, the focus word last (Zack 2026-12-12, pins 13 and 27)
        nk = len(L["keywords"])
        rv = iter(range(1, nk + 1))
        for k in L["keywords"]:
            if k.get("focus"):
                kw.append(f'''<div class="fl-kw fl-focus" data-rv="{nk + 1}"><span class="fl-ftag">Focus word</span><h3>{badge(k.get("icon", "bulb"))}{e(k["word"])}</h3><p>{e(k["def"])}</p>{pic(k["pic"]) if k.get("pic") else ""}
{f'<p class="fl-eg"><b>{svg("bulb")}Example</b>{e(k["example"])}</p>' if k.get("example") else ""}{f'<p class="fl-not"><b>{svg("warning")}Careful</b>{e(k["not"])}</p>' if k.get("not") else ""}</div>''')
            else:
                kw.append(f'<div class="fl-kw" data-rv="{next(rv)}"><h3>{badge(k.get("icon", "bulb"))}{e(k["word"])}</h3><p>{e(k["def"])}</p>{pic(k["pic"]) if k.get("pic") else ""}</div>')
        S.append(f'<section class="ls-s fl-kws" data-part="Key words"{st("intro")}><h2>{badge("book")}Key words</h2><div class="fl-kwg">{"".join(kw)}</div></section>')
        # Parts
        an = 0
        for pi, p in enumerate(L["parts"], 1):
            S.append(f'''<section class="ls-s fl-ex" data-part="Part {pi}: {e(p["title"])}"{st(f"explain{pi}")}><h2>{badge(p.get("icon", "bulb"))}{e(p["title"])}</h2>
{"".join(block_html(b, e, svg, badge) for b in p.get("explain", []))}{tnote(p.get("teacher", ""))}{guide([("Say", e(p.get("guide", {}).get("say", ""))), ("What you need to know", e(p.get("guide", {}).get("know", ""))), ("Watch for", e(p.get("guide", {}).get("watch", "")))])}</section>''')
            t = p.get("try")
            if t and t.get("embed"):
                src = f'{sub_url(t.get("sub") or sub)}?embed={e(t["embed"])}' + (f'&amp;part={e(t["part"])}' if t.get("part") else "")
                S.append(f'''<section class="ls-s ls-ex fl-try" data-part="Part {pi}: Try it"{st(f"try{pi}")}><p class="ls-exh">{svg("play")}Try it: {e(t.get("label", ""))}</p>
<iframe class="ls-frame" data-e="{e(t["embed"])}" src="{src}" title="{e(t.get("label", "Try it"))}" loading="lazy"></iframe>{guide([("Run it", "We do: work it on the board together. Ask a pupil to say what to press or type, then check as a class. Two or three goes is plenty.")])}</section>''')
            for a in p.get("activities", []):
                an += 1
                # Levels can change the task itself (Zack 2026-12-12): "bronze" / "gold" on an activity give that level its own
                # version, shown in the same slide by the Level switch. "stretch" is an Extra challenge under the activity
                # for Gold (and for everyone in the 60 minute lesson when "on60" is set).
                base = {k: v for k, v in a.items() if k not in ("bronze", "gold", "stretch")}
                vs = [(str(n), nm, dict(base, **a[tk])) for n, nm, tk in ((1, "Bronze", "bronze"), (3, "Gold", "gold")) if a.get(tk)]
                if vs:
                    mine = " ".join(t for t in "123" if t == "2" or t not in [v[0] for v in vs])
                    inner = "".join(f'''<div class="fl-act fl-a-{v["type"]} fl-var" data-tv="{tv}">{f'<p class="fl-vtag fl-lv{tv}">{svg("stairs")}{nm} version</p>' if nm else ""}
<p class="fl-do">{e(v["do"])}</p>{act_html(v, e, svg, f"{L['slug']}-{an}-{tv[0]}")}</div>''' for tv, nm, v in sorted(vs + [(mine, "", base)]))
                else:
                    inner = f'''<p class="fl-do">{e(a["do"])}</p>{act_html(a, e, svg, f"{L['slug']}-{an}")}'''
                x = a.get("stretch")
                more = f'''<div class="fl-more{" fl-more60" if x.get("on60") else ""}"><p class="fl-moreh">{svg("flame")}Extra challenge</p><ol class="fl-qs"><li class="fl-q"><p>{e(x["q"])}</p><div class="ls-lines" data-n="{int(x.get("lines", 2))}"></div>
<div class="fl-btns">{f'<button type="button" class="stepbtn fl-bh has-tip tip-up" data-tip="Hint (H)" aria-pressed="false">{svg("bulb")}<span>Hint</span></button>' if x.get("hint") else ""}<button type="button" class="stepbtn fl-ba" aria-pressed="false">{svg("checkcircle")}<span>Model answer</span></button></div>
{f'<p class="fl-hint" hidden>{svg("bulb")}{e(x["hint"])}</p>' if x.get("hint") else ""}<p class="fl-ans" hidden>{svg("checkcircle")}{e(x["answer"])}</p></li></ol></div>''' if x else ""
                lvl = ("Bronze and Gold pupils may see a different version of this activity on their own screens. On the board, the Level switch at the top of the page picks which version shows." if vs else "") + \
                      (" The Extra challenge box is for Gold pupils" + (" and for everyone in a 60 minute lesson" if x.get("on60") else "") + ": anyone who finishes early can start it." if x else "")
                S.append(f'''<section class="ls-s fl-act fl-a-{a["type"]}" data-part="Part {pi}: Activity {an}"{st(f"act{an}")}><h2>{badge(ACT_ICON[a["type"]])}Activity {an}: {e(a["title"])}</h2>
{inner}{more}{guide([("Run it", RUN.get(a["type"], "")), ("Tip", e(a.get("teacher", ""))), ("Levels", lvl.strip())])}</section>''')
            task = p["task"]
            tabs = "".join(f'<button type="button" class="fl-tab fl-lv{i}" aria-pressed="{"true" if i == 1 else "false"}" data-lv="{i}"><b>{n}</b><span>{s}</span></button>' for i, (n, s) in enumerate(LEVELS, 1))
            pans = []
            qn = 0
            for i, lvl in enumerate(task["levels"], 1):
                items = []
                for q in lvl["q"]:
                    qn += 1
                    items.append(f'''<li class="fl-q"><p>{parts_html(q["q"], e)}</p><div class="ls-lines" data-n="{int(q.get("lines", 2))}"></div>
<div class="fl-btns">{f'<button type="button" class="stepbtn fl-bh has-tip tip-up" data-tip="Hint (H)" aria-pressed="false">{svg("bulb")}<span>Hint</span></button>' if q.get("hint") else ""}<button type="button" class="stepbtn fl-ba" aria-pressed="false">{svg("checkcircle")}<span>Model answer</span></button></div>
{f'<p class="fl-hint" hidden>{svg("bulb")}{e(q["hint"])}</p>' if q.get("hint") else ""}<p class="fl-ans" hidden>{svg("checkcircle")}<span>{parts_html(q["answer"], e)}</span></p></li>''')
                pans.append(f'<ol class="fl-qs fl-lv{i}" data-lv="{i}"{"" if i == 1 else " hidden"}>{"".join(items)}</ol>')
            S.append(f'''<section class="ls-s fl-task" data-part="Part {pi}: Task"{st(f"task{pi}")}><h2>{badge("pen")}Task {pi}: {e(task.get("title", p["title"]))}</h2>
<div class="fl-tabs" role="group" aria-label="Pick a level">{tabs}</div>{"".join(pans)}{guide([("Run it", "Pupils answer in their workbook. Most start on Silver; give Bronze to anyone stuck and Gold to anyone who finishes. Hints are on the Hint button. With a few minutes left, show the Model answer for each level and pupils tick or correct their own.")])}</section>''')
        # Exit ticket + play
        ex = L.get("exit", [])
        if ex:
            items = "".join(f'<li><p>{e(q["q"])}</p><p class="fl-ans" hidden>{svg("checkcircle")}{e(q["a"])}</p></li>' for q in ex)
            S.append(f'''<section class="ls-s fl-exit" data-part="Plenary"{st("plenary")}><h2>{badge("checklist")}Plenary: exit ticket</h2><ol class="fl-exl">{items}</ol>
<div class="fl-btns"><button type="button" class="stepbtn fl-one fl-exone">{svg("checkcircle")}<span>Next answer</span></button><button type="button" class="stepbtn fl-exans" aria-pressed="false">{svg("eye")}<span>Show all answers</span></button></div></section>''')
        if lv:
            S.append(f'''<section class="ls-s fl-aim fl-rev" data-part="Plenary: goals"{st("plenary")}><h2>{badge("target")}Did we get there?</h2>
<p class="fl-do">Tap each goal you can do now.</p><ul class="fl-succ fl-goals">{"".join(f'<li class="fl-lv{i}"><button type="button" class="fl-goal" aria-pressed="false"><b>{e(c.split(":", 1)[0])}</b><span>{e(c.split(":", 1)[1].strip() if ":" in c else c)}</span></button></li>' for i, c in enumerate(L.get("success", []), 1))}</ul></section>''')
        if L.get("play"):
            cards = "".join(f'<a class="fl-play" href="{sub_url(sub) if x["href"] == "sub" else e(x["href"])}">{badge(x.get("icon", "play"))}<span><b>{e(x["label"])}</b><span>{e(x.get("text", ""))}</span></span></a>' for x in L["play"])
            S.append(f'<section class="ls-s fl-plays" data-part="Play and revise"><h2>{badge("play")}Play and revise</h2><div class="fl-playg">{cards}</div></section>')

        dl = ""
        if files:
            # one Downloads menu instead of four buttons (Zack 2026-12-12: the teacher bar was long and odd)
            items = [("slides", "monitor", "Teaching slides" + (" (50 min)" if "slides-60" in files else ""), "PowerPoint for the board"),
                     ("slides-60", "monitor", "Teaching slides (60 min)", "The same lesson with more time"),
                     ("worksheet", "file", "Student workbook", "Pupils type in the boxes"),
                     ("worksheet-answers", "checkcircle", "Workbook answers", "Model answers for marking")]
            links = "".join(f'<a href="{files[k]}" download>{svg(ic)}<span><b>{t}</b><small>{d}</small></span></a>' for k, ic, t, d in items if k in files)
            dl = (f'<details class="fl-dl"><summary class="stepbtn">{svg("folder")}<span>Downloads</span>{svg("chevdown")}</summary>'
                  f'<div class="fl-dlm">{links}<p class="muted small">Using Google? The Google menu next to this one opens these as Google Slides.</p></div></details>')
            # Google menu (Zack 2026-12-12): share the lesson into Google Classroom (plain link, no permission), and put a
            # PowerPoint in the teacher's own Drive as Google Slides (assets/gdrive.js, drive.file scope, nothing stored by us)
            gl = [("slides", "monitor", "Teaching slides", "Opens as Google Slides in your Drive"),
                  ("worksheet", "file", "Student workbook", "Then attach it in Classroom: a copy for each pupil")]
            lesson_url = f'https://madebyzack.co.uk/teach/lessons/{sub}/{L["n"]}/'
            share = "https://classroom.google.com/share?" + urllib.parse.urlencode({"url": lesson_url, "title": L["title"]})
            gitems = (f'<a href="{e(share)}" target="_blank" rel="noopener">{svg("users")}<span><b>Share to Classroom</b><small>Post this lesson to a class</small></span></a>'
                      + ("".join(f'<a href="{files[k]}" data-gs="{e(L["title"] + " - " + t)}">{svg(ic)}<span><b>{t}</b><small>{d}</small></span></a>' for k, ic, t, d in gl if k in files) if GCID else ""))
            dl += (f'<details class="fl-dl fl-gg" data-gcid="{e(GCID)}"><summary class="stepbtn">{svg("cloud")}<span>Google</span>{svg("chevdown")}</summary>'
                   f'<div class="fl-dlm">{gitems}<p class="muted small fl-ggs" role="status" aria-live="polite">Slides and workbooks are saved to your own Google Drive.</p></div></details>')
        tiered = any(a.get("bronze") or a.get("gold") or a.get("stretch") for p in L["parts"] for a in p.get("activities", []))
        body = f'''<div class="h1i">{badge(L.get("icon", "book"), "lg")}<h1>{e(L["title"])}</h1></div>
<p class="lede">{e(sub)} {e(subname)}, lesson {L["n"]}. Starter, goals and key words, then explain, try it, activities and a task for each part. Every task has three levels, hints and model answers.</p>
<div class="ls-bar fl-bar tbar" role="toolbar" aria-label="Teacher tools"><button type="button" class="stepbtn fl-print t-show">{svg("printer")}<span>Print plan</span></button>{dl}</div>
<div class="fl-tier" role="group" aria-label="Level for this class"><p class="fl-tierh">Level for this class</p>
<button type="button" class="fl-tier-b fl-lv1" data-tier="1" aria-pressed="false">{svg("stairs")}<b>Bronze</b><span>{"More help: hints shown and easier versions of some activities" if tiered else "More help: hints shown, word banks, fewer items"}</span></button>
<button type="button" class="fl-tier-b fl-lv2" data-tier="2" aria-pressed="true">{svg("stairs")}<b>Silver</b><span>The core lesson</span></button>
<button type="button" class="fl-tier-b fl-lv3" data-tier="3" aria-pressed="false">{svg("stairs")}<b>Gold</b><span>{"Harder versions, extra challenges, no hints shown" if tiered else "Hardest task level, no hints shown"}</span></button></div>
{'<div class="fl-tl t-show" id="fl-tl"></div>' if timed else ""}
<section class="fl-ov t-show" id="fl-ov" aria-labelledby="fl-ovh"><div class="fl-ovtop"><h2 id="fl-ovh">{badge("book")}Lesson overview</h2>
<button type="button" class="fl-coverb fl-sw" aria-pressed="false"><i aria-hidden="true"></i><span><b>Cover teacher</b><small>Fuller notes on every slide</small></span></button>
</div>
<div class="fl-ovg"><div class="fl-ovbox"><h3>Timeline <span class="fl-ovmin"></span></h3><ol class="fl-ovtl"></ol></div>
<div class="fl-ovcol"><div class="fl-ovbox"><h3>Goals</h3><ul class="fl-ovgoals">{"".join(f'<li class="fl-lv{i}"><b>{e(c.split(":", 1)[0])}</b><span>{e(c.split(":", 1)[1].strip() if ":" in c else c)}</span></li>' for i, c in enumerate(L.get("success", []), 1))}</ul></div>
<div class="fl-ovbox fl-ovcover"><h3>How to run it</h3><ol><li>Press <b>Present</b>. Pupils follow on the board.</li><li>Press <b>Next</b> to move on. Each step has its own timer at the top.</li><li>On activities, press <b>Next answer</b> to go over the answers one at a time.</li><li>Tasks have three levels: most pupils start on <b>Silver</b>. Give Bronze to anyone stuck and Gold to anyone who finishes.</li><li>New to the topic? Turn on <b>Cover teacher</b> for what to say on every slide.</li></ol></div></div></div></section>
<div class="ls fl" id="ls" data-api="{e(API)}" data-title="{e(L["title"])}" data-slug="{L["slug"]}" data-stages="{e(json.dumps([dict(x, ic=svg(x.get("ic", "pen"))) for x in ST] if timed else []))}" data-nopptx>
{"".join(S)}
</div>
<script src="/assets/fullesson.js?v={BUILD}" defer></script><script src="/assets/lesson.js?v={BUILD}" defer></script>
<script src="/assets/qr.js?v={BUILD}" defer></script><script src="/assets/livelesson.js?v={BUILD}" defer></script><script src="/assets/noisemeter.js?v={BUILD}" defer></script><script src="/assets/gdrive.js?v={BUILD}" defer></script>'''
        write(L["url"], page(L["title"], body, [("Home", "/"), ("Lessons", "/teach/#ready=" + ".".join(sub.split(".")[:2])), (f'{sub} lesson {L["n"]}', None)],
                             nav="teach", main_cls="tcwide", desc=f'Ready-to-teach lesson on {subname}: slides, worksheet, answers and hints.'))
    # the list of every full lesson
    write("/teach/lessons/", page("Full lessons", f'''<div class="h1i">{badge("book", "lg")}<h1>Full lessons</h1></div>
<p class="lede">Ready-to-teach lessons: a Rapid Recall starter, key words, explanations with live activities, and tasks at three levels with hints and model answers. Each one has teaching slides, a student worksheet and an answer sheet to download.</p>
{cards_html(lessons, e, badge, ctx["subname"])}''', [("Home", "/"), ("Lessons", "/teach/"), ("Full lessons", None)], nav="teach", desc="Ready-to-teach GCSE computer science lessons."))


def cards_html(lessons, e, badge, subname):
    if not lessons:
        return '<p class="muted">No full lessons yet.</p>'
    return '<div class="fl-list">' + "".join(
        f'<a class="fl-card" href="{L["url"]}">{badge(L.get("icon", "book"))}<span><span class="fl-code">{e(L["sub"])} &middot; Lesson {L["n"]}</span><b>{e(L["title"])}</b><span class="muted">{e(subname(L["sub"]))}</span></span></a>'
        for L in lessons) + "</div>"


RUN = {   # how to run each activity type, for cover teachers
    "gaps": "Read the sentence out. Pupils fill the gaps in their workbook (2 min). Then drag the words in on the board together and press Check.",
    "match": "Pupils match in their workbook. Then match them on the board together, asking 'why?' for each one, and press Check.",
    "order": "Pupils number the items in their workbook. Then drag them into order on the board and press Check.",
    "table": "Pupils fill the empty boxes in their workbook. Do the first box together first. Then press Show answers.",
    "spot": "Read each sentence out. Pupils decide right or wrong in their workbook. Tap the wrong ones on the board, press Check, then get pupils to correct them.",
    "exam": "Silent, exam conditions (turn on the Quiet meter). Then show the mark scheme: pupils mark their own answer and write the score in the box.",
}
ACT_ICON = {"gaps": "text", "match": "link", "order": "stairs", "table": "grid", "spot": "search", "exam": "pen"}


def act_html(a, e, svg, key):
    """One activity on the lesson page. assets/fullesson.js runs it (tap to answer, Check, Show answers)."""
    t = a["type"]
    chk = f'<button type="button" class="stepbtn main fl-chk has-tip tip-up" data-tip="Check (C)">{svg("checkcircle")}<span>Check</span></button>'
    one = f'<button type="button" class="stepbtn fl-one has-tip tip-up" data-tip="Next answer (N)">{svg("checkcircle")}<span>Next answer</span></button>'
    show = one + f'<button type="button" class="stepbtn fl-show has-tip tip-up" data-tip="Show all answers (A)" aria-pressed="false">{svg("eye")}<span>Show all answers</span></button>'
    again = f'<button type="button" class="stepbtn fl-again">{svg("undo")}<span>Start again</span></button>'
    btns = f'<div class="fl-btns">{chk}{show}{again}<span class="fl-res" aria-live="polite"></span></div>'
    if t == "gaps":
        bits = gap_bits(a["text"])
        words = [b[0] for b in bits if isinstance(b, tuple)] + list(a.get("extra", []))
        body = "".join(f'<button type="button" class="fl-gap" data-a="{e(b[0])}" aria-label="Gap"></button>' if isinstance(b, tuple) else e(b) for b in bits)
        bank = "".join(f'<button type="button" class="fl-word">{e(words[i])}</button>' for i in shuf(words, key))
        return f'<p class="fl-gt">{body}</p><div class="fl-bank" aria-label="Word bank">{bank}</div>{btns}'
    if t == "match":
        left = "".join(f'<button type="button" class="fl-ml" data-k="{i}"><i></i><span>{e(l)}</span></button>' for i, (l, r) in enumerate(a["pairs"]))
        right = "".join(f'<button type="button" class="fl-mr" data-k="{i}"><i></i><span>{e(a["pairs"][i][1])}</span></button>' for i in shuf([r for l, r in a["pairs"]], key))
        return f'<div class="fl-match"><div class="fl-mc">{left}</div><div class="fl-mc">{right}</div></div>{btns}'
    if t == "order":
        items = "".join(f'<li data-i="{i}"><i class="fl-grip" aria-hidden="true"></i><span>{e(a["items"][i])}</span><button type="button" class="fl-up" aria-label="Move up">{svg("chevdown")}</button><button type="button" class="fl-dn" aria-label="Move down">{svg("chevdown")}</button></li>'
                        for i in shuf(a["items"], key))
        return f'<ol class="fl-order">{items}</ol>{btns}'
    if t == "table":
        head = "".join(f"<th>{e(h)}</th>" for h in a["head"])
        rows = "".join("<tr>" + "".join(
            (f'<td class="fl-tb"><textarea rows="2" aria-label="Your answer"></textarea><span class="fl-tans" hidden>{e(c["a"])}</span></td>' if isinstance(c, dict) else f"<{'th' if j == 0 else 'td'}>{e(c)}</{'th' if j == 0 else 'td'}>")
            for j, c in enumerate(r)) + "</tr>" for r in a["rows"])
        return f'<table class="fl-table"><thead><tr>{head}</tr></thead><tbody>{rows}</tbody></table><div class="fl-btns">{show}</div>'
    if t == "spot":
        lines = "".join(f'<li><button type="button" class="fl-sl"{" data-err" if ln.get("fix") else ""} aria-pressed="false">{e(ln["t"])}</button>'
                        + (f'<p class="fl-fix" hidden>{svg("checkcircle")}{e(ln["fix"])}</p>' if ln.get("fix") else "") + "</li>" for ln in a["lines"])
        return f'<ol class="fl-spot">{lines}</ol>{btns}'
    if t == "exam":
        m = int(a["marks"])
        score = "".join(f'<button type="button" class="fl-sc" aria-pressed="false">{i}</button>' for i in range(m + 1))
        ms = "".join(f"<li>{e(x)}</li>" for x in a["ms"])
        return f'''<p class="fl-eq">{parts_html(a["q"], e)} <b class="fl-mk">[{m}]</b></p><div class="ls-lines" data-n="{int(a.get("lines", m + 1))}"></div>
<div class="fl-btns"><button type="button" class="stepbtn fl-one has-tip tip-up" data-tip="Next mark point (N)">{svg("checkcircle")}<span>Next mark point</span></button><button type="button" class="stepbtn fl-show has-tip tip-up" data-tip="Whole mark scheme (A)" aria-pressed="false">{svg("eye")}<span>Whole mark scheme</span></button></div>
<div class="fl-ms" hidden><ul>{ms}</ul><p class="fl-self"><b>Mark your own answer:</b> <span class="fl-scs">{score}</span> <span>out of {m}</span></p></div>'''
    return ""


def block_html(b, e, svg, badge):
    t = b["type"]
    if t == "pic":
        if b.get("side"):   # the picture beside its explanation (uses the white space, Zack 2026-12-12)
            return f'<div class="fl-split"><div>{"".join(block_html(x, e, svg, badge) for x in b["side"])}</div>{pic(b["id"], e(b.get("caption", "")))}</div>'
        return pic(b["id"], e(b.get("caption", "")))
    if t == "code":   # code boxes side by side, e.g. Python beside OCR Exam Reference Language
        return '<div class="fl-cx">' + "".join(f'<div class="fl-cxb"><h3>{svg(c.get("icon", "code"))}{e(c["title"])}</h3><pre>{e(c["code"])}</pre>{f"""<p>{e(c["note"])}</p>""" if c.get("note") else ""}</div>' for c in b["cols"]) + "</div>"
    if t == "text":
        # worked examples, exam tips and warnings get their own coloured box with an icon (Zack 2026-12-12)
        for pre, cls, ic, lab in (("Worked example:", "fl-cw", "pen", "Worked example"), ("Exam tip:", "fl-ct", "target", "Exam tip"),
                                  ("Careful:", "fl-cc", "warning", "Careful"), ("Memory trick:", "fl-cm", "bulb", "Memory trick")):
            if b["text"].startswith(pre):
                body = re.sub(r"^((?:<b>)?)([a-z])", lambda m: m.group(1) + m.group(2).upper(), b["text"][len(pre):].strip())   # the label is on its own line, so the text starts with a capital
                return f'<p class="fl-call {cls}"><b>{svg(ic)}{lab}</b>{body}</p>'
        return f'<p class="fl-text">{b["text"]}</p>'   # may hold <b> tags
    if t == "cards":
        return '<div class="fl-cards">' + "".join(f'<div class="fl-c">{badge(c.get("icon", "bulb"))}<b>{e(c["title"])}</b><span>{e(c.get("text", ""))}</span></div>' for c in b["items"]) + "</div>"
    if t == "steps":
        return '<ol class="fl-steps">' + "".join(f"<li><span>{s}</span></li>" for s in b["items"]) + "</ol>"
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
    blocks = [x for b in blocks for x in (b.get("side", []) if b["type"] == "pic" else [b])]   # diagrams are web only for now (no SVG renderer in the build); the text beside one stays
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
                it = re.sub(r"</?b>", "", it)
                x = 0.6 + i * (cw + gap)
                box(s, x, y, cw, h, fill=C["soft"])
                c = box(s, x + 0.15, y + h / 2 - 0.3, 0.6, 0.6, fill=C["accent"], shape=MSO_SHAPE.OVAL)
                text(s, 0, 0, 0, 0, str(i + 1), size=18, bold=True, color="white", align=PP_ALIGN.CENTER, anchor=MSO_ANCHOR.MIDDLE, shape=c)
                text(s, x + 0.85, y + 0.05, cw - 0.95, h - 0.1, it, anchor=MSO_ANCHOR.MIDDLE, big=18, small=11)
        elif t == "code":
            k = len(b["cols"]); gap = 0.3; cw = (W - 1.2 - gap * (k - 1)) / k
            for i, c in enumerate(b["cols"]):
                x = 0.6 + i * (cw + gap)
                box(s, x, y, cw, h, fill=C["white"], line=C["line"])
                text(s, x + 0.15, y + 0.1, cw - 0.3, 0.5, c["title"], size=20, bold=True, color="accent")
                text(s, x + 0.15, y + 0.65, cw - 0.3, h - 0.75, [(ln.replace("  ", "\u00a0\u00a0") or " ", {}) for ln in c["code"].split("\n")], big=18, small=10)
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


def act_pptx(s, a, show, key, ws):
    """One activity on a slide. show = with the answers. ws = workbook (boxes to type in) or teaching slide."""
    t = a["type"]
    y0, y1 = 2.3, H - (0.75 if ws else 0.85)
    # the workbook can't be dragged or tapped, so it says how to answer on the slide
    WS_DO = {"gaps": "Type the missing word for each number in its box. Use the word bank.",
             "order": f'Number them 1 to {len(a.get("items", []))} in the boxes, in the right order.',
             "match": "Type the letter of the matching answer in each box.",
             "spot": "Type Right or Wrong next to each sentence. Then write the wrong ones correctly in your book."}
    do = WS_DO.get(t, a["do"]) if ws and not show else a["do"]
    text(s, 0.6, 1.5, W - 1.2 - (0 if ws else 2.4), 0.7, do, color="muted", big=18, small=12, anchor=MSO_ANCHOR.MIDDLE)
    room = y1 - y0
    white, line = C["white"], C["line"]

    def blank(x, y, w, h, a_text, hint="Type here"):
        b = box(s, x, y, w, h, fill=C["goodsoft"] if show else white, line=C["good"] if show else line)
        if ws and not show:
            b.name = "ANS"   # pupils type here: stays a box when the rest of the slide becomes its background picture
        text(s, 0, 0, 0, 0, a_text if show else (hint if ws else ""), color="good" if show else "muted", shape=b, anchor=MSO_ANCHOR.MIDDLE,
             size=fit_pt(a_text, w - 0.2, h - 0.1, 18, 9) if show else 12, bold=show)
    if t == "gaps":
        bits = gap_bits(a["text"])
        words = [b[0] for b in bits if isinstance(b, tuple)] + list(a.get("extra", []))
        gi = iter(range(1, 99))
        txt = "".join((f"<b>{b[0]}</b>" if show else f"({next(gi)}) ________") if isinstance(b, tuple) else b for b in bits)
        ng = sum(1 for b in bits if isinstance(b, tuple))
        tall = room - 1.35 - (1.05 if ws and not show else 0)
        box(s, 0.6, y0, W - 1.2, tall, fill=white, line=line)
        text(s, 0.8, y0 + 0.1, W - 1.6, tall - 0.2, txt, big=26, small=13, color="good" if show else "fg", anchor=MSO_ANCHOR.MIDDLE)
        if ws and not show:
            gw = (W - 1.2) / ng
            for k in range(ng):
                text(s, 0.6 + k * gw, y0 + tall + 0.08, 0.45, 0.8, f"{k + 1}", size=16, bold=True, color="accent", anchor=MSO_ANCHOR.MIDDLE)
                blank(0.6 + k * gw + 0.45, y0 + tall + 0.08, gw - 0.6, 0.8, "", "")
        box(s, 0.6, y1 - 1.15, W - 1.2, 1.15, fill=C["soft"])
        text(s, 0.8, y1 - 1.1, W - 1.6, 1.05, "<b>Word bank:</b>   " + "      ".join(words[i] for i in shuf(words, key)), big=20, small=12, anchor=MSO_ANCHOR.MIDDLE)
    elif t == "match":
        n = len(a["pairs"]); per = room / n
        order = shuf([r for l, r in a["pairs"]], key)
        for i, (l, r) in enumerate(a["pairs"]):
            y = y0 + i * per
            b = box(s, 0.6, y, 3.9, per - 0.12, fill=C["soft"])
            text(s, 0, 0, 0, 0, l, shape=b, bold=True, anchor=MSO_ANCHOR.MIDDLE, size=fit_pt(l, 3.7, per - 0.2, 20, 11))
            blank(4.65, y, 0.9, per - 0.12, "ABCDEFGH"[order.index(i)], "?")
        for j, i in enumerate(order):
            y = y0 + j * per
            c = box(s, 6.2, y + (per - 0.12) / 2 - 0.3, 0.6, 0.6, fill=C["accent"], shape=MSO_SHAPE.OVAL)
            text(s, 0, 0, 0, 0, "ABCDEFGH"[j], size=18, bold=True, color="white", align=PP_ALIGN.CENTER, anchor=MSO_ANCHOR.MIDDLE, shape=c)
            b = box(s, 6.95, y, W - 7.55, per - 0.12, fill=white, line=line)
            text(s, 0, 0, 0, 0, a["pairs"][i][1], shape=b, anchor=MSO_ANCHOR.MIDDLE, size=fit_pt(a["pairs"][i][1], W - 7.75, per - 0.2, 18, 10))
    elif t == "order":
        n = len(a["items"]); per = room / n
        order = list(range(n)) if show else shuf(a["items"], key)
        for j, i in enumerate(order):
            y = y0 + j * per
            if show:
                c = box(s, 0.6, y + (per - 0.12) / 2 - 0.3, 0.6, 0.6, fill=C["good"], shape=MSO_SHAPE.OVAL)
                text(s, 0, 0, 0, 0, str(j + 1), size=18, bold=True, color="white", align=PP_ALIGN.CENTER, anchor=MSO_ANCHOR.MIDDLE, shape=c)
            else:
                blank(0.6, y, 0.9, per - 0.12, "", "1-" + str(n))
            b = box(s, 1.7, y, W - 2.3, per - 0.12, fill=C["goodsoft"] if show else white, line=line)
            text(s, 0, 0, 0, 0, a["items"][i], shape=b, anchor=MSO_ANCHOR.MIDDLE, size=fit_pt(a["items"][i], W - 2.5, per - 0.2, 20, 11))
    elif t == "table":
        cols = len(a["head"]); rows = len(a["rows"])
        w0 = 2.6; cw = (W - 1.2 - w0) / (cols - 1); hh = 0.6; per = (room - hh) / rows
        for j, h in enumerate(a["head"]):
            x = 0.6 if j == 0 else 0.6 + w0 + (j - 1) * cw
            b = box(s, x, y0, (w0 if j == 0 else cw) - 0.08, hh - 0.08, fill=C["accent"])
            text(s, 0, 0, 0, 0, h, shape=b, bold=True, color="white", anchor=MSO_ANCHOR.MIDDLE, size=16)
        for i, r in enumerate(a["rows"]):
            y = y0 + hh + i * per
            for j, c in enumerate(r):
                x = 0.6 if j == 0 else 0.6 + w0 + (j - 1) * cw
                w = (w0 if j == 0 else cw) - 0.08
                if isinstance(c, dict):
                    blank(x, y, w, per - 0.08, c["a"])
                else:
                    b = box(s, x, y, w, per - 0.08, fill=C["soft"] if j == 0 else white, line=None if j == 0 else line)
                    text(s, 0, 0, 0, 0, c, shape=b, bold=j == 0, anchor=MSO_ANCHOR.MIDDLE, size=fit_pt(c, w - 0.2, per - 0.2, 18, 10))
    elif t == "spot":
        n = len(a["lines"]); per = room / n
        for i, ln in enumerate(a["lines"]):
            y = y0 + i * per
            bad = show and ln.get("fix")
            wsb = ws and not show
            b = box(s, 0.6, y, W - 1.2 - (2.1 if wsb else 0), per - 0.12, fill=C["badsoft"] if bad else white, line=C["bad"] if bad else line)
            if wsb:
                blank(W - 2.6, y, 2.0, per - 0.12, "", "Right or wrong?")
            paras = [(f'{i + 1}. {ln["t"]}' + ("  ✗" if bad else ("  ✓" if show else "")), {"color": "bad" if bad else "fg"})]
            if bad:
                paras.append(("Fix: " + ln["fix"], {"color": "good", "bold": True}))
            text(s, 0, 0, 0, 0, paras, shape=b, anchor=MSO_ANCHOR.MIDDLE, size=fit_pt("\n".join(x for x, _ in paras), W - 1.4 - (2.1 if wsb else 0), per - 0.2, 18, 10))
    elif t == "exam":
        m = int(a["marks"])
        box(s, 0.6, y0, W - 1.2, 1.3, fill=white, line=line)
        text(s, 0.8, y0 + 0.05, W - 3.0, 1.2, a["q"], bold=True, anchor=MSO_ANCHOR.MIDDLE, big=22, small=13)
        text(s, W - 2.2, y0 + 0.05, 1.5, 1.2, f"[{m}]", size=24, bold=True, color="accent", align=PP_ALIGN.RIGHT, anchor=MSO_ANCHOR.MIDDLE)
        if show:
            box(s, 0.6, y0 + 1.45, W - 1.2, room - 1.45, fill=C["goodsoft"], line=C["good"])
            text(s, 0.8, y0 + 1.5, W - 1.6, room - 1.55, [("Mark scheme", {"bold": True, "color": "good"})] + [("• " + x, {}) for x in a["ms"]], big=20, small=11)
        elif ws:
            blank(0.6, y0 + 1.45, W - 3.6, room - 1.45, "", "Type your answer here")
            sc = box(s, W - 2.85, y0 + 1.45, 2.25, 1.3, fill=C["goldsoft"], line="D9AD2B")
            sc.name = "ANS"
            text(s, 0, 0, 0, 0, ["My mark", (f"      / {m}", {"size": 22, "bold": True})], shape=sc, size=13, color="gold", anchor=MSO_ANCHOR.MIDDLE, align=PP_ALIGN.CENTER)
        else:
            text(s, 0.6, y0 + 1.6, W - 1.2, 1.0, "Write your answer in your workbook. Then mark it yourself with the mark scheme.", color="muted", big=20, small=14)


# ---------------------------------------------------------------- Workbooks that can't break (Zack, 2026-12-11)
# Google Slides can't lock anything, so everything pupils shouldn't touch becomes each slide's background picture.
# Only the boxes they type in (shapes named "ANS") stay on top. Pictures are made with LibreOffice + pdftoppm, kept in
# .wbcache/ (key: the lesson file + this script), so the deploy only renders a lesson again when it changes.
# No LibreOffice: the workbook stays fully editable, as before.
CACHE = os.path.join(os.path.dirname(os.path.abspath(__file__)), ".wbcache")


def lock_workbook(path, L):
    import shutil, subprocess, tempfile
    if not (shutil.which("soffice") and shutil.which("pdftoppm")):
        return False
    me = open(os.path.abspath(__file__), "rb").read()
    key = hashlib.sha1(json.dumps(L, sort_keys=True, default=str).encode() + me).hexdigest()[:16]
    cdir = os.path.join(CACHE, f'{L["slug"]}-{key}')
    prs = Presentation(path)
    n = len(prs.slides)
    if not (os.path.isdir(cdir) and len(glob.glob(os.path.join(cdir, "p-*.jpg"))) == n):
        os.makedirs(cdir, exist_ok=True)
        bare = Presentation(path)
        for sl in bare.slides:
            for sh in [x for x in sl.shapes if x.name == "ANS"]:
                sh._element.getparent().remove(sh._element)
        with tempfile.TemporaryDirectory() as tmp:
            src = os.path.join(tmp, "bare.pptx")
            bare.save(src)
            subprocess.run(["soffice", "--headless", "--convert-to", "pdf", "--outdir", tmp, src], check=True,
                           stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=240)
            subprocess.run(["pdftoppm", "-r", "110", "-jpeg", "-jpegopt", "quality=88", os.path.join(tmp, "bare.pdf"), os.path.join(tmp, "p")], check=True, timeout=240)
            pics = sorted(glob.glob(os.path.join(tmp, "p-*.jpg")), key=lambda f: int(re.findall(r"(\d+)\.jpg$", f)[0]))
            if len(pics) != n:
                return False
            for old in glob.glob(os.path.join(cdir, "p-*.jpg")):
                os.remove(old)
            for i, f in enumerate(pics, 1):
                shutil.copy(f, os.path.join(cdir, f"p-{i}.jpg"))
        for old in glob.glob(os.path.join(CACHE, f'{L["slug"]}-*')):   # drop pictures of older versions of this lesson
            if old != cdir:
                shutil.rmtree(old, ignore_errors=True)
    for i, sl in enumerate(prs.slides, 1):
        for sh in [x for x in sl.shapes if x.name != "ANS"]:
            sh._element.getparent().remove(sh._element)
        pic = sl.shapes.add_picture(os.path.join(cdir, f"p-{i}.jpg"), 0, 0, prs.slide_width, prs.slide_height)
        pic.name = "Background (locked)"
        tree = sl.shapes._spTree
        tree.remove(pic._element); tree.insert(2, pic._element)
    prs.save(path)
    return True


def make_pptx(L, kind, path, subname, sub_link):
    prs = Presentation()
    prs.slide_width, prs.slide_height = Inches(W), Inches(H)
    site = "https://madebyzack.co.uk"
    head = f'{L["sub"]} {subname} · Lesson {L["n"]}'
    ws = not kind.startswith("slides")
    ans = kind == "worksheet-answers"
    ST = stages(L) if L.get("times") else []
    sid = {x["id"]: i for i, x in enumerate(ST)}
    ki = 1 if kind == "slides-60" else 0
    total = sum(x["m"][ki] for x in ST) or L.get("minutes", 50)
    _plain = globals()["new_slide"]

    def new_slide(prs, title, kicker="", notes="", stage=None, timer=True):
        """A slide with (teaching slides only) the time for this stage top right and the lesson progress strip along the bottom."""
        s = _plain(prs, title, kicker, notes)
        if ws or stage not in sid:
            return s
        i = sid[stage]
        if timer:
            m = ST[i]["m"][ki]
            pill = box(s, W - 2.75, 0.35, 2.15, 0.6, fill=C["goldsoft"], line="D9AD2B")
            text(s, 0, 0, 0, 0, f'{m} minute{"" if m == 1 else "s"}', size=16, bold=True, color="gold", align=PP_ALIGN.CENTER, anchor=MSO_ANCHOR.MIDDLE, shape=pill)
        x = 0.6
        for j, stg in enumerate(ST):
            w = (W - 1.2) * stg["m"][ki] / total
            box(s, x + 0.02, H - 0.62, max(0.05, w - 0.04), 0.12, fill=C["accent"] if j <= i else C["line"], radius=False)
            x += w
        text(s, 0.6, H - 0.47, 6, 0.35, f'{ST[i]["n"]}', size=11, color="muted")
        return s

    # Title
    s = new_slide(prs, "", notes=L.get("teacher", ""))
    box(s, 0.6, 1.6, W - 1.2, 3.6, fill=C["soft"])
    text(s, 1, 1.9, W - 2, 0.5, head, size=18, color="muted", bold=True)
    text(s, 1, 2.5, W - 2, 1.5, L["title"], size=44, bold=True, color="accent")
    if ws:
        text(s, 1, 4.1, W - 2, 0.6, "Student workbook" + (": ANSWERS" if ans else ""), size=22, bold=True)
        nm = box(s, 0.6, 5.5, W - 1.2, 0.9, fill=C["white"], line=C["line"])
        nm.name = "ANS"
        text(s, 0, 0, 0, 0, "Name:", size=20, color="muted", shape=nm, anchor=MSO_ANCHOR.MIDDLE)
    else:
        text(s, 1, 4.1, W - 2, 0.6, f'{total} minutes', size=20, color="muted")

    def answer_box(s, x, y, w, h, a):
        b = box(s, x, y, w, h, fill=C["goodsoft"] if ans else C["white"], line=C["good"] if ans else C["line"])
        if not ans:
            b.name = "ANS"
        if ans:
            text(s, 0, 0, 0, 0, a, color="good", shape=b, anchor=MSO_ANCHOR.TOP, size=fit_pt(a, w - 0.2, h - 0.1, 18, 10))
        else:
            text(s, 0, 0, 0, 0, "Type your answer here", color="muted", shape=b, anchor=MSO_ANCHOR.TOP, size=12)

    # Rapid Recall
    ff = L["fastfour"]["questions"]
    if not ws:
        for show in (False, True):
            s = new_slide(prs, "Rapid Recall" + (": answers" if show else ""), "Starter", L.get("teacher", ""), "starter", not show)
            for i, q in enumerate(ff):
                x = 0.6 + (i % 2) * 6.2; y = 1.6 + (i // 2) * 2.7
                box(s, x, y, 5.95, 2.5, fill=C["white"], line=C["line"])
                text(s, x + 0.15, y + 0.1, 5.65, 0.75, f'{i + 1}. {q["q"]}', bold=True, big=18, small=12)
                for j, o in enumerate(ff_options(q)):
                    ok = show and o == q["a"]
                    ob = box(s, x + 0.15 + (j % 2) * 2.85, y + 0.9 + (j // 2) * 0.75, 2.75, 0.65, fill=C["goodsoft"] if ok else C["soft"])
                    text(s, 0, 0, 0, 0, f'{"ABCD"[j]}  {o}', shape=ob, anchor=MSO_ANCHOR.MIDDLE, bold=ok, color="good" if ok else "fg",
                         size=fit_pt(o + "ABC", 2.55, 0.6, 14, 9))
        # go over each answer: one slide a question, with the reason
        for i, q in enumerate(ff):
            s = new_slide(prs, f"Rapid Recall: question {i + 1}", "Starter: go over the answers", "Ask a pupil for the answer and the reason before you move on.", "starter", False)
            box(s, 0.6, 1.6, W - 1.2, 1.3, fill=C["white"], line=C["line"])
            text(s, 0.8, 1.65, W - 1.6, 1.2, q["q"], bold=True, anchor=MSO_ANCHOR.MIDDLE, big=28, small=16)
            for j, o in enumerate(ff_options(q)):
                ok = o == q["a"]
                ob = box(s, 0.6 + (j % 2) * 6.2, 3.1 + (j // 2) * 0.95, 5.95, 0.82, fill=C["goodsoft"] if ok else C["soft"], line=C["good"] if ok else None)
                text(s, 0, 0, 0, 0, f'{"ABCD"[j]}  {o}' + ("  ✓" if ok else ""), shape=ob, anchor=MSO_ANCHOR.MIDDLE, bold=ok, color="good" if ok else "fg", size=fit_pt(o + "ABCD", 5.7, 0.75, 20, 11))
            if q.get("why"):
                box(s, 0.6, 5.15, W - 1.2, 1.2, fill=C["goldsoft"])
                text(s, 0.8, 5.2, W - 1.6, 1.1, "<b>Why?</b> " + q["why"], anchor=MSO_ANCHOR.MIDDLE, big=22, small=13)
    # Aim
    s = new_slide(prs, "What we are learning", head, stage="intro")
    box(s, 0.6, 1.6, W - 1.2, 1.6, fill=C["soft"])
    text(s, 0.8, 1.7, W - 1.6, 1.4, L["aim"], anchor=MSO_ANCHOR.MIDDLE, big=26, small=16)
    for i, c in enumerate(L.get("success", [])):
        lv, _, rest = c.partition(":")
        y = 3.5 + i * 1.15
        box(s, 0.6, y, W - 1.2, 1.0, fill=SOFT.get(lv.strip(), C["white"]))
        text(s, 0.8, y + 0.1, 1.8, 0.8, lv.strip(), size=20, bold=True, color=C.get(lv.strip(), C["fg"]), anchor=MSO_ANCHOR.MIDDLE)
        text(s, 2.6, y + 0.1, W - 3.4, 0.8, rest.strip() or c, anchor=MSO_ANCHOR.MIDDLE, big=20, small=12)
    # Key words
    s = new_slide(prs, "Key words", head, stage="intro", timer=False)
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
    an = 0
    for pi, p in enumerate(L["parts"], 1):
        task = p["task"]
        if not ws:
            s = new_slide(prs, p["title"], f"Part {pi}", p.get("teacher", ""), f"explain{pi}")
            blocks_pptx(s, p.get("explain", []))
            t = p.get("try")
            if t and t.get("embed"):
                s = new_slide(prs, "Try it: " + t.get("label", ""), f"Part {pi}", p.get("teacher", ""), f"try{pi}")
                url = f'{site}{sub_link}#{t["embed"]}'
                b = box(s, 0.6, 1.8, W - 1.2, 3.2, fill=C["soft"])
                text(s, 0, 0, 0, 0, ["Open the live activity on MadeByZack.co.uk", (url, {"color": "accent", "size": 18})], size=26, bold=False,
                     align=PP_ALIGN.CENTER, anchor=MSO_ANCHOR.MIDDLE, shape=b)
                tb = text(s, 0.6, 5.3, W - 1.2, 0.6, "Click here to open it", size=20, bold=True, color="accent", align=PP_ALIGN.CENTER)
                tb.text_frame.paragraphs[0].runs[0].hyperlink.address = url
            for a in p.get("activities", []):
                an += 1
                for show in (False, True):
                    s = new_slide(prs, f'Activity {an}: {a["title"]}' + (": answers" if show else ""), f"Part {pi}" + (": check your work" if show else ""),
                                  a.get("teacher", ""), f"act{an}", not show)
                    act_pptx(s, a, show, f'{L["slug"]}-{an}', False)
            # task: all three levels on one slide
            for show in (False, True):
                s = new_slide(prs, f'Task {pi}: {task.get("title", p["title"])}' + (": model answers" if show else ""), f"Part {pi}",
                              p.get("teacher", "") + ("\nHints: " + " | ".join(q["hint"] for lv in task["levels"] for q in lv["q"] if q.get("hint")) if not show else ""), f"task{pi}", not show)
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
            for a in p.get("activities", []):
                an += 1
                s = new_slide(prs, f'Activity {an}: {a["title"]}', f"Part {pi}: {p['title']}")
                act_pptx(s, a, ans, f'{L["slug"]}-{an}', True)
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
        s = new_slide(prs, "Plenary: exit ticket", head, stage="plenary")
        per = (H - 0.7 - 1.6) / len(ex)
        for i, q in enumerate(ex):
            y = 1.6 + i * per
            text(s, 0.6, y, W - 1.2, 0.55, f'{i + 1}. {q["q"]}', bold=True, big=20, small=12)
            if ws:
                answer_box(s, 0.6, y + 0.6, W - 1.2, per - 0.75, q["a"])
        if not ws:
            s = new_slide(prs, "Exit ticket: answers", head, stage="plenary", timer=False)
            for i, q in enumerate(ex):
                y = 1.6 + i * per
                text(s, 0.6, y, W - 1.2, per - 0.1, [(f'{i + 1}. {q["q"]}', {"bold": True}), (q["a"], {"color": "good"})], big=20, small=12)
    if L.get("success"):
        s = new_slide(prs, "Did we get there?", head, stage="plenary", timer=False)
        text(s, 0.6, 1.5, W - 1.2, 0.5, "Tick each goal you can do now." if ws else "Which goals can you do now? Thumbs up, sideways or down for each.", size=18, color="muted")
        for i, c in enumerate(L["success"]):
            lv, _, rest = c.partition(":")
            y = 2.2 + i * 1.4
            box(s, 0.6, y, W - 1.2, 1.2, fill=SOFT.get(lv.strip(), C["white"]))
            tk = box(s, 0.8, y + 0.3, 0.6, 0.6, fill=C["white"], line=C.get(lv.strip(), C["line"]))
            if ws:
                tk.name = "ANS"   # pupils type a tick or X here
            text(s, 1.6, y + 0.1, 1.8, 1.0, lv.strip(), size=20, bold=True, color=C.get(lv.strip(), C["fg"]), anchor=MSO_ANCHOR.MIDDLE)
            text(s, 3.4, y + 0.1, W - 4.2, 1.0, rest.strip() or c, anchor=MSO_ANCHOR.MIDDLE, big=20, small=12)
    if not ws and L.get("play"):
        s = new_slide(prs, "Play and revise on MadeByZack.co.uk", head)
        for i, x in enumerate(L["play"]):
            y = 1.6 + i * 1.3
            href = site + (sub_link if x["href"] == "sub" else x["href"])
            b = box(s, 0.6, y, W - 1.2, 1.1, fill=C["white"], line=C["line"])
            tb = text(s, 0.8, y + 0.1, W - 1.6, 0.9, [(x["label"], {"bold": True, "color": "accent"}), (x.get("text", ""), {})], big=20, small=12)
            tb.text_frame.paragraphs[0].runs[0].hyperlink.address = href
    prs.save(path)
