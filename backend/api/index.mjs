// MadeByZack sign-in API (runs on AWS Lambda behind a Function URL).
//
// What it keeps about a student: a scrambled ID, a nickname, and a date after
// which the record deletes itself. Nothing else. It never asks Google or
// Microsoft for a name, email or photo (scope "openid" only), and it throws
// away everything in the sign-in token apart from the account number, which
// it scrambles with a secret key before storing.
//
// Routes:
//   POST   /login     {provider: "google"|"microsoft", id_token, nonce} -> {token, user}
//   GET    /me        (Authorization: Bearer <token>)                  -> {user}
//   POST   /nickname  (Authorization)                                   -> {user} with a new nickname
//   DELETE /me        (Authorization)                                   -> deletes everything we hold
//   POST   /xp        {kind: page|exam|game|secret, ...}                   -> {user, gained, badges}
//   POST   /look      {look}   save the character                         -> {user, badges}
//   POST   /buy       {key, id}  spend XP on an item                      -> {user}
//   POST   /pin       {badge}  the badge shown next to your nickname       -> {user}
//   POST   /gifts/open         open gifts from a teacher                   -> {user, opened, badges}
//   POST   /gift      {nick, badge}  teachers only: give a badge          -> {given}
//   POST   /coins/summary            admins only: the Brittcoin log added up -> {summary} (rewards.mjs coinSummary)
//
// Teachers use the teacher sign-in (/account/?teacher), which sends
// {teacher: true} and asks Google for the email address too. The email is
// checked against TEACHER_EMAILS (a list Zack controls in GitHub) and then
// thrown away: it is never stored or logged. Students never share an email.
// Teacher sign-up (2026-12-11, /join/): a teacher NOT on the list signs in with {teacher, signup}. They become
// role "pending" and their email is kept (temail) with the details they type (tinfo: name, school, town, ks),
// so Zack can check them at /settings/ (GET/POST /admin/signups). Approved = role teacher + approved flag.
// Classes: classes.mjs (/classes, /classes/new|join|leave|remove|rename|delete).
//
// The record is built to grow: later fields such as xp, items (pets, clothes,
// accessories) and avatar sit on the same record. They hold no personal data.
import crypto from "node:crypto";
import { classRoute, ClassProblem, forgetUser } from "./classes.mjs";
import { gameRoute, GameProblem, strokeKey, GUEST_PLAY } from "./games.mjs";
import { isLive, liveRoute } from "./live.mjs";
import * as R from "./rewards.mjs";
import { settingsRoute, SettingsProblem, loadSettings, publicSettings, gameOff, overview } from "./settings.mjs";
import { reportRoute, ReportProblem, reportsCsv, sheetKey, claudeKey, reportsText, keyOk, shotBytes } from "./reports.mjs";

const DAY = 86400;
export const KEEP_DAYS = 365;          // a record unused for a year deletes itself
const SESSION_DAYS = 30;               // how long a sign-in lasts on a device

const PROVIDERS = {
  google: {
    jwks: "https://www.googleapis.com/oauth2/v3/certs",
    aud: () => process.env.GOOGLE_CLIENT_ID,
    iss: (p) => p.iss === "https://accounts.google.com" || p.iss === "accounts.google.com",
  },
  microsoft: {
    jwks: "https://login.microsoftonline.com/common/discovery/v2.0/keys",
    aud: () => process.env.MICROSOFT_CLIENT_ID,
    iss: (p) => typeof p.tid === "string" && /^[0-9a-f-]{36}$/.test(p.tid) &&
      p.iss === `https://login.microsoftonline.com/${p.tid}/v2.0`,
  },
};

// ---- nicknames ---------------------------------------------------------------
// Theme: computing word + animal + number, e.g. "Pixel Panda 42".
export const NICK_WORDS = ["Binary", "Pixel", "Turbo", "Cyber", "Quantum", "Laser", "Digital", "Logic", "Sonic", "Neon",
  "Rocket", "Atomic", "Cosmic", "Data", "Robo", "Hex", "Byte", "Silicon", "Cloud", "Circuit", "Vector", "Matrix", "Turing", "Lovelace"];
export const NICK_ANIMALS = ["Badger", "Panda", "Turtle", "Otter", "Fox", "Owl", "Falcon", "Penguin", "Koala", "Lynx", "Gecko",
  "Hedgehog", "Dolphin", "Llama", "Tiger", "Raven", "Bison", "Moose", "Hare", "Wombat", "Puffin", "Meerkat", "Squirrel", "Narwhal"];
const pick = (a) => a[crypto.randomInt(a.length)];
export const newNick = () => `${pick(NICK_WORDS)} ${pick(NICK_ANIMALS)} ${crypto.randomInt(10, 100)}`;

// ---- small helpers -----------------------------------------------------------
const b64u = (buf) => Buffer.from(buf).toString("base64url");
const hmac = (key, text) => crypto.createHmac("sha256", key).update(text).digest();
const now = () => Math.floor(Date.now() / 1000);

function reply(status, body) {
  return { statusCode: status, headers: { "content-type": "application/json", "cache-control": "no-store" }, body: JSON.stringify(body) };
}
class Problem extends Error { constructor(status, code) { super(code); this.status = status; this.code = code; } }

// ---- checking a Google / Microsoft sign-in token -----------------------------
const jwksCache = new Map();   // url -> {at, keys}
async function keysFor(url, fetchJson, fresh = false) {
  const c = jwksCache.get(url);
  if (c && !fresh && now() - c.at < 6 * 3600) return c.keys;
  const keys = (await fetchJson(url)).keys || [];
  jwksCache.set(url, { at: now(), keys });
  return keys;
}

export async function verifyIdToken(provider, token, nonce, fetchJson) {
  const p = PROVIDERS[provider];
  if (!p || !p.aud()) throw new Problem(400, "unknown_provider");
  const parts = String(token || "").split(".");
  if (parts.length !== 3) throw new Problem(400, "bad_token");
  let head, claims;
  try {
    head = JSON.parse(Buffer.from(parts[0], "base64url"));
    claims = JSON.parse(Buffer.from(parts[1], "base64url"));
  } catch { throw new Problem(400, "bad_token"); }
  if (head.alg !== "RS256" || !head.kid) throw new Problem(400, "bad_token");
  let jwk = (await keysFor(p.jwks, fetchJson)).find((k) => k.kid === head.kid);
  if (!jwk) jwk = (await keysFor(p.jwks, fetchJson, true)).find((k) => k.kid === head.kid);   // keys were rotated
  if (!jwk) throw new Problem(401, "bad_token");
  const key = crypto.createPublicKey({ key: { kty: jwk.kty, n: jwk.n, e: jwk.e }, format: "jwk" });
  const ok = crypto.verify("RSA-SHA256", Buffer.from(parts[0] + "." + parts[1]), key, Buffer.from(parts[2], "base64url"));
  if (!ok) throw new Problem(401, "bad_token");
  const t = now();
  if (!p.iss(claims) || claims.aud !== p.aud()) throw new Problem(401, "bad_token");
  if (typeof claims.exp !== "number" || claims.exp < t - 60) throw new Problem(401, "expired");
  if (typeof claims.iat === "number" && claims.iat > t + 300) throw new Problem(401, "bad_token");
  if (!nonce || claims.nonce !== nonce) throw new Problem(401, "bad_token");
  if (typeof claims.sub !== "string" || !claims.sub) throw new Problem(401, "bad_token");
  // Only the account number is kept; the email (teacher sign-in only) is used
  // for the teacher check and then dropped.
  if (provider === "microsoft") {   // school/work accounts only: the school checks the address (2026-12-12)
    const personal = claims.tid === "9188040d-6c67-4c5b-b112-36a304b66dad";
    const em = String(claims.email || claims.preferred_username || "").toLowerCase();
    return { sub: claims.sub, email: !personal && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em) ? em : "" };
  }
  return { sub: claims.sub, email: claims.email_verified === true || claims.email_verified === "true" ? String(claims.email || "").toLowerCase() : "" };
}

// ---- our own sign-in token (kept by the browser) -----------------------------
export function makeSession(keys, uid) {
  const body = b64u(JSON.stringify({ u: uid, e: now() + SESSION_DAYS * DAY }));
  return body + "." + b64u(hmac(keys.session, body));
}
export function readSession(keys, header) {
  const m = /^Bearer (.+)$/.exec(header || "");
  if (!m) throw new Problem(401, "signed_out");
  const [body, sig] = m[1].split(".");
  if (!body || !sig) throw new Problem(401, "signed_out");
  const want = hmac(keys.session, body), got = Buffer.from(sig, "base64url");
  if (got.length !== want.length || !crypto.timingSafeEqual(got, want)) throw new Problem(401, "signed_out");
  const s = JSON.parse(Buffer.from(body, "base64url"));
  if (!s.u || s.e < now()) throw new Problem(401, "signed_out");
  return s.u;
}

// The scrambled ID. The secret key lives in AWS Parameter Store, never in the
// database, so the IDs in the database can't be matched back to an account.
export const anonId = (keys, provider, sub) => b64u(hmac(keys.id, `${provider}:${sub}`));

export function deriveKeys(secret) {
  return { id: hmac(secret, "madebyzack/id"), session: hmac(secret, "madebyzack/session") };
}

// Teacher email list: TEACHER_EMAILS, comma separated, set by Zack in GitHub.
export function isTeacherEmail(email) {
  const list = String(process.env.TEACHER_EMAILS || "").toLowerCase().split(/[\s,;]+/).filter(Boolean);
  return !!email && list.includes(email);
}
// Admins (Zack 2026-12-09): ADMIN_EMAILS, comma separated, set by Zack in GitHub. If it is empty,
// the admin is OWNER_EMAIL, else the first email in TEACHER_EMAILS (the site owner, Zack).
// Admins get everything teachers get, plus the Admin area on /account/: timetable (/my-day/),
// Reports list (/reports/), Rapid Recall, Brittcoin log (/coins/) (Zack 2026-12-09). Any teacher can still send a report.
const emailList = (v) => String(v || "").toLowerCase().split(/[\s,;]+/).filter(Boolean);
export function isAdminEmail(email) {
  let list = emailList(process.env.ADMIN_EMAILS);
  if (!list.length) list = emailList(process.env.OWNER_EMAIL || process.env.TEACHER_EMAILS).slice(0, 1);
  return !!email && list.includes(email);
}
export const isOwnerEmail = isAdminEmail;   // old name
// Admin flag on a user record ("owner" is the old name, kept until they next sign in).
export const isAdmin = (item) => !!(item && item.role === "teacher" && (item.admin || item.owner));
// The owner's timetable: one week of rows {d: 0-4 (Mon-Fri), p: period, s/e: "HH:MM", g: class or job, r: room}.
const TT_MAX = 120;
const hhmm = (v) => { const m = /^(\d{1,2}):(\d{2})/.exec(String(v || "").trim()); if (!m || +m[1] > 23 || +m[2] > 59) throw new Problem(400, "bad_request"); return m[1].padStart(2, "0") + ":" + m[2]; };
// Zack's own meetings (2026-12-09): every week on a day (w 0-4) or once on a date (dt "YYYY-MM-DD").
export function cleanMeetings(list) {
  if (!Array.isArray(list) || list.length > 60) throw new Problem(400, "bad_request");
  return list.map((m) => {
    if (!m || typeof m !== "object") throw new Problem(400, "bad_request");
    const dt = /^\d{4}-\d{2}-\d{2}$/.test(m.dt || "") ? m.dt : "";
    const w = m.w >= 0 && m.w <= 6 ? Math.floor(m.w) : -1;
    if (!dt && w < 0) throw new Problem(400, "bad_request");
    const out = { id: txt(m.id, 20), t: txt(m.t, 60) || "Meeting", s: hhmm(m.s), e: hhmm(m.e), r: txt(m.r, 30) };
    return dt ? { ...out, dt } : { ...out, w };
  });
}
// Supply cover in a SUP slot on one date (2026-12-09): {dt, p: period, g: class, r: room, n: note}
const isDate = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v || "");
export function cleanCovers(list) {
  if (!Array.isArray(list) || list.length > 400) throw new Problem(400, "bad_request");
  return list.map((c) => {
    if (!c || !isDate(c.dt)) throw new Problem(400, "bad_request");
    return { dt: c.dt, p: txt(c.p, 20), g: txt(c.g, 40), r: txt(c.r, 30), n: txt(c.n, 120) };
  });
}
// Days off on the month calendar (2026-12-09): {id, from, to, k: hol | inset | other, t: name}
export function cleanDays(list) {
  if (!Array.isArray(list) || list.length > 150) throw new Problem(400, "bad_request");
  return list.map((d) => {
    if (!d || !isDate(d.from) || !isDate(d.to) || d.to < d.from) throw new Problem(400, "bad_request");
    return { id: txt(d.id, 20), from: d.from, to: d.to, k: ["hol", "inset", "other"].includes(d.k) ? d.k : "other", t: txt(d.t, 60) };
  });
}
// Scheme of work (2026-12-09), from Zack's SOW tab: {y: year, u: unit, un: unit name, l: lesson, n: lesson name}
export function cleanSow(list) {
  if (!Array.isArray(list) || list.length > 400) throw new Problem(400, "bad_request");
  return list.map((x) => {
    if (!x || !(+x.y >= 1 && +x.y <= 13)) throw new Problem(400, "bad_request");
    return { y: Math.floor(+x.y), u: txt(x.u, 10), un: txt(x.un, 80), l: txt(x.l, 10), n: txt(x.n, 100), ...(+x.d === 2 ? { d: 2 } : {}) };   // d 2 = double lesson
  });
}
// Where each class is up to: {g: class, i: lesson number in that year's list (from 0), wk: the Monday it was set}
export function cleanPlan(list) {
  if (!Array.isArray(list) || list.length > 60) throw new Problem(400, "bad_request");
  return list.map((x) => {
    if (!x || !isDate(x.wk) || !(x.i >= 0 && x.i < 400)) throw new Problem(400, "bad_request");
    return { g: txt(x.g, 40), i: Math.floor(x.i), wk: x.wk };
  });
}
// Resources picked for a lesson (2026-12-10, Zack: every teacher can pick a lesson or materials for a class):
// {w: where, k: kind, t: title, u: link}. w = "c|<class>|<YYYY-MM-DD>|<period>" (one class on one day and period)
// or "s|<year>|<unit>|<lesson>" (a scheme of work lesson, so every class of that year gets it on that lesson).
// u = a site address ("/gcse/..."), a web link (https://, e.g. a PowerPoint on OneDrive) or a site lesson ("built:1.2.4", "mine:<id>").
const RES_KINDS = ["lesson", "topic", "exam", "game", "link", "page"];
export function cleanRes(list) {
  if (!Array.isArray(list) || list.length > 800) throw new Problem(400, "bad_request");
  return list.map((x) => {
    if (!x || typeof x !== "object") throw new Problem(400, "bad_request");
    const w = txt(x.w, 90), u = String(x.u == null ? "" : x.u).slice(0, 600);
    if (!/^(c\|[^|]{1,40}\|\d{4}-\d{2}-\d{2}\|[^|]{1,20}|s\|\d{1,2}\|[^|]{0,10}\|[^|]{0,10})$/.test(w)) throw new Problem(400, "bad_request");
    if (!/^(\/(?!\/)[^\s<>"]*|https:\/\/[^\s<>"]+|(built|mine):[\w.-]{1,40})$/.test(u)) throw new Problem(400, "bad_request");
    return { w, k: RES_KINDS.includes(x.k) ? x.k : "link", t: txt(x.t, 100) || "Resource", u };
  });
}
// Lesson notes and "taught" ticks (2026-12-11, lesson page on /my-day/): {g: class, dt, p: period, n: note, ok: 1 = taught}
export function cleanNotes(list) {
  if (!Array.isArray(list) || list.length > 600) throw new Problem(400, "bad_request");
  return list.map((x) => {
    if (!x || !isDate(x.dt)) throw new Problem(400, "bad_request");
    return { g: txt(x.g, 40), dt: x.dt, p: txt(x.p, 20), n: txt(x.n, 400), ...(x.ok ? { ok: 1 } : {}) };
  });
}
// Periods off on one date (2026-12-11: half days, trips): {dt, p}
export function cleanDrops(list) {
  if (!Array.isArray(list) || list.length > 400) throw new Problem(400, "bad_request");
  return list.map((x) => { if (!x || !isDate(x.dt)) throw new Problem(400, "bad_request"); return { dt: x.dt, p: txt(x.p, 20) }; });
}
// Per-class settings (2026-12-12, Classes page): {g, c: colour 0-11 (-1 = year colour), ch: "b"|"s"|"g", tm: 0|1 pupil timer, pc: "t"|"s"}
export function cleanCset(list) {
  if (!Array.isArray(list) || list.length > 80) throw new Problem(400, "bad_request");
  return list.map((x) => {
    if (!x || typeof x !== "object") throw new Problem(400, "bad_request");
    const o = { g: txt(x.g, 40) };
    if (Number.isInteger(x.c) && x.c >= 0 && x.c < 12) o.c = x.c;
    if (["b", "s", "g"].includes(x.ch)) o.ch = x.ch;
    if (x.tm === 0 || x.tm === 1) o.tm = x.tm;
    if (x.pc === "t" || x.pc === "s") o.pc = x.pc;
    return o;
  });
}
export function cleanTimetable(rows) {
  if (!Array.isArray(rows) || rows.length > TT_MAX) throw new Problem(400, "bad_request");
  return rows.map((r) => {
    if (!r || typeof r !== "object" || !(r.d >= 0 && r.d <= 6)) throw new Problem(400, "bad_request");
    return { d: Math.floor(r.d), p: txt(r.p, 20), s: hhmm(r.s), e: hhmm(r.e), g: txt(r.g, 40), r: txt(r.r, 30) };
  });
}

// ---- the handler -------------------------------------------------------------
// deps: {keys(), fetchJson(url), db: {get(uid), put(item), setNick(uid, nick), remove(uid)}}
// Saved editor code: up to 30,000 characters per file (three files stay well under the 400 KB DynamoDB item limit)
const CODE_MAX = 30000;
// Type Trek progress (/type/, assets/type.js): one small object per user, kept as sent (the page merges copies)
const TYPING_MAX = 40000;

// Teacher lessons (/teach/): only slide ids and short text are kept, so the whole list stays small.
const LESSONS_MAX = 100, LESSONS_BYTES = 120000;
const txt = (v, n) => String(v == null ? "" : v).replace(/[<>]/g, "").slice(0, n);
export function cleanLesson(l) {
  if (!l || typeof l !== "object" || !Array.isArray(l.s) || l.s.length > 80) throw new Problem(400, "bad_request");
  const s = l.s.map((x) => {
    if (typeof x === "string") { if (!/^[a-z]:[\w.:-]{1,60}$/.test(x)) throw new Problem(400, "bad_request"); return x; }
    if (x && typeof x === "object") return { h: txt(x.h, 120), p: txt(x.p, 1500) };   // the teacher's own slide
    throw new Problem(400, "bad_request");
  });
  return { id: txt(l.id, 40), t: txt(l.t, 120) || "My lesson", top: txt(l.top, 10), s, at: +l.at || 0 };
}

const KS = ["Primary", "KS3", "KS4", "KS5"];
export function cleanTinfo(b) {
  const t = (v, n) => txt(v, n).replace(/\s+/g, " ").trim();
  const name = t(b && b.name, 60), school = t(b && b.school, 100);
  if (!name || !school) throw new Problem(400, "bad_request");
  const ks = Array.isArray(b.ks) ? KS.filter((k) => b.ks.includes(k)) : [];
  return { name, school, town: t(b.town, 40), ks };
}

export function makeHandler(deps) {
  // Four kinds of user: student, teacher, admin (a teacher with the admin flag), parent (for later, no features yet).
  const publicUser = (item) => ({ nick: item.nick, role: item.role || "student", ...(isAdmin(item) ? { admin: true, owner: true } : {}),
    ...(item.tinfo ? { tinfo: item.tinfo } : {}), ...R.profile(item) });
  return async function handler(event) {
    try {
      const method = event.requestContext?.http?.method || "GET";
      const path = (event.rawPath || "/").replace(/\/+$/, "") || "/";
      const keys = await deps.keys();
      let body = {};
      if (event.body) {
        try { body = JSON.parse(event.isBase64Encoded ? Buffer.from(event.body, "base64").toString() : event.body); }
        catch { throw new Problem(400, "bad_request"); }
      }
      const auth = event.headers?.authorization || event.headers?.Authorization;

      if (method === "POST" && path === "/login") {
        const { sub, email } = await verifyIdToken(body.provider, body.id_token, body.nonce, deps.fetchJson);
        const uid = anonId(keys, body.provider, sub);
        const expires = now() + KEEP_DAYS * DAY;
        let item = await deps.db.get(uid);
        const listed = isTeacherEmail(email) || isAdminEmail(email);
        const approved = !!(item && item.approved && item.role === "teacher");
        let pending = false;
        if (body.teacher && !listed && !approved) {
          if (!body.signup && !(item && item.role === "pending")) throw new Problem(403, "not_teacher");
          if (!email) throw new Problem(403, "no_email");
          pending = true;
        }
        const isNew = !item;
        item = isNew ? { uid, nick: newNick(), expires } : { ...item, expires };
        if (pending) {
          item.role = "pending"; item.temail = email; item.signup = item.signup || Date.now();
        } else if (body.teacher && approved && !listed) {
          item.temail = email;   // a checked sign-up teacher: keep their email up to date
        } else if (body.teacher) {
          item.role = "teacher";
          delete item.owner;
          if (isAdminEmail(email)) item.admin = true; else delete item.admin;
        } else if (body.parent && item.role !== "teacher") {
          item.role = "parent";   // parent or carer (adult, ticked on the sign-in page); no parent features yet
        }
        R.touchDay(item); R.teacherTopUp(item);
        const badges = R.checkBadges(item);
        await deps.db.put(item);
        return reply(200, { token: makeSession(keys, uid), user: publicUser(item), isNew, badges });
      }
      if (path === "/me" && method === "GET") {
        const item = await deps.db.get(readSession(keys, auth));
        if (!item) throw new Problem(401, "signed_out");
        const before = item.day, xp0 = item.xp, gained = R.touchDay(item);
        R.teacherTopUp(item);
        const badges = R.checkBadges(item);
        if (before !== item.day || xp0 !== item.xp || badges.length) await deps.db.put(item);
        return reply(200, { user: publicUser(item), gained, badges });
      }
      if (path === "/nickname" && method === "POST") {
        const uid = readSession(keys, auth);
        const item = await deps.db.get(uid);
        if (!item) throw new Problem(401, "signed_out");
        if (body.name != null) {   // teachers type their own name for games, e.g. "Mr Brittain" (Zack, 2026-12-08)
          if (item.role !== "teacher") throw new Problem(403, "not_teacher");
          const name = String(body.name).trim().replace(/\s+/g, " ");
          if (!/^[A-Za-z][A-Za-z .'-]{1,23}$/.test(name)) throw new Problem(400, "bad_name");
          item.nick = name;
        } else item.nick = newNick();
        await deps.db.put(item);
        return reply(200, { user: publicUser(item) });
      }
      if (path === "/me" && method === "DELETE") {
        const me = await deps.db.get(readSession(keys, auth));
        if (me) await forgetUser(me, deps.db, deps.classes);
        await deps.db.remove(readSession(keys, auth));
        return reply(200, { deleted: true });
      }
      if (method === "POST" && ["/xp", "/look", "/buy", "/pin", "/gifts/open", "/gift"].includes(path)) {
        const item = await deps.db.get(readSession(keys, auth));
        if (!item) throw new Problem(401, "signed_out");
        if (path === "/gift") {   // a teacher gives a student a badge, by nickname
          if (item.role !== "teacher") throw new Problem(403, "not_teacher");
          const nick = String(body.nick || "").trim().replace(/\s+/g, " ");
          if (!nick || nick.length > 60) throw new Problem(400, "bad_request");
          const found = await deps.db.findByNick(nick);
          if (!found.length) throw new Problem(404, "no_student");
          if (found.length > 1) throw new Problem(409, "many_students");
          const target = found[0];
          R.addGift(target, body.badge);
          await deps.db.put(target);
          return reply(200, { given: true, nick: target.nick });
        }
        let gained = R.touchDay(item), opened;
        if (path === "/xp") gained += R.award(item, body);
        if (path === "/look") { item.look = R.cleanLook(item, body.look); item.saved = 1; }
        if (path === "/buy") R.buy(item, String(body.key || ""), String(body.id || ""));
        if (path === "/pin") R.pin(item, body.badge);
        if (path === "/gifts/open") opened = R.openGifts(item);
        R.teacherTopUp(item);
        const badges = R.checkBadges(item);
        await deps.db.put(item);
        return reply(200, { user: publicUser(item), gained, badges, opened });
      }
      if (path === "/teacher/details" && method === "POST") {   // sign-up details (/join/): name, school, town, what they teach
        const item = await deps.db.get(readSession(keys, auth));
        if (!item) throw new Problem(401, "signed_out");
        if (item.role !== "teacher" && item.role !== "pending") throw new Problem(403, "not_teacher");
        item.tinfo = cleanTinfo(body);
        await deps.db.put(item);
        return reply(200, { user: publicUser(item) });
      }
      if (path === "/admin/signups" && (method === "GET" || method === "POST")) {   // Zack checks new teachers (/settings/)
        const item = await deps.db.get(readSession(keys, auth));
        if (!item) throw new Problem(401, "signed_out");
        if (!isAdmin(item)) throw new Problem(403, "not_admin");
        if (method === "POST") {
          const t = await deps.db.get(String(body.uid || ""));
          if (!t || (t.role !== "pending" && !t.approved)) throw new Problem(404, "not_found");
          if (body.ok) { t.role = "teacher"; t.approved = Date.now(); await deps.db.put(t); }
          else { await forgetUser(t, deps.db, deps.classes); await deps.db.remove(t.uid); }
        }
        const list = deps.db.signups ? await deps.db.signups() : [];
        return reply(200, { signups: list.map((t) => ({ uid: t.uid, email: t.temail || "", ...(t.tinfo || {}), at: t.signup || 0, approved: t.approved || 0 }))
          .sort((a, b) => (!!a.approved - !!b.approved) || b.at - a.at) });
      }
      if (path === "/classes" || path.startsWith("/classes/")) {
        const item = await deps.db.get(readSession(keys, auth));
        if (!item) throw new Problem(401, "signed_out");
        return reply(200, await classRoute({ method, path, body, item, users: deps.db, classes: deps.classes }));
      }
      if (path === "/coins/summary" && method === "POST") {   // the Brittcoin log over every student (docs/brittcoins.md)
        const item = await deps.db.get(readSession(keys, auth));
        if (!item) throw new Problem(401, "signed_out");
        if (!isAdmin(item)) throw new Problem(403, "not_admin");   // admin area only (Zack 2026-12-09)
        return reply(200, { summary: R.coinSummary(deps.db.all ? await deps.db.all() : []), catalog: R.CAT.xp });
      }
      if (path === "/code" && (method === "GET" || method === "POST")) {   // the code editor's saved work (/code/): one Python, one HTML, one CSS
        const item = await deps.db.get(readSession(keys, auth));
        if (!item) throw new Problem(401, "signed_out");
        // Saved under "src": "code" holds Code Bot stars (rewards.mjs). Work saved before 2026-12-09 sat in "code" too, so it's moved across.
        const legacy = item.code && typeof item.code.py === "string" || item.code && typeof item.code.html === "string" || item.code && typeof item.code.css === "string";
        if (legacy) {
          const old = {}; for (const k of ["py", "html", "css", "at"]) if (item.code[k] != null) { old[k] = item.code[k]; delete item.code[k]; }
          item.src = { ...old, ...(item.src || {}) };
        }
        if (method === "GET") { if (legacy) await deps.db.put(item); return reply(200, { code: item.src || null }); }
        const code = {};
        for (const k of ["py", "html", "css"]) {
          if (body[k] == null) continue;
          if (typeof body[k] !== "string" || body[k].length > CODE_MAX) throw new Problem(413, "too_big");
          code[k] = body[k];
        }
        item.src = { ...(item.src || {}), ...code, at: now() };
        await deps.db.put(item);
        return reply(200, { saved: true, at: item.src.at });
      }
      if (path === "/typing" && (method === "GET" || method === "POST")) {   // Type Trek progress (/type/): lessons, tests, medals, game scores
        const item = await deps.db.get(readSession(keys, auth));
        if (!item) throw new Problem(401, "signed_out");
        if (method === "GET") return reply(200, { typing: item.typing || null });
        const t = body.typing;
        if (!t || typeof t !== "object" || Array.isArray(t)) throw new Problem(400, "bad_request");
        if (JSON.stringify(t).length > TYPING_MAX) throw new Problem(413, "too_big");
        item.typing = t;
        await deps.db.put(item);
        return reply(200, { saved: true });
      }
      if (path === "/lessons" && (method === "GET" || method === "POST")) {   // a teacher's own lessons (/teach/): {at, list}, list = [{id, t, top, s, at}]
        const item = await deps.db.get(readSession(keys, auth));
        if (!item) throw new Problem(401, "signed_out");
        if (item.role !== "teacher") throw new Problem(403, "not_teacher");
        if (method === "GET") return reply(200, { lessons: item.lessons || null });
        const list = body.list;
        if (!Array.isArray(list) || list.length > LESSONS_MAX) throw new Problem(400, "bad_request");
        const clean = list.map(cleanLesson);
        if (JSON.stringify(clean).length > LESSONS_BYTES) throw new Problem(413, "too_big");
        item.lessons = { at: now(), list: clean };
        await deps.db.put(item);
        return reply(200, { saved: true, at: item.lessons.at });
      }
      if (path === "/timetable" && (method === "GET" || method === "POST")) {   // each teacher's own private timetable (/my-day/)
        const item = await deps.db.get(readSession(keys, auth));
        if (!item) throw new Problem(401, "signed_out");
        if (item.role !== "teacher") throw new Problem(403, "teachers_only");   // every teacher since 2026-12-10 (was admins only)
        if (method === "GET") return reply(200, { timetable: item.tt || null });
        if (["rows", "meetings", "covers", "days", "sow", "plan", "res", "notes", "drops", "cset"].every((k) => body[k] == null)) throw new Problem(400, "bad_request");
        const old = item.tt || {};
        item.tt = { at: now(), rows: body.rows != null ? cleanTimetable(body.rows) : old.rows || [], meetings: body.meetings != null ? cleanMeetings(body.meetings) : old.meetings || [],
          covers: body.covers != null ? cleanCovers(body.covers) : old.covers || [], days: body.days != null ? cleanDays(body.days) : old.days || [],
          sow: body.sow != null ? cleanSow(body.sow) : old.sow || [], plan: body.plan != null ? cleanPlan(body.plan) : old.plan || [],
          res: body.res != null ? cleanRes(body.res) : old.res || [], notes: body.notes != null ? cleanNotes(body.notes) : old.notes || [],
          drops: body.drops != null ? cleanDrops(body.drops) : old.drops || [], cset: body.cset != null ? cleanCset(body.cset) : old.cset || [] };
        if (JSON.stringify(item.tt).length > 250000) throw new Problem(413, "too_big");
        await deps.db.put(item);
        return reply(200, { saved: true, timetable: item.tt });
      }
      if (path === "/game/guest" && method === "POST" && deps.games) {   // playing without signing in (see GUEST_PLAY)
        if (!GUEST_PLAY) throw new Problem(403, "guests_off");
        const nick = newNick();
        return reply(200, { token: makeSession(keys, `guest:${crypto.randomBytes(9).toString("base64url")}:${nick}`), nick });
      }
      if ((path === "/reports/sheet" || path === "/reports/pic") && method === "GET" && deps.reports) {   // Zack's Google Sheet (IMPORTDATA), see reports.mjs
        const q = event.queryStringParameters || {};
        if (!keyOk(sheetKey(keys.session), q.k) && !(path === "/reports/pic" && keyOk(claudeKey(keys.session), q.k))) throw new Problem(403, "bad_key");
        const base = "https://" + (event.requestContext?.domainName || event.headers?.host || "");
        if (path === "/reports/sheet") {
          const csv = reportsCsv(await deps.reports.list(), (id) => base + "/reports/pic?k=" + encodeURIComponent(q.k) + "&id=" + encodeURIComponent(id));
          return { statusCode: 200, headers: { "content-type": "text/csv; charset=utf-8", "cache-control": "no-store" }, body: csv };
        }
        if (!/^r#\d{13}#[A-Za-z0-9_-]{6,12}$/.test(String(q.id || ""))) throw new Problem(400, "bad_request");
        const pic = shotBytes(await deps.reports.getShot(q.id));
        if (!pic) throw new Problem(404, "not_found");
        return { statusCode: 200, headers: { "content-type": pic.type, "cache-control": "private, max-age=86400" }, body: pic.b64, isBase64Encoded: true };
      }
      if (path === "/reports/claude" && deps.reports) {   // Claude's read link, see claudeKey in reports.mjs
        const q = event.queryStringParameters || {};
        if (!keyOk(claudeKey(keys.session), q.k)) throw new Problem(403, "bad_key");
        const base = "https://" + (event.requestContext?.domainName || event.headers?.host || "");
        if (method === "GET") {
          const text = reportsText(await deps.reports.list(), { all: q.all === "1",
            picLink: (id) => base + "/reports/pic?k=" + encodeURIComponent(q.k) + "&id=" + encodeURIComponent(id) });
          return { statusCode: 200, headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" }, body: text };
        }
        if (method === "POST") return reply(200, await reportRoute({ path: "/reports/done", body: { ...body, done: body.done !== false },
          user: { role: "teacher", admin: true, nick: "Claude" }, store: deps.reports }));
      }
      if (path === "/reports/claudelink" && method === "POST" && deps.reports) {   // Claude's read link, for the admin only
        const user = await deps.db.get(readSession(keys, auth));
        if (!user) throw new Problem(401, "signed_out");
        if (!isAdmin(user)) throw new Problem(403, "not_admin");
        const base = process.env.READ_URL || ("https://" + (event.requestContext?.domainName || ""));
        return reply(200, { link: base.replace(/\/+$/, "") + "/reports/claude?k=" + claudeKey(keys.session) });
      }
      if (path === "/reports/sheetlink" && method === "POST" && deps.reports) {   // the feed link, for a signed-in teacher only
        const user = await deps.db.get(readSession(keys, auth));
        if (!user) throw new Problem(401, "signed_out");
        if (!isAdmin(user)) throw new Problem(403, "not_admin");
        const base = "https://" + (event.requestContext?.domainName || event.headers?.host || "");
        return reply(200, { link: base + "/reports/sheet?k=" + sheetKey(keys.session) });
      }
      if (path.startsWith("/reports/") && method === "POST" && deps.reports) {   // teacher bug and idea reports, see reports.mjs
        const user = await deps.db.get(readSession(keys, auth));
        return reply(200, await reportRoute({ path, body, user, store: deps.reports }));
      }
      if (path === "/settings" && method === "GET") {   // Zack's admin settings, the public part (settings.mjs)
        return reply(200, { settings: publicSettings(await loadSettings(deps.settings)) });
      }
      if ((path === "/admin/settings" || path.startsWith("/admin/settings/") || path === "/admin/overview") && deps.settings) {
        const item = await deps.db.get(readSession(keys, auth));
        if (!item) throw new Problem(401, "signed_out");
        if (!isAdmin(item)) throw new Problem(403, "not_admin");
        if (path === "/admin/overview") return reply(200, { overview: overview(deps.db.counts ? await deps.db.counts() : [], now(), KEEP_DAYS) });
        return reply(200, await settingsRoute({ method, path, body, store: deps.settings }));
      }
      if (path.startsWith("/game/") && deps.games) {   // live quiz games, see games.mjs
        const uid = readSession(keys, auth);
        // Zack can switch a game off on /admin/ (e.g. if it breaks in a lesson): no new games of it start
        if (path === "/game/create" && deps.settings && gameOff(await loadSettings(deps.settings), String(body.mode || "bughunt"))) throw new Problem(403, "game_off");
        return reply(200, await gameRoute({ method, path, body, uid, keys, users: deps.db, games: deps.games }));
      }
      throw new Problem(404, "not_found");
    } catch (err) {
      if (err instanceof Problem || err instanceof ClassProblem || err instanceof ReportProblem || err instanceof GameProblem || err instanceof R.RewardProblem || err instanceof SettingsProblem) return reply(err.status, { error: err.code });
      console.error("error", err && err.name, err && err.message);   // never log tokens or bodies
      return reply(500, { error: "server" });
    }
  };
}

// ---- wiring for AWS (only loaded on Lambda) ----------------------------------
let realHandler, liveDeps;
const liveClients = {};
export async function handler(event) {
  if (!realHandler) {
    const { DynamoDBClient } = await import("@aws-sdk/client-dynamodb");
    const { DynamoDBDocumentClient, GetCommand, PutCommand, DeleteCommand, UpdateCommand, QueryCommand, ScanCommand } = await import("@aws-sdk/lib-dynamodb");
    const { SSMClient, GetParameterCommand } = await import("@aws-sdk/client-ssm");
    const doc = DynamoDBDocumentClient.from(new DynamoDBClient({}));
    const TableName = process.env.TABLE;
    let keys;
    const getKeys = async () => {
      if (!keys) {
        const r = await new SSMClient({}).send(new GetParameterCommand({ Name: process.env.SECRET_PARAM, WithDecryption: true }));
        keys = deriveKeys(r.Parameter.Value);
      }
      return keys;
    };
    liveDeps = { getKeys, readSession, games: dynamoGames(doc, { UpdateCommand, QueryCommand, GetCommand, PutCommand, DeleteCommand }),
      post: async (endpoint, id, data) => {
        const { ApiGatewayManagementApiClient, PostToConnectionCommand } = await import("@aws-sdk/client-apigatewaymanagementapi");
        const cl = liveClients[endpoint] || (liveClients[endpoint] = new ApiGatewayManagementApiClient({ endpoint }));
        try { await cl.send(new PostToConnectionCommand({ ConnectionId: id, Data: data })); return true; }
        catch (e) { if (e && (e.name === "GoneException" || e.$metadata?.httpStatusCode === 410)) return false; console.error("live post", e && e.name); return true; }
      } };
    realHandler = makeHandler({
      keys: getKeys,
      fetchJson: async (url) => { const r = await fetch(url); if (!r.ok) throw new Error("jwks " + r.status); return r.json(); },
      db: {
        get: async (uid) => (await doc.send(new GetCommand({ TableName, Key: { uid } }))).Item,
        put: async (item) => doc.send(new PutCommand({ TableName, Item: item })),
        remove: async (uid) => doc.send(new DeleteCommand({ TableName, Key: { uid } })),
        all: async () => {   // the Brittcoin log page: only the fields it adds up
          const out = []; let start;
          do {
            const r = await doc.send(new ScanCommand({ TableName, ProjectionExpression: "#r, xp, spent, earned, spentOn, #l", ExpressionAttributeNames: { "#r": "role", "#l": "log" }, ExclusiveStartKey: start }));
            out.push(...r.Items); start = r.LastEvaluatedKey;
          } while (start);
          return out;
        },
        counts: async () => {   // the Admin overview: role, last sign-in and "has a character" only, never names or emails
          const out = []; let start;
          do {
            const r = await doc.send(new ScanCommand({ TableName, ProjectionExpression: "#r, expires, saved", ExpressionAttributeNames: { "#r": "role" }, ExclusiveStartKey: start }));
            out.push(...r.Items); start = r.LastEvaluatedKey;
          } while (start);
          return out;
        },
        signups: async () => {   // teachers who signed up at /join/ (pending, or approved by Zack)
          const out = []; let start;
          do {
            const r = await doc.send(new ScanCommand({ TableName, FilterExpression: "attribute_exists(temail)", ExclusiveStartKey: start }));
            out.push(...r.Items); start = r.LastEvaluatedKey;
          } while (start);
          return out;
        },
        findByNick: async (nick) => {   // small table, so a filtered scan is fine
          const out = []; let start;
          do {
            const r = await doc.send(new ScanCommand({ TableName, FilterExpression: "nick = :n", ExpressionAttributeValues: { ":n": nick }, ExclusiveStartKey: start }));
            out.push(...r.Items); start = r.LastEvaluatedKey;
          } while (start);
          return out;
        },
      },
      games: dynamoGames(doc, { UpdateCommand, QueryCommand, GetCommand, PutCommand, DeleteCommand }),
      settings: dynamoSettings(doc, { QueryCommand, GetCommand, PutCommand, DeleteCommand }),
      classes: dynamoClasses(doc, { GetCommand, PutCommand, DeleteCommand }),
      reports: dynamoReports(doc, { UpdateCommand, QueryCommand, GetCommand, PutCommand, DeleteCommand }),
    });
  }
  // The live link (WebSockets) for Bumper Ball class matches, see live.mjs
  if (isLive(event)) {
    try { liveDeps.keys = await liveDeps.getKeys(); return await liveRoute(event, liveDeps); }
    catch (e) { console.error("live", e && e.name, e && e.message); return { statusCode: 500, body: "" }; }
  }
  return realHandler(event);
}

// Zack's admin settings live in the games table under pk "settings" (no "expires"): sk "now" + "h#<time>" older versions.
// A short in-memory copy (30 s) keeps /settings and /game/create cheap.
function dynamoSettings(doc, C) {
  const TableName = process.env.GAMES_TABLE;
  let cache = null, cacheAt = 0;
  return {
    get: async () => {
      if (cache && Date.now() - cacheAt < 30000) return cache;
      cache = (await doc.send(new C.GetCommand({ TableName, Key: { pk: "settings", sk: "now" }, ConsistentRead: true }))).Item || null; cacheAt = Date.now();
      return cache;
    },
    put: async ({ s, at, what }) => { await doc.send(new C.PutCommand({ TableName, Item: { pk: "settings", sk: "now", s, at, what } })); cache = { s, at, what }; cacheAt = Date.now(); },
    history: async () => (await doc.send(new C.QueryCommand({ TableName, KeyConditionExpression: "pk = :pk AND begins_with(sk, :h)",
      ExpressionAttributeValues: { ":pk": "settings", ":h": "h#" }, ScanIndexForward: false, ConsistentRead: true }))).Items || [],
    pushHistory: async (item) => { await doc.send(new C.PutCommand({ TableName, Item: { pk: "settings", sk: "h#" + String(Date.now()).padStart(15, "0"), ...item } })); },
    removeHistory: async (sk) => { await doc.send(new C.DeleteCommand({ TableName, Key: { pk: "settings", sk } })); },
  };
}

// Classes live in the games table under pk "cls", sk = class code (no "expires": kept until the teacher deletes them).
function dynamoClasses(doc, C) {
  const TableName = process.env.GAMES_TABLE;
  return {
    get: async (code) => (await doc.send(new C.GetCommand({ TableName, Key: { pk: "cls", sk: code }, ConsistentRead: true }))).Item,
    put: async (item) => doc.send(new C.PutCommand({ TableName, Item: { ...item, pk: "cls" } })),
    remove: async (code) => doc.send(new C.DeleteCommand({ TableName, Key: { pk: "cls", sk: code } })),
  };
}

// Teacher reports live in the games table under pk "reports" (no "expires", so they stay until deleted).
function dynamoReports(doc, C) {
  const TableName = process.env.GAMES_TABLE;
  const strip = ({ pk, sk, ...rest }) => ({ id: sk, ...rest });
  return {
    add: async (item) => { const { id, ...rest } = item; await doc.send(new C.PutCommand({ TableName, Item: { pk: "reports", sk: id, ...rest } })); },
    list: async () => {
      const out = []; let start;
      do {
        const r = await doc.send(new C.QueryCommand({ TableName, KeyConditionExpression: "pk = :pk",
          ExpressionAttributeValues: { ":pk": "reports" }, ExclusiveStartKey: start, ConsistentRead: true }));
        out.push(...r.Items.map(strip)); start = r.LastEvaluatedKey;
      } while (start);
      return out;
    },
    update: async (id, fields) => {
      const names = {}, values = {}, sets = [];
      Object.entries(fields).forEach(([k, v], i) => { names["#f" + i] = k; values[":v" + i] = v; sets.push(`#f${i} = :v${i}`); });
      try {
        await doc.send(new C.UpdateCommand({ TableName, Key: { pk: "reports", sk: id }, UpdateExpression: "SET " + sets.join(", "),
          ConditionExpression: "attribute_exists(sk)", ExpressionAttributeNames: names, ExpressionAttributeValues: values }));
        return true;
      } catch (e) { if (e && e.name === "ConditionalCheckFailedException") return false; throw e; }
    },
    remove: async (id) => { await doc.send(new C.DeleteCommand({ TableName, Key: { pk: "reports", sk: id } })); },
    // screenshots: pk "reportshots", same sk as the report
    addShot: async (id, img) => { await doc.send(new C.PutCommand({ TableName, Item: { pk: "reportshots", sk: id, img } })); },
    getShot: async (id) => { const r = await doc.send(new C.GetCommand({ TableName, Key: { pk: "reportshots", sk: id } })); return (r.Item && r.Item.img) || null; },
    removeShot: async (id) => { await doc.send(new C.DeleteCommand({ TableName, Key: { pk: "reportshots", sk: id } })); },
  };
}

// Game storage: table madebyzack-games, one "meta" item per game plus one item per player.
function dynamoGames(doc, C) {
  const TableName = process.env.GAMES_TABLE;
  const isCondFail = (e) => e && e.name === "ConditionalCheckFailedException";
  return {
    getMeta: async (code) => (await doc.send(new C.GetCommand({ TableName, Key: { pk: "g#" + code, sk: "meta" }, ConsistentRead: true }))).Item,
    createMeta: async (item) => {
      try { await doc.send(new C.PutCommand({ TableName, Item: item, ConditionExpression: "attribute_not_exists(pk)" })); return true; }
      catch (e) { if (isCondFail(e)) return false; throw e; }
    },
    updateMeta: async (code, fields, ifPhase, ifQi) => {
      const names = {}, values = {}, sets = [];
      Object.entries(fields).forEach(([k, v], i) => { names["#f" + i] = k; values[":v" + i] = v; sets.push(`#f${i} = :v${i}`); });
      const cmd = { TableName, Key: { pk: "g#" + code, sk: "meta" }, UpdateExpression: "SET " + sets.join(", "),
                    ExpressionAttributeNames: names, ExpressionAttributeValues: values };
      if (ifPhase !== undefined) {
        cmd.ConditionExpression = "#ph = :ph AND #qi = :qi";
        names["#ph"] = "phase"; names["#qi"] = "qi"; values[":ph"] = ifPhase; values[":qi"] = ifQi;
      }
      try { await doc.send(new C.UpdateCommand(cmd)); return true; }
      catch (e) { if (isCondFail(e)) return false; throw e; }   // someone else moved the game on first: fine
    },
    players: async (code) => {
      const out = []; let start;
      do {
        const r = await doc.send(new C.QueryCommand({ TableName, KeyConditionExpression: "pk = :pk AND begins_with(sk, :p)",
          ExpressionAttributeValues: { ":pk": "g#" + code, ":p": "p#" }, ExclusiveStartKey: start, ConsistentRead: true }));
        out.push(...r.Items); start = r.LastEvaluatedKey;
      } while (start);
      return out;
    },
    // ConsistentRead: always the newest copy. Without it a read just after a write can be the old one, which
    // broke character picks (stuck locks, "not in this game") and could undo coins in the shop games.
    getPlayer: async (code, pid) => (await doc.send(new C.GetCommand({ TableName, Key: { pk: "g#" + code, sk: "p#" + pid }, ConsistentRead: true }))).Item,
    // Live link connections (live.mjs): one item in the game, one reverse note to find the game from the connection
    putConn: async ({ code, id, pid, host, expires }) => {
      await doc.send(new C.PutCommand({ TableName, Item: { pk: "g#" + code, sk: "w#" + id, pid, host, expires } }));
      await doc.send(new C.PutCommand({ TableName, Item: { pk: "ws#" + id, sk: "c", code, pid, host, expires } }));
    },
    getConn: async (id) => { const r = (await doc.send(new C.GetCommand({ TableName, Key: { pk: "ws#" + id, sk: "c" } }))).Item; return r ? { code: r.code, pid: r.pid, host: !!r.host } : null; },
    delConn: async (code, id) => {
      await doc.send(new C.DeleteCommand({ TableName, Key: { pk: "g#" + code, sk: "w#" + id } }));
      await doc.send(new C.DeleteCommand({ TableName, Key: { pk: "ws#" + id, sk: "c" } }));
    },
    conns: async (code) => {
      const out = []; let start;
      do {
        const r = await doc.send(new C.QueryCommand({ TableName, KeyConditionExpression: "pk = :pk AND begins_with(sk, :w)",
          ExpressionAttributeValues: { ":pk": "g#" + code, ":w": "w#" }, ExclusiveStartKey: start }));
        out.push(...r.Items.map((x) => ({ id: x.sk.slice(2), pid: x.pid, host: !!x.host }))); start = r.LastEvaluatedKey;
      } while (start);
      return out;
    },
    putPlayer: async (item) => doc.send(new C.PutCommand({ TableName, Item: item })),
    removePlayer: async (code, pid) => doc.send(new C.DeleteCommand({ TableName, Key: { pk: "g#" + code, sk: "p#" + pid } })),
    setAnswer: async (code, pid, qi, choice) => {
      try {
        await doc.send(new C.UpdateCommand({ TableName, Key: { pk: "g#" + code, sk: "p#" + pid },
          UpdateExpression: "SET ans.#q = :c", ConditionExpression: "attribute_exists(sk) AND attribute_not_exists(ans.#q)",
          ExpressionAttributeNames: { "#q": String(qi) }, ExpressionAttributeValues: { ":c": choice } }));
        return true;
      } catch (e) { if (isCondFail(e)) return false; throw e; }
    },
    // Cloud Climb: where a player is on the tower (only if they're still in the game)
    setPos: async (code, pid, pos) => {
      try {
        await doc.send(new C.UpdateCommand({ TableName, Key: { pk: "g#" + code, sk: "p#" + pid },
          UpdateExpression: "SET #p = :p", ConditionExpression: "attribute_exists(sk)",
          ExpressionAttributeNames: { "#p": "pos" }, ExpressionAttributeValues: { ":p": pos } }));
      } catch (e) { if (!isCondFail(e)) throw e; }
    },
    // Lobby characters (crew.mjs): one item per character held, "c#<number>", so two pupils can't take the same one
    claim: async (code, c, pid, expires) => {
      try {
        await doc.send(new C.PutCommand({ TableName, Item: { pk: "g#" + code, sk: "c#" + c, owner: pid, expires },
          ConditionExpression: "attribute_not_exists(sk) OR #o = :o", ExpressionAttributeNames: { "#o": "owner" }, ExpressionAttributeValues: { ":o": pid } }));
        return true;
      } catch (e) { if (isCondFail(e)) return false; throw e; }
    },
    release: async (code, c, pid) => {
      try {
        await doc.send(new C.DeleteCommand({ TableName, Key: { pk: "g#" + code, sk: "c#" + c },
          ConditionExpression: "#o = :o", ExpressionAttributeNames: { "#o": "owner" }, ExpressionAttributeValues: { ":o": pid } }));
      } catch (e) { if (!isCondFail(e)) throw e; }
    },
    claims: async (code) => {
      const out = {}; let start;
      do {
        const r = await doc.send(new C.QueryCommand({ TableName, KeyConditionExpression: "pk = :pk AND begins_with(sk, :c)",
          ExpressionAttributeValues: { ":pk": "g#" + code, ":c": "c#" }, ExclusiveStartKey: start, ConsistentRead: true }));
        r.Items.forEach((x) => { out[x.sk.slice(2)] = x.owner; }); start = r.LastEvaluatedKey;
      } while (start);
      return out;
    },
    // Pixel Pictures: each piece of drawing is its own small item, so each check only reads the new pieces
    addStroke: async (code, r, seq, d, expires) => {
      try {
        await doc.send(new C.PutCommand({ TableName, Item: { pk: "g#" + code, sk: strokeKey(r, seq), seq, d, expires },
          ConditionExpression: "attribute_not_exists(sk)" }));
      } catch (e) { if (!isCondFail(e)) throw e; }   // already got it (a resend): fine
    },
    strokes: async (code, r, since) => {
      const out = []; let start;
      do {
        const q = await doc.send(new C.QueryCommand({ TableName, KeyConditionExpression: "pk = :pk AND sk BETWEEN :a AND :b",
          ExpressionAttributeValues: { ":pk": "g#" + code, ":a": strokeKey(r, since), ":b": strokeKey(r, 99999) }, ExclusiveStartKey: start, ConsistentRead: true }));
        out.push(...q.Items.map((x) => ({ seq: x.seq, d: x.d }))); start = q.LastEvaluatedKey;
      } while (start && out.length < 400);
      return out;
    },
  };
}
