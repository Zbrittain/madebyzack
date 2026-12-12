// Cloud Climb: answer questions to earn energy, then climb a wide world of platforms up to the cloud.
//
// Pupils answer at their own pace until the time runs out. Each right answer gives
// the energy the teacher picked (settings.energy). Any movement uses energy: walking
// uses 1 for every 2 m, each jump uses 5 and each double jump in the air 10. Each bit
// collected on the way gives 3 energy. Miss a ledge and you fall, maybe a long
// way. The highest point you reached is your score.
//
// Answers are kept in order in the player's ans map (question * 4 + choice), so the
// energy earned is worked out from them each time. The browser runs the climbing and
// sends its position every second or so (/game/climb). The server checks it never
// uses more energy than it earned, or climbs higher than the jumps that energy pays for could reach
// (a spring or a lift can go a bit higher than a normal jump, so the limit is generous).
//
// Routes (games.mjs passes these on when the game's mode is "climb"):
//   /game/state {code}
//   /game/answer {code, n, choice}      n = how many questions this player has answered
//   /game/climb {code, used, x, y, best, bits} where the player is now
//   /game/next {code} host: start, or end early     /game/kick, /game/end host
//   Teacher powers (Zack, 2026-12-09, like Paint Rush): /game/wind {code, dir} blows everyone left (-1) or right (1)
//   for WIND_MS; /game/bounce {code, pid} bounces one player; /game/move {code, pid, x, y} drops a player somewhere new.
import { selfQi, choiceOf } from "./games.mjs";
// The game clock starts GO_MS after the teacher presses Start, so it doesn't run during everyone's 3, 2, 1 (assets/fx.js countdown)
const GO_MS = 16000;   // 12 s of How to play slides, then 3, 2, 1 (game.js intro)

export const START_ENERGY = 60;  // everyone starts with this much
export const JUMP_COST = 5;      // energy for each jump (walking costs 1 for every 20 units)
export const DOUBLE_COST = 10;   // energy for a double jump (Zack, 2026-12-09: double jumps should cost more). The height check below
                                 // counts every 5 energy as a jump, so dearer double jumps only make it stricter for cheats, never for real players.
export const BIT_ENERGY = 3;     // energy for each bit collected
export const MAX_RISE = 200;    // the most one jump can climb (with a lift), in units (10 units = 1 metre); springs bounce for free, so there's extra room
export const WORLD_W = 2400;    // the world's width in units
export const WIND_MS = 20000;   // how long a gust of wind blows
const cleanMinutes = (m) => { m = Math.round(Number(m)); return m >= 1 && m <= 60 ? m : 8; };
const cleanEnergy = (n) => { n = Math.round(Number(n)); return n >= 1 && n <= 99999 ? n : 60; };

export function cleanClimbSettings(s) {
  s = s || {};
  return { pace: "self", minutes: cleanMinutes(s.minutes), board: !!s.board, energy: cleanEnergy(s.energy),
           nets: s.nets !== false, theme: "climb", calm: false, timer: 0 };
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
  st.base = START_ENERGY + st.right * meta.settings.energy;   // energy from answers
  st.bits = pos.bits || 0;
  st.earned = st.base + st.bits * BIT_ENERGY;
  st.used = pos.used || 0; st.x = pos.x == null ? WORLD_W / 2 : pos.x; st.y = pos.y || 0; st.best = pos.best || 0;
  st.energy = Math.max(0, st.earned - st.used);
  return st;
}
const num = (v) => { v = Number(v); return Number.isFinite(v) ? v : NaN; };

export async function climbRoute({ path, body, code, meta, pid, isHost, games, fail }) {
  const live = () => meta.phase === "live" && Date.now() <= meta.endsAt + 3000;
  if (path === "/game/state") {
    const players = await games.players(code);
    if (meta.phase === "live" && Date.now() > meta.endsAt) {
      await games.updateMeta(code, { phase: "done" }, "live", meta.qi);
      meta.phase = "done";
    }
    return climbView(meta, players, { isHost, pid });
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
    return { ok: true, right, c: q.c, why: q.why, got, base: st.base + got, earned: st.earned + got };
  }
  if (path === "/game/climb") {
    if (!live()) fail(409, "too_late");
    const p = await games.getPlayer(code, pid);
    if (!p) fail(403, "not_joined");
    const st = play(meta, p);
    const used = Math.round(num(body.used)), x = Math.round(num(body.x)), y = Math.round(num(body.y));
    let best = Math.round(num(body.best)), bits = body.bits == null ? st.bits : Math.round(num(body.bits));
    if (![used, x, y, best, bits].every(Number.isFinite)) fail(400, "bad_move");
    best = Math.max(st.best, best);
    // Bits only go up, and there are only so many on the way up
    bits = Math.max(st.bits, bits);
    if (bits > Math.floor(best / 40) + 3) fail(409, "bad_move");
    // Never more energy than earned, never less than already used, and no higher than the jumps it pays for reach
    // (the last jump can cost less than JUMP_COST when energy runs low, hence the + 1)
    if (used < st.used || used > st.base + bits * BIT_ENERGY) fail(409, "bad_move");
    // A teacher who moved this player up gave them that height for free
    const gift = ((meta.moves || {})[pid] || {}).gift || 0;
    if (best > (Math.floor(used / JUMP_COST) + 1) * MAX_RISE + 200 + gift || y > best || y < 0 || x < 0 || x > WORLD_W) fail(409, "bad_move");
    await games.setPos(code, pid, { used, x, y, best, bits });
    return { ok: true };
  }
  if (!isHost) fail(403, "host_only");
  if (path === "/game/next") {
    if (meta.phase === "lobby") {
      const players = await games.players(code);
      if (!players.length) fail(409, "no_players");
      const t = Date.now();
      await games.updateMeta(code, { phase: "live", startAt: t + GO_MS, endsAt: t + GO_MS + meta.settings.minutes * 60000 }, "lobby", -1);
    } else if (meta.phase === "live") await games.updateMeta(code, { phase: "done" }, "live", meta.qi);
    return { ok: true };
  }
  if (path === "/game/wind") {
    if (meta.phase !== "live") fail(409, "too_late");
    const w = meta.wind || { n: 0, until: 0 };
    if (Date.now() < w.until) return { ok: true, wind: w };   // one gust at a time
    const wind = { n: w.n + 1, dir: Number(body.dir) < 0 ? -1 : 1, until: Date.now() + WIND_MS };
    await games.updateMeta(code, { wind });
    return { ok: true, wind };
  }
  if (path === "/game/bounce") {
    if (meta.phase !== "live") fail(409, "too_late");
    const who = String(body.pid || "").slice(0, 12), bounces = { ...(meta.bounces || {}) };
    bounces[who] = (bounces[who] || 0) + 1;
    await games.updateMeta(code, { bounces });
    return { ok: true };
  }
  if (path === "/game/move") {
    if (meta.phase !== "live") fail(409, "too_late");
    const who = String(body.pid || "").slice(0, 12), x = Math.round(num(body.x)), y = Math.round(num(body.y));
    if (!Number.isFinite(x) || !Number.isFinite(y)) fail(400, "bad_move");
    const moves = { ...(meta.moves || {}) }, last = moves[who] || { n: 0, y: 0 };
    const ny = Math.max(0, Math.min(20000, y));
    moves[who] = { n: last.n + 1, x: Math.max(10, Math.min(WORLD_W - 10, x)), y: ny, gift: Math.max(last.gift || 0, ny) };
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

export function climbView(meta, players, { isHost, pid }) {
  const nq = meta.questions.length;
  const rows = players.map((p) => ({ p, st: play(meta, p) }));
  const mine = rows.find((r) => r.p.sk === "p#" + pid);
  const out = { code: meta.pk.slice(2), mode: "climb", pace: "self", phase: meta.phase, nq, settings: meta.settings, isHost,
                joined: !!mine, players: players.length, now: Date.now(), boss: { max: 0, hp: 0, zaps: 0 }, seed: meta.pk.slice(2) };
  const pub = (r) => ({ pid: r.p.sk.slice(2), nick: r.p.nick, look: r.p.look || null, gold: !!r.p.gold, best: r.st.best, x: r.st.x, y: r.st.y, right: r.st.right, n: r.st.answered, ...(isHost ? { energy: r.st.energy } : {}) });
  if (meta.phase === "lobby" || isHost) out.names = players.map((p) => ({ pid: p.sk.slice(2), nick: p.nick, look: p.look || null, pin: p.pin || null, gold: !!p.gold, want: isHost && p.pending ? p.want : undefined }));
  if (mine) {
    const st = mine.st;
    out.me = { nick: mine.p.nick, look: mine.p.look || null, want: mine.p.pending ? mine.p.want : undefined, right: st.right, n: st.answered,
               base: st.base, bits: st.bits, earned: st.earned, used: st.used, energy: st.energy, x: st.x, y: st.y, best: st.best,
               bounce: (meta.bounces || {})[pid] || 0, moved: (meta.moves || {})[pid] || null };
    out.n = st.n;
  }
  const ranked = rows.slice().sort((a, b) => b.st.best - a.st.best).map(pub);
  if (meta.phase === "live") {
    out.endsAt = meta.endsAt; out.startAt = meta.startAt;
    if (meta.wind) out.wind = meta.wind;
    out.answered = rows.reduce((a, r) => a + r.st.answered, 0);
    out.right = rows.reduce((a, r) => a + r.st.right, 0);
    if (mine) {
      const qi = selfQi(pid, mine.st.answered, nq), q = meta.questions[qi]; out.q = { q: q.q, a: q.a, t: q.t };
      // Classmates climbing the same tower (drawn faded behind you)
      out.others = rows.filter((r) => r !== mine).slice(0, 40).map((r) => ({ pid: r.p.sk.slice(2), look: r.p.look || null, nick: r.p.nick, x: r.st.x, y: r.st.y }));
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
