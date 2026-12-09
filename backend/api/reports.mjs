// Teacher reports: a bug, or an idea for something to add, on a page of the site.
// Teachers only. Kept until a teacher deletes them (no time limit).
// Storage (see index.mjs): { add(item), list(), update(id, fields), remove(id), addShot(id, img), getShot(id), removeShot(id) }
// A report can carry a small screenshot of the page (a JPEG data URL made in the browser, assets/reports.js).
// Screenshots are kept apart from the reports (pk "reportshots") so the list stays quick; /reports/shot fetches one.
import crypto from "node:crypto";

export class ReportProblem extends Error {
  constructor(status, code) { super(code); this.status = status; this.code = code; }
}

const KINDS = ["bug", "idea"];
const SHOT_MAX = 350000;   // characters of data URL (about 260 KB of picture); DynamoDB items must stay under 400 KB
const SHOT_RE = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
const clip = (v, n) => String(v == null ? "" : v).replace(/\r/g, "").trim().slice(0, n);
const cleanId = (v) => { const id = String(v || ""); if (!/^r#\d{13}#[A-Za-z0-9_-]{6,12}$/.test(id)) throw new ReportProblem(400, "bad_request"); return id; };

export function memoryReports() {
  const m = new Map();
  return {
    add: async (item) => { m.set(item.id, { ...item }); },
    addShot: async (id, img) => { m.set("shot:" + id, img); },
    getShot: async (id) => m.get("shot:" + id) || null,
    removeShot: async (id) => { m.delete("shot:" + id); },
    list: async () => [...m.entries()].filter(([k]) => !k.startsWith("shot:")).map(([, x]) => ({ ...x })),
    update: async (id, fields) => { if (!m.has(id)) return false; Object.assign(m.get(id), fields); return true; },
    remove: async (id) => { m.delete(id); },
  };
}

// path is /reports/add, /reports/list, /reports/done or /reports/delete; user is the signed-in user's record
export async function reportRoute({ path, body, user, store }) {
  if (!user) throw new ReportProblem(401, "signed_out");
  if (user.role !== "teacher") throw new ReportProblem(403, "not_teacher");
  if (path === "/reports/add") {
    const kind = String(body.kind || "");
    const text = clip(body.text, 3000);
    if (!KINDS.includes(kind) || !text) throw new ReportProblem(400, "bad_request");
    let page = clip(body.page, 300);
    if (!/^\/[^\s]*$/.test(page)) page = "/";
    const at = Date.now();
    const item = { id: `r#${at}#${crypto.randomBytes(6).toString("base64url")}`, kind, text, page,
                   title: clip(body.title, 200), section: clip(body.section, 200), quote: clip(body.quote, 1500),
                   where: clip(body.where, 1200), view: clip(body.view, 40), by: clip(user.nick, 60), at, done: 0 };
    const img = typeof body.shot === "string" ? body.shot : "";
    if (img && (img.length > SHOT_MAX || !SHOT_RE.test(img))) throw new ReportProblem(413, "bad_shot");
    if (img) item.shot = 1;
    if (img) await store.addShot(item.id, img);
    await store.add(item);
    return { added: true, report: item };
  }
  if (path === "/reports/list") {
    const all = await store.list();
    all.sort((a, b) => (a.done - b.done) || (b.at - a.at));   // to do first, newest first
    return { reports: all };
  }
  if (path === "/reports/done") {
    const ok = await store.update(cleanId(body.id), { done: body.done ? 1 : 0, doneAt: body.done ? Date.now() : 0 });
    if (!ok) throw new ReportProblem(404, "not_found");
    return { done: !!body.done };
  }
  if (path === "/reports/shot") {
    const img = await store.getShot(cleanId(body.id));
    if (!img) throw new ReportProblem(404, "not_found");
    return { img };
  }
  if (path === "/reports/delete") {
    const id = cleanId(body.id);
    await store.remove(id);
    await store.removeShot(id);
    return { deleted: true };
  }
  throw new ReportProblem(404, "not_found");
}
