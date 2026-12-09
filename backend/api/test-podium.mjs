// Tests for the end-of-game podium (podium.mjs)
import assert from "node:assert/strict";
import { buildPodium, podiumFor, rowsFromTop } from "./podium.mjs";

const rows = [
  { pid: "a", nick: "Ann", v: 50, right: 12, n: 20 },
  { pid: "b", nick: "Ben", v: 80, right: 15, n: 16 },
  { pid: "c", nick: "Cat", v: 80, right: 3, n: 3 },     // too few answers for accuracy
  { pid: "d", nick: "Dan", v: 10, right: 15, n: 30 },
  { pid: "e", nick: "Eve", v: 0, right: 0, n: 0 },
];
const p = buildPodium("bounty", rows);
const b = (k) => p.boards.find((x) => x.k === k);
assert.deepEqual(b("points").rows.map((r) => r.nick), ["Ben", "Cat", "Ann", "Dan", "Eve"]);
assert.deepEqual(b("points").rows.map((r) => r.place), [1, 1, 3, 4, 5]);     // ties share a place
assert.deepEqual(b("right").rows.map((r) => r.nick), ["Ben", "Dan", "Ann", "Cat"]);   // same right: fewer tries first
assert.ok(!b("right").rows.some((r) => r.nick === "Eve"));                  // answered nothing
assert.equal(b("acc").min, 10);
assert.deepEqual(b("acc").rows.map((r) => r.nick), ["Ben", "Ann", "Dan"]);
assert.deepEqual(podiumFor(p, "c").mine, { points: 1, right: 4 });
assert.equal(podiumFor(p, null).mine, null);

// Short games: accuracy needs no more answers than anyone gave
const short = buildPodium("bughunt", [{ pid: "x", nick: "X", v: 3, right: 4, n: 5 }, { pid: "y", nick: "Y", v: 2, right: 5, n: 5 }]);
assert.equal(short.boards.find((x) => x.k === "acc").min, 5);
assert.equal(short.boards.find((x) => x.k === "acc").rows[0].nick, "Y");

// Games without questions only have the points board
const draw = buildPodium("draw", rowsFromTop("draw", [{ pid: "1", nick: "P", points: 900 }, { pid: "2", nick: "Q", points: 1200 }]));
assert.deepEqual(draw.boards.map((x) => x.k), ["points"]);
assert.equal(draw.boards[0].rows[0].nick, "Q");
// Each game's own score field
assert.equal(rowsFromTop("climb", [{ nick: "Z", best: 470, right: 3, n: 4 }])[0].v, 470);
assert.equal(rowsFromTop("tycoon", [{ nick: "Z", bytes: 9000 }])[0].v, 9000);
console.log("podium tests passed");
