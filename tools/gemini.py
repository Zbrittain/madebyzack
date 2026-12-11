#!/usr/bin/env python3
"""Helpers for working with Gemini (which cannot reach GitHub).

  python3 tools/gemini.py bundle OUTDIR   write the repo as a few text bundles Gemini can read
  python3 tools/gemini.py apply INBOX     apply Gemini's answer files (FILE / EDIT / DELETE blocks)
  python3 tools/gemini.py apply INBOX --check   only check that everything would apply

Answer format (also in docs/gemini/instructions.md):

  ===== FILE: path/from/repo/root.ext =====
  whole file text
  ===== END FILE =====

  ===== EDIT: path/from/repo/root.ext =====
  <<<<<<< FIND
  exact text that is in the file now (must appear exactly once)
  =======
  new text
  >>>>>>> REPLACE
  ===== END EDIT =====

  ===== DELETE: path/from/repo/root.ext =====
"""
import os, re, sys, shutil, datetime

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TEXT_EXT = {".py", ".js", ".mjs", ".css", ".html", ".json", ".md", ".yml", ".yaml", ".gs", ".txt", ".svg"}
SKIP_DIRS = ("assets/vendor/", "assets/images/", "assets/audio/", "_site/", ".git/")

# Bundle name, list of path prefixes (first match wins, in this order).
BUNDLES = [
    ("01-guide", ["CLAUDE.md", "README.md", "docs/", "backend/README.md", "exam-bank/README.md"]),
    ("02-build-and-tools", ["build.py", "icons.py", "tracer.py", "full_lessons.py", "ks3_", "tools/", ".github/", "exam-bank/", "CNAME"]),
    ("03-games-front-end", ["assets/game.", "assets/fx.js", "assets/gamecards.js", "assets/avatar.js", "assets/bounty.js",
                            "assets/climb.js", "assets/draw.js", "assets/fish.js", "assets/fort.js", "assets/paint.js",
                            "assets/pinpoint.js", "assets/race.js", "assets/tycoon.js", "assets/qr.js", "assets/codebot",
                            "assets/type"]),
    ("04-site-css", ["assets/site.css"]),
    ("05-site-js-and-other-pages", ["assets/"]),
    ("06-backend-games-and-login", ["backend/"]),
    ("07-gcse-content", ["content/gcse.json", "content/subtopics/", "content/concepts/", "content/pages/", "content/questions.json"]),
    ("08-game-question-banks", ["content/games/"]),
    ("09-ks3-code-lessons-other", ["content/"]),
]


def repo_files():
    out = []
    for dp, dn, fn in os.walk(ROOT):
        rel_dir = os.path.relpath(dp, ROOT).replace(os.sep, "/")
        rel_dir = "" if rel_dir == "." else rel_dir + "/"
        dn[:] = sorted(d for d in dn if not (rel_dir + d + "/").startswith(SKIP_DIRS) and d not in (".git", "_site", "__pycache__", "node_modules"))
        for f in sorted(fn):
            rel = rel_dir + f
            if os.path.splitext(f)[1].lower() in TEXT_EXT or f in ("CNAME",):
                out.append(rel)
    return out


MAX_PART = 200_000  # bytes per bundle file; Gemini cuts off uploads at roughly 330 KB


def file_blocks(rel):
    """Text blocks for one file. A file too big for one bundle is cut into pieces at line breaks."""
    with open(os.path.join(ROOT, rel), encoding="utf-8", errors="replace") as fh:
        body = fh.read().rstrip()
    whole = f"===== FILE: {rel} =====\n{body}\n===== END FILE =====\n"
    if len(whole.encode()) <= MAX_PART - 2000:
        return [whole]
    chunks, cur, size = [], [], 0
    for line in body.split("\n"):
        n = len(line.encode()) + 1
        if cur and size + n > MAX_PART - 4000:
            chunks.append("\n".join(cur)); cur, size = [], 0
        cur.append(line); size += n
    chunks.append("\n".join(cur))
    t = len(chunks)
    return [f"===== FILE PIECE {i} of {t}: {rel} =====\n{c}\n===== END FILE PIECE {i} of {t} =====\n" for i, c in enumerate(chunks, 1)]


def bundle(outdir):
    os.makedirs(outdir, exist_ok=True)
    for f in os.listdir(outdir):  # remove old bundles so stale ones never get uploaded
        if re.match(r"^\d\d-.*\.txt$", f):
            os.remove(os.path.join(outdir, f))
    groups = {name: [] for name, _ in BUNDLES}
    for rel in repo_files():
        for name, prefixes in BUNDLES:
            if any(rel == p or rel.startswith(p) for p in prefixes):
                groups[name].append(rel)
                break
    stamp = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
    index = [f"MadeByZack repo bundles, made {stamp}.",
             "Upload only the bundle files that hold the code you need (each is under 200 KB so Gemini reads all of it).",
             "Every file starts with ===== FILE: <path> ===== and ends with ===== END FILE =====.",
             "A very big file is cut into pieces (===== FILE PIECE 1 of 2: <path> =====) across bundle files: upload every piece,",
             "and change such a file only with EDIT blocks, never a whole FILE block.", ""]
    for name, files in groups.items():
        parts, cur, size = [], [], 0  # each part: list of (rel, block)
        for rel in files:
            for blk in file_blocks(rel):
                n = len(blk.encode())
                if cur and size + n > MAX_PART - 500:
                    parts.append(cur); cur, size = [], 0
                cur.append((rel, blk)); size += n
        if cur:
            parts.append(cur)
        for k, part in enumerate(parts, 1):
            fname = name + (f"-part{k}" if len(parts) > 1 else "") + ".txt"
            head = f"MadeByZack repo bundle {fname}, made {stamp}. Holds: " + ", ".join(dict.fromkeys(r for r, _ in part)) + "\n"
            text = head + "\n" + "\n".join(b for _, b in part)
            with open(os.path.join(outdir, fname), "w", encoding="utf-8") as fh:
                fh.write(text)
            index.append(f"{fname} ({len(text.encode())//1024} KB)")
            index += ["    " + r for r in dict.fromkeys(r for r, _ in part)]
    with open(os.path.join(outdir, "00-file-list.txt"), "w", encoding="utf-8") as fh:
        fh.write("\n".join(index) + "\n")
    # Gemini's instructions sit beside the bundles too, so one folder has everything.
    gdir = os.path.join(ROOT, "docs", "gemini")
    for f in sorted(os.listdir(gdir)):
        shutil.copy(os.path.join(gdir, f), os.path.join(outdir, f))
    print("\n".join(l for l in index if not l.startswith("    ")))


BLOCK = re.compile(r"^=====\s*(FILE|EDIT|DELETE):\s*(.+?)\s*=====\s*$", re.M)
END = {"FILE": re.compile(r"^=====\s*END FILE\s*=====\s*$", re.M), "EDIT": re.compile(r"^=====\s*END EDIT\s*=====\s*$", re.M)}
HUNK = re.compile(r"^<<<<<<< FIND[ \t]*\n(.*?)^=======[ \t]*\n(.*?)^>>>>>>> REPLACE[ \t]*$", re.M | re.S)


def unfence(body):
    lines = body.split("\n")
    while lines and not lines[0].strip():
        lines.pop(0)
    while lines and not lines[-1].strip():
        lines.pop()
    if len(lines) >= 2 and lines[0].strip().startswith("```") and lines[-1].strip() == "```":
        lines = lines[1:-1]
    return "\n".join(lines)


def safe_path(p):
    p = p.strip().strip("`*").strip()
    while p.startswith("./"):
        p = p[2:]
    if not p or p.startswith(("/", "\\")) or ".." in p.split("/") or re.match(r"^[A-Za-z]:", p):
        raise ValueError(f"unsafe path: {p!r}")
    if p.startswith((".git/", "_site/")):
        raise ValueError(f"not allowed: {p}")
    return p


def parse(text):
    text = text.replace("\r\n", "\n")
    ops, pos = [], 0
    while True:
        m = BLOCK.search(text, pos)
        if not m:
            break
        kind, path = m.group(1), safe_path(m.group(2))
        if kind == "DELETE":
            ops.append(("DELETE", path, None))
            pos = m.end()
            continue
        e = END[kind].search(text, m.end())
        if not e:
            raise ValueError(f"{kind} {path}: no ===== END {kind} ===== line")
        body = text[m.end() + 1:e.start()]
        if kind == "FILE":
            ops.append(("FILE", path, unfence(body) + "\n"))
        else:
            hunks = [(f[:-1] if f.endswith("\n") else f, r[:-1] if r.endswith("\n") else r) for f, r in HUNK.findall(body)]
            if not hunks:
                raise ValueError(f"EDIT {path}: no <<<<<<< FIND / ======= / >>>>>>> REPLACE parts")
            ops.append(("EDIT", path, hunks))
        pos = e.end()
    return ops


def apply(inbox, check=False):
    files = sorted(f for f in os.listdir(inbox) if os.path.isfile(os.path.join(inbox, f)) and not f.startswith("."))
    if not files:
        print("Inbox is empty.")
        return 1
    ops = []
    for f in files:
        with open(os.path.join(inbox, f), encoding="utf-8", errors="replace") as fh:
            found = parse(fh.read())
        print(f"{f}: {len(found)} change(s)")
        ops += found
    if not ops:
        print("No FILE / EDIT / DELETE blocks found.")
        return 1
    staged, problems = {}, []
    def current(p):
        if p in staged:
            return staged[p]
        fp = os.path.join(ROOT, p)
        return open(fp, encoding="utf-8").read() if os.path.exists(fp) else None
    for kind, path, data in ops:
        if kind == "FILE":
            staged[path] = data
        elif kind == "DELETE":
            staged[path] = None
        else:
            text = current(path)
            if text is None:
                problems.append(f"EDIT {path}: file does not exist")
                continue
            for i, (find, repl) in enumerate(data, 1):
                n = text.count(find)
                if n != 1:
                    # forgive trailing-space differences
                    loose = re.compile(r"[ \t]*\n".join(re.escape(l.rstrip()) for l in find.split("\n")))
                    hits = list(loose.finditer(text))
                    if len(hits) == 1:
                        text = text[:hits[0].start()] + repl + text[hits[0].end():]
                        continue
                    problems.append(f"EDIT {path} part {i}: FIND text found {n} times (needs exactly 1): {find[:80]!r}")
                    continue
                text = text.replace(find, repl, 1)
            staged[path] = text
    if problems:
        print("\nPROBLEMS (nothing was changed):")
        print("\n".join(" - " + p for p in problems))
        return 2
    for path, text in staged.items():
        print(("delete " if text is None else "write  ") + path)
    if check:
        return 0
    for path, text in staged.items():
        fp = os.path.join(ROOT, path)
        if text is None:
            if os.path.exists(fp):
                os.remove(fp)
        else:
            os.makedirs(os.path.dirname(fp) or ".", exist_ok=True)
            with open(fp, "w", encoding="utf-8", newline="\n") as fh:
                fh.write(text)
    done = os.path.join(inbox, "done", datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%d-%H%M"))
    os.makedirs(done, exist_ok=True)
    for f in files:
        shutil.move(os.path.join(inbox, f), os.path.join(done, f))
    print(f"\nApplied. Inbox files moved to {done}")
    return 0


if __name__ == "__main__":
    if len(sys.argv) >= 3 and sys.argv[1] == "bundle":
        bundle(sys.argv[2])
    elif len(sys.argv) >= 3 and sys.argv[1] == "apply":
        sys.exit(apply(sys.argv[2], check="--check" in sys.argv))
    else:
        print(__doc__)
        sys.exit(1)
