// Local test for Server Tycoon: node backend/api/test-tycoon.mjs  (no AWS needed)
import assert from "node:assert/strict";
process.env.TEACHER_EMAILS = "zack@school.org";
const api = await import("./index.mjs");
const { memoryGames, selfQi } = await import("./games.mjs");
const { SHOP } = await import("./tycoon.mjs");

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

let r = await call("T", "/game/create", { mode: "tycoon", questions: Q, settings: { minutes: 5 } });
assert.equal(r.status, 200); const code = r.code;
for (let i = 0; i < 2; i++) await call("S" + i, "/game/join", { code });
let st = await call("S0", "/game/state", { code });
assert.equal(st.mode, "tycoon"); assert.equal(st.settings.theme, "tycoon"); assert.equal(st.phase, "lobby");
assert.equal((await call("S0", "/game/answer", { code, n: 0, choice: 0 })).error, "too_late");
await call("T", "/game/next", { code });

// The question a player sees is the one they're marked on
async function answer(who, right) {
  const s = await call(who, "/game/state", { code });
  const qi = Q.findIndex((q) => q.q === s.q.q), c = Q[qi].c;
  return call(who, "/game/answer", { code, n: s.n, choice: right ? c : (c + 1) % 4 });
}
r = await answer("S0", true); assert.equal(r.right, true); assert.equal(r.bytes, 1);
r = await answer("S0", true); assert.equal(r.bytes, 1);
r = await answer("S0", true); assert.equal(r.bytes, 2); assert.equal(r.power, true, "3 in a row doubles");
st = await call("S0", "/game/state", { code }); assert.equal(st.me.bytes, 4); assert.equal(st.n, 3);
// Can't answer the same one twice, can't buy what you can't afford
assert.equal((await call("S0", "/game/answer", { code, n: 2, choice: 0 })).error, "already_answered");
assert.equal((await call("S0", "/game/buy", { code, n: 3, item: 0 })).error, "too_poor");
for (let i = 0; i < 6; i++) await answer("S0", true);
// No answer (time per question ran out, or the 0-points rule after leaving the game): counts as wrong, no bytes
r = await call("S1", "/game/answer", { code, n: 0, skip: true }); assert.equal(r.right, false); assert.equal(r.bytes, 0);
assert.equal((await call("S1", "/game/answer", { code, n: 1 })).error, "bad_choice");
st = await call("S1", "/game/state", { code }); assert.equal(st.n, 1);
st = await call("S0", "/game/state", { code }); assert.equal(st.me.bytes, 12);   // 1+1+2 three times
r = await call("S0", "/game/buy", { code, n: st.n, item: 0 }); assert.equal(r.ok, true);
st = await call("S0", "/game/state", { code }); assert.equal(st.me.bytes, 2); assert.deepEqual(st.me.lv, [1, 0, 0]); assert.equal(st.me.perRight, 2);
// A wrong answer loses bytes (the CPU value), never below 0
r = await answer("S0", false); assert.equal(r.right, false); assert.equal(r.bytes, -2); assert.ok(r.why);
st = await call("S0", "/game/state", { code }); assert.equal(st.me.bytes, 0); assert.equal(st.me.run, 0);
r = await answer("S0", false); assert.equal(r.bytes, 0);
// Students see no leaderboard (off by default); the teacher sees everyone
assert.equal(st.top, undefined);
const h = await call("T", "/game/state", { code }); assert.equal(h.top.length, 2); assert.equal(h.answered, 12); assert.equal(h.right, 9);   // includes S1's no-answer
assert.equal(h.q, undefined);
// Time runs out
now += 5 * 60000 + 18500;   // + the 16 s slides and countdown
assert.equal((await call("S1", "/game/answer", { code, n: 0, choice: 0 })).error, "too_late");
st = await call("S0", "/game/state", { code });
assert.equal(st.phase, "done"); assert.equal(st.rank, 1); assert.equal(st.review.length, 2);
st = await call("T", "/game/state", { code }); assert.equal(st.perQ.length, 12);
assert.equal(SHOP.length, 3);
r = await call("T", "/game/create", { mode: "tycoon", questions: Q, settings: { minutes: 7 } }); st = await call("T", "/game/state", { code: r.code }); assert.equal(st.settings.minutes, 7, "typed minutes");
r = await call("T", "/game/create", { mode: "tycoon", questions: Q, settings: { minutes: 500 } }); st = await call("T", "/game/state", { code: r.code }); assert.equal(st.settings.minutes, 8, "silly minutes fall back to 8");
console.log("Server Tycoon tests passed");
