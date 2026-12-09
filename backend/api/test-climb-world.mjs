// Checks the Cloud Climb world (assets/climb.js) against the game's own jump physics:
//   node backend/api/test-climb-world.mjs
// - checkpoints come every 100 m, and nothing sits in or just under a checkpoint floor
// - every ledge on the route can be reached from the one before it (steps with one jump)
// - you can't jump straight past a ledge to a later one (Zack, 2026-12-09: "platforms can be missed entirely")
// - moving platforms and lifts are only used where a double jump can't do the job
// - the first area is gentle, new platform kinds arrive one area at a time, and ledges get narrower going up
// - the server's height check (climb.mjs) never stops a real climb
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { JUMP_COST, MAX_RISE } from "./climb.mjs";

const src = readFileSync(new URL("../../assets/climb.js", import.meta.url), "utf8");
const noop = () => {};
const ctx = { window: {}, document: { addEventListener: noop }, Math, JSON, String, Object, Date, Image: function () {} };
ctx.window.addEventListener = noop;
vm.createContext(ctx);
vm.runInContext(src, ctx);
const { World, physics: X } = ctx.window.MBZ_CLIMB;

// Our own copy of the physics, to check climb.js's table: the same numbers as climb.js
const G = 1300, JV = Math.sqrt(2 * G * 78), JV2 = JV * 0.86, WALK = 165, PW = 18;
const maxRise = 78 + (JV2 * JV2) / (2 * G);
function reach(dy) {   // furthest sideways, landing dy higher, with the best-timed double jump
  let best = -1;
  for (let td = 0; td <= 1.2; td += 0.01) {
    let y = 0, vy = JV, t = 0, dbl = false, hit = false;
    const dt = 1 / 240;
    while (t < 3) {
      if (!dbl && t >= td) { vy = JV2; dbl = true; }
      const y0 = y;
      y += vy * dt - (G * dt * dt) / 2; vy -= G * dt; t += dt;
      if (dbl && vy <= 0 && y <= dy && y0 > dy) { hit = true; break; }
    }
    if (hit) best = Math.max(best, WALK * t);
  }
  return best;
}
for (const dy of [0, 50, 100]) assert.ok(Math.abs(reach(dy) - X.reach("jump", dy)) < 8, "climb.js jump table agrees at " + dy + ": " + reach(dy) + " vs " + X.reach("jump", dy));
assert.ok(Math.abs(X.RISE2 - maxRise) < 1);
assert.equal(X.reach("single", 90), -1, "one jump can't climb 9 m");
assert.equal(X.DOUBLE_COST, 2 * X.JUMP_COST, "a double jump costs double");

const gap = X.gapOf;
const NEW = { crumble: 1, double: 1, lift: 1, fan: 1, belt: 2, move: 2, blink: 3 };   // first area each kind may appear in
let movers = 0, lifts = 0, steps = 0, routeN = 0, skipN = 0, turnSkips = 0;
const kinds = {}, widths = [[], [], [], [], [], []];
for (let s = 0; s < 60; s++) {
  for (const nets of [true, false]) {
    const w = World("TEST" + s, nets);
    w.upTo(6000);
    const P = w.P, R = w.R;
    // Checkpoints every 100 m
    w.F.forEach((f, i) => assert.equal(f.m, (i + 1) * 100, "checkpoint " + i + " at " + f.m + " m"));
    assert.ok(w.F.length >= 5);
    // Nothing in or just under/over a checkpoint floor
    P.filter((f) => f.kind === "check").forEach((f) => P.forEach((p) => {
      if (p === f) return;
      const lo = p.y, hi = p.y + (p.ly || 0) + (p.fh || 0);
      assert.ok(hi < f.y - 44 || lo > f.y + 40, "a " + p.kind + " at " + lo + "-" + hi + " runs into the checkpoint floor at " + f.y);
    }));
    let used = 0;
    for (let k = 1; k < R.length; k++) {
      const e = R[k], p = e.p, pr = R[k - 1], pp = pr.p, z = Math.min(5, Math.floor(p.y / 1000));
      routeN++; kinds[p.kind] = (kinds[p.kind] || 0) + 1;
      if (p.kind === "solid") widths[z].push(p.w);
      if (NEW[p.kind] != null) assert.ok(z >= NEW[p.kind], "a " + p.kind + " platform in area " + z);
      // Reachable from the ledge before: a plain step with one jump (two for a high step)
      const plain = (q) => ["solid", "crumble", "belt", "blink", "ground", "check"].includes(q.kind);
      if (plain(pp) && plain(p) && !pr.full) {
        steps++;
        const dy = p.y - pr.y;
        assert.ok(dy < maxRise - 8, "a step too high: " + dy);
        assert.ok(X.can(pr, p, -8, dy < 70 ? "single" : "jump"), "can't reach the next ledge: gap " + Math.round(gap(pr, p)) + " at rise " + dy);
        assert.ok(!(dy > 66 && dy < 92), "a step is either one jump or clearly a double jump, not in between: " + dy);
      }
      // No skipping: nothing two or more back can jump straight here (a safety floor in between doesn't count)
      if (!e.full) for (let j = k - 2; j >= Math.max(0, k - 7) && !R[j + 1].full; j--) {
        if (!R[j].full && X.can(R[j], p, 0)) { if (p.turn) turnSkips++; else skipN++; break; }
      }
      // Moving platforms and lifts only where a double jump wouldn't do
      const next = R[k + 1];
      if (p.kind === "move" && next) {
        movers++;
        const g = gap(pr, next.p), need = reach(next.y - pr.y) + PW;
        assert.ok(g > need + 20, "a moving platform where a double jump would do: gap " + Math.round(g) + " vs reach " + Math.round(need));
      }
      if (p.kind === "lift" && next) { lifts++; assert.ok(next.y - pr.y > maxRise + 30, "a lift where a double jump would do"); }
      // The server's check: best height <= (jumps paid for + 1) * MAX_RISE + 200. Cheapest real climb: fans and springs are free
      // to leave, everything else needs a jump (a double jump for a high step).
      if (!(pp.kind === "fan" || pp.kind === "spring" || pp.kind === "move" && p.y - pr.y < 0)) used += p.y - pr.y > maxRise - 6 ? X.JUMP_COST + X.DOUBLE_COST : X.JUMP_COST;
      assert.ok(e.y <= (Math.floor(used / JUMP_COST) + 1) * MAX_RISE + 200, "the server would refuse a real climb at " + e.y + " with " + used + " energy");
    }
  }
}
const avg = (a) => a.reduce((s, v) => s + v, 0) / a.length;
assert.ok(movers > 20 && lifts > 20 && steps > 2000, "enough of each to test");
for (const k of ["fan", "belt", "blink", "spring", "crumble"]) assert.ok(kinds[k] > 100, "enough " + k + " platforms: " + kinds[k]);
assert.ok(skipN / routeN < 0.004, "ledges you can jump straight past: " + skipN + " of " + routeN);
assert.ok(turnSkips / routeN < 0.01, "turn springs you can jump straight to: " + turnSkips);
assert.ok(avg(widths[0]) > avg(widths[2]) && avg(widths[2]) > avg(widths[4]), "ledges get narrower going up: " + widths.map((w) => Math.round(avg(w))).join(", "));
console.log("climb world ok:", { route: routeN, skips: skipN, turnSkips, movers, lifts, steps, maxRise: Math.round(maxRise), widths: widths.map((w) => Math.round(avg(w))) });
