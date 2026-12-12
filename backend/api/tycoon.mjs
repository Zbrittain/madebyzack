// Server Tycoon: earn bytes by answering questions, spend them on upgrades.
//
// Pupils answer at their own pace until the time runs out. Each right answer
// earns bytes (more with upgrades, double on every 3rd in a row). A wrong answer
// loses a few bytes unless you've bought backups. Most bytes at the end wins.
//
// Everything a player does is kept in order in their ans map: a number is an
// answer (question * 4 + choice), a string "u0".."u2" is buying an upgrade. The
// bytes and upgrades are worked out from that list each time, so they can't drift
// or be faked by the browser.
//
// Routes (games.mjs passes these on when the game's mode is "tycoon"):
//   /game/state {code}
//   /game/answer {code, n, choice}   n = how many things this player has done so far
//   /game/buy {code, n, item}        item 0, 1 or 2
//   /game/next {code} host: start, or end early     /game/kick, /game/end host
import { selfQi, choiceOf } from "./games.mjs";
// The game clock starts GO_MS after the teacher presses Start, so it doesn't run during everyone's 3, 2, 1 (assets/fx.js countdown)
const GO_MS = 16000;   // 12 s of How to play slides, then 3, 2, 1 (game.js intro)

export const SHOP = [
  { id: "cpu", name: "Faster CPU", levels: [1, 2, 5, 10, 25, 50, 100, 250, 500, 1000], cost: [10, 40, 150, 500, 1500, 5000, 15000, 50000, 150000] },
  { id: "cores", name: "More cores", levels: [1, 1.5, 2, 3, 5, 8], cost: [50, 300, 2000, 10000, 60000] },
  { id: "backup", name: "Backups", levels: [1, 0.5, 0.25, 0], cost: [30, 300, 3000] },
];
// Any whole number of minutes from 1 to 60 (the teacher can type their own)
const cleanMinutes = (m) => { m = Math.round(Number(m)); return m >= 1 && m <= 60 ? m : 8; };

const cleanPer = (n, def) => { n = Math.round(Number(n)); return n >= 1 && n <= 99999 ? n : def; };   // gems or energy for each right answer (Zack 2026-12-12: any number up to 99999)
export function cleanTycoonSettings(s) {
  s = s || {};
  return { pace: "self", minutes: cleanMinutes(s.minutes), board: !!s.board,
           theme: "tycoon", calm: false, timer: 0, gems: cleanPer(s.gems, 1) };
}

// Replays one player's list of answers and buys
export function play(meta, p) {
  const st = { bytes: 0, earned: 0, lv: [0, 0, 0], right: 0, answered: 0, run: 0, wrong: [], got: [] };
  const ev = p.ans || {}, n = Object.keys(ev).length;
  for (let i = 0; i < n; i++) {
    const v = ev[i];
    if (typeof v === "string") {
      const k = Number(v.slice(1)), item = SHOP[k];
      if (!item || st.lv[k] >= item.cost.length || st.bytes < item.cost[st.lv[k]]) continue;
      st.bytes -= item.cost[st.lv[k]]; st.lv[k]++;
      continue;
    }
    const qi = Math.floor(v / 4), ch = v % 4, q = meta.questions[qi];
    if (!q) continue;
    st.answered++;
    if (ch === q.c) {
      st.right++; st.run++; st.got.push(qi);
      const gain = Math.round(perRight(st.lv) * gx(meta) * (st.run % 3 === 0 ? 2 : 1));
      st.bytes += gain; st.earned += gain;
    } else {
      st.run = 0; st.wrong.push(qi);
      st.bytes = Math.max(0, st.bytes - lossFor(st.lv));
    }
  }
  st.n = n;
  return st;
}
const gx = (meta) => (meta && meta.settings && meta.settings.gems) || 1;   // the teacher's gems for each right answer, times the upgrades
export const perRight = (lv) => Math.round(SHOP[0].levels[lv[0]] * SHOP[1].levels[lv[1]]);
export const lossFor = (lv) => Math.floor(SHOP[0].levels[lv[0]] * SHOP[2].levels[lv[2]]);

export async function tycoonRoute({ path, body, code, meta, pid, isHost, games, fail }) {
  const live = () => meta.phase === "live" && Date.now() <= meta.endsAt + 2000;
  if (path === "/game/state") {
    const players = await games.players(code);
    if (meta.phase === "live" && Date.now() > meta.endsAt) {
      await games.updateMeta(code, { phase: "done" }, "live", meta.qi);
      meta.phase = "done";
    }
    return tycoonView(meta, players, { isHost, pid });
  }
  if (path === "/game/answer" || path === "/game/buy") {
    if (!live()) fail(409, "too_late");
    const p = await games.getPlayer(code, pid);
    if (!p) fail(403, "not_joined");
    const st = play(meta, p), n = Number(body.n);
    if (n !== st.n) fail(409, "already_answered");
    if (path === "/game/buy") {
      const k = Number(body.item), item = SHOP[k];
      if (!item) fail(400, "bad_item");
      if (st.lv[k] >= item.cost.length) fail(409, "maxed");
      if (st.bytes < item.cost[st.lv[k]]) fail(409, "too_poor");
      if (!(await games.setAnswer(code, pid, n, "u" + k))) fail(409, "already_answered");
      return { ok: true };
    }
    const qi = selfQi(pid, st.answered, meta.questions.length), q = meta.questions[qi];
    const ch = choiceOf(body, q, fail);
    if (!(await games.setAnswer(code, pid, n, qi * 4 + ch))) fail(409, "already_answered");
    const right = ch === q.c, run = right ? st.run + 1 : 0;
    return { ok: true, right, c: q.c, why: q.why,
             bytes: right ? Math.round(perRight(st.lv) * gx(meta) * (run % 3 === 0 ? 2 : 1)) : -Math.min(st.bytes, lossFor(st.lv)), power: right && run % 3 === 0 };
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
  if (path === "/game/kick") {
    const who = String(body.pid || "").slice(0, 12);
    await games.removePlayer(code, who);
    await games.updateMeta(code, { kicked: [...(meta.kicked || []), who] });
    return { ok: true };
  }
  if (path === "/game/end") { await games.updateMeta(code, { phase: "done" }); return { ok: true }; }
  fail(404, "not_found");
}

export function tycoonView(meta, players, { isHost, pid }) {
  const nq = meta.questions.length;
  const rows = players.map((p) => ({ p, st: play(meta, p) }));
  const mine = rows.find((r) => r.p.sk === "p#" + pid);
  const out = { code: meta.pk.slice(2), mode: "tycoon", pace: "self", phase: meta.phase, nq, settings: meta.settings, isHost,
                joined: !!mine, players: players.length, now: Date.now(), boss: { max: 0, hp: 0, zaps: 0 } };
  const pub = (r) => ({ pid: r.p.sk.slice(2), nick: r.p.nick, look: r.p.look || null, gold: !!r.p.gold, bytes: r.st.bytes, right: r.st.right, n: r.st.answered });
  if (meta.phase === "lobby" || isHost) out.names = players.map((p) => ({ pid: p.sk.slice(2), nick: p.nick, look: p.look || null, pin: p.pin || null, gold: !!p.gold, want: isHost && p.pending ? p.want : undefined }));
  if (mine) {
    const st = mine.st;
    out.me = { nick: mine.p.nick, look: mine.p.look || null, want: mine.p.pending ? mine.p.want : undefined, bytes: st.bytes, earned: st.earned, right: st.right, n: st.answered, run: st.run,
               lv: st.lv, perRight: perRight(st.lv) * gx(meta), loss: lossFor(st.lv) };
    out.n = st.n;
  }
  out.shop = SHOP.map((s) => ({ name: s.name, levels: s.levels, cost: s.cost }));
  if (meta.phase === "live") {
    out.endsAt = meta.endsAt; out.startAt = meta.startAt;
    out.answered = rows.reduce((a, r) => a + r.st.answered, 0);
    out.right = rows.reduce((a, r) => a + r.st.right, 0);
    out.total = rows.reduce((a, r) => a + r.st.earned, 0);
    if (mine) { const qi = selfQi(pid, mine.st.answered, nq), q = meta.questions[qi]; out.q = { q: q.q, a: q.a, t: q.t }; }
  }
  const ranked = rows.slice().sort((a, b) => b.st.bytes - a.st.bytes).map(pub);
  if (isHost) out.top = ranked;
  else if (meta.settings.board) out.top = ranked.slice(0, meta.phase === "done" ? 3 : 5);
  if (meta.phase === "done") {
    out.total = rows.reduce((a, r) => a + r.st.earned, 0);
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
