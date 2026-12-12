// Data Fishing: answer questions to earn energy, then cast into a sea of data and reel in files shaped like fish.
//
// Pupils answer at their own pace until the time runs out. Each right answer gives the energy
// the teacher picked (settings.energy). Every cast uses energy: more in the deeper zones. The
// SERVER rolls each catch, so nobody can make up a fish. Every kind of fish has a range of sizes
// (from kilobytes up to the petabyte orca), and the ranges overlap: a clownfish and a pufferfish
// can both be 64 GB. Catches go in your bag until you sell them at the dock. A fish that doesn't
// fit in the space left in your bag gets away. Your score is the total data you've sold, and
// selling more unlocks bigger bags, better rods, faster boats and deeper zones.
// Sizes are kept in kilobytes, and 1 MB = 1000 KB (OCR accepts 1000 or 1024; Zack chose 1000).
//
// Routes (games.mjs passes these on when the game's mode is "fish"):
//   /game/state {code}
//   /game/answer {code, n, choice}      n = how many questions this player has answered
//   /game/cast {code, n, zone, x}       n = how many casts this player has made (stops a double cast)
//   /game/sell {code, x}                sell everything in the bag (at the dock)
//   /game/buy {code, i, x}              buy shop item i at the harbour
//   /game/testall {code, on}            host: the teacher's own boat has everything (for testing)
//   /game/sea {code, k}                 host: a sea event now (k = shark, frenzy or lucky)
//   /game/next {code} host: start, or end early     /game/kick, /game/end host
//
// Sea events (Zack, 2026-12-09): a SHARK ATTACK bites boats with fish in their bag (about 7 in 10
// boats, each loses 30-60% of what's in the bag; data already sold is always safe). A FISH FRENZY
// halves the cost of casting, and a LUCKY TIDE makes rare fish bite more, both for EVENT_MS. The
// teacher has a button for each; the "Sea surprises" setting also plans random ones every minute or
// two (meta.sea, made at Start). Bites are worked out from the player and the shark's time, so every
// screen gets the same answer without saving anything extra. Now and then a cast brings up a message
// in a bottle instead of a fish: free energy.
import { selfQi, choiceOf } from "./games.mjs";
// The game clock starts GO_MS after the teacher presses Start, so it doesn't run during everyone's 3, 2, 1 (assets/fx.js countdown)
const GO_MS = 16000;   // 12 s of How to play slides, then 3, 2, 1 (game.js intro)

export const START_ENERGY = 20;
export const EVENT_MS = 25000, BOTTLE_CHANCE = 0.04, SEA_KINDS = ["shark", "frenzy", "lucky"];
const KB = 1, MB = 1e3, GB = 1e6, TB = 1e9, PB = 1e12;
// Zones, nearest the dock first. cost = energy per cast; need = its price in the shop.
// Rebalanced 2026-12-09 (Zack: "at least 5 levels which could be unlocked in a 10 minute game with standard settings";
// "I'm getting huge fish almost instantly"). Each zone's catches are worth about 8 times the one before, and each
// price is about 20 casts' worth of the zone before. sim-fish.mjs plays 10-minute games to check the pacing.
export const ZONES = [
  { id: 0, name: "Coral reef", cost: 4, need: 0 },
  { id: 1, name: "Kelp forest", cost: 5, need: 2 * MB },
  { id: 2, name: "Open sea", cost: 6, need: 16 * MB },
  { id: 3, name: "Shipwreck", cost: 8, need: 128 * MB },
  { id: 4, name: "Deep trench", cost: 10, need: 1 * GB },
];
// Every kind of fish: [id, name, tier, smallest, biggest]. Sizes come from NICE (64 GB, 512 KB ...).
// Ids never change (fish books store them); new kinds go on the end.
export const FISH = [
  [0, "Shrimp", 0, 4 * KB, 64 * KB], [1, "Anchovy", 0, 8 * KB, 128 * KB], [2, "Sardine", 0, 32 * KB, 512 * KB],
  [3, "Crab", 1, 128 * KB, 2 * MB], [4, "Jellyfish", 1, 512 * KB, 8 * MB], [5, "Mackerel", 1, 1 * MB, 16 * MB],
  [6, "Clownfish", 2, 512 * KB, 8 * MB], [7, "Pufferfish", 2, 4 * MB, 64 * MB], [8, "Octopus", 2, 16 * MB, 256 * MB], [9, "Turtle", 3, 32 * MB, 512 * MB],
  [10, "Swordfish", 3, 128 * MB, 2 * GB], [11, "Manta ray", 3, 256 * MB, 4 * GB], [12, "Great white shark", 3, 2 * GB, 32 * GB], [13, "Anglerfish", 3, 4 * GB, 64 * GB],
  [14, "Glitch fish", 4, 4 * GB, 64 * GB], [15, "Orca", 5, 64 * GB, 512 * GB],
  [16, "Starfish", 0, 8 * KB, 128 * KB], [17, "Seahorse", 1, 128 * KB, 2 * MB], [18, "Sea slug", 2, 1 * MB, 16 * MB],
  [19, "Flying fish", 1, 4 * MB, 64 * MB], [20, "Electric eel", 2, 128 * MB, 2 * GB], [21, "Hammerhead shark", 3, 1 * GB, 16 * GB],
  [22, "Blobfish", 2, 1 * GB, 16 * GB], [23, "Giant squid", 3, 8 * GB, 128 * GB], [24, "Gulper eel", 3, 4 * GB, 64 * GB],
  [25, "Kraken", 5, 1 * TB, 8 * TB], [26, "Rubber duck", 4, 4 * MB, 64 * MB],
  // More (2026-12-09): a third shark and some stranger creatures
  [27, "Tiger shark", 3, 1 * GB, 16 * GB], [28, "Lionfish", 2, 2 * MB, 32 * MB], [29, "Moray eel", 2, 64 * MB, 1 * GB],
  [30, "Sunfish", 2, 32 * MB, 512 * MB], [31, "Lanternfish", 1, 256 * MB, 4 * GB], [32, "Barreleye", 3, 4 * GB, 64 * GB],
  [33, "Treasure chest", 4, 1 * GB, 16 * GB], [34, "Leafy sea dragon", 3, 8 * MB, 128 * MB],
];
export const TIERS = ["Common", "Uncommon", "Rare", "Epic", "Bonus", "Legendary"];
// How often each fish bites in each zone (weights). Epic and up are about 1 cast in 15; Legendary about 1 in 2500.
export const BITES = [
  { 0: 24, 1: 22, 16: 18, 2: 14, 3: 10, 17: 7, 6: 4, 18: 2, 26: 0.3 },                     // coral reef
  { 2: 10, 3: 12, 4: 16, 5: 18, 17: 6, 28: 9, 7: 6, 34: 2.5, 9: 1.2, 26: 0.4 },            // kelp forest
  { 5: 12, 19: 20, 4: 12, 7: 10, 8: 12, 30: 8, 10: 4, 11: 3, 21: 1.2, 15: 0.03 },          // open sea
  { 8: 14, 29: 18, 20: 14, 30: 6, 11: 7, 10: 6, 27: 3, 21: 2.5, 12: 2, 33: 0.8, 14: 0.5 }, // shipwreck
  { 31: 24, 20: 12, 22: 16, 32: 4, 13: 4, 24: 3.5, 23: 2.5, 12: 2, 14: 0.8, 25: 0.03 },    // deep trench
];
// The harbour shop (Zack, 2026-12-09, replaces unlocking by total sold): sell fish to the fish dealer, then
// spend what you've sold on upgrades. need = price; the first three (price 0) everyone has. Your score is still
// everything you've ever sold, so shopping never costs you a place on the board.
// kind: bag (space in KB), rod (better rods catch rarer fish), boat (sails faster), zone (a new place to fish)
export const UNLOCKS = [
  { kind: "bag", name: "4 MB bag", size: 4 * MB, need: 0 },
  { kind: "rod", name: "Twig rod", level: 0, need: 0 },
  { kind: "boat", name: "Rowing boat", level: 0, need: 0 },
  { kind: "bag", name: "32 MB bag", size: 32 * MB, need: 2 * MB },
  { kind: "zone", name: "Kelp forest", zone: 1, need: ZONES[1].need },
  { kind: "rod", name: "Bamboo rod", level: 0.5, need: 4 * MB },   // a cheap first rod, so the tutorial can ask for one early
  { kind: "boat", name: "Speedboat", level: 1, need: 8 * MB },
  { kind: "bag", name: "256 MB bag", size: 256 * MB, need: 12 * MB },
  { kind: "zone", name: "Open sea", zone: 2, need: ZONES[2].need },
  { kind: "rod", name: "Fibre optic rod", level: 1, need: 64 * MB },
  { kind: "bag", name: "2 GB bag", size: 2 * GB, need: 100 * MB },
  { kind: "zone", name: "Shipwreck", zone: 3, need: ZONES[3].need },
  { kind: "boat", name: "Hover boat", level: 2, need: 400 * MB },
  { kind: "bag", name: "16 GB bag", size: 16 * GB, need: 800 * MB },
  { kind: "zone", name: "Deep trench", zone: 4, need: ZONES[4].need },
  { kind: "rod", name: "Quantum rod", level: 2, need: 3 * GB },
  { kind: "bag", name: "128 GB bag", size: 128 * GB, need: 8 * GB },
];
const cleanMinutes = (m) => { m = Math.round(Number(m)); return m >= 1 && m <= 60 ? m : 8; };
const cleanEnergy = (n) => { n = Math.round(Number(n)); return n >= 1 && n <= 99999 ? n : 20; };

export function cleanFishSettings(s) {
  s = s || {};
  // units: "data" (KB, MB...) or "weight" (g, kg, tonnes: same numbers, for younger or non-CS classes).
  // sellPoints: a buyer at the start of each place out at sea too, not just the beach. maths: a quick sum on each catch.
  return { pace: "self", minutes: cleanMinutes(s.minutes), board: !!s.board, energy: cleanEnergy(s.energy), surprises: !!s.surprises, theme: "fish", calm: false, timer: 0,
           units: s.units === "weight" ? "weight" : "data", sellPoints: !!s.sellPoints, maths: !!s.maths };
}
// Sell points out at sea (Zack, 2026-12-11): one near the start of each place after the reef (fish.js SELLX)
export const SELL_X = [1020, 1770, 2520, 3270], SELL_NEAR = 110;
export const canSell = (settings, x) => x <= HARBOUR_X + 20 || (!!(settings && settings.sellPoints) && SELL_X.some((s) => Math.abs(x - s) <= SELL_NEAR));

// The teacher's own boat can have everything, for testing (Zack, 2026-12-09). Off by default: the teacher turns it
// on or off from their shop window (/game/testall, meta.testAll). Set this to true to give it to every teacher always.
export const TEACHER_HAS_ALL = false;
// Where you can sell and shop: the harbour, by the dock on the left (fish.js DOCK = 170, sell below 195)
export const HARBOUR_X = 230;
// What a player has, from the shop items they own (indexes into UNLOCKS); all = everything
export function gear(owned, all) {
  const got = UNLOCKS.filter((u, i) => all || u.need === 0 || (owned || []).includes(i)), best = (k) => got.filter((u) => u.kind === k).pop();
  return { bag: best("bag").size, rod: best("rod").level, boat: best("boat").level, zone: Math.max(0, ...got.filter((u) => u.kind === "zone").map((u) => u.zone)) };
}

// The sizes a fish can be: 1, 2, 4 ... 512 of each unit (so 512 GB, then 1 TB, 2 TB ...)
export const NICE = [KB, MB, GB, TB, PB].flatMap((u) => [1, 2, 4, 8, 16, 32, 64, 128, 256, 512].map((n) => n * u));
// Pick a fish for a cast in a zone with a rod. Better rods make the rarer fish bite more often.
// Sizes lean towards the small end of each fish's range, so a 64 GB clownfish is a lucky one.
export function roll(zone, rod, rand = Math.random) {
  const w = Object.entries(BITES[zone]).map(([id, n]) => [Number(id), n * (FISH[id][2] >= 2 ? (1 + 0.6 * rod) : 1) * (FISH[id][2] >= 3 ? (1 + 0.5 * rod) : 1)]);
  let r = rand() * w.reduce((a, x) => a + x[1], 0), id = w[w.length - 1][0];
  for (const [i, n] of w) { if ((r -= n) < 0) { id = i; break; } }
  const f = FISH[id], sizes = NICE.filter((v) => v >= f[3] && v <= f[4]);
  return { f: id, size: sizes[Math.min(sizes.length - 1, Math.floor(Math.pow(rand(), 1.6 - 0.2 * rod) * sizes.length))] };
}

// Sea events going on at time t
const going = (meta, k, t) => (meta.sea || []).some((e) => e.k === k && e.at <= t && t < e.at + EVENT_MS);
export const castCost = (meta, zone, t) => going(meta, "frenzy", t) ? Math.ceil(ZONES[zone].cost / 2) : ZONES[zone].cost;
function hashOf(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
// Does this shark bite this player, and how much of the bag does it take (0 = swam past)
export function bite(pid, at, bag) {
  const h = hashOf(pid + "@" + at);
  if (!bag || h % 100 >= 70) return 0;
  return Math.floor(bag * (30 + (Math.floor(h / 100) % 31)) / 100);
}
// The random events for a game with "Sea surprises" on: the first about a minute in, then every 60-110 s
export function planSea(startAt, endsAt, rand = Math.random) {
  const out = [];
  for (let t = startAt + 50000 + rand() * 30000; t < endsAt - 20000; t += 60000 + rand() * 50000)
    out.push({ k: SEA_KINDS[Math.floor(rand() * SEA_KINDS.length)], at: Math.round(t), by: "sea" });
  return out;
}

// Replays one player's answers: how much energy they've earned. Their catch is in p.pos.
export function play(meta, p, t = Date.now(), all = false) {
  const st = { right: 0, answered: 0, wrong: [], got: [] };
  const ev = p.ans || {}, n = Object.keys(ev).length;
  for (let i = 0; i < n; i++) {
    const v = Number(ev[i]), qi = Math.floor(v / 4), q = meta.questions[qi];
    if (!q) continue;
    st.answered++;
    if (v % 4 === q.c) { st.right++; st.got.push(qi); } else st.wrong.push(qi);
  }
  st.n = n;
  const pos = p.pos || {};
  st.earned = START_ENERGY + st.right * meta.settings.energy + (pos.bonus || 0);
  st.used = pos.used || 0; st.casts = pos.casts || 0; st.bag = pos.bag || 0; st.sold = pos.sold || 0;
  st.book = pos.book || {}; st.x = pos.x == null ? 60 : pos.x; st.last = pos.last || null; st.brag = pos.brag || null; st.caught = pos.caught || 0;
  st.bonus = pos.bonus || 0; st.sharkAt = pos.sharkAt || 0; st.bite = pos.bite || null; st.lost = pos.lost || 0;
  // Sharks since this player's last save, in time order
  const pid = String(p.sk || "").slice(2);
  (meta.sea || []).filter((e) => e.k === "shark" && e.at > st.sharkAt && e.at <= t).sort((a, b) => a.at - b.at).forEach((e) => {
    const lost = bite(pid, e.at, st.bag);
    st.sharkAt = e.at;
    if (lost) { st.bag -= lost; st.lost += lost; st.bite = { at: e.at, lost }; }
  });
  st.energy = Math.max(0, st.earned - st.used);
  st.owned = pos.owned || []; st.spent = pos.spent || 0; st.all = !!all;
  st.wallet = Math.max(0, st.sold - st.spent);
  st.gear = gear(st.owned, st.all);
  return st;
}
const save = (st) => ({ used: st.used, casts: st.casts, bag: st.bag, sold: st.sold, book: st.book, x: st.x, last: st.last, brag: st.brag, caught: st.caught,
                        bonus: st.bonus, sharkAt: st.sharkAt, bite: st.bite, lost: st.lost, owned: st.owned, spent: st.spent });
const cleanX = (x) => { x = Math.round(Number(x)); return Number.isFinite(x) ? Math.max(0, Math.min(5000, x)) : null; };

export async function fishRoute({ path, body, code, meta, pid, isHost, games, fail, now = Date.now }) {
  const mineAll = !!isHost && (TEACHER_HAS_ALL || !!meta.testAll);
  const live = () => meta.phase === "live" && now() <= meta.endsAt + 3000;
  if (path === "/game/state") {
    const players = await games.players(code);
    if (meta.phase === "live" && now() > meta.endsAt) {
      await games.updateMeta(code, { phase: "done" }, "live", meta.qi);
      meta.phase = "done";
    }
    return fishView(meta, players, { isHost, pid, t: now() });
  }
  if (path === "/game/answer") {
    if (!live()) fail(409, "too_late");
    const p = await games.getPlayer(code, pid);
    if (!p) fail(403, "not_joined");
    const st = play(meta, p, now(), mineAll), n = Number(body.n);
    if (n !== st.n) fail(409, "already_answered");
    const qi = selfQi(pid, st.answered, meta.questions.length), q = meta.questions[qi];
    const ch = choiceOf(body, q, fail);
    if (!(await games.setAnswer(code, pid, n, qi * 4 + ch))) fail(409, "already_answered");
    const right = ch === q.c, got = right ? meta.settings.energy : 0;
    return { ok: true, right, c: q.c, why: q.why, got, earned: st.earned + got };
  }
  if (path === "/game/cast" || path === "/game/sell" || path === "/game/buy") {
    if (!live()) fail(409, "too_late");
    const p = await games.getPlayer(code, pid);
    if (!p) fail(403, "not_joined");
    const t = now(), st = play(meta, p, t, mineAll), x = cleanX(body.x);
    if (x != null) st.x = x;
    if (path === "/game/sell") {
      if (!canSell(meta.settings, st.x)) fail(409, "not_at_buyer");
      const sold = st.bag;
      st.sold += st.bag; st.bag = 0;
      await games.setPos(code, pid, save(st));
      return { ok: true, sold, total: st.sold, wallet: st.sold - st.spent };
    }
    if (path === "/game/buy") {
      // The harbour shop: only at the harbour, only upgrades better than what you have, and only if you can pay
      const i = Number(body.i), u = UNLOCKS[i];
      if (!u || u.need === 0) fail(400, "bad_item");
      if (st.x > HARBOUR_X) fail(409, "not_at_harbour");
      if (!better(u, st.gear)) fail(409, "have_it");
      if (st.wallet < u.need) fail(409, "too_dear");
      st.owned = [...st.owned, i]; st.spent += u.need;
      await games.setPos(code, pid, save(st));
      st.gear = gear(st.owned, st.all);
      return { ok: true, name: u.name, gear: st.gear, wallet: st.sold - st.spent, owned: st.owned };
    }
    if (Number(body.n) !== st.casts) fail(409, "already_cast");
    const zone = Number(body.zone);
    if (!ZONES[zone]) fail(400, "bad_zone");
    if (zone > st.gear.zone) fail(409, "locked");
    const cost = castCost(meta, zone, t);
    if (st.energy < cost) fail(409, "no_energy");
    st.used += cost; st.casts++;
    // A message in a bottle: free energy instead of a fish
    if (Math.random() < BOTTLE_CHANCE) {
      const got = Math.max(5, Math.round(meta.settings.energy / 2));
      st.bonus += got; st.last = { bottle: got };
      await games.setPos(code, pid, save(st));
      return { ok: true, bottle: true, got, bag: st.bag, sold: st.sold, energy: st.energy - cost + got, used: st.used, casts: st.casts, cost };
    }
    // A lucky tide makes rare fish bite as if the rod were better
    const fish = roll(zone, st.gear.rod + (going(meta, "lucky", t) ? 1.5 : 0)), f = FISH[fish.f];
    st.caught++;
    st.book[fish.f] = Math.max(st.book[fish.f] || 0, fish.size);
    // The orca is too big for any bag, so it's sold on the spot. Anything else has to fit in the space left.
    let kept = "bag";
    if (f[2] === 5) { st.sold += fish.size; kept = "sold"; }
    else if (st.bag + fish.size <= st.gear.bag) st.bag += fish.size;
    else kept = fish.size > st.gear.bag ? "too_big" : "bag_full";
    if (f[2] >= 3 && kept !== "too_big" && kept !== "bag_full") st.brag = { f: fish.f, size: fish.size, at: now() };
    st.last = { f: fish.f, size: fish.size, kept };
    await games.setPos(code, pid, save(st));
    return { ok: true, f: fish.f, name: f[1], tier: f[2], size: fish.size, kept, bag: st.bag, sold: st.sold, energy: st.energy - cost, used: st.used, casts: st.casts, cost,
             wallet: st.sold - st.spent };
  }
  if (!isHost) fail(403, "host_only");
  if (path === "/game/next") {
    if (meta.phase === "lobby") {
      const players = await games.players(code);
      if (!players.length) fail(409, "no_players");
      const t = now();
      const startAt = t + GO_MS, endsAt = startAt + meta.settings.minutes * 60000;
      await games.updateMeta(code, { phase: "live", startAt, endsAt, sea: meta.settings.surprises ? planSea(startAt, endsAt) : [] }, "lobby", -1);
    } else if (meta.phase === "live") await games.updateMeta(code, { phase: "done" }, "live", meta.qi);
    return { ok: true };
  }
  if (path === "/game/sea") {
    if (meta.phase !== "live") fail(409, "too_late");
    const k = String(body.k || "");
    if (!SEA_KINDS.includes(k)) fail(400, "bad_event");
    const t = now(), sea = meta.sea || [];
    // One of each kind at a time (a shark every 8 seconds at most)
    if (sea.some((e) => e.k === k && e.at <= t && t - e.at < (k === "shark" ? 8000 : EVENT_MS))) return { ok: true, busy: true };
    await games.updateMeta(code, { sea: [...sea, { k, at: t, by: "teacher" }].slice(-60) });
    return { ok: true };
  }
  if (path === "/game/testall") { await games.updateMeta(code, { testAll: !!body.on }); return { ok: true, on: !!body.on }; }
  if (path === "/game/kick") {
    const who = String(body.pid || "").slice(0, 12);
    await games.removePlayer(code, who);
    await games.updateMeta(code, { kicked: [...(meta.kicked || []), who] });
    return { ok: true };
  }
  if (path === "/game/end") { await games.updateMeta(code, { phase: "done" }); return { ok: true }; }
  fail(404, "not_found");
}
// Is a shop item an upgrade on what this player has
export function better(u, g) {
  if (u.kind === "bag") return u.size > g.bag;
  if (u.kind === "zone") return u.zone > g.zone;
  return u.level > g[u.kind];
}

export function fishView(meta, players, { isHost, pid, t = Date.now() }) {
  const nq = meta.questions.length;
  const rows = players.map((p) => ({ p, st: play(meta, p, t, isHost && (TEACHER_HAS_ALL || !!meta.testAll) && p.sk === "p#" + pid) }));
  const mine = rows.find((r) => r.p.sk === "p#" + pid);
  const out = { code: meta.pk.slice(2), mode: "fish", pace: "self", phase: meta.phase, nq, settings: meta.settings, isHost,
                joined: !!mine, players: players.length, now: t, boss: { max: 0, hp: 0, zaps: 0 } };
  const pub = (r) => ({ pid: r.p.sk.slice(2), nick: r.p.nick, look: r.p.look || null, gold: !!r.p.gold, sold: r.st.sold, caught: r.st.caught,
                        kinds: Object.keys(r.st.book).length, right: r.st.right, n: r.st.answered, ...(isHost ? { energy: r.st.energy, bag: r.st.bag, lost: r.st.lost, bite: r.st.bite } : {}) });
  if (meta.phase === "lobby" || isHost) out.names = players.map((p) => ({ pid: p.sk.slice(2), nick: p.nick, look: p.look || null, pin: p.pin || null, gold: !!p.gold, want: isHost && p.pending ? p.want : undefined }));
  if (mine) {
    const st = mine.st;
    out.me = { nick: mine.p.nick, look: mine.p.look || null, want: mine.p.pending ? mine.p.want : undefined, right: st.right, n: st.answered,
               earned: st.earned, used: st.used, energy: st.energy, casts: st.casts, bag: st.bag, sold: st.sold, book: st.book, x: st.x, gear: st.gear, caught: st.caught, bite: st.bite, lost: st.lost,
               wallet: st.wallet, owned: st.owned, all: st.all };
    out.n = st.n;
  }
  // The lists of fish, zones and unlocks, so the browser draws them the same way the server rolls them
  if (mine || isHost) out.dex = { fish: FISH, zones: ZONES, unlocks: UNLOCKS, tiers: TIERS, bites: BITES };
  const ranked = rows.slice().sort((a, b) => b.st.sold - a.st.sold).map(pub);
  if (meta.phase === "live") {
    out.endsAt = meta.endsAt; out.startAt = meta.startAt;
    // What's happening on the sea now: a frenzy or lucky tide (with when it ends), or a shark in the last 5 seconds
    out.sea = (meta.sea || []).filter((e) => e.at <= t && t < e.at + (e.k === "shark" ? 5000 : EVENT_MS)).map((e) => ({ k: e.k, at: e.at, until: e.at + (e.k === "shark" ? 5000 : EVENT_MS), by: e.by }));
    out.answered = rows.reduce((a, r) => a + r.st.answered, 0);
    out.right = rows.reduce((a, r) => a + r.st.right, 0);
    out.total = rows.reduce((a, r) => a + r.st.sold, 0);
    // Big catches in the last 15 seconds, for everyone to see (epic fish and the orca)
    out.news = rows.filter((r) => r.st.brag && t - r.st.brag.at < 15000).map((r) => ({ nick: r.p.nick, f: r.st.brag.f, size: r.st.brag.size, at: r.st.brag.at }));
    if (mine) {
      const qi = selfQi(pid, mine.st.answered, nq), q = meta.questions[qi]; out.q = { q: q.q, a: q.a, t: q.t };
      out.others = rows.filter((r) => r !== mine).slice(0, 30).map((r) => ({ pid: r.p.sk.slice(2), look: r.p.look || null, nick: r.p.nick, x: r.st.x, boat: r.st.gear.boat }));
    }
    if (isHost) out.boats = rows.map((r) => ({ pid: r.p.sk.slice(2), look: r.p.look || null, nick: r.p.nick, x: r.st.x, boat: r.st.gear.boat }));
  }
  if (isHost) out.top = ranked;
  else if (meta.settings.board) out.top = ranked.slice(0, meta.phase === "done" ? 3 : 5);
  if (meta.phase === "done") {
    out.total = rows.reduce((a, r) => a + r.st.sold, 0);
    if (isHost) {
      const perQ = meta.questions.map((q) => ({ q: q.q, t: q.t, answered: 0, right: 0 }));
      rows.forEach((r) => Object.values(r.p.ans || {}).forEach((v) => {
        const qi = Math.floor(v / 4); if (!perQ[qi]) return;
        perQ[qi].answered++; if (v % 4 === meta.questions[qi].c) perQ[qi].right++; }));
      out.perQ = perQ;
    }
    if (mine) {
      const got = new Set(mine.st.got);
      out.review = [...new Set(mine.st.wrong)].filter((qi) => !got.has(qi)).map((qi) => { const q = meta.questions[qi]; return { q: q.q, t: q.t, a: q.a[q.c], why: q.why }; });
      out.rank = ranked.findIndex((r) => r.pid === pid) + 1;
    }
  }
  return out;
}
