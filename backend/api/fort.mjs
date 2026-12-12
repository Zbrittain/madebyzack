// Fort Fight: answer questions at your own pace for energy, roll snowballs (or fill water balloons in the
// summer look) and throw them at classmates. Forts block hits. Most points when the time runs out wins.
//
//   Right answer      +10 points and +10 energy. Every 3rd right in a row also gives a free giant ball.
//   Wrong answer      nothing is lost (no snowball this time).
//   Roll a ball       10 energy (2 balls during a teacher's Blizzard)
//   Fix your fort     25 energy: +2 bricks, up to the fort's size
//   Bigger fort       40 then 80 energy: snow wall (3 bricks), ice wall (5), igloo (8). Fills it up.
//   Throw             a ball at a classmate. If their fort has bricks, it knocks bricks off (giant: 2).
//                     If not, it's a hit: they lose 20 points (giant 40) and you gain 10 (giant 20).
//                     Anyone just thrown at is safe for 15 seconds, so nobody can be ganged up on.
// Teams (teacher option): two teams share one fort each and can only throw at the other team.
// Teacher buttons: Blizzard (double rolls for 30 s), Thaw (every fort loses half its bricks), Stop throwing.
//
// Like the other own-pace games, a player's ans map is a list replayed in order: a number is an answer
// (question * 4 + choice); "r:<ms>" roll, "x:<ms>" fix, "u:<ms>:<cost>" bigger fort, "t:<pid>:<ms>:<giant>" throw.
// Forts and points depend on everyone's throws, so world() replays all players together by time.
//
// Routes (games.mjs passes these on when the game's mode is "fort"):
//   /game/state {code}   /game/answer {code, n, choice}   /game/buy {code, n, item, to}  item roll|fix|fort|throw
//   host: /game/next (start, or end early), /game/weather {kind: blizzard|thaw|stop|go}, /game/kick, /game/end
import { selfQi, choiceOf } from "./games.mjs";
// The game clock starts GO_MS after the teacher presses Start, so it doesn't run during everyone's 3, 2, 1 (assets/fx.js countdown)
const GO_MS = 16000;   // 12 s of How to play slides, then 3, 2, 1 (game.js intro)

export const RULES = { rightPoints: 10, rightEnergy: 10, roll: 10, fix: 25, fixBricks: 2, fort: [40, 80], size: [3, 5, 8],
  hit: 20, gain: 10, safeMs: 15000, blizzardMs: 30000, maxBalls: 6 };
const cleanMinutes = (m) => { m = Math.round(Number(m)); return m >= 1 && m <= 60 ? m : 8; };

const cleanPer = (n, def) => { n = Math.round(Number(n)); return n >= 1 && n <= 99999 ? n : def; };   // gems or energy for each right answer (Zack 2026-12-12: any number up to 99999)
export function cleanFortSettings(s) {
  s = s || {};
  const look = s.look === "summer" ? "summer" : "snow";
  return { pace: "self", minutes: cleanMinutes(s.minutes), board: true, teams: !!s.teams, look, theme: "fort-" + look, calm: false, timer: 0, energy: cleanPer(s.energy, RULES.rightEnergy) };
}

// One player's own events: energy, balls and what they did. Forts and points need world().
export function own(meta, p) {
  const st = { energy: 0, balls: 0, giant: 0, right: 0, answered: 0, run: 0, wrong: [], got: [], throws: [], fort: [], n: 0 };
  const ev = p.ans || {}, n = Object.keys(ev).length, wx = meta.weather || [];
  for (let i = 0; i < n; i++) {
    const v = ev[i];
    if (typeof v === "string") {
      const [k, a, b, c] = v.split(":");
      if (k === "r") {
        if (st.energy < RULES.roll) continue;
        st.energy -= RULES.roll;
        st.balls = Math.min(RULES.maxBalls, st.balls + (blizzardAt(wx, Number(a)) ? 2 : 1));
      } else if (k === "x" || k === "u") {
        const cost = k === "x" ? RULES.fix : Number(b);
        if (!(cost > 0) || st.energy < cost) continue;
        st.energy -= cost; st.fort.push({ k, t: Number(a) });
      } else if (k === "t") {
        if (st.giant > 0) { st.giant--; st.throws.push({ to: a, t: Number(b), g: 1 }); }
        else if (st.balls > 0) { st.balls--; st.throws.push({ to: a, t: Number(b), g: 0 }); }
      }
      continue;
    }
    const qi = Math.floor(v / 4), ch = v % 4, q = meta.questions[qi];
    if (!q) continue;
    st.answered++;
    if (ch === q.c) {
      st.right++; st.run++; st.got.push(qi); st.energy += (meta.settings && meta.settings.energy) || RULES.rightEnergy;
      if (st.run % 3 === 0) st.giant++;
    } else { st.run = 0; st.wrong.push(qi); }
  }
  st.n = n;
  return st;
}
const blizzardAt = (wx, t) => wx.some((w) => w.k === "blizzard" && t >= w.t && t < w.t + RULES.blizzardMs);
export const pidOf = (p) => p.sk.slice(2);

// Teams: kept from the start of the game; anyone who joins later goes on the smaller team
export function teamsOf(meta, players) {
  if (!meta.settings.teams) return null;
  const set = Object.assign({}, meta.teams || {}), count = [0, 0];
  Object.values(set).forEach((t) => count[t]++);
  players.slice().sort((a, b) => (a.joined || 0) - (b.joined || 0) || (pidOf(a) < pidOf(b) ? -1 : 1)).forEach((p) => {
    const id = pidOf(p);
    if (set[id] == null) { set[id] = count[0] <= count[1] ? 0 : 1; count[set[id]]++; }
  });
  return set;
}

// Everyone together: forts, points, hits and the news feed, all worked out in time order
export function world(meta, players) {
  const teams = teamsOf(meta, players);
  const rows = players.map((p) => ({ p, id: pidOf(p), st: own(meta, p) }));
  const byId = {}; rows.forEach((r) => { byId[r.id] = r; r.points = r.st.right * RULES.rightPoints; r.hits = 0; r.blocked = 0; r.hitBy = 0; r.lastAt = 0; });
  const fortKey = (id) => (teams ? "team" + teams[id] : id);
  const forts = {};
  const fortOf = (key) => forts[key] || (forts[key] = { lv: 0, bricks: RULES.size[0], max: RULES.size[0] });
  rows.forEach((r) => fortOf(fortKey(r.id)));
  const ev = [];
  rows.forEach((r) => {
    r.st.fort.forEach((f) => ev.push({ t: f.t, k: f.k, who: r.id }));
    r.st.throws.forEach((x) => ev.push({ t: x.t, k: "t", who: r.id, to: x.to, g: x.g }));
  });
  (meta.weather || []).forEach((w) => { if (w.k === "thaw") ev.push({ t: w.t, k: "thaw" }); });
  ev.sort((a, b) => a.t - b.t || (a.k === "thaw") - (b.k === "thaw"));
  const feed = [];
  ev.forEach((e) => {
    if (e.k === "thaw") { Object.values(forts).forEach((f) => { f.bricks = Math.floor(f.bricks / 2); }); feed.push({ t: e.t, k: "thaw" }); return; }
    if (e.k === "x" || e.k === "u") {
      const f = fortOf(fortKey(e.who));
      if (e.k === "u" && f.lv < RULES.size.length - 1) { f.lv++; f.max = RULES.size[f.lv]; f.bricks = f.max; }
      else f.bricks = Math.min(f.max, f.bricks + RULES.fixBricks);
      return;
    }
    const from = byId[e.who], to = byId[e.to];
    if (!from || !to) return;
    const f = fortOf(fortKey(e.to)), dmg = e.g ? 2 : 1;
    to.lastAt = Math.max(to.lastAt, e.t);
    if (f.bricks > 0) {
      f.bricks = Math.max(0, f.bricks - dmg); from.blocked++;
      feed.push({ t: e.t, k: "blocked", from: e.who, to: e.to, g: e.g });
    } else {
      const lose = Math.min(to.points, RULES.hit * (e.g ? 2 : 1));
      to.points -= lose; to.hitBy++;
      from.points += RULES.gain * (e.g ? 2 : 1); from.hits++;
      feed.push({ t: e.t, k: "hit", from: e.who, to: e.to, g: e.g, lose });
    }
  });
  return { rows, byId, teams, forts, fortKey, feed };
}

export async function fortRoute({ path, body, code, meta, pid, isHost, games, fail }) {
  const now = Date.now();
  const live = () => meta.phase === "live" && now <= meta.endsAt + 2000;
  if (path === "/game/state") {
    const players = await games.players(code);
    if (meta.phase === "live" && now > meta.endsAt) {
      await games.updateMeta(code, { phase: "done" }, "live", meta.qi);
      meta.phase = "done";
    }
    return fortView(meta, players, { isHost, pid });
  }
  if (path === "/game/answer" || path === "/game/buy") {
    if (!live()) fail(409, "too_late");
    const p = await games.getPlayer(code, pid);
    if (!p) fail(403, "not_joined");
    const st = own(meta, p), n = Number(body.n);
    if (n !== st.n) fail(409, "already_answered");
    if (path === "/game/buy") {
      const item = String(body.item || "");
      let ev;
      if (item === "roll") {
        if (st.energy < RULES.roll) fail(409, "too_poor");
        if (st.balls >= RULES.maxBalls) fail(409, "full");
        ev = "r:" + now;
      } else if (item === "fix" || item === "fort") {
        const players = await games.players(code), w = world(meta, players), f = w.forts[w.fortKey(pid)];
        if (item === "fix") {
          if (st.energy < RULES.fix) fail(409, "too_poor");
          if (f && f.bricks >= f.max) fail(409, "full");
          ev = "x:" + now;
        } else {
          const lv = f ? f.lv : 0, cost = RULES.fort[lv];
          if (cost == null) fail(409, "maxed");
          if (st.energy < cost) fail(409, "too_poor");
          ev = "u:" + now + ":" + cost;
        }
      } else if (item === "throw") {
        if (meta.frozen) fail(409, "stopped");
        const to = String(body.to || "").slice(0, 12);
        if (to === pid) fail(400, "bad_target");
        if (st.balls + st.giant < 1) fail(409, "no_balls");
        const players = await games.players(code), w = world(meta, players), target = w.byId[to];
        if (!target) fail(409, "gone");
        if (w.teams && w.teams[to] === w.teams[pid]) fail(409, "same_team");
        if (target.lastAt + RULES.safeMs > now) fail(409, "safe");
        ev = "t:" + to + ":" + now + ":" + (st.giant > 0 ? 1 : 0);
        if (!(await games.setAnswer(code, pid, n, ev))) fail(409, "already_answered");
        // Work out what happened with the throw just added
        const me = players.find((x) => pidOf(x) === pid);
        if (me) { me.ans = Object.assign({}, me.ans, { [n]: ev }); }
        const after = world(meta, players), last = after.feed.filter((f) => f.from === pid && f.to === to).pop();
        return { ok: true, nick: target.p.nick, hit: !!(last && last.k === "hit"), giant: st.giant > 0, lose: last ? last.lose || 0 : 0 };
      } else fail(400, "bad_item");
      if (!(await games.setAnswer(code, pid, n, ev))) fail(409, "already_answered");
      return { ok: true };
    }
    const qi = selfQi(pid, st.answered, meta.questions.length), q = meta.questions[qi];
    const ch = choiceOf(body, q, fail);
    if (!(await games.setAnswer(code, pid, n, qi * 4 + ch))) fail(409, "already_answered");
    const right = ch === q.c;
    return { ok: true, right, c: q.c, why: q.why, energy: right ? (meta.settings.energy || RULES.rightEnergy) : 0, points: right ? RULES.rightPoints : 0,
             giant: right && (st.run + 1) % 3 === 0 };
  }
  if (!isHost) fail(403, "host_only");
  if (path === "/game/next") {
    if (meta.phase === "lobby") {
      const players = await games.players(code);
      if (!players.length) fail(409, "no_players");
      const fields = { phase: "live", startAt: now + GO_MS, endsAt: now + GO_MS + meta.settings.minutes * 60000, weather: [], frozen: false };
      if (meta.settings.teams) {
        // Shuffle, then alternate, so friends who joined together are spread out
        const ids = players.map(pidOf).sort(() => Math.random() - 0.5), teams = {};
        ids.forEach((id, i) => { teams[id] = i % 2; });
        fields.teams = teams;
      }
      await games.updateMeta(code, fields, "lobby", -1);
    } else if (meta.phase === "live") await games.updateMeta(code, { phase: "done" }, "live", meta.qi);
    return { ok: true };
  }
  if (path === "/game/weather") {
    if (meta.phase !== "live") fail(409, "too_late");
    const k = String(body.kind || "");
    if (k === "stop" || k === "go") { await games.updateMeta(code, { frozen: k === "stop" }); return { ok: true }; }
    if (k !== "blizzard" && k !== "thaw") fail(400, "bad_kind");
    const wx = (meta.weather || []).slice(-20);
    if (k === "blizzard" && blizzardAt(wx, now)) fail(409, "already");
    await games.updateMeta(code, { weather: [...wx, { k, t: now }] });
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

// The prizes at the end, so it isn't only the winner who gets a moment
export function awards(w) {
  const best = (score) => { let top = null, v = 0; w.rows.forEach((r) => { const s = score(r); if (s > v) { v = s; top = r; } }); return top ? { pid: top.id, nick: top.p.nick, look: top.p.look || null, v } : null; };
  const fortScore = (r) => { const f = w.forts[w.fortKey(r.id)]; return f && f.lv > 0 ? f.lv * 100 + f.bricks + 1 : 0; };   // only if they built a bigger fort
  return {
    aim: best((r) => r.hits * 1000 - r.st.throws.length),        // most hits, then fewest throws
    fort: w.teams ? null : best(fortScore),
    brain: best((r) => r.st.right),
  };
}

export function fortView(meta, players, { isHost, pid }) {
  const nq = meta.questions.length, now = Date.now(), w = world(meta, players);
  const mine = w.byId[pid];
  const nick = (id) => (w.byId[id] ? w.byId[id].p.nick : "someone");
  const fortPub = (id) => { const f = w.forts[w.fortKey(id)] || { lv: 0, bricks: 0, max: 3 }; return { lv: f.lv, bricks: f.bricks, max: f.max }; };
  const pub = (r) => ({ pid: r.id, nick: r.p.nick, look: r.p.look || null, gold: !!r.p.gold, points: r.points, right: r.st.right, n: r.st.answered,
                        hits: r.hits, team: w.teams ? w.teams[r.id] : undefined, fort: fortPub(r.id), safe: Math.max(0, r.lastAt + RULES.safeMs - now) });
  const out = { code: meta.pk.slice(2), mode: "fort", pace: "self", phase: meta.phase, nq, settings: meta.settings, isHost,
                joined: !!mine, players: players.length, now, boss: { max: 0, hp: 0, zaps: 0 }, rules: RULES };
  if (meta.phase === "lobby" || isHost) out.names = players.map((p) => ({ pid: pidOf(p), nick: p.nick, look: p.look || null, pin: p.pin || null, gold: !!p.gold, want: isHost && p.pending ? p.want : undefined }));
  const ranked = w.rows.slice().sort((a, b) => b.points - a.points).map(pub);
  out.top = ranked;
  if (w.teams) out.teamPoints = [0, 1].map((t) => w.rows.filter((r) => w.teams[r.id] === t).reduce((a, r) => a + r.points, 0));
  if (w.teams) out.teamForts = [0, 1].map((t) => { const f = w.forts["team" + t] || { lv: 0, bricks: 0, max: 3 }; return { lv: f.lv, bricks: f.bricks, max: f.max }; });
  const blz = (meta.weather || []).filter((x) => x.k === "blizzard").pop();
  out.blizzard = blz ? Math.max(0, blz.t + RULES.blizzardMs - now) : 0;
  out.stopped = !!meta.frozen;
  const story = (f) => ({ k: f.k, from: f.from ? nick(f.from) : undefined, to: f.to ? nick(f.to) : undefined, fromMe: f.from === pid, toMe: f.to === pid, fid: f.from, tid: f.to, g: f.g, lose: f.lose, ago: now - f.t });
  if (mine) {
    const st = mine.st;
    out.me = { pid, nick: mine.p.nick, look: mine.p.look || null, want: mine.p.pending ? mine.p.want : undefined, energy: st.energy, balls: st.balls, giant: st.giant,
               points: mine.points, right: st.right, n: st.answered, run: st.run, hits: mine.hits, team: w.teams ? w.teams[pid] : undefined, fort: fortPub(pid),
               safe: Math.max(0, mine.lastAt + RULES.safeMs - now), nextFort: RULES.fort[fortPub(pid).lv] == null ? null : RULES.fort[fortPub(pid).lv] };
    out.n = st.n;
    out.feed = w.feed.filter((f) => f.k === "thaw" || f.from === pid || f.to === pid).slice(-4).reverse().filter((f) => now - f.t < 60000).map(story);
    // Every throw in the last few seconds, so pupils see the whole class's snowballs fly on their own field
    out.field = w.feed.slice(-8).reverse().filter((f) => now - f.t < 8000).map(story);
  }
  if (isHost) out.feed = w.feed.slice(-5).reverse().filter((f) => now - f.t < 60000).map(story);
  if (meta.phase === "live") {
    out.endsAt = meta.endsAt; out.startAt = meta.startAt;
    out.answered = w.rows.reduce((a, r) => a + r.st.answered, 0);
    out.right = w.rows.reduce((a, r) => a + r.st.right, 0);
    if (mine) { const qi = selfQi(pid, mine.st.answered, nq), q = meta.questions[qi]; out.q = { q: q.q, a: q.a, t: q.t }; }
  }
  if (meta.phase === "done") {
    out.right = w.rows.reduce((a, r) => a + r.st.right, 0);
    out.answered = w.rows.reduce((a, r) => a + r.st.answered, 0);
    out.awards = awards(w);
    if (isHost) {
      const perQ = meta.questions.map((q) => ({ q: q.q, t: q.t, answered: 0, right: 0 }));
      w.rows.forEach((r) => Object.values(r.p.ans || {}).forEach((v) => {
        if (typeof v !== "number" || !perQ[Math.floor(v / 4)]) return;
        const qi = Math.floor(v / 4); perQ[qi].answered++; if (v % 4 === meta.questions[qi].c) perQ[qi].right++; }));
      out.perQ = perQ;
    }
    if (mine) {
      const got = new Set(mine.st.got);
      out.review = [...new Set(mine.st.wrong)].filter((qi) => !got.has(qi)).map((qi) => { const q = meta.questions[qi]; return { q: q.q, t: q.t, a: q.a[q.c], why: q.why }; });
      out.rank = ranked.findIndex((r) => r.pid === pid) + 1;
      if (w.teams && out.teamPoints && out.teamPoints[0] !== out.teamPoints[1]) out.teamWon = w.teams[pid] === (out.teamPoints[0] > out.teamPoints[1] ? 0 : 1);
    }
  }
  return out;
}
