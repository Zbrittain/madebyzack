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
const run = (src, seq) => CB.run(src, seq);
assert.deepEqual(run("right()\nright()\ndown()").moves, ["right", "right", "down"]);
assert.deepEqual(run("for i in range(3):\n    up()").moves, ["up", "up", "up"]);
assert.deepEqual(run("right()\nif *o:\n    up()\nelse:\n    down()", "o").moves, ["right", "up"]);
assert.deepEqual(run("right()\nif *o:\n    up()\nelif *k:\n    left()\nelse:\n    down()", "k").moves, ["right", "left"]);
assert.deepEqual(run("while not *o:\n    right()", "..o").moves, ["right", "right"]);
assert.deepEqual(run("def walk(n):\n    if n > 0:\n        right()\n        walk(n - 1)\n        down()\n\nwalk(2)").moves, ["right", "right", "down", "down"]);
assert.deepEqual(run("for i in range(3):\n    for j in range(i):\n        right()").moves, ["right", "right", "right"]);
const throws = (src, seq, word) => assert.throws(() => run(src, seq), (e) => e instanceof CB.CBError && e.msg.includes(word));
throws("while *o:\n    up()\n    down()", "o", "never stops");
throws("right()\nif *o:\n    up()", "", "seq ran out");
throws("hop()", "", "not made yet");
throws("for i in range(2):\nright()", "", "Nothing inside");
assert.ok(CB.colourLine("if *o:").includes("cbd-o"));
assert.ok(!CB.colourLine("<b>").includes("<b>"));

// ---- every level -------------------------------------------------------------------------------
assert.ok(D.levels.length >= 100, "at least 100 levels");
const chs = new Set(D.chapters.map((c) => c.id)), ids = new Set();
D.levels.forEach((l, i) => {
  const n = i + 1, at = "level " + n + " (" + l.id + ")";
  assert.match(l.id, /^t\d{1,3}$/, at + " id (rewards.mjs needs a letter and up to 3 digits)");
  assert.ok(!ids.has(l.id), at + " duplicate id"); ids.add(l.id);
  assert.ok(chs.has(l.ch), at + " chapter");
  let r;
  try { r = CB.run(l.code, l.seq || ""); } catch (e) { assert.fail(at + ": " + (e.msg || e) + " on line " + ((e.line || 0) + 1)); }
  assert.equal(r.seqLeft, 0, at + " has unused letters in seq");
  assert.ok(r.moves.length >= 1 && r.moves.length <= 50, at + " moves " + r.moves.length);
  assert.ok(r.cols <= 14 && r.rows <= 9, at + " board " + r.cols + "x" + r.rows + " too big");
  assert.ok(l.code.split("\n").length <= 24, at + " code too long");
});
assert.ok(D.levels.slice(-25).every((l) => l.ch === "funcs"), "last 25 levels are functions");
console.log("Code Bot: engine ok, " + D.levels.length + " levels ok");
