"""Add a checked question batch to the site (content/questions.json), in the format the topic pages and Revise use.

    python3 exam-bank/add_batch.py <batch.json> [--skip id,id]

Each batch question (see question-writer-instructions.md) becomes {marks, q, ms, hint?, guide?, accept?, reject?, src}.
Answer types that need a layout (mcq, table, match, order) are drawn as print-friendly HTML.
Questions already added (same src id) are skipped, so running it twice is safe.
"""
import json, os, random, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
QFILE = os.path.join(ROOT, "content", "questions.json")
L = "ABCDEFGHIJ"


def table(cols, rows):
    head = "".join(f"<th>{c}</th>" for c in cols)
    body = "".join("<tr>" + "".join(f"<td>{'' if v is None else v}</td>" for v in r) + "</tr>" for r in rows)
    return f'<table class="tbl" style="min-width:0"><thead><tr>{head}</tr></thead><tbody>{body}</tbody></table>'


def convert(b):
    d, t = b.get("data") or {}, b["type"]
    q = (f'{b["context"]}<br>' if b.get("context") else "") + b["question"]
    ms = list(b["ms"])
    if t in ("mcq", "mcq_multi"):
        n = 1 if t == "mcq" else len(d["answers"])
        q += f'<br>Tick <b>{"one" if n == 1 else n}</b> box{"" if n == 1 else "es"}.<ul class="qopts" style="list-style:none;padding-left:0">' + "".join(f"<li>&#9744; {o}</li>" for o in d["options"]) + "</ul>"
    elif t in ("table", "truth_table", "trace_table"):
        q += table(d["columns"], d["rows"])
    elif t == "match":
        q += "<br>Write the letter of the right job next to each one." + table(["", "Letter"], [[x, None] for x in d["left"]])
        q += '<ul class="qopts" style="list-style:none;padding-left:0">' + "".join(f"<li><b>{L[i]}</b> {r}</li>" for i, r in enumerate(d["right"])) + "</ul>"
        ms = [f'{d["left"][a]}: {L[r]} ({d["right"][r]})' for a, r in d["pairs"]]
    elif t == "order":
        items = list(d["items"])
        order = list(range(len(items)))
        rnd = random.Random(b["id"])
        while order == sorted(order):
            rnd.shuffle(order)
        q += "<br>Number the steps 1 to %d." % len(items) + table(["Step", "Order"], [[items[i], None] for i in order])
    if b.get("levels"):
        ms = ["Indicative content: " + "; ".join(b.get("indicative", []))] + [f'Level {x["level"]} ({x["marks"]} marks): {x["descriptor"]}' for x in b["levels"]]
    if b.get("model_answer") and b["marks"] >= 4 and t in ("short", "extended"):
        ms.append("Example:" + f'<p>{b["model_answer"]}</p>')
    out = {"marks": b["marks"], "q": q, "ms": ms}
    if b.get("hint"):
        out["hint"] = b["hint"]
    if b.get("ms_note") and not b.get("levels"):
        out["guide"] = b["ms_note"]
    if b.get("allow"):
        out["accept"] = b["allow"]
    if b.get("reject"):
        out["reject"] = b["reject"]
    out["src"] = b["id"]
    return out


def main():
    path = sys.argv[1]
    skip = set(sys.argv[sys.argv.index("--skip") + 1].split(",")) if "--skip" in sys.argv else set()
    batch = json.load(open(path, encoding="utf-8"))
    qs = json.load(open(QFILE, encoding="utf-8"))
    added = 0
    for b in batch:
        have = {x.get("src") for x in qs.get(b["spec"], [])}
        if b["id"] in skip or b["id"] in have:
            continue
        qs.setdefault(b["spec"], []).append(convert(b))
        added += 1
    with open(QFILE, "w", encoding="utf-8") as f:
        json.dump(qs, f, ensure_ascii=False, indent=1)
    print(f"Added {added} questions from {os.path.basename(path)}")


if __name__ == "__main__":
    main()
