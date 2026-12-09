"""Measure 'giveaways' in multiple choice questions (right answer too easy to spot).
Run: python3 tools/mcq_audit.py   (add -v to list the worst questions)"""
import json, os, re, sys, glob, html
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

def items():
    for f in ("bank-1", "bank-2", "bank-ks3"):
        d = json.load(open(os.path.join(ROOT, "content", "games", f + ".json"), encoding="utf-8"))
        for k, v in d.items():
            if k.startswith("_"):
                continue
            for i, x in enumerate(v):
                yield f"{f}:{k}:{i}", x[0], x[1], x[2:5], None
    k = json.load(open(os.path.join(ROOT, "content", "ks3.json"), encoding="utf-8"))
    for t in k["learn"]:
        for y, d in t.get("y", {}).items():
            for i, (q, o, a) in enumerate(d.get("quiz", [])):
                yield f"ks3:{t['slug']}:Y{y}:{i}", q, a, [x for x in o if x != a], o.index(a)
    for p in glob.glob(os.path.join(ROOT, "content", "**", "*.html"), recursive=True) + glob.glob(os.path.join(ROOT, "content", "concepts", "*.json")):
        s = open(p, encoding="utf-8").read().replace('\\"', '"')
        for m in re.finditer(r'class="q" data-answer="([^"]*)"[^>]*>(.*?)<div class="opts">(.*?)</div>', s, re.S):
            opts = [html.unescape(re.sub("<[^>]+>", "", b)).strip() for b in re.findall(r"<button[^>]*>(.*?)</button>", m.group(3), re.S)]
            a = html.unescape(m.group(1))
            if a in opts:
                yield f"page:{os.path.relpath(p, ROOT)}", re.sub("<[^>]+>", "", m.group(2)), a, [x for x in opts if x != a], opts.index(a)

QUAL = re.compile(r"\b(because|so that|which|that|when|while|by|using|only|each|every|usually|both|without|instead|rather)\b", re.I)
ALL = re.compile(r"\b(all|none) of (the|these) (above|options)\b", re.I)

def words(s):
    return len(s.split())

def check(q, right, wrongs):
    tells = []
    L = [len(right)] + [len(w) for w in wrongs]
    if len(right) > max(L[1:]):
        tells.append("longest")
    if len(right) >= 1.5 * (sum(L[1:]) / len(L[1:])) and len(right) - max(L[1:]) >= 8:
        tells.append("much longer")
    rq, wq = len(QUAL.findall(right)), max(len(QUAL.findall(w)) for w in wrongs)
    if rq >= 1 and wq == 0:
        tells.append("only qualified")
    if "," in right and not any("," in w for w in wrongs):
        tells.append("only comma")
    if any(ALL.search(o) for o in [right] + wrongs):
        tells.append("all of above")
    return tells

def main():
    verbose = "-v" in sys.argv
    rows = list(items())
    counts, worst, pos = {}, [], [0, 0, 0, 0]
    by = {}
    for src, q, r, w, p in rows:
        if len(w) < 1:
            continue
        t = check(q, r, w)
        b = src.split(":")[0]
        by.setdefault(b, [0, 0])
        by[b][0] += 1
        if "longest" in t:
            by[b][1] += 1
        for x in t:
            counts[x] = counts.get(x, 0) + 1
        if p is not None and len(w) == 3:
            pos[p] += 1
        if len(t) >= 2:
            worst.append((src, q, r, w, t))
    n = sum(v[0] for v in by.values())
    print(f"{n} multiple choice questions")
    for b, (m, l) in by.items():
        print(f"  {b:9} {m:5}  right answer longest: {100*l/m:4.0f}%")
    for k in ("longest", "much longer", "only qualified", "only comma", "all of above"):
        print(f"  {k:15} {counts.get(k,0):5}  ({100*counts.get(k,0)/n:.0f}%)")
    print("  2+ giveaways   ", len(worst))
    print("  fixed-position page quizzes, right answer in slot 1-4:", pos)
    if verbose:
        for x in worst:
            print(x)

if __name__ == "__main__":
    main()
