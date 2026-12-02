// Pixel Pictures: a live drawing game, served with the other games (games.mjs).
//
// Each round one player draws a computer science keyword on their screen and
// everyone else types guesses. A right guess scores more the quicker it is, and
// the drawer scores for every person who gets it. Close spellings count.
// The drawing is sent in small pieces ("strokes"), each stored as its own item
// so everyone's browser only fetches the pieces it hasn't got yet.
//
// Rounds: phase "draw" (5 seconds to read the word, then drawing) > "reveal"
// (the word and what it means, for 8 seconds) > next round ... > "done".
// Anyone's state check moves the game on when the time is up, so it never stalls.
//
// Routes (games.mjs passes these on when the game's mode is "draw"):
//   /game/state  {code, since}      also returns drawing pieces numbered since onwards
//   /game/stroke {code, r, seq, d}  drawer only: one piece of drawing
//   /game/guess  {code, text}       -> {right, close, points}
//   /game/pass   {code}             drawer only, once a round: a different word
//   /game/next   {code}             host: start, or move on to the next round
//   /game/skip   {code}             host: end this drawing now (e.g. someone isn't drawing)
//   /game/kick, /game/end           host
import crypto from "node:crypto";

export const READY_MS = 5000, REVEAL_MS = 8000;
const ROUNDS = [5, 8, 10, 15, 20], SECS = [45, 60, 80, 100];
const MAX_TERMS = 120, MAX_PIECES = 1500;

export function cleanDrawTerms(list, fail) {
  if (!Array.isArray(list) || !list.length) fail(400, "no_questions");
  const str = (v, n) => String(v == null ? "" : v).slice(0, n);
  return list.slice(0, MAX_TERMS).map((x) => {
    const w = str(x && x.w, 40).trim();
    if (!w || !norm(w)) fail(400, "bad_question");
    const alt = (Array.isArray(x.alt) ? x.alt : []).slice(0, 12).map((a) => str(a, 40)).filter((a) => norm(a));
    return { w, alt, tip: str(x.tip, 200), why: str(x.why, 300), t: str(x.t, 10) };
  });
}
export function cleanDrawSettings(s) {
  s = s || {};
  return { rounds: ROUNDS.includes(Number(s.rounds)) ? Number(s.rounds) : 10, secs: SECS.includes(Number(s.secs)) ? Number(s.secs) : 80,
           hints: s.hints !== false, board: !!s.board, theme: "sketch", calm: false, timer: 0, pace: "teacher" };
}

// ---- checking guesses ------------------------------------------------------------
export const norm = (s) => String(s || "").toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]/g, "");
function dist(a, b) {
  if (Math.abs(a.length - b.length) > 3) return 9;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[b.length];
}
// "right" (small spelling slips are fine), "close", or "no"
export function checkGuess(term, text) {
  const g = norm(text);
  if (!g) return "no";
  let close = false;
  for (const a of [term.w, ...term.alt].map(norm)) {
    if (!a) continue;
    if (g === a || g === a + "s" || g + "s" === a) return "right";
    const d = dist(g, a), ok = a.length >= 10 ? 2 : a.length >= 5 ? 1 : 0;
    if (d <= ok) return "right";
    if (d <= ok + 2 && a.length >= 4) close = true;
  }
  return close ? "close" : "no";
}

// The word as blanks, with a letter shown at half time and another at three quarters
export function mask(word, frac, hints) {
  const chars = [...word], spots = [];
  chars.forEach((c, i) => { if (/[a-z0-9]/i.test(c)) spots.push(i); });
  const show = new Set(), want = !hints ? 0 : frac >= 0.75 ? 2 : frac >= 0.5 ? 1 : 0;
  let h = 0; for (const c of word) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  for (let k = 0; k < want && k < spots.length - 1; k++) show.add(spots[(h + k * 7) % spots.length]);
  return chars.map((c, i) => (/[a-z0-9]/i.test(c) ? (show.has(i) ? c.toUpperCase() : "_") : c)).join("");
}

// ---- points (worked out from the guesses each time) ---------------------------------
// A player's ans[r] is how many milliseconds into round r they guessed it.
export const guessPoints = (ms, secs) => Math.max(40, Math.round(100 - 60 * Math.min(1, ms / (secs * 1000))));
export function drawScore(meta, players) {
  const pts = {}, got = {};
  players.forEach((p) => { pts[p.sk.slice(2)] = 0; got[p.sk.slice(2)] = 0; });
  const upto = meta.phase === "lobby" ? -1 : meta.qi;
  for (let r = 0; r <= upto; r++) {
    const drawer = (meta.drawers || [])[r];
    players.forEach((p) => {
      const ms = p.ans ? p.ans[r] : undefined, id = p.sk.slice(2);
      if (ms === undefined || id === drawer) return;
      pts[id] += guessPoints(ms, meta.settings.secs); got[id]++;
      if (drawer in pts) pts[drawer] += 25;
    });
  }
  return players.map((p) => { const id = p.sk.slice(2); return { pid: id, nick: p.nick, look: p.look || null, gold: !!p.gold, points: pts[id], got: got[id] }; });
}

// ---- moving the game on ---------------------------------------------------------------
// Pupils who'd rather not draw (they ticked it, or the teacher did) are skipped
export const willDraw = (meta, p) => !p.nodraw && !(meta.noDraw || []).includes(p.sk.slice(2));
function pickDrawer(meta, players) {
  const counts = {};
  const willing = players.filter((p) => willDraw(meta, p));
  (willing.length ? willing : players).forEach((p) => { counts[p.sk.slice(2)] = 0; });
  (meta.drawers || []).forEach((d) => { if (d in counts) counts[d]++; });
  const last = (meta.drawers || []).slice(-1)[0];
  const ids = Object.keys(counts);
  const fewest = Math.min(...ids.map((i) => counts[i]));
  let pool = ids.filter((i) => counts[i] === fewest && i !== last);
  if (!pool.length) pool = ids;
  return pool[crypto.randomInt(pool.length)];
}
function pickTerm(meta, avoid) {
  const used = new Set(meta.terms || []); if (avoid != null) used.add(avoid);
  let pool = meta.words.map((_, i) => i).filter((i) => !used.has(i));
  if (!pool.length) pool = meta.words.map((_, i) => i).filter((i) => i !== avoid);
  if (!pool.length) pool = [0];
  return pool[crypto.randomInt(pool.length)];
}
function roundFields(meta, players, r, t) {
  const drawers = (meta.drawers || []).slice(0, r), terms = (meta.terms || []).slice(0, r);
  const m = { ...meta, drawers, terms };
  drawers[r] = pickDrawer(m, players); terms[r] = pickTerm(m);
  const start = t + READY_MS;
  return { phase: "draw", qi: r, drawers, terms, roundStart: start, endsAt: start + meta.settings.secs * 1000 };
}
// Called on every state check: ends a round when time is up or everyone has it,
// and starts the next one after the reveal. Returns true if it changed anything.
async function advance(code, meta, players, games, force) {
  const t = Date.now(), r = meta.qi;
  if (meta.phase === "draw") {
    const drawer = meta.drawers[r];
    const guessers = players.filter((p) => p.sk.slice(2) !== drawer);
    const allGot = guessers.length > 0 && guessers.every((p) => p.ans && p.ans[r] !== undefined);
    if (force || t > meta.endsAt || allGot || !players.some((p) => p.sk.slice(2) === drawer))
      return games.updateMeta(code, { phase: "reveal", revealAt: t }, "draw", r);
  } else if (meta.phase === "reveal" && (force || t > meta.revealAt + REVEAL_MS)) {
    if (r + 1 >= meta.settings.rounds || !players.length) return games.updateMeta(code, { phase: "done" }, "reveal", r);
    return games.updateMeta(code, roundFields(meta, players, r + 1, t), "reveal", r);
  }
  return false;
}

// ---- routes -----------------------------------------------------------------------------
export async function drawRoute({ path, body, code, meta, pid, isHost, games, fail }) {
  if (path === "/game/state") {
    let players = await games.players(code);
    if (await advance(code, meta, players, games, false)) { meta = await games.getMeta(code); players = await games.players(code); }
    const since = Math.max(0, Math.floor(Number(body.since) || 0));
    const pieces = meta.phase === "draw" || meta.phase === "reveal" ? await games.strokes(code, meta.qi, since) : [];
    return drawView(meta, players, { isHost, pid, pieces, since });
  }
  if (path === "/game/stroke") {
    const r = Number(body.r), seq = Number(body.seq), d = String(body.d || "");
    if (meta.phase !== "draw" || r !== meta.qi || meta.drawers[r] !== pid) fail(409, "not_drawing");
    if (!(seq >= 0 && seq < MAX_PIECES && Number.isInteger(seq))) fail(400, "too_much");
    if (!/^(C|\[[0-9,[\]]{1,8000}\])$/.test(d)) fail(400, "bad_drawing");
    await games.addStroke(code, r, seq, d, meta.expires);
    return { ok: true };
  }
  if (path === "/game/guess") {
    const r = meta.qi, t = Date.now();
    if (meta.phase !== "draw") fail(409, "too_late");
    if (meta.drawers[r] === pid) fail(409, "drawing");
    const p = await games.getPlayer(code, pid);
    if (!p) fail(403, "not_joined");
    if (p.ans && p.ans[r] !== undefined) return { right: true, already: true };
    const term = meta.words[meta.terms[r]];
    const res = checkGuess(term, String(body.text || "").slice(0, 60));
    if (res !== "right") return { right: false, close: res === "close" };
    const ms = Math.max(0, t - meta.roundStart);
    await games.setAnswer(code, pid, r, ms);
    return { right: true, word: term.w, points: guessPoints(ms, meta.settings.secs) };
  }
  if (path === "/game/pass") {
    const r = meta.qi;
    if (meta.phase !== "draw" || meta.drawers[r] !== pid) fail(409, "not_drawing");
    if (meta.passed === r) fail(409, "passed");
    const terms = meta.terms.slice(); terms[r] = pickTerm(meta, terms[r]);
    await games.updateMeta(code, { terms, passed: r }, "draw", r);
    return { ok: true };
  }
  // A pupil says they'd rather not draw (or changes their mind)
  if (path === "/game/nodraw" && !isHost) {
    const p = await games.getPlayer(code, pid);
    if (!p) fail(403, "not_joined");
    p.nodraw = !!body.on;
    await games.putPlayer(p);
    return { ok: true };
  }
  if (!isHost) fail(403, "host_only");
  if (path === "/game/nodraw") {   // the teacher chooses who doesn't draw
    const who = String(body.pid || "").slice(0, 12);
    const list = (meta.noDraw || []).filter((x) => x !== who);
    if (body.on) list.push(who);
    await games.updateMeta(code, { noDraw: list });
    return { ok: true };
  }
  if (path === "/game/next") {
    const players = await games.players(code);
    if (meta.phase === "lobby") {
      if (players.length < 2) fail(409, "need_two");
      if (!players.some((p) => willDraw(meta, p))) fail(409, "no_drawers");
      await games.updateMeta(code, roundFields(meta, players, 0, Date.now()), "lobby", -1);
    } else await advance(code, meta, players, games, true);
    return { ok: true };
  }
  if (path === "/game/skip") {
    if (meta.phase === "draw") await games.updateMeta(code, { phase: "reveal", revealAt: Date.now(), skipped: [...(meta.skipped || []), meta.qi] }, "draw", meta.qi);
    return { ok: true };
  }
  if (path === "/game/kick") {
    const who = String(body.pid || "").slice(0, 12);
    await games.removePlayer(code, who);
    await games.updateMeta(code, { kicked: [...(meta.kicked || []), who] });
    return { ok: true };
  }
  if (path === "/game/end") {
    await games.updateMeta(code, { phase: "done" });
    return { ok: true };
  }
  fail(404, "not_found");
}

// What each person sees. Only the drawer (and the teacher, behind a button) sees the word while drawing.
// Pupils who have guessed it aren't sent the word either, so it can't be copied from their screen.
export function drawView(meta, players, { isHost, pid, pieces, since }) {
  const r = meta.qi, t = Date.now();
  const rows = drawScore(meta, players);
  const me = rows.find((x) => x.pid === pid);
  const mine = players.find((p) => p.sk === "p#" + pid);
  const out = { code: meta.pk.slice(2), mode: "draw", phase: meta.phase, qi: r, round: r + 1, rounds: meta.settings.rounds,
                settings: meta.settings, isHost, joined: !!mine, players: players.length, now: t };
  // Names, how many times each has drawn, and who won't draw (the teacher's list)
  if (meta.phase === "lobby" || isHost) out.names = players.map((p) => ({ pid: p.sk.slice(2), nick: p.nick, look: p.look || null, pin: p.pin || null, gold: !!p.gold, want: isHost && p.pending ? p.want : undefined,
    drew: isHost ? (meta.drawers || []).slice(0, meta.phase === "lobby" ? 0 : r + 1).filter((d) => d === p.sk.slice(2)).length : undefined,
    nodraw: isHost ? !willDraw(meta, p) : undefined }));
  if (me) out.me = { nick: mine.nick, look: mine.look || null, points: me.points, got: me.got, nodraw: !!mine.nodraw, want: mine.pending ? mine.want : undefined };
  if (meta.phase === "draw" || meta.phase === "reveal") {
    const term = meta.words[meta.terms[r]], drawer = meta.drawers[r], dp = players.find((p) => p.sk === "p#" + drawer);
    out.drawer = { pid: drawer, nick: dp ? dp.nick : "Someone", look: dp ? dp.look || null : null };
    out.amDrawer = drawer === pid;
    out.roundStart = meta.roundStart; out.endsAt = meta.endsAt;
    out.gotIt = players.filter((p) => p.ans && p.ans[r] !== undefined && p.sk.slice(2) !== drawer)
      .sort((a, b) => a.ans[r] - b.ans[r]).map((p) => ({ nick: p.nick, look: p.look || null, gold: !!p.gold }));
    out.guessers = players.filter((p) => p.sk.slice(2) !== drawer).length;
    if (mine && mine.ans && mine.ans[r] !== undefined) out.myGot = mine.ans[r];
    const frac = Math.max(0, Math.min(1, (t - meta.roundStart) / (meta.endsAt - meta.roundStart)));
    out.mask = mask(term.w, frac, meta.settings.hints);
    out.pieces = pieces || []; out.since = since || 0;
    if (out.amDrawer && meta.phase === "draw") { out.word = term.w; out.tip = term.tip; out.canPass = meta.passed !== r; }
    if (isHost && meta.phase === "draw") out.word = term.w;
    if (meta.phase === "reveal") { out.word = term.w; out.why = term.why; out.t = term.t; out.revealAt = meta.revealAt; out.skipped = (meta.skipped || []).includes(r); }
  }
  if (isHost || meta.settings.board || meta.phase === "done") {
    const top = rows.slice().sort((a, b) => b.points - a.points).map((x) => ({ nick: x.nick, look: x.look, gold: x.gold, points: x.points, got: x.got }));
    if (isHost) out.top = top;
    else if (meta.settings.board) out.top = top.slice(0, meta.phase === "done" ? 3 : 5);
  }
  if (meta.phase === "done") {
    out.words = (meta.terms || []).slice(0, r + 1).map((i) => { const w = meta.words[i]; return { w: w.w, why: w.why, t: w.t }; });
  }
  return out;
}
