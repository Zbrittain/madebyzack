// Classes (Zack, 2026-12-11): a teacher makes a class and gets a 6 letter code. Signed-in pupils type the
// code at /join/ and appear in the teacher's list at /classes/, where the teacher can open each pupil's progress.
// Storage: one item per class in the games table, pk "cls", sk = code: {t: teacher uid, n: name, p: [pupil uids], at}.
// The teacher's user record keeps item.classes = [codes]; a pupil's keeps item.cls = [codes].
// Only nicknames, characters and progress are shown to the teacher: no names or emails (pupils have none here).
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

// deps: {users: {get, put}, classes: {get(code), put(item), remove(code)}}
export async function classRoute({ method, path, body, item, users, classes }) {
  const isTeacher = item.role === "teacher";
  const mine = async (code) => {
    const c = await classes.get(normCode(code));
    if (!c || c.t !== item.uid) throw new ClassProblem(404, "no_class");
    return c;
  };
  if (path === "/classes" && method === "GET") {
    if (isTeacher) {
      const out = [];
      for (const code of item.classes || []) {
        const c = await classes.get(code);
        if (!c) continue;
        const pupils = [];
        for (const uid of c.p || []) { const r = await users.get(uid); if (r) pupils.push(pupilCard(r)); }
        out.push({ code, name: c.n, at: c.at, pupils });
      }
      return { classes: out };
    }
    const joined = [];
    for (const code of item.cls || []) {
      const c = await classes.get(code);
      if (!c) continue;
      const t = await users.get(c.t);
      joined.push({ code, name: c.n, teacher: t ? t.nick : "" });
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
  if (!isTeacher) throw new ClassProblem(403, "not_teacher");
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
    const c = await mine(body.code), name = clean(body.name, 40);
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
    const c = await mine(body.code);
    await dropClass(c, users, classes);
    item.classes = (item.classes || []).filter((x) => x !== c.sk);
    await users.put(item);
    return { deleted: c.sk };
  }
  throw new ClassProblem(404, "not_found");
}

async function dropClass(c, users, classes) {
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
  }
}
