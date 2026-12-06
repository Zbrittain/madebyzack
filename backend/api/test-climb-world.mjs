// Checks the Cloud Climb world (assets/climb.js) against the game's own jump physics:
//   node backend/api/test-climb-world.mjs
// - checkpoints come every 100 m
// - moving platforms and lifts are only used where a double jump can't do the job
// - every ordinary step on the route can be reached
// - the first area is gentle and the climb gets harder going up
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const src = readFileSync(new URL("../../assets/climb.js", import.meta.url), "utf8");
const noop = () => {};
const ctx = { window: {}, document: { addEventListener: noop }, Math, JSON, String, Object, Date, Image: function () {} };
ctx.window.addEventListener = noop;
vm.createContext(ctx);
vm.runInContext(src, ctx);
const World = ctx.window.MBZ_CLIMB.World;

// The same numbers as climb.js
const G = 1300, JV = Math.sqrt(2 * G * 78), JV2 = JV * 0.86, WALK = 165, PW = 18;
const maxRise = 78 + (JV2 * JV2) / (2 * G);
// Furthest sideways you can travel (centre to centre) and land dy higher, with the best-timed double jump
function reach(dy) {
  let best = -1;
  for (let td = 0; td <= 0.8; td += 0.01) {
    let y = 0, vy = JV, t = 0, dbl = false;
    const dt = 1 / 240;
    while (t < 3) {
      if (!dbl && t >= td) { vy = JV2; dbl = true; }
      y += vy * dt - (G * dt * dt) / 2; vy -= G * dt; t += dt;
      if (vy <= 0 && y <= dy) break;
    }
    if (dbl && vy <= 0) best = Math.max(best, WALK * t);
  }
  return best;
}
// Sideways gap between two ledges (edge to edge; negative if they overlap)
const gap = (a, b) => Math.max(a.x, b.x) - Math.min(a.x + a.w, b.x + b.w);

let movers = 0, lifts = 0, steps = 0;
const widths = [[], [], [], [], [], []];
for (let s = 0; s < 60; s++) {
  for (const nets of [true, false]) {
    const w = World("TEST" + s, nets);
    w.upTo(6000);
    const P = w.P;
    // Checkpoints every 100 m
    w.F.forEach((f, i) => assert.equal(f.m, (i + 1) * 100, "checkpoint " + i + " at " + f.m + " m"));
    assert.ok(w.F.length >= 5);
    for (let i = 1; i < P.length; i++) {
      const p = P[i], prev = P[i - 1], next = P[i + 1];
      const z = Math.min(5, Math.floor(p.y / 1000));
      if (p.kind === "solid") widths[z].push(p.w);
      if (z === 0) assert.ok(!["move", "lift", "crumble"].includes(p.kind), "the first area is just ledges and springs (" + p.kind + ")");
      if (p.kind === "move" && next) {
        movers++;
        // Without the platform: from the ledge before it to the ledge after it
        const g = gap(prev, next), need = reach(next.y - prev.y) + PW;
        assert.ok(g > need + 20, "a moving platform where a double jump would do: gap " + Math.round(g) + " vs reach " + Math.round(need));
      }
      if (p.kind === "lift" && next) {
        lifts++;
        assert.ok(next.y - prev.y > maxRise + 30, "a lift where a double jump would do: rise " + (next.y - prev.y) + " vs " + Math.round(maxRise));
      }
      // Ordinary steps along the route (one ledge to the next, beside it) can be reached
      // (a bigger drop than 2 m is between the two paths of a split, which don't join there)
      const plain = (q) => q && (q.kind === "solid" || q.kind === "crumble");
      if (plain(prev) && plain(p) && gap(prev, p) > 0 && p.y >= prev.y - 20) {
        steps++;
        assert.ok(p.y - prev.y < maxRise - 8, "a step too high: " + (p.y - prev.y));
        assert.ok(gap(prev, p) < reach(p.y - prev.y) + PW - 10, "a gap too wide: " + Math.round(gap(prev, p)) + " at rise " + (p.y - prev.y));
      }
    }
  }
}
const avg = (a) => a.reduce((s, v) => s + v, 0) / a.length;
assert.ok(movers > 20 && lifts > 20 && steps > 2000, "enough of each to test");
assert.ok(avg(widths[0]) > avg(widths[2]) && avg(widths[2]) > avg(widths[4]), "ledges get narrower going up: " + widths.map((w) => Math.round(avg(w))).join(", "));
console.log("climb world ok:", { movers, lifts, steps, maxRise: Math.round(maxRise), reachFlat: Math.round(reach(0)), widths: widths.map((w) => Math.round(avg(w))) });
