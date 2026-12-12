// Classes (Zack, 2026-12-11): a teacher makes a class and gets a 6 letter code. Signed-in pupils type the
// code at /join/ and appear in the teacher's list at /classes/, where the teacher can open each pupil's progress.
// Storage: one item per class in the games table, pk "cls", sk = code: {t: teacher uid, n: name, p: [pupil uids], at}.
// The teacher's user record keeps item.classes = [codes]; a pupil's keeps item.cls = [codes].
// Only nicknames, characters and progress are shown to the teacher: no names or emails (pupils have none here).
// 2026-12-12: homework on the class item, hw: [{id, t, u, due, at, d: [pupil uids who ticked it]}], and shared
// classes: co: [teacher uids] who see and run the class too; the owner makes an invite key (c.k) for a link.
import crypto from "node:crypto";
import * as R from "./rewards.mjs";

export class ClassProblem extends Error { constructor(status, code) { super(code); this.status = status; this.code = code; } }
const CODE_CHARS = "ACDEFGHJKMNPQRTUVWXY3479";   // no 0/O, 1/I/L, 5/S, 8/B, 2/Z, 6
export const MAX_CLASSES = 30, MAX_PUPILS = 60, MAX_JOINED = 10;
const clean = (v, n) => String(v == null ? "" : v).replace(/[<>]/g, "").replace(/\s+/g, " ").trim().slice(0, n);
export const normCode = (v) => String(v || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
function newCode() { const b = crypto.randomBytes(6); return Array.from(b, (x) => CODE_CHARS[x % CODE_CHARS.length]).join(""); }

// What a teacher sees about one pupil
export function pupilCard(rec) {
  const p = R.profile(rec);
  return { pid: rec.uid, nick: rec.nick, look: p.look, coins: p.coins, xp: p.xp, badges: p.badges, streak: p.streak,
    day: rec.day || "", progress: p.progress };
}

const MAX_HW = 40, MAX_CO = 6;
const isDate = (v) => /^\d{4}-\d{2}-\d{2}$/.test(String(v || ""));
const cleanUrl = (v) => { const u = String(v || "").trim().slice(0, 500); return /^(\/[^\s<>"]*|https:\/\/[^\s<>"]+)$/.test(u) ? u : ""; };
const tname = (r) => (r && ((r.tinfo && r.tinfo.name) || r.nick)) || "";
// "Lesson is live" (2026-12-12): a teacher who hosts a game or live lesson can tell a class; it shows on the
// pupils' home page for LIVE_MS (or until the teacher ends it). live = {g: 6 digit game code, t: title, by: teacher, at}
const LIVE_MS = 2 * 3600e3;
export const liveOn = (c) => !!(c && c.live && c.live.g && Date.now() - (c.live.at || 0) < LIVE_MS);
const pupilHw = (c, uid) => (c.hw || []).map((h) => ({ id: h.id, t: h.t, u: h.u, due: h.due, done: (h.d || []).includes(uid) }));

// deps: {users: {get, put}, classes: {get(code), put(item), remove(code)}}
export async function classRoute({ method, path, body, item, users, classes }) {
  const isTeacher = item.role === "teacher";
  const mine = async (code) => {
    const c = await classes.get(normCode(code));
    if (!c || (c.t !== item.uid && !(c.co || []).includes(item.uid))) throw new ClassProblem(404, "no_class");
    return c;
  };
  const owned = async (code) => { const c = await mine(code); if (c.t !== item.uid) throw new ClassProblem(403, "owner_only"); return c; };
  if (path === "/classes" && method === "GET") {
    if (isTeacher) {
      const out = [];
      for (const code of item.classes || []) {
        const c = await classes.get(code);
        if (!c) continue;
        const pupils = [];
        for (const uid of c.p || []) { const r = await users.get(uid); if (r) pupils.push(pupilCard(r)); }
        const teachers = [];
        for (const uid of [c.t, ...(c.co || [])]) { const r = uid === item.uid ? item : await users.get(uid); if (r) teachers.push({ uid, name: tname(r), own: uid === c.t, me: uid === item.uid }); }
        out.push({ code, name: c.n, at: c.at, pupils, own: c.t === item.uid, teachers, hw: (c.hw || []).map((h) => ({ id: h.id, t: h.t, u: h.u, due: h.due, at: h.at, d: (h.d || []).filter((u) => (c.p || []).includes(u)) })) });
      }
      return { classes: out };
    }
    const joined = [];
    for (const code of item.cls || []) {
      const c = await classes.get(code);
      if (!c) continue;
      const t = await users.get(c.t);
      joined.push({ code, name: c.n, teacher: t ? t.nick : "", hw: pupilHw(c, item.uid), ...(liveOn(c) ? { live: c.live } : {}) });
    }
    return { joined };
  }
  if (method !== "POST") throw new ClassProblem(404, "not_found");
  if (path === "/classes/join") {
    if (item.role !== "student" && item.role) throw new ClassProblem(403, "pupils_only");
    const code = normCode(body.code);
    const c = code.length === 6 && await classes.get(code);
    if (!c) throw new ClassProblem(404, "no_class");
    c.p = c.p || [];
    if (!c.p.includes(item.uid)) {
      if (c.p.length >= MAX_PUPILS) throw new ClassProblem(409, "class_full");
      if ((item.cls || []).length >= MAX_JOINED) throw new ClassProblem(409, "too_many");
      c.p.push(item.uid);
      await classes.put(c);
    }
    item.cls = [...new Set([...(item.cls || []), code])];
    await users.put(item);
    const t = await users.get(c.t);
    return { joined: { code, name: c.n, teacher: t ? t.nick : "" } };
  }
  if (path === "/classes/leave") {
    const code = normCode(body.code);
    const c = await classes.get(code);
    if (c && c.p) { c.p = c.p.filter((u) => u !== item.uid); await classes.put(c); }
    item.cls = (item.cls || []).filter((x) => x !== code);
    await users.put(item);
    return { left: code };
  }
  if (path === "/classes/hw/done") {   // a pupil ticks (or unticks) a piece of homework
    const c = await classes.get(normCode(body.code));
    if (!c || !(c.p || []).includes(item.uid)) throw new ClassProblem(404, "no_class");
    const h = (c.hw || []).find((x) => x.id === body.id);
    if (!h) throw new ClassProblem(404, "no_hw");
    h.d = (h.d || []).filter((u) => u !== item.uid);
    if (body.done) h.d.push(item.uid);
    await classes.put(c);
    return { hw: pupilHw(c, item.uid) };
  }
  if (!isTeacher) throw new ClassProblem(403, "not_teacher");
  if (path === "/classes/hw/add") {
    const c = await mine(body.code), t = clean(body.t, 100);
    if (!t || !isDate(body.due)) throw new ClassProblem(400, "bad_hw");
    const old = new Date(Date.now() - 120 * 864e5).toISOString().slice(0, 10);
    c.hw = (c.hw || []).filter((h) => h.due >= old).slice(-(MAX_HW - 1));
    const h = { id: crypto.randomBytes(5).toString("hex"), t, u: cleanUrl(body.u), due: body.due, at: Date.now(), d: [] };
    c.hw.push(h); await classes.put(c);
    return { hw: h };
  }
  if (path === "/classes/live") {   // a teacher tells the class a game or live lesson is on (game: "" to stop)
    const c = await mine(body.code), g = String(body.game || "").replace(/\D/g, "").slice(0, 6);
    if (g.length === 6) c.live = { g, t: clean(body.t, 80) || "A live game", by: tname(item), at: Date.now() };
    else if (!body.only || (c.live && c.live.g === String(body.only))) delete c.live;
    await classes.put(c);
    return { live: c.live || null };
  }
  if (path === "/classes/hw/del") {
    const c = await mine(body.code);
    c.hw = (c.hw || []).filter((h) => h.id !== body.id); await classes.put(c);
    return { deleted: body.id };
  }
  if (path === "/classes/invite") {   // the owner makes (or remakes) a link for another teacher
    const c = await owned(body.code);
    c.k = crypto.randomBytes(6).toString("base64url"); await classes.put(c);
    return { code: c.sk, key: c.k };
  }
  if (path === "/classes/cojoin") {   // another teacher opens the link
    const code = normCode(body.code), c = code.length === 6 && await classes.get(code);
    if (!c || !c.k || body.key !== c.k) throw new ClassProblem(404, "no_class");
    if (c.t !== item.uid && !(c.co || []).includes(item.uid)) {
      if ((c.co || []).length >= MAX_CO) throw new ClassProblem(409, "too_many");
      if ((item.classes || []).length >= MAX_CLASSES) throw new ClassProblem(409, "too_many");
      c.co = [...(c.co || []), item.uid]; await classes.put(c);
      item.classes = [...new Set([...(item.classes || []), code])]; await users.put(item);
    }
    return { joined: { code, name: c.n } };
  }
  if (path === "/classes/unshare") {   // the owner removes a teacher, or a teacher leaves a shared class
    const c = await mine(body.code), who = String(body.uid || item.uid);
    if (who !== item.uid && c.t !== item.uid) throw new ClassProblem(403, "owner_only");
    if (who === c.t) throw new ClassProblem(400, "owner_stays");
    c.co = (c.co || []).filter((u) => u !== who); await classes.put(c);
    const r = who === item.uid ? item : await users.get(who);
    if (r) { r.classes = (r.classes || []).filter((x) => x !== c.sk); await users.put(r); }
    return { removed: who };
  }
  if (path === "/classes/new") {
    const name = clean(body.name, 40);
    if (!name) throw new ClassProblem(400, "bad_name");
    if ((item.classes || []).length >= MAX_CLASSES) throw new ClassProblem(409, "too_many");
    let code;
    for (let i = 0; i < 8 && !code; i++) { const c = newCode(); if (!(await classes.get(c))) code = c; }
    if (!code) throw new ClassProblem(500, "server");
    await classes.put({ sk: code, t: item.uid, n: name, p: [], at: Date.now() });
    item.classes = [...(item.classes || []), code];
    await users.put(item);
    return { class: { code, name, at: Date.now(), pupils: [] } };
  }
  if (path === "/classes/rename") {
    const c = await owned(body.code), name = clean(body.name, 40);
    if (!name) throw new ClassProblem(400, "bad_name");
    c.n = name; await classes.put(c);
    return { code: c.sk, name };
  }
  if (path === "/classes/remove") {   // take one pupil out of a class
    const c = await mine(body.code), pid = String(body.pid || "");
    c.p = (c.p || []).filter((u) => u !== pid); await classes.put(c);
    const r = pid && await users.get(pid);
    if (r && r.cls) { r.cls = r.cls.filter((x) => x !== c.sk); await users.put(r); }
    return { removed: pid };
  }
  if (path === "/classes/delete") {
    const c = await owned(body.code);
    await dropClass(c, users, classes);
    item.classes = (item.classes || []).filter((x) => x !== c.sk);
    await users.put(item);
    return { deleted: c.sk };
  }
  throw new ClassProblem(404, "not_found");
}

async function dropClass(c, users, classes) {
  for (const uid of c.co || []) {
    const r = await users.get(uid);
    if (r && r.classes) { r.classes = r.classes.filter((x) => x !== c.sk); await users.put(r); }
  }
  for (const uid of c.p || []) {
    const r = await users.get(uid);
    if (r && r.cls) { r.cls = r.cls.filter((x) => x !== c.sk); await users.put(r); }
  }
  await classes.remove(c.sk);
}

// When an account is deleted: take a pupil out of their classes, or delete a teacher's classes.
export async function forgetUser(item, users, classes) {
  if (!item || !classes) return;
  for (const code of item.cls || []) {
    const c = await classes.get(code);
    if (c && c.p) { c.p = c.p.filter((u) => u !== item.uid); await classes.put(c); }
  }
  for (const code of item.classes || []) {
    const c = await classes.get(code);
    if (c && c.t === item.uid) await dropClass(c, users, classes);
    else if (c && (c.co || []).includes(item.uid)) { c.co = c.co.filter((u) => u !== item.uid); await classes.put(c); }
  }
}
