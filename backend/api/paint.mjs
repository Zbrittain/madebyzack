// Paint Rush: two teams paint a big square-based map by running over it.
//
// Pupils answer at their own pace until the time runs out. Each right answer gives the energy the
// teacher picked (settings.energy). Running and jumping use energy (the same as Cloud Climb), and any
// square you run over (or wall you touch) turns your team's colour. The team with more of the map wins.
//
// The map itself lives in the browser (assets/paint.js): the server only needs its size, MAP_W x MAP_H
// squares, numbered row * MAP_W + column (row 0 at the bottom). Each player keeps the squares they
// painted, with the time (tenths of a second since the start), in pos.paint. A square belongs to the
// team of whoever painted it last (in calm mode: first, so nobody can paint over the other team).
//
// Teams are shared out evenly when the game starts (late joiners go to the smaller team), kept in pos.team.
//
// Routes (games.mjs passes these on when the game's mode is "paint"):
//   /game/state {code}
//   /game/answer {code, n, choice}      n = how many questions this player has answered
//   /game/paint {code, used, x, y, add} where the player is now, and the squares painted since last time
//   /game/next {code} host: start, or end early     /game/kick, /game/end host
//   /game/quake {code} host: earthquake        /game/bounce {code, pid} host: bounce one player
//   /game/move {code, pid, x, y} host: pick a player up on the board and drop them somewhere else
import { selfQi, choiceOf } from "./games.mjs";
// The game clock starts GO_MS after the teacher presses Start, so it doesn't run during everyone's 3, 2, 1 (assets/fx.js countdown)
const GO_MS = 16000;   // 12 s of How to play slides, then 3, 2, 1 (game.js intro)

export const START_ENERGY = 60;  // everyone starts with this much
export const JUMP_COST = 5;      // energy for each jump (walking costs 1 for every 20 units)
export const MAP_W = 160, MAP_H = 60, TILE = 16;   // squares across and up, and units per square
export const MAX_ADD = 80;       // squares one update can paint
export const REACH = 40;         // squares painted must be this close (in squares) to where you are
export const COLOURS = 4;
// Punching (Zack, 2026-12-09): a teacher setting. A punch knocks a player on the other team back and costs
// PUNCH_COST energy. Someone just punched is safe for SAFE_MS, so nobody gets picked on. Kept in the game's
// meta as "pu#<pid>" {n, at} (punches thrown) and "hit#<pid>" {n, dir, at, by} (last time punched).
export const PUNCH_COST = 15, SAFE_MS = 3000, PUNCH_GAP = 700, PUNCH_REACH = 10;   // reach in squares, loose because positions are a moment old        // team colour pairs to pick from (the list is in paint.js)
const cleanMinutes = (m) => { m = Math.round(Number(m)); return m >= 1 && m <= 60 ? m : 8; };
const cleanEnergy = (n) => { n = Math.round(Number(n)); return n >= 1 && n <= 99999 ? n : 60; };

export function cleanPaintSettings(s) {
  s = s || {};
  const colours = Math.round(Number(s.colours));
  return { pace: "self", minutes: cleanMinutes(s.minutes), board: !!s.board, energy: cleanEnergy(s.energy),
           colours: colours >= 0 && colours < COLOURS ? colours : 0, calm: !!s.calm, pvp: !!s.pvp, theme: "paint", timer: 0 };
}

// Replays one player's answers: how much energy they've earned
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
  st.base = START_ENERGY + st.right * meta.settings.energy;
  st.used = pos.used || 0;
  st.team = pos.team === 0 || pos.team === 1 ? pos.team : null;
  st.x = pos.x == null ? null : pos.x; st.y = pos.y || 0;
  st.painted = pos.count || 0;
  st.vx = pos.vx || 0; st.vy = pos.vy || 0; st.f = pos.f || 1; st.g = pos.g === 0 ? 0 : 1;
  const pu = meta["pu#" + String(p.sk || "").slice(2)] || {};
  st.punches = pu.n || 0; st.punchCost = st.punches * PUNCH_COST;
  st.energy = Math.max(0, st.base - st.used - st.punchCost);
  return st;
}
const num = (v) => { v = Number(v); return Number.isFinite(v) ? v : NaN; };
// Where each team starts: its base at one end of the map
export const spawnX = (team) => (team ? MAP_W - 6 : 6) * TILE;
export const SPAWN_Y = 2 * TILE;

// Who owns each square: the team of whoever painted it last (calm: first). Ties go to the lower id.
export function owners(meta, players) {
  const best = new Map(), calm = !!meta.settings.calm;
  players.forEach((p) => {
    const pos = p.pos || {}, team = pos.team;
    if (team !== 0 && team !== 1) return;
    const id = p.sk;
    Object.entries(pos.paint || {}).forEach(([k, t]) => {
      const b = best.get(k);
      if (!b || (calm ? t < b.t : t > b.t) || (t === b.t && id < b.id)) best.set(k, { t, id, team });
    });
  });
  const lists = [[], []];
  best.forEach((b, k) => lists[b.team].push(Number(k)));
  lists.forEach((l) => l.sort((a, b) => a - b));
  return lists;
}
// A list of square numbers, short: gaps between them in base 36
export const pack = (l) => { let last = 0; return l.map((k) => { const d = k - last; last = k; return d.toString(36); }).join(","); };

async function giveTeam(games, code, meta, players, p) {
  const counts = [0, 0];
  players.forEach((q) => { const t = (q.pos || {}).team; if (t === 0 || t === 1) counts[t]++; });
  const team = counts[0] <= counts[1] ? 0 : 1;
  const pos = { used: 0, x: spawnX(team), y: SPAWN_Y, team, paint: {}, count: 0 };
  await games.setPos(code, p.sk.slice(2), pos);
  p.pos = pos;
}

export async function paintRoute({ path, body, code, meta, pid, isHost, games, fail }) {
  const live = () => meta.phase === "live" && Date.now() <= meta.endsAt + 3000;
  if (path === "/game/state") {
    const players = await games.players(code);
    if (meta.phase === "live" && Date.now() > meta.endsAt) {
      await games.updateMeta(code, { phase: "done" }, "live", meta.qi);
      meta.phase = "done";
    }
    // Joined after the start: join the smaller team
    const mine = players.find((p) => p.sk === "p#" + pid);
    if (meta.phase === "live" && mine && !((mine.pos || {}).team === 0 || (mine.pos || {}).team === 1)) await giveTeam(games, code, meta, players, mine);
    return paintView(meta, players, { isHost, pid });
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
    const right = ch === q.c;
    const got = right ? meta.settings.energy : 0;
    return { ok: true, right, c: q.c, why: q.why, got, base: st.base + got };
  }
  if (path === "/game/paint") {
    if (!live()) fail(409, "too_late");
    const p = await games.getPlayer(code, pid);
    if (!p) fail(403, "not_joined");
    const st = play(meta, p);
    if (st.team == null) fail(409, "no_team");
    const used = Math.round(num(body.used)), x = Math.round(num(body.x)), y = Math.round(num(body.y));
    if (![used, x, y].every(Number.isFinite)) fail(400, "bad_move");
    // Never more energy than earned, never less than already used, and inside the map
    if (used < st.used || used > st.base - st.punchCost || x < 0 || x > MAP_W * TILE || y < 0 || y > MAP_H * TILE) fail(409, "bad_move");
    const add = Array.isArray(body.add) ? body.add.slice(0, MAX_ADD + 1) : [];
    if (add.length > MAX_ADD) fail(409, "bad_move");
    const cx = x / TILE, cy = y / TILE, ox = (st.x == null ? spawnX(st.team) : st.x) / TILE, oy = st.y / TILE;
    const paint = { ...((p.pos || {}).paint || {}) };
    const t = Math.max(0, Math.round((Date.now() - meta.startAt + GO_MS) / 100));   // from the moment Start was pressed
    let count = st.painted;
    for (const k of add) {
      const i = Math.round(num(k));
      if (!Number.isInteger(i) || i < 0 || i >= MAP_W * MAP_H) fail(400, "bad_move");
      const col = i % MAP_W, row = Math.floor(i / MAP_W);
      // Only squares near where you are now or where you were last time
      const near = (ax, ay) => Math.abs(col - ax) <= REACH && Math.abs(row - ay) <= REACH;
      if (!near(cx, cy) && !near(ox, oy)) fail(409, "bad_move");
      if (paint[i] == null) count++;
      paint[i] = t;
    }
    // Speed, facing and on-the-ground, so classmates' screens can show them running and jumping smoothly
    const clip = (v, n) => Math.max(-n, Math.min(n, Math.round(num(v)) || 0));
    await games.setPos(code, pid, { used, x, y, team: st.team, paint, count, vx: clip(body.vx, 400), vy: clip(body.vy, 1200), f: body.f < 0 ? -1 : 1, g: body.g ? 1 : 0 });
    return { ok: true };
  }
  if (path === "/game/punch") {
    if (!live()) fail(409, "too_late");
    if (!meta.settings.pvp) fail(403, "no_pvp");
    const p = await games.getPlayer(code, pid);
    if (!p) fail(403, "not_joined");
    const st = play(meta, p), now = Date.now(), pu = meta["pu#" + pid] || { n: 0, at: 0 };
    if (st.team == null) fail(409, "no_team");
    if (st.energy < PUNCH_COST) fail(409, "no_energy");
    if (now - pu.at < PUNCH_GAP) fail(409, "too_soon");
    const who = String(body.pid || "").slice(0, 12), q = who && who !== pid ? await games.getPlayer(code, who) : null;
    if (!q) fail(404, "no_target");
    const qt = play(meta, q), hit = meta["hit#" + who] || { n: 0, at: 0 };
    if (qt.team == null || qt.team === st.team) fail(409, "same_team");
    if (now - hit.at < SAFE_MS) fail(409, "safe");
    if (Math.abs((st.x ?? 0) - (qt.x ?? 0)) > PUNCH_REACH * TILE || Math.abs(st.y - qt.y) > PUNCH_REACH * TILE / 2) fail(409, "too_far");
    const dir = (qt.x ?? 0) >= (st.x ?? 0) ? 1 : -1;
    await games.updateMeta(code, { ["pu#" + pid]: { n: pu.n + 1, at: now }, ["hit#" + who]: { n: hit.n + 1, dir, at: now, by: p.nick } });
    return { ok: true, energy: st.energy - PUNCH_COST };
  }
  if (!isHost) fail(403, "host_only");
  if (path === "/game/next") {
    if (meta.phase === "lobby") {
      const players = await games.players(code);
      if (!players.length) fail(409, "no_players");
      // Share everyone out into two even teams, in a random order
      const order = players.map((p) => ({ p, r: Math.random() })).sort((a, b) => a.r - b.r).map((o) => o.p);
      for (let i = 0; i < order.length; i++) {
        const team = i % 2;
        await games.setPos(code, order[i].sk.slice(2), { used: 0, x: spawnX(team), y: SPAWN_Y, team, paint: {}, count: 0 });
      }
      const t = Date.now();
      await games.updateMeta(code, { phase: "live", startAt: t + GO_MS, endsAt: t + GO_MS + meta.settings.minutes * 60000 }, "lobby", -1);
    } else if (meta.phase === "live") await games.updateMeta(code, { phase: "done" }, "live", meta.qi);
    return { ok: true };
  }
  // Teacher powers (Zack, 2026-12-07): an earthquake shakes everyone (and can knock them off ledges),
  // and clicking a player on the board bounces them in a random direction. Each just counts up; browsers act on a change.
  if (path === "/game/quake") {
    if (meta.phase !== "live") fail(409, "too_late");
    if (Date.now() - (meta.quakeAt || 0) < 4000) return { ok: true, quake: meta.quake || 0 };   // one at a time
    await games.updateMeta(code, { quake: (meta.quake || 0) + 1, quakeAt: Date.now() });
    return { ok: true, quake: (meta.quake || 0) + 1 };
  }
  if (path === "/game/bounce") {
    if (meta.phase !== "live") fail(409, "too_late");
    const who = String(body.pid || "").slice(0, 12), bounces = { ...(meta.bounces || {}) };
    bounces[who] = (bounces[who] || 0) + 1;
    await games.updateMeta(code, { bounces });
    return { ok: true };
  }
  // The teacher dragged a player to a new spot (Zack, 2026-12-08). The pupil's browser jumps there when n goes up.
  if (path === "/game/move") {
    if (meta.phase !== "live") fail(409, "too_late");
    const who = String(body.pid || "").slice(0, 12), x = Math.round(num(body.x)), y = Math.round(num(body.y));
    if (!Number.isFinite(x) || !Number.isFinite(y)) fail(400, "bad_move");
    const moves = { ...(meta.moves || {}) }, last = moves[who] || { n: 0 };
    moves[who] = { n: last.n + 1, x: Math.max(TILE / 2, Math.min(MAP_W * TILE - TILE / 2, x)), y: Math.max(2 * TILE, Math.min((MAP_H - 3) * TILE, y)) };
    await games.updateMeta(code, { moves });
    return { ok: true, move: moves[who] };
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

export function paintView(meta, players, { isHost, pid }) {
  const nq = meta.questions.length;
  const rows = players.map((p) => ({ p, st: play(meta, p) }));
  const mine = rows.find((r) => r.p.sk === "p#" + pid);
  const out = { code: meta.pk.slice(2), mode: "paint", pace: "self", phase: meta.phase, nq, settings: meta.settings, isHost,
                joined: !!mine, players: players.length, now: Date.now(), boss: { max: 0, hp: 0, zaps: 0 } };
  const pub = (r) => ({ pid: r.p.sk.slice(2), nick: r.p.nick, look: r.p.look || null, gold: !!r.p.gold, team: r.st.team, painted: r.st.painted,
                        x: r.st.x, y: r.st.y, right: r.st.right, n: r.st.answered,
                        pn: (meta["pu#" + r.p.sk.slice(2)] || {}).n || 0, hn: (meta["hit#" + r.p.sk.slice(2)] || {}).n || 0, ...(isHost ? { energy: r.st.energy } : {}) });
  if (meta.phase === "lobby" || isHost) out.names = players.map((p) => ({ pid: p.sk.slice(2), nick: p.nick, look: p.look || null, pin: p.pin || null, gold: !!p.gold, want: isHost && p.pending ? p.want : undefined }));
  if (mine) {
    const st = mine.st;
    out.me = { nick: mine.p.nick, look: mine.p.look || null, want: mine.p.pending ? mine.p.want : undefined, right: st.right, n: st.answered,
               base: st.base, used: st.used, energy: st.energy, team: st.team, x: st.x, y: st.y, painted: st.painted, bounce: (meta.bounces || {})[pid] || 0, punches: st.punches, punchCost: st.punchCost, hit: meta["hit#" + pid] || null, moved: (meta.moves || {})[pid] || null };
    out.n = st.n;
  }
  const ranked = rows.slice().sort((a, b) => b.st.painted - a.st.painted).map(pub);
  if (meta.phase !== "lobby") {
    const own = owners(meta, players);
    out.own = [pack(own[0]), pack(own[1])];
    out.teamSize = [0, 1].map((t) => rows.filter((r) => r.st.team === t).length);
    // Which team won (more squares), for the Brittcoin prize in games.mjs
    const n0 = (own[0] || []).length, n1 = (own[1] || []).length;
    if (meta.phase === "done" && mine && n0 !== n1) out.teamWon = mine.st.team === (n0 > n1 ? 0 : 1);
  }
  if (meta.phase === "live") {
    out.endsAt = meta.endsAt; out.startAt = meta.startAt;
    out.quake = meta.quake || 0;
    out.answered = rows.reduce((a, r) => a + r.st.answered, 0);
    out.right = rows.reduce((a, r) => a + r.st.right, 0);
    if (mine) {
      const qi = selfQi(pid, mine.st.answered, nq), q = meta.questions[qi]; out.q = { q: q.q, a: q.a, t: q.t };
      out.others = rows.filter((r) => r !== mine && r.st.team != null).slice(0, 40).map((r) => ({ pid: r.p.sk.slice(2), look: r.p.look || null, nick: r.p.nick, team: r.st.team, x: r.st.x, y: r.st.y, vx: r.st.vx, vy: r.st.vy, f: r.st.f, g: r.st.g, pn: (meta["pu#" + r.p.sk.slice(2)] || {}).n || 0, hn: (meta["hit#" + r.p.sk.slice(2)] || {}).n || 0, safe: Date.now() - ((meta["hit#" + r.p.sk.slice(2)] || {}).at || 0) < SAFE_MS }));
    }
  }
  if (isHost) out.top = ranked;
  else if (meta.settings.board) out.top = ranked.slice(0, meta.phase === "done" ? 3 : 5);
  if (meta.phase === "done") {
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
