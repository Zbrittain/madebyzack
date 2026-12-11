import { rowsOf, rollPacket } from "./bounty.mjs";
// Local test for Bug Hunt with power-ups (bounty.mjs): node backend/api/test-bounty.mjs  (no AWS needed)
import assert from "node:assert/strict";
process.env.TEACHER_EMAILS = "zack@school.org";
const api = await import("./index.mjs");
const { memoryGames } = await import("./games.mjs");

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
const rightOf = (s) => Q.findIndex((q) => q.q === s.q.q) % 4;
// Answers the current question right (or wrong) and returns the reply
async function answer(who, code, good = true) {
  const s = await call(who, "/game/state", { code });
  const c = rightOf(s);
  return call(who, "/game/answer", { code, n: s.n, choice: good ? c : (c + 1) % 4 });
}
const buy = async (who, code, item) => { const s = await call(who, "/game/state", { code }); return call(who, "/game/buy", { code, n: s.n, item }); };

let r = await call("T", "/game/create", { mode: "bounty", questions: Q, settings: { minutes: 5, board: true } });
assert.equal(r.status, 200); const code = r.code;
for (let i = 0; i < 3; i++) await call("S" + i, "/game/join", { code });
// Pupils get random names, so look each one up
const NK = {}; for (const w of ["S0", "S1", "S2"]) NK[w] = (await call(w, "/game/state", { code: code })).me.nick;
let st = await call("S0", "/game/state", { code });
assert.equal(st.mode, "bounty"); assert.equal(st.phase, "lobby");
await call("T", "/game/next", { code });

// 10 coins a right answer, +10 on every 3rd in a row
r = await answer("S0", code); assert.equal(r.coins, 10);
await answer("S0", code);
r = await answer("S0", code); assert.equal(r.coins, 20); assert.ok(r.streak);
st = await call("S0", "/game/state", { code }); assert.equal(st.me.coins, 40); assert.equal(st.me.run, 3);
// Too poor, then the shield keeps the streak through a wrong answer
assert.equal((await buy("S1", code, 1)).error, "too_poor");
assert.equal((await buy("S0", code, 1)).status, 200);
r = await answer("S0", code, false); assert.ok(r.shielded);
st = await call("S0", "/game/state", { code }); assert.equal(st.me.coins, 20); assert.equal(st.me.run, 3); assert.equal(st.me.shield, 0);
r = await answer("S0", code, false); assert.ok(!r.shielded);
st = await call("S0", "/game/state", { code }); assert.equal(st.me.run, 0);
// Double zap: next 3 right answers double
for (let i = 0; i < 2; i++) await answer("S0", code);   // 40 coins
assert.equal((await buy("S0", code, 0)).status, 200);    // 10 left
r = await answer("S0", code); assert.equal(r.coins, 40); assert.ok(r.doubled);   // 3rd in a row: (10+10)*2
st = await call("S0", "/game/state", { code }); assert.equal(st.me.coins, 50); assert.equal(st.me.dbl, 2);

// Freeze hits the player just ahead; S0 is ahead of S1
for (let i = 0; i < 4; i++) await answer("S1", code);   // 10+10+20+10 = 50
st = await call("S1", "/game/state", { code }); assert.equal(st.me.coins, 50);
await answer("S0", code);   // S0 pulls ahead (+20 doubled)
st = await call("S1", "/game/state", { code }); assert.equal(st.me.rival, NK.S0);
r = await buy("S1", code, 2); assert.equal(r.status, 200); assert.equal(r.froze, NK.S0);
assert.equal((await answer("S0", code)).error, "frozen");
st = await call("S0", "/game/state", { code }); assert.equal(st.me.frozenUntil, now + 10000);
let host = await call("T", "/game/state", { code });
assert.equal(host.feed[0].from, NK.S1); assert.equal(host.feed[0].to, NK.S0);
assert.ok(host.top.find((t) => t.nick === NK.S0).frozen);
// Can't freeze them again straight after (they're safe for a while)
for (let i = 0; i < 4; i++) await answer("S2", code);
st = await call("S2", "/game/state", { code });
now += 11000;
assert.equal((await answer("S0", code)).status, 200, "thawed after 10 seconds");
st = await call("S2", "/game/state", { code });
assert.equal(st.me.rival, NK.S0); assert.ok(st.me.rivalSafe);
assert.equal((await buy("S2", code, 2)).error, "rival_safe");
now += 20000;
assert.equal((await buy("S2", code, 2)).status, 200);

// Calm mode: no freezing
r = await call("T", "/game/create", { mode: "bounty", questions: Q, settings: { minutes: 5, calm: true, board: true } });
const c2 = r.code; await call("S0", "/game/join", { code: c2 }); await call("S1", "/game/join", { code: c2 }); await call("T", "/game/next", { code: c2 });
for (let i = 0; i < 4; i++) await answer("S0", c2);
assert.equal((await buy("S0", c2, 2)).error, "calm");
st = await call("S0", "/game/state", { code: c2 }); assert.equal(st.settings.board, false); assert.equal(st.me.rival, null);

// Mystery packets (teacher switch): one packet after each right answer, never after a wrong one, coins settle between players
r = await call("T", "/game/create", { mode: "bounty", questions: Q, settings: { minutes: 5, packets: true } });
const c3 = r.code; for (const w of ["S0", "S1"]) await call(w, "/game/join", { code: c3 }); await call("T", "/game/next", { code: c3 });
r = await answer("S0", c3); assert.equal(r.packet, true);
st = await call("S0", "/game/state", { code: c3 });
r = await call("S0", "/game/packet", { code: c3, n: st.n }); assert.equal(r.status, 200); assert.ok(["bonus", "double", "lose", "shield", "steal", "swap", "glitch"].includes(r.kind));
assert.equal((await call("S0", "/game/packet", { code: c3, n: st.n + 1 })).error, "no_packet");   // only one per right answer
r = await answer("S0", c3, false); assert.ok(!r.packet);
// A steal moves coins from the other player, and nobody goes below 0
const fake = (pid, ans) => ({ sk: "p#" + pid, nick: pid, ans });
const M = { questions: Q, settings: {} };
let rows = rowsOf(M, [fake("a", { 0: 0, 1: 1 }), fake("b", { 0: 0, 1: "m:steal:5:a:1" })]);
assert.equal(rows[0].st.coins, 5); assert.equal(rows[1].st.coins, 15);
rows = rowsOf(M, [fake("a", { 0: 0 }), fake("b", { 0: "m:swap:10:a:1" })]);
assert.equal(rows[0].st.coins, 0); assert.equal(rows[1].st.coins, 10);
assert.equal(rollPacket(rows, "b", () => 0.1).kind, "bonus");
assert.equal(rollPacket(rows, "b", () => 0.95).kind, "glitch");
// Calm mode switches packets off
assert.equal((await call("T", "/game/create", { mode: "bounty", questions: Q, settings: { calm: true, packets: true } })).status, 200);

// Time runs out; results and review
now += 6 * 60000;
st = await call("S0", "/game/state", { code }); assert.equal(st.phase, "done"); assert.ok(st.review.length >= 1); assert.ok(st.rank >= 1);
host = await call("T", "/game/state", { code }); assert.ok(host.perQ.some((q) => q.answered));
console.log("Bug Hunt power-up tests passed");
