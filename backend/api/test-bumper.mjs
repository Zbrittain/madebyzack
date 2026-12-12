// Local test for Bumper Ball class matches and the live link: node backend/api/test-bumper.mjs  (no AWS needed)
import assert from "node:assert/strict";
process.env.LIVE_URL = "wss://example/live";
const api = await import("./index.mjs");
const { memoryGames, playerId } = await import("./games.mjs");
const { liveRoute, forgetAll } = await import("./live.mjs");
const B = await import("./bumper.mjs");

const keys = api.deriveKeys("test-secret");
const users = new Map([["T", { uid: "T", nick: "Logic Owl 11", role: "teacher" }]]);
for (let i = 0; i < 20; i++) users.set("S" + i, { uid: "S" + i, nick: "Pixel Fox " + (20 + i) });
const games = memoryGames();
const handler = api.makeHandler({ keys: async () => keys, fetchJson: async () => ({ keys: [] }),
  db: { get: async (u) => users.get(u) && { ...users.get(u) }, put: async (i) => users.set(i.uid, i), remove: async (u) => users.delete(u) }, games });
const tok = (u) => api.makeSession(keys, u);
const call = async (who, path, body) => {
  const r = await handler({ requestContext: { http: { method: "POST" } }, rawPath: path, body: JSON.stringify(body || {}), headers: who ? { authorization: "Bearer " + tok(who) } : {} });
  return { status: r.statusCode, ...JSON.parse(r.body) };
};
const Q = (n) => Array.from({ length: n }, (_, i) => ({ q: "Question " + i, a: ["A", "B", "C", "D"], c: 0, why: "Because " + i, t: "1.1.1" }));

// settings are cleaned
assert.deepEqual(B.cleanBumperSettings({ minutes: 99, size: "x", pitches: "2", energy: false }).pitches, 2);
assert.equal(B.cleanBumperSettings({ minutes: 99 }).minutes, 5);
assert.equal(B.pitchesFor({ pitches: "auto" }, 16), 1); assert.equal(B.pitchesFor({ pitches: "auto" }, 17), 2); assert.equal(B.pitchesFor({ pitches: 2 }, 3), 2);

let r = await call("T", "/game/create", { mode: "bumper", questions: Q(5), settings: { minutes: 3, pitches: "auto" } });
assert.equal(r.status, 200); const code = r.code;
const pids = [];
for (let i = 0; i < 18; i++) { r = await call("S" + i, "/game/join", { code }); assert.equal(r.status, 200); pids.push(r.pid); }
r = await call("S0", "/game/next", { code }); assert.equal(r.status, 403);
r = await call("T", "/game/next", { code }); assert.equal(r.status, 200);
let st = await call("T", "/game/state", { code });
assert.equal(st.mode, "bumper"); assert.equal(st.pitches, 2); assert.equal(st.ws, "wss://example/live");
assert.equal(st.roster.length, 18);
const per = [[0, 0], [0, 0]]; st.roster.forEach((p) => per[p.pitch][p.team]++);
assert.deepEqual(per, [[5, 5], [4, 4]], "two even pitches: " + JSON.stringify(per));
// a pupil answers: energy and gems
let me = await call("S1", "/game/state", { code });
assert.ok(me.q && me.me && me.me.team != null);
games.updateMeta(code, { startAt: Date.now() - 1000 });
r = await call("S1", "/game/answer", { code, n: 0, choice: 0 }); assert.equal(r.status, 200); assert.equal(r.right, true); assert.equal(r.gems, 5);
r = await call("S1", "/game/answer", { code, n: 0, choice: 0 }); assert.equal(r.status, 409);
me = await call("S1", "/game/state", { code }); assert.equal(me.me.gems, 5); assert.equal(me.me.base, B.START_ENERGY + B.E_RIGHT);
// the board reports goals
r = await call("S1", "/game/goal", { code, score: [[1, 0], [0, 0]] }); assert.equal(r.status, 403);
r = await call("T", "/game/goal", { code, score: [[2, 1], [0, 3]], stats: { [pids[1]]: [2, 7], "bad key!": [1, 1] } }); assert.equal(r.status, 200);
st = await call("T", "/game/state", { code }); assert.deepEqual(st.total, [2, 4]);
assert.equal(st.top[0].pid, pids[1]); assert.equal(st.top[0].points, 17);
me = await call("S1", "/game/state", { code }); assert.equal(me.me.gems, 5 + 20);
// a late joiner goes to the emptier pitch
r = await call("S18", "/game/join", { code }); me = await call("S18", "/game/state", { code }); assert.equal(me.me.pitch, 1);
// end: winner and podium
r = await call("T", "/game/end", { code }); st = await call("T", "/game/state", { code }); assert.equal(st.phase, "done"); assert.ok(st.podium);
me = await call("S1", "/game/state", { code }); assert.equal(typeof me.teamWon, "boolean");

// ---- live link
r = await call("T", "/game/create", { mode: "bumper", questions: Q(5), settings: {} }); const c2 = r.code;
for (let i = 0; i < 3; i++) await call("S" + i, "/game/join", { code: c2 });
await call("T", "/game/next", { code: c2 });
const sent = []; const gone = new Set();
const deps = { keys, readSession: api.readSession, games, post: async (ep, id, data) => { if (gone.has(id)) return false; sent.push([id, JSON.parse(data)]); return true; } };
const ev = (route, id, extra) => Object.assign({ requestContext: { connectionId: id, routeKey: route, domainName: "x", stage: "live" } }, extra || {});
const conn = (id, who, code) => liveRoute(ev("$connect", id, { queryStringParameters: { code: code || c2, t: tok(who) } }), deps);
assert.equal((await conn("h", "T")).statusCode, 200);
assert.equal((await conn("p0", "S0")).statusCode, 200);
assert.equal((await conn("p1", "S1")).statusCode, 200);
assert.equal((await conn("px", "S9")).statusCode, 403, "not in the game");
assert.equal((await liveRoute(ev("$connect", "pz", { queryStringParameters: { code: c2, t: "nope" } }), deps)).statusCode, 401);
assert.equal((await conn("pc", "T", code)).statusCode, 404, "finished game");
r = await liveRoute(ev("$default", "p0", { body: JSON.stringify({ a: "p", d: [1, 2, 3] }) }), deps);
assert.equal(r.statusCode, 200); assert.equal(sent.length, 1); assert.equal(sent[0][0], "h"); assert.equal(sent[0][1].p, playerId(keys, c2, "S0"));
sent.length = 0;
await liveRoute(ev("$default", "h", { body: JSON.stringify({ a: "s", d: { b: [[1, 2]] } }) }), deps);
assert.deepEqual(sent.map((s) => s[0]).sort(), ["p0", "p1"]);
// a pupil can't send board messages, the board can't pretend to be a pupil
sent.length = 0;
assert.equal((await liveRoute(ev("$default", "p0", { body: JSON.stringify({ a: "s", d: {} }) }), deps)).statusCode, 400);
assert.equal(sent.length, 0);
// ping
await liveRoute(ev("$default", "p1", { body: JSON.stringify({ a: "ping", n: 4 }) }), deps); assert.deepEqual(sent.pop(), ["p1", { a: "pong", n: 4 }]);
// gone connections are tidied away; a fresh Lambda (no memory) still finds the connection
gone.add("p1"); forgetAll();
await liveRoute(ev("$default", "h", { body: JSON.stringify({ a: "s", d: {} }) }), deps);
assert.equal((await games.conns(c2)).length, 2);
await liveRoute(ev("$disconnect", "p0"), deps); assert.equal((await games.conns(c2)).length, 1);
console.log("bumper + live tests passed");
