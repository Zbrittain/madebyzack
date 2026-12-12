// Local test for live lessons (mode "lesson"): node backend/api/test-lesson.mjs  (no AWS needed)
import assert from "node:assert/strict";
process.env.TEACHER_EMAILS = "zack@school.org";
const api = await import("./index.mjs");
const { memoryGames } = await import("./games.mjs");

let now = 1_000_000_000_000; Date.now = () => now;
const keys = api.deriveKeys("test-secret");
const users = new Map([["T", { uid: "T", nick: "Mr Brittain", role: "teacher" }]]);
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

assert.equal((await call("S0", "/game/create", { mode: "lesson", settings: {} })).error, "teacher_only");
const { code } = await call("T", "/game/create", { mode: "lesson", settings: { url: "/teach/lessons/1.3.1/1/", title: "LANs", pace: "teacher", slides: 30, url2: 1 } });
let st = await call("T", "/game/state", { code });
assert.equal(st.mode, "lesson"); assert.equal(st.settings.url, "/teach/lessons/1.3.1/1/"); assert.equal(st.phase, "lobby");
assert.equal((await call("T", "/game/create", { mode: "lesson", settings: { url: "https://evil.example/" } })).status, 200);   // bad urls fall back
for (let i = 0; i < 3; i++) assert.equal((await call("S" + i, "/game/join", { code })).status, 200);
assert.equal((await call("S0", "/game/lesson/go", { code, slide: 3 })).error, "host_only");
assert.equal((await call("T", "/game/next", { code })).status, 200);
st = await call("S0", "/game/state", { code });
assert.equal(st.phase, "live"); assert.equal(st.slide, 0); assert.ok(st.me && st.me.gems === 0); assert.equal(st.board, undefined);

// the teacher moves on: a new stage starts a 3 minute countdown on every screen
await call("T", "/game/lesson/go", { code, slide: 4, st: 2, mins: 3 });
st = await call("S1", "/game/state", { code });
assert.equal(st.slide, 4); assert.equal(st.ends, now + 180000); assert.equal(st.paused, false);
now += 60000; await call("T", "/game/lesson/time", { code, pause: true });
st = await call("S1", "/game/state", { code }); assert.equal(st.paused, true); assert.equal(st.left, 120);
await call("T", "/game/lesson/time", { code, add: 1 }); await call("T", "/game/lesson/time", { code, play: 1 });
st = await call("S1", "/game/state", { code }); assert.equal(st.ends, now + 180000);
await call("T", "/game/lesson/go", { code, slide: 5 });   // same stage: the clock carries on
assert.equal((await call("S1", "/game/state", { code })).ends, now + 180000);

// answers stay hidden until revealed; help switches; Gems once per activity
await call("T", "/game/lesson/reveal", { code, slide: 5 });
assert.deepEqual((await call("S2", "/game/state", { code })).shown, [5]);
const pid1 = (await call("T", "/game/state", { code })).board.find((b) => b.nick === st.me.nick).pid;
assert.equal((await call("T", "/game/lesson/help", { code, pid: pid1, help: "sx" })).error, "bad_help");
await call("T", "/game/lesson/help", { code, pid: pid1, help: "swt" });
assert.equal((await call("S1", "/game/state", { code })).me.help, "swt");
assert.equal((await call("S1", "/game/lesson/done", { code, slide: 5, right: 4, n: 4 })).gems, 18);
assert.equal((await call("S1", "/game/lesson/done", { code, slide: 5, right: 4, n: 4 })).gems, 0);
await call("S2", "/game/lesson/done", { code, slide: 5, right: 1, n: 4, miss: ["WAN", "router", "WAN"] });
const R5 = (await call("T", "/game/state", { code })).res["5"];
assert.equal(R5.d, 2); assert.equal(R5.r, 5); assert.equal(R5.n, 8); assert.deepEqual(R5.m, ["WAN", 1]);   // the same item twice from one pupil counts once
assert.equal((await call("S1", "/game/state", { code })).res, undefined);
await call("S2", "/game/lesson/at", { code, slide: 5, stuck: true });
await call("S0", "/game/lesson/left", { code });
const b = (await call("T", "/game/state", { code })).board;
assert.equal(b.find((x) => x.pid === pid1).gems, 18); assert.ok(b.some((x) => x.stuck)); assert.ok(b.some((x) => x.left === 1));

// written answers and the marking screen
assert.equal((await call("S1", "/game/lesson/ans", { code, key: "x", text: "hi" })).error, "bad_key");
await call("S1", "/game/lesson/ans", { code, key: "12.0", text: "A LAN is on one site" });
assert.equal((await call("S1", "/game/lesson/answers", { code })).error, "host_only");
const A = (await call("T", "/game/lesson/answers", { code })).pupils.find((p) => p.pid === pid1);
assert.equal(A.ans["12.0"], "A LAN is on one site");
await call("T", "/game/lesson/mark", { code, pid: pid1, key: "12.0", m: 2, c: "Good" });
assert.deepEqual((await call("S1", "/game/state", { code })).me.marks["12.0"], [2, "Good"]);

// the end: podium by Gems, and Brittcoins for signed-in pupils (share of the best)
await call("T", "/game/end", { code });
const e1 = await call("S1", "/game/state", { code }), e2 = await call("S2", "/game/state", { code });
assert.equal(e1.phase, "done"); assert.equal(e1.rank, 1);
assert.equal(e1.prize.coins, 100); assert.equal(e2.prize.coins, 70);   // 12 of 18 Gems: 10 + 90 x 0.67 = 70
assert.ok(e1.podium && e1.podium.boards[0].rows[0].v === 18);
console.log("Live lesson tests passed");
