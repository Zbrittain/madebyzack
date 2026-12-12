// Local test for Zack's admin settings: node backend/api/test-settings.mjs  (no AWS needed)
import assert from "node:assert/strict";
const api = await import("./index.mjs");
const { DEFAULTS, cleanSettings } = await import("./settings.mjs");
const keys = api.deriveKeys("test-secret");
const nowS = Math.floor(Date.now() / 1000), Y = 365 * 86400;
const users = new Map([["T", { uid: "T", nick: "Logic Owl 11", role: "teacher", admin: true, expires: nowS + Y }],
  ["T2", { uid: "T2", nick: "Byte Bee 3", role: "teacher", expires: nowS + Y - 40 * 86400 }], ["S", { uid: "S", nick: "Pixel Fox 2", expires: nowS + Y - 10 * 86400, saved: 1 }]]);
let rows = new Map(), t = 1000;
const settings = {
  get: async () => rows.get("now") || null,
  put: async (i) => rows.set("now", i),
  history: async () => [...rows.entries()].filter(([k]) => k.startsWith("h#")).map(([sk, v]) => ({ sk, ...v })).sort((a, b) => b.sk.localeCompare(a.sk)),
  pushHistory: async (i) => rows.set("h#" + String(t++).padStart(15, "0"), i),
  removeHistory: async (sk) => rows.delete(sk),
};
const handler = api.makeHandler({
  keys: async () => keys, fetchJson: async () => ({ keys: [] }),
  db: { get: async (u) => users.get(u) && { ...users.get(u) }, put: async (i) => users.set(i.uid, i), remove: async (u) => users.delete(u), counts: async () => [...users.values()] },
  settings, games: { getMeta: async () => null },
});
const call = async (who, path, body, method = "POST") => {
  const r = await handler({ requestContext: { http: { method } }, rawPath: path, body: body ? JSON.stringify(body) : undefined, headers: who ? { authorization: "Bearer " + api.makeSession(keys, who) } : {} });
  return { status: r.statusCode, ...JSON.parse(r.body) };
};
// Nothing saved yet: everyone gets the defaults, codes never public
let r = await call(null, "/settings", null, "GET");
assert.equal(r.status, 200); assert.equal(r.settings.prices.pro_m, 2.99); assert.equal(r.settings.codes, undefined);
// Only admins
assert.equal((await call(null, "/admin/settings", null, "GET")).status, 401);
assert.equal((await call("T2", "/admin/settings", null, "GET")).status, 403);
assert.equal((await call("S", "/admin/overview", null, "GET")).status, 403);
r = await call("T", "/admin/settings", null, "GET"); assert.equal(r.canUndo, false); assert.deepEqual(r.settings, cleanSettings(DEFAULTS));
// Save a banner and switch Paint Rush off
const s1 = { ...r.settings, banner: { on: true, text: "Exams start Monday", link: "/exam/" }, games_off: ["paint", "nope"] };
r = await call("T", "/admin/settings", { settings: s1, what: "Banner" });
assert.equal(r.status, 200); assert.deepEqual(r.settings.games_off, ["paint"]); assert.equal(r.saved.what, "Banner");
r = await call(null, "/settings", null, "GET"); assert.equal(r.settings.banner.text, "Exams start Monday");
// Character style: public, checked (2026-12-12)
assert.equal(r.settings.avatar_style, "A");
r = await call("T", "/admin/settings", { settings: { ...s1, avatar_style: "B" }, what: "Character style" }); assert.equal(r.settings.avatar_style, "B");
r = await call(null, "/settings", null, "GET"); assert.equal(r.settings.avatar_style, "B");
r = await call("T", "/admin/settings", { settings: { ...s1, avatar_style: "<b>" }, what: "Character style" }); assert.equal(r.settings.avatar_style, "A");
await call("T", "/admin/settings/undo"); r = await call("T", "/admin/settings/undo"); assert.equal(r.settings.avatar_style, "A"); assert.equal(r.saved.what, "Banner");
// A switched-off game can't start
r = await call("T", "/game/create", { mode: "paint" }); assert.equal(r.status, 403); assert.equal(r.error, "game_off");
// Bad values are refused
assert.equal((await call("T", "/admin/settings", { settings: { ...s1, banner: { on: true, text: "x", link: "javascript:alert(1)" } } })).status, 400);
assert.equal((await call("T", "/admin/settings", { settings: { ...s1, prices: { ...s1.prices, pro_m: -1 } } })).status, 400);
assert.equal((await call("T", "/admin/settings", { settings: { ...s1, codes: [{ code: "x", kind: "pct", amount: 10 }] } })).status, 400);
// Discount codes: admin sees them, public doesn't
r = await call("T", "/admin/settings", { settings: { ...s1, codes: [{ code: "launch25", kind: "pct", amount: 25, plans: ["pro"], max_uses: 100, ends: "2027-09-30" }] }, what: "Discount codes" });
assert.equal(r.settings.codes[0].code, "LAUNCH25"); assert.equal(r.undo[0].what, "Discount codes");
r = await call(null, "/settings", null, "GET"); assert.equal(r.settings.codes, undefined);
// Undo goes back one step at a time
r = await call("T", "/admin/settings/undo"); assert.equal(r.settings.codes.length, 0); assert.equal(r.settings.banner.text, "Exams start Monday"); assert.equal(r.saved.what, "Banner");
r = await call("T", "/admin/settings/undo"); assert.equal(r.settings.banner.on, false); assert.equal(r.canUndo, false);
assert.equal((await call("T", "/admin/settings/undo")).status, 409);
// Reset, then undo the reset
await call("T", "/admin/settings", { settings: s1, what: "Banner" });
r = await call("T", "/admin/settings/reset"); assert.equal(r.settings.banner.on, false);
r = await call("T", "/admin/settings/undo"); assert.equal(r.settings.banner.on, true);
// Store broken: the site still works on the defaults
settings.get = async () => { throw new Error("down"); };
r = await call(null, "/settings", null, "GET"); assert.equal(r.status, 200); assert.equal(r.settings.banner.on, false);
// Overview: counts only
r = await call("T", "/admin/overview", null, "GET");
assert.deepEqual([r.overview.teachers, r.overview.pupils, r.overview.week, r.overview.month, r.overview.characters], [2, 1, 1, 2, 1]);
assert.equal(JSON.stringify(r).includes("Pixel Fox"), false);
console.log("settings tests passed");
