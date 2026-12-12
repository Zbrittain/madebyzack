// Local test: node backend/api/test-classes.mjs  (teacher sign-up + classes, no AWS needed)
import assert from "node:assert/strict";
import crypto from "node:crypto";
process.env.GOOGLE_CLIENT_ID = "g-client";
process.env.TEACHER_EMAILS = "zack@school.org";
const api = await import("./index.mjs");
const { publicKey, privateKey } = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 });
const jwk = { ...publicKey.export({ format: "jwk" }), kid: "k1", alg: "RS256", use: "sig" };
const sign = (c) => { const h = Buffer.from(JSON.stringify({ alg: "RS256", kid: "k1" })).toString("base64url"), p = Buffer.from(JSON.stringify(c)).toString("base64url");
  return `${h}.${p}.` + crypto.sign("RSA-SHA256", Buffer.from(`${h}.${p}`), privateKey).toString("base64url"); };
const t = Math.floor(Date.now() / 1000);
const store = new Map(), cls = new Map();
const handler = api.makeHandler({
  keys: async () => api.deriveKeys("s"), fetchJson: async () => ({ keys: [jwk] }),
  db: { get: async (u) => store.get(u) && structuredClone(store.get(u)), put: async (i) => store.set(i.uid, structuredClone(i)), remove: async (u) => store.delete(u),
    signups: async () => [...store.values()].filter((x) => x.temail) },
  classes: { get: async (c) => cls.get(c) && structuredClone(cls.get(c)), put: async (i) => cls.set(i.sk, structuredClone(i)), remove: async (c) => cls.delete(c) },
});
const call = async (method, path, body, tok) => { const r = await handler({ requestContext: { http: { method } }, rawPath: path, body: body && JSON.stringify(body), headers: tok ? { authorization: "Bearer " + tok } : {} });
  return { status: r.statusCode, ...JSON.parse(r.body) }; };
const login = (sub, extra = {}, email) => call("POST", "/login", { provider: "google", nonce: "n", ...extra,
  id_token: sign({ iss: "https://accounts.google.com", aud: "g-client", sub, exp: t + 600, iat: t, nonce: "n", ...(email ? { email, email_verified: true } : {}) }) });

// A teacher not on the list: refused without sign-up, pending with it
let r = await login("t2", { teacher: true }, "sam@oak.org"); assert.equal(r.error, "not_teacher");
r = await login("t2", { teacher: true, signup: true }, "sam@oak.org"); assert.equal(r.user.role, "pending");
const sam = r.token;
r = await call("POST", "/classes/new", { name: "8x" }, sam); assert.equal(r.status, 403);
r = await call("POST", "/teacher/details", { name: "Sam <b>Taylor</b>", school: "Oak Academy", town: "Leeds", ks: ["KS3", "KS9"] }, sam);
assert.deepEqual(r.user.tinfo, { name: "Sam bTaylor/b", school: "Oak Academy", town: "Leeds", ks: ["KS3"] });
r = await call("POST", "/teacher/details", { name: "" , school: "x"}, sam); assert.equal(r.status, 400);
// pending can sign in again with the teacher sign-in (no signup flag)
r = await login("t2", { teacher: true }, "sam@oak.org"); assert.equal(r.user.role, "pending");
// Zack approves
r = await login("z", { teacher: true }, "zack@school.org"); const zack = r.token; assert.equal(r.user.admin, true);
r = await call("GET", "/admin/signups", null, sam); assert.equal(r.status, 403);
r = await call("GET", "/admin/signups", null, zack); assert.equal(r.signups.length, 1); assert.equal(r.signups[0].email, "sam@oak.org"); assert.equal(r.signups[0].school, "Oak Academy");
r = await call("POST", "/admin/signups", { uid: r.signups[0].uid, ok: true }, zack); assert.ok(r.signups[0].approved);
r = await login("t2", { teacher: true }, "sam@oak.org"); assert.equal(r.user.role, "teacher");
// Classes
r = await call("POST", "/classes/new", { name: "8x/Cp1" }, sam); const code = r.class.code; assert.match(code, /^[A-Z0-9]{6}$/);
r = await login("p1"); const p1 = r.token, p1nick = r.user.nick;
r = await call("POST", "/classes/join", { code: "zzzzzz" }, p1); assert.equal(r.status, 404);
r = await call("POST", "/classes/join", { code: code.toLowerCase().slice(0, 3) + " " + code.slice(3) }, p1); assert.equal(r.joined.name, "8x/Cp1");
r = await call("POST", "/classes/join", { code }, p1); // twice is fine
r = await call("POST", "/classes/join", { code }, zack); assert.equal(r.status, 403);   // teachers don't join
r = await call("GET", "/classes", null, p1); assert.equal(r.joined[0].code, code);
r = await call("GET", "/classes", null, sam); assert.equal(r.classes[0].pupils.length, 1); const pup = r.classes[0].pupils[0];
assert.equal(pup.nick, p1nick); assert.ok("coins" in pup && "progress" in pup); assert.ok(!("temail" in pup));
r = await call("GET", "/classes", null, zack); assert.equal(r.classes.length, 0);   // other teachers can't see it
r = await call("POST", "/classes/remove", { code, pid: pup.pid }, zack); assert.equal(r.status, 404);
r = await call("POST", "/classes/rename", { code, name: "8X" }, sam); assert.equal(r.name, "8X");
// Homework + shared teachers (2026-12-12)
r = await call("POST", "/classes/hw/add", { code, t: "Network quiz", u: "/play/", due: "2026-12-20" }, sam); const hid = r.hw.id; assert.ok(hid);
r = await call("POST", "/classes/hw/add", { code, t: "Bad", u: "javascript:x", due: "2026-12-20" }, sam); assert.equal(r.hw.u, "");
r = await call("POST", "/classes/hw/add", { code, t: "x", due: "soon" }, sam); assert.equal(r.status, 400);
r = await call("POST", "/classes/hw/add", { code, t: "x", due: "2026-12-20" }, zack); assert.equal(r.status, 404);
r = await call("GET", "/classes", null, p1); assert.equal(r.joined[0].hw.length, 2); assert.equal(r.joined[0].hw[0].done, false);
r = await call("POST", "/classes/hw/done", { code, id: hid, done: true }, p1); assert.equal(r.hw[0].done, true);
// Lesson is live (2026-12-12)
r = await call("POST", "/classes/live", { code, game: "123456", t: "Bug Hunt" }, sam); assert.equal(r.live.g, "123456");
r = await call("POST", "/classes/live", { code, game: "123456" }, zack); assert.equal(r.status, 404);
r = await call("GET", "/classes", null, p1); assert.equal(r.joined[0].live.t, "Bug Hunt");
r = await call("POST", "/classes/live", { code, game: "", only: "999999" }, sam); assert.equal(r.live.g, "123456");   // a different game ending leaves it
r = await call("POST", "/classes/live", { code, game: "", only: "123456" }, sam); assert.equal(r.live, null);
r = await call("GET", "/classes", null, p1); assert.equal(r.joined[0].live, undefined);
r = await call("GET", "/classes", null, sam); assert.equal(r.classes[0].hw[0].d.length, 1); assert.equal(r.classes[0].own, true);
r = await call("POST", "/classes/cojoin", { code, key: "nope" }, zack); assert.equal(r.status, 404);
r = await call("POST", "/classes/invite", { code }, sam); const key = r.key; assert.ok(key);
r = await call("POST", "/classes/cojoin", { code, key }, zack); assert.equal(r.joined.code, code);
r = await call("GET", "/classes", null, zack); assert.equal(r.classes[0].own, false); assert.equal(r.classes[0].teachers.length, 2); assert.equal(r.classes[0].pupils.length, 1);
r = await call("POST", "/classes/hw/del", { code, id: hid }, zack); assert.equal(r.deleted, hid);
r = await call("POST", "/classes/delete", { code }, zack); assert.equal(r.status, 403);
r = await call("POST", "/classes/rename", { code, name: "nope" }, zack); assert.equal(r.status, 403);
r = await call("POST", "/classes/unshare", { code }, zack); assert.equal(r.removed.length > 0, true);
r = await call("GET", "/classes", null, zack); assert.equal(r.classes.length, 0);
r = await call("POST", "/classes/remove", { code, pid: pup.pid }, sam);
r = await call("GET", "/classes", null, p1); assert.equal(r.joined.length, 0);
await call("POST", "/classes/join", { code }, p1);
// Pupil deletes their account: gone from the class
await call("DELETE", "/me", null, p1);
r = await call("GET", "/classes", null, sam); assert.equal(r.classes[0].pupils.length, 0);
// Teacher deletes the class
r = await login("p2"); const p2 = r.token; await call("POST", "/classes/join", { code }, p2);
r = await call("POST", "/classes/delete", { code }, sam); assert.equal(r.deleted, code); assert.equal(cls.size, 0);
r = await call("GET", "/classes", null, p2); assert.equal(r.joined.length, 0);
// Decline deletes the sign-up
r = await login("t3", { teacher: true, signup: true }, "x@y.org");
r = await call("GET", "/admin/signups", null, zack); const x = r.signups.find((s) => s.email === "x@y.org");
r = await call("POST", "/admin/signups", { uid: x.uid, ok: false }, zack); assert.ok(!r.signups.find((s) => s.email === "x@y.org"));
// Lesson notes on the timetable
r = await call("POST", "/timetable", { notes: [{ g: "10/Cs1", dt: "2026-12-10", p: "2", n: "Didn't finish <task> 2", ok: true }] }, zack);
assert.deepEqual(r.timetable.notes, [{ g: "10/Cs1", dt: "2026-12-10", p: "2", n: "Didn't finish task 2", ok: 1 }]);
r = await call("POST", "/timetable", { notes: [{ g: "x", dt: "bad" }] }, zack); assert.equal(r.status, 400);
r = await call("POST", "/timetable", { drops: [{ dt: "2026-12-18", p: "4" }] }, zack); assert.deepEqual(r.timetable.drops, [{ dt: "2026-12-18", p: "4" }]); assert.equal(r.timetable.notes.length, 1);
r = await call("POST", "/timetable", { cset: [{ g: "10/Cs1", c: 3, ch: "s", tm: 1, pc: "t", x: 9 }, { g: "8a", c: 99 }] }, zack); assert.deepEqual(r.timetable.cset, [{ g: "10/Cs1", c: 3, ch: "s", tm: 1, pc: "t" }, { g: "8a" }]); assert.equal(r.timetable.drops.length, 1);
console.log("classes + teacher sign-up: all ok");
