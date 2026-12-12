// Local test for Cloud Climb: node backend/api/test-climb.mjs  (no AWS needed)
import assert from "node:assert/strict";
process.env.TEACHER_EMAILS = "zack@school.org";
const api = await import("./index.mjs");
const { memoryGames, NEEDS_LOGIN } = await import("./games.mjs");
const { START_ENERGY, JUMP_COST, BIT_ENERGY, MAX_RISE } = await import("./climb.mjs");

let now = 1_000_000_000_000; Date.now = () => now;
const keys = api.deriveKeys("test-secret");
const users = new Map([["T", { uid: "T", nick: "Logic Owl 11", role: "teacher" }]]);
for (let i = 0; i < 3; i++) users.set("S" + i, { uid: "S" + i, nick: "Pixel Fox " + (20 + i) });
const handler = api.makeHandler({
  keys: async () => keys, fetchJson: async () => ({ keys: [] }),
  db: { get: async (u) => users.get(u) && { ...users.get(u) }, put: async (i) => users.set(i.uid, i), remove: async (u) => users.delete(u) },
  games: memoryGames(),
});
const call = async (who, path, body) => {
  const r = await handler({ requestContext: { http: { method: "POST" } }, rawPath: path, body: JSON.stringify(body || {}), headers: { authorization: "Bearer " + api.makeSession(keys, who) } });
  return { status: r.statusCode, ...JSON.parse(r.body) };
};
const Q = Array.from({ length: 12 }, (_, i) => ({ q: "Question " + i, a: ["A", "B", "C", "D"], c: i % 4, why: "Because " + i, t: "1.1.1" }));

// The teacher's energy per right answer is kept (and kept sensible)
let r = await call("T", "/game/create", { mode: "climb", questions: Q, settings: { minutes: 5, energy: 100000 } });
assert.equal(r.status, 200);
r = await call("T", "/game/create", { mode: "climb", questions: Q, settings: { minutes: 5, energy: 40 } });
const code = r.code;
for (let i = 0; i < 2; i++) await call("S" + i, "/game/join", { code });
let st = await call("S0", "/game/state", { code });
assert.equal(st.mode, "climb"); assert.equal(st.settings.energy, 40); assert.equal(st.settings.nets, true); assert.equal(st.settings.theme, "climb");
assert.equal((await call("S0", "/game/climb", { code, used: 0, x: 10, y: 0, best: 0 })).error, "too_late");
await call("T", "/game/next", { code });

st = await call("S0", "/game/state", { code });
assert.equal(st.me.energy, START_ENERGY); assert.equal(st.others.length, 1);
async function answer(who, right) {
  const s = await call(who, "/game/state", { code });
  const qi = Q.findIndex((q) => q.q === s.q.q), c = Q[qi].c;
  return call(who, "/game/answer", { code, n: s.n, choice: right ? c : (c + 1) % 4 });
}
r = await answer("S0", true); assert.equal(r.right, true); assert.equal(r.got, 40); assert.equal(r.earned, START_ENERGY + 40);
r = await answer("S0", false); assert.equal(r.right, false); assert.equal(r.got, 0);
st = await call("S0", "/game/state", { code });
const E = START_ENERGY + 40;
assert.equal(st.me.energy, E); assert.equal(st.me.right, 1); assert.equal(st.n, 2);

// Climbing: can't use more energy than earned, or climb higher than the jumps it pays for could reach
assert.equal((await call("S0", "/game/climb", { code, used: E + 1, x: 100, y: 10, best: 10 })).error, "bad_move");
assert.equal((await call("S0", "/game/climb", { code, used: 2 * JUMP_COST, x: 100, y: 0, best: 3 * MAX_RISE + 250 })).error, "bad_move");
// Bits: each gives energy, but only as many as there could be on the way
assert.equal((await call("S0", "/game/climb", { code, used: 0, x: 100, y: 0, best: 0, bits: 9 })).error, "bad_move");
assert.equal((await call("S0", "/game/climb", { code, used: 30, x: 100, y: 120, best: 150 })).ok, true);
// Falling keeps your best height
assert.equal((await call("S0", "/game/climb", { code, used: 30, x: 80, y: 0, best: 0 })).ok, true);
assert.equal((await call("S0", "/game/climb", { code, used: 20, x: 80, y: 0, best: 0 })).error, "bad_move", "can't get energy back");
st = await call("S0", "/game/state", { code });
assert.equal(st.me.best, 150); assert.equal(st.me.y, 0); assert.equal(st.me.energy, E - 30);
assert.equal((await call("S0", "/game/climb", { code, used: E + 2 * BIT_ENERGY, x: 80, y: 0, best: 150, bits: 2 })).ok, true, "bits give energy");
assert.equal((await call("S0", "/game/climb", { code, used: E + 2 * BIT_ENERGY, x: 80, y: 0, best: 150, bits: 1 })).ok, true, "bits never go down");
st = await call("S0", "/game/state", { code });
assert.equal(st.me.bits, 2); assert.equal(st.me.earned, E + 2 * BIT_ENERGY); assert.equal(st.me.base, E); assert.equal(st.me.energy, 0);

// Teacher powers: wind for everyone (one gust at a time), bounce one player, move one player up (that height is a gift)
assert.equal((await call("S0", "/game/wind", { code, dir: -1 })).error, "host_only");
r = await call("T", "/game/wind", { code, dir: -1 }); assert.equal(r.wind.dir, -1); assert.equal(r.wind.n, 1);
r = await call("T", "/game/wind", { code, dir: 1 }); assert.equal(r.wind.n, 1, "one gust at a time");
st = await call("S1", "/game/state", { code }); assert.equal(st.wind.dir, -1);
await call("T", "/game/bounce", { code, pid: st.others[0].pid });
const s1pid = (await call("S0", "/game/state", { code })).others[0].pid;
r = await call("T", "/game/move", { code, pid: s1pid, x: 500, y: 900 }); assert.equal(r.move.y, 900);
st = await call("S1", "/game/state", { code }); assert.equal(st.me.moved.n, 1); assert.equal(st.me.moved.x, 500);
assert.equal((await call("S1", "/game/climb", { code, used: 0, x: 500, y: 900, best: 900 })).ok, true, "a teacher move up is allowed");
st = await call("S0", "/game/state", { code }); assert.equal(st.me.bounce, 1);
// The teacher sees everyone, highest first
let h = await call("T", "/game/state", { code });
assert.equal(h.top[0].best, 900); assert.equal(h.top[1].best, 150); assert.equal(h.top.length, 2);
// Other pupils see the class on the tower but never the answer
const s1 = await call("S1", "/game/state", { code });
assert.equal(s1.q.c, undefined); assert.equal(s1.others[0].y, 0);

now += 5 * 60000 + 20000;   // + the 16 s slides and countdown
assert.equal((await call("S1", "/game/answer", { code, n: 0, choice: 0 })).error, "too_late");
st = await call("S0", "/game/state", { code });
assert.equal(st.phase, "done"); assert.equal(st.rank, 2); assert.equal(st.review.length, 1);
h = await call("T", "/game/state", { code });
assert.equal(h.perQ.reduce((a, q) => a + q.answered, 0), 2);
// Guests can join Cloud Climb; if it is added to NEEDS_LOGIN, guests are asked to sign in first
{
  const g = JSON.parse((await handler({ requestContext: { http: { method: "POST" } }, rawPath: "/game/guest", body: "{}", headers: {} })).body);
  const gcall = async (path, body) => { const r = await handler({ requestContext: { http: { method: "POST" } }, rawPath: path, body: JSON.stringify(body || {}), headers: { authorization: "Bearer " + g.token } }); return { status: r.statusCode, ...JSON.parse(r.body) }; };
  const open = await call("T", "/game/create", { mode: "climb", questions: Q, settings: {} });
  assert.equal((await gcall("/game/join", { code: open.code })).status, 200);
  NEEDS_LOGIN.push("climb");
  const made = await call("T", "/game/create", { mode: "climb", questions: Q, settings: {} });
  assert.equal((await gcall("/game/join", { code: made.code })).error, "sign_in_first");
  NEEDS_LOGIN.pop();
  assert.equal((await call("S2", "/game/join", { code: made.code })).status, 200);
}
console.log("Cloud Climb tests passed");
