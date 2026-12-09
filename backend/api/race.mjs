// Class race and Class test (mode "race", Zack 2026-12-09): the typing games from Type Trek (/type/), hosted by a teacher.
//
// The teacher's page picks the text (a passage from assets/typing/data.json at the level and topic they chose) and
// sends it with /game/create. Everyone types the same text.
//   Class race (settings.kind "race"): pupils pick a car or motorbike after their character (one of each per game,
//     claimed as c#<RIDE_BASE + n>). First to the end of the text wins; the race also ends when time runs out.
//   Class test (settings.kind "test"): everyone types for the set minutes; the results table ranks by speed.
// The browser checks each key (assets/typekit.js typer: a wrong key must be fixed before going on) and sends how far it
// has got about once a second: /game/type {code, c (characters typed right), e (mistakes)}. The server checks it never
// goes backwards or faster than anyone could type (MAX_CPS), and notes the finishing time.
//
// Routes (games.mjs passes these on when the game's mode is "race"):
//   /game/state {code}    /game/ride {code, r} (lobby, race only)    /game/type {code, c, e}
//   /game/next {code} host: start, or end early     /game/kick, /game/end host
import crypto from "node:crypto";
const GO_MS = 4000;                 // the clock starts after the 3, 2, 1 (assets/fx.js countdown)
export const RIDE_BASE = 1000;      // ride n is claimed as character number RIDE_BASE + n, so it never clashes with characters
export const RIDES = 60;            // 4 shapes x 15 colours (assets/typekit.js ride())
const MAX_CPS = 22;                 // about 260 words a minute: faster than this is not real typing
const TEXT_MAX = 4000;
const OK_TEXT = /^[A-Za-z0-9 .,;:'"()\-!?{}[\]<>=_/#@&*%$£+|\\^~`\n]+$/;

export function cleanRaceSettings(s) {
  s = s || {};
  const kind = s.kind === "test" ? "test" : "race";
  const minutes = Math.max(1, Math.min(15, Math.round(Number(s.minutes)) || (kind === "test" ? 2 : 5)));
  const level = Math.max(1, Math.min(10, Math.round(Number(s.level)) || 3));
  return { pace: "self", kind, minutes, level, topic: String(s.topic || "Any topic").slice(0, 40), board: s.board !== false, theme: "circuit", calm: false, timer: 0 };
}
export function cleanRaceText(t, fail) {
  t = String(t || "").replace(/\r/g, "").replace(/[ \t]+$/gm, "").trim();
  if (t.length < 20 || t.length > TEXT_MAX || !OK_TEXT.test(t)) fail(400, "bad_text");
  return t;
}

function stat(meta, p, now) {
  const pos = p.pos || {}, c = pos.c || 0, e = pos.e || 0;
  const start = meta.startAt || now, end = pos.fin ? start + pos.fin : Math.min(now, meta.endsAt || now);
  const min = Math.max(1000, end - start) / 60000;
  return { c, e, fin: pos.fin || 0, wpm: c ? Math.round(c / 5 / min) : 0, acc: c + e ? Math.round(100 * c / (c + e)) : 100 };
}

export async function raceRoute({ path, body, code, meta, pid, isHost, games, fail }) {
  const now = Date.now(), len = (meta.text || "").length;
  const live = () => meta.phase === "live" && now <= meta.endsAt + 3000;
  if (path === "/game/state") {
    let players = await games.players(code);
    if (meta.phase === "live") {
      // Over when time runs out, or (race) when everyone has finished
      const allDone = players.length && players.every((p) => p.pos && p.pos.fin);
      if (now > meta.endsAt || allDone) { await games.updateMeta(code, { phase: "done" }, "live", meta.qi); meta.phase = "done"; }
    }
    const out = raceView(meta, players, { isHost, pid, now });
    if (meta.phase === "lobby" && meta.settings.kind === "race") {
      const taken = await games.claims(code);
      const mine = Object.keys(taken).find((k) => taken[k] === pid && Number(k) >= RIDE_BASE);
      out.rides = { taken: Object.keys(taken).map(Number).filter((k) => k >= RIDE_BASE).map((k) => k - RIDE_BASE), mine: mine == null ? null : Number(mine) - RIDE_BASE, n: RIDES };
    }
    return out;
  }
  if (path === "/game/ride") {
    if (meta.phase !== "lobby" || meta.settings.kind !== "race") fail(409, "too_late");
    const r = Number(body.r);
    if (!Number.isInteger(r) || r < 0 || r >= RIDES) fail(400, "bad_pick");
    const p = await games.getPlayer(code, pid);
    if (!p) fail(403, "not_joined");
    if (!(await games.claim(code, RIDE_BASE + r, pid, meta.expires))) fail(409, "taken");
    const taken = await games.claims(code);
    for (const k of Object.keys(taken)) if (taken[k] === pid && Number(k) >= RIDE_BASE && Number(k) !== RIDE_BASE + r) await games.release(code, Number(k), pid);
    p.ride = r;
    await games.putPlayer(p);
    return { ok: true, r };
  }
  if (path === "/game/type") {
    if (!live()) fail(409, "too_late");
    const p = await games.getPlayer(code, pid);
    if (!p) fail(403, "not_joined");
    const pos = p.pos || { c: 0, e: 0, fin: 0 };
    if (pos.fin) return { ok: true, fin: pos.fin };
    const c = Math.round(Number(body.c)), e = Math.round(Number(body.e));
    if (!Number.isFinite(c) || !Number.isFinite(e) || c < 0 || e < 0 || c > len) fail(400, "bad_move");
    if (c < (pos.c || 0) || e < (pos.e || 0)) return { ok: true };   // an older message arriving late: keep the newer one
    const since = Math.max(0, now - meta.startAt);
    if (c > since / 1000 * MAX_CPS + 15) fail(409, "too_fast");
    const next = { c, e, fin: c >= len ? since : 0 };
    await games.setPos(code, pid, next);
    return { ok: true, fin: next.fin };
  }
  if (!isHost) fail(403, "host_only");
  if (path === "/game/next") {
    if (meta.phase === "lobby") {
      const players = await games.players(code);
      if (!players.length) fail(409, "no_players");
      // Race: anyone without a ride gets a free one
      if (meta.settings.kind === "race") {
        const taken = await games.claims(code), held = {};
        Object.keys(taken).forEach((k) => { if (Number(k) >= RIDE_BASE) held[taken[k]] = Number(k) - RIDE_BASE; });
        const free = [...Array(RIDES).keys()].filter((r) => !Object.values(held).includes(r));
        for (let k = free.length - 1; k > 0; k--) { const j = crypto.randomInt(k + 1); [free[k], free[j]] = [free[j], free[k]]; }
        for (const p of players) {
          const id = p.sk.slice(2);
          if (held[id] != null) { if (p.ride !== held[id]) { p.ride = held[id]; await games.putPlayer(p); } continue; }
          while (free.length) { const r = free.pop(); if (await games.claim(code, RIDE_BASE + r, id, meta.expires)) { p.ride = r; await games.putPlayer(p); break; } }
        }
      }
      const t = Date.now();
      await games.updateMeta(code, { phase: "live", startAt: t + GO_MS, endsAt: t + GO_MS + meta.settings.minutes * 60000 }, "lobby", -1);
    } else if (meta.phase === "live") await games.updateMeta(code, { phase: "done" }, "live", meta.qi);
    return { ok: true };
  }
  if (path === "/game/kick") {
    const who = String(body.pid || "").slice(0, 12), p = await games.getPlayer(code, who);
    if (p && p.ride != null) await games.release(code, RIDE_BASE + p.ride, who);
    await games.removePlayer(code, who);
    await games.updateMeta(code, { kicked: [...(meta.kicked || []), who] });
    return { ok: true };
  }
  if (path === "/game/end") { await games.updateMeta(code, { phase: "done" }); return { ok: true }; }
  fail(404, "not_found");
}

// Race: finished first (earliest finish), then furthest along. Test: fastest, then most accurate.
function rank(meta, rows) {
  if (meta.settings.kind === "race") return rows.sort((a, b) => (a.fin && b.fin ? a.fin - b.fin : a.fin ? -1 : b.fin ? 1 : b.c - a.c || b.wpm - a.wpm));
  return rows.sort((a, b) => b.wpm - a.wpm || b.acc - a.acc);
}

export function raceView(meta, players, { isHost, pid, now }) {
  now = now || Date.now();
  const len = (meta.text || "").length;
  const rows = rank(meta, players.map((p) => Object.assign({ pid: p.sk.slice(2), nick: p.nick, look: p.look || null, gold: !!p.gold, ride: p.ride == null ? null : p.ride }, stat(meta, p, now))));
  rows.forEach((r, i) => { r.place = i + 1; r.f = len ? Math.min(1, r.c / len) : 0; });
  const mine = rows.find((r) => r.pid === pid);
  const out = { code: meta.pk.slice(2), mode: "race", pace: "self", phase: meta.phase, nq: 0, settings: meta.settings, isHost,
                joined: !!mine, players: players.length, now, boss: { max: 0, hp: 0, zaps: 0 }, len };
  if (meta.phase === "lobby" || isHost) out.names = players.map((p) => ({ pid: p.sk.slice(2), nick: p.nick, look: p.look || null, pin: p.pin || null, gold: !!p.gold, ride: p.ride == null ? null : p.ride }));
  if (meta.phase !== "lobby") { out.startAt = meta.startAt; out.endsAt = meta.endsAt; }
  if (meta.phase === "live" && mine) out.text = meta.text;
  if (meta.phase === "live" && isHost) out.text = meta.text;
  if (mine) { out.me = Object.assign({}, mine); out.rank = mine.place; }
  // Everyone's lane (pupils see the whole field too: it's a race). The test only shows the top few to pupils.
  if (isHost) out.top = rows;
  else if (meta.settings.kind === "race") out.top = rows.map((r) => ({ pid: r.pid, nick: r.nick, look: r.look, ride: r.ride, f: r.f, fin: r.fin, place: r.place, wpm: meta.settings.board ? r.wpm : undefined }));
  else if (meta.settings.board) out.top = rows.slice(0, meta.phase === "done" ? 3 : 5).map((r) => ({ pid: r.pid, nick: r.nick, look: r.look, wpm: r.wpm, acc: r.acc, place: r.place }));
  return out;
}
