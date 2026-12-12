// Bumper Ball class matches (stage 2, Zack 2026-12-12). Kart football: two teams, bumper karts, a big ball.
//
// The fast part (where every kart and ball is, 8 to 10 times a second) does NOT go through here: browsers keep a
// live link open (live.mjs, API Gateway WebSockets) and the teacher's board runs the ball, the goals and the computer
// karts (always called Bob). This file only keeps what must be shared and safe:
//   - the questions and answers (energy and gems come from right answers, like Paint Rush)
//   - teams and pitches, shared out when the teacher presses Start (late joiners go to the smaller side)
//   - the score and each player's goals and ball touches, which the board reports after each goal (/game/goal)
//   - when the game starts and ends
// Two pitches (Zack, 2026-12-12): with lots of players the class plays on two smaller pitches side by side.
// Both pitches add up to one team score. settings.pitches "auto" uses two from PITCH2_AT players.
//
// Routes (games.mjs passes these on when the game's mode is "bumper"):
//   /game/state {code}                 also gives the live link address (ws)
//   /game/answer {code, n, choice}     n = how many questions this player has answered
//   /game/next {code} host: start, or end early     /game/kick, /game/end host
//   /game/goal {code, score, stats}    host: the score on each pitch and {pid: [goals, touches]}
import { selfQi, choiceOf } from "./games.mjs";
const GO_MS = 16000;   // 12 s of How to play slides, then 3, 2, 1 (game.js intro)

export const START_ENERGY = 60, E_RIGHT = 34, GEMS_RIGHT = 5, GEMS_GOAL = 10;
export const PITCH2_AT = 17;   // "auto": two pitches from this many players
const SIZES = ["auto", "s", "m", "l"], LEVELS = ["easy", "normal", "hard", "extreme"], SPEEDS = ["slow", "normal", "fast"];
const one = (v, list, d) => (list.includes(v) ? v : d);
const cleanMinutes = (m) => { m = Math.round(Number(m)); return m >= 1 && m <= 30 ? m : 5; };

const cleanPer = (n, def) => { n = Math.round(Number(n)); return n >= 1 && n <= 99999 ? n : def; };   // gems or energy for each right answer (Zack 2026-12-12: any number up to 99999)
export function cleanBumperSettings(s) {
  s = s || {};
  const p = String(s.pitches);
  return { pace: "self", minutes: cleanMinutes(s.minutes), board: !!s.board, size: one(s.size, SIZES, "auto"), level: one(s.level, LEVELS, "normal"),
           speed: one(s.speed, SPEEDS, "normal"), energy: s.energy !== false, pitches: p === "1" || p === "2" ? Number(p) : "auto",
           bobs: s.bobs !== false, theme: "bumper", timer: 0, gems: cleanPer(s.gems, GEMS_RIGHT) };
}
export const pitchesFor = (settings, n) => (settings.pitches === 2 ? 2 : settings.pitches === 1 ? 1 : n >= PITCH2_AT ? 2 : 1);

// Replays one player's answers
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
  const pos = p.pos || {}, pid = String(p.sk || "").slice(2), my = (meta.stats || {})[pid] || [0, 0];
  st.team = pos.team === 0 || pos.team === 1 ? pos.team : null;
  st.pitch = pos.pitch === 1 ? 1 : 0;
  st.goals = my[0] || 0; st.touches = my[1] || 0;
  st.points = st.goals * 5 + Math.min(st.touches, 200);
  st.base = START_ENERGY + st.right * E_RIGHT;          // energy earned (the browser keeps what it has used)
  st.gems = st.right * ((meta.settings && meta.settings.gems) || GEMS_RIGHT) + st.goals * GEMS_GOAL;   // gems earned (the browser keeps what it has spent)
  return st;
}

// Teams and pitches for everyone, in a random order: alternate teams, then alternate pitches within each team
export function shareOut(players, pitches) {
  const order = players.map((p) => ({ p, r: Math.random() })).sort((a, b) => a.r - b.r).map((o) => o.p);
  return order.map((p, i) => ({ p, pos: { team: i % 2, pitch: pitches === 2 ? Math.floor(i / 2) % 2 : 0 } }));
}
// A late joiner: the pitch with fewer players, then the smaller team on it
export function lateSpot(players, pitches) {
  const c = [[0, 0], [0, 0]];
  players.forEach((q) => { const s = q.pos || {}; if (s.team === 0 || s.team === 1) c[s.pitch === 1 ? 1 : 0][s.team]++; });
  const pitch = pitches === 2 && c[1][0] + c[1][1] < c[0][0] + c[0][1] ? 1 : 0;
  return { pitch, team: c[pitch][0] <= c[pitch][1] ? 0 : 1 };
}

const num = (v) => { v = Number(v); return Number.isFinite(v) ? v : 0; };

export async function bumperRoute({ path, body, code, meta, pid, isHost, games, fail }) {
  const live = () => meta.phase === "live" && Date.now() <= meta.endsAt + 3000;
  if (path === "/game/state") {
    const players = await games.players(code);
    if (meta.phase === "live" && Date.now() > meta.endsAt + 1500) {
      await games.updateMeta(code, { phase: "done" }, "live", meta.qi);
      meta.phase = "done";
    }
    const mine = players.find((p) => p.sk === "p#" + pid);
    if (meta.phase === "live" && mine && !isHost && !((mine.pos || {}).team === 0 || (mine.pos || {}).team === 1)) {
      const pos = lateSpot(players, meta.pitches || 1);
      await games.setPos(code, pid, pos); mine.pos = pos;
    }
    return bumperView(meta, players, { isHost, pid });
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
    return { ok: true, right, c: q.c, why: q.why, got: right ? E_RIGHT : 0, gems: right ? (meta.settings.gems || GEMS_RIGHT) : 0, base: st.base + (right ? E_RIGHT : 0) };
  }
  if (!isHost) fail(403, "host_only");
  if (path === "/game/next") {
    if (meta.phase === "lobby") {
      const players = (await games.players(code)).filter((p) => !p.host);
      if (!players.length) fail(409, "no_players");
      const pitches = pitchesFor(meta.settings, players.length);
      for (const { p, pos } of shareOut(players, pitches)) await games.setPos(code, p.sk.slice(2), pos);
      const t = Date.now();
      await games.updateMeta(code, { phase: "live", pitches, score: [[0, 0], [0, 0]], stats: {}, startAt: t + GO_MS, endsAt: t + GO_MS + meta.settings.minutes * 60000 }, "lobby", -1);
    } else if (meta.phase === "live") await games.updateMeta(code, { phase: "done" }, "live", meta.qi);
    return { ok: true };
  }
  // The board reports the score after each goal (and now and then): both pitches, and each player's goals and touches
  if (path === "/game/goal") {
    if (meta.phase !== "live") return { ok: true };
    const sc = Array.isArray(body.score) ? body.score.slice(0, 2).map((s) => [0, 1].map((i) => Math.max(0, Math.min(999, Math.round(num((s || [])[i])))))) : [[0, 0]];
    while (sc.length < 2) sc.push([0, 0]);
    const stats = {};
    Object.entries(body.stats && typeof body.stats === "object" ? body.stats : {}).slice(0, 80).forEach(([k, v]) => {
      if (!/^[\w-]{1,12}$/.test(k) || !Array.isArray(v)) return;
      stats[k] = [Math.max(0, Math.min(99, Math.round(num(v[0])))), Math.max(0, Math.min(9999, Math.round(num(v[1]))))];
    });
    await games.updateMeta(code, { score: sc, stats });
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

export const totals = (meta) => { const s = meta.score || [[0, 0], [0, 0]]; return [s[0][0] + (s[1] ? s[1][0] : 0), s[0][1] + (s[1] ? s[1][1] : 0)]; };

export function bumperView(meta, players, { isHost, pid }) {
  const nq = meta.questions.length;
  const rows = players.map((p) => ({ p, st: play(meta, p) }));
  const mine = rows.find((r) => r.p.sk === "p#" + pid);
  const out = { code: meta.pk.slice(2), mode: "bumper", pace: "self", phase: meta.phase, nq, settings: meta.settings, isHost,
                joined: !!mine, players: players.length, now: Date.now(), boss: { max: 0, hp: 0, zaps: 0 },
                ws: process.env.LIVE_URL || "", pitches: meta.pitches || 1, score: meta.score || [[0, 0], [0, 0]], total: totals(meta) };
  const pub = (r) => ({ pid: r.p.sk.slice(2), nick: r.p.nick, look: r.p.look || null, gold: !!r.p.gold, team: r.st.team, pitch: r.st.pitch,
                        goals: r.st.goals, touches: r.st.touches, points: r.st.points, right: r.st.right, n: r.st.answered });
  if (meta.phase === "lobby" || isHost) out.names = players.map((p) => ({ pid: p.sk.slice(2), nick: p.nick, look: p.look || null, pin: p.pin || null, gold: !!p.gold, want: isHost && p.pending ? p.want : undefined }));
  if (mine) {
    const st = mine.st;
    out.me = { pid, nick: mine.p.nick, look: mine.p.look || null, want: mine.p.pending ? mine.p.want : undefined, right: st.right, n: st.answered,
               base: st.base, gems: st.gems, team: st.team, pitch: st.pitch, goals: st.goals };
    out.n = st.n;
  }
  const ranked = rows.filter((r) => r.st.team != null || meta.phase === "lobby").sort((a, b) => b.st.points - a.st.points || b.st.right - a.st.right).map(pub);
  if (meta.phase !== "lobby") {
    out.teamSize = [0, 1].map((t) => rows.filter((r) => r.st.team === t).length);
    const t = totals(meta);
    if (meta.phase === "done" && mine && mine.st.team != null && t[0] !== t[1]) out.teamWon = mine.st.team === (t[0] > t[1] ? 0 : 1);
  }
  if (meta.phase === "live") {
    out.endsAt = meta.endsAt; out.startAt = meta.startAt;
    out.answered = rows.reduce((a, r) => a + r.st.answered, 0);
    out.right = rows.reduce((a, r) => a + r.st.right, 0);
    if (mine && !isHost) { const qi = selfQi(pid, mine.st.answered, nq), q = meta.questions[qi]; out.q = { q: q.q, a: q.a, t: q.t }; }
  }
  // Everyone on the pitches (names and looks), so the board and each pupil can draw them
  if (meta.phase !== "lobby") out.roster = rows.filter((r) => r.st.team != null).map((r) => ({ pid: r.p.sk.slice(2), nick: r.p.nick, look: r.p.look || null, team: r.st.team, pitch: r.st.pitch }));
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
