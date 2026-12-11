// Local test for Data Fishing: node backend/api/test-fish.mjs  (no AWS needed)
import assert from "node:assert/strict";
process.env.TEACHER_EMAILS = "zack@school.org";
const api = await import("./index.mjs");
const { memoryGames } = await import("./games.mjs");
const { START_ENERGY, ZONES, FISH, UNLOCKS, NICE, EVENT_MS, gear, roll, bite, planSea } = await import("./fish.mjs");
const { better } = await import("./fish.mjs");
const realRandom = Math.random;

let now = 1_000_000_000_000; Date.now = () => now;
const keys = api.deriveKeys("test-secret");
const users = new Map([["T", { uid: "T", nick: "Logic Owl 11", role: "teacher" }]]);
for (let i = 0; i < 3; i++) users.set("S" + i, { uid: "S" + i, nick: "Pixel Fox " + (20 + i) });
const handler = api.makeHandler({
  keys: async () => keys, fetchJson: async () => ({ keys: [] }),
  db: { get: async (u) => users.get(u) && { ...users.get(u) }, put: async (i) => users.set(i.uid, i), remove: async (u) => users.delete(u) },
  games: (globalThis.G = memoryGames()),
});
const call = async (who, path, body) => {
  const r = await handler({ requestContext: { http: { method: "POST" } }, rawPath: path, body: JSON.stringify(body || {}), headers: { authorization: "Bearer " + api.makeSession(keys, who) } });
  return { status: r.statusCode, ...JSON.parse(r.body) };
};
const Q = Array.from({ length: 12 }, (_, i) => ({ q: "Question " + i, a: ["A", "B", "C", "D"], c: i % 4, why: "Because " + i, t: "1.1.1" }));

// Fish sizes: nice sizes (1, 2, 4 ... 512 of a unit) inside each fish's range, and the ranges overlap (a clownfish and a pufferfish can both be 64 GB)
for (let i = 0; i < 3000; i++) {
  const z = i % 3, r = roll(z, i % 3), f = FISH[r.f];
  assert.ok(r.size >= f[3] && r.size <= f[4], f[1] + " size in range");
  assert.ok(NICE.includes(r.size), "a nice size like 64 GB");
}
assert.ok(FISH.every((f, i) => f[0] === i), "fish ids are their places in the list");
assert.equal(gear([]).zone, 0); assert.equal(gear([UNLOCKS.findIndex((u) => u.zone === 1)]).zone, 1); assert.equal(gear([], true).zone, ZONES.length - 1); assert.ok(ZONES.length >= 5, "at least 5 places to fish");
assert.equal(gear([]).bag, 4000); assert.equal(gear([], true).bag, UNLOCKS.filter((u) => u.kind === "bag").pop().size);
assert.ok(UNLOCKS.every((u, i) => i === 0 || u.need >= UNLOCKS[i - 1].need), "unlocks in order");

let r = await call("T", "/game/create", { mode: "fish", questions: Q, settings: { minutes: 5, energy: 999 } });
assert.equal(r.status, 200);
r = await call("T", "/game/create", { mode: "fish", questions: Q, settings: { minutes: 5, energy: 30 } });
const code = r.code;
for (let i = 0; i < 2; i++) await call("S" + i, "/game/join", { code });
let st = await call("S0", "/game/state", { code });
assert.equal(st.mode, "fish"); assert.equal(st.settings.energy, 30); assert.equal(st.settings.theme, "fish");
assert.equal((await call("S0", "/game/cast", { code, n: 0, zone: 0 })).error, "too_late");
await call("T", "/game/next", { code });

st = await call("S0", "/game/state", { code });
assert.equal(st.me.energy, START_ENERGY); assert.equal(st.me.gear.bag, 4000); assert.equal(st.others.length, 1);
async function answer(who, right) {
  const s = await call(who, "/game/state", { code });
  const qi = Q.findIndex((q) => q.q === s.q.q), c = Q[qi].c;
  return call(who, "/game/answer", { code, n: s.n, choice: right ? c : (c + 1) % 4 });
}
r = await answer("S0", true); assert.equal(r.right, true); assert.equal(r.got, 30); assert.equal(r.earned, START_ENERGY + 30);
r = await answer("S0", false); assert.equal(r.got, 0);

// Casting: the server picks the fish, uses energy, and won't cast twice for one press or in a locked zone
assert.equal((await call("S0", "/game/cast", { code, n: 0, zone: 1 })).error, "locked");
Math.random = () => 0.5;   // a fish, not a bottle
r = await call("S0", "/game/cast", { code, n: 0, zone: 0, x: 300 });
Math.random = realRandom;
assert.equal(r.ok, true); assert.ok(FISH[r.f]); assert.equal(r.energy, START_ENERGY + 30 - ZONES[0].cost); assert.equal(r.casts, 1);
assert.equal((await call("S0", "/game/cast", { code, n: 0, zone: 0 })).error, "already_cast");
let casts = 1, energy = r.energy;
while (energy >= ZONES[0].cost) { r = await call("S0", "/game/cast", { code, n: casts, zone: 0 }); assert.equal(r.ok, true); casts++; energy = r.energy;
  assert.ok(r.bag <= 4000, "never more in the bag than fits"); }
assert.equal((await call("S0", "/game/cast", { code, n: casts, zone: 0 })).error, "no_energy");
st = await call("S0", "/game/state", { code });
assert.equal(st.me.casts, casts); assert.ok(Object.keys(st.me.book).length >= 1); assert.equal(st.me.x, 300);
const inBag = st.me.bag, soldBefore = st.me.sold;
// Selling: only at the beach unless the teacher turned on sell points out at sea
assert.equal(st.settings.units, "data"); assert.equal(st.settings.sellPoints, false); assert.equal(st.settings.maths, false);
assert.equal((await call("S0", "/game/sell", { code, x: 1020 })).error, "not_at_buyer");
r = await call("S0", "/game/sell", { code, x: 20 });
assert.equal(r.sold, inBag); assert.equal(r.total, soldBefore + inBag);
st = await call("S0", "/game/state", { code });
assert.equal(st.me.bag, 0); assert.equal(st.me.x, 20);

// The teacher sees everyone, most data first, and the boats
let h = await call("T", "/game/state", { code });
assert.equal(h.top.length, 2); assert.ok(h.top[0].sold >= h.top[1].sold); assert.equal(h.boats.length, 2);
// Other pupils never see the answer
const s1 = await call("S1", "/game/state", { code });
assert.equal(s1.q.c, undefined);

// Sea events: only the teacher can start them
assert.equal((await call("S1", "/game/sea", { code, k: "shark" })).error, "host_only");
assert.equal((await call("T", "/game/sea", { code, k: "storm" })).error, "bad_event");
// A message in a bottle gives energy instead of a fish
Math.random = () => 0.01;
r = await call("S1", "/game/cast", { code, n: 0, zone: 0, x: 400 });
Math.random = realRandom;
assert.equal(r.bottle, true); assert.equal(r.got, 15); assert.equal(r.energy, START_ENERGY - ZONES[0].cost + 15);
// Fish frenzy: casts cost half
assert.equal((await call("T", "/game/sea", { code, k: "frenzy" })).ok, true);
assert.equal((await call("S1", "/game/state", { code })).sea[0].k, "frenzy");
Math.random = () => 0.5;
r = await call("S1", "/game/cast", { code, n: 1, zone: 0, x: 400 });
assert.equal(r.cost, ZONES[0].cost / 2); assert.equal(r.energy, START_ENERGY - ZONES[0].cost + 15 - ZONES[0].cost / 2);
let n1 = 2; energy = r.energy;
while (energy >= ZONES[0].cost / 2) { r = await call("S1", "/game/cast", { code, n: n1++, zone: 0 }); energy = r.energy; }
Math.random = realRandom;
now += EVENT_MS;
// Shark attack: takes some of the bag (the same answer on every screen), never data already sold
let before = await call("S1", "/game/state", { code });
const bagBefore = before.me.bag, soldS1 = before.me.sold;
assert.ok(bagBefore > 0, "S1 has fish in the bag");
assert.equal((await call("T", "/game/sea", { code, k: "shark" })).ok, true);
assert.equal((await call("T", "/game/sea", { code, k: "shark" })).busy, true, "one shark at a time");
const sharkAt = now;
let after = await call("S1", "/game/state", { code });
const again = await call("S1", "/game/state", { code });
assert.equal(after.me.bag, again.me.bag, "the same bite every time");
assert.equal(after.me.sold, soldS1, "sold data is safe");
assert.ok(after.me.bag <= bagBefore && after.me.bag >= bagBefore * 0.4 - 1, "loses at most 60%");
if (after.me.bag < bagBefore) { assert.equal(after.me.bite.at, sharkAt); assert.equal(after.me.lost, bagBefore - after.me.bag); }
assert.equal(after.sea.some((e) => e.k === "shark"), true);
// ... and it sticks once they sell
r = await call("S1", "/game/sell", { code, x: 20 });
assert.equal(r.sold, after.me.bag);
after = await call("S1", "/game/state", { code });
assert.equal(after.me.sold, soldS1 + r.sold);
// About 7 in 10 boats get bitten, losing 30-60%
let bit = 0;
for (let i = 0; i < 2000; i++) { const l = bite("p" + i, 12345, 1000); if (l) { bit++; assert.ok(l >= 300 && l <= 600); } }
assert.ok(bit > 1250 && bit < 1550, "about 70% bitten: " + bit);
assert.equal(bite("p1", 1, 0), 0, "an empty bag loses nothing");
// Sea surprises: planned through the game, not too near the end
const plan = planSea(0, 8 * 60000);
assert.ok(plan.length >= 3 && plan.length <= 8 && plan.every((e) => e.at >= 50000 && e.at < 8 * 60000 - 20000));

// The harbour shop: spend what you've sold; your score (everything sold) stays the same
{
  const iBag = UNLOCKS.findIndex((u) => u.name === "32 MB bag"), iDeep = UNLOCKS.findIndex((u) => u.zone === 4);
  let s1 = await call("S1", "/game/state", { code });
  assert.equal(s1.me.wallet, s1.me.sold);
  assert.equal((await call("S1", "/game/buy", { code, i: iBag, x: 900 })).error, "not_at_harbour");
  assert.equal((await call("S1", "/game/buy", { code, i: iDeep, x: 20 })).error, "too_dear");
  assert.equal((await call("S1", "/game/buy", { code, i: 0, x: 20 })).error, "bad_item");
  // Give S1 plenty sold, then shop
  const pidS1 = (await call("T", "/game/state", { code })).top.find((t) => t.nick === s1.me.nick).pid;
  const row = (await G.players(code)).find((p) => p.sk === "p#" + pidS1);
  await G.setPos(code, pidS1, { ...row.pos, sold: 500 * 1000, bag: 0 });
  r = await call("S1", "/game/buy", { code, i: iBag, x: 20 });
  assert.equal(r.ok, true); assert.equal(r.gear.bag, 32000); assert.equal(r.wallet, 500 * 1000 - UNLOCKS[iBag].need);
  assert.equal((await call("S1", "/game/buy", { code, i: iBag, x: 20 })).error, "have_it");
  s1 = await call("S1", "/game/state", { code });
  assert.equal(s1.me.sold, 500 * 1000, "shopping doesn't lower your score"); assert.equal(s1.me.gear.bag, 32000); assert.deepEqual(s1.me.owned, [iBag]);
  assert.equal(better(UNLOCKS[iBag], s1.me.gear), false);
  assert.ok(s1.dex.bites.length === ZONES.length);
}
// The teacher playing along has everything (TEACHER_HAS_ALL)
{
  const { TEACHER_HAS_ALL } = await import("./fish.mjs");
  await call("T", "/game/join", { code, nick: "Mr Brittain" });
  const ts = await call("T", "/game/state", { code });
  if (ts.me) { assert.equal(ts.me.gear.zone, TEACHER_HAS_ALL ? ZONES.length - 1 : 0); assert.equal(ts.me.all, TEACHER_HAS_ALL); }
  assert.equal((await call("S1", "/game/testall", { code, on: true })).error, "host_only");
  assert.equal((await call("T", "/game/testall", { code, on: true })).ok, true);
  const ts2 = await call("T", "/game/state", { code });
  if (ts2.me) { assert.equal(ts2.me.all, true); assert.equal(ts2.me.gear.zone, ZONES.length - 1); }
  assert.equal((await call("S1", "/game/state", { code })).me.all, false, "only the teacher");
  await call("T", "/game/testall", { code, on: false });
}

now += 5 * 60000 + 8000;   // + the 4 s countdown
assert.equal((await call("S1", "/game/cast", { code, n: 0, zone: 0 })).error, "too_late");
st = await call("S0", "/game/state", { code });
assert.equal(st.phase, "done"); assert.ok(st.rank >= 1); assert.equal(st.review.length, 1);
h = await call("T", "/game/state", { code });
assert.equal(h.perQ.reduce((a, q) => a + q.answered, 0), 2);
// Teacher options: weight units, sell points out at sea, show the maths
{
  const { cleanFishSettings, canSell } = await import("./fish.mjs");
  const c = cleanFishSettings({ units: "weight", sellPoints: true, maths: 1 });
  assert.equal(c.units, "weight"); assert.equal(c.sellPoints, true); assert.equal(c.maths, true);
  assert.equal(cleanFishSettings({ units: "furlongs" }).units, "data");
  assert.equal(canSell(c, 1020), true); assert.equal(canSell(c, 1400), false); assert.equal(canSell({}, 1020), false); assert.equal(canSell({}, 100), true);
}
// Guests can play Data Fishing (no sign-in needed)
{
  const g = JSON.parse((await handler({ requestContext: { http: { method: "POST" } }, rawPath: "/game/guest", body: "{}", headers: {} })).body);
  const made = await call("T", "/game/create", { mode: "fish", questions: Q, settings: {} });
  const j = await handler({ requestContext: { http: { method: "POST" } }, rawPath: "/game/join", body: JSON.stringify({ code: made.code }), headers: { authorization: "Bearer " + g.token } });
  assert.equal(j.statusCode, 200);
}
console.log("Data Fishing tests passed");
