// Local test for teacher reports: node backend/api/test-reports.mjs  (no AWS needed)
import assert from "node:assert/strict";
const api = await import("./index.mjs");
const { memoryReports } = await import("./reports.mjs");
const keys = api.deriveKeys("test-secret");
const users = new Map([["T", { uid: "T", nick: "Logic Owl 11", role: "teacher", admin: true }], ["T2", { uid: "T2", nick: "Byte Bee 3", role: "teacher" }], ["S", { uid: "S", nick: "Pixel Fox 2" }]]);
const handler = api.makeHandler({
  keys: async () => keys, fetchJson: async () => ({ keys: [] }),
  db: { get: async (u) => users.get(u) && { ...users.get(u) }, put: async (i) => users.set(i.uid, i), remove: async (u) => users.delete(u) },
  reports: memoryReports(),
});
const call = async (who, path, body) => {
  const r = await handler({ requestContext: { http: { method: "POST" } }, rawPath: path, body: JSON.stringify(body || {}), headers: who ? { authorization: "Bearer " + api.makeSession(keys, who) } : {} });
  return { status: r.statusCode, ...JSON.parse(r.body) };
};
let r = await call(null, "/reports/add", { kind: "bug", text: "x" }); assert.equal(r.status, 401);
r = await call("S", "/reports/add", { kind: "bug", text: "x" }); assert.equal(r.status, 403);
r = await call("S", "/reports/list"); assert.equal(r.status, 403);
r = await call("T", "/reports/add", { kind: "nope", text: "x" }); assert.equal(r.status, 400);
r = await call("T", "/reports/add", { kind: "bug", text: "   " }); assert.equal(r.status, 400);
r = await call("T", "/reports/add", { kind: "bug", text: "Typo in RAM", page: "/gcse/1/1.2.1/", title: "Memory", section: "RAM", quote: "Ram is" });
assert.equal(r.status, 200); const first = r.report.id;
assert.equal(r.report.by, "Logic Owl 11");
await new Promise((ok) => setTimeout(ok, 3));
r = await call("T", "/reports/add", { kind: "idea", text: "Add a RAM game", page: "javascript:alert(1)" });
assert.equal(r.report.page, "/");
r = await call("T2", "/reports/list"); assert.equal(r.status, 403);
r = await call("T2", "/reports/add", { kind: "bug", text: "y" }); assert.equal(r.added, true);
await call("T", "/reports/delete", { id: r.report.id });
r = await call("T", "/reports/list"); assert.equal(r.reports.length, 2); assert.equal(r.reports[0].kind, "idea");
r = await call("T", "/reports/done", { id: first, done: true }); assert.equal(r.status, 200);
r = await call("T", "/reports/list"); assert.equal(r.reports[1].id, first); assert.equal(r.reports[1].done, 1);
r = await call("T", "/reports/done", { id: "r#0000000000000#abcdefg", done: true }); assert.equal(r.status, 404);
r = await call("T", "/reports/done", { id: "bad" }); assert.equal(r.status, 400);
const img = "data:image/jpeg;base64," + "A".repeat(4000);
r = await call("T", "/reports/add", { kind: "bug", text: "Broken", shot: "data:text/html;base64,AAAA" }); assert.equal(r.status, 413);
r = await call("T", "/reports/add", { kind: "bug", text: "Broken", shot: "data:image/jpeg;base64," + "A".repeat(400000) }); assert.equal(r.status, 413);
r = await call("T", "/reports/add", { kind: "bug", text: "Broken", shot: img, where: "Game: Bug Hunt\nQuestion 3", view: "1280x720" });
assert.equal(r.status, 200); assert.equal(r.report.shot, 1); assert.equal(r.report.where, "Game: Bug Hunt\nQuestion 3"); const withShot = r.report.id;
r = await call("T", "/reports/list"); assert.equal(r.reports.length, 3); assert.ok(r.reports.every((x) => !x.img));
r = await call("S", "/reports/shot", { id: withShot }); assert.equal(r.status, 403);
r = await call("T", "/reports/shot", { id: withShot }); assert.equal(r.status, 200); assert.equal(r.img, img);
r = await call("T", "/reports/shot", { id: first }); assert.equal(r.status, 404);
r = await call("T", "/reports/delete", { id: withShot }); assert.equal(r.status, 200);
r = await call("T", "/reports/shot", { id: withShot }); assert.equal(r.status, 404);
r = await call("T", "/reports/delete", { id: first }); assert.equal(r.status, 200);
r = await call("T", "/reports/list"); assert.equal(r.reports.length, 1);
// several at once, archive, edit, picked area
const a1 = (await call("T", "/reports/add", { kind: "bug", text: "A1", area: "Picked area: x 10, y 20, 300 x 200 px" })).report;
assert.equal(a1.area, "Picked area: x 10, y 20, 300 x 200 px");
const a2 = (await call("T", "/reports/add", { kind: "bug", text: "A2" })).report;
r = await call("T", "/reports/done", { ids: [a1.id, a2.id], done: true }); assert.equal(r.count, 2);
r = await call("T", "/reports/archive", { ids: [a1.id, a2.id], archived: true }); assert.equal(r.count, 2);
r = await call("T2", "/reports/archive", { ids: [a1.id], archived: true }); assert.equal(r.status, 403);
r = await call("T", "/reports/archive", { ids: [] }); assert.equal(r.status, 400);
r = await call("T", "/reports/list"); assert.ok(r.reports.filter((x) => x.archived && x.done).length === 2);
r = await call("T", "/reports/edit", { id: a1.id, kind: "idea", text: "  New words ", section: "Top" }); assert.equal(r.status, 200);
r = await call("T", "/reports/edit", { id: a1.id, kind: "idea", text: "" }); assert.equal(r.status, 400);
r = await call("T2", "/reports/edit", { id: a1.id, kind: "idea", text: "x" }); assert.equal(r.status, 403);
r = await call("T", "/reports/list"); const e1 = r.reports.find((x) => x.id === a1.id);
assert.equal(e1.text, "New words"); assert.equal(e1.kind, "idea"); assert.equal(e1.section, "Top"); assert.ok(e1.editedAt);
r = await call("T", "/reports/delete", { ids: [a1.id, a2.id] }); assert.equal(r.status, 200);
r = await call("T", "/reports/list"); assert.equal(r.reports.length, 1);
// Google Sheet feed
const get = (path, q) => handler({ requestContext: { http: { method: "GET" }, domainName: "api.test" }, rawPath: path, queryStringParameters: q, headers: {} });
r = await call("S", "/reports/sheetlink"); assert.equal(r.status, 403);
r = await call("T", "/reports/sheetlink"); assert.equal(r.status, 200); assert.ok(r.link.includes("/reports/sheet?k="));
const k = new URL(r.link).searchParams.get("k");
let g = await get("/reports/sheet", { k: "wrong" }); assert.equal(g.statusCode, 403);
g = await get("/reports/sheet", {}); assert.equal(g.statusCode, 403);
await call("T", "/reports/add", { kind: "bug", text: "Says \"hi\", then\n=breaks", page: "/x/", shot: img });
g = await get("/reports/sheet", { k }); assert.equal(g.statusCode, 200); assert.match(g.headers["content-type"], /text\/csv/);
const lines = g.body.trim().split("\n"); assert.ok(lines[0].startsWith("Date,Type,Report"));
assert.ok(g.body.includes('"Says ""hi"", then\n=breaks"')); assert.ok(g.body.includes("https://madebyzack.co.uk/x/"));
const pic = /https:\/\/api\.test\/reports\/pic\?[^,\n]+/.exec(g.body)[0];
const pq = Object.fromEntries(new URL(pic).searchParams);
g = await get("/reports/pic", pq); assert.equal(g.statusCode, 200); assert.equal(g.isBase64Encoded, true); assert.equal(g.headers["content-type"], "image/jpeg");
g = await get("/reports/pic", { ...pq, k: "nope" }); assert.equal(g.statusCode, 403);
// Claude's read link
r = await call("T2", "/reports/claudelink"); assert.equal(r.status, 403);
r = await call("T", "/reports/claudelink"); assert.equal(r.status, 200);
const ck = new URL(r.link).searchParams.get("k");
g = await get("/reports/claude", { k: "nope" }); assert.equal(g.statusCode, 403);
g = await get("/reports/claude", { k: ck }); assert.equal(g.statusCode, 200); assert.match(g.body, /BUG \(to do\)/);
const cid = /id: (r#\S+)/.exec(g.body)[1];
const cpic = /Picture: (\S+)/.exec(g.body)[1];
g = await get("/reports/pic", Object.fromEntries(new URL(cpic).searchParams)); assert.equal(g.statusCode, 200);
const post = (path, q, body) => handler({ requestContext: { http: { method: "POST" }, domainName: "api.test" }, rawPath: path, queryStringParameters: q, body: JSON.stringify(body), headers: {} });
g = await post("/reports/claude", { k: "nope" }, { id: cid }); assert.equal(g.statusCode, 403);
g = await post("/reports/claude", { k: ck }, { id: cid }); assert.equal(g.statusCode, 200);
g = await get("/reports/claude", { k: ck }); assert.ok(!g.body.includes(cid));
g = await get("/reports/claude", { k: ck, all: "1" }); assert.ok(g.body.includes(cid + "\n") || g.body.includes(cid));
console.log("reports: all good");
