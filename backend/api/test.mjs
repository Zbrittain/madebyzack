// Local test: node backend/api/test.mjs  (no AWS needed)
import assert from "node:assert/strict";
import crypto from "node:crypto";
process.env.GOOGLE_CLIENT_ID = "g-client";
process.env.MICROSOFT_CLIENT_ID = "ms-client";
process.env.TEACHER_EMAILS = "Zack@School.org, other@school.org";
const api = await import("./index.mjs");

const { publicKey, privateKey } = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 });
const jwk = { ...publicKey.export({ format: "jwk" }), kid: "k1", alg: "RS256", use: "sig" };
const sign = (claims, kid = "k1", key = privateKey) => {
  const h = Buffer.from(JSON.stringify({ alg: "RS256", kid, typ: "JWT" })).toString("base64url");
  const p = Buffer.from(JSON.stringify(claims)).toString("base64url");
  return `${h}.${p}.` + crypto.sign("RSA-SHA256", Buffer.from(`${h}.${p}`), key).toString("base64url");
};
const t = Math.floor(Date.now() / 1000);
const store = new Map();
const handler = api.makeHandler({
  keys: async () => api.deriveKeys("test-secret"),
  fetchJson: async () => ({ keys: [jwk] }),
  db: { get: async (u) => store.get(u) && { ...store.get(u) }, put: async (i) => store.set(i.uid, { ...i }), remove: async (u) => store.delete(u) },
});
const call = async (method, path, body, token) => {
  const r = await handler({ requestContext: { http: { method } }, rawPath: path, body: body && JSON.stringify(body), headers: token ? { authorization: "Bearer " + token } : {} });
  return { status: r.statusCode, ...JSON.parse(r.body) };
};
const google = (extra = {}) => sign({ iss: "https://accounts.google.com", aud: "g-client", sub: "1234567890", exp: t + 600, iat: t, nonce: "n1", email: "kid@school.org", name: "A Student", ...extra });

// Sign in with Google
let r = await call("POST", "/login", { provider: "google", id_token: google(), nonce: "n1" });
assert.equal(r.status, 200); assert.ok(r.token); assert.ok(r.isNew); assert.match(r.user.nick, /^\w+ \w+ \d\d$/);
const tok = r.token, nick = r.user.nick;
// Only the scrambled id, nickname and expiry are stored; no email, name or Google number
assert.equal(store.size, 1);
const [item] = store.values();
assert.deepEqual(Object.keys(item).sort(), ["badges", "day", "earned", "expires", "log", "nick", "streak", "uid", "xp"]);   // day + streak + badges + Brittcoin log: see rewards.mjs
assert.ok(!JSON.stringify(item).includes("1234567890") && !JSON.stringify(item).includes("kid@school"));
// Same account again: same record, not new
r = await call("POST", "/login", { provider: "google", id_token: google(), nonce: "n1" });
assert.equal(r.isNew, false); assert.equal(r.user.nick, nick); assert.equal(store.size, 1);
// Microsoft
const tid = "9188040d-6c67-4c5b-b112-36a304b66dad";
r = await call("POST", "/login", { provider: "microsoft", nonce: "n2", id_token: sign({ iss: `https://login.microsoftonline.com/${tid}/v2.0`, tid, aud: "ms-client", sub: "abc", exp: t + 600, iat: t, nonce: "n2" }) });
assert.equal(r.status, 200); assert.equal(store.size, 2);
// Rejections
const bad = async (body, code) => { const x = await call("POST", "/login", body); assert.equal(x.status >= 400, true, JSON.stringify(x)); if (code) assert.equal(x.error, code); };
await bad({ provider: "google", id_token: google({ aud: "someone-else" }), nonce: "n1" });
await bad({ provider: "google", id_token: google({ iss: "https://evil.example" }), nonce: "n1" });
await bad({ provider: "google", id_token: google({ exp: t - 3600 }), nonce: "n1" }, "expired");
await bad({ provider: "google", id_token: google(), nonce: "wrong" });
await bad({ provider: "google", id_token: google().slice(0, -4) + "AAAA", nonce: "n1" });
const other = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 }).privateKey;
await bad({ provider: "google", id_token: sign({ iss: "accounts.google.com", aud: "g-client", sub: "x", exp: t + 600, nonce: "n1" }, "k1", other), nonce: "n1" });
await bad({ provider: "microsoft", nonce: "n2", id_token: sign({ iss: "https://login.microsoftonline.com/other/v2.0", tid, aud: "ms-client", sub: "abc", exp: t + 600, nonce: "n2" }) });
await bad({ provider: "facebook", id_token: google(), nonce: "n1" }, "unknown_provider");
// Session use
r = await call("GET", "/me", null, tok); assert.equal(r.user.nick, nick);
r = await call("GET", "/me", null, tok.slice(0, -3) + "abc"); assert.equal(r.status, 401);
r = await call("GET", "/me"); assert.equal(r.status, 401);
r = await call("POST", "/nickname", null, tok); assert.equal(r.status, 200); assert.match(r.user.nick, /^\w+ \w+ \d\d$/);
assert.equal(r.user.role, "student");
// Teacher sign-in: email checked against the list, never stored
r = await call("POST", "/login", { provider: "google", teacher: true, nonce: "n1", id_token: google({ email: "kid@school.org", email_verified: true }) });
assert.equal(r.status, 403); assert.equal(r.error, "not_teacher");
r = await call("POST", "/login", { provider: "google", teacher: true, nonce: "n1", id_token: google({ email: "zack@school.org", email_verified: false }) });
assert.equal(r.status, 403);
r = await call("POST", "/login", { provider: "google", teacher: true, nonce: "n1", id_token: google({ email: "zack@school.org", email_verified: true }) });
assert.equal(r.user.role, "teacher");
assert.ok(![...store.values()].some((i) => JSON.stringify(i).includes("@")));
const ttok = r.token;
r = await call("GET", "/me", null, ttok); assert.equal(r.user.role, "teacher");
// Teachers can type their own name for games; students can't
r = await call("POST", "/nickname", { name: "  Mr   Brittain " }, ttok); assert.equal(r.user.nick, "Mr Brittain");
r = await call("POST", "/nickname", { name: "<b>" }, ttok); assert.equal(r.status, 400);
r = await call("POST", "/login", { provider: "google", nonce: "n1", id_token: google({ sub: "pupil2" }) });
const ptok = r.token;
r = await call("POST", "/nickname", { name: "Mr Smith" }, ptok); assert.equal(r.status, 403);
await call("DELETE", "/me", null, ptok);
r = await call("DELETE", "/me", null, tok); assert.equal(r.deleted, true); assert.equal(store.size, 1);
r = await call("GET", "/me", null, tok); assert.equal(r.status, 401);
// The code editor's saved work
{
  const lr = await call("POST", "/login", { provider: "google", id_token: google({ sub: "coder1" }), nonce: "n1" });
  let c = await call("GET", "/code", null, lr.token); assert.equal(c.code, null);
  c = await call("POST", "/code", { py: "print(1)", html: "<p>hi</p>" }, lr.token); assert.equal(c.saved, true);
  // Type Trek progress
  let ty = await call("GET", "/typing", null, lr.token); assert.equal(ty.typing, null);
  ty = await call("POST", "/typing", { typing: { v: 1, les: { h1: 3 } } }, lr.token); assert.equal(ty.saved, true);
  ty = await call("GET", "/typing", null, lr.token); assert.equal(ty.typing.les.h1, 3);
  ty = await call("POST", "/typing", { typing: "nope" }, lr.token); assert.equal(ty.error, "bad_request");
  ty = await call("POST", "/typing", { typing: { big: "x".repeat(50000) } }, lr.token); assert.equal(ty.error, "too_big");
  c = await call("POST", "/code", { css: "p{}" }, lr.token);
  c = await call("GET", "/code", null, lr.token); assert.equal(c.code.py, "print(1)"); assert.equal(c.code.css, "p{}");
  c = await call("POST", "/code", { py: "x".repeat(30001) }, lr.token); assert.equal(c.status, 413);
  c = await call("GET", "/code"); assert.equal(c.status, 401);
  c = await call("POST", "/xp", { kind: "code", ref: "b1", stars: 2 }, lr.token); assert.deepEqual(c.user.progress.code, { b1: 2 });   // editor work and Code Bot stars kept apart
}
// Teacher lessons (/teach/)
{
  const tl = await call("POST", "/login", { provider: "google", teacher: true, nonce: "n1", id_token: google({ sub: "teach1", email: "zack@school.org", email_verified: true }) });
  let l = await call("GET", "/lessons", null, tl.token); assert.equal(l.lessons, null);
  l = await call("POST", "/lessons", { list: [{ id: "a1", t: "Year 10 <b>CPU</b>", top: "1.1", s: ["a:exam-skills:1", "q:1.1.1:3", { h: "Plenary", p: "Talk to a partner" }], at: 5 }] }, tl.token); assert.equal(l.saved, true);
  l = await call("GET", "/lessons", null, tl.token); assert.equal(l.lessons.list[0].t, "Year 10 bCPU/b"); assert.equal(l.lessons.list[0].s.length, 3);
  l = await call("POST", "/lessons", { list: [{ id: "x", s: ["<script>"] }] }, tl.token); assert.equal(l.status, 400);
  const pl = await call("POST", "/login", { provider: "google", id_token: google({ sub: "pupil9" }), nonce: "n1" });
  l = await call("GET", "/lessons", null, pl.token); assert.equal(l.status, 403);
}
// Private timetable (/my-day/): every teacher has their own (2026-12-10), pupils and parents can't
{
  const ow = await call("POST", "/login", { provider: "google", teacher: true, nonce: "n1", id_token: google({ sub: "teach1", email: "zack@school.org", email_verified: true }) });
  assert.equal(ow.user.owner, true);
  let x = await call("GET", "/timetable", null, ow.token); assert.equal(x.timetable, null);
  x = await call("POST", "/timetable", { rows: [{ d: 2, p: "4", s: "11:35", e: "12:25", g: "11a/Cp1", r: "G031" }, { d: 0, p: "Form AM", s: "8:25", e: "08:45", g: "<b>9B2", r: "" }] }, ow.token);
  assert.equal(x.saved, true); assert.equal(x.timetable.rows[1].s, "08:25"); assert.equal(x.timetable.rows[1].g, "b9B2");
  x = await call("GET", "/timetable", null, ow.token); assert.equal(x.timetable.rows.length, 2);
  x = await call("POST", "/timetable", { rows: [{ d: 7, s: "1", e: "2" }] }, ow.token); assert.equal(x.status, 400);
  x = await call("POST", "/timetable", { meetings: [{ id: "m1", t: "Dept meeting", w: 1, s: "15:15", e: "16:15", r: "G031" }, { id: "m2", t: "Parents", dt: "2026-12-14", s: "07:45", e: "08:10" }] }, ow.token);
  assert.equal(x.timetable.rows.length, 2); assert.equal(x.timetable.meetings[1].dt, "2026-12-14"); assert.equal(x.timetable.meetings[0].w, 1);
  x = await call("POST", "/timetable", { meetings: [{ t: "x", s: "09:00", e: "10:00" }] }, ow.token); assert.equal(x.status, 400);
  x = await call("POST", "/timetable", { covers: [{ dt: "2026-12-10", p: "3", g: "8x/Ma1", r: "S12" }], days: [{ id: "h1", from: "2026-12-21", to: "2027-01-01", k: "hol", t: "Christmas" }] }, ow.token);
  assert.equal(x.timetable.covers[0].g, "8x/Ma1"); assert.equal(x.timetable.days[0].k, "hol"); assert.equal(x.timetable.meetings.length, 2);
  x = await call("POST", "/timetable", { days: [{ from: "2026-12-21", to: "2026-12-01" }] }, ow.token); assert.equal(x.status, 400);
  x = await call("POST", "/timetable", { sow: [{ y: 9, u: "3", un: "Blender Animation", l: "1", n: "Move" }], plan: [{ g: "9a/Cp3", i: 3, wk: "2026-12-07" }] }, ow.token);
  assert.equal(x.timetable.sow[0].y, 9); assert.equal(x.timetable.plan[0].i, 3); assert.equal(x.timetable.days.length, 1);
  const ot = await call("POST", "/login", { provider: "google", teacher: true, nonce: "n1", id_token: google({ sub: "teach2", email: "other@school.org", email_verified: true }) });
  assert.equal(ot.user.owner, undefined);
  x = await call("GET", "/timetable", null, ot.token); assert.equal(x.timetable, null);   // their own, empty, not Zack's
  x = await call("POST", "/timetable", { res: [{ w: "c|9a/Cp3|2026-12-14|3", k: "lesson", t: "Binary <b>", u: "built:1.2.4" }, { w: "s|9|3|1", k: "link", t: "My slides", u: "https://onedrive.live.com/x?a=1" }, { w: "c|9a/Cp3|2026-12-14|3", k: "topic", t: "CPU", u: "/gcse/x/1.1.1/" }] }, ot.token);
  assert.equal(x.saved, true); assert.equal(x.timetable.res.length, 3); assert.equal(x.timetable.res[0].t, "Binary b");
  for (const bad of [{ w: "x|1", u: "/a/" }, { w: "s|9|3|1", u: "javascript:alert(1)" }, { w: "s|9|3|1", u: "//evil.com" }, { w: "s|9|3|1", u: "http://x.com" }])
    { x = await call("POST", "/timetable", { res: [bad] }, ot.token); assert.equal(x.status, 400); }
  x = await call("GET", "/timetable", null, ow.token); assert.equal(x.timetable.res.length, 0); assert.equal(x.timetable.rows.length, 2);
  const pu = await call("POST", "/login", { provider: "google", id_token: google({ sub: "pupil8" }), nonce: "n1" });
  x = await call("GET", "/timetable", null, pu.token); assert.equal(x.status, 403);
  assert.equal(ow.user.admin, true); assert.equal(ot.user.admin, undefined);
  // Site-wide character style: anyone reads it, only an admin changes it
  x = await call("GET", "/site"); assert.equal(x.avatar, "A");
  x = await call("POST", "/admin/site", { avatar: "B" }, ot.token); assert.equal(x.status, 403);
  x = await call("POST", "/admin/site", { avatar: "B" }); assert.equal(x.status, 401);
  x = await call("POST", "/admin/site", { avatar: "B" }, ow.token); assert.equal(x.avatar, "B");
  x = await call("GET", "/site"); assert.equal(x.avatar, "B");
  x = await call("POST", "/admin/site", { avatar: "<b>" }, ow.token); assert.equal(x.avatar, "A");
  // ADMIN_EMAILS set: only those are admins; an admin email can sign in even if not on the teacher list
  process.env.ADMIN_EMAILS = "head@school.org";
  const hd = await call("POST", "/login", { provider: "google", teacher: true, nonce: "n1", id_token: google({ sub: "head1", email: "head@school.org", email_verified: true }) });
  assert.equal(hd.user.role, "teacher"); assert.equal(hd.user.admin, true);
  x = await call("GET", "/timetable", null, hd.token); assert.equal(x.timetable, null);
  const z2 = await call("POST", "/login", { provider: "google", teacher: true, nonce: "n1", id_token: google({ sub: "teach1", email: "zack@school.org", email_verified: true }) });
  assert.equal(z2.user.admin, undefined);
  x = await call("GET", "/timetable", null, z2.token); assert.equal(x.timetable.rows.length, 2);   // not admin any more, still a teacher
  delete process.env.ADMIN_EMAILS;
  // Parents: role only, no features yet; a teacher stays a teacher
  const pa = await call("POST", "/login", { provider: "google", parent: true, nonce: "n1", id_token: google({ sub: "mum1" }) });
  assert.equal(pa.user.role, "parent");
  x = await call("GET", "/timetable", null, pa.token); assert.equal(x.status, 403);
  x = await call("GET", "/lessons", null, pa.token); assert.equal(x.status, 403);
  const tp = await call("POST", "/login", { provider: "google", parent: true, nonce: "n1", id_token: google({ sub: "teach2" }) });
  assert.equal(tp.user.role, "teacher");
}
r = await call("GET", "/nope"); assert.equal(r.status, 404);
{ // Microsoft school accounts (2026-12-12): the school's address is the teacher check; personal Microsoft accounts give no email
  const school = "11111111-2222-3333-4444-555555555555";
  const ms = (tid2, upn) => sign({ iss: `https://login.microsoftonline.com/${tid2}/v2.0`, tid: tid2, aud: "ms-client", sub: "ms-" + upn, preferred_username: upn, exp: t + 600, iat: t, nonce: "n2" });
  const a1 = await call("POST", "/login", { provider: "microsoft", teacher: true, nonce: "n2", id_token: ms(school, "Other@School.org") }); assert.equal(a1.user.role, "teacher");
  const a2 = await call("POST", "/login", { provider: "microsoft", teacher: true, nonce: "n2", id_token: ms(tid, "other@school.org") }); assert.equal(a2.status, 403);
}
console.log("All sign-in API tests passed");
