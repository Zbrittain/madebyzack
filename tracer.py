"""Runs a short Python example at build time and records each step, for the code stepper on the site.

trace_code(code, setup, inputs) -> {"code": [...], "cols": [...], "steps": [...]} or None if it can't run.
Each step: l = the line that just ran (1-based), say = what happened, set = {variable: value} that changed,
out = anything printed, r = the trace table row the values go in.
Only our own example code is run, with no real files, a fixed random seed and pretend input.
"""
import random as _random
import re
import sys

SIMPLE = (int, float, str, bool, type(None))


def _show(v):
    if isinstance(v, str):
        return '"' + v + '"'
    if isinstance(v, (list, tuple)):
        return "[" + ", ".join(_show(x) for x in v) + "]"
    if isinstance(v, bool):
        return "True" if v else "False"
    return str(v)


def _ok(v):
    return isinstance(v, SIMPLE) or (isinstance(v, (list, tuple)) and len(v) <= 12 and all(isinstance(x, SIMPLE) for x in v))


class _FakeFile:
    def __init__(self, out):
        self.out = out
    def write(self, s):
        return len(s)
    writeLine = write
    def read(self):
        return ""
    def readline(self):
        return ""
    readLine = readline
    def close(self):
        pass


def trace_code(code, setup="", inputs=()):
    lines = code.split("\n")
    out, events, ins = [], [], list(inputs)

    def fake_print(*a, sep=" ", end="\n"):
        out.append(sep.join(str(x) for x in a))

    def fake_input(prompt=""):
        v = ins.pop(0) if ins else ""
        out.append(str(prompt) + v)
        return v

    def fake_import(name, *a, **k):
        if name in ("random", "math"):
            return __import__(name)
        raise ImportError(name)

    safe = {n: __builtins__[n] if isinstance(__builtins__, dict) else getattr(__builtins__, n)
            for n in ("range", "len", "str", "int", "float", "bool", "round", "abs", "min", "max", "sum", "list",
                      "True", "False", "None", "ord", "chr", "sorted", "enumerate", "Exception", "ValueError")}
    safe.update(print=fake_print, input=fake_input, open=lambda *a, **k: _FakeFile(out), __import__=fake_import)
    g = {"__builtins__": safe, "__name__": "__snippet__"}
    _random.seed(4)
    try:
        exec(setup, g)
    except Exception:
        return None
    pre = {k for k in g if k != "__builtins__"}
    start = {k: _show(g[k]) for k in pre if _ok(g[k]) and not k.startswith("_")}
    try:
        comp = compile(code, "<snippet>", "exec")
    except SyntaxError:
        return None

    def snap(frame):
        loc = frame.f_locals
        return {k: _show(v) for k, v in loc.items() if not k.startswith("_") and _ok(v)}

    def tracer(frame, event, arg):
        if frame.f_code.co_filename != "<snippet>":
            return None
        if event in ("line", "return"):
            text = lines[frame.f_lineno - 1] if 0 < frame.f_lineno <= len(lines) else ""
            cond = None
            m = re.match(r"\s*(if|elif|while)\s+(.*):\s*$", text)
            if event == "line" and m and "input(" not in m.group(2):
                try:
                    cond = bool(eval(m.group(2), frame.f_globals, frame.f_locals))
                except Exception:
                    cond = None
            events.append({"l": frame.f_lineno, "ev": event, "fn": frame.f_code.co_name, "s": snap(frame),
                           "o": len(out), "cond": cond, "ret": _show(arg) if event == "return" and _ok(arg) and frame.f_code.co_name != "<module>" else None})
            if len(events) > 300:
                raise RuntimeError("too long")
        return tracer

    sys.settrace(tracer)
    try:
        exec(comp, g)
    except Exception:
        return None
    finally:
        sys.settrace(None)
    events.append({"l": None, "ev": "end", "fn": "<module>", "s": {k: _show(v) for k, v in g.items() if k not in pre and not k.startswith("_") and _ok(v)}, "o": len(out), "cond": None, "ret": None})

    cols, steps, row, rowfill, calls = [], [], 0, set(), []
    # setup values (e.g. a score to test) are shown from the start
    cols += list(start)
    cur = dict(start)
    rowfill = set(start)
    for i, ev in enumerate(events[:-1]):
        nxt = events[i + 1]
        text = lines[ev["l"] - 1].strip() if ev["l"] else ""
        if nxt["fn"] != ev["fn"] and ev["ev"] == "line" and nxt["fn"] != "<module>" and nxt["ev"] == "line":
            calls.append(ev["l"])
        if ev["ev"] == "return":
            if not ev["ret"]:
                if calls:
                    calls.pop()
                continue
            line = calls.pop() if calls else ev["l"]
        elif ev["ev"] == "line":
            if text.startswith("return"):
                continue
            line = ev["l"]
        else:
            continue
        changed = {k: v for k, v in nxt["s"].items() if cur.get(k) != v}
        printed = out[ev["o"]:nxt["o"]]
        say = _caption(text, ev, nxt, changed, printed, lines)
        if not say:
            continue
        fill = set(changed) | ({"Output"} if printed else set())
        newrow = bool(fill & rowfill) or (text.startswith("for ") and changed and rowfill)
        if newrow:
            row += 1
            rowfill = set()
        rowfill |= fill
        for k in changed:
            if k not in cols:
                cols.append(k)
        cur.update(changed)
        steps.append({"l": line, "say": say, "set": changed, "out": "\n".join(printed) or None, "r": row})
    if not steps:
        return None
    return {"code": lines, "cols": cols + ["Output"], "start": start, "steps": steps}


def _caption(text, ev, nxt, changed, printed, lines):
    def vals(d):
        return ", ".join(f"{k} = {v}" for k, v in d.items())
    if ev["ev"] == "return":
        back = f"{ev['fn']} has finished, so go back to where it was called" if ev["ret"] == "None" else f"{ev['fn']} returns {ev['ret']}"
        return back + (". Set " + vals(changed) if changed else "") + (". Output: " + " / ".join(printed) if printed else "")
    m = re.match(r"(for|while|if|elif|else|def)\b", text)
    kind = m.group(1) if m else ""
    if kind == "def":
        name = re.match(r"def\s+(\w+)", text).group(1)
        return f"Define the sub program {name}. It doesn't run until it is called."
    if kind == "for":
        var = re.match(r"for\s+(\w+)", text).group(1)
        if var in changed:
            return f"Loop: {var} is now {changed[var]}" + (". Run the code inside the loop." if True else "")
        return "The loop has finished, so jump past it."
    if kind in ("while", "if", "elif"):
        cond = re.match(r"\w+\s+(.*):", text).group(1)
        res = ev["cond"]
        if res is None:   # work it out from where the program went next
            res = nxt["l"] is not None and nxt["l"] > ev["l"] and _indent(lines, nxt["l"]) > _indent(lines, ev["l"])
        if kind == "while":
            return f"Check {cond}: {res}. " + ("Run the loop again." if res else "Stop looping.")
        return f"Check {cond}: {res}. " + ("Run this branch." if res else "Skip this branch.")
    if kind == "else":
        return "None of the conditions were True, so run the else branch."
    parts = []
    if nxt["fn"] != ev["fn"] and nxt["fn"] != "<module>" and changed:
        parts.append(f"Call {nxt['fn']} with {vals(changed)}")
    elif changed:
        parts.append(("Set " if len(changed) == 1 else "Now ") + vals(changed))
    if printed:
        parts.append("Output: " + " / ".join(printed))
    if not parts:
        return "Run this line."
    return ". ".join(parts)


def _indent(lines, n):
    s = lines[n - 1]
    return len(s) - len(s.lstrip())
