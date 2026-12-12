"""Builds the MadeByZack website into the _site folder.

Run:  python3 build.py
All topic structure comes from content/gcse.json. Hand-written concept
content lives in content/pages/<topic>/<concept>.html (optional).
"""
import hashlib, html, json, os, re, shutil
from icons import ICONS, badge, svg
from icons import ICONS as ICON_SET
from ks3_screens import screen as k3_screen, pic as k3_pic
from ks3_art import ART as K3_ART
from tracer import trace_code
import full_lessons

ROOT = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(ROOT, "_site")
DATA = json.load(open(os.path.join(ROOT, "content", "gcse.json"), encoding="utf-8"))
PAGES = os.path.join(ROOT, "content", "pages")
ACTS = DATA["activities"]
QUESTIONS = json.load(open(os.path.join(ROOT, "content", "questions.json"), encoding="utf-8"))
# Cloudflare Web Analytics (cookie-free visitor counts). The token is public (it is in every
# page's HTML). The GitHub variable CF_ANALYTICS_TOKEN can override it.
# Pin Point (assets/pinpoint.js) needs a Google Maps browser key: the GitHub variable GOOGLE_MAPS_KEY.
# Browser keys are seen by every visitor anyway; it only works because Google Cloud limits it to madebyzack.co.uk.
MAPS_KEY = re.sub(r"[^A-Za-z0-9_-]", "", os.environ.get("GOOGLE_MAPS_KEY") or "")
CF_TOKEN = re.sub(r"[^0-9a-fA-F]", "", os.environ.get("CF_ANALYTICS_TOKEN") or "b838c0d69ea84a5ca4e0c67a8b5b4ed1")
CF_JS = ('\n<script defer src="https://static.cloudflareinsights.com/beacon.min.js" '
         f"data-cf-beacon='{{\"token\": \"{CF_TOKEN}\"}}'></script>") if CF_TOKEN else ""
AUTH = json.load(open(os.path.join(ROOT, "content", "auth.json"), encoding="utf-8"))   # sign-in settings (public IDs)
# ONE SWITCH: student sign-in (content/auth.json "student_sign_in"). Off since 2026-12-04 (Zack: GDPR).
# Off = no Sign in button, students signed out on their device, games as guests only. Teachers still sign in at /account/?teacher.
STUDENT_SIGNIN = bool(AUTH.get("student_sign_in", True))
# SECOND SWITCH (content/auth.json "profile_changes"): Change nickname button + /character/ page. Off since 2026-12-08
# (Zack: sign-in back on for students, but no character or name changes yet). Off = no button, /character/ says "coming soon".
PROFILE_CHANGES = bool(AUTH.get("profile_changes", True))
# THIRD SWITCH (content/auth.json "teach_open_preview", Zack 2026-12-11, "for now" so Gemini can test): every visitor
# sees the teacher and admin pages (html.is-teacher is-owner is-preview, site.js) with sample data. Real data stays
# behind the server's sign-in checks. Guests can also host games (backend open.json, written by deploy-api.yml).
TEACH_OPEN = bool(AUTH.get("teach_open_preview", False))
THEMES = DATA.get("themes", [])   # old theme pages, now only redirected
CONCEPTS = {}
_cdir = os.path.join(ROOT, "content", "concepts")
if os.path.isdir(_cdir):
    for _f in sorted(os.listdir(_cdir)):
        if _f.endswith(".json"):
            CONCEPTS.update(json.load(open(os.path.join(_cdir, _f), encoding="utf-8")))

# Exam questions with a table to fill in (truth tables, "complete the table"): give the table an OCR-style grid
# with empty boxes to write in ("?" cells become blank), on the page, in Present mode and on printed papers.
# For "Complete the truth table for P = ..." the completed table is worked out here and added to the mark scheme
# (unless it already has one), and the page's table gets data-tt so students can tap 0/1 and check (site.js).
def _tt_eval(expr, env):
    py = re.sub(r"\bAND\b", " and ", re.sub(r"\bOR\b", " or ", re.sub(r"\bNOT\b", " not ", expr)))
    py = re.sub(r"\b([A-Z])\b", lambda m: str(env[m.group(1)]), py)
    return int(bool(eval(py, {"__builtins__": {}})))

def _tt_prep(q):
    t = q.get("q", "")
    if "<table" not in t:
        return
    def fix(m):
        tbl = m.group(0)
        tbl = re.sub(r"<td>\s*\?\s*</td>", "<td></td>", tbl)
        if "<td></td>" not in tbl:
            return tbl
        return tbl.replace("<td></td>", '<td class="tt-a"></td>').replace('class="tbl"', 'class="tbl tt-ex"', 1)
    t = re.sub(r"<table.*?</table>", fix, t, flags=re.S)
    q["q"] = t
    if not re.search(r"truth table", t, re.I) or "tt-ex" not in t:
        return
    m = re.search(r"([A-Z])\s*=\s*([A-Z() ]*(?:AND|OR|NOT)[A-Z() ]*)", re.sub(r"<[^>]+>", "", t))
    expr = q.get("tt") or (m and m.group(2).strip())
    if not expr:
        return
    tbl = re.search(r"<table.*?</table>", t, re.S).group(0)
    heads = re.findall(r"<th>\s*([A-Z])\s*</th>", tbl)
    if len(heads) < 2:
        return
    ins = heads[:-1]
    try:
        rows = []
        for r in re.findall(r"<tr>(.*?)</tr>", tbl, re.S):
            cells = re.findall(r"<td[^>]*>(.*?)</td>", r)
            if len(cells) != len(heads):
                continue
            env = {k: int(v) for k, v in zip(ins, cells)}
            rows.append([cells[i] for i in range(len(ins))] + [str(_tt_eval(expr, env))])
    except Exception:
        return
    if not rows:
        return
    q["q"] = t.replace('class="tbl tt-ex"', f'class="tbl tt-ex" data-tt="{",".join(r[-1] for r in rows)}"', 1)
    q["ms"] = [m.replace('class="tbl"', 'class="tbl tt-ex"') for m in q["ms"]]
    if not any("<table" in m for m in q["ms"]):
        body = "".join("<tr>" + "".join(f"<td>{c}</td>" for c in r) + "</tr>" for r in rows)
        hd = "".join(f"<th>{h}</th>" for h in heads)
        q["ms"].append(f'Example:<table class="tbl tt-ex"><thead><tr>{hd}</tr></thead><tbody>{body}</tbody></table>')

for _c in CONCEPTS.values():
    for _q in _c.get("q", []):
        _tt_prep(_q)
for _qs in QUESTIONS.values():
    for _q in _qs:
        _tt_prep(_q)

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
    for f in ("build.py", "icons.py", "tracer.py"):
        h.update(open(os.path.join(ROOT, f), "rb").read())
    return h.hexdigest()[:10]
BUILD = _build_id()
# Copyright years for the footer (site started 2026), e.g. "2026" or "2026–2027".
import datetime as _dt
COPY_YEARS = "2026" if _dt.date.today().year <= 2026 else f"2026&ndash;{_dt.date.today().year}"

# One icon per sub topic, topic and theme (icons.py has the set)
SUB_ICON = {"1.1.1": "cpu", "1.1.2": "gauge", "1.1.3": "washer", "1.2.1": "memory", "1.2.2": "hdd", "1.2.3": "ruler",
            "1.2.4": "binary", "1.2.5": "compress", "1.3.1": "network", "1.3.2": "wifi", "1.4.1": "bug", "1.4.2": "lock",
            "1.5.1": "window", "1.5.2": "wrench", "1.6.1": "scales", "2.1.1": "bulb", "2.1.2": "flowchart", "2.1.3": "bars",
            "2.2.1": "code", "2.2.2": "tag", "2.2.3": "grid", "2.3.1": "shieldcheck", "2.3.2": "checklist", "2.4.1": "gate",
            "2.5.1": "translate", "2.5.2": "terminal"}
TOPIC_ICON = {"1.1": "cpu", "1.2": "hdd", "1.3": "network", "1.4": "shield", "1.5": "window", "1.6": "scales",
              "2.1": "flowchart", "2.2": "code", "2.3": "checklist", "2.4": "gate", "2.5": "translate"}
# KS3 topics (the same 11 in each year): Y7.1 .. Y7.11
KS3_ICON = {1: "cpu", 2: "window", 3: "network", 4: "eye", 5: "lock", 6: "binary", 7: "flowchart", 8: "code", 9: "globe", 10: "database", 11: "users"}
def game_icons():
    """Icon drawings for the games' topic picker, so it looks like the topic pages."""
    out = {c: ICON_SET[n] for c, n in {**SUB_ICON, **TOPIC_ICON}.items() if n in ICON_SET}
    out.update({f"ks3.{i}": ICON_SET[n] for i, n in KS3_ICON.items()})
    out["chev"] = ICON_SET["chevdown"]
    return out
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

PLAIN = {
    "1.1.1": "The CPU: how a computer runs instructions", "1.1.2": "What makes a CPU faster",
    "1.1.3": "Embedded systems: computers inside other things", "1.2.1": "Memory: RAM, ROM and virtual memory",
    "1.2.2": "Storage: where files are kept", "1.2.3": "Units: bits, bytes and file sizes",
    "1.2.4": "Binary: how numbers, text, images and sound are stored", "1.2.5": "Compression: making files smaller",
    "1.3.1": "Networks: how computers connect", "1.3.2": "Wired, wireless and the rules for sending data",
    "1.4.1": "Attacks: how systems are threatened", "1.4.2": "Defences: keeping systems safe",
    "1.5.1": "Operating systems: running the computer", "1.5.2": "Utility software: keeping things tidy",
    "1.6.1": "Ethics, laws and the environment", "2.1.1": "Computational thinking: breaking problems down",
    "2.1.2": "Planning algorithms: pseudocode, flowcharts and trace tables", "2.1.3": "Searching and sorting",
    "2.2.1": "Programming basics: variables, if and loops", "2.2.2": "Data types and casting",
    "2.2.3": "More programming: strings, files, arrays, SQL and sub programs", "2.3.1": "Defensive design: programs that are hard to break",
    "2.3.2": "Testing: finding and fixing errors", "2.4.1": "Logic gates and truth tables",
    "2.5.1": "Languages and translators", "2.5.2": "The IDE: tools for writing code",
}


def sub_url(code, anchor=""):
    return f'/gcse/{SUBT[code][0]["id"]}/{code}/' + (f"#{anchor}" if anchor else "")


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
    """items: (id, name) or (id, name, kind). Numbered list; the section you're reading is a solid block that
    opens to show its parts (filled in by site.js). Sections you've already read keep their number, in a soft
    filled circle. Exam practice sits on its own at the bottom (Zack, 2026-12-06: design 1 + layout 3)."""
    rows, exam, n = [], "", 0
    for it in items:
        i, nm, k = (it + ("sub",))[:3]
        if k == "exam":
            exam = f'<a class="toc-exam" href="#{i}">{icon("exam")}<span>{e(nm)}</span></a>'
            continue
        n += 1
        nm = re.sub(r"^[^:]{2,20}:\s+", "", nm)   # "Numbers: binary" reads as "Binary" in the menu
        nm = nm[:1].upper() + nm[1:]
        rows.append(f'<li><a href="#{i}"><span class="tn">{n}</span><span class="tt">{e(nm)}</span></a></li>')
    return (f'<nav class="toc toc-n" aria-label="{e(label)}"><p class="toc-h">{e(label)}<span class="toc-pos"></span></p>'
            f'<ol>{"".join(rows)}</ol>{exam}</nav>')

# What each OCR command word asks for, in plain words. Used for every question's hint.
CMD = {
    "state": ("State", "give a short, clear answer. You don't need to explain it."),
    "give": ("Give", "give a short, clear answer. You don't need to explain it."),
    "identify": ("Identify", "pick out or name the right thing. A short answer is enough."),
    "name": ("Name", "a word or a short phrase is enough."),
    "list": ("List", "write the items one after another. A word or phrase each is enough."),
    "define": ("Define", "give the exact meaning in one clear sentence."),
    "describe": ("Describe", "say what it is like or what happens. Make each point a separate fact."),
    "outline": ("Outline", "give the main points, briefly."),
    "explain": ("Explain", "say what happens <b>and why</b>. Words like \u201cbecause\u201d and \u201cso\u201d help."),
    "compare": ("Compare", "say how the two things are similar or different. Mention both of them in each point."),
    "discuss": ("Discuss", "look at both sides: the good points and the bad points. Finish with a conclusion."),
    "evaluate": ("Evaluate", "weigh up the good and bad points, then say which matters most and why."),
    "recommend": ("Recommend", "choose one option and give reasons for your choice."),
    "justify": ("Justify", "give reasons that back up your answer."),
    "suggest": ("Suggest", "use what you know to give a sensible idea for this situation."),
    "write": ("Write", "write the code or algorithm. OCR Exam Reference Language or Python both get marks."),
    "write-logic": ("Write", "write it with the input letters, AND, OR and NOT. Use brackets to show which part is worked out first."),
    "write-sql": ("Write", "write the SQL. Put SELECT, FROM and WHERE each on its own line."),
    "rewrite": ("Rewrite", "write the code again with the change made. Keep everything else working."),
    "refine": ("Refine", "improve the code so it does what is asked. Keep everything else working."),
    "design": ("Design", "plan the solution: the inputs, what it does with them, and the outputs."),
    "complete": ("Complete", "fill in every gap."),
    "fill": ("Complete", "fill in every gap."),
    "add": ("Add", "add the missing parts to what is already there."),
    "add-bin": ("Add", "work out the binary sum, column by column from the right. Write your carries above."),
    "convert": ("Convert", "change it into the other form. Show your working."),
    "calculate": ("Calculate", "work out the answer. Show your working."),
    "show": ("Show", "show each step of your working, not just the answer."),
    "carry out": ("Carry out", "do each step and show your working."),
    "draw": ("Draw", "use the correct symbols, and label them."),
    "order": ("Put in order", "arrange them from first to last."),
    "decompose": ("Decompose", "break the problem into smaller parts that could each be solved on their own."),
}
SHORT = {"state", "give", "identify", "name", "list", "define", "outline"}
LONG = {"discuss", "evaluate", "recommend", "justify"}
CODE = {"write", "rewrite", "refine", "design"}
WORK = {"convert", "calculate", "show", "carry out", "add-bin"}
_WORDS = "|".join(sorted(CMD, key=len, reverse=True))
_CMD_RE = re.compile(r"(?:^|[.?!:,]\s+)(" + _WORDS + r")\b(?!\s*[=(.\[])|\b(put\b[^.?!]*\binto?\b[^.?!]*\border)|^(how many)\b", re.I)

def command_word(qhtml):
    """The command word that tells students what kind of answer to give."""
    t = strip(qhtml)
    m = _CMD_RE.search(t)
    if not m:
        m = re.search(r"\b(" + _WORDS + r")\b(?!\s*[=(.\[])", t, re.I)
        return m.group(1).lower() if m else None
    if m.group(2):
        return "order"
    if m.group(3):
        return "calculate"
    cw = m.group(1).lower()
    if cw == "add" and re.search(r"\badd\s+(the binary numbers\s+)?[01]{4}", t, re.I):
        return "add-bin"
    if cw == "write" and re.search(r"\bwrite\s+(a|an|the)\s+(logic|Boolean)\s+expression", t, re.I):
        return "write-logic"
    if cw == "write" and re.search(r"\bwrite\s+an?\s+SQL\b", t, re.I):
        return "write-sql"
    return cw

def marks_tip(cw, n):
    mk = f"{n} mark" + ("s" if n != 1 else "")
    if cw in SHORT:
        return f"{mk}: one answer is enough." if n == 1 else f"{mk}: make {n} separate points."
    if cw == "describe":
        return f"{mk}: make {n} separate point" + ("s." if n != 1 else ".")
    if cw == "explain":
        return f"{mk}: one point, with the reason." if n == 1 else f"{mk}: aim for {n} things said, such as a point and then the reason for it."
    if cw == "compare":
        return f"{mk}: each point should mention both things."
    if cw in LONG:
        return f"{mk}: marked by how full and balanced your answer is. Plan it first." if n >= 6 else f"{mk}: give reasons for each point you make."
    if cw == "write-logic":
        return f"{mk}: each correct part earns a mark, so get the gates and the brackets right."
    if cw == "write-sql":
        return f"{mk}: usually one mark for each correct line."
    if cw in CODE:
        return f"{mk}: each part that works earns marks, even if the whole thing isn't perfect."
    if cw in WORK:
        return f"{mk}: for the correct answer." if n == 1 else f"{mk}: your working can earn marks as well as the answer."
    return f"{mk}: check every part before you finish." if n > 1 else ""

def _cap(s):
    return s[:1].upper() + s[1:]

def _ask(t, word):
    """The part of the question after the command word, up to the end of that sentence."""
    m = re.search(r"\b" + re.escape(word) + r"\b\s+(.*?)[.?](?:\s|$)", t, re.I)
    return m.group(1).strip() if m else ""

def sentence_starter(q, cw):
    """A way to begin the answer, so students aren't stuck at a blank space. A question's own
    "starter" field wins; otherwise it is made from the command word and the question's wording."""
    if q.get("starter"):
        return q["starter"]
    if not cw:
        return ""
    t, n = strip(q["q"]), q["marks"]
    if cw == "define" or re.search(r"\bwhat is meant by\b", t, re.I):
        m = re.search(r"(?:define(?: the term)?|what is meant by(?: the term)?)\s+(.+?)[.?](?:\s|$)", t, re.I)
        term = m.group(1).strip() if m else ""
        return f"{e(_cap(term))} means…" + (" For example,…" if n > 1 else "") if term and len(term) < 50 else ""
    if cw in ("state", "give", "identify", "name", "list"):
        if n < 2:
            return ""
        if "difference" in t.lower():
            return "One difference is that… whereas… Another difference is that…"
        return "The first is… The second is…" + (" The third is…" if n >= 3 else "")
    if cw == "explain":
        a = _ask(t, "explain")
        why = re.match(r"why\s+(.+)", a, re.I)
        if why and len(why.group(1)) < 70:
            return f"{e(_cap(why.group(1)))} because…" + (" This means that…" if n > 1 else "")
        if re.match(r"how\b", a, re.I):
            return "It works by… This means that…"
        return "This is because…" + (" This means that…" if n > 1 else "")
    if cw == "describe":
        a = _ask(t, "describe")
        if re.match(r"(how|what happens)\b", a, re.I):
            return "First,… Then,…" + (" Finally,…" if n >= 3 else "")
        return "One point is that…" + (" Also,…" if n > 1 else "")
    if cw == "outline":
        return "The main points are…"
    if cw == "compare":
        m = re.search(r"compare\s+(.+?)\s+and\s+(.+?)(?:\s+in terms of|\s+for\b|[.?,])", t, re.I)
        if m and len(m.group(1)) < 40 and len(m.group(2)) < 40:
            return f"{_cap(m.group(1))}… whereas {m.group(2)}…"
        return "The first one… whereas the second one…"
    if cw in ("discuss", "evaluate"):
        return "One benefit is… because… However, one problem is… because… Overall, I think… because…"
    if cw in ("recommend", "justify"):
        return "I would choose… because… This is better than… because…"
    if cw == "suggest":
        return "They could… This would help because…"
    if cw == "decompose":
        return "Part 1:… Part 2:… Part 3:…"
    if cw == "write-sql":
        return "SELECT…<br>FROM…<br>WHERE…"
    if cw == "write-logic":
        return "Start with the output letter and an equals sign, then build it one gate at a time."
    if cw in CODE:
        return "Start with the inputs, then do the processing, then the outputs. For example: <code>number = input(…)</code>"
    if cw == "convert":
        return "There are… in one…, so I… The answer is…"
    if cw in ("calculate", "show", "carry out"):
        return "Step 1:… Step 2:… So the answer is…"
    return ""

def marking_line(q, points):
    """How the marks are given, when the question doesn't say already."""
    if q.get("guide"):
        return q["guide"]
    n = q["marks"]
    if any(p.lower().startswith(("level", "band")) for p in points):
        return ""
    if len(points) > n:
        return f"1 mark for each point, up to {n}." if n > 1 else "1 mark for any one of these."
    if len(points) == n and n > 1:
        return "1 mark for each point."
    return ""

LEVELS = {1: "Starter", 2: "Core", 3: "Challenge"}

def mark_bands(q):
    """OCR-style mark bands for an extended (8 mark) answer: a small table above the indicative points."""
    if not q.get("bands"):
        return ""
    rows = "".join(f'<tr><td>{f"<b>{e(b[1])}</b><br>" if b[1] else ""}{e(b[0])} mark{"s" if b[0] != "1" else ""}</td><td>{e(b[2])}</td></tr>' for b in q["bands"])
    return f'<p class="ms-bh">Mark bands</p><table class="tbl ms-bands"><tbody>{rows}</tbody></table><p class="ms-bh">Points a good answer might include</p>'

def q_items(qs, start=1):
    out = []
    for n, q in enumerate(qs, start):
        points = [m for m in q["ms"] if not m.startswith("Example:")]
        examples = [m[len("Example:"):] for m in q["ms"] if m.startswith("Example:")]
        ms = "".join(f"<li>{m}</li>" for m in points)
        ex = "".join(f'<p class="ex-h">Example answer</p>{x}' for x in examples)
        line = marking_line(q, points)
        guide = f'<p class="guide">{e(line)}</p>' if line else ""
        acc = "".join(f'<p class="ms-acc"><b>Also accept:</b> {a}</p>' for a in q.get("accept", []))
        rej = "".join(f'<p class="ms-rej"><b>Don\'t accept:</b> {r}</p>' for r in q.get("reject", []))
        bands = mark_bands(q)
        mk = f'{q["marks"]} mark' + ("s" if q["marks"] != 1 else "")
        cw = command_word(q["q"])
        how = ""
        if cw in CMD:
            word, what = CMD[cw]
            tip = marks_tip(cw, q["marks"])
            how = f'<p class="cwtip"><b>{word}</b> means {what}</p>' + (f'<p class="cwtip">{tip}</p>' if tip else "")
        # A fixed row of help buttons, with the boxes they open underneath, so the buttons never move (site.js eqHelp)
        btns, boxes = [], []
        def panel(kind, label, body, cls=None):
            if not body:
                return
            btns.append(f'<button type="button" class="eq-b eq-b-{kind}" data-p="{kind}" aria-expanded="false">{label}</button>')
            boxes.append(f'<div class="{cls or "eq-hint eq-" + kind}" data-p="{kind}" hidden>{body}</div>')
        start = sentence_starter(q, cw)
        panel("tech", "Exam technique", f'<div class="hintb">{how}</div>' if how else "")
        panel("clue", "Hint", f'<div class="hintb"><p>{q["hint"]}</p></div>' if q.get("hint") else "")
        panel("start", "Sentence starter", f'<div class="hintb"><p class="starter">{start}</p></div>' if start else "")
        panel("ms", "Mark scheme", f'{bands}<ul>{ms}</ul>{acc}{rej}' + ex.replace('<pre class="code-ex"', '<pre class="code-ex" data-static') + guide, "eq-ms")
        # Teachers only (CSS shows the button for .is-teacher): the answer built up step by step. Present mode steps through it.
        if q.get("bd"):
            steps = "".join(f'<li class="bd-step"><p class="bd-h">{s["h"]}</p>{s["b"]}</li>' for s in q["bd"]).replace('<pre class="code-ex"', '<pre class="code-ex" data-static')
            panel("bd", "Breakdown", f'<p class="bd-top"><span class="tonly">Teacher only</span></p><ol class="bd-steps">{steps}</ol>', "eq-bd")
        lv = LEVELS.get(q.get("lvl"))
        lvl = f'<span class="eq-lv eq-lv{q["lvl"]}">{lv}</span>' if lv else ""
        out.append(f'''<div class="eq"><div class="eq-top"><span class="eq-n">Question {n}{lvl}</span><span class="eq-m">[{mk}]</span></div>
<div class="eq-q">{q["q"].replace('<pre class="code-ex"', '<pre class="code-ex" data-static')}</div>
<div class="eq-acts"><div class="eq-btns">{"".join(btns)}</div>{"".join(boxes)}</div></div>''')
    return "".join(out)

def exam_practice(groups):
    """All the exam questions for a page, together at the end, grouped by the section they test."""
    if not groups:
        return ""
    n, total, body = 1, 0, []
    for name, qs in groups:
        body.append(f'<h3 class="eqg">{e(name)}</h3>{q_items(qs, n)}')
        n += len(qs)
        total += sum(q["marks"] for q in qs)
    return f'''<section class="exam" id="exam-practice" data-mist><h2>{icon("exam")}Exam practice</h2>
<p class="muted">{n - 1} questions in the style of the OCR exam, {total} marks in total. Try each one, then check the mark scheme.</p>
{"".join(body)}</section>'''

def ref(r, topic_id):
    return r if "/" in r else f"{topic_id}/{r}"

def url(key):
    """Where a small page's content now lives: a section of its sub topic page."""
    t, st, c = where[key]
    return sub_url(st["code"], "c-" + c["slug"])


def old_url(key):
    return f"/gcse/{key}/"


def redirect(path, target, title):
    write(path, f"""<!doctype html>
<html lang="en-GB"><head><meta charset="utf-8"><title>{e(title)} · MadeByZack</title>
<meta name="robots" content="noindex"><link rel="canonical" href="{SITE}{target.split('#')[0]}">
<meta http-equiv="refresh" content="0; url={target}">
<script>location.replace({json.dumps(target)})</script></head>
<body><p>This has moved to <a href="{target}">{e(title)}</a>.</p></body></html>""")


def section_of(key):
    """Which section of its own sub topic page a small page belongs under."""
    t, st, c = where[key]
    ids = [sid for sid, _ in OV[st["code"]][1]]
    head = c.get("overview", "")
    if ":" in head and re.match(r"^\d\.\d\.\d:", head):
        head = head.split(":", 1)[1]
    sid = slugify(head)
    if sid in ids:
        return sid
    words = set(re.findall(r"[a-z]{4,}", c["title"].lower()))
    best = max(OV[st["code"]][1], key=lambda s: len(words & set(re.findall(r"[a-z]{4,}", s[1].lower()))), default=None)
    return best[0] if best else ""


def before_chips(c, topic_id, here):
    """'Before this' buttons: same page links jump straight to the section, others go to that page."""
    if not c["needs"]:
        return ""
    chips_ = []
    for r in c["needs"]:
        k = ref(r, topic_id)
        t2, st2, c2 = where[k]
        href = f'#c-{c2["slug"]}' if st2["code"] == here else url(k)
        other = f'<span class="nc">{e(st2["code"])}</span>' if st2["code"] != here else ""
        chips_.append(f'<a href="{href}">{other}{e(c2["title"])}</a>')
    return '<p class="needs"><span>Before this:</span> ' + "".join(chips_) + "</p>"


def section_extras(sid, keys, shared=()):
    """Key points and key words for the small pages under one section (shown openly),
    plus that section's exam questions, which go together at the end of the page.
    `shared` ideas belong to another page: their key points show here, their questions don't."""
    if not keys and not shared:
        return "", []
    kp, kw, qs, seen = [], [], [], set()
    for k in list(keys) + [x for x in shared if x not in keys]:
        t, st, c = where[k]
        d = CONCEPTS.get(k, {})
        custom = os.path.join(PAGES, t["id"], c["slug"] + ".html")
        if os.path.exists(custom):
            inner = open(custom, encoding="utf-8").read()
        elif d:
            inner = (d.get("vp") or '<ul class="keypoints">' + "".join(f"<li>{p}</li>" for p in d["p"]) + "</ul>") + d.get("x", "") + d.get("check", "")
        else:
            inner = f'<p class="muted">{e(c.get("note") or "Coming soon")}.</p>'
        if k not in keys:
            kp.append(f'<div class="kpc"><h3>{e(c["title"])}</h3><p class="needs"><span>Taught in more depth on:</span> <a href="{url(k)}"><span class="nc">{e(st["code"])}</span>{e(PLAIN[st["code"]])}</a></p>{inner}</div>')
        else:
            kp.append(f'<div class="kpc" id="c-{c["slug"]}"><h3>{e(c["title"])}</h3>{before_chips(c, t["id"], st["code"])}{inner}</div>')
        for a, b in d.get("k", []):
            if a.lower() not in seen:
                seen.add(a.lower())
                kw.append((a, b))
        if k in keys:
            qs += d.get("q", [])
    words = ""
    if kw:
        cards = "".join(f'<button type="button" class="reveal kwr"><span class="rq">{e(a)}</span><span class="ra">{b}</span></button>' for a, b in kw)
        words = (f'<div class="kwbox blk b-words">{blk_head("words")}'
                 f'<p class="muted small">Say what each one means, then tap to check.</p><div class="reveals">{cards}</div></div>')
    return f'<div class="more blk b-points">{blk_head("points")}{"".join(kp)}</div>{words}', qs


# ---- layout -----------------------------------------------------------------
# ---- settings menu (text size, colours, reading options) ---------------------
HEAD_JS = """<script>(function(){var d=document.documentElement,s={};d.classList.add("js");try{s=JSON.parse(localStorage.getItem("mbz-settings")||"{}");if(!s.size&&localStorage.getItem("mbz-big")==="1")s.size="4"}catch(e){}
["size","font","spacing","motion","contrast","tint"].forEach(function(k){if(s[k])d.setAttribute("data-"+k,s[k])});
d.setAttribute("data-mode",s.look==="light"||s.look==="dark"?s.look:(window.matchMedia&&matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"));
if(s.font==="easy"){var l=document.createElement("link");l.rel="stylesheet";l.id="easyfont";l.href="https://fonts.googleapis.com/css2?family=Atkinson+Hyperlegible:wght@400;700&display=swap";document.head.appendChild(l)}})()</script>"""

GEAR = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>'

def _seg(name, legend, opts, hint=""):
    items = "".join(f'<label><input type="radio" name="{name}" value="{v}"><span>{lab}</span></label>' for v, lab in opts)
    hint = f'<p class="sethint">{hint}</p>' if hint else ""
    return f'<fieldset class="set"><legend>{legend}</legend><div class="seg">{items}</div>{hint}</fieldset>'

_SIZES = [("1", "Small"), ("", "Normal"), ("3", "Large"), ("4", "Larger"), ("5", "Largest")]
SETTINGS_HTML = (
    f'<div class="settings"><button type="button" class="tool setbtn" id="setbtn" aria-expanded="false" aria-controls="setpanel" title="Settings: text size, colours and easy-read font">{GEAR}<span class="sr">Settings: text size, colours and easy-read font</span></button>'
    '<div class="setpanel" id="setpanel" role="dialog" aria-label="Settings" hidden><form id="setform">'
    + _seg("size", "Text size", [(v, f'<span class="sz sz{i}" aria-hidden="true">A</span><span class="sr">{n}</span>') for i, (v, n) in enumerate(_SIZES, 1)])
    + _seg("look", "Colours", [("", "Auto"), ("light", "Light"), ("dark", "Dark")], "Auto follows your device.")
    + _seg("tint", "Page tint", [("", "None"), ("cream", "Cream"), ("blue", "Blue"), ("yellow", "Yellow")], "Some people find a tinted page easier to read. Light colours only.")
    + _seg("font", "Font", [("", "Standard"), ("easy", "Easy-read")])
    + _seg("spacing", "Spacing", [("", "Normal"), ("wide", "Wider")])
    + '<fieldset class="set"><legend>More</legend>'
      '<label class="tog"><input type="checkbox" name="contrast" value="high"><span>Higher contrast</span></label>'
      '<label class="tog"><input type="checkbox" name="motion" value="reduce"><span>Reduce motion</span></label></fieldset>'
      '<button type="button" class="resetbtn" id="setreset">Reset all</button></form></div></div>'
)

# Short topic names for the breadcrumb trail, so it stays on one line (usability review, 2026-12-12).
CRUMB_SHORT = {"Computer networks, connections and protocols": "Networks", "Ethical, legal, cultural and environmental impacts": "Impacts",
               "Programming languages and IDEs": "Languages and IDEs", "Producing robust programs": "Robust programs",
               "Programming fundamentals": "Programming"}

def crumb_label(n):
    if n == "Home":
        return f'{svg("home")}<span class="sr">Home</span>'
    if n.startswith("GCSE: "):
        return f'GCSE <span class="route">{e(n[6:])}</span>'
    m = re.match(r"(\d\.\d) (.+)$", n)
    if m:  # topic: on a phone only the code shows, to keep the trail short
        return f'{m.group(1)}<span class="cn"> {e(CRUMB_SHORT.get(m.group(2), m.group(2)))}</span>'
    return e(n)

def crumb_nav(crumbs):
    parts = [f'<a href="{u}">{crumb_label(n)}</a>' if u else f'<span aria-current="page">{crumb_label(n)}</span>' for n, u in crumbs]
    return '<nav class="crumbs" aria-label="Breadcrumb">' + f'<span class="sep" aria-hidden="true">{svg("chevright")}</span>'.join(parts) + "</nav>"

# The main menu: (key, link, label, icon, what it is). Add a new feature here and it shows as a button in the
# header (a row of buttons under the bar on phones) and in the footer. No drop-downs: each button just opens its page. Add a card for it in build_home too.
HAS_GAMES = os.path.isdir(os.path.join(ROOT, "content", "games"))
NAV = [("home", "/", "Home", "home", "The start page."),
       ("gcse", "/study/", "Learn", "book", "Pick KS3 (Years 7 to 9) or KS4 GCSE (Years 10 and 11)."),
       ("revise", "/revise/", "Practise", "pen", "Ready-made exam papers and topic tests, or build your own.")]
if HAS_GAMES:
    NAV.append(("play", "/play/", "Play", "play", "Quiz games: join your class's live game, or practise on your own."))
NAV.append(("code", "/code/", "Code", "terminal", "Learn Python, HTML and CSS step by step, or write your own code in the editor."))
# Dotpath (was Code Bot): taken off the top menu again 2026-12-09 (Zack): only a tile on Play ("Play on your own").
# Games pupils play on their own (no teacher, no code): tiles on /play/ under "Play on your own".
# Add a new one (e.g. the typing game) as one more entry: [link, icon, name, one line].
# [link, icon, name, short line, scene id in assets/gamecards.js, label]. No link = a "Coming soon" tile.
SOLO_GAMES = [["/play/dotpath/", svg("route"), "Dotpath", "You are the computer. 200 levels.", "codebot", "Logic puzzle"],
              ["/type/", svg("keyboard"), "Type Trek", "Learn the keys, then race.", "typing", "Typing"]]
# Teach (2026-12-09, Zack picked layout A): gold, only signed-in teachers see it (CSS .is-teacher .t-nav). Not in the footer.
# Teachers get their own top menu instead of the pupil one (Zack picked "menus named after jobs", 2026-12-11; mockups in
# project files screenshots/site-structure/). Same look, different buttons. Built into every page; CSS shows one set:
# .p-nav for pupils and guests, .t-nav when html.is-teacher, .o-nav also needs html.is-owner (My day is admin only for now).
TNAV = [("myday", "/my-day/", "My day", "calendar", "o"),
        ("teach", "/teach/", "Lessons", "book", ""),
        ("host", "/play/host/", "Games", "play", ""),
        ("classes", "/classes/", "Classes", "users", ""),
        ("gcse", "/study/", "Library", "layers", "")]
# Host: no longer a top menu button (Zack's report, 2026-12-10). Teachers reach it from the Teach page's big choices.

# Look C "Colour band" (Zack picked 2026-12-12, docs/design-rules.md): white logo mark on the purple bar,
# and a Pupil / Teacher switch that only signed-in teachers see (site.js remembers it in mbz-navview).
BRANDMARK = ('<span class="brandmark" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" '
             'stroke-linecap="round"><circle cx="6" cy="17" r="2"/><circle cx="18" cy="7" r="2"/><path d="M8 17h4a3 3 0 0 0 3-3v-4a3 3 0 0 1 3-3"/></svg></span>')
VIEW_SWITCH = ('<div class="viewsw" role="group" aria-label="Menu">'
               '<button type="button" data-view="pupil" aria-pressed="false">Pupil</button>'
               '<button type="button" data-view="teacher" aria-pressed="true">Teacher</button></div>')
TONLY = f'<span class="tonly">{svg("key")}Teacher only</span>'
def page(title, body, crumbs=(), desc="", nav=None, head="", main_cls="", full_title=None, index=True):
    """crumbs: [(name, link)], the last one is this page (link None).
    full_title: the whole <title> for search results (default "title · MadeByZack").
    index=False keeps the page out of Google and the sitemap."""
    doc_title = full_title or f"{title} · MadeByZack"
    desc = desc or DEFAULT_DESC
    seo = (f'\n<link rel="canonical" href="{SITE}__PATH__">'
           f'\n<meta property="og:type" content="website"><meta property="og:site_name" content="MadeByZack">'
           f'\n<meta property="og:title" content="{e(doc_title)}"><meta property="og:description" content="{e(desc)}">'
           f'\n<meta property="og:url" content="{SITE}__PATH__"><meta property="og:image" content="{SITE}/assets/images/icon-512.png">'
           f'\n<meta property="og:locale" content="en_GB"><meta name="twitter:card" content="summary">'
           '\n<link rel="apple-touch-icon" href="/assets/images/icon-180.png">')
    if not index:
        seo += '\n<meta name="robots" content="noindex">'
    elif len(crumbs) > 1:   # breadcrumb trail in Google results
        items = [{"@type": "ListItem", "position": i + 1, "name": strip(title if i == len(crumbs) - 1 else n),
                  **({"item": SITE + u} if u and "#" not in u else {})} for i, (n, u) in enumerate(crumbs)]
        seo += ('\n<script type="application/ld+json">' + json.dumps(
            {"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": items}) + "</script>")
    if GOOGLE_VERIFY:
        seo += f'\n<meta name="google-site-verification" content="{e(GOOGLE_VERIFY)}">'
    head = seo + head
    crumb_html = ""
    if crumbs:
        parent = [u for n, u in crumbs if u][-1]
        back = f'<a class="backbtn" href="{parent}">{svg("arrowleft")}<span>Back</span></a>'
        crumb_html = f'<div class="locbar">{back}<div class="trail">{crumb_nav(crumbs)}</div></div>'
    if nav is None:
        nav = "gcse" if any(n.startswith(("GCSE", "KS4 GCSE")) for n, u in crumbs) else ""
    def navlink(key, href, label, who="p"):
        cur = ' aria-current="page"' if nav == key else ""
        cls = ' class="t-nav o-nav"' if who == "o" else ' class="t-nav"' if who == "t" else ' class="p-nav"'
        return f'<a href="{href}"{cls}{cur}>{label}</a>'
    mainnav = "".join(navlink(k, h, f'{svg(i)}<span>{e(l)}</span>') for k, h, l, i, d in NAV if k != "home")   # no Home button: the logo goes home (Zack, 2026-12-09)
    mainnav += "".join(navlink(k, h, f'{svg(i)}<span>{e(l)}</span>', w or "t") for k, h, l, i, w in TNAV)
    foot = "".join(f'<a href="{h}">{e(l)}</a>' for k, h, l, i, d in NAV)
    search_btn = (f'<div class="hsearch" id="hsearch"><form class="hsform" action="/search/" role="search">{svg("search")}'
                  '<input type="search" name="q" id="hsq" placeholder="Search topics" aria-label="Search the site" autocomplete="off" enterkeyhint="search"></form>'
                  '<div class="hspanel" id="hspanel" hidden><p class="hsstatus" id="hsstatus" aria-live="polite"></p><ul class="hsres" id="hsres"></ul>'
                  f'<a class="hsall" id="hsall" href="/search/">{svg("search")}<span>See all results</span></a></div></div>'
                  f'<button type="button" class="tool hsbtn" id="hsbtn" aria-expanded="false" aria-controls="hsearch">{svg("search")}<span class="sr">Search</span></button>')
    acc_btn = acc_js = ""
    if AUTH.get("api") or nav == "account":   # sign-in only shows once it has been set up
        acur = ' aria-current="page"' if nav == "account" else ""
        # student sign-in off: the button is a "Teacher login" (Zack, 2026-12-07); signed-in teachers get their face (avatar.js)
        href, lbl = ("/account/", "Sign in") if STUDENT_SIGNIN else ("/account/?teacher", "Teacher login")
        acc_btn = f'<a class="tool acctool" id="acctool" href="{href}" title="{lbl}"{acur}>{svg("user")}<span class="lbl">{lbl}</span></a>' if AUTH.get("api") else ""
        acc_js = ("" if STUDENT_SIGNIN else "\n<script>window.MBZ_SIGNIN=false</script>") + ("" if PROFILE_CHANGES else "\n<script>window.MBZ_PROFILE=false</script>")
        if AUTH.get("api"):   # Zack's admin settings (banner, game and sign-in switches), set on /admin/ (assets/sitecfg.js)
            acc_js += f'\n<script src="/assets/sitecfg.js?v={BUILD}" data-api="{e(AUTH["api"])}"></script>'
        acc_js += f'\n<script src="/assets/account.js?v={BUILD}"></script>'
        if AUTH.get("api"):   # pixel character + XP in the top bar (avatar.js)
            acc_js += (f'\n<script>window.MBZ_BADGES={BADGE_NAMES}</script>'
                       f'\n<script src="/assets/avatar.js?v={BUILD}" data-api="{e(AUTH["api"])}"></script>'
                       f'\n<script src="/assets/reports.js?v={BUILD}" data-api="{e(AUTH["api"])}"></script>')
    return f"""<!doctype html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<script>if(/[?&]embed=/.test(location.search))document.documentElement.classList.add("embed")</script>
<title>{e(doc_title)}</title>
<meta name="description" content="{e(desc)}">
<link rel="icon" href="/assets/images/icon-64.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Lexend:wght@300;400;500;600&family=JetBrains+Mono:wght@500&display=swap">
<link rel="stylesheet" href="/assets/site.css?v={BUILD}">{head}
{HEAD_JS}{CF_JS}
</head>
<body>
<div class="progress" aria-hidden="true"><span id="progress"></span></div>
<a class="skip" href="#main">Skip to content</a>
<header class="top" id="mbzbar"><div class="inner topbar">
  <a class="brand" href="/" aria-label="MadeByZack home">{BRANDMARK}<span>MadeByZack</span></a>
  <nav class="mainnav" aria-label="Main">{mainnav}</nav>
  <div class="tools">{VIEW_SWITCH}{search_btn}{acc_btn}{SETTINGS_HTML}</div>
</div></header>
<main id="main" class="inner{(" " + main_cls) if main_cls else ""}">
{crumb_html}
{body}
</main>
<footer class="inner foot"><nav aria-label="Footer">{foot}<a href="/search/">Search</a><a href="/privacy/">Privacy</a></nav><p>Made by Zack for KS3 Computing and KS4 GCSE Computer Science (J277).</p><p class="copy">&copy; {COPY_YEARS} Zack Brittain. All rights reserved.</p></footer>
{"<script>window.MBZ_OPEN=true</script>" if TEACH_OPEN else ""}<script src="/assets/site.js?v={BUILD}" data-build="{BUILD}"></script>{acc_js}
<script>(function(){{try{{var m=/[?&]teachernotes=(on|off)/.exec(location.search);if(m)localStorage.setItem("mbz-teachernotes",m[1]==="on"?"1":"0");if(localStorage.getItem("mbz-teachernotes")==="1"){{var t=document.createElement("script");t.src="/assets/notes.js?v={BUILD}";document.body.appendChild(t)}}}}catch(e){{}}}})()</script>
</body>
</html>
"""

# Zack dislikes the → character (it can show as an emoji): use the matching line icon instead.
ARROW = svg("arrowright").replace('class="ico" viewBox="0 0 24 24" aria-hidden="true"', 'class="ico arr" viewBox="0 0 24 24" role="img" aria-label="to"')

def no_arrow_chars(text):
    if "\u2192" not in text:
        return text
    text = re.sub(r"<title>.*?</title>", lambda m: m.group(0).replace("\u2192", "to"), text, flags=re.S)
    return re.sub(r"<[^>]*>|[^<]+", lambda m: m.group(0).replace("\u2192", "to") if m.group(0)[0] == "<" else m.group(0).replace("\u2192", ARROW), text)

def _element_end(text, i):
    """Index just after the element that starts at text[i] (matching nested tags of the same name)."""
    tag = re.match(r"<(\w+)", text[i:]).group(1)
    depth, pos = 0, i
    for m in re.finditer(r"<(/?)%s\b[^>]*?(/?)>" % tag, text[i:]):
        if m.group(2):
            continue
        depth += -1 if m.group(1) else 1
        if depth == 0:
            return i + m.end()
    return len(text)

def try_blocks(text):
    """Each 'Try it' label, its instruction and the activity after it, boxed together so the task is clear."""
    out, pos = [], 0
    for m in re.finditer(r'<p class="tryit">Try it</p>\s*(<p class="lead">(.*?)</p>)?\s*', text, re.S):
        if m.start() < pos:
            continue
        j = m.end()
        if not re.match(r"<(div|ul|ol|svg)\b", text[j:]):
            continue
        end = _element_end(text, j)
        lead = f'<p class="trylead">{m.group(2)}</p>' if m.group(2) else ""
        out.append(text[pos:m.start()])
        out.append(f'<div class="tryblock blk b-try">{blk_head("try", "p")}{lead}{text[j:end]}</div>')
        pos = end
    out.append(text[pos:])
    return "".join(out)

def code_blocks(text):
    """Python examples that run become step-through code with a trace table; the rest get line numbers."""
    def one(m):
        attrs, body = m.group(1), m.group(2)
        code = html.unescape(re.sub(r"<[^>]+>", "", body)).strip("\n")
        a = dict(re.findall(r'data-(setup|inputs)="([^"]*)"', attrs))
        t = None if "data-static" in attrs else trace_code(code, html.unescape(a.get("setup", "")), [x for x in html.unescape(a.get("inputs", "")).split("|") if x] if a.get("inputs") else ())
        lines = body.strip("\n").split("\n")
        # code that already carries its own line numbers (01, 02 ...) for "which line" questions: don't number it twice
        if all(re.match(r"\s*\d{1,2}\s", l) for l in lines if l.strip()):
            return f'<pre class="code-ex">{body.strip(chr(10))}</pre>'
        nums = "".join(f'<span class="ln">{l}</span>\n' for l in lines)
        if not t:
            return f'<pre class="code-ex numbered">{nums}</pre>'
        data = json.dumps(t, ensure_ascii=False).replace("</", "<\\/")
        return f'<div class="trace" data-trace><script type="application/json">{data}</script><pre class="code-ex numbered">{nums}</pre></div>'
    return re.sub(r'<pre class="code-ex"([^>]*)>(.*?)</pre>', one, text, flags=re.S)

SITE = "https://madebyzack.co.uk"
DEFAULT_DESC = "Free KS4 GCSE Computer Science (J277) revision: visual notes, interactives, exam questions with mark schemes, and live quiz games for the classroom."
SITEMAP = []   # pages Google should find, filled in by write()
# Teacher, admin and personal pages: always kept out of Google (SEO thread, 2026-12-11)
PRIVATE_AREAS = ("teach/", "admin/", "settings/", "reports/", "my-day/", "account/", "coins/", "character/")
# Google Search Console: paste the code from its "HTML tag" option here (only the content="..." part)
GOOGLE_VERIFY = os.environ.get("GOOGLE_SITE_VERIFICATION", "")


def write_seo_files():
    """robots.txt and sitemap.xml, so search engines can find every page."""
    urls = "".join(f"<url><loc>{SITE}{p}</loc></url>\n" for p in sorted(SITEMAP))
    with open(os.path.join(OUT, "sitemap.xml"), "w", encoding="utf-8") as f:
        f.write(f'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n{urls}</urlset>\n')
    with open(os.path.join(OUT, "robots.txt"), "w", encoding="utf-8") as f:
        f.write(f"User-agent: *\nAllow: /\n\nSitemap: {SITE}/sitemap.xml\n")
    # Google Search Console ownership file (Zack, 2026-12-11): must stay at the site root
    with open(os.path.join(OUT, "google3d894cfbc415e11f.html"), "w", encoding="utf-8") as f:
        f.write("google-site-verification: google3d894cfbc415e11f.html")


def write(path, text):
    full = os.path.join(OUT, path.strip("/"), "index.html") if not path.endswith(".html") else os.path.join(OUT, path.strip("/"))
    os.makedirs(os.path.dirname(full), exist_ok=True)
    if "__PATH__" in text:   # page(): fill in this page's own address (canonical, og:url)
        text = text.replace("__PATH__", "/" + path.lstrip("/"))
        if path.lstrip("/").startswith(PRIVATE_AREAS) and 'name="robots" content="noindex"' not in text:
            text = text.replace("<title>", '<meta name="robots" content="noindex">\n<title>', 1)
        if 'name="robots" content="noindex"' not in text:
            SITEMAP.append(path)
    with open(full, "w", encoding="utf-8") as f:
        f.write(no_arrow_chars(render_icons(try_blocks(code_blocks(text)))))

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
    """search.json: one entry per topic, sub topic page and small page (now a section of its sub topic page).
    y type · t title · c where it sits · u link · n spec code · w key words · d key word meanings
    · s page sections [id, heading, text] · b main text · q exam question wording."""
    idx = []
    for t in DATA["topics"]:
        idx.append({"y": "Topic", "t": t["name"], "c": f'Paper {t["paper"]}', "u": f'/gcse/#{t["id"]}', "n": t["code"],
                    "b": " ".join(f'{PLAIN[st["code"]]} {st["name"]}' for st in t["subtopics"])})
    for t, st in SUBS:
        idx.append({"y": "Page", "t": PLAIN[st["code"]], "c": f'KS4 GCSE: {st["name"]}', "u": sub_url(st["code"]),
                    "n": st["code"], "b": st["name"] + " " + st.get("summary", ""), "s": ov_sections(st["code"]),
                    "q": qtext(QUESTIONS.get(st["code"], []))})
    for k in order:
        t, st, c = where[k]
        d = CONCEPTS.get(k, {})
        idx.append({"y": "Key points", "t": c["title"], "c": f'{st["code"]} {PLAIN[st["code"]]}', "u": url(k), "n": st["code"],
                    "w": [a for a, b in d.get("k", [])], "d": " ".join(b for a, b in d.get("k", [])),
                    "b": strip(" ".join(d.get("p", [])) + " " + d.get("x", "")), "q": qtext(d.get("q", []))})
    idx += ks3_search()
    with open(os.path.join(OUT, "assets", "search.json"), "w", encoding="utf-8") as f:
        json.dump(idx, f, ensure_ascii=False, separators=(",", ":"))
    tries = "".join(f'<a class="trychip" href="/search/?q={e(w)}">{e(w)}</a>' for w in ["binary", "RAM", "wifi", "phishing", "bubble sort", "SQL", "1.2.4"])
    body = f"""<h1>Search</h1>
{search_form()}
<p class="muted small" id="search-status" aria-live="polite">Type a word to find topics, pages and key points.</p>
<div class="tries" id="search-tries"><span class="muted small">Try:</span>{tries}</div>
<ol class="results" id="search-results"></ol>"""
    write("/search/", page("Search", body, [("Home", "/"), ("Search", None)], nav="search", index=False, desc="Search MadeByZack."))

def build_settings():
    """/admin/: the admin page (Zack, 2026-12-11; was /settings/ until 2026-12-12, renamed so it isn't mixed up with
    the settings gear; /settings/ and /reports/ redirect). Every admin-only tool is gathered here and nowhere else:
    Reports, Rapid Recall, Brittcoins, sign-ups (timetable card removed 2026-12-12, Zack: Admin is for global changes
    to games, the site and users; the timetable stays at /my-day/). Only admins (html.is-owner, site.js) see it; everyone else
    gets a polite "not available". The APIs still check admin on the server. Not the settings gear (text size etc.)."""
    tiles = [("/admin/reports/", "checklist", "Reports", "Bugs and ideas sent from the site"),
             ("/teach/rapid-recall/", "zap", "Rapid Recall", "Starter quiz in Google Forms"),
             ("/coins/", "coin", "Brittcoins", "Where pupils' coins come from"),
             # Link only: the plan itself stays private (this repo is public). Zack, 2026-12-12.
             ("https://claude.ai/artifact/HTxPFTwVrMHdy1QB3dCKw9", "file", "Business plan", "Your private plan, opens in a new tab")]
    ext = lambda h: ' target="_blank" rel="noopener"' if h.startswith("http") else ""
    tl = "".join(f'<a class="ad-tile" href="{h}"{ext(h)}>{svg(i)}<b>{t}</b><span>{d}</span></a>' for h, i, t, d in tiles)
    body = f'''<div class="tc-out ad-out"><div class="tc-hero">{badge("key", "lg")}<div><h1>Not available</h1><p>Sorry, this page is not available.</p></div></div>
<p class="lede"><a href="/">Go to the home page</a></p></div>
<div class="tc-in ad-in adm">
<div class="tc-top"><h1>{svg("key")}<span>Admin</span></h1></div>
<p class="muted">Only you see this page.</p>
<nav class="ad-tiles" aria-label="Admin tools">{tl}</nav>
<section id="ad-over" class="ad-sec" aria-labelledby="ad-over-h"><h2 id="ad-over-h">{svg("users")}<span>Users</span></h2><div class="ad-nums" id="ad-nums"><p class="muted">Loading...</p></div></section>
<section id="avstyle" class="ad-sec" aria-labelledby="avs-h"><h2 id="avs-h">{svg("user")}<span>Character style</span></h2>
<p class="muted">How characters look on every page and in every game. Everyone sees a change within a few minutes. Undo is in Site settings below.</p><div id="avs-app"></div></section>
<section id="signups" class="su-box"></section>
<section id="ad-set" class="ad-sec" aria-labelledby="ad-set-h"><h2 id="ad-set-h">{svg("cog")}<span>Site settings</span></h2>
<p class="muted">Change these any time, no code push needed. Undo goes back one change at a time. If the server can't be reached, the site uses the normal values.</p>
<div id="ad-app"><p class="muted">Loading...</p></div></section>
</div><script src="/assets/classes.js?v={BUILD}" defer></script><script src="/assets/admin.js?v={BUILD}" defer></script>'''
    write("/admin/", page("Admin", body, [("Home", "/"), ("Admin", None)], nav="account", index=False, main_cls="tcwide",
                             desc="Admin tools."))
    redirect("/settings/", "/admin/", "Admin")


def build_reports():
    """/admin/reports/: admin only list of bug and addition reports made with the gold Report button (assets/reports.js)."""
    body = f'''<h1>Reports {TONLY}</h1>
<p class="lede">Bugs and additions you report from any page: press <b>Alt+T</b> (<b>Option+T</b> on a Mac), or use <b>Report a bug or idea</b> in the settings gear. Each one keeps a picture (press <b>Pick an area</b> to drag a box round just the bit you mean) and exactly what was on screen. Tick the boxes to copy, mark complete, archive or delete several at once, or press <b>Edit</b> to change one. See also the <a href="/coins/">Brittcoin log</a>.</p>
<p class="rpl-empty" id="rpl-msg" role="status" hidden></p>
<div id="rpl"></div>
<script src="/assets/reports-list.js?v={BUILD}" defer></script>'''
    write("/admin/reports/", page("Reports", body, [("Home", "/"), ("Admin", "/admin/"), ("Reports", None)], nav="account",
                            index=False, desc="Teacher only list of bug and idea reports."))
    redirect("/reports/", "/admin/reports/", "Reports")


def build_coins():
    """/coins/: teacher only Brittcoin log, every award added up by source and every purchase by item type (assets/coins.js, docs/brittcoins.md)."""
    body = f'''<h1>Brittcoin log {TONLY}</h1>
<p class="lede">Where students' Brittcoins come from and what they spend them on, added up over every account. Use it to keep prices and rewards balanced.</p>
<div id="coins"></div>
<script src="/assets/coins.js?v={BUILD}" defer></script>'''
    write("/coins/", page("Brittcoin log", body, [("Home", "/"), ("Admin", "/admin/"), ("Brittcoin log", None)], nav="account",
                            index=False, desc="Teacher only log of Brittcoin rewards and spending."))

def rich(h):
    """Question or mark scheme HTML for the exam builder: icons drawn, code shown plain with line numbers."""
    return no_arrow_chars(render_icons(code_blocks(h.replace('<pre class="code-ex"', '<pre class="code-ex" data-static'))))

def build_revise():
    """/revise/: the exam builder (assets/revise.js). Tick topics and a mark total, the site picks questions
    from the topic pages' exam questions, then prints an exam paper and a separate mark scheme."""
    bank = {}
    for k in order:
        bank.setdefault(where[k][1]["code"], []).extend(CONCEPTS.get(k, {}).get("q", []))
    for code, qs in QUESTIONS.items():
        bank.setdefault(code, []).extend(qs)
    out = {}
    for code, qs in bank.items():
        rows = []
        for q in qs:
            # a question that leans on the one before it ("the array above") can't stand alone on a paper
            if re.search(r"\b(array|table|code|algorithm|program) above\b", q["q"]) and not re.search(r"<pre|<table", q["q"]):
                continue
            points = [m for m in q["ms"] if not m.startswith("Example:")]
            row = {"m": q["marks"], "q": rich(q["q"]), "ms": [rich(m) for m in points]}
            if q.get("hint"):
                row["h"] = rich(q["hint"])
            if q.get("bd"):   # teacher breakdown, shown one step at a time in Present and in the PowerPoint
                row["bd"] = rich('<ol class="bd-steps">' + "".join(f'<li class="bd-step"><p class="bd-h">{st["h"]}</p>{st["b"]}</li>' for st in q["bd"]) + "</ol>")
            if q.get("bands"):
                row["b"] = mark_bands(q)
            ex = [rich(m[len("Example:"):]) for m in q["ms"] if m.startswith("Example:")]
            line = marking_line(q, points)
            for key, val in (("ex", ex), ("g", line), ("a", [rich(a) for a in q.get("accept", [])]), ("r", [rich(r) for r in q.get("reject", [])])):
                if val:
                    row[key] = val
            rows.append(row)
        out[code] = rows
    with open(os.path.join(OUT, "assets", "revise-bank.json"), "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, separators=(",", ":"))
    ico = lambda n: f'<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">{ICON_SET[n]}</svg>' if n in ICON_SET else ""
    topics = [{"code": t["code"], "name": t["name"], "paper": t["paper"], "ico": ico(TOPIC_ICON.get(t["code"], "")),
               "subs": [{"code": st["code"], "name": PLAIN.get(st["code"], st["name"]), "ico": ico(SUB_ICON.get(st["code"], "")),
                         "n": len(out.get(st["code"], [])), "marks": sum(q["m"] for q in out.get(st["code"], []))}
                        for st in t["subtopics"] if out.get(st["code"])]} for t in DATA["topics"]]
    cfg = json.dumps({"bank": f"/assets/revise-bank.json?v={BUILD}", "topics": topics, "urls": {st["code"]: sub_url(st["code"]) for t, st in SUBS},
                      "ico": {n: ico(n) for n in ("dice", "printer", "cycle", "checklist", "pen", "clock", "link", "cpu", "code", "eye", "eyeoff", "arrowleft", "arrowright", "checkcircle", "file", "target", "wrench", "folder", "laptop", "monitor", "chevdown")}},
                     ensure_ascii=False).replace("</", "<\\/")
    n_q = sum(len(v) for v in out.values())
    body = f'''<div class="h1i">{badge("pen", "lg")}<h1>Practise</h1></div>
<p class="lede">GCSE exam papers and topic tests. Ready to print, present or do on screen. Questions are picked fresh from over {n_q // 100 * 100}, so no two papers are the same.</p>
<div class="rv-ks3 p-only"><span class="rv-ks3-ic">{svg("book")}</span><div><b>In Years 7, 8 or 9?</b><span>These are GCSE papers. Learn your KS3 topics, or play a game.</span></div><a class="btn" href="/ks3/">KS3 topics</a><a class="btn" href="/play/">Play</a></div>
<div id="rv" class="rv"><p>Loading...</p></div>
<p class="tzone t-show"><span class="tonly">{svg("key")}Teacher only</span><span>Lessons with animations to show the class, and your own lessons, are in Teach.</span><a href="/teach/#lessons">Teach</a></p>
<p class="muted small rv-ocr">Want the real thing? OCR's own past papers and mark schemes are on the <a href="https://www.ocr.org.uk/qualifications/gcse/computer-science-j277-from-2020/assessment/" rel="noopener">OCR J277 website</a>.</p>
<script>window.MBZ_REVISE={cfg}</script><script src="/assets/qr.js?v={BUILD}" defer></script><script src="/assets/revise.js?v={BUILD}" defer></script>'''
    write("/revise/", page("Practise", body, [("Home", "/"), ("Practise", None)], nav="revise", full_title="GCSE Computer Science practice exam papers (OCR J277) · MadeByZack",
                           desc="Build your own GCSE Computer Science exam paper from the topics you pick, with a separate mark scheme."))

HOME_LD = ('\n<script type="application/ld+json">' + json.dumps({
    "@context": "https://schema.org", "@type": "WebSite", "name": "MadeByZack", "url": SITE + "/",
    "description": "KS4 GCSE Computer Science (J277) revision and classroom quiz games."}) + "</script>")


# Ready-made lessons (2026-12-09): teacher slides made of exam-style questions, each with a "Show it" animation
# (any site interactive) and an OCR-style mark scheme. Slides live in content/lessons/<slug>.html (see the note
# at the top of exam-skills.html); assets/lesson.js runs the page, the full screen Present view and the PowerPoint.
LESSONS = [
    {"slug": "exam-skills", "title": "Exam skills: algorithms, logic and the CPU", "icon": "target",
     "desc": "Exam-style questions on searching, sorting, trace tables, logic gates, Boolean expressions, CPU registers and CPU performance, each with an animation and a mark scheme."},
]


# Full lessons (2026-12-11): one JSON file per lesson in content/lessons/full/, built by full_lessons.py into a lesson
# page, teaching slides, a student worksheet and worksheet answers (PowerPoint, opens in Google Slides).
FULL_LESSONS = full_lessons.load(ROOT)


def build_full_lessons():
    ctx = {"e": e, "svg": svg, "badge": badge, "page": page, "write": write, "sub_url": sub_url, "BUILD": BUILD, "OUT": OUT,
           "subname": lambda c: PLAIN.get(c, SUBT[c][1]["name"]).split(":")[0]}
    full_lessons.build(ctx, FULL_LESSONS)
    if not full_lessons.HAVE_PPTX:
        print("Full lessons: python-pptx is not installed, so the PowerPoint downloads were skipped (pip install python-pptx)")
    print(f"Full lessons: {len(FULL_LESSONS)}")


TEACH_COLS = ["c1", "c2", "c3", "c4", "c5", "c6"]


def teach_topics():
    """The 11 OCR topics for the Teach page and lesson builder: code, short name, icon drawing, colour."""
    short = {"1.1": "CPU", "1.2": "Memory", "1.3": "Networks", "1.4": "Security", "1.5": "Software", "1.6": "Ethics",
             "2.1": "Algorithms", "2.2": "Programming", "2.3": "Robust code", "2.4": "Logic", "2.5": "Languages"}
    return [{"code": t["code"], "name": short.get(t["code"], t["name"]), "full": t["name"], "ico": svg(TOPIC_ICON[t["code"]]),
             "col": TEACH_COLS[i % 6], "subs": [[st["code"], PLAIN.get(st["code"], st["name"]).split(":")[0]] for st in t["subtopics"]]}
            for i, t in enumerate(DATA["topics"])]


MD_ICONS = ["users", "calendar", "pen", "checkcircle", "eye", "plus", "arrowleft", "arrowright", "book", "clock", "xcircle", "link", "play", "file", "layers", "list", "monitor", "target"]


def md_cfg():
    """Settings for assets/myday.js: icons, and (2026-12-10) the things a teacher can pick for a lesson:
    ready-made lessons, GCSE topic pages, KS3 pages, code lessons and teacher tools."""
    gcse = [{"c": t["code"], "n": t["name"], "s": [[c, n, sub_url(c)] for c, n in t["subs"]]} for t in teach_topics()]
    k3 = json.load(open(os.path.join(ROOT, "content", "ks3.json"), encoding="utf-8"))
    ks3 = [[t["name"], f'/ks3/learn/{t["slug"]}/', t.get("years", []), {y: v.get("goals", []) for y, v in (t.get("y") or {}).items()}] for t in k3.get("learn", [])]
    ks3 += [[p["name"], k3_card_url(p["slug"]), p.get("years", [])] for p in k3.get("make", [])]
    code = [[f'{L["name"]}: {x["title"]}', f'/code/{L["id"]}/{x["slug"]}/'] for L in json.load(open(os.path.join(ROOT, "content", "learn.json"), encoding="utf-8"))["langs"] for x in L.get("lessons", [])]
    tools = [["Exam builder", "/revise/", "exam"], ["Rapid Recall starter", "/teach/rapid-recall/", "exam"], ["Host a game", "/play/host/", "game"],
             ["Type Trek typing", "/type/", "game"], ["Dotpath", "/play/dotpath/", "game"], ["Code editor", "/code/", "page"]]
    cfg = {"ico": {k: svg(k) for k in MD_ICONS}, "gcse": gcse, "ks3": ks3, "code": code, "tools": tools,
           "ready": [[ls["title"], f'/lessons/{ls["slug"]}/'] for ls in LESSONS] + [[f'{L["sub"]} lesson {L["n"]}: {L["title"]}', L["url"]] for L in FULL_LESSONS], "tb": f"/assets/teach-bank.json?v={BUILD}"}
    return json.dumps(cfg, ensure_ascii=False).replace("</", "<\\/")


def my_day_js():
    """The scripts for the timetable (full page /my-day/, and the small card that used to be on the admin page)."""
    return f'<script>window.MBZ_MD={md_cfg()}</script><script src="/assets/qr.js?v={BUILD}" defer></script><script src="/assets/myday.js?v={BUILD}" defer></script>'


def build_my_day():
    """/my-day/: each teacher's own private timetable (Zack's at first, 2026-12-09; every teacher since 2026-12-10).
    Html.is-teacher shows it. The timetable is NOT in this public repo: it is saved on the teacher's account
    (GET/POST /timetable). Day view = a list of the day (mockup B), Week view = a board of the week (mockup C).
    Tap a class to pick a lesson or materials for it (resources, tt.res). Scheme of work view: units and lessons
    per year, with resources for each lesson. Mockups: project files screenshots/timetable/. assets/myday.js"""
    body = f'''<div class="md-out tc-out"><div class="tc-hero">{badge("calendar", "lg")}<div><h1>My timetable</h1><p>This page is for teachers.</p></div></div>
<p class="lede">Each teacher has their own private timetable here. <a href="/account/?teacher">Sign in as a teacher</a>.
If you were already signed in, sign out and sign in again once.</p></div>
<div class="md-in"><div id="md"><p>Loading your timetable...</p></div></div>
{my_day_js()}'''
    write("/my-day/", page("My timetable", body, (), nav="myday", index=False, main_cls="tcwide mdmain",
                           desc="Private teacher timetable."))


def build_teach():
    """Teach (2026-12-09, Zack picked layout A + the softer look; mockups in project files screenshots/teacher-section/).
    /teach/          gold teacher home: doors (Lessons, Exams, Host a game, Brittcoins, Reports) and the lessons list
                     (ready-made LESSONS + the teacher's own, filtered by round topic buttons). assets/teach.js
    /teach/build/    Build a lesson (wizard, one step per screen): 1 topic, 2 pick slides (animated questions from the ready-made lessons, exam bank questions,
                     your own slide), 2 put in order, 3 save and use (Present, PowerPoint, Share). assets/teach.js
    /teach/lesson/#d=...  plays any built lesson (the lesson lives in the link). assets/teach-view.js puts the slides
                     together, then assets/lesson.js runs it exactly like a ready-made lesson.
    Own lessons are kept in localStorage mbz-teach-lessons and, when signed in, on the account (GET/POST /lessons).
    Ready-made lessons: slides in content/lessons/<slug>.html (list in LESSONS), each ls-q has data-topic + data-title."""
    cards, pool, anim = [], [], []
    for ls in LESSONS:
        text = open(os.path.join(ROOT, "content", "lessons", ls["slug"] + ".html"), encoding="utf-8").read()
        text = re.sub(r"<!--.*?-->", "", text, flags=re.S)
        text = re.sub(r'(<section class="ls-s ls-part"[^>]*data-icon="([a-z]+)"[^>]*>\s*<h2)>', lambda m: m.group(1).replace(f' data-icon="{m.group(2)}"', "") + f' class="hi">{badge(m.group(2))}', text)
        n_q = text.count('class="ls-s ls-q"')
        marks = sum(int(m) for m in re.findall(r'<span class="ls-mk">\[(\d+)\]</span>', text))
        tops = re.findall(r'class="ls-s ls-q"[^>]*data-topic="(\d\.\d)', text)
        ls["n"], ls["marks"], ls["top"] = n_q, marks, (max(set(tops), key=tops.count) if tops else "")
        # every question slide, for the builder and the lesson player
        for n, m in enumerate(re.finditer(r'<section class="ls-s ls-q"(.*?)</section>', text, flags=re.S), 1):
            sid = f"a:{ls['slug']}:{n}"
            attrs = m.group(1)
            ti = re.search(r'data-title="([^"]*)"', attrs); tp = re.search(r'data-topic="([^"]*)"', attrs)
            mk = sum(int(x) for x in re.findall(r'<span class="ls-mk">\[(\d+)\]</span>', m.group(0)))
            anim.append({"id": sid, "t": ti.group(1) if ti else f"Question {n}", "sub": tp.group(1) if tp else "", "m": mk})
            pool.append(m.group(0).replace('<section class="ls-s ls-q"', f'<section class="ls-s ls-q" data-id="{sid}"', 1))
        body = f'''<div class="h1i">{badge(ls["icon"], "lg")}<h1>{e(ls["title"])}</h1></div>
<p class="lede">{n_q} exam-style questions, {marks} marks. Answer, watch it happen, then mark it.</p>
<div class="ls-bar tbar" role="toolbar" aria-label="Teacher tools"></div>
<div class="ls" id="ls" data-title="{e(ls["title"])}">
{text}
</div>
<script src="/assets/lesson.js?v={BUILD}" defer></script>'''
        write(f"/lessons/{ls['slug']}/", page(ls["title"], body, [("Home", "/"), ("Lessons", "/teach/"), (ls["title"], None)], nav="teach", desc=ls["desc"]))
    redirect("/lessons/", "/teach/#lessons", "Teach")
    topics = teach_topics()
    ready = [{"slug": ls["slug"], "t": ls["title"], "n": ls["n"], "m": ls["marks"], "top": ls["top"]} for ls in LESSONS]
    # Explanations: every overview section of every sub topic page (shown in the lesson in a frame, ?embed=<id>)
    # Each section is cut into slide-sized parts: the explanation (i), each Try it activity (t1, t2..), each Key points card (k).
    # The lesson shows a part in a frame: <sub page>?embed=<id>&part=<part> (site.js "Embed").
    expl = []
    tag = lambda h: re.sub(r"<[^>]+>", "", h).strip()
    for t, st in SUBS:
        c = st["code"]
        html = open(os.path.join(OUT, sub_url(c).strip("/"), "index.html"), encoding="utf-8").read()
        secs = list(re.finditer(r'<section class="ov" id="([\w-]+)"><h2[^>]*>(.*?)</h2>', html, flags=re.S))
        for n, m in enumerate(secs):
            body = html[m.end():secs[n + 1].start() if n + 1 < len(secs) else html.find("</main>")]
            name = tag(m.group(2))
            expl.append({"id": f"e:{c}:{m.group(1)}:i", "t": name, "sub": c, "k": "e"})
            tries = len(re.findall(r'class="tryblock[ "]', body))
            for i in range(tries):
                expl.append({"id": f"e:{c}:{m.group(1)}:t{i + 1}", "t": f"{name}: Try it" + (f" {i + 1}" if tries > 1 else ""), "sub": c, "k": "t"})
            for k in re.finditer(r'<div class="kpc" id="(c-[\w-]+)"[^>]*>(.*?)</h\d>', body, flags=re.S):
                expl.append({"id": f"e:{c}:{k.group(1)}:k", "t": f"Key points: {tag(re.sub(r'.*<h[1-6][^>]*>', '', k.group(2), flags=re.S))}", "sub": c, "k": "k"})
    # Ready-made lesson for every sub topic: its explanations, up to 2 worked examples, up to 4 exam questions
    rbank = json.load(open(os.path.join(OUT, "assets", "revise-bank.json"), encoding="utf-8"))
    built = []
    for t, st in SUBS:
        c = st["code"]; qs = rbank.get(c, [])
        ex = []
        for x in expl:   # each section's explanation and its first Try it
            if x["sub"] == c and (x["k"] == "e" or x["id"].endswith(":t1")) and len(ex) < 8: ex.append(x["id"])
        we = [f"w:{c}:{i}" for i, q in enumerate(qs) if q.get("bd")]
        we = we[:1] + we[len(we) // 2:len(we) // 2 + 1] if len(we) > 2 else we
        plain = [(i, q) for i, q in enumerate(qs) if not q.get("bd")]
        pick = []
        for lo, hi in [(1, 2), (2, 3), (3, 5), (6, 9)]:
            got = [i for i, q in plain if lo <= q["m"] <= hi and f"q:{c}:{i}" not in pick]
            if got: pick.append(f"q:{c}:{got[len(got) // 2]}")
        a = [x["id"] for x in anim if x["sub"] == c][:2]
        slides = ex + we + a + pick
        if len(slides) >= 3:
            built.append({"t": f"{c} {PLAIN.get(c, st['name']).split(':')[0]}", "top": t["code"], "sub": c, "s": slides})
    with open(os.path.join(OUT, "assets", "teach-bank.json"), "w", encoding="utf-8") as fh:
        json.dump({"anim": anim, "expl": expl, "built": built}, fh, ensure_ascii=False, separators=(",", ":"))
    full = [{"url": L["url"], "sub": L["sub"], "n": L["n"], "t": L["title"]} for L in FULL_LESSONS]
    cfg = json.dumps({"topics": topics, "ready": ready, "full": full, "bank": f"/assets/revise-bank.json?v={BUILD}", "anim": f"/assets/teach-bank.json?v={BUILD}",
                      "ico": {k: svg(k) for k in ["plus", "checkcircle", "play", "file", "pen", "monitor", "link", "printer", "layers", "xcircle", "chevdown", "arrowleft", "arrowright", "book", "text", "folder", "bulb", "stairs", "eye", "list", "copy", "zap", "users", "chevright"]}},
                     ensure_ascii=False).replace("</", "<\\/")
    js = f'<script>window.MBZ_TEACH={cfg}</script><script src="/assets/teach.js?v={BUILD}" defer></script><script src="/assets/assign.js?v={BUILD}" defer></script>'
    out = f'''<div class="tc-out"><div class="tc-hero">{badge("monitor", "lg")}<div><h1>Lessons</h1><p>This part of the site is for teachers.</p></div></div>
<div class="tp-grid">{"".join(f'<div class="tp-tile"><span class="tp-ic">{svg(i)}</span><b>{t}</b><span>{d}</span></div>' for i, t, d in (
    ("book", "Ready-made lessons", "A lesson for every GCSE topic, with animations to show the class."),
    ("file", "Exam papers", "Full papers and topic tests to print, present or set on screen."),
    ("play", "Class games", "Host a quiz game on the board; pupils join with a code."),
    ("users", "Classes", "See your classes and how each pupil is doing.")))}</div>
<p class="tp-go"><a class="btn" href="/account/?teacher&back=%2Fteach%2F">Teacher sign in</a><a class="btn ghost" href="/join/">Sign up free</a></p></div>'''
    # Lessons page (Zack picked mockups A + C, 2026-12-11; screenshots/teach-revamp/): one tab row. My lessons = Build a lesson
    # box (Start blank, From a topic, Copy a ready-made) then the teacher's lessons. Ready-made = topic list, and each topic shows
    # its full lessons, question sets, a topic test and games. Papers and tests is a second tab in the same layout (teach.js drawPapers). Rapid Recall is no longer a tab (Zack 2026-12-12: it is a Starter inside a lesson; Admin keeps a link). Drawn by assets/teach.js.
    tab = lambda key, icon, t, href="": (f'<a class="tl-tab" href="{href}">{svg(icon)}<span>{t}</span></a>' if href else
                                          f'<button type="button" class="tl-tab" data-tab="{key}">{svg(icon)}<span>{t}</span></button>')
    body = f'''{out}<div class="tc-in tl">
<div class="tl-top"><h1>{svg("book")}<span>Lessons</span></h1></div>
<nav class="tl-tabs" aria-label="Lessons">{tab("ready", "book", "Lessons")}{tab("papers", "file", "Papers and tests")}</nav>
<div id="tc-list"><p>Loading lessons...</p></div>
</div>{js}'''
    write("/teach/", page("Lessons", body, [("Home", "/"), ("Lessons", None)], nav="teach", index=False, main_cls="tcwide",
                          desc="Teachers: ready-made lessons, build your own lessons, present exams, host games."))
    build_my_day()
    body = f'''{out}<div class="tc-in"><h1>Build a lesson</h1><div id="tc-build"><p>Loading...</p></div></div>{js}'''
    write("/teach/build/", page("Build a lesson", body, [("Home", "/"), ("Lessons", "/teach/"), ("Build a lesson", None)], nav="teach", index=False, main_cls="tcwide",
                                desc="Build a lesson from exam questions and animations."))
    view_cfg = json.dumps({"bank": f"/assets/revise-bank.json?v={BUILD}", "subs": {c: n for t in topics for c, n in t["subs"]},
                           "urls": {st["code"]: sub_url(st["code"]) for t, st in SUBS}, "tb": f"/assets/teach-bank.json?v={BUILD}"}, ensure_ascii=False)
    body = f'''<div class="h1i">{badge("book", "lg")}<h1 id="tv-title">Lesson</h1></div>
<p class="lede" id="tv-lede"></p>
<div class="ls-bar tbar" role="toolbar" aria-label="Teacher tools"><a class="stepbtn tv-edit" href="/teach/build/">{svg("pen")}<span>Edit a copy</span></a></div>
<div class="ls" id="ls" data-title="Lesson"></div>
<div id="tv-pool" hidden>
{chr(10).join(pool)}
</div>
<script>window.MBZ_TV={view_cfg}</script><script src="/assets/teach-view.js?v={BUILD}" defer></script><script src="/assets/lesson.js?v={BUILD}" defer></script>'''
    write("/teach/lesson/", page("Lesson", body, [("Home", "/"), ("Lessons", "/teach/"), ("Lesson", None)], nav="teach", index=False,
                                 desc="A lesson of exam-style questions with animations and mark schemes."))


# Home page (2026-12-12, Zack picked version B of the mockups in project files screenshots/homepage/).
# One page that changes with who is looking (assets/home.js sets data-who on #hp): guest, pupil or teacher.
# Everything sits on one two-column grid so the boxes line up. The featured game uses its animated banner
# scene from assets/gamecards.js; change HOME_FEATURE to feature another game (id = a SCENES id there).
HOME_FEATURE = ("fort", "Fort Fight", "Snowball battles that run on right answers.", "/play/")

def gc_css():
    """The game picker scene rules from game.css (anything mentioning gc), so the home banner can play a scene
    without loading the whole game stylesheet."""
    css = open(os.path.join(ROOT, "assets", "game.css"), encoding="utf-8").read()
    css = re.sub(r"/\*.*?\*/", "", css, flags=re.S)
    out, i, n = [], 0, len(css)
    while i < n:
        j = css.find("{", i)
        if j < 0: break
        depth, k = 1, j + 1
        while k < n and depth:
            depth += {"{": 1, "}": -1}.get(css[k], 0); k += 1
        block = css[i:k].strip()
        if "gc" in block[:css[i:k].find("{") + 1] or (block.startswith("@keyframes gc")):
            out.append(block)
        elif block.startswith("@media") and ".gc" in block:
            out.append(block)
        i = k
    return "\n".join(out)

def build_home():
    def door(href, icon, title, line, colour, anim, extra=""):
        return (f'<a class="hp-door {anim}" href="{href}" style="--c:{colour}"><span class="hp-ic">{svg(icon)}{extra}</span>'
                f'<span class="hp-dt"><b>{e(title)}</b><span>{e(line)}</span></span></a>')
    pupil = "".join([door("/study/", "book", "Learn", "Topics explained with pictures", "var(--k-learn)", "a-flip"),
                     door("/revise/", "target", "Practise", "Exam papers and topic tests", "var(--k-exam)", "a-aim"),
                     door("/play/", "play", "Play", "Class quiz games", "var(--k-quiz)", "a-pulse"),
                     door("/code/", "code", "Code", "Python, HTML and CSS", "var(--k-flash)", "a-type")])
    teach = "".join([door("/teach/", "layers", "Lessons", "Build a lesson or set one for a class", "var(--gold)", "a-stack"),
                     door("/play/host/", "play", "Host a game", "Your class joins with a code", "var(--k-quiz)", "a-pulse"),
                     door("/classes/", "users", "Classes", "Class codes and pupils", "var(--k-flash)", "a-wave"),
                     door("/revise/", "checklist", "Exam papers", "Print, present or set a paper", "var(--k-exam)", "a-tick")])
    gid, gname, gline, glink = HOME_FEATURE
    feat = (f'<a class="hp-feat" href="{glink}"><span class="hp-fart" data-scene="{gid}"></span><span class="hp-ftext">'
            f'<span class="hp-new">New this week</span><b>{e(gname)}</b><span>{e(gline)}</span><span class="hp-steps" data-steps="{gid}"></span></span>'
            f'<span class="hp-fgo">Have a look</span></a>')
    code = ('<form class="hp-card hp-code grad-edge" action="/play/" data-code-form><label class="hp-cap" for="hp-code">Got a code?</label>'
            '<p class="hp-small">Type the code on the board.</p>'
            '<input id="hp-code" name="code" class="hp-cin" maxlength="6" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="······" aria-describedby="hp-kinds">'
            f'<span class="hp-kinds" id="hp-kinds"><span>{svg("play")}Game</span><span>{svg("users")}Class</span><span>{svg("book")}Live lesson</span></span>'
            '<p class="hp-msg" role="status" aria-live="polite"></p>'
            '<button type="submit" class="hp-btn">Go</button></form>')
    body = f"""
<section class="hp" id="hp" data-who="guest">
<script>(function(){{try{{var u=JSON.parse(localStorage.getItem("mbz-user")||"null"),t=localStorage.getItem("mbz-session");if(u&&t)document.getElementById("hp").setAttribute("data-who",u.role==="teacher"?"teacher":"pupil")}}catch(e){{}}}})()</script>
<div class="hp-g">
  <h1 class="hp-h span for-guest">What do you want to do?</h1>
  <h1 class="hp-h span for-pupil for-teacher">Hi <span data-nick></span></h1>
  <a class="hp-live span for-pupil" data-live hidden><span class="hp-dot"></span><span class="hp-grow"><b data-live-t></b><span data-live-l></span></span><span class="hp-btn green">Join now</span></a>
  <div class="hp-card hp-carry for-pupil" data-carry><p class="hp-cap">Start here</p>
    <div class="hp-row">{badge("book")}<div class="hp-grow"><b class="hp-big">Pick a topic to learn</b><span class="hp-small">KS3 and KS4 topics, with pictures and things to try.</span></div><a class="hp-btn" href="/study/">Start</a></div></div>
  <div class="hp-card hp-me for-pupil"><span class="hp-av" data-av></span><span class="hp-coins"><span data-coin></span><b data-coins>0</b></span><span class="hp-small">Brittcoins · <span data-badges>0</span> badges</span></div>
  <div class="hp-card hp-today grad-edge gold-edge for-teacher" data-today><p class="hp-cap">Today</p>
    <div class="hp-row">{badge("calendar")}<div class="hp-grow"><b class="hp-big" data-tt-title>Your day</b><span class="hp-small" data-tt-line>Your timetable, lessons and cover in one place.</span></div></div>
    <div class="hp-acts"><a class="hp-btn gold" href="/my-day/" data-tt-go>Open my day</a><a class="hp-btn ghost" href="/play/host/">Host live</a></div></div>
  <div class="hp-card hp-classes for-teacher"><p class="hp-cap">Class codes for the board</p><div data-classes><p class="hp-small">Make a class and its code shows here.</p></div><a class="hp-link" href="/classes/">All classes</a></div>
  <div class="span hp-search grad-edge">{search_form()}</div>
  <div class="hp-doors for-guest for-pupil">{pupil}</div>
  <div class="hp-doors span for-teacher">{teach}</div>
  {code.replace('class="hp-card hp-code', 'class="hp-card hp-code for-guest for-pupil')}
  <div class="hp-card hp-weak span for-pupil" data-weak hidden><p class="hp-cap">Your weakest topic</p>
    <div class="hp-row">{badge("target")}<div class="hp-grow"><b class="hp-big" data-weak-t></b><span class="hp-small" data-weak-l></span></div><a class="hp-btn ghost" data-weak-go>Revise it</a><a class="hp-btn" href="/revise/">Practise</a></div></div>
  <div class="span">{feat}</div>
  <p class="span hp-tlink for-guest"><a href="/account/?teacher">Teachers: sign in</a></p>
</div>
</section>"""
    head = HOME_LD + f'\n<style>{gc_css()}</style>'
    js = f'<script src="/assets/gamecards.js?v={BUILD}" defer></script><script src="/assets/home.js?v={BUILD}" defer></script>'
    write("/", page("Home", body + js, nav="home", full_title="MadeByZack: free KS3 and GCSE Computer Science, quiz games and coding", head=head))

# Anything in a page section that students can tap, sort, step through or play with.
ACTIVITY = re.compile(r'class="tryit"|class="(sim|sorter|stepper|reveal)\b|data-(stepper|explore|sort|order)\b')

def teach_strip(code):
    """Teachers only (Zack 2026-12-12): "Teach this topic" toolbar on a topic page, linking to its full lessons, the
    Lessons library on this topic and a game. Same plain .tbar look as the lesson pages."""
    top = ".".join(code.split(".")[:2])
    fl = [L for L in FULL_LESSONS if L["sub"] == code]
    btns = "".join(f'<a class="stepbtn{" main" if k == 0 else ""}" href="{L["url"]}" title="{e(L["title"])}">{svg("monitor")}<span>Lesson {L["n"]}</span></a>' for k, L in enumerate(fl[:3]))
    btns += f'<a class="stepbtn" href="/teach/#ready={top}">{svg("book")}<span>All lessons</span></a>'
    return f'<div class="tbar t-show tstrip" role="toolbar" aria-label="Teach this topic"><b class="tstrip-h">{svg("key")}Teach this topic</b><span class="tstrip-b">{btns}</span></div>'


def build_subtopic(i, t, st):
    code = st["code"]
    content, secs = OV[code]
    owned = [k for k in order if where[k][1]["code"] == code]
    by_sec = {}
    for k in owned:
        by_sec.setdefault(section_of(k), []).append(k)
    # shared ideas taught on another page (e.g. cache, encryption): show their key points in the matching
    # section here too, so every section has its key points. Their exam questions stay on their own page.
    shared_sec = {}
    for c in st["concepts"]:
        k = c.get("shared")
        if not k or k not in where:
            continue
        if c.get("overview") and slugify(c["overview"]) in dict(secs):
            shared_sec.setdefault(slugify(c["overview"]), []).append(k)
            continue
        words = set(re.findall(r"[a-z]{4,}", where[k][2]["title"].lower()))
        best = max(secs, key=lambda s: len(words & set(re.findall(r"[a-z]{4,}", s[1].lower()))), default=None)
        if best and words & set(re.findall(r"[a-z]{4,}", best[1].lower())):
            shared_sec.setdefault(best[0], []).append(k)
    # each section's key points and key words go just before the section ends; its exam questions go to the end
    parts = re.split(r'(<section class="ov" id="[^"]+">)', content)
    out, groups = [parts[0]], []
    names = dict(secs)
    active = set()   # sections with something to try get the "Try it" icon in the On this page list
    for j in range(1, len(parts), 2):
        sid = re.search(r'id="([^"]+)"', parts[j]).group(1)
        body = parts[j + 1]
        if ACTIVITY.search(body) or "data-trace" in code_blocks(body):
            active.add(sid)
        h2 = body.find("</h2>")
        if h2 >= 0:   # every section starts with its Explain part (block colours match KS3, Zack 2026-12-09)
            body = body[:h2 + 5] + blk_head("explain", "p") + body[h2 + 5:]
        body = re.sub(r'<p class="tip"><b>(?:Common mistake|Watch out):</b>\s*(.*?)</p>',
                      lambda m: blk("watch", f"<p>{m.group(1)[:1].upper()}{m.group(1)[1:]}</p>"), body, flags=re.S)
        body = body.replace('<div class="real">', '<div class="real b-life" data-blk="life">')
        cut = body.rfind("</section>")
        more, qs = section_extras(sid, by_sec.get(sid, []), shared_sec.get(sid, []))
        out.append(parts[j] + body[:cut] + more + body[cut:])
        if qs:
            groups.append((names.get(sid, ""), qs))
    content = "".join(out)
    shared = [c["shared"] for c in st["concepts"] if "shared" in c]
    also = ""
    if shared:
        also = '<p class="needs alsosee"><span>Also useful:</span> ' + "".join(f'<a href="{url(k)}">{e(where[k][2]["title"])}</a>' for k in shared) + "</p>"
    prev = SUBS[i - 1] if i > 0 else None
    nxt = SUBS[i + 1] if i + 1 < len(SUBS) else None
    def link(x, cls, label):
        if not x:
            return "<span></span>"
        return f'<a class="{cls}" href="{sub_url(x[1]["code"])}"><span class="muted small">{label}</span>{e(x[1]["code"])} {e(PLAIN[x[1]["code"]])}</a>'
    items_toc = [("spec", "What you need to know", "spec")] + [(sid, n, "try" if sid in active else "learn") for sid, n in secs]
    if groups:
        items_toc.append(("exam-practice", "Exam practice", "exam"))
    if QUESTIONS.get(code):
        # questions with a "set" (practice sets that go Starter, Core, Challenge) get their own heading, after the mixed ones
        mixed = [q for q in QUESTIONS[code] if not q.get("set")]
        if mixed:
            groups.append(("Mixed questions on the whole page", mixed))
        sets = []
        for q in QUESTIONS[code]:
            if q.get("set") and q["set"] not in sets:
                sets.append(q["set"])
        for name in sets:
            groups.append((name, sorted([q for q in QUESTIONS[code] if q.get("set") == name], key=lambda q: q.get("lvl", 0))))
    exam = exam_practice(groups)
    body = f"""<p class="eyebrow">{e(code)} {e(st["name"])} · Paper {t["paper"]}</p>
<div class="h1i">{badge(SUB_ICON[code], "lg")}<h1>{e(PLAIN[code])}</h1></div>
{teach_strip(code)}
{block_key([k for k in ["explain", "try", "watch", "life", "points", "words", "exam"] if k in ("explain", "exam") or f'b-{k}' in content])}
{toc(items_toc)}
<div class="overview">{content}
{also}
{exam}</div>
<nav class="pager">{link(prev, "prev", "Previous")}{link(nxt, "next", "Next")}</nav>"""
    write(sub_url(code), page(f'{code} {PLAIN[code]}', body, [("Home", "/"), ("KS4 GCSE", "/gcse/"), (f'{t["code"]} {t["name"]}', f'/gcse/#{t["id"]}'), (code, None)],
                              full_title=f'{code} {PLAIN[code]} · OCR GCSE Computer Science J277',
                              desc=f'{code} {st["name"]}: {st.get("summary", "")} KS4 GCSE Computer Science (J277) notes, interactives and exam questions with mark schemes.'))


def sub_card(t, st):
    code = st["code"]
    return (f'<li><a class="subcard" href="{sub_url(code)}">{badge(SUB_ICON[code])}'
            f'<span class="scbody"><span class="sct"><span class="code">{e(code)}</span> {e(PLAIN[code])}</span>'
            f'<span class="scs">OCR: {e(st["name"])}</span></span></a></li>')


def build_course():
    parts = []
    for p, pname in DATA["course"]["papers"].items():
        rows = []
        for t in DATA["topics"]:
            if str(t["paper"]) != p:
                continue
            rows.append(f'''<li class="tgroup" id="{t["id"]}"><h3 class="hi">{badge(TOPIC_ICON[t["code"]], "sm")}<span><span class="code">{e(t["code"])}</span> {e(t["name"])}</span></h3>
<ul class="subcards">{"".join(sub_card(t, st) for st in t["subtopics"])}</ul></li>''')
        parts.append(f'<section class="paper" id="paper-{p}"><h2><span class="eyebrow">Paper {p}</span>{e(pname)}</h2><ol class="tgroups">{"".join(rows)}</ol></section>')
    body = f"""{course_switch("gcse")}
<h1>KS4 GCSE Computer Science</h1>
<p class="lede">OCR J277, in the same order as the specification. Pick a page to start.</p>
{search_form()}
{"".join(parts)}"""
    write("/gcse/", page("KS4 GCSE Computer Science", body, [("Home", "/"), ("Learn", "/study/"), ("KS4 GCSE", None)], full_title="OCR GCSE Computer Science (J277): every topic · MadeByZack",
                          desc="Every KS4 GCSE Computer Science (J277) topic in spec order, from the CPU to programming, with visual notes, interactives and exam questions."))


MS_LOGO = '<svg class="brandlogo" viewBox="0 0 21 21" aria-hidden="true"><path fill="#f25022" d="M1 1h9v9H1z"/><path fill="#7fba00" d="M11 1h9v9h-9z"/><path fill="#00a4ef" d="M1 11h9v9H1z"/><path fill="#ffb900" d="M11 11h9v9h-9z"/></svg>'
GOOGLE_G = ('<svg class="brandlogo" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.6 13.3l7.9 6.2C12.4 13.7 17.7 9.5 24 9.5z"/>'
            '<path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 7l7.4 5.7c4.3-4 6.9-9.9 6.9-17.2z"/>'
            '<path fill="#FBBC05" d="M10.5 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.9-6.1C.9 16.6 0 20.2 0 24s.9 7.4 2.6 10.7l7.9-6.1z"/>'
            '<path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.7c-2.1 1.4-4.8 2.3-8.5 2.3-6.3 0-11.6-4.2-13.5-10l-7.9 6.1C6.6 42.6 14.6 48 24 48z"/></svg>')
def build_account():
    """Sign-in page. Everything is drawn here; assets/account.js switches between the states.
    /account/?teacher shows the teacher sign-in (Google email checked against TEACHER_EMAILS)."""
    cfg = json.dumps({**{k: AUTH.get(k, "") for k in ("api", "google_client_id")}, "student_sign_in": STUDENT_SIGNIN, "profile_changes": PROFILE_CHANGES})
    keep = [("eyeoff", "No name, no email", "We never ask Google for your name, email or photo."),
            ("idcard", "A scrambled ID", "Your account becomes a code that can't be turned back into who you are."),
            ("clock", "Gone after a year", "If you don't sign in for a year, everything is deleted.")]
    keep_html = "".join(f'<li>{svg(i)}<div><b>{e(h)}</b><span>{e(t)}</span></div></li>' for i, h, t in keep)
    # profile_changes off: no nickname changes yet. Always built; account.js shows it when the switch (or Admin setting) is on.
    REROLL = f'<button type="button" class="btn ghost" id="acc-reroll"{"" if PROFILE_CHANGES else " hidden"}>{svg("cycle")}<span>Change nickname</span></button>\n'
    NICKCONFIRM = """  <div class="aconfirm" id="acc-nickconfirm" hidden>
    <p>Get a new random nickname? You can't get this one back.</p>
    <div class="accbtns"><button type="button" class="btn" id="acc-nick-yes">Yes, change it</button>
    <button type="button" class="btn ghost" id="acc-nick-no">Keep this one</button></div>
  </div>
"""
    body = f"""<script>window.MBZ_AUTH={cfg}</script>
<div id="account" class="account">
<section class="acard" data-state="soon">
  <h1>Sign in</h1>
  <p>Signing in is coming soon. Everything on the site works without it.</p>
</section>
<section class="acard" data-state="off" hidden>
  <h1>Signing in is switched off</h1>
  <p>You don't need an account. Every page works without one, and in games you play as a guest with a name you make. Nothing about you is saved.</p>
</section>
<section class="acard" data-state="busy" hidden><h1>Signing you in</h1><p>One moment.</p></section>
<section class="acard" data-state="out" hidden>
  <div class="abadge">{svg("user")}</div>
  <h1 data-view="student">Sign in</h1>
  <h1 data-view="teacher" hidden>Teacher sign in {TONLY}</h1>
  <p data-view="student">Use your own Google account to save your progress, XP and badges. We keep a made-up nickname, never your real name.</p>
  <ul class="acc-why" data-view="student"><li>{svg("checkcircle")}<span>You don't need to sign in to learn, practise or play.</span></li><li>{svg("user")}<span>For your own personal account, not a school login.</span></li></ul>
  <p data-view="teacher" hidden>Only email addresses on the teacher list can sign in here. Your email is checked, then forgotten.</p>
  <p class="accmsg" id="acc-msg" role="status" hidden></p>
  <button type="button" class="signbtn" data-provider="google">{GOOGLE_G}<span>Sign in with Google</span></button>
  <button type="button" class="signbtn" data-provider="microsoft" hidden>{MS_LOGO}<span>Sign in with Microsoft</span></button>
</section>
<section class="acard" data-state="in" hidden>
  <div class="abadge big">{svg("user")}</div>
  <p class="accnew" id="acc-new" hidden>Welcome! This is your nickname.</p>
  <span class="rolepill" id="acc-role">Student</span>
  <p class="nick" id="acc-nick"></p>
  <div class="accbtns" id="acc-btns">
    {REROLL}    <button type="button" class="btn ghost" id="acc-signout">{svg("arrowout")}<span>Sign out</span></button>
  </div>
  <form class="aconfirm tname" id="acc-tname" hidden>
    <label for="acc-tname-in"><b>Your name in games</b></label>
    <input id="acc-tname-in" maxlength="24" autocomplete="off" placeholder="e.g. Mr Brittain">
    <button type="submit" class="btn">Save name</button>
    <p class="accmsg" id="acc-tname-msg" role="status" hidden></p>
  </form>
{NICKCONFIRM}</section>
<section class="keep">
  <h2>What we keep about you</h2>
  <ul class="keeplist">{keep_html}</ul>
  <p><a href="/privacy/">Read the full privacy notice</a></p>
</section>
<section class="accdelete" data-state="in" hidden>
  <button type="button" class="linkbtn" id="acc-delete">Delete my account</button>
  <div class="aconfirm" id="acc-confirm" hidden>
    <p>This deletes your nickname and anything saved with it. It can't be undone.</p>
    <div class="accbtns"><button type="button" class="btn danger" id="acc-delete-yes">Yes, delete it</button>
    <button type="button" class="btn ghost" id="acc-delete-no">No, keep it</button></div>
  </div>
</section>
</div>"""
    write("/account/", page("Sign in", body, [("Home", "/"), ("Sign in", None)], nav="account", index=False, main_cls="tcwide",
                            desc="Sign in to MadeByZack. No name or email is kept."))


CATALOG = json.load(open(os.path.join(ROOT, "backend", "api", "catalog.json"), encoding="utf-8"))
BADGE_NAMES = json.dumps({b["id"]: b["name"] for b in CATALOG["badges"]}, ensure_ascii=False, separators=(",", ":"))


def build_character():
    """/character/: the character maker (stage 3, look version 2), Extras shop, badges (assets/character.js).
    Items, prices and badges come from backend/api/catalog.json, which the API also uses."""
    cat = json.dumps({k: CATALOG[k] for k in ("items", "feats", "xp", "topics", "badges")}, ensure_ascii=False, separators=(",", ":"))
    for t in DATA["topics"]:   # the badge for each topic must list that topic's pages
        want = [st["code"] for st in t["subtopics"]]
        if CATALOG["topics"].get(t["code"]) != want:
            print(f'WARNING: backend/api/catalog.json "topics" {t["code"]} should be {want}')
    # content/auth.json "profile_changes" (or the Admin setting "Nickname and character changes") off: "coming soon" instead.
    # Both are built; the switch is read once the page has loaded (assets/sitecfg.js sets MBZ_PROFILE).
    head = f'\n<link rel="stylesheet" href="/assets/character.css?v={BUILD}">'
    on0 = "true" if PROFILE_CHANGES else "false"
    body = f"""<div class="account" id="cc-soon" hidden><section class="acard"><h1>Characters are coming soon</h1>
<p>Making your own character isn't switched on yet. You still earn Brittcoins and badges while you are signed in.</p></section></div>
<div id="cc" class="cc"><p>Loading your character...</p></div>
<script>window.MBZ_CAT={cat};document.addEventListener("DOMContentLoaded",function(){{var on=typeof window.MBZ_PROFILE==="boolean"?window.MBZ_PROFILE:{on0};
if(!on){{document.getElementById("cc").remove();document.getElementById("cc-soon").hidden=false;return}}var t=document.createElement("script");t.src="/assets/character.js?v={BUILD}";document.body.appendChild(t)}})</script>"""
    write("/character/", page("Your character", body, [("Home", "/"), ("Your character", None)], nav="account", head=head, main_cls="playwide", index=False,
                              desc="Make your character, earn Brittcoins and collect badges."))


def build_join():
    """/join/ sign-up (Zack, 2026-12-11) and /classes/ (teachers' classes and pupils). Drawn by assets/classes.js."""
    js = f'<script src="/assets/classes.js?v={BUILD}" defer></script>'
    write("/join/", page("Join", f'<div id="join-app" class="jt"><h1>Join MadeByZack</h1><p class="muted">Loading...</p></div>{js}', [("Home", "/"), ("Join", None)], nav="account", main_cls="tcwide",
                         desc="Make a free MadeByZack account, for teachers and students."))
    # Since 2026-12-12 /classes/ is one home per class, drawn by assets/myday.js (data-page="classes"); classes.js does codes + pupils.
    cls_body = f'''<div class="md-out tc-out"><div class="tc-hero">{badge("users", "lg")}<div><h1>Classes</h1><p>This page is for teachers.</p></div></div>
<p class="lede">See each class, its next lessons, pupils and settings. <a href="/account/?teacher&back=%2Fclasses%2F">Sign in as a teacher</a> or <a href="/join/">sign up</a>.</p></div>
<div class="md-in"><div id="md" data-page="classes"><p>Loading your classes...</p></div></div>
{js}{my_day_js()}'''
    write("/classes/", page("Classes", cls_body, (), nav="classes", index=False, main_cls="tcwide mdmain",
                            desc="Your classes and pupils."))
    # Pupils' homework from all their classes (2026-12-12); teachers set it on the Classes page.
    write("/homework/", page("Homework", f'<div id="hw-app" class="jt hw"><h1>Homework</h1><p class="muted">Loading...</p></div>{js}', [("Home", "/"), ("Homework", None)], index=False,
                             desc="Homework from your teacher."))


def build_privacy():
    """Privacy notice (also the privacy policy link Google asks for)."""
    body = """<h1>Privacy</h1>
<p class="lede">MadeByZack is a free revision site for KS4 GCSE Computer Science. You can use every page without signing in, and we don't use adverts or tracking cookies.</p>
<h2>If you sign in</h2>
<p>You can sign in with a Google account. We ask Google only to confirm who is signing in. We don't ask for, receive or keep your name, email address or photo.</p>
<p>We keep only:</p>
<ul>
<li><b>A scrambled ID.</b> Made from your account with a secret key, so it can't be turned back into your account.</li>
<li><b>Your nickname</b>, for example "Pixel Panda 42". It is made up from a word list, not from your name.</li>
<li><b>Your character and progress.</b> How your pixel character looks, your Brittcoins (points), your badges, which topic pages you have read, how many exam mark schemes you have checked and how many games you have finished. None of this says who you are.</li>
<li><b>Code you save in the code editor</b>, if you are signed in: your Python, HTML and CSS, so you can carry on at another computer. Don't type personal details (like your full name or address) into your code. If you are not signed in, your code stays only in this browser on this computer and is never sent to us.</li>
<li><b>Whether you are a teacher.</b> Teachers use a separate teacher sign-in. Google shares their email address so we can check it against our teacher list.</li>
<li><b>Your class</b>, if you type a class code from your teacher. Your teacher then sees your nickname, character, Brittcoins, badges and the progress listed above. Nothing else. You can be taken out of a class, or delete your account, at any time. If your teacher sets homework, we keep whether you ticked it as done. A class can be shared by more than one teacher at your school.</li>
<li><b>A date to delete it.</b> If you don't sign in for a year, everything is deleted automatically.</li>
</ul>
<p>If you join a live game such as Bug Hunt, your nickname, answers, guesses that were right and any drawings are kept for 12 hours so your teacher can see how the class did, then deleted automatically.</p>
<p>Later, things you do on the site (such as quiz scores or progress) may be saved with your nickname. These are never sold, shared or used for adverts.</p>
<h2>Teachers who sign up</h2>
<p>Teachers who sign up at <a href="/join/">Join</a> give us their <b>name</b>, <b>email address</b> (from Google), <b>school and town</b>, and <b>what they teach</b>. We use these to check you are a teacher, to set up your account, and to contact you about it (for example sign-in problems, or billing if paid plans come later). We never sell or share them. If we don't approve a sign-up, its details are deleted. Delete your account at any time from <a href="/account/">Sign in</a>, and your details and classes go with it.</p>
<p>Teachers see only what pupils in their own classes have done on this site, shown by nickname.</p>
<h2>Where it is kept</h2>
<p>On Amazon Web Services in London, UK, encrypted. Your browser keeps a sign-in token so you stay signed in for up to 30 days, and your settings (like text size) stay on your device.</p>
<h2>Deleting it</h2>
<p>Go to <a href="/account/">Sign in</a> and choose <b>Delete my account</b>. It is removed straight away. You can also ask your teacher.</p>
<h2>Settings and fonts</h2>
<p>Settings such as text size, and code in the code editor when you are not signed in, are saved only on your device. The site's fonts come from Google Fonts.</p>
<h2>Questions</h2>
<p>Ask your Computer Science teacher, or email the site owner at <a href="mailto:hello@madebyzack.co.uk">hello@madebyzack.co.uk</a>.</p>
<p class="muted">Last updated 12 December 2026.</p>"""
    if not STUDENT_SIGNIN:
        body = body.replace("<h2>If you sign in</h2>", "<h2>Signing in is switched off</h2>\n<p>At the moment students can't sign in. Pupils use the site and its games as guests, and no account is made for them. Nobody needs to sign in to host or play games. Only teachers sign in, for teacher tools such as reports. The notes below say what would be kept if student sign-in is switched on again.</p>\n<h2>If you sign in</h2>")
    write("/privacy/", page("Privacy", body, [("Home", "/"), ("Privacy", None)], nav="", desc="What MadeByZack keeps about you, and how to delete it."))


def build_games():
    """Live quiz games (Bug Hunt): /play/ for students, /play/host/ for teachers.
    Questions come from content/games/bank-*.json: [question, right answer, wrong, wrong, wrong, reason]."""
    bank = {}
    for f in sorted(os.listdir(os.path.join(ROOT, "content", "games"))):
        if f.startswith("bank") and f.endswith(".json"):
            for k, v in json.load(open(os.path.join(ROOT, "content", "games", f), encoding="utf-8")).items():
                if not k.startswith("_"):
                    bank[k] = v
    os.makedirs(os.path.join(OUT, "assets", "games"), exist_ok=True)
    with open(os.path.join(OUT, "assets", "games", "bank.json"), "w", encoding="utf-8") as fh:
        json.dump(bank, fh, ensure_ascii=False, separators=(",", ":"))
    # Pixel Pictures keywords: {sub topic: [[word, other answers, drawing tip, meaning, (hint)], ...]}
    # The teacher's "Show a hint" button shows the meaning with the word itself blanked out,
    # unless the word has its own hint (a 5th entry in draw-terms.json).
    def draw_hint(t):
        names = [t[0]] + (t[1].split("|") if t[1] else [])
        text = t[3]
        for n in sorted(names, key=len, reverse=True):
            if len(n) >= 2:
                text = re.sub(r"\b" + re.escape(n) + r"(e?s)?\b", "___", text, flags=re.I)
        # words that start the same way, e.g. "encrypts" for "encryption"
        # and longer words built from it, e.g. "spyware" for "spy", "cyberbullying" for "bully"
        for n in names:
            for w in n.split():
                if len(w) >= 6:
                    text = re.sub(r"\b" + re.escape(w[:5]) + r"[a-z]*", "___", text, flags=re.I)
                if len(w) >= 5:
                    text = re.sub(r"\b[a-z]*" + re.escape(w) + r"[a-z]*", "___", text, flags=re.I)
                elif len(w) >= 3:
                    text = re.sub(r"\b" + re.escape(w) + r"[a-z]*", "___", text, flags=re.I)
        return text if strip(text).replace("_", "").strip() else ""
    terms = {k: v for k, v in json.load(open(os.path.join(ROOT, "content", "games", "draw-terms.json"), encoding="utf-8")).items() if not k.startswith("_")}
    # Each word also gets the other keywords spelt nearly the same (encryption / decryption), so a
    # small spelling slip is allowed but a different keyword never counts as right
    dnorm = lambda x: re.sub(r"[^a-z0-9]", "", x.lower().replace("&", "and"))
    def ddist(a, b):
        if abs(len(a) - len(b)) > 3: return 9
        prev = list(range(len(b) + 1))
        for i in range(1, len(a) + 1):
            cur = [i]
            for j in range(1, len(b) + 1): cur.append(min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] != b[j - 1])))
            prev = cur
        return prev[-1]
    forms = lambda t: {dnorm(x) for x in [t[0]] + (t[1].split("|") if t[1] else []) if dnorm(x)}
    every = set().union(*[forms(t) for v in terms.values() for t in v])
    for v in terms.values():
        for t in v:
            mine = forms(t)
            gap = {o: min(ddist(m, o) for m in mine) for o in every - mine}
            near = sorted((o for o in gap if any(len(m) >= 4 and ddist(m, o) <= (2 if len(m) >= 9 else 1) + 1 for m in mine)), key=lambda o: (gap[o], o))
            own = t[4] if len(t) > 4 else ""
            t[4:] = ["|".join(near[:12]), own or draw_hint(t)]
    with open(os.path.join(OUT, "assets", "games", "draw.json"), "w", encoding="utf-8") as fh:
        json.dump(terms, fh, ensure_ascii=False, separators=(",", ":"))
    subs = {st["code"]: {"name": st["name"], "short": PLAIN.get(st["code"], st["name"]).split(":")[0], "url": sub_url(st["code"])} for t, st in SUBS}
    topics = [{"code": t["code"], "name": t["name"], "subs": [st["code"] for st in t["subtopics"] if st["code"] in bank]} for t in DATA["topics"]]
    # Sample KS3 question sets (no pages yet): content/games/bank-ks3.json "_topics"
    ks3 = json.load(open(os.path.join(ROOT, "content", "games", "bank-ks3.json"), encoding="utf-8")).get("_topics", [])
    for t in ks3:
        topics.append({"code": t["code"], "name": t["name"], "subs": [c for c, _ in t["subs"] if c in bank]})
        subs.update({c: {"name": n, "short": n, "url": ""} for c, n in t["subs"]})
    # Pixel Pictures topics: the GCSE sub topics that have words, then the KS3 year groups ("_topics" in draw-terms.json)
    draw_raw = json.load(open(os.path.join(ROOT, "content", "games", "draw-terms.json"), encoding="utf-8"))
    draw_topics = [{"code": t["code"], "name": t["name"], "subs": [st["code"] for st in t["subtopics"] if st["code"] in terms]} for t in DATA["topics"]]
    for t in draw_raw.get("_topics", []):
        draw_topics.append({"code": t["code"], "name": t["name"], "subs": [c for c, _ in t["subs"] if c in terms]})
        subs.update({c: {"name": n, "short": n, "url": ""} for c, n in t["subs"]})
    cfg = json.dumps({"api": AUTH.get("api", ""), "drawTopics": draw_topics, "bank": f"/assets/games/bank.json?v={BUILD}", "draw": f"/assets/games/draw.json?v={BUILD}", "subs": subs, "topics": topics,
                      "joinUrl": "MadeByZack.co.uk/play", "ico": game_icons(), "solo": SOLO_GAMES, "mapsKey": MAPS_KEY,
                      "typing": f"/assets/typing/data.json?v={BUILD}"})
    # Solo game pages on the shared game shell (build_bumper) use the same question bank, topic names and icons
    global GAME_BASE
    GAME_BASE = {"bank": f"/assets/games/bank.json?v={BUILD}", "subs": subs, "topics": topics, "ico": game_icons()}
    head = f'\n<link rel="stylesheet" href="/assets/game.css?v={BUILD}">\n<link rel="stylesheet" href="/assets/type.css?v={BUILD}">\n<link rel="stylesheet" href="/assets/bumper.css?v={BUILD}">'
    js = f'<script>window.MBZ_GAME={cfg}</script><script src="/assets/fx.js?v={BUILD}" defer></script><script src="/assets/draw.js?v={BUILD}" defer></script><script src="/assets/bounty.js?v={BUILD}" defer></script><script src="/assets/tycoon.js?v={BUILD}" defer></script><script src="/assets/fort.js?v={BUILD}" defer></script><script src="/assets/climb.js?v={BUILD}" defer></script><script src="/assets/paint.js?v={BUILD}" defer></script><script src="/assets/bumper.js?v={BUILD}" defer></script><script src="/assets/fish.js?v={BUILD}" defer></script><script src="/assets/pinpoint.js?v={BUILD}" defer></script><script src="/assets/typekit.js?v={BUILD}" defer></script><script src="/assets/race.js?v={BUILD}" defer></script><script src="/assets/qr.js?v={BUILD}" defer></script><script src="/assets/gamecards.js?v={BUILD}" defer></script><script src="/assets/game.js?v={BUILD}" defer></script>'
    student = f"""<h1 class="sr-only">Play</h1><div id="game" class="game" data-role="student" data-g="circuit" data-mist><p>Loading...</p></div>{js}"""
    write("/play/", page("Play", student, [("Home", "/"), ("Play", None)], nav="play", head=head, main_cls="playwide", full_title="Computer Science quiz games for the classroom · MadeByZack",
                         desc="Join your class's quiz game, or practise on your own."))
    # No yellow "Teacher only" box here any more (game test 2026-12-12, Zack's no-yellow-boxes rule): the join steps in the lobby say where pupils go
    hosting = f"""<div id="game" class="game g-wide" data-role="host" data-g="circuit"><p>Loading...</p></div>{js}"""
    write("/play/host/", page("Host a game", hosting, [("Home", "/"), ("Teach", "/teach/"), ("Host a game", None)], nav="host", head=head,
                              main_cls="playwide", desc="Host a live game for your class: Bug Hunt, Fort Fight, Pixel Pictures, Server Tycoon, Cloud Climb, Paint Rush, Data Fishing or Pin Point."))


def build_fast_four():
    """Rapid Recall (Zack, 2026-12-09): /teach/rapid-recall/. A 4 question starter quiz on last lesson's topic, made in
    Google Forms. The page picks 4 questions from the game banks (assets/fastfour.js) and copies them as rows for
    Zack's own Google Sheet (school account); the Apps Script in content/rapid-recall.gs (copied from the page once)
    adds a Rapid Recall menu that makes the Forms quiz with answers, marks and feedback set. Run after build_games()."""
    bank = json.load(open(os.path.join(OUT, "assets", "games", "bank.json"), encoding="utf-8"))
    gcse = [dict(t, subs=[s for s in t["subs"] if s[0] in bank]) for t in teach_topics()]
    ks3 = [{"code": t["code"], "name": t["name"], "ico": svg("book"), "col": TEACH_COLS[i % 6], "subs": [s for s in t["subs"] if s[0] in bank]}
           for i, t in enumerate(json.load(open(os.path.join(ROOT, "content", "games", "bank-ks3.json"), encoding="utf-8")).get("_topics", []))]
    groups = [{"k": "gcse", "name": "OCR GCSE", "topics": [t for t in gcse if t["subs"]]},
              {"k": "ks3", "name": "KS3", "topics": [t for t in ks3 if t["subs"]]}]
    # topic list for the Google Sheet's dropdowns (rapid-recall.gs fetches it): [code, name shown]
    names = [[c, f"{c} {n}"] for t in groups[0]["topics"] for c, n in t["subs"]] + \
            [[c, f"{t['name']}: {n}"] for t in groups[1]["topics"] for c, n in t["subs"]]
    with open(os.path.join(OUT, "assets", "fastfour-topics.json"), "w", encoding="utf-8") as fh:
        json.dump(names, fh, ensure_ascii=False)
    code = open(os.path.join(ROOT, "content", "rapid-recall.gs"), encoding="utf-8").read()
    # the topic list goes into the copied code, so the sheet's dropdowns work even if the school blocks the site
    import base64
    btns = {n: base64.b64encode(open(os.path.join(ROOT, "assets", "images", n + ".png"), "rb").read()).decode() for n in ["ff-get", "ff-make", "ff-set"]}
    code = code.replace("var BUTTONS_ = null;", "var BUTTONS_ = " + json.dumps(btns) + ";", 1)
    code = code.replace("var TOPIC_LIST_ = null;", "var TOPIC_LIST_ = " + json.dumps(names, ensure_ascii=False) + ";", 1)
    cfg = json.dumps({"groups": groups, "bank": f"/assets/games/bank.json?v={BUILD}", "code": code,
                      "ico": {k: svg(k) for k in ["checkcircle", "cycle", "file", "cog", "code", "monitor", "link", "users", "zap", "eye"]}}, ensure_ascii=False).replace("</", "<\\/")
    body = f'''<div class="tc-out"><div class="tc-hero">{badge("zap", "lg")}<div><h1>Rapid Recall</h1><p>This page is for teachers.</p></div></div>
<p class="lede"><a href="/account/?teacher">Sign in as a teacher</a> to make a Rapid Recall.</p></div>
<div class="tc-in ff">
<div class="tc-hero"><span class="tc-big">{svg("zap")}</span><div><h1>Rapid Recall</h1><p>4 multiple choice questions on last lesson. Use them on the board, as a pupil link, in Google Forms, Microsoft Forms or as slides.</p></div></div>
<div id="ff"></div>
</div><script>window.MBZ_FF={cfg}</script><script src="/assets/fastfour.js?v={BUILD}" defer></script>'''
    write("/teach/rapid-recall/", page("Rapid Recall", body, [("Home", "/"), ("Lessons", "/teach/"), ("Rapid Recall", None)], nav="teach", index=False, main_cls="tcwide",
                                    desc="Teachers: make a 4 question starter quiz on last lesson's topic."))
    redirect("/teach/fast-four/", "/teach/rapid-recall/", "Rapid Recall")
    # the pupil and board page: the 4 questions travel in the link (#...), nothing is saved (assets/rapidrecall.js)
    rcfg = json.dumps({"ico": {k: svg(k) for k in ["checkcircle", "xcircle", "zap", "eye", "cycle", "monitor"]}})
    rr = f'''<div class="rr" id="rr"><p>Loading...</p></div>
<script>window.MBZ_RR={rcfg}</script><script src="/assets/rapidrecall.js?v={BUILD}" defer></script>'''
    write("/rapid-recall/", page("Rapid Recall", rr, [("Home", "/"), ("Rapid Recall", None)], index=False, main_cls="tcwide",
                                 desc="Rapid Recall: 4 quick questions from your teacher."))


def build_bumper():
    """Bumper Ball (Zack, 2026-12-12): /play/bumper-ball/. Stage 1 = solo practice against computer karts, all in the
    browser (assets/bumper.js + bumper.css). It sits on the shared game shell (assets/game.js with data-role="solo",
    game.css): same topic picker, banner, top row, question card and How to play as the hosted games.
    Stage 2 (live class matches) needs a faster live link than polling: not built yet."""
    cfg = json.dumps(GAME_BASE, ensure_ascii=False).replace("</", "<\\/")
    head = f'\n<link rel="stylesheet" href="/assets/game.css?v={BUILD}">\n<link rel="stylesheet" href="/assets/bumper.css?v={BUILD}">'
    body = f"""<h1 class="sr-only">Bumper Ball</h1><div id="game" class="game" data-role="solo" data-g="circuit"><p>Loading Bumper Ball...</p><noscript>Bumper Ball needs JavaScript switched on.</noscript></div>
<script>window.MBZ_GAME={cfg}</script><script src="/assets/fx.js?v={BUILD}" defer></script><script src="/assets/gamecards.js?v={BUILD}" defer></script><script src="/assets/game.js?v={BUILD}" defer></script><script src="/assets/bumper.js?v={BUILD}" defer></script>"""
    write("/play/bumper-ball/", page("Bumper Ball", body, [("Home", "/"), ("Play", "/play/"), ("Bumper Ball", None)], nav="play", head=head, main_cls="playwide",
                                     desc="Bumper Ball: kart football. Answer computer science questions for boost and gems, then drive into the big ball and score."))


def build_codebot():
    """Dotpath (was Code Bot, renamed 2026-12-09): /play/dotpath/; /play/code-bot/ redirects there. Rebuilt 2026-12-08. The pupil is the computer: read the Python, press the arrow keys.
    Levels: content/games/codebot-levels.json (code + seq of dot colours). Engine assets/codebot-engine.js,
    page assets/codebot.js + codebot.css. backend/api/test-codebot.mjs checks every level."""
    lv = json.load(open(os.path.join(ROOT, "content", "games", "codebot-levels.json"), encoding="utf-8"))
    data = json.dumps({"chapters": lv["chapters"], "levels": lv["levels"], "pictures": lv.get("pictures", {}), "palette": lv.get("palette", {})}, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
    head = f'\n<link rel="stylesheet" href="/assets/game.css?v={BUILD}">\n<link rel="stylesheet" href="/assets/codebot.css?v={BUILD}">'
    body = f"""<div id="cb" class="game cb"><p>Loading Dotpath...</p><noscript>Dotpath needs JavaScript switched on.</noscript></div>
<script>window.MBZ_CODEBOT={data}</script><script src="/assets/fx.js?v={BUILD}" defer></script><script src="/assets/codebot-engine.js?v={BUILD}" defer></script><script src="/assets/codebot.js?v={BUILD}" defer></script>"""
    redirect("/play/code-bot/", "/play/dotpath/", "Dotpath")
    write("/play/dotpath/", page("Dotpath", body, [("Home", "/"), ("Play", "/play/"), ("Dotpath", None)], nav="play", head=head, main_cls="playwide",
                                  desc="Dotpath: you are the computer. Read real Python code and press the arrow keys to follow it, through 200 levels of loops, if, while, variables and functions."))


def typing_level(s):
    """How hard a sentence is to type, 3 to 10 before spreading out (build_typing): long words, long sentences,
    punctuation, numbers and symbols all make it harder."""
    words = s.split()
    letters = [re.sub(r"[^A-Za-z]", "", w) for w in words]
    avg = sum(len(w) for w in letters) / max(1, len(words))
    punct = len(re.findall(r"[,;:'\"()\-!?]", s))
    digits = len(re.findall(r"\d", s))
    sym = len(re.findall(r"[{}\[\]<>=_/#@&*%$£+|\\^~`]", s))
    caps = max(0, len(re.findall(r"[A-Z]", s)) - 1)
    return (avg - 3.5) * 1.3 + len(words) / 6 + punct * 0.45 + digits * 0.25 + sym * 0.8 + caps * 0.3


def build_typing():
    """Type Trek (Zack, 2026-12-09): /type/ = Lessons, Typing tests, Games (assets/type.js, typegames.js, typekit.js,
    type.css). Lessons: content/typing/lessons.json. Text: content/typing/text.json (common words, Everyday sentences,
    Python and HTML lines) plus topic packs made here from the site itself: KS3 (content/ks3.json Learn pages) and
    GCSE (each topic's pages and question bank reasons). Every sentence gets a level: 3 to 10 spread evenly by how
    hard it is to type (typing_level); levels 1 and 2 are lower case words (pack "w" lists). Written to
    /assets/typing/data.json, fetched by the page and by the hosted Class race / Class test (race.js)."""
    T = json.load(open(os.path.join(ROOT, "content", "typing", "text.json"), encoding="utf-8"))
    lessons = json.load(open(os.path.join(ROOT, "content", "typing", "lessons.json"), encoding="utf-8"))
    ok = re.compile(r"^[A-Za-z0-9 .,;:'\"()\-!?{}\[\]<>=_/#@&*%$£+|\\^~`\n]+$")
    def clean(s):
        s = strip(s).replace("’", "'").replace("‘", "'").replace("“", '"').replace("”", '"').replace("–", "-").replace("—", "-").replace("…", "...")
        s = re.sub(r"\s+", " ", s).strip()
        return s if ok.match(s) and 4 <= len(s.split()) <= 40 and s[0].isupper() and s[-1] in ".!?" else ""
    def sentences(text):
        return [c for c in (clean(x) for x in re.split(r"(?<=[.!?])\s+(?=[A-Z\"])", strip(text))) if c]
    packs = []
    def add(pid, name, group, sents, fixed=None):
        seen, out = set(), []
        for s in sents:
            if s and s not in seen:
                seen.add(s); out.append(s)
        if not out: return
        words = sorted({w for s in out for w in re.findall(r"[a-z]+", s.lower()) if 2 <= len(w) <= 8 and re.fullmatch(r"[a-z]+", w)})
        packs.append({"id": pid, "name": name, "group": group, "s": out, "w": words, "fixed": fixed})
    add("everyday", "Everyday", "everyday", [clean(s) for s in T["everyday"]])
    # KS3: each Learn topic (every year's picture cards, key words, key points, real life)
    ks3 = json.load(open(os.path.join(ROOT, "content", "ks3.json"), encoding="utf-8"))
    for t in ks3["learn"]:
        bits = []
        for y in sorted((t.get("y") or {}).keys()):
            Y = t["y"][y]
            for c in Y.get("learn", []): bits += sentences(c[2] if len(c) > 2 else "")
            for w in Y.get("words", []): bits += sentences(f"{w[0]} means {w[1][0].lower() + w[1][1:]}" if w[1][:1].isupper() and not w[1][:2].isupper() else f"{w[0]}: {w[1]}")
            for p in Y.get("points", []): bits += sentences(p if isinstance(p, str) else " ".join(x for x in p if isinstance(x, str)))
            for p in Y.get("life", []): bits += sentences(p[-1] if isinstance(p, list) else p)
            for p in Y.get("watch", []): bits += sentences(p if isinstance(p, str) else p[-1])
        add("ks3-" + t["slug"], t["name"], "ks3", bits)
    # GCSE: each topic's pages, plus the reasons in its question bank
    bank = {}
    for f in sorted(os.listdir(os.path.join(ROOT, "content", "games"))):
        if f.startswith("bank") and f.endswith(".json"):
            for k, v in json.load(open(os.path.join(ROOT, "content", "games", f), encoding="utf-8")).items():
                if not k.startswith("_"): bank[k] = v
    for t in DATA["topics"]:
        bits = []
        for st in t["subtopics"]:
            p = os.path.join(ROOT, "content", "subtopics", st["code"] + ".html")
            if os.path.exists(p):
                h = open(p, encoding="utf-8").read()
                h = re.sub(r'<div class="spec".*?</div>\s*</div>', " ", h, flags=re.S)
                for m in re.findall(r"<p[^>]*>(.*?)</p>", h, flags=re.S): bits += sentences(m)
            for q in bank.get(st["code"], []): bits += sentences(q[5] if len(q) > 5 else "")
        add("gcse-" + t["code"], t["name"], "gcse", bits)
    add("py", "Python code", "code", T["py"], 9)
    add("html", "HTML code", "code", T["html"], 9)
    for p in packs:
        if p["group"] == "code":
            p["s"] = [[s, p["fixed"]] for s in p["s"]]
    # Spread the levels: every sentence's difficulty, ranked, split into 8 equal bands = levels 3 to 10
    allS = sorted({s for p in packs if p["group"] != "code" for s in p["s"]}, key=typing_level)
    lvl = {s: 3 + min(7, i * 8 // max(1, len(allS))) for i, s in enumerate(allS)}
    for p in packs:
        if p["group"] != "code": p["s"] = [[s, lvl[s]] for s in p["s"]]
        p.pop("fixed", None)
        if p["group"] == "code": p["w"] = []
    words = sorted({w.lower() for w in T["words"] if re.fullmatch(r"[a-z]+", w.lower())}, key=lambda w: (len(w), w))
    data = {"words": words, "packs": packs, "lessons": lessons["units"]}
    os.makedirs(os.path.join(OUT, "assets", "typing"), exist_ok=True)
    with open(os.path.join(OUT, "assets", "typing", "data.json"), "w", encoding="utf-8") as fh:
        json.dump(data, fh, ensure_ascii=False, separators=(",", ":"))
    cfg = json.dumps({"data": f"/assets/typing/data.json?v={BUILD}", "api": AUTH.get("api", ""),
                      "packs": [{"id": p["id"], "name": p["name"], "group": p["group"], "n": len(p["s"])} for p in packs],
                      "ico": {k: svg(k) for k in ["keyboard", "book", "play", "zap", "star", "arrowleft", "speaker", "check", "trophy", "clock", "award", "printer", "eye", "eyeoff", "refresh", "lock"] if k in ICON_SET}},
                     ensure_ascii=False).replace("</", "<\\/")
    head = f'\n<link rel="stylesheet" href="/assets/game.css?v={BUILD}">\n<link rel="stylesheet" href="/assets/type.css?v={BUILD}">'
    body = f"""<div id="tt" class="game tt"><p>Loading Type Trek...</p><noscript>Type Trek needs JavaScript switched on.</noscript></div>
<script>window.MBZ_TYPE={cfg}</script><script src="/assets/fx.js?v={BUILD}" defer></script><script src="/assets/typekit.js?v={BUILD}" defer></script><script src="/assets/race.js?v={BUILD}" defer></script><script src="/assets/typegames.js?v={BUILD}" defer></script><script src="/assets/type.js?v={BUILD}" defer></script>"""
    write("/type/", page("Type Trek", body, [("Home", "/"), ("Play", "/play/"), ("Type Trek", None)], nav="play", head=head, main_cls="playwide",
                         desc="Type Trek: learn to type, from finding the keys to touch typing. Lessons with a keyboard that shows you where, typing tests with badges, and typing games."))
    print(f"Type Trek: {len(packs)} text packs, {sum(len(p['s']) for p in packs)} sentences, {len(words)} words")


def build_code():
    """The code editor at /code/ (assets/code.js + code.css): Python (Skulpt, assets/vendor/skulpt, loaded only when
    Python is opened) and HTML/CSS with a live preview. Work saves in the browser, and to the account when signed in
    (POST /code). /code/editor/#python and /code/editor/#html open one editor straight away (old /code/#python links
    are sent there by learn.js on the Code home page)."""
    icons = {n: svg(n) for n in ["play", "xcircle", "code", "book", "file", "folder", "cycle", "terminal", "pen", "warning", "checkcircle", "globe", "arrowright", "cloud", "laptop", "stairs", "box", "image", "undo", "redo", "eye", "bulb", "wrench", "search"]}
    head = f'\n<link rel="stylesheet" href="/assets/code.css?v={BUILD}">'
    doors = (f'<button type="button" class="ce-door" data-go="python" aria-pressed="false">{badge("code")}<span><b>Python</b><span>Write programs that print, ask questions and draw.</span></span></button>'
             f'<button type="button" class="ce-door" data-go="html" aria-pressed="false">{badge("globe")}<span><b>HTML and CSS</b><span>Make your own web page and see it change as you type.</span></span></button>')
    body = f"""<div id="ce" class="ce" data-sk="/assets/vendor/skulpt/">
{code_switch("editor")}
<h1>Code editor</h1>
<p class="ce-where"></p>
<div class="ce-pick" role="group" aria-label="Pick an editor">{doors}</div>
<section id="ce-python" class="ce-pane" aria-label="Python editor" hidden></section>
<section id="ce-html" class="ce-pane" aria-label="HTML and CSS editor" hidden></section>
<noscript><p>The code editor needs JavaScript switched on.</p></noscript>
</div>
<script>window.MBZ_CODE_ICONS={json.dumps(icons)};window.MBZ_CODE_FILES={CODE_FILES_JS}</script><script src="/assets/code.js?v={BUILD}" defer></script>"""
    write("/code/editor/", page("Code editor", body, [("Home", "/"), ("Code", "/code/"), ("Editor", None)], nav="code", head=head, main_cls="playwide",
                         desc="Write and run Python in your browser, or make a web page with HTML and CSS and see it change as you type."))


LEARN = json.load(open(os.path.join(ROOT, "content", "learn.json"), encoding="utf-8"))
CODE_FILES = json.load(open(os.path.join(ROOT, "content", "code-files.json"), encoding="utf-8"))   # sample text files for the Python Files tab
CODE_FILES_JS = json.dumps(CODE_FILES, ensure_ascii=False).replace("</", "<\\/")


TOOLBOX = json.load(open(os.path.join(ROOT, "content", "code-toolbox.json"), encoding="utf-8"))
TOOLBOX_HTML_CATS = ["text", "lists", "links", "tables", "forms", "page"]
TOOLBOX_COUNT = {"html": sum(1 for x in TOOLBOX["items"] if x["cat"] in TOOLBOX_HTML_CATS), "css": sum(1 for x in TOOLBOX["items"] if x["cat"] not in TOOLBOX_HTML_CATS)}
TIER_N = {"Starter": 1, "Core": 2, "Challenge": 3, "GCSE": 4}
TIER_LINE = {"Starter": "Start here: the basics", "Core": "Next steps", "Challenge": "For when you're flying", "GCSE": "KS4: files and text (OCR 2.2.3)"}

def code_switch(cur):
    """Three clear sections of Code (Zack, 2026-12-10): Lessons, Toolbox, Editor. Shown at the top of each one."""
    tabs = [("lessons", "/code/", "book", "Lessons", "Learn step by step"),
            ("toolbox", "/code/toolbox/", "box", "Toolbox", "Ready-made examples to copy"),
            ("editor", "/code/editor/", "terminal", "Editor", "Write your own code")]
    return ('<nav class="cx-switch" aria-label="Code sections">' + "".join(
        f'<a href="{h}" class="cx-{k}"{CUR if k == cur else ""}>{svg(i)}<span><b>{l}</b><span>{s}</span></span></a>' for k, h, i, l, s in tabs) + "</nav>")

def build_toolbox():
    """/code/toolbox/: ready-made HTML and CSS examples (content/code-toolbox.json), in categories and levels
    (Starter / Core / Challenge). Each one: the code (with Copy buttons from site.js), a live picture of it, and
    "Try it in the editor" (assets/toolbox.js hands the code to /code/editor/ through sessionStorage)."""
    cats = {c[0]: c for c in TOOLBOX["cats"]}
    lv = {1: "Starter", 2: "Core", 3: "Challenge"}
    def card(i, x):
        code = ""
        if x["html"]:
            code += f'<p class="tb-lbl">HTML</p><pre class="lx-code tb-code" data-l="html">{e(x["html"])}</pre>'
        if x["css"]:
            code += f'<p class="tb-lbl">CSS</p><pre class="lx-code tb-code" data-l="css">{e(x["css"])}</pre>'
        tip = f'<p class="tb-tip">{svg("bulb")}<span>{e(x["tip"])}</span></p>' if x.get("tip") else ""
        return (f'<li class="tb-card" data-tier="{x["tier"]}" id="tb-{i}"><div class="tb-top"><h3>{e(x["title"])}</h3><span class="eq-lv eq-lv{x["tier"]}">{lv[x["tier"]]}</span></div>'
                f'<p class="tb-what">{e(x["what"])}</p>{code}{tip}'
                f'<p class="tb-lbl">What it looks like</p><iframe class="tb-view" title="What {e(x["title"])} looks like" sandbox="allow-same-origin" scrolling="no" data-i="{i}"></iframe>'
                f'<button type="button" class="btn ghost tb-try" data-try="{i}">{svg("terminal")}<span>Try it in the editor</span></button></li>')
    def group(gid, title, line, ids):
        chips = "".join(f'<a class="tb-chip" href="#c-{c}">{svg(cats[c][2])}<span>{e(cats[c][1])}</span></a>' for c in ids)
        secs = ""
        for c in ids:
            items = "".join(card(i, x) for i, x in enumerate(TOOLBOX["items"]) if x["cat"] == c)
            secs += f'<section class="tb-cat" id="c-{c}"><h3 class="tb-h">{svg(cats[c][2])}<span>{e(cats[c][1])}</span></h3><ul class="tb-grid">{items}</ul><p class="tb-none muted" hidden>None at this level. Pick another level above.</p></section>'
        return f'<section class="tb-group" id="{gid}"><h2>{e(title)}</h2><p class="muted">{e(line)}</p><nav class="tb-chips" aria-label="{e(title)} topics">{chips}</nav>{secs}</section>'
    css_cats = [c[0] for c in TOOLBOX["cats"] if c[0] not in TOOLBOX_HTML_CATS]
    lvbtn = "".join(f'<button type="button" class="tb-lv" data-lv="{k}" aria-pressed="{"true" if k == "all" else "false"}">{n}</button>'
                    for k, n in [("all", "All"), ("1", "Starter"), ("2", "Core"), ("3", "Challenge")])
    data = json.dumps([{"t": x["title"], "h": x["html"], "c": x["css"]} for x in TOOLBOX["items"]], ensure_ascii=False).replace("</", "<\\/")
    body = f"""<div class="tb">
{code_switch("toolbox")}
<div class="lx-hero"><span class="lx-big">{svg("box")}</span><div><h1>Toolbox</h1><p>{e(TOOLBOX["intro"])}</p></div>
<a class="lx-pill" href="/code/editor/#html">{svg("terminal")}<span>Open the editor</span></a></div>
<div class="cx-two"><a class="cx-big c4" href="#t-html"><span class="lx-badge">&lt;/&gt;</span><span><b>HTML toolbox</b>{TOOLBOX_COUNT["html"]} examples: what is on the page</span></a>
<a class="cx-big c5" href="#t-css"><span class="lx-badge">{{ }}</span><span><b>CSS toolbox</b>{TOOLBOX_COUNT["css"]} examples: how it looks</span></a></div>
<div class="tb-bar"><span class="tb-barh">Level:</span><div class="tb-lvs" role="group" aria-label="Show examples for">{lvbtn}</div>
<a class="tb-jump" href="#t-html">HTML</a><a class="tb-jump" href="#t-css">CSS</a></div>
<p class="tb-how">{svg("bulb")}<span><b>How to use it:</b> press <b>Copy</b>, then paste into Notepad or the editor with <b>Ctrl</b> and <b>V</b>. Or press <b>Try it in the editor</b>. Then change the words, colours and numbers to make it yours.</span></p>
{group("t-html", "HTML: what is on the page", "Tags for words, lists, links, pictures, tables and forms.", TOOLBOX_HTML_CATS)}
{group("t-css", "CSS: how it looks", "Rules for colours, text, boxes, layout and movement.", css_cats)}
</div>
<script>window.MBZ_TOOLBOX={data}</script><script src="/assets/toolbox.js?v={BUILD}" defer></script>"""
    write("/code/toolbox/", page("HTML and CSS toolbox", body, [("Home", "/"), ("Code", "/code/"), ("Toolbox", None)], nav="code",
                                 head=f'<link rel="stylesheet" href="/assets/code.css?v={BUILD}">', main_cls="playwide",
                                 desc="Ready-made HTML and CSS examples in Starter, Core and Challenge levels: copy them, see what they look like and try them in the editor."))

# Code section structure (Zack, 2026-12-11): language > course > unit > lesson. content/code-courses.json groups
# the lessons of learn.json; lessons follow course order (numbering, Next lesson).
COURSES = json.load(open(os.path.join(ROOT, "content", "code-courses.json"), encoding="utf-8"))

SCENE_CODE = {   # 3 short lines shown in each course card's picture (left box), so the cards don't all look the same
    "first-steps": ['<tspan fill="#c89bff">name</tspan> = <tspan fill="#8fe08f">input()</tspan>', '<tspan fill="#c89bff">if</tspan> name == <tspan fill="#8fe08f">"Sam"</tspan>', '  print(<tspan fill="#8fe08f">"Hi!"</tspan>)'],
    "gcse-files": ['f = open(<tspan fill="#8fe08f">"top.txt"</tspan>)', '<tspan fill="#c89bff">for</tspan> line <tspan fill="#c89bff">in</tspan> f:', '  print(line)'],
}
def code_scene(lang, cid=""):
    """Gently animated picture for a language's course cards (CSS .cs-* in code.css, still when motion is reduced)."""
    if lang == "python":
        l1, l2, l3 = SCENE_CODE.get(cid, SCENE_CODE["first-steps"])
        out = "Hi!" if cid != "gcse-files" else "Ali 90"
        return ('<svg class="cs" viewBox="0 0 240 140" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="240" height="140" fill="#fff1e8"/>'
                '<rect x="14" y="14" width="140" height="112" rx="10" fill="#1d1b26"/><circle cx="26" cy="25" r="3" fill="#ff6b6b"/><circle cx="36" cy="25" r="3" fill="#ffd166"/><circle cx="46" cy="25" r="3" fill="#06d6a0"/>'
                f'<g font-family="monospace" font-size="10" fill="#fff"><text x="24" y="50" xml:space="preserve">{l1}</text><text x="24" y="68" xml:space="preserve">{l2}</text><text x="24" y="86" xml:space="preserve">{l3}</text></g>'
                '<rect class="cs-caret" x="24" y="96" width="6" height="11" fill="#fff"/>'
                f'<g class="cs-pop"><rect x="160" y="40" width="72" height="44" rx="10" fill="#fff" stroke="#e9a27a" stroke-width="2"/><text x="196" y="67" font-family="monospace" font-size="12" text-anchor="middle" fill="#1d1b26">{out}</text></g>'
                '<g class="cs-bob"><rect x="176" y="96" width="40" height="30" rx="8" fill="#e9783f"/><circle cx="188" cy="108" r="3" fill="#fff"/><circle cx="204" cy="108" r="3" fill="#fff"/><path d="M188 117q8 5 16 0" stroke="#fff" stroke-width="2" fill="none"/></g></svg>')
    if lang == "html":
        h1 = {"tables-forms": "&lt;table&gt; Scores", "whole-pages": "&lt;header&gt; Recipes"}.get(cid, "&lt;h1&gt; My page")
        return ('<svg class="cs" viewBox="0 0 240 140" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="240" height="140" fill="#e8f2fd"/>'
                '<rect x="30" y="12" width="180" height="118" rx="10" fill="#fff" stroke="#9cc4ee" stroke-width="2"/><rect x="30" y="12" width="180" height="16" rx="8" fill="#d6e7fa"/>'
                '<circle cx="40" cy="20" r="3" fill="#9cc4ee"/><circle cx="50" cy="20" r="3" fill="#9cc4ee"/>'
                '<g class="cs-d1"><rect x="42" y="36" width="156" height="18" rx="4" fill="#4c8fdb"/><text x="50" y="49" font-family="monospace" font-size="9" fill="#fff">' + h1 + '</text></g>'
                '<g class="cs-d2"><rect x="42" y="60" width="70" height="56" rx="6" fill="#ffd27a"/><path d="M52 104l14-18 10 12 8-8 18 14z" fill="#f2a93b"/><circle cx="96" cy="74" r="5" fill="#fff"/></g>'
                '<g class="cs-d3"><rect x="120" y="62" width="78" height="6" rx="3" fill="#c3d6ec"/><rect x="120" y="74" width="66" height="6" rx="3" fill="#c3d6ec"/><rect x="120" y="86" width="72" height="6" rx="3" fill="#c3d6ec"/><rect x="120" y="100" width="44" height="14" rx="7" fill="#4c8fdb"/></g></svg>')
    a, b = {"boxes-layout": ("display:", "gap:"), "fancy": ("animation:", "shadow:")}.get(cid, ("colour:", "corners:"))
    return ('<svg class="cs" viewBox="0 0 240 140" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="240" height="140" fill="#fdebf1"/>'
            '<rect x="16" y="18" width="98" height="104" rx="10" fill="#1d1b26"/>'
            f'<g font-family="monospace" font-size="9.5"><text x="26" y="40" fill="#c89bff">.box {{</text><text x="34" y="58" fill="#fff">{a}</text><text x="34" y="76" fill="#fff">{b}</text><text x="26" y="94" fill="#c89bff">}}</text></g>'
            '<rect class="cs-hue" x="130" y="24" width="44" height="44" rx="4" fill="#f6b8c8"/><rect class="cs-hue cs-rad" x="182" y="24" width="44" height="44" rx="4" fill="#9fd0ff"/>'
            '<rect class="cs-rad2" x="130" y="76" width="96" height="44" rx="4" fill="#ffd27a"/></svg>')

def code_tile_scene(kind):
    if kind == "help":
        return ('<svg class="cs" viewBox="0 0 240 140" aria-hidden="true"><rect width="240" height="140" fill="#eef7f0"/><rect x="20" y="22" width="200" height="30" rx="15" fill="#fff" stroke="#3aa06a" stroke-width="2"/>'
                '<circle cx="38" cy="37" r="7" fill="none" stroke="#3aa06a" stroke-width="2.5"/><path d="M43 42l5 5" stroke="#3aa06a" stroke-width="2.5" stroke-linecap="round"/><rect x="56" y="33" width="90" height="8" rx="4" fill="#d7ead9"/>'
                '<g class="cs-pop"><rect x="20" y="62" width="200" height="62" rx="10" fill="#fff" stroke="#cfe8d7"/><rect x="32" y="74" width="110" height="7" rx="3" fill="#3aa06a"/><rect x="32" y="88" width="170" height="24" rx="6" fill="#1d1b26"/>'
                '<text x="40" y="104" font-family="monospace" font-size="9" fill="#8fe08f">for i in range(10):</text></g></svg>')
    if kind == "dot":
        return ('<svg class="cs" viewBox="0 0 240 140" aria-hidden="true"><rect width="240" height="140" fill="#f1ecfb"/><g fill="#e4dcf6"><rect x="100" y="30" width="30" height="30" rx="6"/><rect x="136" y="30" width="30" height="30" rx="6"/><rect x="172" y="30" width="30" height="30" rx="6"/><rect x="100" y="66" width="30" height="30" rx="6"/><rect x="172" y="66" width="30" height="30" rx="6"/></g>'
                '<rect x="16" y="26" width="72" height="70" rx="8" fill="#fff" stroke="#d8cff0"/><g font-family="monospace" font-size="9"><text x="24" y="46">right()</text><text x="24" y="62">right()</text><text x="24" y="78">up()</text></g>'
                '<g class="cs-walk"><circle cx="115" cy="81" r="11" fill="#7c4ddb"/><circle cx="111" cy="79" r="2.5" fill="#fff"/><circle cx="119" cy="79" r="2.5" fill="#fff"/></g><path d="M187 36l3 7 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z" fill="#ffc83d"/></svg>')
    return ('<svg class="cs" viewBox="0 0 240 140" aria-hidden="true"><rect width="240" height="140" fill="#ecebf3"/><rect x="20" y="18" width="200" height="104" rx="10" fill="#1d1b26"/><rect x="30" y="28" width="40" height="14" rx="7" fill="#3aa06a"/>'
            '<text x="38" y="38" font-size="9" fill="#fff" font-family="sans-serif">Run</text><rect class="cs-ln" x="30" y="54" width="120" height="7" rx="3" fill="#c89bff"/><rect class="cs-ln cs-l2" x="42" y="68" width="90" height="7" rx="3" fill="#8fe08f"/>'
            '<rect class="cs-ln cs-l3" x="30" y="82" width="140" height="7" rx="3" fill="#fff"/><rect x="30" y="98" width="180" height="16" rx="4" fill="#2a2834"/></svg>')

CODE_COL = {"python": "#ad4815", "html": "#2a6db5", "css": "#b23c66"}

def code_order(L):
    """The lessons of a language in course order, each with its course and unit: [(lesson, course, unit)]."""
    by = {x["slug"]: x for x in L["lessons"]}
    out = [(by[s], c, u) for c in COURSES.get(L["id"], []) for u in c["units"] for s in u["lessons"]]
    assert len(out) == len(by) and len({x["slug"] for x, c, u in out}) == len(by), f'code-courses.json must hold every {L["id"]} lesson once'
    return out

HELP = json.load(open(os.path.join(ROOT, "content", "code-help.json"), encoding="utf-8"))

def build_help():
    """/code/help/: How do I...? cards (Zack, 2026-12-11). Python cards from content/code-help.json (one sentence, one
    example to try, the usual mistake, a link to the lesson); HTML and CSS ones are the Toolbox examples. One search box
    and a Python / HTML / CSS filter (inline script below)."""
    py = {x["slug"]: x for L in LEARN["langs"] if L["id"] == "python" for x in L["lessons"]}
    cards = ""
    for i, c in enumerate(HELP["python"]):
        les = py.get(c.get("lesson"))
        learn = f'<a class="hx-learn" href="/code/python/{les["slug"]}/">{svg("book")}<span>Learn it properly: {e(les["title"])}</span></a>' if les else ""
        cards += (f'<li class="hx-card" data-l="python" data-s="{e((c["q"] + " " + c["what"] + " " + c.get("words", "") + " " + c["code"]).lower())}">'
                  f'<span class="hx-lb py">Python</span><h3>How do I {e(c["q"])}?</h3><p>{e(c["what"])}</p><pre class="hx-code">{e(c["code"])}</pre>'
                  f'<p class="hx-watch"><b>Watch out:</b> {e(c["watch"])}</p><div class="hx-btns"><button type="button" class="hx-try" data-py="{i}">{svg("play")}<span>Try it in the editor</span></button>{learn}</div></li>')
    for i, x in enumerate(TOOLBOX["items"]):
        l = "html" if x["cat"] in TOOLBOX_HTML_CATS else "css"
        code = x["html"] if l == "html" else x["css"]
        cards += (f'<li class="hx-card" data-l="{l}" data-s="{e((x["title"] + " " + x["what"] + " " + x.get("tip", "")).lower())}">'
                  f'<span class="hx-lb {l}">{l.upper()}</span><h3>{e(x["title"])}</h3><p>{e(x["what"])}</p><pre class="hx-code">{e(code.strip()[:400])}</pre>'
                  f'<div class="hx-btns"><a class="hx-try" href="/code/toolbox/#tb-{i}">{svg("eye")}<span>See it and try it</span></a></div></li>')
    pyd = json.dumps([{"t": "How do I " + c["q"] + "?", "py": c["code"]} for c in HELP["python"]], ensure_ascii=False).replace("</", "<\\/")
    langs = "".join(f'<button type="button" class="hx-f" data-f="{k}" aria-pressed="{"true" if k == "all" else "false"}">{n}</button>' for k, n in [("all", "All"), ("python", "Python"), ("html", "HTML"), ("css", "CSS")])
    body = f"""<div class="hx">
<h1>How do I...?</h1>
<p class="lede">Type what you want to do. Each card has one example to try and the usual mistake.</p>
<div class="hx-bar"><label class="hx-search">{svg("search")}<input type="search" id="hx-q" placeholder="e.g. repeat, random, colour, picture" autocomplete="off" aria-label="How do I"></label>
<div class="hx-fs" role="group" aria-label="Which language">{langs}</div></div>
<ul class="hx-grid">{cards}</ul>
<p class="hx-none muted" hidden>Nothing matches. Try one short word, like <b>loop</b> or <b>colour</b>.</p>
</div>
<script>(function(){{var P={pyd},q=document.getElementById("hx-q"),cards=[].slice.call(document.querySelectorAll(".hx-card")),f="all";
function go(){{var w=q.value.toLowerCase().replace(/how do i/g,"").split(/\s+/).filter(Boolean),n=0;cards.forEach(function(c){{var ok=(f==="all"||c.getAttribute("data-l")===f)&&w.every(function(x){{return c.getAttribute("data-s").indexOf(x)>=0}});c.hidden=!ok;if(ok)n++}});document.querySelector(".hx-none").hidden=n>0}}
q.addEventListener("input",go);document.querySelectorAll(".hx-f").forEach(function(b){{b.onclick=function(){{f=b.getAttribute("data-f");document.querySelectorAll(".hx-f").forEach(function(o){{o.setAttribute("aria-pressed",o===b?"true":"false")}});go()}}}});
var m=/[?&]q=([^&]+)/.exec(location.search);if(m){{q.value=decodeURIComponent(m[1].replace(/\+/g," "));go()}}
document.querySelectorAll("[data-py]").forEach(function(b){{b.onclick=function(){{try{{sessionStorage.setItem("mbz-code-try",JSON.stringify(P[+b.getAttribute("data-py")]))}}catch(e){{}}location.href="/code/editor/#python"}}}});}})();</script>"""
    write("/code/help/", page("How do I...?", body, [("Home", "/"), ("Code", "/code/"), ("How do I...?", None)], nav="code",
                              head=f'<link rel="stylesheet" href="/assets/code.css?v={BUILD}">', main_cls="playwide",
                              desc="Quick answers for Python, HTML and CSS: one example to try and the usual mistake for each job."))

def build_learn():
    """Code home /code/ (a row of course cards per language, plus Help, Dotpath and the Editor), course pages
    /code/<language>/<course>/ (next lesson + a map of units that open to show their lessons), and lesson pages
    /code/<language>/<slug>/: steps beside the real editor (code.js in lesson mode, window.MBZ_LESSON); assets/learn.js
    ticks each step when the code or the output matches its check. Lessons live in content/learn.json, grouped by
    content/code-courses.json."""
    js = f'<link rel="stylesheet" href="/assets/code.css?v={BUILD}">\n<script defer src="/assets/learn.js?v={BUILD}"></script>'
    rows = ""
    for L in LEARN["langs"]:
        cs = COURSES.get(L["id"])
        if not cs:
            continue
        col = CODE_COL[L["id"]]
        cards = ""
        for c in cs:
            ids = [f'{L["id"]}-{s}' for u in c["units"] for s in u["lessons"]]
            first = c["units"][0]["lessons"][0]
            cards += (f'<a class="cx-card" href="/code/{L["id"]}/{c["id"]}/" style="--cc:{col}" data-ids="{" ".join(ids)}" data-first="/code/{L["id"]}/{first}/">{code_scene(L["id"], c["id"])}'
                      f'<span class="cx-in"><span class="cx-lb">{e(L["name"])} · {e(c["level"])}</span><b class="cx-n">{e(c["name"])}</b><span class="cx-d">{e(c["line"])}</span>'
                      f'<span class="cx-pr"><i><u></u></i><span class="cx-prt">{len(c["units"])} units · {len(ids)} lessons</span></span>'
                      f'<span class="cx-go">{svg("play")}<span>Start</span></span></span></a>')
        rows += f'<section class="cx-row"><h2><span class="lx-badge">{L["badge"]}</span>{e(L["name"])} <span class="muted">{e(L["line"])}</span></h2><div class="cx-cards">{cards}</div></section>'
    soon = " and ".join(e(L["name"]) for L in LEARN["langs"] if not COURSES.get(L["id"]))
    tiles = "".join(f'<a class="cx-tile" href="{h}" style="--cc:{c}">{code_tile_scene(k)}<span class="cx-in"><span class="cx-lb">{lb}</span><b class="cx-n">{n}</b><span class="cx-d">{d}</span><span class="cx-go">{b}</span></span></a>'
                    for k, h, c, lb, n, d, b in [("help", "/code/help/", "#257a50", "Help", "How do I...?", "Quick answers with an example to try.", "Find help"),
                                                 ("dot", "/play/dotpath/", "#7c4ddb", "Puzzle", "Dotpath", "Read code and follow it. 200 levels.", "Play"),
                                                 ("ed", "/code/editor/", "#4a4560", "Free code", "Editor", "Write anything. Your work is saved.", "Open")])
    body = f"""<div class="cx-home">
<h1>Code</h1>
<p class="lede">Learn to write programs one step at a time, then make your own. {soon} coming soon.</p>
<div class="cx-panel">{rows}
<div class="cx-tiles">{tiles}</div></div>
</div>"""
    write("/code/", page("Code", body, [("Home", "/"), ("Code", None)], nav="code", head=js, main_cls="playwide", full_title="Learn Python, HTML and CSS: free coding lessons · MadeByZack",
                         desc="Learn Python, HTML and CSS in short courses with the code editor right next to each lesson, or open the editor and write your own."))
    for L in LEARN["langs"]:
        col = CODE_COL.get(L["id"])
        for c in COURSES.get(L["id"], []):
            assert c["id"] not in {x["slug"] for x in L["lessons"]}, "course id clashes with a lesson slug"
            units = ""
            for n, u in enumerate(c["units"], 1):
                by = {x["slug"]: x for x in L["lessons"]}
                ls = "".join(f'<li><a class="cx-les" href="/code/{L["id"]}/{s}/" data-id="{L["id"]}-{s}"><span class="cx-dot">{svg("checkcircle")}</span><b>{e(by[s]["title"])}</b><span class="muted">{e(by[s]["short"])}</span></a></li>' for s in u["lessons"])
                ids = " ".join(f'{L["id"]}-{s}' for s in u["lessons"])
                units += (f'<details class="cx-unit" data-ids="{ids}"><summary><span class="cx-ic">{svg(u["icon"])}<svg class="cx-ring" viewBox="0 0 62 62" aria-hidden="true"><circle cx="31" cy="31" r="28"/><circle class="cx-arc" cx="31" cy="31" r="28" pathLength="100" stroke-dasharray="0 100"/></svg></span>'
                          f'<span class="cx-ut"><b>{n}. {e(u["name"])}</b><span class="muted">{e(u["line"])}</span><span class="cx-uc">{len(u["lessons"])} lessons</span></span>{svg("chevdown")}</summary><ol class="cx-lessons">{ls}</ol></details>')
            first = c["units"][0]["lessons"][0]
            body = f"""<div class="cx-course" style="--cc:{col}">
<div class="cx-hero"><div class="cx-next"><span class="cx-lb">{e(L["name"])} · {e(c["level"])}</span><h1>{e(c["name"])}</h1><p>{e(c["line"])}</p>
<p class="cx-nextl"><span class="muted">Your next lesson:</span> <b class="cx-nt">{e({x["slug"]: x for x in L["lessons"]}[first]["title"])}</b></p>
<a class="cx-go big" href="/code/{L["id"]}/{first}/">{svg("play")}<span>Start lesson</span></a></div>
<div class="cx-pic">{code_scene(L["id"], c["id"])}</div></div>
<h2 class="cx-uh">{len(c["units"])} units. Tap one to see its lessons.</h2>
<div class="cx-units">{units}</div>
</div>"""
            write(f'/code/{L["id"]}/{c["id"]}/', page(f'{c["name"]}: {L["name"]} course', body, [("Home", "/"), ("Code", "/code/"), (c["name"], None)], nav="code", head=js, main_cls="playwide",
                                                       desc=f'{c["name"]}: {c["line"]} Short {L["name"]} lessons with the code editor next to each one.'))
    icons = {n: svg(n) for n in ["play", "xcircle", "code", "book", "file", "folder", "cycle", "terminal", "pen", "warning", "checkcircle", "globe", "arrowright", "cloud", "laptop", "stairs", "box", "image", "undo", "redo", "eye", "bulb", "wrench", "search"]}
    for L in LEARN["langs"]:
        if not L["lessons"]:
            continue
        order = code_order(L)
        ls = [x for x, c, u in order]
        for i, x in enumerate(ls):
            _, course, unit = order[i]
            lid = f'{L["id"]}-{x["slug"]}'
            cfg = {"id": lid, "lang": L["lang"], "py": x.get("py", ""), "html": x.get("html", ""), "css": x.get("css", ""), "file": x.get("file", "html"),
                   "files": x.get("files"), "txt": x.get("txt"), "steps": [dict({k: st[k] for k in ("check", "show", "kind", "put", "a") if k in st},
                                **({"levels": [lv["check"] for lv in st["levels"]]} if st.get("levels") else {}),
                                **({"quiz": [q["a"] for q in st["quiz"]]} if st.get("quiz") else {})) for st in x["steps"]],
                   "next": f'/code/{L["id"]}/{ls[i + 1]["slug"]}/' if i + 1 < len(ls) else None}
            steps = ""
            for n, st in enumerate(x["steps"], 1):
                code = f'<pre class="lx-code" data-l="{"py" if L["lang"] == "python" else ("css" if x.get("file") == "css" else "html")}">{e(st["code"])}</pre>' if st.get("code") else ""
                # 6-step lessons (Zack, 2026-12-11): See it, Guess, Run it, Fix it, Make it, Check (assets/learn.js)
                kind = st.get("kind")
                if kind == "see":
                    code += f'<div class="lx-pic">{st["pic"]}</div>' if st.get("pic") else ""
                    code += f'<p class="lx-note">{st["note"]}</p>' if st.get("note") else ""
                    code += f'<p class="lx-words"><b>Key words:</b> {e(st["words"])}</p>' if st.get("words") else ""
                if kind == "guess":
                    code += ('<div class="lx-opts">' + "".join(f'<button type="button" class="lx-opt" data-opt="{j}">{e(o)}</button>' for j, o in enumerate(st["opts"])) + '</div>'
                             f'<p class="lx-why" hidden><b>Why?</b> {st.get("why", "")}</p><p class="lx-nope" hidden>Not quite. Look again and have another go.</p>')
                if kind == "make":
                    code += '<div class="lx-levels">' + "".join(f'<div class="lx-lvl lv{j}"><b>{e(lv["name"])}</b><span>{lv["task"]}</span></div>' for j, lv in enumerate(st["levels"])) + '</div>'
                if kind == "check":
                    code += '<ol class="lx-quiz">' + "".join(f'<li data-q="{j}"><p>{q["q"]}</p><div class="lx-opts">' + "".join(f'<button type="button" class="lx-opt" data-opt="{k}">{e(o)}</button>' for k, o in enumerate(q["opts"])) + '</div></li>' for j, q in enumerate(st["quiz"])) + '</ol>'
                if kind and n > 1 and st.get("put") and kind in ("fix",):
                    code = '<p class="lx-note">The broken program is in the code box.</p>' + code
                btns = ""
                if st.get("hint"):
                    btns += f'<button type="button" class="lx-b" data-hint>{svg("bulb")}<span>Hint</span></button>'
                if st.get("show"):
                    btns += f'<button type="button" class="lx-b" data-show>{svg("eye")}<span>Show me</span></button>'
                if kind == "see":
                    btns += f'<button type="button" class="lx-b lx-did" data-did>{svg("arrowright")}<span>Got it</span></button>'
                elif not st.get("check") and kind not in ("guess", "make", "check"):
                    btns += f'<button type="button" class="lx-b lx-did" data-did>{svg("checkcircle")}<span>I\'ve done it</span></button>'
                extra = f'<div class="lx-hintbox" hidden>{st["hint"]}</div>' if st.get("hint") else ""
                if st.get("show"):
                    extra += f'<div class="lx-showbox" hidden><pre class="lx-code" data-l="{"py" if L["lang"] == "python" else ("css" if x.get("file") == "css" else "html")}">{e(st["show"])}</pre><button type="button" class="lx-b lx-put" data-put>{svg("arrowright")}<span>Put it in the code box</span></button></div>'
                steps += (f'<li class="lx-step{" k-" + kind if kind else ""}" data-i="{n - 1}"><span class="lx-sn"><span class="lx-num">{n}</span>{svg("checkcircle")}</span><div class="lx-sb"><p class="lx-st">{st["t"]}</p>{code}'
                          f'{f"<div class=lx-btns>{btns}</div>" if btns else ""}{extra}</div></li>')
            prev = ls[i - 1] if i else None
            nxt = ls[i + 1] if i + 1 < len(ls) else None
            def lk(y, cls, lab):
                return f'<a class="{cls}" href="/code/{L["id"]}/{y["slug"]}/"><span class="muted small">{lab}</span>{e(y["title"])}</a>' if y else "<span></span>"
            pane = '<section id="ce-python" class="ce-pane" aria-label="Python editor" hidden></section>' if L["lang"] == "python" else '<section id="ce-html" class="ce-pane" aria-label="HTML and CSS editor" hidden></section>'
            done_next = f'<a class="lx-pill" href="{cfg["next"]}">{svg("arrowright")}<span>Next lesson: {e(nxt["title"])}</span></a>' if nxt else f'<a class="lx-pill" href="/code/{L["id"]}/{course["id"]}/">{svg("checkcircle")}<span>You finished every {e(L["name"])} lesson!</span></a>'
            body = f"""<div class="lx-les" data-lesson="{lid}">
<div class="lx-grid"><section class="lx-card" aria-label="Lesson">
<div class="lx-meta"><span class="lx-tag {L["colour"]}">{e(L["name"])}</span><span class="muted">{e(course["name"])} · {e(unit["name"])}</span>
<a class="lx-b lx-how" href="/code/help/" target="_blank" rel="noopener">{svg("search")}<span>How do I...</span></a><button type="button" class="lx-b lx-read" data-read hidden>{svg("sound")}<span>Read to me</span></button></div>
<h1>{e(x["title"])}</h1>
<p class="lx-intro">{x["intro"]}</p>
<ol class="lx-steps">{steps}</ol>
<div class="lx-done" hidden><div class="lx-doneh">{svg("checkcircle")}<b>Lesson done. Well done!</b></div>{done_next}</div>
<p class="lx-again"><button type="button" class="lx-link" data-again>Do this lesson again</button></p>
</section>
<div id="ce" class="ce lx-ed{"" if x.get("vars") else " lx-novars"}" data-sk="/assets/vendor/skulpt/">{pane}<noscript><p>The code editor needs JavaScript switched on.</p></noscript></div>
</div>
<div class="lx-toast" role="status" aria-live="polite"></div>
<nav class="pager">{lk(prev, "prev", "Previous lesson")}{lk(nxt, "next", "Next lesson")}</nav>
</div>
<script>window.MBZ_LESSON={json.dumps(cfg)};window.MBZ_CODE_ICONS={json.dumps(icons)};window.MBZ_CODE_FILES={CODE_FILES_JS}</script><script src="/assets/code.js?v={BUILD}" defer></script>"""
            write(f'/code/{L["id"]}/{x["slug"]}/', page(f'{x["title"]}: {L["name"]} lesson', body, [("Home", "/"), ("Code", "/code/"), (course["name"], f'/code/{L["id"]}/{course["id"]}/'), (x["title"], None)],
                                                       nav="code", head=js, main_cls="playwide", desc=f'{L["name"]} lesson, {course["name"]}: {x["short"]}. Short steps with the code editor right next to them.'))


def build_redirects():
    """Old addresses (topic, theme and small pages) go to their new place."""
    for t in DATA["topics"]:
        redirect(f'/gcse/{t["id"]}/', f'/gcse/#{t["id"]}', f'{t["code"]} {t["name"]}')
    for th in THEMES:
        redirect(f'/gcse/themes/{th["id"]}/', "/gcse/", "GCSE Computer Science")
    for k in order:
        redirect(old_url(k), url(k), where[k][2]["title"])


# ---- KS3 (Years 7 to 9): Learn topic pages + Make skill cards (Zack picked layout C, 2026-12-08) -------------
# Everything comes from content/ks3.json (order, years) and content/ks3/<project>.json (the cards). Change those
# when the scheme of work changes. Cards with no steps show as "Coming soon". assets/ks3.js does the year filter,
# the one-step-at-a-time cards, done ticks and the HTML editor.
KS3 = json.load(open(os.path.join(ROOT, "content", "ks3.json"), encoding="utf-8"))
KS3_CARDS = {p["slug"]: json.load(open(os.path.join(ROOT, "content", "ks3", p["slug"] + ".json"), encoding="utf-8")) for p in KS3["make"]}
KS3_JS = f'<script defer src="/assets/ks3.js?v={BUILD}"></script>'

def k3_years(ys):
    return '<span class="k3-yrs">' + "".join(f'<span class="k3-yr y{y}">Year {y}</span>' for y in ys) + "</span>"

CUR = ' aria-current="page"'
def course_switch(cur):
    tabs = [("ks3", "/ks3/", "KS3", "Years 7 to 9"), ("gcse", "/gcse/", "KS4 GCSE", "Years 10 and 11")]
    return ('<nav class="k3-switch" aria-label="Pick a course">' + "".join(
        f'<a href="{h}"{CUR if k == cur else ""}><b>{l}</b><span>{s}</span></a>' for k, h, l, s in tabs) + "</nav>")

def k3_card_url(slug, n=None):
    return f"/ks3/make/{slug}/" + (f"{n}/" if n else "")

def k3_sorter(tr):
    items = "".join(f'<li data-a="{e(a)}" data-why="{e(w)}"><icon name="{i}" sm>{e(t)}</li>' for t, a, w, i in tr["items"])
    return f'<p class="k3-lead">{e(tr["q"])}</p><div class="sorter" data-sort data-opts="{e(tr["opts"])}"><ul>{items}</ul></div>'

MOUSE = {"left": ("Click the left button", 'M8 3h4v6H3V8a5 5 0 0 1 5-5z'), "right": ("Click the right button", 'M12 3h4a5 5 0 0 1 5 5v1h-9z'),
         "middle": ("Hold the wheel down and move", 'M10.5 4.5h3v4h-3z'), "scroll": ("Roll the wheel", 'M10.5 4.5h3v4h-3z')}
def k3_mouse(kind):
    label, hot = MOUSE[kind]
    extra = '<path class="k3-mv" d="M12 -1v-3M10.5 -2.5L12 -4l1.5 1.5"/><path class="k3-mv" d="M12 14v3M10.5 15.5L12 17l1.5-1.5"/>' if kind == "scroll" else ""
    return (f'<figure class="k3-mouse"><svg viewBox="0 -5 24 30" aria-hidden="true"><rect x="3" y="3" width="18" height="21" rx="9" class="k3-mb"/>'
            f'<path d="{hot}" class="k3-hot"/><path d="M3 9h18M12 3v6" class="k3-ml"/>{extra}</svg><figcaption>{e(label)}</figcaption></figure>')

def k3_blocks(rows):
    out = []
    for cat, txt in rows:
        if cat == "gap":
            out.append('<div class="k3-gap"></div>'); continue
        inner = txt.startswith("    ")
        t = e(txt.strip())
        t = re.sub(r"\(([^)]*)\)", r'<span class="k3-in">\1</span>', t)
        t = re.sub(r"&lt;(.*?)&gt;", r'<span class="k3-cond">\1</span>', t)
        cls = f"k3-b k3-{cat}" + (" k3-inner" if inner else "") + (" k3-inner2" if txt.startswith("        ") else "") + (" k3-hat" if t.startswith("when") else "") + (" k3-end" if t == "end" else "")
        out.append(f'<div class="{cls}">{"" if t == "end" else t}</div>')
    return '<div class="k3-blocks" aria-label="Scratch blocks">' + "".join(out) + "</div>"

LOOKS = {
 "maze": '<svg viewBox="0 0 240 180" class="k3-look" role="img" aria-label="A maze with black walls and a green exit"><rect width="240" height="180" fill="#fff" stroke="#ccc"/>'
         '<path d="M10 10h220v160H10zM60 10v110M110 60v110M160 10v110M60 120h50" fill="none" stroke="#111" stroke-width="8"/><rect x="190" y="135" width="30" height="25" fill="#2fb34a"/></svg>',
 "shading": '<svg viewBox="0 0 200 50" class="k3-look" role="img" aria-label="Four round buttons, the third is picked"><rect width="200" height="50" rx="10" fill="#2b2b2b"/>'
            + "".join(f'<circle cx="{30 + i * 46}" cy="25" r="13" fill="{"#4a7bd0" if i == 2 else "#555"}" stroke="{"#ffd400" if i == 2 else "#777"}" stroke-width="{4 if i == 2 else 2}"/>' for i in range(4)) + "</svg>",
 "cells": '<svg viewBox="0 0 250 120" class="k3-look" role="img" aria-label="A grid with columns A to D and rows 1 to 4, cell B3 picked"><rect width="250" height="120" fill="#fff" stroke="#bbb"/>'
          + "".join(f'<text x="{60 + i * 55}" y="16" font-size="12" text-anchor="middle" fill="#555">{c}</text>' for i, c in enumerate("ABCD"))
          + "".join(f'<text x="14" y="{40 + r * 24}" font-size="12" text-anchor="middle" fill="#555">{r + 1}</text>' for r in range(4))
          + "".join(f'<path d="M{32 + i * 55} 22V118" stroke="#ddd"/>' for i in range(5)) + "".join(f'<path d="M28 {24 + r * 24}H248" stroke="#ddd"/>' for r in range(5))
          + '<rect x="87" y="72" width="55" height="24" fill="none" stroke="#1a7a3e" stroke-width="3"/></svg>',
 "tag": '<div class="k3-tag"><span class="o">&lt;h1&gt;<small>opening tag</small></span><span class="w">My games<small>what shows</small></span><span class="c">&lt;/h1&gt;<small>closing tag (has a /)</small></span></div>',
 "material": '<svg viewBox="0 0 70 230" class="k3-look k3-narrow" role="img" aria-label="A column of tab icons, the red ball near the bottom is picked"><rect width="70" height="230" rx="10" fill="#2b2b2b"/>'
             + "".join(f'<rect x="20" y="{12 + i * 26}" width="30" height="20" rx="5" fill="#555"/>' for i in range(7))
             + '<circle cx="35" cy="204" r="11" fill="#d0433a" stroke="#ffd400" stroke-width="4"/></svg>',
}

# More pictures for KS3 Learn pages and the Computer skills cards (2026-12-08). Plain SVG, no brand logos.
def _box(x, y, w, h, txt, fill="#eef2ff", stroke="#5b4bc4", fs=12, rx=6, tc="#222"):
    return (f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{rx}" fill="{fill}" stroke="{stroke}" stroke-width="2"/>'
            f'<text x="{x + w / 2}" y="{y + h / 2 + fs / 3}" font-size="{fs}" text-anchor="middle" fill="{tc}">{txt}</text>')
def _arrow(x1, y1, x2, y2):
    return f'<path d="M{x1} {y1}L{x2} {y2}" stroke="#555" stroke-width="2" marker-end="url(#ah)"/>'
_AH = '<defs><marker id="ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0L10 5L0 10z" fill="#555"/></marker></defs>'
def _svg(w, h, label, inner, cls="k3-look k3-wide"):
    return f'<svg viewBox="0 0 {w} {h}" class="{cls}" role="img" aria-label="{label}"><rect width="{w}" height="{h}" rx="10" fill="#fff" stroke="#ccc"/>{_AH}{inner}</svg>'

LOOKS.update({
 "ipo": _svg(360, 90, "Input, then process, then output", _box(15, 25, 95, 40, "Input: keyboard", "#e6f4ea", "#1a7a3e") + _arrow(112, 45, 130, 45)
        + _box(133, 25, 95, 40, "Process: CPU", "#eef2ff", "#5b4bc4") + _arrow(230, 45, 248, 45) + _box(250, 25, 95, 40, "Output: screen", "#fff4e0", "#b36b00")),
 "packets": _svg(360, 110, "A photo split into 4 numbered packets that travel separately, then join back together",
        _box(10, 35, 60, 40, "Photo") + "".join(_box(105 + (i % 2) * 70, 12 + (i // 2) * 50, 55, 34, f"Packet {i + 1}", "#fff4e0", "#b36b00", 10) for i in range(4))
        + _arrow(72, 55, 100, 30) + _arrow(72, 55, 100, 80) + _arrow(247, 30, 280, 55) + _arrow(247, 80, 280, 55) + _box(285, 35, 65, 40, "Photo")),
 "binary": _svg(360, 90, "Place values 128 64 32 16 8 4 2 1 over the bits 0 0 0 0 1 1 0 1, which add up to 13",
        "".join(f'<text x="{30 + i * 42}" y="25" font-size="13" text-anchor="middle" fill="#555">{v}</text>' for i, v in enumerate([128, 64, 32, 16, 8, 4, 2, 1]))
        + "".join(_box(14 + i * 42, 34, 32, 32, b, "#1a7a3e" if b == "1" else "#f2f2f2", "#1a7a3e" if b == "1" else "#bbb", 16, 6, "#fff" if b == "1" else "#555") for i, b in enumerate("00001101"))
        + '<text x="180" y="84" font-size="12" text-anchor="middle" fill="#222">8 + 4 + 1 = 13</text>'),
 "pixels": _svg(300, 130, "A tiny 6 by 6 picture of a smiley face made of pixels, with 1 for black and 0 for white",
        "".join(f'<rect x="{15 + c * 18}" y="{15 + r * 18}" width="17" height="17" fill="{"#222" if b == "1" else "#fff"}" stroke="#bbb"/>'
                for r, row in enumerate(["000000", "010010", "000000", "100001", "011110", "000000"]) for c, b in enumerate(row))
        + "".join(f'<text x="140" y="{28 + r * 18}" font-size="13" fill="#222" font-family="monospace">{row}</text>' for r, row in enumerate(["000000", "010010", "000000", "100001", "011110", "000000"]))
        + '<text x="215" y="60" font-size="11" fill="#555">1 = black</text><text x="215" y="80" font-size="11" fill="#555">0 = white</text>'),
 "flowchart": _svg(220, 260, "A flowchart: start, put on shoes, is it raining? yes: take a coat, then stop",
        '<ellipse cx="110" cy="25" rx="45" ry="16" fill="#e6f4ea" stroke="#1a7a3e" stroke-width="2"/><text x="110" y="29" font-size="12" text-anchor="middle">Start</text>'
        + _arrow(110, 41, 110, 58) + _box(55, 60, 110, 30, "Put on shoes") + _arrow(110, 90, 110, 106)
        + '<path d="M110 108L165 138L110 168L55 138Z" fill="#fff4e0" stroke="#b36b00" stroke-width="2"/><text x="110" y="142" font-size="11" text-anchor="middle">Raining?</text>'
        + '<text x="178" y="134" font-size="11" fill="#1a7a3e">Yes</text><text x="118" y="184" font-size="11" fill="#b33">No</text>'
        + '<path d="M165 138H200V200" stroke="#555" stroke-width="2" fill="none"/>' + _box(150, 200, 65, 26, "Take coat", fs=10) + _arrow(110, 168, 110, 222)
        + '<path d="M150 213H140" stroke="#555" stroke-width="2"/>'
        + '<ellipse cx="110" cy="238" rx="40" ry="14" fill="#e6f4ea" stroke="#1a7a3e" stroke-width="2"/><text x="110" y="242" font-size="12" text-anchor="middle">Stop</text>', "k3-look"),
 "shapes": _svg(360, 90, "Flowchart shapes: oval for start or stop, rectangle for a process, diamond for a decision, parallelogram for input or output",
        '<ellipse cx="45" cy="38" rx="35" ry="16" fill="#e6f4ea" stroke="#1a7a3e" stroke-width="2"/>' + _box(100, 22, 70, 32, "", "#eef2ff")
        + '<path d="M225 16L255 38L225 60L195 38Z" fill="#fff4e0" stroke="#b36b00" stroke-width="2"/><path d="M290 22H350L335 54H275Z" fill="#fde8ef" stroke="#b0306a" stroke-width="2"/>'
        + "".join(f'<text x="{x}" y="80" font-size="11" text-anchor="middle" fill="#222">{t}</text>' for x, t in [(45, "Start / stop"), (135, "Do something"), (225, "Question"), (312, "Input / output")])),
 "binsearch": _svg(360, 120, "Binary search for 11: look at the middle, 7, then throw away the left half and look at 11",
        "".join(_box(12 + i * 48, 15, 40, 30, v, "#eef2ff" if v != "7" else "#fff4e0", "#5b4bc4" if v != "7" else "#b36b00", 13) for i, v in enumerate(["1", "3", "5", "7", "9", "11", "13"]))
        + "".join(_box(12 + i * 48, 70, 40, 30, v, "#eee" if i < 4 else ("#e6f4ea" if v == "11" else "#eef2ff"), "#bbb" if i < 4 else ("#1a7a3e" if v == "11" else "#5b4bc4"), 13, 6, "#999" if i < 4 else "#222") for i, v in enumerate(["1", "3", "5", "7", "9", "11", "13"]))
        + '<text x="180" y="62" font-size="11" text-anchor="middle" fill="#555">11 is bigger than 7: throw away the left half</text>'),
 "winbtns": _svg(360, 80, "The top right of a window: minimise is a line, maximise is a square, close is an X",
        '<rect x="10" y="10" width="340" height="34" rx="4" fill="#f3f3f3" stroke="#ccc"/><text x="22" y="32" font-size="12" fill="#333">My work - Word</text>'
        + '<rect x="215" y="10" width="45" height="34" fill="#e4e4e4"/><path d="M231 28h14" stroke="#222" stroke-width="2"/>'
        + '<rect x="260" y="10" width="45" height="34" fill="#e4e4e4"/><rect x="276" y="20" width="13" height="13" fill="none" stroke="#222" stroke-width="2"/>'
        + '<rect x="305" y="10" width="45" height="34" fill="#d9372b"/><path d="M321 21l13 13M334 21l-13 13" stroke="#fff" stroke-width="2"/>'
        + '<text x="237" y="64" font-size="11" text-anchor="middle" fill="#222">Hide</text><text x="282" y="64" font-size="11" text-anchor="middle" fill="#222">Big / small</text><text x="327" y="64" font-size="11" text-anchor="middle" fill="#222">Close</text>'),
 "titlebar": _svg(360, 120, "Drag a window by its title bar at the top",
        '<rect x="30" y="20" width="200" height="90" rx="4" fill="#fff" stroke="#888"/><rect x="30" y="20" width="200" height="22" fill="#cfe0ff"/><text x="40" y="35" font-size="11">Title bar: grab here</text>'
        + '<path d="M190 28l6 14 2-6 6-2z" fill="#222" stroke="#fff"/>' + _arrow(240, 65, 320, 65) + '<text x="280" y="55" font-size="11" text-anchor="middle" fill="#555">drag</text>'),
 "snap": _svg(360, 120, "Two windows side by side, one on each half of the screen",
        '<rect x="10" y="10" width="340" height="100" rx="6" fill="#20324f"/><rect x="16" y="16" width="162" height="80" fill="#fff"/><rect x="16" y="16" width="162" height="14" fill="#cfe0ff"/>'
        + '<rect x="182" y="16" width="162" height="80" fill="#fff"/><rect x="182" y="16" width="162" height="14" fill="#ffe2b8"/>'
        + '<text x="97" y="62" font-size="11" text-anchor="middle">Notes</text><text x="263" y="62" font-size="11" text-anchor="middle">Browser</text>'
        + '<rect x="10" y="98" width="340" height="12" fill="#2b2b2b"/>'),
 "explorer": _svg(360, 140, "File Explorer: folders down the left side, files on the right",
        '<rect x="10" y="10" width="340" height="120" rx="4" fill="#fff" stroke="#888"/><rect x="10" y="10" width="340" height="22" fill="#f3f3f3"/><text x="20" y="25" font-size="11">File Explorer</text>'
        + '<rect x="10" y="32" width="100" height="98" fill="#f7f7f7"/>' + "".join(f'<rect x="18" y="{42 + i * 20}" width="14" height="11" rx="2" fill="#e8b84a"/><text x="38" y="{52 + i * 20}" font-size="11">{n}</text>' for i, n in enumerate(["Documents", "Downloads", "Pictures", "Desktop"]))
        + "".join(f'<rect x="{125 + (i % 3) * 75}" y="{45 + (i // 3) * 42}" width="22" height="18" rx="2" fill="{"#e8b84a" if i < 2 else "#5b8def"}"/><text x="{136 + (i % 3) * 75}" y="{75 + (i // 3) * 42}" font-size="10" text-anchor="middle">{n}</text>' for i, n in enumerate(["Computing", "English", "poster.docx", "notes.txt", "game.sb3"]))),
 "compose": _svg(360, 170, "A new email: To, Subject, the message, and a blue Send button",
        '<rect x="10" y="10" width="340" height="150" rx="6" fill="#fff" stroke="#888"/><rect x="10" y="10" width="340" height="24" rx="6" fill="#404040"/><text x="22" y="27" font-size="11" fill="#fff">New message</text>'
        + '<text x="22" y="52" font-size="11" fill="#555">To</text><path d="M20 58H340" stroke="#ddd"/><text x="22" y="74" font-size="11" fill="#555">Subject</text><path d="M20 80H340" stroke="#ddd"/>'
        + '<text x="22" y="100" font-size="11" fill="#999">Your message goes here</text>'
        + '<rect x="22" y="128" width="60" height="24" rx="12" fill="#0b57d0"/><text x="52" y="144" font-size="11" text-anchor="middle" fill="#fff">Send</text>'
        + '<path d="M100 134l8 8 6-14" stroke="#555" stroke-width="2" fill="none"/><text x="122" y="144" font-size="10" fill="#555">paperclip = attach</text>'),
 "iffill": '<svg viewBox="0 0 300 100" class="k3-look k3-wide" role="img" aria-label="Column E says Profit or Loss next to each snack"><rect width="300" height="100" fill="#fff" stroke="#bbb"/>'
        + "".join(f'<text x="{10 + i * 72}" y="18" font-size="11" fill="#555">{h}</text>' for i, h in enumerate(["Snack", "Takings", "Cost", "Profit?"]))
        + "".join(f'<text x="{10 + i * 72}" y="{40 + r * 20}" font-size="11" fill="{("#1a7a3e" if v == "Profit" else "#b33") if i == 3 else "#222"}">{v}</text>' for r, row in enumerate([["Crisps", "£20", "£12", "Profit"], ["Juice", "£8", "£10", "Loss"], ["Cookie", "£15", "£9", "Profit"]]) for i, v in enumerate(row)) + "</svg>",
 "chart": '<svg viewBox="0 0 260 130" class="k3-look k3-wide" role="img" aria-label="A bar chart of snacks sold, crisps is the tallest"><rect width="260" height="130" fill="#fff" stroke="#bbb"/><path d="M30 10V110H250" stroke="#555" fill="none"/>'
        + "".join(f'<rect x="{45 + i * 42}" y="{110 - h}" width="28" height="{h}" fill="#4a7bd0"/><text x="{59 + i * 42}" y="123" font-size="9" text-anchor="middle">{n}</text>' for i, (n, h) in enumerate([("Crisps", 85), ("Juice", 40), ("Cookie", 60), ("Apple", 25), ("Bar", 50)])) + "</svg>",
})

# A UK keyboard picture that lights up the keys a step needs: "kb": ["shift", "comma"]. Each key: (id, label, shifted symbol, width).
KB_ROWS = [
    [("backtick", "`", "¬", 1), ("1", "1", "!", 1), ("2", "2", '"', 1), ("3", "3", "£", 1), ("4", "4", "$", 1), ("5", "5", "%", 1), ("6", "6", "^", 1),
     ("7", "7", "&", 1), ("8", "8", "*", 1), ("9", "9", "(", 1), ("0", "0", ")", 1), ("minus", "-", "_", 1), ("equals", "=", "+", 1), ("backspace", "Back space", "", 2)],
    [("tab", "Tab", "", 1.5), ("q", "Q", "", 1), ("w", "W", "", 1), ("e", "E", "", 1), ("r", "R", "", 1), ("t", "T", "", 1), ("y", "Y", "", 1), ("u", "U", "", 1),
     ("i", "I", "", 1), ("o", "O", "", 1), ("p", "P", "", 1), ("lbracket", "[", "{", 1), ("rbracket", "]", "}", 1), ("enter", "Enter", "", 1.5)],
    [("caps", "Caps Lock", "", 1.8), ("a", "A", "", 1), ("s", "S", "", 1), ("d", "D", "", 1), ("f", "F", "", 1), ("g", "G", "", 1), ("h", "H", "", 1), ("j", "J", "", 1),
     ("k", "K", "", 1), ("l", "L", "", 1), ("semicolon", ";", ":", 1), ("quote", "'", "@", 1), ("hash", "#", "~", 1), ("enter2", "", "", 1.2)],
    [("shift", "Shift", "", 1.3), ("backslash", "\\", "|", 1), ("z", "Z", "", 1), ("x", "X", "", 1), ("c", "C", "", 1), ("v", "V", "", 1), ("b", "B", "", 1), ("n", "N", "", 1),
     ("m", "M", "", 1), ("comma", ",", "<", 1), ("period", ".", ">", 1), ("slash", "/", "?", 1), ("rshift", "Shift", "", 2.7)],
    [("ctrl", "Ctrl", "", 1.5), ("win", "Win", "", 1.2), ("alt", "Alt", "", 1.2), ("space", "Space", "", 6.6), ("altgr", "Alt Gr", "", 1.2), ("rctrl", "Ctrl", "", 1.5),
     ("left", "&#9664;", "", 1), ("down", "&#9660;", "", 1), ("right", "&#9654;", "", 1)],
]
def k3_keyboard(ids, cap=""):
    on = set(ids)
    if "enter" in on:
        on.add("enter2")
    rows = []
    for row in KB_ROWS:
        keys = "".join(f'<span class="k3-k{" on" if k in on else ""}{" wide" if w > 1 else ""}" style="flex:{w}"><i>{e(sh)}</i><b>{lab if lab.startswith("&#") else e(lab)}</b></span>' for k, lab, sh, w in row)
        rows.append(f'<div class="k3-kr">{keys}</div>')
    cap = f'<figcaption>{e(cap)}</figcaption>' if cap else ""
    return f'<figure class="k3-kb" aria-hidden="true"><div class="k3-kbd">{"".join(rows)}</div>{cap}</figure>'

def k3_pop(ic, label, inner, cls="k3-showp"):
    """A button that opens its help on top of the page (a pop-up), so the step it sits in never changes size."""
    return (f'<div class="{cls}"><button type="button" class="btn ghost k3-popbtn" aria-haspopup="dialog">{svg(ic)}<span>{e(label)}</span></button>'
            f'<div class="k3-pop" hidden><div class="k3-popin" role="dialog" aria-label="{e(label)}"><p class="k3-poph">{svg(ic)}<b>{e(label)}</b>'
            f'<button type="button" class="btn k3-popx">Close</button></p>{inner}</div></div></div>')

def k3_pics(s):
    """The pictures for a step, in order: "pics" (a list, for a process shown in 2 or 3 pictures) or the older single "screen"."""
    ps = s.get("pics") or ([{"screen": s["screen"], "verb": s.get("verb", "Click here"), "cap": s.get("cap", "")}] if s.get("screen") else [])
    if not ps:
        return ""
    many = len(ps) > 1
    inner = '<span class="k3-then k3-pthen" aria-hidden="true">then</span>'.join(f'<div class="k3-pic1">{k3_pic(x)}</div>' for x in ps)
    return f'<div class="k3-pics{" many n" + str(len(ps)) if many else ""}">{inner}</div>'

def k3_step(slug, n, i, s, total, lesson):
    """One step. Zack, 2026-12-10: picture first and big, then a short instruction with the keys, then the help buttons.
    ks3.js shows the steps one at a time with Back and Next."""
    say = " ".join(x for x in (s["h"] + ".", s["do"], s.get("t", "")) if x)
    pics = k3_pics(s)
    if not pics and (s.get("kb") or s.get("mouse")) and slug != "keyboard":
        # no screen picture: the keyboard (and mouse) with the keys lit up IS the picture
        pics = ('<div class="k3-pics k3-kbpic">' + (k3_keyboard(s["kb"], s.get("kbcap", "")) if s.get("kb") else "")
                + (k3_mouse(s["mouse"]) if s.get("mouse") else "") + "</div>")
        s = {k: v for k, v in s.items() if k not in ("kb", "mouse")}
    parts = [pics, '<div class="k3-sb">', f'<h2><span class="vh">Step {i}: </span>{e(s["h"])}</h2><p class="k3-do">{e(s["do"])}</p>']
    if s.get("keys"):
        parts.append('<p class="k3-keys">' + '<span class="k3-then">then</span>'.join(f"<kbd>{e(k)}</kbd>" for k in s["keys"]) + "</p>")
    tools = [f'<button type="button" class="k3-say" data-k3say="{e(say)}" hidden>{svg("sound")}<span>Read to me</span></button>']
    if s.get("kb") and slug == "keyboard":   # on the keyboard cards the keyboard IS the picture, so it shows straight away
        parts.append(k3_keyboard(s["kb"], s.get("kbcap", "")))
        if s.get("mouse"):
            tools.append(k3_pop("target", "Show me the mouse", k3_mouse(s["mouse"])))
    elif s.get("kb") or s.get("mouse"):   # pictures open on top of the page, so the step never changes size
        pic = (k3_keyboard(s["kb"], s.get("kbcap", "")) if s.get("kb") else "") + (k3_mouse(s["mouse"]) if s.get("mouse") else "")
        what = "the keys" if s.get("kb") and not s.get("mouse") else ("the mouse" if not s.get("kb") else "the keys and mouse")
        tools.append(k3_pop("keyboard" if s.get("kb") else "target", f"Show me {what}", pic))
    if s.get("blocks"):
        parts.append(k3_blocks(s["blocks"]))
    if s.get("code"):
        inp = f' data-inputs="{e(s["inputs"])}"' if s.get("inputs") else ""
        static = "" if slug == "python" else " data-static"
        parts.append(f'<p class="k3-lk">Type this</p><pre class="code-ex"{inp}{static}>{e(s["code"])}</pre>')
    if s.get("look") in LOOKS and not (s.get("screen") or s.get("pics")):
        parts.append(f'<figure class="k3-fig"><p class="k3-lk">{"Look at this" if s["look"] == "tag" else "It should look a bit like this"}</p>{LOOKS[s["look"]]}</figure>')
    if s.get("t"):
        parts.append(f'<p class="k3-t">{e(s["t"])}</p>')
    if s.get("card"):   # a challenge step that uses a skill card: link to it by name
        parts.append(f'<p class="k3-uses"><a href="{k3_card_url(slug, s["card"])}">{svg("bulb")}<span>Need help? Open the card <b>{e(KS3_CARDS[slug]["lessons"][s["card"] - 1]["title"])}</b></span></a></p>')
    stuck = s.get("stuck") or []
    sq = "".join(f'<li><b>{e(q)}</b><span>{e(a)}</span></li>' for q, a in stuck)
    tools.append(k3_pop("bulb", "Stuck?", f'<div class="k3-stuckbox"><ul class="k3-qa">{sq}</ul><p class="k3-more">Still stuck? Check <a href="{k3_card_url(slug)}#help">common questions</a>, then ask a partner.</p></div>', "k3-stuck"))
    parts.append(f'<div class="k3-tools">{"".join(tools)}</div></div>')
    return f'<section class="k3-step" id="step-{i}" data-step="{i}" aria-label="Step {i} of {total}">{"".join(parts)}</section>'

# The block kinds used on KS3 and KS4 topic pages, in this order, each with its own colour (CSS --b-<kind>) and icon.
# Zack, 2026-12-09: the same blocks on both, with Exam practice called Challenge on KS3.
BLOCKS = {"explain": ("book", "Explain"), "example": ("eye", "Worked example"), "try": ("puzzle", "Try it"),
          "watch": ("warning", "Watch out"), "life": ("globe", "Real life"), "points": ("checklist", "Key points"),
          "words": ("tag", "Key words"), "exam": ("pen", "Exam practice"), "challenge": ("target", "Challenge")}

def blk_head(kind, tag="h3", label=None):
    ic, name = BLOCKS[kind]
    return f'<{tag} class="bh b-{kind}"><span class="bh-ic">{svg(ic)}</span><span>{e(label or name)}</span></{tag}>'

def block_key(kinds):
    """A row of small coloured labels showing which colour means what."""
    return '<ol class="k3-route bkey" aria-label="Colour key">' + "".join(f'<li class="b-{k}">{svg(BLOCKS[k][0])}<span>{BLOCKS[k][1]}</span></li>' for k in kinds) + "</ol>"

def blk(kind, inner, id_=""):
    i = f' id="{id_}"' if id_ else ""
    return f'<div class="blk b-{kind}"{i} data-blk="{kind}">{blk_head(kind)}{inner}</div>'

K3_WIDGET = {"binary": '<div class="sim" data-binary data-targets="5,9,13,20"></div>', "pixels": '<div class="sim" data-pixels></div>',
             "crack": '<div class="sim" data-crack></div>', "speed": '<div class="speed" data-speed></div>'}
K3_WIDGET_LEAD = {"binary": "Tap the bits to make each number.", "pixels": "Paint a picture. Watch the binary change.",
                  "crack": "Type a made-up password (not your real one). See how long it takes to crack.", "speed": "Change the network. See how fast a file downloads."}

def k3_say(text, label="Read to me"):
    return f'<button type="button" class="k3-say" data-k3say="{e(text)}" hidden>{svg("sound")}<span>{label}</span></button>'

def k3_learn_year(t, y):
    d = t["y"][str(y)]
    goals = "".join(f'<li>{svg("checkcircle")}<span>{e(g)}</span></li>' for g in d["goals"])
    parts = []
    # Explain: picture cards
    cards = "".join(f'<li>{badge(ic)}<div><b>{e(h)}</b><span>{e(tx)}</span>{k3_say(h + ". " + tx)}</div></li>' for ic, h, tx in d.get("learn", []))
    look = f'<figure class="k3-fig">{LOOKS[d["look"]]}</figure>' if d.get("look") in LOOKS else ""
    parts.append(("explain", f'<ul class="k3-learn">{cards}</ul>{look}'))
    # Worked example: every step shows at once as a numbered strip (Zack, 2026-12-09: no tapping to reveal)
    exs = ""
    for x in d.get("ex", []):
        steps = "".join(f'<li style="--i:{n}"><span class="k3-sn">{n + 1}</span><span class="k3-st">{e(st)}</span></li>' for n, st in enumerate(x["steps"]))
        say = x["q"] + " " + " ".join(f"Step {n}. {st}" for n, st in enumerate(x["steps"], 1)) + " So: " + x["a"]
        exs += (f'<div class="k3-ex" data-k3ex><p class="k3-exq">{e(x["q"])}</p><ol class="k3-strip">{steps}</ol>'
                f'<p class="k3-exa" style="--i:{len(x["steps"])}">{svg("checkcircle")}<span>{e(x["a"])}</span></p>{k3_say(say)}</div>')
    if exs:
        parts.append(("example", exs))
    # Try it: sort (one card at a time), put in order, something to play with
    go = ""
    if d.get("try"):
        go += k3_sorter(d["try"])
    if d.get("order"):
        o = d["order"]
        go += f'<p class="k3-lead">{e(o["q"])}</p><div class="sim" data-order data-done="{e(o["done"])}"><ol>{"".join(f"<li>{e(x)}</li>" for x in o["steps"])}</ol></div>'
    if d.get("widget") in K3_WIDGET:
        go += f'<p class="k3-lead">{e(K3_WIDGET_LEAD[d["widget"]])}</p>{K3_WIDGET[d["widget"]]}'
    if go:
        parts.append(("try", go))
    if d.get("watch"):
        parts.append(("watch", '<ul class="bl-list">' + "".join(f'<li>{svg("warning")}<span>{e(w)}</span></li>' for w in d["watch"]) + "</ul>"))
    if d.get("life"):
        parts.append(("life", '<ul class="bl-life">' + "".join(f'<li>{badge(ic)}<span>{e(tx)}</span></li>' for ic, tx in d["life"]) + "</ul>"))
    if d.get("points"):
        parts.append(("points", '<ul class="bl-list">' + "".join(f'<li>{svg("checkcircle")}<span>{e(p_)}</span></li>' for p_ in d["points"]) + "</ul>"
                      + k3_say(" ".join(d["points"]))))
    kw = "".join(f'<button type="button" class="reveal kwr"><span class="rq">{e(a)}</span><span class="ra">{e(b)}</span></button>' for a, b in d["words"])
    parts.append(("words", f'<p class="muted small">Say what each one means, then tap to check.</p><div class="reveals">{kw}</div>'))
    qs = "".join(f'<div class="q" data-answer="{e(a)}"><p><b>{n}.</b> {e(q)}</p><div class="opts">{"".join(f"<button>{e(o)}</button>" for o in opts)}</div><p class="fb" aria-live="polite"></p></div>'
                 for n, (q, opts, a) in enumerate(d.get("quiz", []), 1))
    if qs:
        parts.append(("challenge", f'<p class="muted small">Tap the right answer.</p><div class="k3-quiz">{qs}</div>'))
    route = "".join(f'<li class="b-{k}">{svg(BLOCKS[k][0])}<span>{BLOCKS[k][1]}</span></li>' for k, _ in parts)
    body = "".join(blk(k, inner) for k, inner in parts)
    return (f'<section class="ov k3-ysec" id="year-{y}" data-k3y="{y}"><h2><span class="k3-yr y{y}">Year {y}</span></h2>'
            f'<div class="k3-aim"><p class="k3-goalh">{svg("target")}<span>By the end you can</span></p><ul class="k3-goals">{goals}</ul></div>'
            f'<ol class="k3-route" aria-label="On this page">{route}</ol>{body}</section>')

def build_study():
    """The Study tab: two big buttons, KS3 or KS4 GCSE (Zack, 2026-12-08)."""
    n_k3 = sum(1 for p in KS3["make"] for c in KS3_CARDS[p["slug"]]["lessons"] if c.get("steps"))
    big = [("/ks3/", "book", "KS3", "Years 7, 8 and 9", f'{len(KS3["learn"])} topics · {n_k3} skill cards', "#277a56"),
           ("/gcse/", "cpu", "KS4 GCSE", "Years 10 and 11 · J277", f'{len(SUBS)} topic pages · exam questions', "#5b4bc4")]
    btns = "".join(f'<a class="st-big" href="{h}" style="--pc:{c}"><span class="st-ic">{svg(i)}</span><span class="st-t">{e(t)}</span>'
                   f'<span class="st-s">{e(s_)}</span><span class="st-n">{e(n)}</span><span class="st-go">Start {e(t)}{svg("arrowright")}</span></a>' for h, i, t, s_, n, c in big)
    # Teachers reach this page from Library in their own menu, so it also links what pupils see elsewhere (2026-12-11).
    lib = "".join(f'<a class="ad-tile" href="{h}">{svg(i)}<b>{t}</b><span>{d}</span></a>' for h, i, t, d in (
        ("/revise/", "pen", "Practise", "Exam papers and topic tests"), ("/code/", "terminal", "Code", "Lessons, toolbox and editor"),
        ("/play/", "play", "Pupils' games", "Join screen and games to play alone")))
    body = f"""<h1><span class="p-lbl">Learn</span><span class="t-lbl">Library</span></h1>
<p class="lede">Which course are you on?</p>
<div class="st-pick">{btns}</div>
<div class="t-show lib-more" style="flex-direction:column;margin-top:24px"><h2>Also in the Library</h2>
<nav class="ad-tiles" aria-label="More for teachers">{lib}</nav></div>"""
    write("/study/", page("Learn", body, [("Home", "/"), ("Learn", None)], nav="gcse", full_title="Learn: KS3 Computing or KS4 GCSE Computer Science · MadeByZack",
                          desc="Pick your course: KS3 Computing (Years 7 to 9) or KS4 GCSE Computer Science J277 (Years 10 and 11)."))

def build_ks3():
    crumbs0 = [("Home", "/"), ("Learn", "/study/"), ("KS3", None)]
    def yattr(ys):
        return " ".join(str(y) for y in ys)
    learn = "".join(f'<li data-k3y="{yattr(t["years"])}"><a class="subcard" href="/ks3/learn/{t["slug"]}/">{badge(t["icon"])}<span class="scbody"><span class="sct">{e(t["name"])}</span>'
                    f'<span class="scs">{e(t["line"])}</span>{k3_years(t["years"])}</span></a></li>' for t in KS3["learn"])
    shelf, skills = [], []
    for p in KS3["make"]:
        cards = KS3_CARDS[p["slug"]]["lessons"]
        ready = sum(1 for c in cards if c.get("steps"))
        (skills if p.get("group") == "skills" else shelf).append(f'<li data-k3y="{yattr(p["years"])}"><a class="k3-proj" href="{k3_card_url(p["slug"])}" style="--pc:{p["colour"]}"><span class="k3-pic">{svg(p["icon"])}</span>'
                     f'<span class="k3-pb"><b>{e(p["name"])}</b>{k3_years(p["years"])}<span class="k3-pl">{e(p["line"])}</span>'
                     f'<span class="k3-cnt">{ready} card{"s" if ready != 1 else ""} ready</span></span></a></li>')
    yb = "".join(f'<button type="button" class="k3-yb" data-k3yr="{v}" aria-pressed="false">{l}</button>' for v, l in [("", "All years"), ("7", "Year 7"), ("8", "Year 8"), ("9", "Year 9")])
    body = f"""{course_switch("ks3")}
<h1>KS3 Computing</h1>
<p class="lede">Years 7, 8 and 9. Topics to learn, computer skills, then cards for making things.</p>
<div class="k3-yfilter" role="group" aria-label="Show topics for">{yb}</div>
<section class="k3-sec"><h2 class="hi">{badge("book", "sm")}<span>Learn</span></h2>
<ul class="subcards k3-list">{learn}</ul></section>
<section class="k3-sec"><h2 class="hi">{badge("laptop", "sm")}<span>Computer skills</span></h2>
<p class="muted">Using the keyboard, Windows and email. Short steps with a Stuck? button on every step.</p>
<ul class="k3-shelf">{"".join(skills)}</ul></section>
<section class="k3-sec"><h2 class="hi">{badge("wrench", "sm")}<span>Make: skill cards</span></h2>
<p class="muted">Make games, web pages and more. Use them in lessons or as extensions.</p>
<ul class="k3-shelf">{"".join(shelf)}</ul></section>"""
    write("/ks3/", page("KS3 Computing", body, crumbs0, nav="gcse", head=KS3_JS, full_title="KS3 Computing (Years 7 to 9) · MadeByZack",
                         desc="KS3 Computing for Years 7 to 9: e-safety, networks, AI, algorithms and more, plus step-by-step skill cards for Scratch, Python, HTML, spreadsheets and Blender."))
    # Learn pages
    L = KS3["learn"]
    for i, t in enumerate(L):
        secs = []
        for y in t["years"]:
            secs.append(k3_learn_year(t, y))
        prev, nxt = (L[i - 1] if i else None), (L[i + 1] if i + 1 < len(L) else None)
        def lk(x, cls, lab):
            return f'<a class="{cls}" href="/ks3/learn/{x["slug"]}/"><span class="muted small">{lab}</span>{e(x["name"])}</a>' if x else "<span></span>"
        yb = "".join(f'<button type="button" class="k3-yb" data-k3yr="{y}" aria-pressed="false">Year {y}</button>' for y in t["years"])
        body = f"""<p class="eyebrow">KS3 · Learn</p>
<div class="h1i">{badge(t["icon"], "lg")}<h1>{e(t["name"])}</h1></div>
<p class="lede">{e(t["line"])}.</p>
<div class="k3-yfilter" role="group" aria-label="Pick your year" data-k3only>{yb}</div>
<div class="overview">{"".join(secs)}</div>
<nav class="pager">{lk(prev, "prev", "Previous")}{lk(nxt, "next", "Next")}</nav>"""
        write(f'/ks3/learn/{t["slug"]}/', page(t["name"], body, [("Home", "/"), ("KS3", "/ks3/"), (t["name"], None)], nav="gcse", head=KS3_JS,
                                               full_title=f'{t["name"]} · KS3 Computing · MadeByZack', desc=f'KS3 Computing: {t["name"]}. {t["line"]}.'))
    # Make: one page per set of skill cards, one page per card
    for p in KS3["make"]:
        data, slug = KS3_CARDS[p["slug"]], p["slug"]
        cards = data["lessons"]
        # "parts" (optional) groups the cards under headings, e.g. the lessons of a unit. Card addresses stay /<n>/ (the
        # order in the file), so new cards are always added at the end; the number shown is the place in the reading order.
        parts = data.get("parts") or [{"h": "", "cards": list(range(1, len(cards) + 1))}]
        order = [n for pt in parts for n in pt["cards"]]
        shown = {n: i for i, n in enumerate(order, 1)}
        def tile(n):
            # Zack, 2026-12-10: a picture tile, not a list row. No numbers, no long aim: the picture and the title say it.
            c = cards[n - 1]
            badge_ = ('<span class="k3-ext k3-chal">Challenge</span>' if c.get("result") else
                      '<span class="k3-ext">Extension</span>' if c.get("ext") else "")
            art = K3_ART.get(c.get("result") or c.get("art") or "", "")
            if not art:
                st0 = next((st for st in c.get("steps", []) if st.get("screen") or st.get("pics")), None)
                art = k3_pics(st0) if st0 else svg(p["icon"])
            if c.get("steps"):
                return (f'<li><a class="k3-tile{" big" if c.get("result") else ""}" href="{k3_card_url(slug, n)}" data-k3done="{slug}/{n}" title="{e(c["aim"])}">'
                        f'<span class="k3-thumb" aria-hidden="true">{art}</span><span class="k3-tt"><b>{e(c["title"])}</b>{badge_}</span>'
                        f'<span class="k3-tick" aria-hidden="true">{svg("checkcircle")}</span></a></li>')
            return (f'<li><div class="k3-tile soon"><span class="k3-thumb" aria-hidden="true">{art}</span><span class="k3-tt"><b>{e(c["title"])}</b>'
                    f'<span class="k3-ext">Coming soon</span></span></div></li>')
        grouped = bool(data.get("parts"))
        if grouped:
            tabs = "".join(f'<li><a class="k3-ltab{" chal" if pt.get("kicker") == "Make it!" else ""}" href="#part-{j}" data-k3part="{j}" role="tab" aria-controls="part-{j}"><span class="k3-lpic">{svg(pt.get("icon", "book"))}</span>'
                           f'<span class="k3-lt"><small>{e(pt.get("kicker", ""))}</small><b>{e(pt.get("short", pt["h"]))}</b></span>'
                           f'<span class="k3-lprog" data-k3prog="{" ".join(f"{slug}/{m}" for m in pt["cards"] if cards[m - 1].get("steps"))}"></span></a></li>'
                           for j, pt in enumerate(parts, 1))
            tiles = [f'<ul class="k3-lessons" role="tablist" aria-label="Pick a lesson">{tabs}</ul>'] + [
                f'<section class="k3-lpanel" id="part-{j}" role="tabpanel"><h2>{e(pt["h"])}</h2>{("<p class=" + chr(34) + "muted" + chr(34) + ">" + e(pt["line"]) + "</p>") if pt.get("line") else ""}'
                f'<ul class="k3-tiles">{"".join(tile(n) for n in pt["cards"])}</ul></section>' for j, pt in enumerate(parts, 1)]
        else:
            tiles = [f'<ul class="k3-tiles">{"".join(tile(n) for n in order)}</ul>']
        part_of = {n: pt["h"] for pt in parts for n in pt["cards"]}
        part_link = {n: (f'#part-{j}' if pt["h"] else "") for j, pt in enumerate(parts, 1) for n in pt["cards"]}
        help_ = "".join(f'<li><details><summary><b>{e(q)}</b></summary><span>{e(a)}</span></details></li>' for q, a in data.get("help", []))
        body = f"""<p class="eyebrow">KS3 · Make</p>
<div class="k3-head" style="--pc:{p["colour"]}"><span class="k3-pic">{svg(p["icon"])}</span><div><h1>{e(p["name"])}</h1>{k3_years(p["years"])}</div></div>
<p class="lede">{e(data["setup"])}</p>
<div class="k3-set{" grouped" if grouped else ""}">{"".join(tiles)}</div>
{k3_ask()}
<section class="k3-help" id="help"><h2 class="hi">{badge("bulb", "sm")}<span>Common questions</span></h2><p class="muted">Check here before you put your hand up. Tap a question to see the answer.</p><ul class="k3-qa k3-qad">{help_}</ul></section>"""
        write(k3_card_url(slug), page(p["name"], body, [("Home", "/"), ("KS3", "/ks3/"), (p["name"], None)], nav="gcse", head=KS3_JS, main_cls="k3wide",
                                      full_title=f'{p["name"]} · KS3 Computing · MadeByZack', desc=f'{p["name"]}: short step-by-step KS3 Computing tasks. {p["line"]}.'))
        for n, c in enumerate(cards, 1):
            if not c.get("steps"):
                continue
            steps = c["steps"]
            slist = "".join(f'<li><a href="#step-{i}" data-k3go="{i}"><span class="k3-dot" aria-hidden="true">{svg("checkcircle")}</span><span>{e(s["h"])}</span></a></li>' for i, s in enumerate(steps, 1))
            slist += f'<li><a href="#step-done" data-k3go="done"><span class="k3-dot" aria-hidden="true">{svg("thumbup")}</span><span>Finished</span></a></li>'
            panels = "".join(k3_step(slug, n, i, s, len(steps), c) for i, s in enumerate(steps, 1))
            nxt = next((m for m in order[shown[n]:] if cards[m - 1].get("steps")), None)
            nxt_btn = f'<a class="gobtn" href="{k3_card_url(slug, nxt)}">Next card: {e(cards[nxt - 1]["title"])}</a>' if nxt else ""
            done = (f'<section class="k3-donebox" id="step-done"><div class="k3-big">{svg("checkcircle")}</div><h2>All done?</h2>'
                    f'<p class="k3-do">{e(c.get("done", "Well done."))}</p><button type="button" class="btn k3-markdone" data-k3mark>{svg("checkcircle")}<span>Tick this card as done</span></button>'
                    f'<div class="k3-nav">{nxt_btn}<a class="btn ghost" href="{k3_card_url(slug)}">All {e(p["tool"])} cards</a></div></section>')
            ext = '<span class="k3-ext">Extension</span>' if c.get("ext") else ""
            goal = ""
            if c.get("result"):   # challenges: a big picture of what you will make
                goal = f'<figure class="k3-goal"><p class="k3-lk">You will make this</p>{K3_ART.get(c["result"], "")}</figure>'
            body = f"""<p class="eyebrow"><a href="{k3_card_url(slug)}{part_link[n]}">{e(p["name"])}{e(" · " + part_of[n]) if part_of[n] else ""}</a>{ext}</p>
<div class="k3-chead"><div><h1>{e(c["title"])}</h1><p class="lede">{e(c["aim"])}</p></div>{goal}</div>
<div class="k3-steps" data-k3card="{slug}/{n}">
<nav class="k3-slist" aria-label="Steps"><ol>{slist}</ol></nav>
<div class="k3-panels">{panels}{done}</div>
<div class="k3-stepnav" hidden><button type="button" class="btn ghost k3-back">{svg("arrowleft")}<span>Back</span></button>
<button type="button" class="btn k3-next"><span>Next</span>{svg("arrowright")}</button></div>
<p class="k3-allp" hidden><button type="button" class="k3-all">Show all the steps on one page</button></p></div>"""
            write(k3_card_url(slug, n), page(c["title"], body, [("Home", "/"), ("KS3", "/ks3/"), (p["name"], k3_card_url(slug)), (c["title"], None)], nav="gcse", head=KS3_JS, main_cls="k3wide",
                                             full_title=f'{c["title"]} · {p["name"]} · MadeByZack', desc=f'{p["name"]}, card {n}: {c["aim"]}'))

def k3_ask():
    steps = [("eye", "Read the step again"), ("bulb", "Press Stuck?"), ("users", "Ask a partner"), ("user", "Then ask your teacher")]
    return ('<ol class="k3-ask" aria-label="If you get stuck">' + "".join(f'<li>{svg(i)}<span><b>{n}</b> {e(t)}</span></li>' for n, (i, t) in enumerate(steps, 1)) + "</ol>")

def ks3_search():
    out = [{"y": "KS3", "t": "KS3 Computing", "c": "Years 7 to 9", "u": "/ks3/", "b": "KS3 Year 7 Year 8 Year 9 " + " ".join(t["name"] for t in KS3["learn"] + KS3["make"])}]
    for t in KS3["learn"]:
        ws = [w for y in t["years"] for w in t["y"][str(y)]["words"]]
        out.append({"y": "KS3", "t": t["name"], "c": "KS3 Learn", "u": f'/ks3/learn/{t["slug"]}/', "w": [a for a, b in ws], "d": " ".join(b for a, b in ws),
                    "b": t["line"] + " " + " ".join(g for y in t["years"] for g in t["y"][str(y)]["goals"])})
    for p in KS3["make"]:
        cards = KS3_CARDS[p["slug"]]["lessons"]
        out.append({"y": "KS3", "t": p["name"], "c": "KS3 Make", "u": k3_card_url(p["slug"]), "b": p["line"] + " " + " ".join(c["title"] for c in cards)})
        for n, c in enumerate(cards, 1):
            if c.get("steps"):
                out.append({"y": "KS3", "t": c["title"], "c": p["name"], "u": k3_card_url(p["slug"], n),
                            "b": c["aim"] + " " + " ".join(s["h"] + " " + s["do"] for s in c["steps"])})
    return out


def main():
    if os.path.exists(OUT):
        shutil.rmtree(OUT)
    os.makedirs(OUT)
    shutil.copytree(os.path.join(ROOT, "assets"), os.path.join(OUT, "assets"))
    shutil.copy(os.path.join(ROOT, "CNAME"), OUT)
    shutil.copy(os.path.join(ROOT, "assets", "images", "icon-180.png"), os.path.join(OUT, "icon.png"))   # /icon.png is used in code lessons and toolbox examples
    open(os.path.join(OUT, ".nojekyll"), "w").close()
    build_home()
    build_revise()
    build_settings()
    build_reports()
    build_coins()
    build_course()
    build_ks3()
    build_study()
    for i, (t, st) in enumerate(SUBS):
        build_subtopic(i, t, st)
    build_full_lessons()
    build_teach()   # after the sub topic pages: their sections become explanation slides
    build_redirects()
    build_account()
    if AUTH.get("api"):
        build_character()
    build_privacy()
    build_join()
    build_search()
    build_games()
    build_fast_four()   # after build_games: uses its bank.json
    build_codebot()
    # build_bumper()  # off 2026-12-12 (Zack): Bumper Ball is teacher-hosted only, no pupil solo page
    build_typing()
    build_code()
    build_learn()
    build_toolbox()
    build_help()
    write_seo_files()
    # Folders with no page of their own (e.g. /code/python/, /ks3/learn/) send people up to the nearest page,
    # so a shortened address never shows "not found" (usability review 19, 2026-12-12).
    for d, subs, files in os.walk(OUT):
        rel = os.path.relpath(d, OUT)
        if rel == "." or rel.split(os.sep)[0] in ("assets",) or "index.html" in files or not subs:
            continue
        up = os.path.dirname(rel)
        while up and not os.path.exists(os.path.join(OUT, up, "index.html")):
            up = os.path.dirname(up)
        to = "/" + (up.replace(os.sep, "/") + "/" if up else "")
        with open(os.path.join(d, "index.html"), "w", encoding="utf-8") as fh:
            fh.write(f'<!DOCTYPE html><html lang="en-GB"><head><meta charset="utf-8"><meta name="robots" content="noindex">'
                     f'<meta http-equiv="refresh" content="0; url={to}"><link rel="canonical" href="{to}"><title>MadeByZack</title></head>'
                     f'<body><p><a href="{to}">Go to this part of MadeByZack</a></p></body></html>')
    write("404.html", page("Page not found", '<h1>Page not found</h1><p class="lede">That page does not exist. Try the <a href="/gcse/">GCSE topics</a>.</p>', index=False))
    print(f"Built {len(SUBS)} sub topic pages ({len(order)} small pages folded in) into _site/")

if __name__ == "__main__":
    main()
