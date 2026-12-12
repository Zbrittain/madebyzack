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
// one id (body.id) or several ticked on /reports/ (body.ids, up to 200)
const cleanIds = (body) => {
  const list = Array.isArray(body.ids) ? body.ids : [body.id];
  if (!list.length || list.length > 200) throw new ReportProblem(400, "bad_request");
  return [...new Set(list.map(cleanId))];
};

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

// path is /reports/add, /list, /done, /archive, /edit, /shot or /delete (done, archive and delete take id or ids); user is the signed-in user's record
export async function reportRoute({ path, body, user, store }) {
  if (!user) throw new ReportProblem(401, "signed_out");
  if (user.role !== "teacher") throw new ReportProblem(403, "not_teacher");
  // any teacher can send a report; only admins (Zack) can see and sort the list (admin area, 2026-12-09)
  if (path !== "/reports/add" && !(user.admin || user.owner)) throw new ReportProblem(403, "not_admin");
  if (path === "/reports/add") {
    const kind = String(body.kind || "");
    const text = clip(body.text, 3000);
    if (!KINDS.includes(kind) || !text) throw new ReportProblem(400, "bad_request");
    let page = clip(body.page, 300);
    if (!/^\/[^\s]*$/.test(page)) page = "/";
    const at = Date.now();
    const item = { id: `r#${at}#${crypto.randomBytes(6).toString("base64url")}`, kind, text, page,
                   title: clip(body.title, 200), section: clip(body.section, 200), quote: clip(body.quote, 1500),
                   where: clip(body.where, 1200), view: clip(body.view, 40), area: clip(body.area, 800), by: clip(user.nick, 60), at, done: 0 };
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
    const ids = cleanIds(body), now = Date.now();
    let found = 0;
    for (const id of ids) if (await store.update(id, { done: body.done ? 1 : 0, doneAt: body.done ? now : 0 })) found++;
    if (!found) throw new ReportProblem(404, "not_found");
    return { done: !!body.done, count: found };
  }
  if (path === "/reports/archive") {   // archived reports are kept but hidden from To do and Done
    const ids = cleanIds(body);
    let found = 0;
    for (const id of ids) if (await store.update(id, { archived: body.archived ? 1 : 0 })) found++;
    if (!found) throw new ReportProblem(404, "not_found");
    return { archived: !!body.archived, count: found };
  }
  if (path === "/reports/edit") {   // change the words, the kind or the part of the page of a saved report
    const id = cleanId(body.id), kind = String(body.kind || ""), text = clip(body.text, 3000);
    if (!KINDS.includes(kind) || !text) throw new ReportProblem(400, "bad_request");
    const fields = { kind, text, section: clip(body.section, 200), editedAt: Date.now() };
    if (!(await store.update(id, fields))) throw new ReportProblem(404, "not_found");
    return { edited: true, report: fields };
  }
  if (path === "/reports/shot") {
    const img = await store.getShot(cleanId(body.id));
    if (!img) throw new ReportProblem(404, "not_found");
    return { img };
  }
  if (path === "/reports/delete") {
    for (const id of cleanIds(body)) { await store.remove(id); await store.removeShot(id); }
    return { deleted: true };
  }
  throw new ReportProblem(404, "not_found");
}

// ---- Google Sheet feed ----------------------------------------------------------
// Zack's Google Sheet reads every report with =IMPORTDATA(<feed link>) (Google refreshes it about once an hour).
// The link carries a key made from the site's secret, so only someone with the link can read the list.
// A signed-in teacher gets the link from POST /reports/sheetlink (button on /reports/).
const SITE = "https://madebyzack.co.uk";
const csvCell = (v) => { const s = String(v == null ? "" : v).replace(/\r/g, ""); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };   // IMPORTDATA never runs formulas
const ukTime = (ms) => ms ? new Date(ms).toLocaleString("en-GB", { timeZone: "Europe/London", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).replace(",", "") : "";

export function reportsCsv(list, picLink) {
  const rows = [...list].sort((a, b) => b.at - a.at);
  const head = ["Date", "Type", "Report", "Page", "Page link", "Part of page", "Highlighted text", "On screen", "Screen size", "By", "Picture", "Done", "Done date", "Picked area"];
  const out = rows.map((r) => [ukTime(r.at), r.kind === "bug" ? "Bug" : "Addition", r.text, r.title || "", SITE + (r.page || "/"), r.section || "",
    r.quote || "", r.where || "", r.view || "", r.by || "", r.shot ? picLink(r.id) : "", r.archived ? "Archived" : r.done ? "Done" : "To do", r.done ? ukTime(r.doneAt) : "", r.area || ""]);
  return [head, ...out].map((row) => row.map(csvCell).join(",")).join("\n") + "\n";
}

// ---- Claude's own read link (2026-12-12, Zack: "an easier way for you to see/track these") -------------------
// GET /reports/claude?k=<claudeKey> gives the reports as plain text, each with a picture link; POST with {id|ids}
// ticks them done. Served through the "reads" API Gateway address (execute-api...amazonaws.com, api.yaml ReadApi),
// because Claude's cloud sessions can reach that host but not the Lambda URL or the site. Zack copies the link once
// with "Copy the link for Claude" on /admin/reports/; it is saved in the project's private memory.
export function claudeKey(secretKey) {
  return crypto.createHmac("sha256", secretKey).update("madebyzack/reports-claude").digest("base64url").slice(0, 32);
}
export function reportsText(list, { all = false, picLink }) {
  const rows = list.filter((r) => all || (!r.done && !r.archived)).sort((a, b) => b.at - a.at);
  const state = (r) => r.archived ? "archived" : r.done ? "done" : "to do";
  return `MadeByZack teacher reports: ${rows.length} ${all ? "in all" : "to do"} (newest first). ` +
    `Tick one done: POST this same address with JSON {"id": "<id>"} (or {"ids": [...]}).\n\n` +
    rows.map((r, i) => [
      `${i + 1}. ${r.kind === "bug" ? "BUG" : "ADDITION"} (${state(r)})  id: ${r.id}`,
      `   Page: ${r.title || ""} ${SITE}${r.page || "/"}`,
      r.section && `   Part of page: ${r.section}`,
      r.quote && `   Highlighted: "${r.quote.replace(/\s+/g, " ")}"`,
      r.where && `   On screen: ${r.where.replace(/\n/g, "\n     ")}`,
      r.view && `   Screen size: ${r.view}`,
      r.area && `   ${r.area.replace(/\n/g, "\n   ")}`,
      r.shot && `   Picture${r.area ? " (picked area)" : ""}: ${picLink(r.id)}`,
      `   ${String(r.text).replace(/\n/g, "\n   ")}`,
      `   Reported ${ukTime(r.at)}${r.by ? " by " + r.by : ""}${r.editedAt ? ", edited " + ukTime(r.editedAt) : ""}${r.done ? ", done " + ukTime(r.doneAt) : ""}`,
    ].filter(Boolean).join("\n")).join("\n\n") + "\n";
}

export function sheetKey(secretKey) {
  return crypto.createHmac("sha256", secretKey).update("madebyzack/reports-sheet").digest("base64url").slice(0, 32);
}
export const keyOk = (want, got) => { const a = Buffer.from(String(want)), b = Buffer.from(String(got || "")); return a.length === b.length && crypto.timingSafeEqual(a, b); };
export function shotBytes(img) {
  const m = /^data:(image\/(?:jpeg|png|webp));base64,(.+)$/.exec(img || "");
  return m ? { type: m[1], b64: m[2] } : null;
}
