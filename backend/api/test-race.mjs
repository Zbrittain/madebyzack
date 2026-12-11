// Local test for the Class race and Class test (mode "race"): node backend/api/test-race.mjs  (no AWS needed)
import assert from "node:assert/strict";
process.env.TEACHER_EMAILS = "zack@school.org";
const api = await import("./index.mjs");
const { memoryGames } = await import("./games.mjs");
const { RIDE_BASE, RIDES } = await import("./race.mjs");

let now = 1_000_000_000_000; Date.now = () => now;
const keys = api.deriveKeys("test-secret");
const users = new Map([["T", { uid: "T", nick: "Mr Brittain", role: "teacher" }]]);
for (let i = 0; i < 4; i++) users.set("S" + i, { uid: "S" + i, nick: "Pixel Fox " + (20 + i) });
const handler = api.makeHandler({
  keys: async () => keys, fetchJson: async () => ({ keys: [] }),
  db: { get: async (u) => users.get(u) && { ...users.get(u) }, put: async (i) => users.set(i.uid, i), remove: async (u) => users.delete(u) },
  games: memoryGames(),
});
const call = async (who, path, body) => {
  const r = await handler({ requestContext: { http: { method: "POST" } }, rawPath: path, body: JSON.stringify(body || {}), headers: { authorization: "Bearer " + api.makeSession(keys, who) } });
  return { status: r.statusCode, ...JSON.parse(r.body) };
};
const TEXT = "The cat sat on the mat. Dogs like to run in the park. We went to the beach and built a castle. It rained all day long.";

// Pupils can host a race too (from Type Trek), but no other game; the text is checked
assert.equal((await call("S0", "/game/create", { mode: "race", text: TEXT })).status, 200);
assert.equal((await call("S0", "/game/create", { mode: "bounty", questions: [{ q: "Q", a: ["A", "B", "C", "D"], c: 0, why: "", t: "1.1.1" }] })).error, "teacher_only");
assert.equal((await call("T", "/game/create", { mode: "race", text: "short" })).error, "bad_text");
assert.equal((await call("T", "/game/create", { mode: "race", text: TEXT + " été" })).error, "bad_text");
let r = await call("T", "/game/create", { mode: "race", text: TEXT, settings: { kind: "race", minutes: 99, level: 42 } });
assert.equal(r.status, 200);
const code = r.code;
let st = await call("T", "/game/state", { code });
assert.equal(st.mode, "race"); assert.equal(st.settings.minutes, 15); assert.equal(st.settings.level, 10); assert.equal(st.settings.kind, "race");
const N = {};   // pupils get random names: note each one
for (let i = 0; i < 3; i++) { await call("S" + i, "/game/join", { code }); N["S" + i] = (await call("S" + i, "/game/state", { code })).me.nick; }

// Lobby: a character and a ride each, one of each per game. Rides never get mixed up with characters.
assert.equal((await call("S0", "/game/pick", { code, c: 3 })).status, 200);
assert.equal((await call("S0", "/game/ride", { code, r: 5 })).status, 200);
assert.equal((await call("S1", "/game/ride", { code, r: 5 })).error, "taken");
assert.equal((await call("S1", "/game/ride", { code, r: RIDES })).error, "bad_pick");
assert.equal((await call("S0", "/game/pick", { code, c: 4 })).status, 200);   // swapping character keeps the ride
st = await call("S0", "/game/state", { code });
assert.equal(st.rides.mine, 5); assert.deepEqual(st.rides.taken, [5]);
assert.equal(st.crew.mine, 4); assert.ok(!st.crew.taken.some((k) => k >= RIDE_BASE));
assert.equal((await call("S0", "/game/ride", { code, r: 6 })).status, 200);   // swapping ride lets the old one go
st = await call("S1", "/game/state", { code });
assert.deepEqual(st.rides.taken, [6]); assert.equal(st.text, undefined, "no text before the start");

// Start: everyone gets a ride and a character
assert.equal((await call("S0", "/game/type", { code, c: 1, e: 0 })).error, "too_late");
await call("T", "/game/next", { code });
st = await call("S2", "/game/state", { code });
assert.equal(st.phase, "live"); assert.equal(st.text, TEXT); assert.ok(st.me.ride != null && st.me.ride !== 6);
assert.ok(st.top.every((t) => t.ride != null));

// Typing: never backwards, never impossibly fast, finishing time noted
now += 4000 + 2000;   // the countdown, then 2 seconds
assert.equal((await call("S0", "/game/type", { code, c: TEXT.length, e: 0 })).error, "too_fast");
assert.equal((await call("S0", "/game/type", { code, c: 20, e: 1 })).status, 200);
assert.equal((await call("S0", "/game/type", { code, c: 10, e: 1 })).status, 200);   // a late, older message is ignored
assert.equal((await call("S0", "/game/type", { code, c: -1, e: 0 })).error, "bad_move");
st = await call("S0", "/game/state", { code });
assert.equal(st.me.c, 20); assert.equal(st.me.e, 1); assert.equal(st.me.acc, 95);
now += 10000;
r = await call("S1", "/game/type", { code, c: TEXT.length, e: 0 });
assert.ok(r.fin > 0);
now += 3000;
await call("S0", "/game/type", { code, c: TEXT.length, e: 2 });
st = await call("T", "/game/state", { code });
assert.equal(st.top[0].nick, N.S1, "first to finish is first"); assert.equal(st.top[1].nick, N.S0);
assert.equal(st.top[2].nick, N.S2);
assert.equal(st.phase, "live", "S2 is still typing");
await call("S2", "/game/type", { code, c: TEXT.length, e: 0 });
st = await call("T", "/game/state", { code });
assert.equal(st.phase, "done", "everyone finished, so the race is over");
assert.equal(st.podium.mode, "race"); assert.equal(st.podium.boards[0].rows[0].nick, N.S1);
st = await call("S0", "/game/state", { code });
assert.equal(st.rank, 2);

// Class test: ranked by speed, ends when the time is up, no rides
r = await call("T", "/game/create", { mode: "race", text: TEXT.repeat(4), settings: { kind: "test", minutes: 1 } });
const c2 = r.code;
await call("S0", "/game/join", { code: c2 }); await call("S1", "/game/join", { code: c2 });
const n1 = (await call("S1", "/game/state", { code: c2 })).me.nick;
st = await call("S0", "/game/state", { code: c2 });
assert.equal(st.rides, undefined);
assert.equal((await call("S0", "/game/ride", { code: c2, r: 1 })).error, "too_late");
await call("T", "/game/next", { code: c2 });
now += 4000 + 30000;
await call("S0", "/game/type", { code: c2, c: 100, e: 0 });
await call("S1", "/game/type", { code: c2, c: 150, e: 9 });
st = await call("T", "/game/state", { code: c2 });
assert.equal(st.top[0].nick, n1); assert.equal(st.top[0].wpm, 60);
now += 31000;
st = await call("T", "/game/state", { code: c2 });
assert.equal(st.phase, "done");
assert.equal((await call("S0", "/game/type", { code: c2, c: 120, e: 0 })).error, "too_late");
console.log("Class race tests passed");
