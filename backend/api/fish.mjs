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
//   /game/next {code} host: start, or end early     /game/kick, /game/end host
import { selfQi, choiceOf } from "./games.mjs";
// The game clock starts GO_MS after the teacher presses Start, so it doesn't run during everyone's 3, 2, 1 (assets/fx.js countdown)
const GO_MS = 4000;

export const START_ENERGY = 20;
const KB = 1, MB = 1e3, GB = 1e6, TB = 1e9, PB = 1e12;
// Zones, nearest the dock first. cost = energy per cast; need = total sold to unlock
export const ZONES = [
  { id: 0, name: "Coral reef", cost: 4, need: 0 },
  { id: 1, name: "Open sea", cost: 8, need: 150 * MB },
  { id: 2, name: "Deep trench", cost: 14, need: 100 * GB },
];
// Every kind of fish: [id, name, tier, smallest, biggest]. Sizes come from NICE (64 GB, 512 KB ...)
export const FISH = [
  [0, "Shrimp", 0, 4 * KB, 512 * KB], [1, "Anchovy", 0, 16 * KB, 1 * MB], [2, "Sardine", 0, 64 * KB, 4 * MB],
  [3, "Crab", 1, 1 * MB, 32 * MB], [4, "Jellyfish", 1, 4 * MB, 128 * MB], [5, "Mackerel", 1, 16 * MB, 512 * MB],
  [6, "Clownfish", 2, 16 * MB, 64 * GB], [7, "Pufferfish", 2, 256 * MB, 64 * GB], [8, "Octopus", 2, 1 * GB, 256 * GB], [9, "Turtle", 2, 4 * GB, 512 * GB],
  [10, "Swordfish", 3, 64 * GB, 2 * TB], [11, "Manta ray", 3, 128 * GB, 4 * TB], [12, "Shark", 3, 256 * GB, 16 * TB], [13, "Anglerfish", 3, 1 * TB, 64 * TB],
  [14, "Glitch fish", 4, 512 * GB, 128 * TB], [15, "Orca", 5, 1 * PB, 8 * PB],
];
export const TIERS = ["Common", "Uncommon", "Rare", "Epic", "Bonus", "Legendary"];
// How often each fish bites in each zone (weights)
const BITES = [
  { 0: 22, 1: 20, 2: 20, 3: 16, 4: 12, 5: 5, 6: 4, 7: 1 },
  { 2: 8, 3: 10, 4: 14, 5: 20, 6: 15, 7: 12, 8: 10, 9: 6, 10: 3, 11: 2 },
  { 5: 6, 8: 14, 9: 14, 10: 20, 11: 15, 12: 14, 13: 12, 14: 4, 15: 0.06 },   // the orca: about 1 cast in 1600
];
// Unlocks, by total data sold. kind: bag (space in KB), rod (better rods catch rarer fish), boat (sails faster)
export const UNLOCKS = [
  { kind: "bag", name: "64 MB bag", size: 64 * MB, need: 0 },
  { kind: "rod", name: "Twig rod", level: 0, need: 0 },
  { kind: "boat", name: "Rowing boat", level: 0, need: 0 },
  { kind: "bag", name: "8 GB bag", size: 8 * GB, need: 40 * MB },
  { kind: "zone", name: "Open sea", zone: 1, need: ZONES[1].need },
  { kind: "boat", name: "Speedboat", level: 1, need: 1 * GB },
  { kind: "bag", name: "128 GB bag", size: 128 * GB, need: 2 * GB },
  { kind: "rod", name: "Fibre optic rod", level: 1, need: 20 * GB },
  { kind: "bag", name: "4 TB bag", size: 4 * TB, need: 60 * GB },
  { kind: "zone", name: "Deep trench", zone: 2, need: ZONES[2].need },
  { kind: "boat", name: "Hover boat", level: 2, need: 1 * TB },
  { kind: "bag", name: "64 TB bag", size: 64 * TB, need: 3 * TB },
  { kind: "rod", name: "Quantum rod", level: 2, need: 10 * TB },
];
const cleanMinutes = (m) => { m = Math.round(Number(m)); return m >= 1 && m <= 60 ? m : 8; };
const cleanEnergy = (n) => { n = Math.round(Number(n)); return n >= 5 && n <= 100 ? n : 20; };

export function cleanFishSettings(s) {
  s = s || {};
  return { pace: "self", minutes: cleanMinutes(s.minutes), board: !!s.board, energy: cleanEnergy(s.energy), theme: "fish", calm: false, timer: 0 };
}

// What a player has unlocked, from how much they've sold
export function gear(sold) {
  const got = UNLOCKS.filter((u) => sold >= u.need), best = (k) => got.filter((u) => u.kind === k).pop();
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

// Replays one player's answers: how much energy they've earned. Their catch is in p.pos.
export function play(meta, p) {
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
  st.earned = START_ENERGY + st.right * meta.settings.energy;
  st.used = pos.used || 0; st.casts = pos.casts || 0; st.bag = pos.bag || 0; st.sold = pos.sold || 0;
  st.book = pos.book || {}; st.x = pos.x == null ? 60 : pos.x; st.last = pos.last || null; st.brag = pos.brag || null; st.caught = pos.caught || 0;
  st.energy = Math.max(0, st.earned - st.used);
  st.gear = gear(st.sold);
  return st;
}
const save = (st) => ({ used: st.used, casts: st.casts, bag: st.bag, sold: st.sold, book: st.book, x: st.x, last: st.last, brag: st.brag, caught: st.caught });
const cleanX = (x) => { x = Math.round(Number(x)); return Number.isFinite(x) ? Math.max(0, Math.min(3000, x)) : null; };

export async function fishRoute({ path, body, code, meta, pid, isHost, games, fail, now = Date.now }) {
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
    const st = play(meta, p), n = Number(body.n);
    if (n !== st.n) fail(409, "already_answered");
    const qi = selfQi(pid, st.answered, meta.questions.length), q = meta.questions[qi];
    const ch = choiceOf(body, q, fail);
    if (!(await games.setAnswer(code, pid, n, qi * 4 + ch))) fail(409, "already_answered");
    const right = ch === q.c, got = right ? meta.settings.energy : 0;
    return { ok: true, right, c: q.c, why: q.why, got, earned: st.earned + got };
  }
  if (path === "/game/cast" || path === "/game/sell") {
    if (!live()) fail(409, "too_late");
    const p = await games.getPlayer(code, pid);
    if (!p) fail(403, "not_joined");
    const st = play(meta, p), x = cleanX(body.x);
    if (x != null) st.x = x;
    if (path === "/game/sell") {
      const sold = st.bag, before = st.sold;
      st.sold += st.bag; st.bag = 0;
      await games.setPos(code, pid, save(st));
      return { ok: true, sold, total: st.sold, unlocked: newUnlocks(before, st.sold) };
    }
    if (Number(body.n) !== st.casts) fail(409, "already_cast");
    const zone = Number(body.zone);
    if (!ZONES[zone]) fail(400, "bad_zone");
    if (zone > st.gear.zone) fail(409, "locked");
    if (st.energy < ZONES[zone].cost) fail(409, "no_energy");
    const fish = roll(zone, st.gear.rod), f = FISH[fish.f], before = st.sold;
    st.used += ZONES[zone].cost; st.casts++; st.caught++;
    st.book[fish.f] = Math.max(st.book[fish.f] || 0, fish.size);
    // The orca is too big for any bag, so it's sold on the spot. Anything else has to fit in the space left.
    let kept = "bag";
    if (f[2] === 5) { st.sold += fish.size; kept = "sold"; }
    else if (st.bag + fish.size <= st.gear.bag) st.bag += fish.size;
    else kept = fish.size > st.gear.bag ? "too_big" : "bag_full";
    if (f[2] >= 3 && kept !== "too_big" && kept !== "bag_full") st.brag = { f: fish.f, size: fish.size, at: now() };
    st.last = { f: fish.f, size: fish.size, kept };
    await games.setPos(code, pid, save(st));
    return { ok: true, f: fish.f, name: f[1], tier: f[2], size: fish.size, kept, bag: st.bag, sold: st.sold, energy: st.energy - ZONES[zone].cost, used: st.used, casts: st.casts,
             unlocked: newUnlocks(before, st.sold) };
  }
  if (!isHost) fail(403, "host_only");
  if (path === "/game/next") {
    if (meta.phase === "lobby") {
      const players = await games.players(code);
      if (!players.length) fail(409, "no_players");
      const t = now();
      await games.updateMeta(code, { phase: "live", startAt: t + GO_MS, endsAt: t + GO_MS + meta.settings.minutes * 60000 }, "lobby", -1);
    } else if (meta.phase === "live") await games.updateMeta(code, { phase: "done" }, "live", meta.qi);
    return { ok: true };
  }
  if (path === "/game/kick") {
    const who = String(body.pid || "").slice(0, 12);
    await games.removePlayer(code, who);
    await games.updateMeta(code, { kicked: [...(meta.kicked || []), who] });
    return { ok: true };
  }
  if (path === "/game/end") { await games.updateMeta(code, { phase: "done" }); return { ok: true }; }
  fail(404, "not_found");
}
// The names of anything that selling just unlocked
function newUnlocks(before, sold) {
  return UNLOCKS.filter((u) => u.need > before && u.need <= sold).map((u) => u.name);
}

export function fishView(meta, players, { isHost, pid, t = Date.now() }) {
  const nq = meta.questions.length;
  const rows = players.map((p) => ({ p, st: play(meta, p) }));
  const mine = rows.find((r) => r.p.sk === "p#" + pid);
  const out = { code: meta.pk.slice(2), mode: "fish", pace: "self", phase: meta.phase, nq, settings: meta.settings, isHost,
                joined: !!mine, players: players.length, now: t, boss: { max: 0, hp: 0, zaps: 0 } };
  const pub = (r) => ({ pid: r.p.sk.slice(2), nick: r.p.nick, look: r.p.look || null, gold: !!r.p.gold, sold: r.st.sold, caught: r.st.caught,
                        kinds: Object.keys(r.st.book).length, right: r.st.right, n: r.st.answered, ...(isHost ? { energy: r.st.energy } : {}) });
  if (meta.phase === "lobby" || isHost) out.names = players.map((p) => ({ pid: p.sk.slice(2), nick: p.nick, look: p.look || null, pin: p.pin || null, gold: !!p.gold, want: isHost && p.pending ? p.want : undefined }));
  if (mine) {
    const st = mine.st;
    out.me = { nick: mine.p.nick, look: mine.p.look || null, want: mine.p.pending ? mine.p.want : undefined, right: st.right, n: st.answered,
               earned: st.earned, used: st.used, energy: st.energy, casts: st.casts, bag: st.bag, sold: st.sold, book: st.book, x: st.x, gear: st.gear, caught: st.caught };
    out.n = st.n;
  }
  // The lists of fish, zones and unlocks, so the browser draws them the same way the server rolls them
  if (mine || isHost) out.dex = { fish: FISH, zones: ZONES, unlocks: UNLOCKS, tiers: TIERS };
  const ranked = rows.slice().sort((a, b) => b.st.sold - a.st.sold).map(pub);
  if (meta.phase === "live") {
    out.endsAt = meta.endsAt; out.startAt = meta.startAt;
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
