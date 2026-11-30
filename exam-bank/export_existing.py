"""Export the questions already on the site, one file per sub topic, so the
question writer can avoid repeating them.

Run:  python3 exam-bank/export_existing.py [output folder]
Writes existing-<code>.json files (default: exam-bank/existing/).
"""
import html, json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, "exam-bank", "existing")
DATA = json.load(open(os.path.join(ROOT, "content", "gcse.json"), encoding="utf-8"))
MIXED = json.load(open(os.path.join(ROOT, "content", "questions.json"), encoding="utf-8"))
CONCEPTS = {}
cdir = os.path.join(ROOT, "content", "concepts")
for f in sorted(os.listdir(cdir)):
    if f.endswith(".json"):
        CONCEPTS.update(json.load(open(os.path.join(cdir, f), encoding="utf-8")))


def plain(h):
    return html.unescape(re.sub(r"<[^>]+>", "", h or "")).strip()


def item(concept, q):
    return {"concept": concept, "marks": q["marks"], "question": plain(q["q"]),
            "ms": [plain(m) for m in q["ms"]]}


os.makedirs(OUT, exist_ok=True)
for t in DATA["topics"]:
    for st in t["subtopics"]:
        rows = [item("(overview)", q) for q in MIXED.get(st["code"], [])]
        for c in st["concepts"]:
            key = c["shared"] if "shared" in c else t["id"] + "/" + c["slug"]
            for q in CONCEPTS.get(key, {}).get("q", []):
                rows.append(item(key.split("/", 1)[1], q))
        with open(os.path.join(OUT, f"existing-{st['code']}.json"), "w", encoding="utf-8") as fh:
            json.dump(rows, fh, indent=1, ensure_ascii=False)
print(f"Wrote {sum(len(st['concepts']) > 0 for t in DATA['topics'] for st in t['subtopics'])} files to {OUT}")
