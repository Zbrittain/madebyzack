"""Check a question batch from the question-writer chat before it goes in the bank.

Usage: python3 exam-bank/check_batch.py exam-bank/batches/1.1.1-batch1.json [existing-1.1.1.json]

Checks the format (required fields, ids, concept ids, types and their data), adds up marks and
the mix of types and difficulty, re-checks truth tables, and lists questions whose wording is close
to an existing question. It can't judge whether a written answer is right: read those by hand.
"""
import difflib, json, re, sys
from collections import Counter

REQ = ["id", "spec", "concepts", "paper", "type", "command", "marks", "difficulty", "question", "ms",
       "model_answer", "guide", "hint", "source", "status"]
TYPES = {"mcq", "mcq_multi", "one_word", "calc", "short", "extended", "table", "truth_table", "trace_table",
         "logic_diagram", "code_write", "code_complete", "match", "order"}
NEEDS_DATA = TYPES - {"short", "extended"}


def concept_ids():
    """Concept ids per sub topic, read from the list at the end of question-writer-instructions.md."""
    here = __file__.rsplit("/", 1)[0] if "/" in __file__ else "."
    text = open(here + "/question-writer-instructions.md", encoding="utf-8").read()
    return {m.group(1): set(x.strip() for x in m.group(2).split(","))
            for m in re.finditer(r"^- (\d\.\d\.\d) [^:]+: (.+)$", text, re.M)}


def logic(expr, v):
    py = re.sub(r"\bAND\b", " and ", re.sub(r"\bOR\b", " or ", re.sub(r"\bNOT\b", " not ", expr)))
    return int(bool(eval(py, {"__builtins__": {}}, {k: bool(x) for k, x in v.items()})))


def main(path, existing=None):
    qs = json.load(open(path, encoding="utf-8"))
    cons, problems = concept_ids(), []
    ids = [q.get("id") for q in qs]
    for i in {i for i in ids if ids.count(i) > 1}:
        problems.append(f"{i}: id used more than once")
    for q in qs:
        qid = q.get("id", "?")
        miss = [f for f in REQ if f not in q]
        if miss:
            problems.append(f"{qid}: missing {', '.join(miss)}")
            continue
        if not re.fullmatch(r"\d\.\d\.\d-b\d+-\d{3}", qid):
            problems.append(f"{qid}: id doesn't follow <sub topic>-b<batch>-<3 digits>")
        bad = set(q["concepts"]) - cons.get(q["spec"], set())
        if bad:
            problems.append(f"{qid}: unknown concept ids {sorted(bad)}")
        if q["type"] not in TYPES:
            problems.append(f"{qid}: unknown type {q['type']}")
        if q["type"] in NEEDS_DATA and "data" not in q:
            problems.append(f"{qid}: type {q['type']} needs data")
        if q["paper"] == 2 and "section" not in q:
            problems.append(f"{qid}: Paper 2 question with no section")
        if len(q["ms"]) < q["marks"] and q["type"] != "extended":
            problems.append(f"{qid}: fewer mark scheme points ({len(q['ms'])}) than marks ({q['marks']})")
        if q["source"] != "ai-generated" or q["status"] != "draft":
            problems.append(f"{qid}: source/status should be ai-generated/draft")
        # the hint is a nudge: it mustn't give the answer away
        hint = str(q.get("hint", "")).lower()
        short_ans = [str(x).lower() for x in (q.get("data") or {}).get("accept", [])]
        if q.get("type") in ("mcq", "mcq_multi"):
            d = q.get("data") or {}
            short_ans += [str(d["options"][k]).lower() for k in ([d["answer"]] if "answer" in d else d.get("answers", [])) if isinstance(k, int) and k < len(d.get("options", []))]
        if hint and any(len(x) > 2 and re.search(r"\b" + re.escape(x) + r"\b", hint) for x in short_ans):
            problems.append(f"{qid}: the hint gives the answer away")
        if hint and len(hint.split()) > 35:
            problems.append(f"{qid}: hint is long ({len(hint.split())} words), keep it under 30")
        if q["type"] == "extended" and not (q.get("levels") and q.get("indicative")):
            problems.append(f"{qid}: extended question needs levels and indicative")
        # OCR style: levels (mark bands) only for the 8 mark extended answer, bands 6-8 / 3-5 / 1-2 / 0
        if q.get("levels") and [str(x.get("marks")) for x in q["levels"]] != ["6-8", "3-5", "1-2", "0"]:
            problems.append(f"{qid}: levels should be 6-8, 3-5, 1-2 and 0, like OCR's mark bands")
        if q["type"] == "extended" and q["marks"] != 8:
            problems.append(f"{qid}: OCR only uses levels for 8 mark answers; mark a {q['marks']} mark answer as 1 mark per point (type short)")
        cw, qt = q.get("command", ""), re.sub(r"<[^>]+>", " ", q["question"]).lower()
        if cw in ("state", "identify", "give", "name") and q["marks"] > 1 and not re.search(r"\b(two|three|four|five|each)\b", qt) and q["type"] not in ("table", "match", "truth_table", "mcq_multi"):
            problems.append(f"{qid}: '{cw}' for {q['marks']} marks: say how many (e.g. 'Give <b>two</b>...')")
        if cw in ("explain", "describe", "compare", "discuss") and q["marks"] == 1:
            problems.append(f"{qid}: '{cw}' is never worth 1 mark")
        if q["type"] in ("short", "one_word", "extended") and cw and not re.search(r"\b" + re.escape(cw.split()[0]) + r"\b", qt):
            problems.append(f"{qid}: command word '{cw}' isn't in the question text")
        d = q.get("data", {})
        if q["type"] == "mcq" and not 0 <= d.get("answer", -1) < len(d.get("options", [])):
            problems.append(f"{qid}: mcq answer out of range")
        if q["type"] == "mcq_multi" and any(not 0 <= a < len(d.get("options", [])) for a in d.get("answers", [])):
            problems.append(f"{qid}: mcq_multi answer out of range")
        if q["type"] == "match":
            pairs = d.get("pairs", [])
            if sorted(p[0] for p in pairs) != list(range(len(d.get("left", [])))) or sorted(p[1] for p in pairs) != list(range(len(d.get("right", [])))):
                problems.append(f"{qid}: match pairs don't use every item once")
        if q["type"] in ("table", "truth_table", "trace_table"):
            for r, a in zip(d.get("rows", []), d.get("answer", [])):
                if len(r) != len(a) or any(x is not None and x != y for x, y in zip(r, a)):
                    problems.append(f"{qid}: a given cell doesn't match the answer row {r}")
        if q["type"] == "truth_table":
            expr = re.search(r"=\s*([A-Z()\sANDORT]+?)\s*</code>", q["question"])
            if expr:
                cols = d["columns"]
                for a in d["answer"]:
                    v = dict(zip(cols[:-1], a[:-1]))
                    if logic(expr.group(1), v) != a[-1]:
                        problems.append(f"{qid}: truth table row {a} looks wrong for {expr.group(1)}")
    print(f"{len(qs)} questions, {sum(q.get('marks', 0) for q in qs)} marks")
    print("Types:", dict(Counter(q.get("type") for q in qs)))
    print("Difficulty:", dict(sorted(Counter(q.get("difficulty") for q in qs).items())))
    print("Concepts:", dict(Counter(c for q in qs for c in q.get("concepts", []))))
    print("Format problems:" if problems else "Format problems: none")
    for p in problems:
        print("  -", p)
    if existing:
        ex = json.load(open(existing, encoding="utf-8"))
        norm = lambda s: re.sub(r"<[^>]+>|[^a-z0-9 ]", "", s.lower())
        print("Closest existing questions (wording only, check the meaning by hand):")
        for q in qs:
            best = max(ex, key=lambda e: difflib.SequenceMatcher(None, norm(q["question"]), norm(e["question"])).ratio())
            r = difflib.SequenceMatcher(None, norm(q["question"]), norm(best["question"])).ratio()
            if r > 0.6:
                print(f"  - {q['id']} ({r:.2f}): {best['question'][:80]}")


if __name__ == "__main__":
    main(*sys.argv[1:3])
