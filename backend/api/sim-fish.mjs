// Plays pretend 10-minute Data Fishing games to check the pacing of the shop and zones (node sim-fish.mjs).
// A pupil answers when out of energy, fishes at the start of their best zone, and sails back to sell and shop
// when the bag is nearly full or they could afford the next thing.
import { ZONES, UNLOCKS, FISH, roll, gear, better, START_ENERGY } from "./fish.mjs";
const ZX = [170, 950, 1700, 2450, 3200], SPEEDS = [170, 250, 340];
// The tutorial (fish.js) makes pupils buy these first, in order: a new place, a bigger bag, a better rod
const TUT = [UNLOCKS.findIndex((u) => u.kind === "zone"), UNLOCKS.findIndex((u) => u.kind === "bag" && u.need), UNLOCKS.findIndex((u) => u.kind === "rod" && u.need)];
function game({ secsPerQ = 12, right = 0.7, energy = 20, minutes = 10, castSecs = 2.5 } = {}) {
  let t = 0, en = START_ENERGY, bag = 0, sold = 0, spent = 0, owned = [], x = 200, got = {}, lost = 0, casts = 0;
  const at = (z) => ZX[z] + 120;
  const sail = (to) => { const g = gear(owned); t += Math.abs(to - x) / SPEEDS[g.boat]; x = to; };
  const shop = () => {
    let bought = true;
    while (bought) { bought = false; const g = gear(owned);
      const tut = TUT.find((i) => !owned.includes(i));
      for (let i = 0; i < UNLOCKS.length; i++) { const u = UNLOCKS[i]; if (!u.need || !better(u, g) || sold - spent < u.need || (tut != null && i !== tut)) continue;
        owned.push(i); spent += u.need; if (u.kind === "zone") got[u.name] = Math.round(t); bought = true; break; } }
  };
  const nextPrice = () => { const g = gear(owned), tut = TUT.find((i) => !owned.includes(i)); const u = tut != null ? UNLOCKS[tut] : UNLOCKS.find((u) => u.need && better(u, g)); return u ? u.need : Infinity; };
  while (t < minutes * 60) {
    const g = gear(owned), z = g.zone, cost = ZONES[z].cost;
    if (en < cost) { t += secsPerQ; if (Math.random() < right) en += energy; continue; }
    if (x < ZX[z]) sail(at(z));
    en -= cost; casts++; const f = roll(z, g.rod), tier = FISH[f.f][2];
    t += castSecs + (tier >= 3 ? 1.4 : 0);
    if (tier === 5) sold += f.size; else if (bag + f.size <= g.bag) bag += f.size; else lost++;
    if (bag > 0.8 * g.bag || sold - spent + bag >= nextPrice() || (en < cost && bag > 0.3 * g.bag)) { sail(200); t += 1; sold += bag; bag = 0; shop(); }
  }
  return { sold, got, casts, lost, zone: gear(owned).zone };
}
const pct = (a, p) => a.slice().sort((x, y) => x - y)[Math.floor(p * (a.length - 1))];
for (const kind of [{ name: "average pupil (70% right, 12 s a question)" }, { name: "strong pupil (90%, 8 s)", secsPerQ: 8, right: 0.9 }, { name: "weaker pupil (50%, 18 s)", secsPerQ: 18, right: 0.5 }]) {
  const runs = Array.from({ length: 400 }, () => game(kind));
  console.log("\n" + kind.name + ": median casts " + pct(runs.map((r) => r.casts), 0.5) + ", fish lost (bag) " + pct(runs.map((r) => r.lost), 0.5));
  for (const z of ZONES.slice(1)) {
    const ts = runs.map((r) => r.got[z.name] ?? Infinity), n = ts.filter((v) => v < Infinity).length;
    console.log("  " + z.name.padEnd(12) + " reached by " + String(Math.round(100 * n / runs.length)).padStart(3) + "%, typically at " + (pct(ts, 0.5) === Infinity ? "-" : Math.round(pct(ts, 0.5) / 6) / 10 + " min"));
  }
  console.log("  final sold median " + Math.round(pct(runs.map((r) => r.sold), 0.5) / 1000) + " MB, 90th " + Math.round(pct(runs.map((r) => r.sold), 0.9) / 1000) + " MB");
}
