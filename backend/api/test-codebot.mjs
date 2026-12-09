// Local test: node backend/api/test-codebot.mjs  (deploy.yml runs it before every build)
// Code Bot (2026-12-08 rebuild): the pupil is the computer. Checks the engine, then runs every level in
// content/games/codebot-levels.json and checks it is readable, stops, uses every colour in its seq and fits the screen.
import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const CB = require("../../assets/codebot-engine.js");
const D = JSON.parse(fs.readFileSync(new URL("../../content/games/codebot-levels.json", import.meta.url)));

// ---- the engine --------------------------------------------------------------------------------
const run = (src, seq, opt) => CB.run(src, seq, opt);
assert.deepEqual(run("right()\nright()\ndown()").moves, ["right", "right", "down"]);
assert.deepEqual(run("for i in range(3):\n    up()").moves, ["up", "up", "up"]);
assert.deepEqual(run("right()\nif *o:\n    up()\nelse:\n    down()", "o").moves, ["right", "up"]);
assert.deepEqual(run("right()\nif *o:\n    up()\nelif *k:\n    left()\nelse:\n    down()", "k").moves, ["right", "left"]);
assert.deepEqual(run("while not *o:\n    right()", "..o").moves, ["right", "right"]);
assert.deepEqual(run("def walk(n):\n    if n > 0:\n        right()\n        walk(n - 1)\n        down()\n\nwalk(2)").moves, ["right", "right", "down", "down"]);
assert.deepEqual(run("for i in range(3):\n    for j in range(i):\n        right()").moves, ["right", "right", "right"]);
// a fixed board wraps round: off one side, back in on the other
let w = run("for i in range(6):\n    right()", "", { size: [4, 1], start: [1, 0] });
assert.deepEqual(w.path.map(String), ["1,0", "2,0", "3,0", "0,0", "1,0", "2,0", "3,0"]);
assert.deepEqual(w.wraps, [false, false, true, false, false, false]);
// a decoy path line differs from the real path but starts the same
w = run("right()\nright()\ndown()\nright()\nright()");
const fake = CB.pathLine(w, true).pts.map(String), real = w.path.map(String);
assert.notDeepEqual(fake, real); assert.deepEqual(fake.slice(0, 3), real.slice(0, 3));
// variables, and / or, and a function reading the main program's variables
assert.equal(run("n = 4\nwhile n > 0:\n    right()\n    n = n - 1").moves.length, 4);
assert.equal(run("size = 2\ndef box():\n    for i in range(size):\n        right()\nbox()\nsize = 1\nbox()").moves.length, 3);
assert.deepEqual(run("for i in range(3):\n    right()\n    if *o or i == 2:\n        down()", "o..").moves, ["right", "down", "right", "right", "down"]);
assert.deepEqual(run("for i in range(3):\n    right()\n    if *o and i > 0:\n        down()", "oo.").moves, ["right", "right", "down", "right"]);
// return values, * // % and brackets (Year 13 levels)
assert.deepEqual(run("def double(n):\n    return n * 2\n\nfor i in range(double(2) - 1):\n    right()").moves, ["right", "right", "right"]);
assert.deepEqual(run("for i in range(4):\n    if (i + 1) % 2 == 0:\n        up()\n    else:\n        right()").moves, ["right", "up", "right", "up"]);
assert.equal(run("def gcd(a, b):\n    if b == 0:\n        return a\n    return gcd(b, a % b)\n\nfor i in range(gcd(12, 8)):\n    right()").moves.length, 4);
assert.throws(() => run("return"), (e) => e.msg.includes("inside a function"));
// spare dots: the board is bigger than the route and does not start in a corner every time
w = run("right()\nright()\ndown()", "", CB.optsFor({}, 60));
assert.ok(w.cols >= 6 && w.rows >= 6);
// extra line pieces: none on the first levels, always between neighbouring dots, never on the route, same every time
assert.equal(CB.noiseFor(5), 0); assert.ok(CB.noiseFor(50) > CB.noiseFor(20));
w = run("for i in range(3):\n    right()\n    down()");
const nz = CB.noise(w, 0.4, 99);
assert.ok(nz.length > 0); assert.deepEqual(nz, CB.noise(w, 0.4, 99));
nz.forEach(([a, b]) => assert.equal(Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]), 1));
const throws = (src, seq, word) => assert.throws(() => run(src, seq), (e) => e instanceof CB.CBError && e.msg.includes(word));
throws("while *o:\n    up()\n    down()", "o", "never stops");
throws("right()\nif *o:\n    up()", "", "seq ran out");
throws("hop()", "", "not made yet");
throws("for i in range(2):\nright()", "", "Nothing inside");
assert.ok(CB.colourLine("if *o:").includes("cbd-o"));
assert.ok(!CB.colourLine("<b>").includes("<b>"));

// ---- every level -------------------------------------------------------------------------------
assert.ok(D.levels.length >= 200, "at least 200 levels");
const chs = new Set(D.chapters.map((c) => c.id)), ids = new Set(), scores = [];
D.levels.forEach((l, i) => {
  const n = i + 1, at = "level " + n + " (" + l.id + ")";
  assert.match(l.id, /^t\d{1,3}$/, at + " id (rewards.mjs needs a letter and up to 3 digits)");
  assert.ok(!ids.has(l.id), at + " duplicate id"); ids.add(l.id);
  assert.ok(chs.has(l.ch), at + " chapter");
  let r;
  if (l.size) {
    assert.ok(l.size[0] >= 1 && l.size[0] <= 14 && l.size[1] >= 1 && l.size[1] <= 9, at + " size");
    assert.ok(l.start && l.start[0] >= 0 && l.start[0] < l.size[0] && l.start[1] >= 0 && l.start[1] < l.size[1], at + " start must be on the board");
  }
  try { r = CB.run(l.code, l.seq || "", CB.optsFor(l, n)); } catch (e) { assert.fail(at + ": " + (e.msg || e) + " on line " + ((e.line || 0) + 1)); }
  assert.equal(r.seqLeft, 0, at + " has unused letters in seq");
  assert.ok(r.moves.length >= 1 && r.moves.length <= 120, at + " moves " + r.moves.length);
  assert.ok(r.cols <= 14 && r.rows <= 9, at + " board " + r.cols + "x" + r.rows + " too big");
  assert.ok(l.code.split("\n").length <= 26, at + " code too long");
  if (l.pic) {
    const P = D.pictures[l.pic];
    assert.ok(P, at + " picture " + l.pic + " missing");
    assert.ok(l.size && P.rows[0].length <= l.size[0] && P.rows.length <= l.size[1], at + " picture must fit on the board");
  }
  if (l.guide) assert.ok(n <= 2, at + " only levels 1-2 light up the line (Zack 2026-12-09)");
  scores.push(CB.difficulty(l.code, r));
  if (l.decoy) {
    assert.ok(!l.guide && !l.size, at + " a decoy path should not be on a guide or wrap level");
    const f = CB.pathLine(r, true);
    assert.notDeepEqual(f.pts.map(String), r.path.map(String), at + " decoy path is the same as the real one");
    assert.ok(!f.out, at + " decoy path should stay on the board");
  }
});
assert.ok(D.levels.filter((l) => l.decoy).length <= 10, "at most 10 decoy paths in the game (Zack)");
// Zack 2026-12-09: truly progressive. Every block of 10 levels is harder on average than the one before,
// and no level is much easier than the hardest of the 10 before it (levels 41 on; 1-40 are the gentle start).
for (let b = 10; b < scores.length; b += 10) {
  const avg = (a) => a.reduce((t, x) => t + x, 0) / a.length;
  assert.ok(avg(scores.slice(b, b + 10)) > avg(scores.slice(b - 10, b)), "levels " + (b + 1) + "-" + (b + 10) + " should be harder than the 10 before");
}
for (let i = 40; i < scores.length; i++) {
  const prev = Math.max(...scores.slice(i - 10, i));
  assert.ok(scores[i] >= 0.8 * prev, "level " + (i + 1) + " (" + scores[i] + ") is much easier than one of the 10 before it (" + prev + ")");
}
assert.ok(scores[199] > 2.5 * scores[60], "the last levels are far harder than the middle");
// picture levels: first and last of each chapter (where planned), each picture used once
const pics = D.levels.filter((l) => l.pic).map((l) => l.pic);
assert.equal(new Set(pics).size, pics.length, "each picture once");
assert.ok(pics.length >= 20, "about 20 picture levels");
console.log("Code Bot: engine ok, " + D.levels.length + " levels ok");
