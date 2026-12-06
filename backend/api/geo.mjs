// Pin Point: a live "where in the world?" game, served with the other games (games.mjs).
//
// Each round everyone is dropped into the same Google Street View spot and drops a pin on a
// world map where they think it is. The closer the pin, the more points (up to 5000 a round).
// The teacher's browser picks the random places (assets/pinpoint.js) when the game is made
// and sends them here: Street View id, where it really is, and a place name. Pupils only get
// the Street View id until the round is over, so the answer isn't on their screen.
//
// Rounds: phase "guess" (until time is up or everyone has guessed) > "reveal" (the answer,
// everyone's pins and points, until the teacher presses Next) > next round ... > "done".
// Anyone's state check ends a round when the time is up, so it never stalls.
// A player's guess for a place is ans[place number] = [lat, lng, ms into the round].
//
// Routes (games.mjs passes these on when the game's mode is "geo"):
//   /game/state  {code}
//   /game/guess  {code, r, lat, lng}   once a round
//   /game/next   {code}                host: start, end this round now, or go to the next round
//   /game/swap   {code}                host: a different place for this round (e.g. a dark tunnel)
//   /game/hint   {code}                host: show everyone the country (or county / state) for this round
//   /game/kick, /game/end              host
// The teacher can play along (they join as a player, and then get no live pins) or watch (live pins).

// The maps a teacher can pick. km sets how quickly points drop with distance:
// a pin km away from the right place scores 5000 x e^(-distance / km).
export const MAPS = {
  world: { name: "The world", km: 1500 },
  europe: { name: "Europe", km: 450 },
  uk: { name: "UK and Ireland", km: 90 },
  usa: { name: "USA", km: 500 },
  cities: { name: "Big cities", km: 1500 },
};
export const MAX_POINTS = 5000, MAX_ROUNDS = 20, MAX_PLACES = 30;
const int = (v, lo, hi, dflt) => { v = Math.round(Number(v)); return v >= lo && v <= hi ? v : dflt; };

export function cleanGeoSettings(s) {
  s = s || {};
  const map = Object.prototype.hasOwnProperty.call(MAPS, s.map) ? s.map : "world";
  // Seconds per round: 0 is no time limit, otherwise 10 seconds to 10 minutes
  const secs = Number(s.secs) === 0 ? 0 : int(s.secs, 10, 600, 90);
  return { rounds: int(s.rounds, 1, MAX_ROUNDS, 5), secs, map, mapName: MAPS[map].name, km: MAPS[map].km,
           move: s.move !== false, board: !!s.board, theme: "geo", calm: false, timer: 0, pace: "teacher" };
}

export function cleanPlaces(list, fail) {
  if (!Array.isArray(list) || !list.length) fail(400, "no_places");
  const out = [];
  for (const x of list.slice(0, MAX_PLACES)) {
    const lat = Number(x && x.lat), lng = Number(x && x.lng), h = Number(x && x.h) || 0;
    const pano = String((x && x.pano) || "");
    if (!(lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) || !/^[\w-]{4,200}$/.test(pano)) fail(400, "bad_place");
    out.push({ lat: +lat.toFixed(6), lng: +lng.toFixed(6), pano, h: Math.round(((h % 360) + 360) % 360), name: String((x && x.name) || "").slice(0, 80), hint: String((x && x.hint) || "").slice(0, 60) });
  }
  return out;
}

// ---- distance and points -----------------------------------------------------------------
export function distKm(a, b) {
  const R = 6371, rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad, dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}
// Spot on (within a few hundred metres on the world map, about 50 m in the UK) is the full 5000
export function roundPoints(km, scale) {
  if (km == null) return 0;
  if (km <= scale / 30000) return MAX_POINTS;
  return Math.round(MAX_POINTS * Math.exp(-km / scale));
}
const guessOf = (p, slot) => (p.ans && Array.isArray(p.ans[slot]) ? { lat: p.ans[slot][0], lng: p.ans[slot][1], ms: p.ans[slot][2] } : null);

// Everyone's totals, worked out from the guesses each time. The round being played doesn't
// count until it's over, so totals never give away how close anyone is.
export function geoScore(meta, players) {
  const upto = meta.phase === "guess" ? meta.qi - 1 : meta.phase === "lobby" ? -1 : meta.qi;
  return players.map((p) => {
    let points = 0, near = null;
    const rounds = [];
    for (let r = 0; r <= upto; r++) {
      const place = meta.places[(meta.slots || [])[r]], g = place && guessOf(p, meta.slots[r]);
      const km = g ? distKm(g, place) : null, pts = roundPoints(km, meta.settings.km);
      points += pts; rounds.push({ km, pts });
      if (km != null && (near == null || km < near)) near = km;
    }
    return { pid: p.sk.slice(2), nick: p.nick, look: p.look || null, gold: !!p.gold, points, near, rounds };
  });
}

// ---- moving the game on ----------------------------------------------------------------------
const nextSlot = (meta) => Math.max(-1, ...(meta.slots || []), ...(meta.swapped || [])) + 1;
function roundFields(meta, r, slot, t) {
  const slots = (meta.slots || []).slice(0, r); slots[r] = slot;
  return { phase: "guess", qi: r, slots, roundStart: t, endsAt: meta.settings.secs ? t + meta.settings.secs * 1000 : 0 };
}
async function advance(code, meta, players, games, force) {
  if (meta.phase !== "guess") return false;
  const slot = meta.slots[meta.qi];
  const all = players.length > 0 && players.every((p) => guessOf(p, slot));
  if (force || all || (meta.endsAt && Date.now() > meta.endsAt + 1500))
    return games.updateMeta(code, { phase: "reveal", revealAt: Date.now() }, "guess", meta.qi);
  return false;
}

// ---- routes ------------------------------------------------------------------------------------
export async function geoRoute({ path, body, code, meta, pid, isHost, games, fail }) {
  if (path === "/game/state") {
    let players = await games.players(code);
    if (await advance(code, meta, players, games, false)) { meta = await games.getMeta(code); players = await games.players(code); }
    return geoView(meta, players, { isHost, pid });
  }
  if (path === "/game/guess") {
    const t = Date.now(), lat = Number(body.lat), lng = Number(body.lng);
    if (meta.phase !== "guess" || Number(body.r) !== meta.qi || (meta.endsAt && t > meta.endsAt + 2000)) fail(409, "too_late");
    if (!(lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180)) fail(400, "bad_guess");
    const p = await games.getPlayer(code, pid);
    if (!p) fail(403, "not_joined");
    const ok = await games.setAnswer(code, pid, meta.slots[meta.qi], [+lat.toFixed(5), +lng.toFixed(5), Math.max(0, t - meta.roundStart)]);
    if (!ok) fail(409, "already_answered");
    return { ok: true };
  }
  if (!isHost) fail(403, "host_only");
  if (path === "/game/next") {
    const players = await games.players(code), t = Date.now();
    if (meta.phase === "lobby") {
      if (!players.length) fail(409, "no_players");
      await games.updateMeta(code, roundFields(meta, 0, 0, t), "lobby", -1);
    } else if (meta.phase === "guess") await advance(code, meta, players, games, true);
    else if (meta.phase === "reveal") {
      const slot = nextSlot(meta);
      if (meta.qi + 1 >= meta.settings.rounds || slot >= meta.places.length) await games.updateMeta(code, { phase: "done" }, "reveal", meta.qi);
      else await games.updateMeta(code, roundFields(meta, meta.qi + 1, slot, t), "reveal", meta.qi);
    }
    return { ok: true };
  }
  if (path === "/game/swap") {   // a fresh place for this round; any pins already dropped on the old one don't count
    if (meta.phase !== "guess") fail(409, "too_late");
    const slot = nextSlot(meta);
    if (slot >= meta.places.length) fail(409, "no_spare");
    const swapped = [...(meta.swapped || []), meta.slots[meta.qi]];
    await games.updateMeta(code, { ...roundFields(meta, meta.qi, slot, Date.now()), swapped }, "guess", meta.qi);
    return { ok: true };
  }
  if (path === "/game/hint") {
    if (meta.phase !== "guess") fail(409, "too_late");
    if (!meta.places[meta.slots[meta.qi]].hint) fail(409, "no_hint");
    await games.updateMeta(code, { hinted: meta.slots[meta.qi] });
    return { ok: true };
  }
  if (path === "/game/kick") {
    const who = String(body.pid || "").slice(0, 12);
    await games.removePlayer(code, who);
    await games.updateMeta(code, { kicked: [...(meta.kicked || []), who] });
    return { ok: true };
  }
  if (path === "/game/end") {
    // Ending mid-round still counts the pins dropped so far
    await games.updateMeta(code, { phase: "done" });
    return { ok: true };
  }
  fail(404, "not_found");
}

// What each person sees. Where the place really is only goes out once the round is over.
export function geoView(meta, players, { isHost, pid }) {
  const r = meta.qi, t = Date.now(), slot = (meta.slots || [])[r], place = meta.places[slot];
  const rows = geoScore(meta, players);
  const me = rows.find((x) => x.pid === pid);
  const mine = players.find((p) => p.sk === "p#" + pid);
  const out = { code: meta.pk.slice(2), mode: "geo", phase: meta.phase, qi: r, round: r + 1, rounds: meta.settings.rounds,
                settings: meta.settings, isHost, joined: !!mine, players: players.length, now: t,
                spare: Math.max(0, meta.places.length - nextSlot(meta)) };
  if (meta.phase === "lobby" || isHost) out.names = players.map((p) => ({ pid: p.sk.slice(2), nick: p.nick, look: p.look || null, pin: p.pin || null, gold: !!p.gold,
    want: isHost && p.pending ? p.want : undefined, done: meta.phase === "guess" ? !!guessOf(p, slot) : undefined }));
  if (me) {
    const place = 1 + rows.filter((x) => x.points > me.points).length;
    out.me = { nick: mine.nick, look: mine.look || null, points: me.points, place, of: rows.length, want: mine.pending ? mine.want : undefined };
  }
  if ((meta.phase === "guess" || meta.phase === "reveal") && place) {
    out.place = { pano: place.pano, h: place.h, slot };
    if (meta.hinted === slot) out.hint = place.hint;
    if (isHost) out.canHint = !!place.hint;
    out.roundStart = meta.roundStart; out.endsAt = meta.endsAt;
    out.guessed = players.filter((p) => guessOf(p, slot)).length;
    const g = mine && guessOf(mine, slot);
    if (g) out.myGuess = { lat: g.lat, lng: g.lng };
    // The teacher watching (not playing) sees pins on a live map as they're dropped
    if (isHost && !mine && meta.phase === "guess")
      out.live = players.map((p) => { const pg = guessOf(p, slot); return pg && { nick: p.nick, lat: pg.lat, lng: pg.lng }; }).filter(Boolean);
    if (meta.phase === "reveal") {
      out.place.lat = place.lat; out.place.lng = place.lng; out.place.name = place.name;
      out.revealAt = meta.revealAt;
      out.pins = players.map((p) => {
        const pg = guessOf(p, slot); if (!pg) return null;
        const km = distKm(pg, place);
        return { nick: p.nick, look: p.look || null, gold: !!p.gold, lat: pg.lat, lng: pg.lng, km: Math.round(km * 10) / 10, pts: roundPoints(km, meta.settings.km), me: p.sk === "p#" + pid };
      }).filter(Boolean).sort((a, b) => b.pts - a.pts || a.km - b.km);
      if (me) { const mr = me.rounds[r] || {}; out.mine = { km: mr.km == null ? null : Math.round(mr.km * 10) / 10, pts: mr.pts || 0 }; }
    }
  }
  if (isHost || meta.settings.board || meta.phase === "done") {
    const top = rows.slice().sort((a, b) => b.points - a.points).map((x) => ({ pid: x.pid, nick: x.nick, look: x.look, gold: x.gold, points: x.points, near: x.near == null ? null : Math.round(x.near) }));
    if (isHost) out.top = top;
    else if (meta.settings.board || meta.phase === "done") out.top = top.slice(0, meta.settings.board ? 5 : 0);
  }
  if (meta.phase === "done") {
    out.places = (meta.slots || []).slice(0, r + 1).map((s, i) => {
      const p = meta.places[s], mr = me && me.rounds[i];
      return { name: p.name, lat: p.lat, lng: p.lng, km: mr && mr.km != null ? Math.round(mr.km * 10) / 10 : null, pts: mr ? mr.pts : 0 };
    });
  }
  return out;
}
