// Local test for the host PIN: node backend/api/test-hostpin.mjs  (no AWS needed)
import assert from "node:assert/strict";
process.env.HOST_PIN = "11112222";   // a made-up test PIN, not the real one
const api = await import("./index.mjs");
const { memoryGames, hostPassOk } = await import("./games.mjs");
const keys = api.deriveKeys("test-secret");
const handler = api.makeHandler({
  keys: async () => keys, fetchJson: async () => ({ keys: [] }),
  db: { get: async () => null, put: async () => {}, remove: async () => {} }, games: memoryGames(),
});
const call = async (path, body, tok) => {
  const r = await handler({ requestContext: { http: { method: "POST" } }, rawPath: path, body: JSON.stringify(body || {}), headers: tok ? { authorization: "Bearer " + tok } : {} });
  return { status: r.statusCode, ...JSON.parse(r.body) };
};
const Q = [1, 2, 3].map((i) => ({ q: "Q" + i, a: ["A", "B", "C", "D"], c: 0 }));
const g = await call("/game/guest"); assert.equal(g.status, 200);
let r = await call("/game/hostpin", { pin: "12345678" }); assert.equal(r.status, 403); assert.equal(r.error, "bad_pin");
r = await call("/game/hostpin", {}); assert.equal(r.status, 403);
r = await call("/game/create", { questions: Q }, g.token); assert.equal(r.status, 403); assert.equal(r.error, "pin_needed");
r = await call("/game/create", { questions: Q, hostPass: "9999999999.fake" }, g.token); assert.equal(r.status, 403);
r = await call("/game/hostpin", { pin: "11112222" }); assert.equal(r.status, 200); const pass = r.pass;
assert.ok(hostPassOk(keys, pass)); assert.ok(!hostPassOk(keys, pass, Date.now() + 13 * 3600e3));   // runs out after 12 hours
r = await call("/game/create", { questions: Q, hostPass: pass }, g.token); assert.equal(r.status, 200); assert.match(r.code, /^\d{6}$/);
console.log("host PIN tests passed");
