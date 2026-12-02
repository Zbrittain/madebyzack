// Local test: node backend/api/test-codebot.mjs
// Runs every Code Bot model answer (content/games/codebot-solutions.json) on every board, in Python and in
// OCR Exam Reference Language, and checks the wrong answers and error messages pupils are likely to meet.
import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const CB = require("../../assets/codebot-engine.js");
const root = new URL("../../content/games/", import.meta.url);
const L = JSON.parse(fs.readFileSync(new URL("codebot-levels.json", root)));
const S = JSON.parse(fs.readFileSync(new URL("codebot-solutions.json", root)));

function play(level, src, lang) {
  const c = CB.compile(src, lang, level);
  if (c.error) return { error: c.error };
  const results = [];
  level.boards.forEach((b, bi) => {
    const w = new CB.World(b);
    const g = CB.run(c.prog, w, lang);
    let stop = null;
    try { for (let r = g.next(); !r.done; r = g.next()); } catch (e) { if (e instanceof CB.Stop || e instanceof CB.CBError) stop = e; else throw e; }
    results.push(stop ? { ok: false, msg: stop.msg } : CB.check(w, level, bi));
  });
  return { lines: c.lines, results };
}

const ids = new Set();
for (const lv of L.levels) {
  assert.ok(!ids.has(lv.id), "duplicate id " + lv.id); ids.add(lv.id);
  assert.ok(L.tiers.some((t) => t.id === lv.tier), lv.id + " tier");
  assert.ok(S[lv.id], "no answer for " + lv.id);
  for (const lang of ["py", "ocr"]) {
    const r = play(lv, S[lv.id][lang], lang);
    assert.ok(!r.error, `${lv.id} ${lang}: line ${r.error && r.error.line}: ${r.error && r.error.msg}`);
    r.results.forEach((x, i) => assert.ok(x.ok, `${lv.id} ${lang} board ${i + 1}: ${x.msg}`));
    assert.ok(r.lines <= lv.par, `${lv.id} ${lang}: ${r.lines} lines, par ${lv.par}`);
    // the code shown in "New idea" must at least read without errors
    if (lv.learn && lv.learn[lang]) assert.ok(!CB.compile(lv.learn[lang], lang).error, `${lv.id} ${lang} learn code: ${JSON.stringify(CB.compile(lv.learn[lang], lang).error)}`);
  }
}
// a fixed-length answer must fail on the other boards
const i1 = L.levels.find((l) => l.id === "w1");
assert.deepEqual(play(i1, "for i in range(3):\n    right()", "py").results.map((x) => x.ok), [true, false, false]);
// a wall bump stops the run
const b3 = L.levels.find((l) => l.id === "m8");
assert.match(play(b3, "down()", "py").results[0].msg, /firewall/);
// friendly errors
const err = (src, lang = "py") => CB.compile(src, lang).error.msg;
assert.match(err("rigth()"), /Did you mean right\(\)/);
assert.match(err("right"), /brackets/);
assert.match(err("for i in range(3)\n    right()"), /colon/);
assert.match(err("for i in range(3):\nright()"), /indented/);
assert.match(err("if x = 3:\n    right()"), /==/);
assert.match(err("while can_move(\"right\")\n    right()\nendwhile"), /OCR/);
assert.match(err("for i = 1 to 3\n    right()", "ocr"), /next/);
assert.match(err("if can_move(\"up\"):\n    up()\nendif", "ocr"), /colon/);
assert.match(err("for i in range(3)", "ocr"), /Python way/);
assert.match(err("def hop():\n    up()", "ocr"), /procedure/);
assert.match(err("right(3)"), /doesn't take anything/);
// a loop that never ends is stopped
const loop = play(i1, "while True:\n    pass", "py");
assert.match(loop.results[0].msg, /never ends/);
assert.match(play(i1, "while True:\n    print(\"help\")", "py").results[0].msg, /printed a lot/);
// OCR do ... until, MOD, DIV and str()
const out = (src, lang) => { const w = new CB.World(["B"]); const g = CB.run(CB.compile(src, lang).prog, w, lang); for (let r = g.next(); !r.done; r = g.next()); return w.out.join("|"); };
assert.equal(out("x = 0\ndo\n    x = x + 3\nuntil x > 10\nprint(x MOD 4, x DIV 4)", "ocr"), "0 3");
assert.equal(out("print(\"a\" + str(7 // 2), 2 ** 3, 7 % 3, 1 < 2)", "py"), "a3 8 1 True");
assert.equal(out("function dbl(n)\n    return n * 2\nendfunction\nprint(dbl(4))", "ocr"), "8");
// line counting: OCR end lines don't count
assert.equal(CB.countLines("for i = 1 to 3\n  right()\nnext i\n// note\n", "ocr"), 2);
assert.equal(CB.stars(3, 3), 3); assert.equal(CB.stars(5, 3), 2); assert.equal(CB.stars(9, 3), 1);
console.log("Code Bot: " + L.levels.length + " levels pass in Python and OCR");
// Every model answer survives being turned into the other language and back, and still solves its level
for (const lv of L.levels) {
  for (const [a, b] of [["py", "ocr"], ["ocr", "py"]]) {
    const other = CB.translate(S[lv.id][a], a, b);
    assert.ok(other, lv.id + " " + a + " to " + b);
    const r = play(lv, other, b);
    assert.ok(!r.error, `${lv.id} ${a}>${b}: ${r.error && r.error.msg}\n${other}`);
    r.results.forEach((x, i) => assert.ok(x.ok, `${lv.id} ${a}>${b} board ${i + 1}: ${x.msg}\n${other}`));
    assert.equal(CB.translate(other, b, a) !== null, true);
  }
}
assert.equal(CB.translate("for i in range(3):\n    right()", "py", "ocr"), "for i = 1 to 3\n    right()\nnext i");
assert.equal(CB.translate("for i = 1 to 3\n  right()\nnext i", "ocr", "py"), "for i in range(3):\n    right()");
assert.equal(CB.translate("for i in range(n):\n    print(i)", "py", "ocr"), "for i = 0 to n - 1\n    print(i)\nnext i");
console.log("Code Bot: Python and OCR convert both ways");
