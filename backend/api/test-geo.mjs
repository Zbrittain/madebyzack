// Local test for Pin Point: node backend/api/test-geo.mjs  (no AWS needed)
import assert from "node:assert/strict";
process.env.TEACHER_EMAILS = "zack@school.org";
const api = await import("./index.mjs");
const { memoryGames } = await import("./games.mjs");
const { distKm, roundPoints, MAX_POINTS, cleanGeoSettings } = await import("./geo.mjs");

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

// Distances and points
const london = { lat: 51.5074, lng: -0.1278 }, paris = { lat: 48.8566, lng: 2.3522 };
assert.ok(Math.abs(distKm(london, paris) - 344) < 5, "London to Paris is about 344 km");
assert.equal(roundPoints(0, 1500), MAX_POINTS);
assert.equal(roundPoints(null, 1500), 0);
assert.ok(roundPoints(344, 1500) > roundPoints(344, 90), "the same miss scores less on the UK map");
assert.ok(roundPoints(100, 1500) > 4500 && roundPoints(5000, 1500) < 300);
// Teacher settings: rounds 1 to 20, any time from 10 s to 10 min, or no limit
assert.equal(cleanGeoSettings({ rounds: 99 }).rounds, 5);
assert.equal(cleanGeoSettings({ rounds: 12, secs: 45 }).secs, 45);
assert.equal(cleanGeoSettings({ secs: 0 }).secs, 0);
assert.equal(cleanGeoSettings({ secs: 3 }).secs, 90);
assert.equal(cleanGeoSettings({ map: "toString" }).map, "world");
assert.equal(cleanGeoSettings({ map: "uk" }).km, 90);

const P = [
  { lat: 51.5074, lng: -0.1278, pano: "panoLondon1", h: 90, name: "London, UK" },
  { lat: 48.8566, lng: 2.3522, pano: "panoParis22", h: 10, name: "Paris, France", hint: "France" },
  { lat: 40.7128, lng: -74.006, pano: "panoNewYork", h: 400, name: "New York, USA" },
  { lat: 35.6762, lng: 139.6503, pano: "panoTokyo00", name: "Tokyo, Japan" },
];
assert.equal((await call("T", "/game/create", { mode: "geo", places: [], settings: {} })).error, "no_places");
assert.equal((await call("T", "/game/create", { mode: "geo", places: [{ lat: 99, lng: 0, pano: "abcd" }] })).error, "bad_place");
assert.equal((await call("S0", "/game/create", { mode: "geo", places: P })).error, "teacher_only");
let r = await call("T", "/game/create", { mode: "geo", places: P, settings: { rounds: 2, secs: 60, map: "world", board: true } });
assert.equal(r.status, 200);
const code = r.code;
for (let i = 0; i < 3; i++) assert.equal((await call("S" + i, "/game/join", { code })).status, 200);
// Pupils get random names, so look each one up
const NK = {}; for (const w of ["S0", "S1", "S2"]) NK[w] = (await call(w, "/game/state", { code: code })).me.nick;

let st = await call("S0", "/game/state", { code });
assert.equal(st.mode, "geo"); assert.equal(st.phase, "lobby"); assert.equal(st.settings.theme, "geo"); assert.equal(st.rounds, 2);
assert.equal((await call("S0", "/game/next", { code })).error, "host_only");
assert.equal((await call("T", "/game/next", { code })).status, 200);

// Round 1: pupils see the Street View id but not where it is
st = await call("S0", "/game/state", { code });
assert.equal(st.phase, "guess"); assert.equal(st.round, 1);
assert.equal(st.place.pano, "panoLondon1"); assert.equal(st.place.lat, undefined); assert.equal(st.place.name, undefined);
assert.equal(st.endsAt - st.roundStart, 60000);
assert.equal((await call("S0", "/game/guess", { code, r: 1, lat: 0, lng: 0 })).error, "too_late");
assert.equal((await call("S0", "/game/guess", { code, r: 0, lat: 200, lng: 0 })).error, "bad_guess");
assert.equal((await call("S0", "/game/guess", { code, r: 0, lat: 51.5, lng: -0.12 })).status, 200);   // spot on
assert.equal((await call("S0", "/game/guess", { code, r: 0, lat: 0, lng: 0 })).error, "already_answered");
now += 5000;
assert.equal((await call("S1", "/game/guess", { code, r: 0, lat: 48.85, lng: 2.35 })).status, 200);  // Paris
st = await call("S0", "/game/state", { code });
assert.equal(st.phase, "guess"); assert.equal(st.myGuess.lat, 51.5); assert.equal(st.me.points, 0, "no points shown until the round ends");
let host = await call("T", "/game/state", { code });
assert.equal(host.guessed, 2); assert.equal(host.names.filter((n) => n.done).length, 2);
assert.equal(host.live.length, 2, "a watching teacher sees live pins"); assert.equal(host.live[0].lat, 51.5);
assert.equal(st.live, undefined, "pupils never get live pins");

// Time runs out: the round ends on its own
now += 60000;
st = await call("S2", "/game/state", { code });
assert.equal(st.phase, "reveal");
assert.equal(st.place.name, "London, UK"); assert.equal(st.place.lat, 51.5074);
assert.equal(st.pins.length, 2); assert.equal(st.pins[0].nick, NK.S0); assert.ok(st.pins[0].pts > 4900);
assert.equal(st.mine.pts, 0); assert.equal(st.mine.km, null);
st = await call("S1", "/game/state", { code });
assert.ok(st.mine.km > 300 && st.mine.km < 400); assert.ok(st.top.length >= 2, "top scores shown with the board on");

// Round 2: the teacher swaps a bad place, then everyone guesses so it ends straight away
await call("T", "/game/next", { code });
st = await call("S0", "/game/state", { code });
assert.equal(st.round, 2); assert.equal(st.place.pano, "panoParis22");
host = await call("T", "/game/state", { code });
assert.equal(host.canHint, true); assert.equal(st.hint, undefined, "no hint until the teacher gives one");
assert.equal((await call("S0", "/game/hint", { code })).error, "host_only");
assert.equal((await call("T", "/game/hint", { code })).status, 200);
assert.equal((await call("S1", "/game/state", { code })).hint, "France");
assert.equal((await call("S0", "/game/guess", { code, r: 1, lat: 0, lng: 0 })).status, 200);
assert.equal((await call("S0", "/game/swap", { code })).error, "host_only");
assert.equal((await call("T", "/game/swap", { code })).status, 200);
st = await call("S0", "/game/state", { code });
assert.equal(st.place.pano, "panoNewYork"); assert.equal(st.myGuess, undefined, "pins on the old place don't count");
assert.equal(st.hint, undefined, "a swapped place has no hint yet");
assert.equal((await call("T", "/game/hint", { code })).error, "no_hint");
assert.equal(st.place.h, 40);
for (let i = 0; i < 3; i++) await call("S" + i, "/game/guess", { code, r: 1, lat: 40.7, lng: -74 });
st = await call("S0", "/game/state", { code });
assert.equal(st.phase, "reveal", "ends when everyone has guessed");
await call("T", "/game/next", { code });
st = await call("S0", "/game/state", { code });
assert.equal(st.phase, "done");
assert.equal(st.places.length, 2); assert.equal(st.places[1].name, "New York, USA");
assert.ok(st.me.points > 9000); assert.equal(st.me.place, 1);
host = await call("T", "/game/state", { code });
assert.equal(host.top.length, 3); assert.equal(host.top[0].nick, NK.S0);

// The teacher plays along: they join, guess like a pupil, and don't see live pins
r = await call("T", "/game/create", { mode: "geo", places: P, settings: { rounds: 1, secs: 60 } });
const c3 = r.code;
await call("T", "/game/join", { code: c3 }); await call("S0", "/game/join", { code: c3 });
await call("T", "/game/next", { code: c3 });
await call("S0", "/game/guess", { code: c3, r: 0, lat: 10, lng: 10 });
host = await call("T", "/game/state", { code: c3 });
assert.equal(host.live, undefined, "no live pins when the teacher is playing"); assert.equal(host.place.lat, undefined);
assert.equal((await call("T", "/game/guess", { code: c3, r: 0, lat: 51.5, lng: -0.12 })).status, 200);
host = await call("T", "/game/state", { code: c3 });
assert.equal(host.phase, "reveal"); assert.ok(host.mine.pts > 4900); assert.equal(host.top[0].nick, "Logic Owl 11");

// No time limit: the round waits until the teacher ends it
r = await call("T", "/game/create", { mode: "geo", places: P, settings: { rounds: 3, secs: 0 } });
const c2 = r.code;
await call("S0", "/game/join", { code: c2 }); await call("S1", "/game/join", { code: c2 });
await call("T", "/game/next", { code: c2 });
now += 3600000;
st = await call("S0", "/game/state", { code: c2 });
assert.equal(st.phase, "guess"); assert.equal(st.endsAt, 0);
await call("T", "/game/next", { code: c2 });
assert.equal((await call("S0", "/game/state", { code: c2 })).phase, "reveal");
// Spare places run out: the last swap is refused
await call("T", "/game/next", { code: c2 });
await call("T", "/game/swap", { code: c2 }); await call("T", "/game/swap", { code: c2 });
assert.equal((await call("T", "/game/swap", { code: c2 })).error, "no_spare");
await call("T", "/game/end", { code: c2 });
st = await call("S1", "/game/state", { code: c2 });
assert.equal(st.phase, "done"); assert.deepEqual(st.top, [], "no board: pupils don't see others' scores");

console.log("Pin Point tests passed");
