"""Add game questions from a batch file: python3 tools/add_questions.py batch.json
Batch: {"<topic code>": [[question, right, wrong, wrong, wrong, why], ...], ...}
Appends to content/games/bank-1/bank-2/bank-ks3.json, skipping duplicates (same question text, any topic)."""
import json, os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FILES = ["bank-1", "bank-2", "bank-ks3"]
banks = {f: json.load(open(os.path.join(ROOT, "content", "games", f + ".json"), encoding="utf-8")) for f in FILES}
norm = lambda s: " ".join(s.lower().split()).rstrip("?.")
seen = {norm(q[0]) for b in banks.values() for k, v in b.items() if not k.startswith("_") for q in v}
batch = json.load(open(sys.argv[1], encoding="utf-8"))
added, skipped = 0, []
for code, qs in batch.items():
    f = next((f for f in FILES if code in banks[f]), None)
    if not f: sys.exit(f"unknown topic {code}")
    for q in qs:
        if len(q) != 6 or not all(isinstance(x, str) and x.strip() for x in q):
            sys.exit(f"bad question in {code}: {q}")
        if len({x.lower().strip() for x in q[1:5]}) != 4:
            sys.exit(f"answers not all different in {code}: {q[0]}")
        if norm(q[0]) in seen:
            skipped.append(q[0]); continue
        seen.add(norm(q[0])); banks[f][code].append(q); added += 1
for f in FILES:
    with open(os.path.join(ROOT, "content", "games", f + ".json"), "w", encoding="utf-8") as fh:
        json.dump(banks[f], fh, ensure_ascii=False, indent=1)
print(f"added {added}, skipped {len(skipped)} duplicates", skipped[:5])
for f in FILES:
    print(f, {k: len(v) for k, v in banks[f].items() if not k.startswith("_") and len(v) < 50})
