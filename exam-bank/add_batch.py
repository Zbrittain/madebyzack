"""Add a checked question batch to the site (content/questions.json), in the format the topic pages and Revise use.

    python3 exam-bank/add_batch.py <batch.json> [--skip id,id]

Each batch question (see question-writer-instructions.md) becomes {marks, q, ms, hint?, guide?, accept?, reject?, bands?, src}.
Answer types that need a layout (mcq, table, match, order) are drawn as print-friendly HTML.
Questions already added (same src id) are skipped, so running it twice is safe.
"""
import json, os, random, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
QFILE = os.path.join(ROOT, "content", "questions.json")
L = "ABCDEFGHIJ"


def table(cols, rows):
    head = "".join(f"<th>{c}</th>" for c in cols)
    body = "".join("<tr>" + "".join(f"<td>{'' if v is None else v}</td>" for v in r) + "</tr>" for r in rows)
    return f'<table class="tbl" style="min-width:0"><thead><tr>{head}</tr></thead><tbody>{body}</tbody></table>'


def parse_logic(expr):
    """'(A AND B) OR NOT C' -> nested tuples: ("OR", ("AND", "A", "B"), ("NOT", "C"))."""
    toks = re.findall(r"\(|\)|AND|OR|NOT|[A-Za-z]\w*", expr)
    pos = [0]
    def peek():
        return toks[pos[0]] if pos[0] < len(toks) else None
    def take():
        pos[0] += 1
        return toks[pos[0] - 1]
    def atom():
        t = take()
        if t == "NOT":
            return ("NOT", atom())
        if t == "(":
            e = binary()
            take()
            return e
        return t
    def binary():
        left = atom()
        while peek() in ("AND", "OR"):
            op = take()
            left = (op, left, atom())
        return left
    return binary()


def logic_svg(expr, out="P"):
    """A logic circuit drawing in the same style as the site's own circuit questions."""
    tree, rows, wires, gates, labels = parse_logic(expr), [], [], [], []
    def height(n):
        return 0 if isinstance(n, str) else 1 + max(height(c) for c in n[1:])
    def place(n):
        """Returns (output x, output y)."""
        if isinstance(n, str):
            y = 22 + 36 * len(rows)
            rows.append(n)
            labels.append(f'<text x="2" y="{y + 5}">{n}</text>')
            return 18, y
        kids = [place(c) for c in n[1:]]
        x = 50 + (height(n) - 1) * 95
        y = sum(k[1] for k in kids) / len(kids)
        if n[0] == "NOT":
            (kx, ky), = kids
            y = ky
            wires.append(f'<path d="M{kx} {ky} H{x}"/>')
            gates.append(f'<path d="M{x} {y - 12} L{x + 28} {y} L{x} {y + 12} Z"/><circle cx="{x + 33}" cy="{y}" r="5"/>')
            return x + 38, y
        pins = [y - 10, y + 10]
        for (kx, ky), py in zip(sorted(kids, key=lambda k: k[1]), pins):
            mid = x - 14 if kx < x - 14 else (kx + x) / 2
            wires.append(f'<path d="M{kx} {ky} H{mid} V{py} H{x + (6 if n[0] == "OR" else 0)}"/>')
        if n[0] == "AND":
            gates.append(f'<path d="M{x} {y - 16} H{x + 18} A16 16 0 0 1 {x + 18} {y + 16} H{x} Z"/>')
            return x + 34, y
        gates.append(f'<path d="M{x} {y - 16} Q{x + 38} {y - 16} {x + 46} {y} Q{x + 38} {y + 16} {x} {y + 16} Q{x + 12} {y} {x} {y - 16} Z"/>')
        return x + 46, y
    ox, oy = place(tree)
    wires.append(f'<path d="M{ox} {oy} H{ox + 30}"/>')
    labels.append(f'<text x="{ox + 36}" y="{oy + 5}">{out}</text>')
    w, h = ox + 52, 36 * len(rows) + 8
    return (f'<figure class="fig"><svg class="dia" viewBox="0 0 {w:.0f} {h}" style="max-width:{w:.0f}px" role="img" aria-label="Logic circuit for {out} = {expr}">'
            f'<g stroke="currentColor" stroke-width="2" fill="none">{"".join(wires)}</g><g class="acc" stroke-width="2">{"".join(gates)}</g>'
            f'<g font-size="13" class="mut">{"".join(labels)}</g></svg></figure>')


def convert(b):
    d, t = b.get("data") or {}, b["type"]
    q = (f'{b["context"]}<br>' if b.get("context") else "") + b["question"]
    ms = list(b["ms"])
    if t in ("mcq", "mcq_multi"):
        n = 1 if t == "mcq" else len(d["answers"])
        q += f'<br>Tick <b>{"one" if n == 1 else n}</b> box{"" if n == 1 else "es"}.<ul class="qopts" style="list-style:none;padding-left:0">' + "".join(f"<li>&#9744; {o}</li>" for o in d["options"]) + "</ul>"
    elif t in ("table", "truth_table", "trace_table"):
        q += table(d["columns"], d["rows"])
        if d.get("answer"):
            ms.append("Example:" + table(d["columns"], d["answer"]))
    elif t == "logic_diagram":
        pic = logic_svg(d["expression"], d.get("output", "P"))
        if d.get("task") == "expression":
            q += pic
            ms.insert(0, f'Answer: {d.get("output", "P")} = {d["expression"]}')
        else:
            ms.append("Example:" + pic)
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
        # OCR-style mark bands (shown as a table above the indicative points), then the indicative content
        ms = list(b.get("indicative", []))
        names = {3: "High", 2: "Mid", 1: "Low", 0: ""}
        bands = [[str(x["marks"]).replace("-", "–"), names.get(x["level"], ""), x["descriptor"]] for x in b["levels"]]
    if b.get("model_answer") and b["marks"] >= 4 and t in ("short", "extended"):
        ms.append("Example:" + f'<p>{b["model_answer"]}</p>')
    out = {"marks": b["marks"], "q": q, "ms": ms}
    if b.get("hint"):
        out["hint"] = b["hint"]
    if b.get("starter"):
        out["starter"] = b["starter"]
    if b.get("breakdown"):
        out["bd"] = b["breakdown"]
    if b.get("ms_note") and not b.get("levels"):
        out["guide"] = b["ms_note"]
    if b.get("levels"):
        out["bands"] = bands
        out["guide"] = "Marked in mark bands, not 1 mark per point. Read the whole answer, pick the band that fits best, then the mark within it. The points above are ideas, not a checklist."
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
