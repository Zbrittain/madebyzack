// Local test for Paint Rush: node backend/api/test-paint.mjs  (no AWS needed)
import assert from "node:assert/strict";
process.env.TEACHER_EMAILS = "zack@school.org";
const api = await import("./index.mjs");
const { memoryGames } = await import("./games.mjs");
const { START_ENERGY, MAP_W, MAP_H, TILE, MAX_ADD, spawnX, PUNCH_COST, SAFE_MS } = await import("./paint.mjs");

let now = 1_000_000_000_000; Date.now = () => now;
const keys = api.deriveKeys("test-secret");
const users = new Map([["T", { uid: "T", nick: "Logic Owl 11", role: "teacher" }]]);
for (let i = 0; i < 6; i++) users.set("S" + i, { uid: "S" + i, nick: "Pixel Fox " + (20 + i) });
const handler = api.makeHandler({
  keys: async () => keys, fetchJson: async () => ({ keys: [] }),
  db: { get: async (u) => users.get(u) && { ...users.get(u) }, put: async (i) => users.set(i.uid, i), remove: async (u) => users.delete(u) },
  games: memoryGames(),
});
const call = async (who, path, body) => {
  const r = await handler({ requestContext: { http: { method: "POST" } }, rawPath: path, body: JSON.stringify(body || {}), headers: { authorization: "Bearer " + api.makeSession(keys, who) } });
  return { status: r.statusCode, ...JSON.parse(r.body) };
};
const unpack = (s) => { let last = 0; return s ? s.split(",").map((d) => (last += parseInt(d, 36))) : []; };
const Q = Array.from({ length: 12 }, (_, i) => ({ q: "Question " + i, a: ["A", "B", "C", "D"], c: i % 4, why: "Because " + i, t: "1.1.1" }));

// Settings are kept sensible
let r = await call("T", "/game/create", { mode: "paint", questions: Q, settings: { minutes: 5, energy: 100000, colours: 7 } });
assert.equal(r.status, 200);
let st = await call("T", "/game/state", { code: r.code });
assert.equal(st.settings.energy, 60); assert.equal(st.settings.colours, 0); assert.equal(st.settings.theme, "paint");
r = await call("T", "/game/create", { mode: "paint", questions: Q, settings: { minutes: 5, energy: 40, colours: 2 } });
const code = r.code;
for (let i = 0; i < 4; i++) await call("S" + i, "/game/join", { code });
st = await call("S0", "/game/state", { code });
assert.equal(st.mode, "paint"); assert.equal(st.settings.colours, 2);
assert.equal((await call("S0", "/game/paint", { code, used: 0, x: 10, y: 32, add: [] })).error, "too_late");
await call("T", "/game/next", { code });

// Two even teams, each starting at its own base
const team = {};
for (let i = 0; i < 4; i++) { st = await call("S" + i, "/game/state", { code }); team["S" + i] = st.me.team; assert.equal(st.me.x, spawnX(st.me.team)); }
assert.equal(Object.values(team).filter((t) => t === 0).length, 2);
assert.equal(st.me.energy, START_ENERGY); assert.equal(st.others.length, 3);
assert.deepEqual(st.teamSize, [2, 2]);
// A late joiner goes to the smaller team
await call("S4", "/game/join", { code });
st = await call("S4", "/game/state", { code });
assert.ok(st.me.team === 0 || st.me.team === 1);
await call("S5", "/game/join", { code });
const st5 = await call("S5", "/game/state", { code });
assert.notEqual(st5.me.team, st.me.team, "late joiners are shared out");

async function answer(who, right) {
  const s = await call(who, "/game/state", { code });
  const qi = Q.findIndex((q) => q.q === s.q.q), c = Q[qi].c;
  return call(who, "/game/answer", { code, n: s.n, choice: right ? c : (c + 1) % 4 });
}
r = await answer("S0", true); assert.equal(r.right, true); assert.equal(r.got, 40);
r = await answer("S0", false); assert.equal(r.got, 0);
const E = START_ENERGY + 40;

// Painting: energy and distance are checked
const blue = Object.keys(team).find((k) => team[k] === 0), orange = Object.keys(team).find((k) => team[k] === 1);
const bx = spawnX(0), ox = spawnX(1), sq = (col, row) => row * MAP_W + col;
assert.equal((await call(blue, "/game/paint", { code, used: E + 50, x: bx, y: 32, add: [] })).error, "bad_move");
assert.equal((await call(blue, "/game/paint", { code, used: 10, x: bx, y: 32, add: [sq(150, 1)] })).error, "bad_move", "too far away");
assert.equal((await call(blue, "/game/paint", { code, used: 10, x: bx, y: 32, add: Array.from({ length: MAX_ADD + 1 }, (_, i) => sq(i % 20, 1)) })).error, "bad_move");
assert.equal((await call(blue, "/game/paint", { code, used: 10, x: bx + 5 * TILE, y: 32, add: [sq(6, 1), sq(7, 1), sq(8, 1)] })).ok, true);
assert.equal((await call(blue, "/game/paint", { code, used: 5, x: bx, y: 32, add: [] })).error, "bad_move", "can't get energy back");
st = await call(blue, "/game/state", { code });
assert.deepEqual(unpack(st.own[0]), [sq(6, 1), sq(7, 1), sq(8, 1)]); assert.equal(st.me.painted, 3);
// The other team paints over one later: it changes colour
now += 2000;
await call(orange, "/game/paint", { code, used: 10, x: ox, y: 32, add: [] });
// Orange walks over (positions are checked against where they were last time or now)
assert.equal((await call(orange, "/game/paint", { code, used: 20, x: 9 * TILE, y: 32, add: [sq(8, 1)] })).ok, true);
st = await call(blue, "/game/state", { code });
assert.deepEqual(unpack(st.own[0]), [sq(6, 1), sq(7, 1)]); assert.deepEqual(unpack(st.own[1]), [sq(8, 1)]);
// Host sees everyone with energy
st = await call("T", "/game/state", { code });
assert.equal(st.top.length, 6); assert.ok(st.top[0].energy != null); assert.equal(st.top[0].painted, 3);

// Teacher powers: earthquake and bounce (pupils can't)
assert.equal((await call(blue, "/game/quake", { code })).error, "host_only");
assert.equal((await call("T", "/game/quake", { code })).quake, 1);
assert.equal((await call("T", "/game/quake", { code })).quake, 1, "one quake at a time");
now += 5000;
assert.equal((await call("T", "/game/quake", { code })).quake, 2);
st = await call(blue, "/game/state", { code });
assert.equal(st.quake, 2); assert.equal(st.me.bounce, 0);
await call("T", "/game/bounce", { code, pid: st.others[0].pid });
const bp = st.others[0].pid;
const bwho = ["S0", "S1", "S2", "S3", "S4", "S5"];
let bounced = 0;
for (const w of bwho) { const s2 = await call(w, "/game/state", { code }); if (s2.me.bounce === 1) bounced++; }
assert.equal(bounced, 1); void bp;
// Teacher drags a player somewhere else (kept inside the map)
assert.equal((await call(blue, "/game/move", { code, pid: bp, x: 100, y: 100 })).error, "host_only");
const bluePid = (await call("T", "/game/state", { code })).top.find((t) => t.pid && (st.others || []).every((o) => o.pid !== t.pid)).pid;
assert.deepEqual((await call("T", "/game/move", { code, pid: bluePid, x: 50 * TILE, y: 99999 })).move, { n: 1, x: 50 * TILE, y: (MAP_H - 3) * TILE });
st = await call(blue, "/game/state", { code });
assert.equal(st.me.moved.n, 1); assert.equal(st.me.moved.x, 50 * TILE);
assert.equal((await call(orange, "/game/state", { code })).me.moved, null);

// Calm mode: the first painter keeps the square
r = await call("T", "/game/create", { mode: "paint", questions: Q, settings: { minutes: 5, calm: true } });
const c2 = r.code;
await call("S0", "/game/join", { code: c2 }); await call("S1", "/game/join", { code: c2 });
await call("T", "/game/next", { code: c2 });
const t0 = (await call("S0", "/game/state", { code: c2 })).me.team, a = t0 === 0 ? "S0" : "S1", b = t0 === 0 ? "S1" : "S0";
await call(a, "/game/paint", { code: c2, used: 1, x: 10 * TILE, y: 32, add: [sq(10, 1)] });
now += 1000;
await call(b, "/game/paint", { code: c2, used: 1, x: MAP_W * TILE - 100, y: 32, add: [] });
await call(b, "/game/paint", { code: c2, used: 2, x: 12 * TILE, y: 32, add: [sq(10, 1)] });
st = await call(a, "/game/state", { code: c2 });
assert.deepEqual(unpack(st.own[0]), [sq(10, 1)]); assert.deepEqual(unpack(st.own[1]), []);

// Time's up: results
now += 6 * 60000;
st = await call(blue, "/game/state", { code });
assert.equal(st.phase, "done"); assert.ok(st.rank >= 1);
assert.equal((await call(blue, "/game/paint", { code, used: 20, x: bx, y: 32, add: [] })).error, "too_late");
// Punching: only when the teacher switches it on, only the other team, close by, costs energy, safe time after
r = await call("T", "/game/create", { mode: "paint", questions: Q, settings: { minutes: 5 } });
const c3 = r.code;
await call("S0", "/game/join", { code: c3 }); await call("S1", "/game/join", { code: c3 });
await call("T", "/game/next", { code: c3 }); now += 5000;
let s0 = await call("S0", "/game/state", { code: c3 });
assert.equal((await call("S0", "/game/punch", { code: c3, pid: s0.others[0].pid })).error, "no_pvp");
r = await call("T", "/game/create", { mode: "paint", questions: Q, settings: { minutes: 5, pvp: true } });
const c4 = r.code;
for (const w of ["S0", "S1", "S2"]) await call(w, "/game/join", { code: c4 });
await call("T", "/game/next", { code: c4 }); now += 5000;
const sts = {}; for (const w of ["S0", "S1", "S2"]) sts[w] = await call(w, "/game/state", { code: c4 });
assert.equal(sts.S0.settings.pvp, true);
const pidOf = (w) => sts[Object.keys(sts).find((k) => k !== w)].others.find((o) => o.nick === sts[w].me.nick).pid;
const ws = ["S0", "S1", "S2"], tA = sts.S0.me.team;
const mate = ws.find((w) => w !== "S0" && sts[w].me.team === tA), foe = ws.find((w) => sts[w].me.team !== tA);
if (mate) assert.equal((await call("S0", "/game/punch", { code: c4, pid: pidOf(mate) })).error, "same_team");
// Too far: still in their own bases
assert.equal((await call("S0", "/game/punch", { code: c4, pid: pidOf(foe) })).error, "too_far");
await call("S0", "/game/paint", { code: c4, used: 10, x: 80 * TILE, y: 32, add: [] });
await call(foe, "/game/paint", { code: c4, used: 10, x: 83 * TILE, y: 32, add: [] });
r = await call("S0", "/game/punch", { code: c4, pid: pidOf(foe) });
assert.equal(r.ok, true); assert.equal(r.energy, START_ENERGY - 10 - PUNCH_COST);
let sf = await call(foe, "/game/state", { code: c4 });
assert.equal(sf.me.hit.n, 1); assert.equal(sf.me.hit.dir, 1);
s0 = await call("S0", "/game/state", { code: c4 });
assert.equal(s0.me.energy, START_ENERGY - 10 - PUNCH_COST); assert.equal(s0.others.find((o) => o.nick === sf.me.nick).safe, true);
// Punch energy can't be used again for moving
assert.equal((await call("S0", "/game/paint", { code: c4, used: START_ENERGY - PUNCH_COST + 1, x: 80 * TILE, y: 32, add: [] })).error, "bad_move");
now += 1000;
assert.equal((await call("S0", "/game/punch", { code: c4, pid: pidOf(foe) })).error, "safe", "safe for a moment after a punch");
now += SAFE_MS;
assert.equal((await call("S0", "/game/punch", { code: c4, pid: pidOf(foe) })).ok, true);
now += SAFE_MS;
// Out of energy: no more punches
await call("S0", "/game/paint", { code: c4, used: START_ENERGY - 2 * PUNCH_COST - 5, x: 80 * TILE, y: 32, add: [] });
assert.equal((await call("S0", "/game/punch", { code: c4, pid: pidOf(foe) })).error, "no_energy");
console.log("paint tests passed");
