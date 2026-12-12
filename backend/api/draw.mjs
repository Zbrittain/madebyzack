// Pixel Pictures: a live drawing game, served with the other games (games.mjs).
//
// Each round one player draws a computer science keyword on their screen and
// everyone else types guesses. A right guess scores more the quicker it is, and
// the drawer scores by how much of the class gets it. Close spellings count.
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
//   /game/letter {code, i}          host: show the letter at place i of the word to everyone
//   /game/hint   {code}             host: show this word's hint (a clue, without the word) to everyone
//   /game/order  {code, order}      host: who draws next, in order (a list of player ids)
//   /game/opts   {code, boing, startTimer}  host: switch the drawer's boing / the start timer on or off mid-game
//
// Start timer (setting startTimer, on unless the teacher turns it off, Zack 2026-12-07): the drawer has
// START_MS to make their first mark. If they haven't, everyone's board counts down 5 to 1 (COUNT_MS), then
// the server skips their turn (meta.idle = r) and shows the word only briefly (IDLE_REVEAL_MS).
// Getting a different word gives them the full time again. Boing (setting boing, off by default): the
// drawer's own computer plays a loud boing for about 3 seconds when their turn starts (the browser does this).
//   /game/kick, /game/end           host
import crypto from "node:crypto";
import { isRude } from "./names.mjs";

export const INTRO_MS = 12000, READY_MS = 5000, REVEAL_MS = 12000, START_MS = 15000, COUNT_MS = 5000, IDLE_REVEAL_MS = 5000;
const ROUNDS = [5, 8, 10, 15, 20], SECS = [45, 60, 80, 100];
const MAX_TERMS = 120, MAX_PIECES = 1500;

export function cleanDrawTerms(list, fail) {
  if (!Array.isArray(list) || !list.length) fail(400, "no_questions");
  const str = (v, n) => String(v == null ? "" : v).slice(0, n);
  return list.slice(0, MAX_TERMS).map((x) => {
    const w = str(x && x.w, 40).trim();
    if (!w || !norm(w)) fail(400, "bad_question");
    const alt = (Array.isArray(x.alt) ? x.alt : []).slice(0, 12).map((a) => str(a, 40)).filter((a) => norm(a));
    const no = (Array.isArray(x.no) ? x.no : []).slice(0, 12).map((a) => norm(str(a, 40))).filter(Boolean);
    return { w, alt, no, tip: str(x.tip, 200), why: str(x.why, 300), hint: str(x.hint, 300), t: str(x.t, 10) };
  });
}
export function cleanDrawSettings(s) {
  s = s || {};
  return { rounds: ROUNDS.includes(Number(s.rounds)) ? Number(s.rounds) : 10, secs: SECS.includes(Number(s.secs)) ? Number(s.secs) : 80,
           hints: s.hints !== false, board: !!s.board, boing: !!s.boing, startTimer: s.startTimer !== false, feed: !!s.feed, theme: "sketch", calm: false, timer: 0, pace: "teacher" };
}

// ---- checking guesses ------------------------------------------------------------
export const norm = (s) => String(s || "").toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]/g, "");
function dist(a, b) {
  if (Math.abs(a.length - b.length) > 3) return 9;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i), pp = prev;
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      // two letters swapped round ("teh") is one slip
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) cur[j] = Math.min(cur[j], pp[j - 2] + 1);
    }
    pp = prev; prev = cur;
  }
  return prev[b.length];
}
// How many slips a word of this length is allowed
const slips = (n) => (n >= 9 ? 2 : n >= 4 ? 1 : 0);
// "right" (small spelling slips are fine), "close", or "no".
// Only the word itself counts (and its plural or full name). A guess that is, or is nearer to,
// a different keyword (term.no, e.g. "decryption" for "encryption") is never right.
export function checkGuess(term, text) {
  const g = norm(text);
  if (!g) return "no";
  const forms = [term.w, ...term.alt].map(norm).filter(Boolean);
  for (const a of forms) if (g === a || g === a + "s" || g + "s" === a || g === a + "es") return "right";
  const no = term.no || [];
  if (no.includes(g)) return "no";
  const nearestOther = Math.min(9, ...no.map((o) => dist(g, o)));
  let close = false;
  for (const a of forms) {
    const d = dist(g, a), ok = slips(a.length);
    if (d <= ok && d < nearestOther) return "right";
    if (d <= ok + 2 && a.length >= 4) close = true;
  }
  return close ? "close" : "no";
}

// The word as blanks, with a letter shown at half time and another at three quarters,
// plus any letters the teacher has clicked to show (extra: places in the word)
export function mask(word, frac, hints, extra) {
  const chars = [...word], spots = [];
  chars.forEach((c, i) => { if (/[a-z0-9]/i.test(c)) spots.push(i); });
  const show = new Set(extra || []), want = !hints ? 0 : frac >= 0.75 ? 2 : frac >= 0.5 ? 1 : 0;
  let h = 0; for (const c of word) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  for (let k = 0; k < want && k < spots.length - 1; k++) show.add(spots[(h + k * 7) % spots.length]);
  return chars.map((c, i) => (/[a-z0-9]/i.test(c) ? (show.has(i) ? c.toUpperCase() : "_") : c)).join("");
}

// ---- the guess feed (Zack, 2026-12-11; teacher switch, off by default) -----------------------
// Wrong guesses everyone can see, kept safe: one per pupil every 3 s, a guess already shown is
// not shown again, the last 6 only, nothing rude, and nothing near the word (near-misses and
// guesses that contain the word, or part of it, are never shown, so the feed can't give it away).
export const FEED_GAP = 3000, FEED_MAX = 6;
export function feedText(term, text) {
  const t = String(text || "").replace(/[^A-Za-z0-9 '-]/g, "").replace(/\s+/g, " ").trim().slice(0, 24), g = norm(t);
  if (g.length < 2 || isRude(t)) return "";
  const forms = [term.w, ...(term.alt || [])].map(norm).filter(Boolean);
  if (forms.some((a) => g.includes(a) || (g.length >= 3 && a.includes(g)) || dist(g, a) <= slips(a.length) + 2)) return "";
  return t;
}
export function feedAdd(feed, r, pid, nick, text, at) {
  const now = (feed || []).filter((f) => f.r === r);
  if (now.some((f) => f.p === pid && at - f.at < FEED_GAP) || now.some((f) => norm(f.g) === norm(text))) return null;
  return [...now, { r, p: pid, n: nick, g: text, at }].slice(-FEED_MAX);
}

// ---- points (worked out from the guesses each time) ---------------------------------
// A player's ans[r] is how many milliseconds into round r they guessed it.
// Quick guesses score far more than slow ones (150 straight away, 10 at the very end),
// and the first three to get it earn a bonus, so scores spread out.
// The drawer scores by the share of the class who got it (up to DRAWER_MAX), not per person,
// so drawing once in a big class doesn't beat guessing well all game (Zack, 2026-12-06).
export const PLACE_BONUS = [50, 30, 15], DRAWER_MAX = 100;
export const drawerPoints = (got, guessers) => (guessers > 0 ? Math.round(DRAWER_MAX * Math.min(1, got / guessers)) : 0);
export const guessPoints = (ms, secs, place) => {
  const left = 1 - Math.min(1, ms / (secs * 1000));
  return Math.round(10 + 140 * left * left) + (PLACE_BONUS[place] || 0);
};
export function drawScore(meta, players) {
  const pts = {}, got = {};
  players.forEach((p) => { pts[p.sk.slice(2)] = 0; got[p.sk.slice(2)] = 0; });
  const upto = meta.phase === "lobby" ? -1 : meta.qi;
  for (let r = 0; r <= upto; r++) {
    const drawer = (meta.drawers || [])[r];
    const right = players.filter((p) => p.ans && p.ans[r] !== undefined && p.sk.slice(2) !== drawer)
      .sort((a, b) => a.ans[r] - b.ans[r]);
    right.forEach((p, place) => {
      const id = p.sk.slice(2);
      pts[id] += guessPoints(p.ans[r], meta.settings.secs, place); got[id]++;
    });
    if (drawer in pts) pts[drawer] += drawerPoints(right.length, players.filter((p) => p.sk.slice(2) !== drawer).length);
  }
  return players.map((p) => { const id = p.sk.slice(2); return { pid: id, nick: p.nick, look: p.look || null, gold: !!p.gold, points: pts[id], got: got[id] }; });
}

// ---- moving the game on ---------------------------------------------------------------
// When the drawer's turn is skipped if they still haven't drawn anything (null if the timer is off or they've started)
export function startBy(meta) {
  if (meta.phase !== "draw" || meta.settings.startTimer === false || meta.started === meta.qi) return null;
  return Math.max(meta.roundStart, meta.passAt || 0) + START_MS + COUNT_MS;
}
// Pupils who'd rather not draw (they ticked it, or the teacher did) are skipped
export const willDraw = (meta, p) => !p.nodraw && !(meta.noDraw || []).includes(p.sk.slice(2));
// Who draws next, in order: the teacher's list (meta.order) first, then everyone else who
// will draw, fewest drawings first, in a mixed-up order that stays the same for the game.
export function upcoming(meta, players) {
  const willing = players.filter((p) => willDraw(meta, p)).map((p) => p.sk.slice(2));
  const ids = willing.length ? willing : players.map((p) => p.sk.slice(2));
  const counts = {}; ids.forEach((i) => { counts[i] = 0; });
  (meta.drawers || []).forEach((d) => { if (d in counts) counts[d]++; });
  const mix = (i) => crypto.createHash("sha1").update(meta.pk + i).digest().readUInt32BE(0);
  const set = (meta.order || []).filter((i, k, a) => i in counts && a.indexOf(i) === k);
  const rest = ids.filter((i) => !set.includes(i)).sort((a, b) => counts[a] - counts[b] || mix(a) - mix(b));
  return set.concat(rest);
}
function pickDrawer(meta, players) {
  const list = upcoming(meta, players), last = (meta.drawers || []).slice(-1)[0];
  return list.find((i) => i !== last) || list[0];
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
  const order = (meta.order || []).filter((i) => i !== drawers[r]);
  const start = t + READY_MS + (r === 0 ? INTRO_MS : 0);   // round 1 waits for the How to play slides (game.js intro)
  return { phase: "draw", qi: r, drawers, terms, order, letters: [], roundStart: start, endsAt: start + meta.settings.secs * 1000 };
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
    const by = startBy(meta);
    if (by && t > by) return games.updateMeta(code, { phase: "reveal", revealAt: t, idle: r }, "draw", r);
  } else if (meta.phase === "reveal" && (force || t > meta.revealAt + (meta.idle === r ? IDLE_REVEAL_MS : REVEAL_MS))) {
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
    if (d !== "C" && meta.started !== r) await games.updateMeta(code, { started: r }, "draw", r);   // stops the start timer
    return { ok: true };
  }
  if (path === "/game/guess") {
    const r = meta.qi, t = Date.now();
    if (meta.phase !== "draw") fail(409, "too_late");
    if (meta.drawers[r] === pid) fail(409, "drawing");
    const p = await games.getPlayer(code, pid);
    if (!p) fail(403, "not_joined");
    if (p.ans && p.ans[r] !== undefined) return { right: true, already: true };
    // Rude guesses (Zack, 2026-12-11): the first one gets a warning on the pupil's screen, the second removes them
    // from the game (games.mjs does the removing when it sees rude: "out")
    if (isRude(String(body.text || "").slice(0, 60))) {
      const n = ((meta.rude || {})[pid] || 0) + 1;
      await games.updateMeta(code, { rude: Object.assign({}, meta.rude, { [pid]: n }) });
      return { right: false, rude: n >= 2 ? "out" : "warn" };
    }
    const term = meta.words[meta.terms[r]];
    const res = checkGuess(term, String(body.text || "").slice(0, 60));
    if (res !== "right") {
      let shown = false;
      if (res === "no" && meta.settings.feed) {
        const ft = feedText(term, body.text), feed = ft && feedAdd(meta.feed, r, pid, p.nick, ft, t);
        if (feed) { await games.updateMeta(code, { feed }, "draw", r); shown = true; }
      }
      return { right: false, close: res === "close", shown };
    }
    const ms = Math.max(0, t - meta.roundStart);
    await games.setAnswer(code, pid, r, ms);
    const place = (await games.players(code)).filter((q) => q.sk !== p.sk && q.sk.slice(2) !== meta.drawers[r] && q.ans && q.ans[r] !== undefined && q.ans[r] <= ms).length;
    return { right: true, word: term.w, points: guessPoints(ms, meta.settings.secs, place) };
  }
  if (path === "/game/pass") {
    const r = meta.qi;
    if (meta.phase !== "draw" || meta.drawers[r] !== pid) fail(409, "not_drawing");
    if (meta.passed === r) fail(409, "passed");
    const terms = meta.terms.slice(); terms[r] = pickTerm(meta, terms[r]);
    await games.updateMeta(code, { terms, passed: r, passAt: Math.max(Date.now(), meta.roundStart) }, "draw", r);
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
  if (path === "/game/letter") {   // the teacher clicks a blank to show that letter
    const i = Math.floor(Number(body.i)), word = meta.phase === "draw" ? [...meta.words[meta.terms[meta.qi]].w] : [];
    if (!(i >= 0 && i < word.length && /[a-z0-9]/i.test(word[i]))) fail(400, "bad_letter");
    const letters = (meta.letters || []).filter((x) => x !== i).concat(i);
    if (letters.length >= word.filter((c) => /[a-z0-9]/i.test(c)).length) fail(409, "last_letter");
    await games.updateMeta(code, { letters }, "draw", meta.qi);
    return { ok: true };
  }
  if (path === "/game/hint") {   // the teacher shows the clue to everyone
    if (meta.phase !== "draw" || !meta.words[meta.terms[meta.qi]].hint) fail(409, "no_hint");
    await games.updateMeta(code, { hinted: meta.qi }, "draw", meta.qi);
    return { ok: true };
  }
  if (path === "/game/opts") {   // the teacher switches the boing or the start timer during the game
    const settings = { ...meta.settings };
    if ("boing" in body) settings.boing = !!body.boing;
    if ("startTimer" in body) settings.startTimer = !!body.startTimer;
    if ("feed" in body) settings.feed = !!body.feed;
    await games.updateMeta(code, { settings });
    return { ok: true };
  }
  if (path === "/game/order") {   // the teacher sets who draws next
    const order = (Array.isArray(body.order) ? body.order : []).slice(0, 200).map((x) => String(x).slice(0, 12));
    await games.updateMeta(code, { order });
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
  if (isHost && meta.phase !== "done") out.order = upcoming(meta, players);
  if (isHost && (meta.rudeOut || []).length) out.rudeOut = meta.rudeOut;
  if (me) {
    const place = 1 + rows.filter((x) => x.points > me.points).length;
    out.me = { nick: mine.nick, look: mine.look || null, points: me.points, got: me.got, place, of: rows.length, nodraw: !!mine.nodraw, want: mine.pending ? mine.want : undefined };
  }
  if (meta.phase === "draw" || meta.phase === "reveal") {
    const term = meta.words[meta.terms[r]], drawer = meta.drawers[r], dp = players.find((p) => p.sk === "p#" + drawer);
    out.drawer = { pid: drawer, nick: dp ? dp.nick : "Someone", look: dp ? dp.look || null : null };
    out.amDrawer = drawer === pid;
    out.roundStart = meta.roundStart; out.endsAt = meta.endsAt;
    const by = startBy(meta); if (by) out.startBy = by;
    out.gotIt = players.filter((p) => p.ans && p.ans[r] !== undefined && p.sk.slice(2) !== drawer)
      .sort((a, b) => a.ans[r] - b.ans[r]).map((p) => ({ nick: p.nick, look: p.look || null, gold: !!p.gold }));
    out.guessers = players.filter((p) => p.sk.slice(2) !== drawer).length;
    if (mine && mine.ans && mine.ans[r] !== undefined) out.myGot = mine.ans[r];
    const frac = Math.max(0, Math.min(1, (t - meta.roundStart) / (meta.endsAt - meta.roundStart)));
    out.mask = mask(term.w, frac, meta.settings.hints, meta.letters);
    out.pieces = pieces || []; out.since = since || 0;
    if (out.amDrawer && meta.phase === "draw") { out.word = term.w; out.tip = term.tip; out.why = term.why; out.canPass = meta.passed !== r; }
    if (isHost && meta.phase === "draw") { out.word = term.w; out.hasHint = !!term.hint; }
    if (meta.phase === "draw" && meta.hinted === r && term.hint) out.hint = term.hint;
    if (meta.settings.feed) out.feed = (meta.feed || []).filter((f) => f.r === r).slice(-FEED_MAX).map((f) => { const fp = players.find((x) => x.sk === "p#" + f.p); return { nick: f.n, g: f.g, look: fp ? fp.look || null : null }; });
    if (meta.phase === "reveal") { out.word = term.w; out.why = term.why; out.t = term.t; out.revealAt = meta.revealAt; out.skipped = (meta.skipped || []).includes(r); out.idle = meta.idle === r; }
  }
  if (isHost || meta.settings.board || meta.phase === "done") {
    const top = rows.slice().sort((a, b) => b.points - a.points).map((x) => ({ pid: x.pid, nick: x.nick, look: x.look, gold: x.gold, points: x.points, got: x.got }));
    if (isHost) out.top = top;
    else if (meta.settings.board) out.top = top.slice(0, meta.phase === "done" ? 3 : 5);
  }
  if (meta.phase === "done") {
    out.words = (meta.terms || []).slice(0, r + 1).map((i) => { const w = meta.words[i]; return { w: w.w, why: w.why, t: w.t }; });
  }
  return out;
}
