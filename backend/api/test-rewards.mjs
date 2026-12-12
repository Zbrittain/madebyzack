// Local test: node backend/api/test-rewards.mjs  (no AWS needed)
import assert from "node:assert/strict";
import crypto from "node:crypto";
process.env.GOOGLE_CLIENT_ID = "g-client";
process.env.TEACHER_EMAILS = "teach@school.org";
const api = await import("./index.mjs");
const R = await import("./rewards.mjs");

// ---- rules on their own ----
const day = (s) => Date.parse(s + "T10:00:00Z");
let rec = {};
assert.equal(R.touchDay(rec, day("2026-01-05")), 5); assert.equal(rec.streak, 1);
R.touchDay(rec, day("2026-01-06")); assert.equal(R.touchDay(rec, day("2026-01-07")), 20); assert.equal(rec.streak, 3);
assert.equal(R.touchDay(rec, day("2026-01-07")), 0);            // same day again: nothing
R.touchDay(rec, day("2026-01-20")); assert.equal(rec.streak, 1); assert.equal(rec.reboot, 1);
assert.equal(R.award(rec, { kind: "page", ref: "1.1.1" }), 10);
assert.equal(R.award(rec, { kind: "page", ref: "1.1.1" }), 0);  // once per page
assert.throws(() => R.award(rec, { kind: "page", ref: "9.9.9" }));
let exam = 0; for (let i = 0; i < 30; i++) exam += R.award(rec, { kind: "exam", ref: "1.1.1#" + i }, day("2026-01-20"));
assert.equal(exam, 0);                                           // mark schemes count for the badge but give no XP
let game = 0; for (let i = 0; i < 5; i++) game += R.award(rec, { kind: "game", right: 12, total: 12, win: true }, day("2026-01-20"));
assert.equal(game, 0); assert.equal(rec.perfect, 1);           // game coins now come from the end-of-game prize assert.equal(rec.teamwin, 1);
R.award(rec, { kind: "secret", ref: "404" });
assert.equal(R.gamePrize(rec, { code: "999999", mode: "bughunt", share: 1, of: 4 }, day("2026-01-20")).coins, 100);
const fresh = R.checkBadges(rec);
for (const b of ["bit", "nibble", "reboot", "hello", "exam", "squash", "zero", "team", "404"]) assert.ok(fresh.includes(b), b);
assert.ok(!fresh.includes("cpu") && !fresh.includes("star"));
assert.ok(R.owns(rec, "pet", "bug"));                            // Zero Bugs unlocks the Bug pet
assert.ok(!R.owns(rec, "top", "circuit"));                       // needs the Byte badge
assert.throws(() => R.cleanLook(rec, { top: "circuit" }), /not_owned/);
assert.equal(R.cleanLook(rec, { hair: "braids", topC: 3, feat: ["aid", "aid", "x"] }).feat.join(), "aid");
assert.throws(() => R.cleanLook(rec, { topC: 99 }));
// look version 2: free inclusive choices, teacher outfits for teachers, shop items must be owned
const v2 = R.cleanLook(rec, { v: 2, s: 10, hair: "locs", cover: "longhijab", cc: 3, ears: "cochlear", move: "wheelchair", health: ["cgm", "cgm", "nope"], marks: ["vitiligo"], top: "abaya", tc: 11, legs: "longskirt", feet: "flats", eyes: "lashes" });
assert.equal(v2.v, 2); assert.equal(v2.health.join(), "cgm"); assert.equal(v2.hat, "none"); assert.equal(v2.brow, "soft"); assert.equal(v2.cover, "longhijab");
assert.throws(() => R.cleanLook(rec, { v: 2, top: "suit" }), /not_owned/);
assert.equal(R.cleanLook({ role: "teacher" }, { v: 2, top: "suit" }).top, "suit");
assert.throws(() => R.cleanLook(rec, { v: 2, top: "x:circuit" }), /not_owned/);
assert.equal(R.cleanLook(rec, { v: 2, top: "x:blazer" }).top, "x:blazer");
assert.throws(() => R.cleanLook(rec, { v: 2, hat: "wizard" }), /not_owned/);
assert.throws(() => R.cleanLook(rec, { v: 2, hat: "hijab" }));
assert.throws(() => R.cleanLook(rec, { v: 2, s: 11 }));
assert.throws(() => R.cleanLook(rec, { v: 2, hair: "mohawk" }));
assert.throws(() => R.cleanLook(rec, { v: 2, marks: "freckles" }));
const moved = R.cleanLook(rec, { hair: "hijab" }); assert.equal(moved.hair, "short"); assert.equal(moved.hat, "hijab");
assert.throws(() => R.buy(rec, "hat", "crown"), /not_enough_xp/);
R.buy(rec, "hat", "cap"); assert.ok(R.owns(rec, "hat", "cap")); assert.equal(rec.spent, 60);

// ---- through the API ----
const { publicKey, privateKey } = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 });
const jwk = { ...publicKey.export({ format: "jwk" }), kid: "k1", alg: "RS256", use: "sig" };
const sign = (claims) => {
  const h = Buffer.from(JSON.stringify({ alg: "RS256", kid: "k1", typ: "JWT" })).toString("base64url");
  const p = Buffer.from(JSON.stringify(claims)).toString("base64url");
  return `${h}.${p}.` + crypto.sign("RSA-SHA256", Buffer.from(`${h}.${p}`), privateKey).toString("base64url");
};
const t = Math.floor(Date.now() / 1000);
const store = new Map();
const handler = api.makeHandler({
  keys: async () => api.deriveKeys("test-secret"),
  fetchJson: async () => ({ keys: [jwk] }),
  db: { get: async (u) => store.get(u) && structuredClone(store.get(u)), put: async (i) => store.set(i.uid, structuredClone(i)), remove: async (u) => store.delete(u),
        findByNick: async (n) => [...store.values()].filter((i) => i.nick === n).map((i) => structuredClone(i)) },
});
const call = async (method, path, body, token) => {
  const r = await handler({ requestContext: { http: { method } }, rawPath: path, body: body && JSON.stringify(body), headers: token ? { authorization: "Bearer " + token } : {} });
  return { status: r.statusCode, ...JSON.parse(r.body) };
};
const login = (sub, extra = {}) => call("POST", "/login", { provider: "google", nonce: "n1", id_token: sign({ iss: "https://accounts.google.com", aud: "g-client", sub, exp: t + 600, iat: t, nonce: "n1", ...extra }), ...extra.body });

let r = await login("student1");
assert.equal(r.status, 200); assert.ok(r.badges.includes("hello")); assert.equal(r.user.xp, 5);
const stu = r.token, stuNick = r.user.nick;
r = await call("POST", "/xp", { kind: "page", ref: "1.1.1" }, stu);
assert.equal(r.gained, 10); assert.equal(r.user.xp, 15); assert.deepEqual(r.user.progress.pages, ["1.1.1"]);
r = await call("POST", "/xp", { kind: "nope" }, stu); assert.equal(r.status, 400);
r = await call("POST", "/look", { look: { hair: "bun", topC: 2 } }, stu);
assert.equal(r.status, 200); assert.equal(r.user.look.hair, "bun"); assert.ok(r.badges.includes("rgb"));
r = await call("POST", "/look", { look: { hat: "crown" } }, stu); assert.equal(r.status, 403);
r = await call("POST", "/buy", { key: "hat", id: "cap" }, stu); assert.equal(r.status, 403);   // only 15 XP
r = await call("POST", "/pin", { badge: "hello" }, stu); assert.equal(r.user.pin, "hello");
r = await call("POST", "/pin", { badge: "gb" }, stu); assert.equal(r.status, 400);
r = await call("POST", "/xp", { kind: "page", ref: "1.1.1" }); assert.equal(r.status, 401);

// Teacher gives a badge by nickname; the student opens it
r = await call("POST", "/gift", { nick: stuNick, badge: "star" }, stu); assert.equal(r.status, 403);   // students can't
r = await login("teacher1", { email: "teach@school.org", email_verified: true, body: { teacher: true } });
const tch = r.token;
r = await call("POST", "/look", { look: { top: "boss", bottom: "boss", shoes: "gold", hat: "boss", pet: "goose" } }, tch); assert.equal(r.status, 200);   // the teacher outfit
assert.equal((await call("POST", "/look", { look: { top: "boss" } }, stu)).status, 403);   // students can't wear it
r = await call("GET", "/me", null, tch);
assert.ok(r.user.coins >= R.TEACHER_XP); assert.ok(r.user.badges.includes("gb"));   // teachers get near-unlimited XP
r = await call("POST", "/buy", { key: "pet", id: "hamster" }, tch); assert.equal(r.status, 200); assert.ok(r.user.coins >= R.TEACHER_XP - 2200);
r = await call("POST", "/gift", { nick: "Nobody Here 10", badge: "star" }, tch); assert.equal(r.status, 404);
r = await call("POST", "/gift", { nick: stuNick, badge: "gb" }, tch); assert.equal(r.status, 400);
r = await call("POST", "/gift", { nick: "  " + stuNick + " ", badge: "star" }, tch); assert.equal(r.given, true);
r = await call("GET", "/me", null, stu); assert.deepEqual(r.user.gifts, ["star"]);
r = await call("POST", "/gifts/open", {}, stu);
assert.deepEqual(r.opened, ["star"]); assert.ok(r.user.badges.includes("star")); assert.equal(r.user.xp, 40); assert.deepEqual(r.user.gifts, []);
// Nothing personal is stored
const saved = [...store.values()].find((i) => i.nick === stuNick);
assert.ok(!JSON.stringify(saved).includes("student1"));
console.log("All rewards tests passed");

// Code Bot stars: Brittcoins only for new stars, best stars kept
{
  const r = {};
  assert.equal(R.award(r, { kind: "code", ref: "b1", stars: 2 }), 6);
  assert.equal(R.award(r, { kind: "code", ref: "b1", stars: 1 }), 0);
  assert.equal(R.award(r, { kind: "code", ref: "b1", stars: 3 }), 3);
  assert.equal(r.code.b1, 3);
  assert.throws(() => R.award(r, { kind: "code", ref: "x", stars: 3 }));
  assert.deepEqual(R.profile(r).progress.code, { b1: 3 });
  console.log("Code Bot stars OK");
}

// Game prizes, the Brittcoin log and the teacher summary
{
  assert.equal(R.prizeFor(1, 10, false), 100); assert.equal(R.prizeFor(0, 10, false), 10);   // share of the best score
  assert.equal(R.prizeFor(0.5, 3, false), 55); assert.equal(R.prizeFor(0.1, 9, false), 20);
  assert.equal(R.prizeFor(0, 6, true), 100);                     // winning team
  assert.equal(R.prizeFor(1, 1, false), 10); assert.equal(R.prizeFor(1, 1, true), 10);   // on your own
  { const q = { role: "student" }, d0 = day("2026-03-03");        // personal best bonus: +10 when you beat your own best
    assert.equal(R.gamePrize(q, { code: "900001", mode: "fish", of: 4, share: 0.5, score: 40 }, d0).coins, 55);
    const b = R.gamePrize(q, { code: "900002", mode: "fish", of: 4, share: 0.5, score: 60 }, d0); assert.equal(b.coins, 65); assert.equal(b.pb, true);
    assert.equal(R.gamePrize(q, { code: "900003", mode: "fish", of: 4, share: 0.5, score: 50 }, d0).coins, 55); }
  const r = { role: "student" }, d = day("2026-02-02");
  assert.equal(R.gamePrize(r, { code: "111111", mode: "fort", share: 1, of: 5, won: false }, d).coins, 100);
  assert.equal(R.gamePrize(r, { code: "111111", mode: "fort", share: 1, of: 5, won: false }, d), null);   // once per game
  R.gamePrize(r, { code: "222222", mode: "paint", share: 1, of: 5, won: true }, d);
  R.gamePrize(r, { code: "333333", mode: "draw", share: 1, of: 5 }, d);
  const capped = R.gamePrize(r, { code: "444444", mode: "draw", share: 1, of: 5 }, d);
  assert.equal(capped.coins, 0); assert.equal(capped.capped, true);   // 300 a day
  assert.equal(R.gamePrize(r, { code: "555555", mode: "draw", share: 1, of: 5 }, day("2026-02-03")).coins, 100);   // new day
  assert.equal(r.earned["prize:fort"], 100); assert.equal(r.earned["prize:draw"], 200); assert.equal(r.earned.daily, 10);
  assert.equal(r.xp, 410);
  r.badges = {}; R.buy(r, "hat", "cap");
  assert.equal(r.spentOn.hat, 60); assert.deepEqual(r.log.at(-1).slice(1), ["buy:hat", -60, "cap"]);
  for (let i = 0; i < 60; i++) R.credit(r, "page", 1, d);
  assert.equal(r.log.length, R.LOG_KEEP);
  const t = { role: "teacher" }; R.credit(t, "page", 10); assert.equal(t.xp, 10); assert.ok(!t.log);   // teachers stay out of the log
  const sum = R.coinSummary([r, t, { xp: 40 }]);
  assert.equal(sum.students, 2); assert.equal(sum.earned["prize:draw"], 200); assert.equal(sum.spentOn.hat, 60); assert.equal(sum.before, 40);
  console.log("Game prizes and Brittcoin log OK");
}
