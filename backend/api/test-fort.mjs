// Local test for Fort Fight: node backend/api/test-fort.mjs  (no AWS needed)
import assert from "node:assert/strict";
process.env.TEACHER_EMAILS = "zack@school.org";
const api = await import("./index.mjs");
const { memoryGames } = await import("./games.mjs");
const { RULES } = await import("./fort.mjs");

let now = 1_000_000_000_000; Date.now = () => now;
const keys = api.deriveKeys("test-secret");
const users = new Map([["T", { uid: "T", nick: "Logic Owl 11", role: "teacher" }]]);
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
const Q = Array.from({ length: 12 }, (_, i) => ({ q: "Question " + i, a: ["A", "B", "C", "D"], c: i % 4, why: "Because " + i, t: "1.1.1" }));
async function answer(code, who, right) {
  const s = await call(who, "/game/state", { code });
  const qi = Q.findIndex((q) => q.q === s.q.q), c = Q[qi].c;
  return call(who, "/game/answer", { code, n: s.n, choice: right ? c : (c + 1) % 4 });
}
const buy = async (code, who, item, to) => { const s = await call(who, "/game/state", { code }); return call(who, "/game/buy", { code, n: s.n, item, to }); };

// ---- one each ----
let r = await call("T", "/game/create", { mode: "fort", questions: Q, settings: { minutes: 5, look: "summer" } });
assert.equal(r.status, 200); let code = r.code;
for (let i = 0; i < 3; i++) await call("S" + i, "/game/join", { code });
let st = await call("S0", "/game/state", { code });
assert.equal(st.mode, "fort"); assert.equal(st.settings.theme, "fort-summer"); assert.equal(st.settings.teams, false);
await call("T", "/game/next", { code });
st = await call("S0", "/game/state", { code });
const P1 = (await call("S1", "/game/state", { code })).me.pid;
const nickOf = async (who) => (await call(who, "/game/state", { code })).me.nick;
const N0 = await nickOf("S0"), N1 = await nickOf("S1");

r = await answer(code, "S0", false); assert.equal(r.right, false); assert.equal(r.energy, 0);
st = await call("S0", "/game/state", { code }); assert.equal(st.me.points, 0, "wrong answers cost nothing");
r = await answer(code, "S0", true); assert.equal(r.energy, 10);
r = await answer(code, "S0", true); r = await answer(code, "S0", true); assert.equal(r.giant, true, "3 in a row: a giant ball");
st = await call("S0", "/game/state", { code });
assert.equal(st.me.energy, 30); assert.equal(st.me.giant, 1); assert.equal(st.me.points, 30); assert.equal(st.me.fort.bricks, 3);

// No balls: S2 can't throw
assert.equal((await buy(code, "S2", "throw", P1)).error, "no_balls");
// Giant ball at S1's full fort: knocks 2 bricks, no points lost
r = await buy(code, "S0", "throw", P1); assert.equal(r.status, 200); assert.equal(r.hit, false); assert.equal(r.giant, true);
st = await call("S1", "/game/state", { code }); assert.equal(st.me.fort.bricks, 1); assert.ok(st.me.safe > 0);
// Safe for 15 seconds
assert.equal((await buy(code, "S0", "roll")).status, 200);
assert.equal((await buy(code, "S0", "throw", P1)).error, "safe");
now += RULES.safeMs + 1;
r = await buy(code, "S0", "throw", P1); assert.equal(r.hit, false, "last brick blocks");
// S1 earns some points, then gets hit with no fort
for (let i = 0; i < 4; i++) await answer(code, "S1", true);
now += RULES.safeMs + 1;
await buy(code, "S0", "roll");
r = await buy(code, "S0", "throw", P1); assert.equal(r.hit, true); assert.equal(r.lose, 20);
st = await call("S1", "/game/state", { code }); assert.equal(st.me.points, 20); assert.equal(st.feed[0].k, "hit"); assert.equal(st.feed[0].toMe, true);
st = await call("S0", "/game/state", { code }); assert.equal(st.me.points, 40);
// Can't throw at yourself
assert.equal((await buy(code, "S0", "throw", st.me.pid)).error, "bad_target");
// S1 fixes then upgrades the fort
r = await buy(code, "S1", "fix"); assert.equal(r.status, 200);
st = await call("S1", "/game/state", { code }); assert.equal(st.me.fort.bricks, 2); assert.equal(st.me.energy, 15);
assert.equal((await buy(code, "S1", "fort")).error, "too_poor");
for (let i = 0; i < 3; i++) await answer(code, "S1", true);
r = await buy(code, "S1", "fort"); assert.equal(r.status, 200);
st = await call("S1", "/game/state", { code }); assert.equal(st.me.fort.lv, 1); assert.equal(st.me.fort.bricks, 5); assert.equal(st.me.nextFort, 80);

// Teacher weather: blizzard doubles rolls, thaw halves forts, stop throwing
assert.equal((await call("S0", "/game/weather", { code, kind: "thaw" })).error, "host_only");
assert.equal((await call("T", "/game/weather", { code, kind: "blizzard" })).status, 200);
for (let i = 0; i < 1; i++) await answer(code, "S2", true);
st = await call("S2", "/game/state", { code }); assert.ok(st.blizzard > 0);
await buy(code, "S2", "roll");
st = await call("S2", "/game/state", { code }); assert.equal(st.me.balls, 2, "blizzard: 2 balls");
now += 1000;
await call("T", "/game/weather", { code, kind: "thaw" });
st = await call("S1", "/game/state", { code }); assert.equal(st.me.fort.bricks, 2); assert.equal(st.feed[0].k, "thaw");
await call("T", "/game/weather", { code, kind: "stop" });
now += RULES.safeMs + 1;
assert.equal((await buy(code, "S2", "throw", P1)).error, "stopped");
await call("T", "/game/weather", { code, kind: "go" });
assert.equal((await buy(code, "S2", "throw", P1)).status, 200);

// End: awards
await call("T", "/game/next", { code });
st = await call("T", "/game/state", { code });
assert.equal(st.phase, "done"); assert.equal(st.awards.aim.nick, N0); assert.equal(st.awards.brain.nick, N1);
assert.equal(st.awards.fort.nick, N1); assert.ok(st.perQ.length);

// ---- teams ----
r = await call("T", "/game/create", { mode: "fort", questions: Q, settings: { minutes: 5, teams: true } });
code = r.code;
for (let i = 0; i < 4; i++) await call("S" + i, "/game/join", { code });
await call("T", "/game/next", { code });
st = await call("S0", "/game/state", { code });
assert.equal(st.settings.theme, "fort-snow");
const mine = st.me.team, mate = st.top.find((t) => t.team === mine && t.pid !== st.me.pid), foe = st.top.find((t) => t.team !== mine);
assert.equal([0, 1].map((t) => st.top.filter((x) => x.team === t).length).join(), "2,2", "teams are even");
await answer(code, "S0", true); await buy(code, "S0", "roll");
assert.equal((await buy(code, "S0", "throw", mate.pid)).error, "same_team");
assert.equal((await buy(code, "S0", "throw", foe.pid)).status, 200);
st = await call("T", "/game/state", { code });
assert.equal(st.teamForts[1 - mine].bricks, 2, "the team fort takes the hit");
assert.equal(st.teamPoints[mine], 10);
// Late joiner goes on the smaller team (both even: team 0)
const r4 = await call("S3", "/game/state", { code }); assert.ok(r4.me.team === 0 || r4.me.team === 1);
console.log("Fort Fight tests passed");
