// Bug Hunt at your own pace ("bug bounty"): squash bugs by answering questions, spend coins on power-ups.
//
// Each right answer squashes a bug and earns 10 coins (+10 bonus on every 3rd in a row). A wrong answer
// lets the bug escape and resets your streak. Coins buy power-ups:
//   Double zap  next 3 right answers earn double
//   Shield      your next wrong answer keeps your streak
//   Freeze      the player just ahead of you can't answer for 10 seconds (not in calm mode)
// Most coins when the time runs out wins.
//
// Like Server Tycoon, everything a player does is kept in order in their ans map and replayed:
// a number is an answer (question * 4 + choice), "p0"/"p1" buys a power-up, "f:<pid>:<ms>" is a freeze.
//
// Routes (games.mjs passes these on when the game's mode is "bounty"):
//   /game/state {code}   /game/answer {code, n, choice}   /game/buy {code, n, item}   item 0, 1 or 2
//   /game/next {code} host: start, or end early     /game/kick, /game/end host
import { selfQi } from "./games.mjs";
// The game clock starts GO_MS after the teacher presses Start, so it doesn't run during everyone's 3, 2, 1 (assets/fx.js countdown)
const GO_MS = 4000;

export const POWERS = [
  { name: "Double zap", cost: 30, what: "Your next 3 right answers earn double" },
  { name: "Shield", cost: 20, what: "Your next wrong answer keeps your streak" },
  { name: "Freeze", cost: 40, what: "The player just ahead of you can't answer for 10 seconds" },
];
export const PER_RIGHT = 10, STREAK_BONUS = 10, FREEZE_MS = 10000, SAFE_MS = 20000;
const cleanMinutes = (m) => { m = Math.round(Number(m)); return m >= 1 && m <= 60 ? m : 8; };

export function cleanBountySettings(s) {
  s = s || {};
  const calm = !!s.calm;
  return { pace: "self", minutes: cleanMinutes(s.minutes), board: !!s.board && !calm, calm, theme: calm ? "calm" : "circuit", timer: 0 };
}

// Replays one player's answers and buys
export function play(meta, p) {
  const st = { coins: 0, earned: 0, right: 0, answered: 0, run: 0, dbl: 0, shield: 0, wrong: [], got: [], freezes: [] };
  const ev = p.ans || {}, n = Object.keys(ev).length;
  for (let i = 0; i < n; i++) {
    const v = ev[i];
    if (typeof v === "string") {
      if (v.startsWith("f:")) {
        const [, to, t] = v.split(":");
        if (st.coins < POWERS[2].cost) continue;
        st.coins -= POWERS[2].cost; st.freezes.push({ to, t: Number(t) });
        continue;
      }
      const k = Number(v.slice(1));
      if (!(k === 0 || k === 1) || st.coins < POWERS[k].cost) continue;
      st.coins -= POWERS[k].cost;
      if (k === 0) st.dbl += 3; else st.shield++;
      continue;
    }
    const qi = Math.floor(v / 4), ch = v % 4, q = meta.questions[qi];
    if (!q) continue;
    st.answered++;
    if (ch === q.c) {
      st.right++; st.run++; st.got.push(qi);
      let gain = PER_RIGHT + (st.run % 3 === 0 ? STREAK_BONUS : 0);
      if (st.dbl > 0) { gain *= 2; st.dbl--; }
      st.coins += gain; st.earned += gain;
    } else {
      st.wrong.push(qi);
      if (st.shield > 0) st.shield--; else st.run = 0;
    }
  }
  st.n = n;
  return st;
}
// Answer value of a right answer for this state (before it is counted)
const gainNext = (st) => (PER_RIGHT + ((st.run + 1) % 3 === 0 ? STREAK_BONUS : 0)) * (st.dbl > 0 ? 2 : 1);

// Everyone's freezes, newest first: {from, to, t}
function allFreezes(rows) {
  const out = [];
  rows.forEach((r) => r.st.freezes.forEach((f) => out.push({ from: r.p.sk.slice(2), to: f.to, t: f.t })));
  return out.sort((a, b) => b.t - a.t);
}
const frozenUntil = (freezes, pid) => freezes.filter((f) => f.to === pid).reduce((m, f) => Math.max(m, f.t + FREEZE_MS), 0);
// Who a player's freeze hits: the player just ahead on coins, or second place if they're in the lead
function rivalOf(rows, pid) {
  const ranked = rows.slice().sort((a, b) => b.st.coins - a.st.coins);
  const i = ranked.findIndex((r) => r.p.sk === "p#" + pid);
  const r = i > 0 ? ranked[i - 1] : ranked[1];
  return r ? r.p : null;
}

export async function bountyRoute({ path, body, code, meta, pid, isHost, games, fail }) {
  const now = Date.now();
  const live = () => meta.phase === "live" && now <= meta.endsAt + 2000;
  if (path === "/game/state") {
    const players = await games.players(code);
    if (meta.phase === "live" && now > meta.endsAt) {
      await games.updateMeta(code, { phase: "done" }, "live", meta.qi);
      meta.phase = "done";
    }
    return bountyView(meta, players, { isHost, pid });
  }
  if (path === "/game/answer" || path === "/game/buy") {
    if (!live()) fail(409, "too_late");
    const p = await games.getPlayer(code, pid);
    if (!p) fail(403, "not_joined");
    const st = play(meta, p), n = Number(body.n);
    if (n !== st.n) fail(409, "already_answered");
    if (path === "/game/buy") {
      const k = Number(body.item);
      if (!(k >= 0 && k <= 2)) fail(400, "bad_item");
      if (st.coins < POWERS[k].cost) fail(409, "too_poor");
      if (k === 2) {
        if (meta.settings.calm) fail(409, "calm");
        const players = await games.players(code), rows = players.map((x) => ({ p: x, st: play(meta, x) }));
        const target = rivalOf(rows, pid);
        if (!target) fail(409, "no_rival");
        const tp = target.sk.slice(2), fz = allFreezes(rows), until = frozenUntil(fz, tp);
        if (until + SAFE_MS > now) fail(409, "rival_safe");
        if (!(await games.setAnswer(code, pid, n, "f:" + tp + ":" + now))) fail(409, "already_answered");
        return { ok: true, froze: target.nick };
      }
      if (!(await games.setAnswer(code, pid, n, "p" + k))) fail(409, "already_answered");
      return { ok: true };
    }
    const ch = Number(body.choice);
    if (!(ch >= 0 && ch <= 3)) fail(400, "bad_choice");
    if (!meta.settings.calm) {
      const players = await games.players(code);
      if (frozenUntil(allFreezes(players.map((x) => ({ p: x, st: play(meta, x) }))), pid) > now) fail(409, "frozen");
    }
    const qi = selfQi(pid, st.answered, meta.questions.length), q = meta.questions[qi];
    if (!(await games.setAnswer(code, pid, n, qi * 4 + ch))) fail(409, "already_answered");
    const right = ch === q.c;
    return { ok: true, right, c: q.c, why: q.why, coins: right ? gainNext(st) : 0, streak: right && (st.run + 1) % 3 === 0,
             doubled: right && st.dbl > 0, shielded: !right && st.shield > 0 };
  }
  if (!isHost) fail(403, "host_only");
  if (path === "/game/next") {
    if (meta.phase === "lobby") {
      const players = await games.players(code);
      if (!players.length) fail(409, "no_players");
      await games.updateMeta(code, { phase: "live", startAt: now + GO_MS, endsAt: now + GO_MS + meta.settings.minutes * 60000 }, "lobby", -1);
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

export function bountyView(meta, players, { isHost, pid }) {
  const nq = meta.questions.length, now = Date.now();
  const rows = players.map((p) => ({ p, st: play(meta, p) }));
  const mine = rows.find((r) => r.p.sk === "p#" + pid);
  const nickOf = (id) => { const r = rows.find((x) => x.p.sk === "p#" + id); return r ? r.p.nick : "someone"; };
  const fz = allFreezes(rows);
  const out = { code: meta.pk.slice(2), mode: "bounty", pace: "self", phase: meta.phase, nq, settings: meta.settings, isHost,
                joined: !!mine, players: players.length, now, boss: { max: 0, hp: 0, zaps: 0 } };
  const pub = (r) => ({ pid: r.p.sk.slice(2), nick: r.p.nick, look: r.p.look || null, gold: !!r.p.gold, coins: r.st.coins, right: r.st.right, n: r.st.answered,
                        frozen: frozenUntil(fz, r.p.sk.slice(2)) > now });
  if (meta.phase === "lobby" || isHost) out.names = players.map((p) => ({ pid: p.sk.slice(2), nick: p.nick, look: p.look || null, pin: p.pin || null, gold: !!p.gold, want: isHost && p.pending ? p.want : undefined }));
  out.powers = POWERS.map((x) => ({ name: x.name, cost: x.cost, what: x.what }));
  if (mine) {
    const st = mine.st, rival = meta.settings.calm ? null : rivalOf(rows, pid);
    out.me = { nick: mine.p.nick, look: mine.p.look || null, coins: st.coins, earned: st.earned, right: st.right, n: st.answered, run: st.run,
               dbl: st.dbl, shield: st.shield, frozenUntil: meta.settings.calm ? 0 : frozenUntil(fz, pid), frozenBy: (fz.find((f) => f.to === pid && f.t + FREEZE_MS > now) || {}).from ? nickOf(fz.find((f) => f.to === pid && f.t + FREEZE_MS > now).from) : null, rival: rival ? rival.nick : null,
               rivalSafe: rival ? frozenUntil(fz, rival.sk.slice(2)) + SAFE_MS > now : false, want: mine.p.pending ? mine.p.want : undefined };
    out.n = st.n;
  }
  if (meta.phase === "live") {
    out.endsAt = meta.endsAt; out.startAt = meta.startAt;
    out.answered = rows.reduce((a, r) => a + r.st.answered, 0);
    out.right = rows.reduce((a, r) => a + r.st.right, 0);
    out.feed = fz.filter((f) => now - f.t < 30000).slice(0, 3).map((f) => ({ from: nickOf(f.from), to: nickOf(f.to), t: f.t }));
    if (mine) { const qi = selfQi(pid, mine.st.answered, nq), q = meta.questions[qi]; out.q = { q: q.q, a: q.a, t: q.t }; }
  }
  const ranked = rows.slice().sort((a, b) => b.st.coins - a.st.coins).map(pub);
  if (isHost) out.top = ranked;
  else if (meta.settings.board) out.top = ranked.slice(0, meta.phase === "done" ? 3 : 5);
  if (meta.phase === "done") {
    out.right = rows.reduce((a, r) => a + r.st.right, 0);
    if (isHost) {
      const perQ = meta.questions.map((q) => ({ q: q.q, t: q.t, answered: 0, right: 0 }));
      rows.forEach((r) => Object.values(r.p.ans || {}).forEach((v) => {
        if (typeof v !== "number" || !perQ[Math.floor(v / 4)]) return;
        const qi = Math.floor(v / 4); perQ[qi].answered++; if (v % 4 === meta.questions[qi].c) perQ[qi].right++; }));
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
