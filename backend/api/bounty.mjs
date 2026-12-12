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
// Mystery packets (teacher switch settings.packets, off by default, never in calm mode; Zack 2026-12-11): after a
// right answer a pupil can open 1 of 3 packets. The server rolls what's inside and keeps it as
// "m:<kind>:<amount>:<pid>:<ms>": bonus, double (+amount), lose (-amount), shield, steal / swap (amount moves from
// that player to this one, worked out once when opened) or glitch (that player's screen wobbles for 3 seconds).
//
// Routes (games.mjs passes these on when the game's mode is "bounty"):
//   /game/state {code}   /game/answer {code, n, choice}   /game/buy {code, n, item}   item 0, 1 or 2
//   /game/next {code} host: start, or end early     /game/kick, /game/end host
import { selfQi, choiceOf } from "./games.mjs";
// The game clock starts GO_MS after the teacher presses Start, so it doesn't run during everyone's 3, 2, 1 (assets/fx.js countdown)
const GO_MS = 16000;   // 12 s of How to play slides, then 3, 2, 1 (game.js intro)

export const POWERS = [
  { name: "Double zap", cost: 30, what: "Your next 3 right answers earn double" },
  { name: "Shield", cost: 20, what: "Your next wrong answer keeps your streak" },
  { name: "Freeze", cost: 40, what: "The player just ahead of you can't answer for 10 seconds" },
];
export const PER_RIGHT = 10, STREAK_BONUS = 10, FREEZE_MS = 10000, SAFE_MS = 20000;
const cleanMinutes = (m) => { m = Math.round(Number(m)); return m >= 1 && m <= 60 ? m : 8; };

const cleanPer = (n, def) => { n = Math.round(Number(n)); return n >= 1 && n <= 99999 ? n : def; };   // gems or energy for each right answer (Zack 2026-12-12: any number up to 99999)
export function cleanBountySettings(s) {
  s = s || {};
  const calm = !!s.calm;
  return { pace: "self", minutes: cleanMinutes(s.minutes), board: !!s.board && !calm, calm, theme: calm ? "calm" : "circuit", timer: 0, packets: !!s.packets && !calm, gems: cleanPer(s.gems, PER_RIGHT) };
}

// Replays one player's answers and buys
export function play(meta, p) {
  const st = { coins: 0, earned: 0, right: 0, answered: 0, run: 0, dbl: 0, shield: 0, wrong: [], got: [], freezes: [], packs: [], glitches: [], opened: [] };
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
      if (v.startsWith("m:")) {
        const [, kind, a, to, t] = v.split(":"), amt = Number(a) || 0;
        if (kind === "bonus" || kind === "double") { st.coins += amt; st.earned += amt; }
        else if (kind === "lose") st.coins = Math.max(0, st.coins - amt);
        else if (kind === "shield") st.shield++;
        else if (kind === "steal" || kind === "swap") st.packs.push({ kind, amt, to, t: Number(t) });
        else if (kind === "glitch") st.glitches.push({ to, t: Number(t) });
        st.opened.push({ kind, amt, to, t: Number(t) });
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
      const per = (meta.settings && meta.settings.gems) || PER_RIGHT; let gain = per + (st.run % 3 === 0 ? per : 0);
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
// Everyone's rows, with the coins that moved between players (packet steals and swaps) settled
export function rowsOf(meta, players) {
  const rows = players.map((p) => ({ p, st: play(meta, p) }));
  const by = new Map(rows.map((r) => [r.p.sk.slice(2), r]));
  rows.forEach((r) => r.st.packs.forEach((k) => { const t = by.get(k.to); r.st.coins += k.amt; if (t) t.st.coins -= k.amt; }));
  rows.forEach((r) => { r.st.coins = Math.max(0, r.st.coins); });
  return rows;
}
export const GLITCH_MS = 3000;
// What's in a packet (the pick is just for fun: the server rolls it). rand is passed in for the tests.
export function rollPacket(rows, pid, rand = Math.random) {
  const me = rows.find((r) => r.p.sk === "p#" + pid), others = rows.filter((r) => r !== me);
  const c = me ? me.st.coins : 0, x = rand(), pick = () => others[Math.floor(rand() * others.length)];
  if (x < 0.35 || !others.length && x < 0.6) return { kind: "bonus", amt: 15 + Math.floor(rand() * 26) };
  if (x < 0.45) return { kind: "double", amt: Math.max(10, Math.min(100, c)) };
  if (x < 0.6) return c >= 8 ? { kind: "lose", amt: Math.max(5, Math.round(c * 0.25)) } : { kind: "bonus", amt: 10 };
  if (x < 0.7 || !others.length) return { kind: "shield", amt: 0 };
  if (x < 0.85) {
    const r = rivalOf(rows, pid);
    if (!r) return { kind: "shield", amt: 0 };
    const t = rows.find((y) => y.p === r), amt = Math.min(t.st.coins, Math.max(5, Math.round(t.st.coins * 0.15)));
    return amt > 0 ? { kind: "steal", amt, to: r.sk.slice(2), nick: r.nick } : { kind: "bonus", amt: 10 };
  }
  if (x < 0.9) { const t = pick(); return { kind: "swap", amt: t.st.coins - c, to: t.p.sk.slice(2), nick: t.p.nick }; }
  const t = pick(); return { kind: "glitch", amt: 0, to: t.p.sk.slice(2), nick: t.p.nick };
}
// Answer value of a right answer for this state (before it is counted)
const gainNext = (st, meta) => { const per = (meta.settings && meta.settings.gems) || PER_RIGHT; return (per + ((st.run + 1) % 3 === 0 ? per : 0)) * (st.dbl > 0 ? 2 : 1); };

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
  if (path === "/game/answer" || path === "/game/buy" || path === "/game/packet") {
    if (!live()) fail(409, "too_late");
    const p = await games.getPlayer(code, pid);
    if (!p) fail(403, "not_joined");
    let st = play(meta, p);
    const n = Number(body.n);
    if (n !== st.n) fail(409, "already_answered");
    if (path === "/game/buy" || path === "/game/packet") {
      // Coins can move between players (packets), so buying and packets need everyone's settled coins
      const all = rowsOf(meta, await games.players(code)), mine = all.find((r) => r.p.sk === "p#" + pid);
      if (mine) st = mine.st;
      if (path === "/game/packet") {
        const last = (p.ans || {})[n - 1], qi = Math.floor(last / 4), q = meta.questions[qi];
        if (!meta.settings.packets) fail(409, "no_packets");
        if (typeof last !== "number" || !q || last % 4 !== q.c) fail(409, "no_packet");
        const k = rollPacket(all, pid);
        if (!(await games.setAnswer(code, pid, n, ["m", k.kind, k.amt, k.to || "", now].join(":")))) fail(409, "already_answered");
        return { ok: true, kind: k.kind, amt: k.amt, nick: k.nick || null };
      }
    }
    if (path === "/game/buy") {
      const k = Number(body.item);
      if (!(k >= 0 && k <= 2)) fail(400, "bad_item");
      if (st.coins < POWERS[k].cost) fail(409, "too_poor");
      if (k === 2) {
        if (meta.settings.calm) fail(409, "calm");
        const players = await games.players(code), rows = rowsOf(meta, players);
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
    if (!meta.settings.calm) {
      const players = await games.players(code);
      if (frozenUntil(allFreezes(rowsOf(meta, players)), pid) > now) fail(409, "frozen");
    }
    const qi = selfQi(pid, st.answered, meta.questions.length), q = meta.questions[qi];
    const ch = choiceOf(body, q, fail);
    if (!(await games.setAnswer(code, pid, n, qi * 4 + ch))) fail(409, "already_answered");
    const right = ch === q.c;
    return { ok: true, right, c: q.c, why: q.why, coins: right ? gainNext(st, meta) : 0, streak: right && (st.run + 1) % 3 === 0,
             doubled: right && st.dbl > 0, shielded: !right && st.shield > 0, packet: right && !!meta.settings.packets };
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
  const rows = rowsOf(meta, players);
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
    if (meta.settings.packets) {
      const opened = [];
      rows.forEach((r) => r.st.opened.forEach((k) => opened.push({ from: r.p.nick, kind: k.kind, amt: k.amt, to: k.to ? nickOf(k.to) : null, t: k.t })));
      out.packs = opened.filter((k) => now - k.t < 20000).sort((a, b) => b.t - a.t).slice(0, 4);
      if (mine) out.me.glitch = rows.reduce((m, r) => r.st.glitches.reduce((mm, g) => g.to === pid ? Math.max(mm, g.t + GLITCH_MS) : mm, m), 0);
    }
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
