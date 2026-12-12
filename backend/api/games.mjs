// Live quiz games (Bug Hunt), served by the same Lambda as sign-in.
//
// A teacher creates a game with a list of 4-option questions and gets a
// 6 digit code. Signed-in students join with the code. Everyone's browser
// asks for the game state about once a second (simple polling, which works on
// school networks that block live connections).
//
// Bug Hunt: the whole class fights one bug. Every correct answer is a zap.
// Three right in a row gives a bonus zap. If fewer than half the class get a
// question right, the bug heals a little. Beat it before the questions run out.
//
// Kept per game (deleted automatically after 12 hours): the questions, the
// host's scrambled ID, and for each player their nickname and answers.
// A player's key is scrambled again with the game code, so other players never
// see anyone's ID.
//
// Routes (all need the sign-in token):
//   POST /game/create {questions, settings}   teacher only  -> {code}
//   POST /game/join   {code}                                -> {ok}
//   POST /game/state  {code}                                -> what this person should see now
//   POST /game/answer {code, qi, choice}                    -> {ok}
//   POST /game/next   {code}                  host only     -> moves lobby > question > answer shown > ... > results
//   POST /game/names  {code}                                -> the characters to pick from (crew.mjs)
//   POST /game/pick   {code, c}                             -> claim character c in the lobby (one of each per game)
//   POST /game/picktime {code, add}           host only     -> more time on the lobby's pick timer
//   POST /game/kick   {code, pid}             host only
//   POST /game/leave  {code}                                -> pupil closed the tab in the lobby: off the list
//   POST /game/end    {code}                  host only     -> straight to results
//   Pixel Pictures (mode "draw"), Server Tycoon (mode "tycoon"), Cloud Climb (mode "climb"), Data Fishing (mode "fish") and Pin Point (mode "geo") Fort Fight (mode "fort") and Paint Rush (mode "paint") have their own routes: see paint.mjs, fort.mjs, draw.mjs, tycoon.mjs, climb.mjs, fish.mjs and geo.mjs
import { lessonRoute, cleanLessonSettings } from "./lesson.mjs";
import crypto from "node:crypto";
import { readFileSync } from "node:fs";
import { drawRoute, cleanDrawTerms, cleanDrawSettings } from "./draw.mjs";
import { tycoonRoute, cleanTycoonSettings } from "./tycoon.mjs";
import { bountyRoute, cleanBountySettings } from "./bounty.mjs";
import { fortRoute, cleanFortSettings } from "./fort.mjs";
import { climbRoute, cleanClimbSettings } from "./climb.mjs";
import { fishRoute, cleanFishSettings } from "./fish.mjs";
import { paintRoute, cleanPaintSettings } from "./paint.mjs";
import { bumperRoute, cleanBumperSettings } from "./bumper.mjs";
import { geoRoute, cleanGeoSettings, cleanPlaces } from "./geo.mjs";
import { raceRoute, cleanRaceSettings, cleanRaceText, RIDE_BASE } from "./race.mjs";
import { randomName, cleanName, nameKey } from "./names.mjs";
import { buildPodium, podiumFor, rowsFromTop } from "./podium.mjs";
import { CREW, isRobot } from "./crew.mjs";
import * as R from "./rewards.mjs";
// The game clock starts GO_MS after the teacher presses Start, so it doesn't run during everyone's 3, 2, 1 (assets/fx.js countdown)
const GO_MS = 16000;   // 12 s of How to play slides, then 3, 2, 1 (game.js intro)

export const GAME_HOURS = 12;
// Pupils never need to sign in to play (Zack, 2026-12-01): without signing in they're a guest,
// make a game name, and show with a grey guest face. Hosting needs a teacher sign-in (ANYONE_HOSTS).
export const GUEST_PLAY = true;
export const isGuest = (uid) => String(uid || "").startsWith("guest:");
// Games that need pupils to sign in (they keep progress on the account). Everything else is open to guests.
// Games pupils must sign in for. Empty for now (Zack, 2026-12-03); add a mode, e.g. "climb", to force sign-in again.
export const NEEDS_LOGIN = [];
// Only signed-in teachers can host (Zack, 2026-12-07, replaces the host PIN). Pupils still join as guests.
// Open preview (content/auth.json "teach_open_preview", Zack 2026-12-11): while it is on, guests can host too, so the
// teacher pages can be tested without signing in. deploy-api.yml copies the switch into open.json next to this file.
const OPEN = (() => { try { return !!JSON.parse(readFileSync(new URL("./open.json", import.meta.url), "utf8")).teach_open_preview; } catch { return false; } })();
export const ANYONE_HOSTS = OPEN;
const MAX_Q = 40, MAX_PLAYERS = 60;
// Removed this many times (typed names only): can't come back at all
const MAX_KICKS = 2;
const TIMERS = [0, 20, 30, 45, 60];
// Any whole number of minutes from 1 to 60 (the teacher can type their own)
const cleanMinutes = (m) => { m = Math.round(Number(m)); return m >= 1 && m <= 60 ? m : 8; };
// Lobby pick timer: seconds pupils have to pick a character, counted from when the first pupil joins.
// 0 = no timer (the teacher starts the game). When it runs out the teacher's screen starts the game.
export const cleanPickSecs = (v) => { v = Math.round(Number(v)); return v === 0 ? 0 : v >= 10 && v <= 600 ? v : 60; };

// Characters: everyone not yet holding one gets a free one at random (when the game starts, or on a late join).
// Guests get a robot, signed-in pupils a person (p.guest is set at join).
const myKind = (p, i) => !!p.guest === isRobot(i);
async function giveCrew(games, code, p) {
  if (p.crew != null) return p;
  const taken = await games.claims(code), pid = p.sk.slice(2);
  // Already holds one (the claim is the truth, even if this copy of the player is behind): use it
  const held = Object.keys(taken).find((k) => taken[k] === pid && Number(k) < RIDE_BASE);   // (rides in the Class race are claims too)
  if (held != null) { p.crew = Number(held); p.look = CREW[p.crew]; return p; }
  const free = CREW.map((_, i) => i).filter((i) => taken[i] == null && myKind(p, i));
  for (let k = free.length - 1; k > 0; k--) { const j = crypto.randomInt(k + 1); [free[k], free[j]] = [free[j], free[k]]; }
  for (const c of free) if (await games.claim(code, c, p.sk.slice(2), p.expires)) { p.crew = c; p.look = CREW[c]; return p; }
  return p;   // more players than characters: they keep a plain dot
}

class GameProblem extends Error { constructor(status, code) { super(code); this.status = status; this.code = code; } }
const fail = (status, code) => { throw new GameProblem(status, code); };
const nowMs = () => Date.now();
const str = (v, max) => String(v == null ? "" : v).slice(0, max);

export const playerId = (keys, code, uid) =>
  crypto.createHmac("sha256", keys.id).update(`game:${code}:${uid}`).digest("base64url").slice(0, 12);

function cleanQuestions(list) {
  if (!Array.isArray(list) || list.length < 1) fail(400, "no_questions");
  return list.slice(0, MAX_Q).map((q) => {
    const a = Array.isArray(q && q.a) ? q.a.slice(0, 4).map((x) => str(x, 160)) : [];
    const c = Number(q && q.c);
    if (a.length !== 4 || a.some((x) => !x.trim()) || !(c >= 0 && c <= 3) || !str(q.q, 400).trim()) fail(400, "bad_question");
    return { q: str(q.q, 400), a, c, why: str(q.why, 300), t: str(q.t, 10) };
  });
}
function cleanSettings(s) {
  s = s || {};
  const timer = TIMERS.includes(Number(s.timer)) ? Number(s.timer) : 30;
  const calm = !!s.calm;
  const pace = s.pace === "self" ? "self" : "teacher";
  const minutes = cleanMinutes(s.minutes);
  // Each game mode has its own look; calm mode swaps it for calm colours
  return { pace, minutes, timer: calm || pace === "self" ? 0 : timer, calm, board: calm ? false : !!s.board,
           theme: calm ? "calm" : "circuit", title: str(s.title, 80) };
}

// Stop pupils looking up answers (Zack, 2026-12-09), set by the teacher for every quiz game and used on pupils' screens
// (game.js guard): pen = seconds a pupil can't answer after leaving the game or right-clicking (0 to 60), blur = the
// question blurs when the mouse leaves it, hover = the question only shows while the mouse is on it, copy = no selecting.
export function cleanGuard(g) {
  g = g || {};
  const pen = Math.round(Number(g.pen));
  const qsecs = Math.round(Number(g.qsecs));   // seconds to answer each question at their own pace (0 = no limit)
  return { pen: pen >= 0 && pen <= 60 ? pen : 5, blur: g.blur !== false, hover: !!g.hover, copy: g.copy !== false,
           zero: !!g.zero, qsecs: qsecs >= 5 && qsecs <= 300 ? qsecs : 0, full: !!g.full, kick: cleanKick(g.kick) };
}
// kick = how many times a pupil can leave the game (other tab or app, right-click, leaving full screen) before they are
// taken out of the game for good (0 = never)
const cleanKick = (k) => { k = Math.round(Number(k)); return k >= 2 && k <= 10 ? k : 0;
}

// A pupil's answer. {skip: true} means no answer: the time per question ran out, or the pupil left the game and the
// teacher's "Stop looking up answers" rule says that question scores 0. It is kept as a wrong answer (any choice that
// isn't the right one), so every game counts it as wrong with no points, and the stats stay the same shape.
export function choiceOf(body, q, fail) {
  if (body.skip === true) return (q.c + 1) % 4;
  const ch = Number(body.choice);
  if (!(ch >= 0 && ch <= 3)) fail(400, "bad_choice");
  return ch;
}

// ---- scoring (worked out from the answers each time, so nothing drifts) -----
// Students at their own pace: answers are kept in the order given, each as question*4 + choice.
// Each player starts at a different place in the question list and works through it in order.
export const selfQi = (pid, n, nq) => { let h = 0; for (const ch of pid) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return (h + n) % nq; };
const isSelf = (meta) => meta.settings && meta.settings.pace === "self";

export function score(meta, players) {
  const nq = meta.questions.length;
  if (isSelf(meta)) {
    const perQ = []; for (let i = 0; i < nq; i++) perQ.push({ answered: 0, right: 0, counts: [0, 0, 0, 0] });
    let zaps = 0;
    const rows = players.map((p) => {
      let right = 0, run = 0, z = 0;
      const n = Object.keys(p.ans || {}).length;
      for (let i = 0; i < n; i++) {
        const v = Number(p.ans[i]), qi = Math.floor(v / 4), ch = v % 4;
        if (!meta.questions[qi]) continue;
        perQ[qi].answered++; perQ[qi].counts[ch]++;
        if (ch === meta.questions[qi].c) { perQ[qi].right++; right++; run++; z += run % 3 === 0 ? 2 : 1; } else run = 0;
      }
      zaps += z;
      return { pid: p.sk.slice(2), nick: p.nick, look: p.look || null, gold: !!p.gold, right, zaps: z, run, n };
    });
    return { rows, perQ, zaps, healed: 0, hp: Math.max(0, (meta.bossMax || 1) - zaps) };
  }
  const upto = meta.phase === "question" ? meta.qi - 1 : meta.qi;   // answers that have been shown
  const perQ = [];
  for (let i = 0; i < nq; i++) perQ.push({ answered: 0, right: 0, counts: [0, 0, 0, 0] });
  let zaps = 0;
  const rows = players.map((p) => {
    let right = 0, run = 0, z = 0, n = 0;
    for (let i = 0; i <= upto && i < nq; i++) {
      const ch = p.ans ? p.ans[i] : undefined;
      if (ch === undefined) { run = 0; continue; }
      n++; perQ[i].answered++; perQ[i].counts[ch]++;
      if (ch === meta.questions[i].c) { perQ[i].right++; right++; run++; z += run % 3 === 0 ? 2 : 1; }
      else run = 0;
    }
    zaps += z;
    return { pid: p.sk.slice(2), nick: p.nick, look: p.look || null, gold: !!p.gold, right, zaps: z, run, n };
  });
  const healed = (meta.heals || []).reduce((a, b) => a + b, 0);
  const hp = Math.max(0, (meta.bossMax || 1) - zaps + healed);
  return { rows, perQ, zaps, healed, hp };
}
export const bossMaxFor = (players, nq) => Math.max(8, Math.round(players * nq * 0.55));
// At their own pace a student manages roughly 4 zaps a minute, so the class needs most of the time
export const bossMaxSelf = (players, minutes) => Math.max(10, Math.round(players * minutes * 3));

// ---- routes -------------------------------------------------------------------
// deps.games: {getMeta(code), createMeta(item) (fails if code taken), updateMeta(code, fields, ifPhase, ifQi),
//              players(code), getPlayer(code, pid), putPlayer(item), setAnswer(code, pid, qi, choice, ms), setPos(code, pid, pos), removePlayer(code, pid),
//              claim(code, c, pid, expires) (false if someone else holds character c), release(code, c, pid), claims(code) -> {c: pid}}
export async function gameRoute({ method, path, body, uid, keys, users, games }) {
  if (method !== "POST") fail(404, "not_found");
  const user = isGuest(uid) ? (GUEST_PLAY ? { uid, nick: uid.split(":").slice(2).join(":"), role: "student" } : null) : await users.get(uid);
  if (!user) fail(401, "signed_out");
  const code = str(body.code, 6);

  if (path === "/game/create") {
    // Pupils (and guests) may host a Class race from Type Trek (Zack, 2026-12-11); every other game needs a teacher
    if (!ANYONE_HOSTS && user.role !== "teacher" && body.mode !== "race") fail(403, "teacher_only");
    const draw = body.mode === "draw";   // Pixel Pictures (draw.mjs) gets a list of words instead of questions
    const geo = body.mode === "geo";     // Pin Point (geo.mjs) gets a list of Street View places, no questions
    const race = body.mode === "race";   // Class race / Class test (race.mjs) gets the text to type, no questions
    const lesson = body.mode === "lesson";   // Live lessons (lesson.mjs): a full lesson page, no questions
    const questions = draw || geo || race || lesson ? [] : cleanQuestions(body.questions);
    const tycoon = body.mode === "tycoon";   // Server Tycoon (tycoon.mjs)
    const bounty = body.mode === "bounty";   // Bug Hunt at your own pace, with power-ups (bounty.mjs)
    const climb = body.mode === "climb";     // Cloud Climb (climb.mjs)
    const fish = body.mode === "fish";       // Data Fishing (fish.mjs)
    const fort = body.mode === "fort";       // Fort Fight (fort.mjs)
    const paint = body.mode === "paint";     // Paint Rush (paint.mjs)
    const bumper = body.mode === "bumper";   // Bumper Ball class matches (bumper.mjs + live.mjs)
    const settings = bumper ? cleanBumperSettings(body.settings) : lesson ? cleanLessonSettings(body.settings) : race ? cleanRaceSettings(body.settings) : paint ? cleanPaintSettings(body.settings) : fort ? cleanFortSettings(body.settings) : geo ? cleanGeoSettings(body.settings) : draw ? cleanDrawSettings(body.settings) : tycoon ? cleanTycoonSettings(body.settings) : bounty ? cleanBountySettings(body.settings) : climb ? cleanClimbSettings(body.settings) : fish ? cleanFishSettings(body.settings) : cleanSettings(body.settings);
    const words = draw ? cleanDrawTerms(body.words, fail) : undefined;
    const places = geo ? cleanPlaces(body.places, fail) : undefined;
    const text = race ? cleanRaceText(body.text, fail) : undefined;
    for (let tries = 0; tries < 6; tries++) {
      const c = String(crypto.randomInt(100000, 1000000));
      const item = { pk: "g#" + c, sk: "meta", host: uid, mode: bumper ? "bumper" : lesson ? "lesson" : race ? "race" : paint ? "paint" : fort ? "fort" : geo ? "geo" : draw ? "draw" : tycoon ? "tycoon" : bounty ? "bounty" : climb ? "climb" : fish ? "fish" : "bughunt", settings, questions, phase: "lobby", qi: -1,
                     qStart: 0, heals: [], bossMax: 0, pickSecs: cleanPickSecs(body.pickSecs), pickEnds: 0,
                     created: nowMs(), expires: Math.floor(nowMs() / 1000) + GAME_HOURS * 3600 };
      // Pixel Pictures and Pin Point only use the full screen rule
      item.guard = draw || geo || race || lesson ? Object.assign(cleanGuard({ pen: 0, blur: false, copy: false }), { full: !!(body.guard && body.guard.full), kick: cleanKick(body.guard && body.guard.kick) }) : cleanGuard(body.guard);   // teacher switches: stop pupils looking up answers
      if (body.names === "typed") item.typed = true;   // teacher switch: pupils type their own names (checked by names.mjs)
      if (body.endShow === "board") item.endShow = "board";   // teacher switch: pupils' screens say "look at the board" at the end
      if (draw) item.words = words;
      if (geo) item.places = places;
      if (race) item.text = text;
      if (await games.createMeta(item)) return { code: c };
    }
    fail(500, "server");
  }

  if (!/^\d{6}$/.test(code)) fail(400, "bad_code");
  const meta = await games.getMeta(code);
  if (!meta) fail(404, "no_game");
  const isHost = meta.host === uid;
  const pid = playerId(keys, code, uid);

  // Before joining: the characters to pick from
  if ((path === "/game/names" || path === "/game/join") && isGuest(uid) && NEEDS_LOGIN.includes(meta.mode) && !isHost) fail(403, "sign_in_first");
  if (path === "/game/names") return { crew: CREW, kind: isGuest(uid) && !isHost ? "robots" : "people", phase: meta.phase, typed: !!meta.typed && !isHost };
  // Removed by the teacher. With typed names they can come back once or twice with a different name.
  const kickedMe = !isHost && (meta.kicked || []).includes(pid);
  const canRename = !!meta.typed && ((meta.kicks || {})[pid] || 0) < MAX_KICKS;
  if (kickedMe && path !== "/game/join") fail(410, canRename ? "removed_rename" : "removed");

  if (path === "/game/join") {
    if (meta.phase === "done") fail(409, "game_over");
    if (kickedMe && !canRename) fail(403, "removed");
    const existing = kickedMe ? null : await games.getPlayer(code, pid);
    if (!existing) {
      const all = await games.players(code);
      if (all.length >= MAX_PLAYERS) fail(409, "full");
      // Pupils get a random friendly name ("Turbo Pixel") and pick a character in the lobby (crew.mjs).
      // If the teacher switched on typed names, pupils type one (or ask for a random one), checked on the server.
      // A teacher playing along keeps their own name and pixel character.
      let nick;
      if (isHost) nick = user.nick;
      else if (meta.typed && !body.random) {
        const c = cleanName(body.name);
        if (c.error) fail(400, c.error);
        const k = nameKey(c.name);
        if ((meta.kickedNames || []).includes(k)) fail(409, "name_blocked");
        if (all.some((p) => nameKey(p.nick) === k)) fail(409, "name_taken");
        nick = c.name;
      } else nick = randomName(all.map((p) => p.nick));
      if (kickedMe) await games.updateMeta(code, { kicked: meta.kicked.filter((x) => x !== pid) });
      const badges = user.badges || {};
      let item = { pk: "g#" + code, sk: "p#" + pid, nick, look: isHost ? user.look || null : null, crew: null, pin: user.pin || null, gold: !!badges.star,
                   ans: {}, joined: nowMs(), expires: meta.expires, ...(isGuest(uid) && !isHost ? { guest: true } : {}) };
      if (!isHost && meta.phase !== "lobby") item = await giveCrew(games, code, item);   // joined late: no time to pick
      await games.putPlayer(item);
      // The pick timer starts when the first pupil arrives
      if (!isHost && meta.phase === "lobby" && meta.pickSecs && !meta.pickEnds)
        await games.updateMeta(code, { pickEnds: nowMs() + meta.pickSecs * 1000 }, "lobby", meta.qi);
    }
    return { ok: true, pid };
  }

  // Lobby: pick a character. Each one can only be held by one player; picking another lets the old one go.
  if (path === "/game/pick") {
    if (meta.phase !== "lobby") fail(409, "too_late");
    const c = Number(body.c);
    if (!Number.isInteger(c) || !CREW[c]) fail(400, "bad_pick");
    const p = await games.getPlayer(code, pid);
    if (!p) fail(403, "not_joined");
    if (!myKind(p, c)) fail(403, "wrong_kind");   // robots are for guests, people for signed-in pupils
    if (!(await games.claim(code, c, pid, meta.expires))) fail(409, "taken");
    // Let go of every other character this player holds. Uses the claims, not p.crew, so a quick
    // double swap can never leave a character locked with nobody on it.
    const taken = await games.claims(code);
    for (const k of Object.keys(taken)) if (taken[k] === pid && Number(k) !== c && Number(k) < RIDE_BASE) await games.release(code, Number(k), pid);
    p.crew = c; p.look = CREW[c];
    await games.putPlayer(p);
    return { ok: true, c };
  }

  if (path === "/game/picktime") {
    if (!isHost) fail(403, "host_only");
    if (meta.phase !== "lobby") return { ok: true };
    const add = Math.max(10, Math.min(300, Math.round(Number(body.add)) || 30));
    await games.updateMeta(code, { pickEnds: Math.max(meta.pickEnds || 0, nowMs()) + add * 1000 }, "lobby", meta.qi);
    return { ok: true };
  }
  // Starting the game: anyone who hasn't picked a character gets a free one
  if (path === "/game/next" && isHost && meta.phase === "lobby")
    for (const p of await games.players(code)) if (p.crew == null && p.sk !== "p#" + playerId(keys, code, meta.host)) await games.putPlayer(await giveCrew(games, code, p));
  if (path === "/game/kick" && isHost) {
    const who = str(body.pid, 12), p = await games.getPlayer(code, who);
    if (p && p.crew != null) await games.release(code, p.crew, who);
    // Remember the name, so the same (or a look-alike) name can't come straight back, and count the removals
    if (p) await games.updateMeta(code, { kickedNames: [...(meta.kickedNames || []), nameKey(p.nick)].slice(-200),
                                          kicks: Object.assign({}, meta.kicks, { [who]: ((meta.kicks || {})[who] || 0) + 1 }) });
  }

  // A pupil closed the tab or left the page while in the lobby (Zack, 2026-12-11): take them off the lobby list and
  // free their character, so the teacher's list is true. Once the game is running nothing happens (they can rejoin).
  if (path === "/game/leave" && !isHost) {
    if (meta.phase !== "lobby") return { ok: true };
    await dropPlayer(games, code, pid);
    return { ok: true, left: true };
  }

  // A pupil left the game (game.js guard sends one strike per time). With the teacher's "Remove after" rule, the
  // last strike takes them out of this game for good, like being removed twice.
  if (path === "/game/strike" && !isHost) {
    const p = await games.getPlayer(code, pid);
    if (!p) fail(403, "not_joined");
    const n = ((meta.strikes || {})[pid] || 0) + 1, max = (meta.guard && meta.guard.kick) || 0;
    await games.updateMeta(code, { strikes: Object.assign({}, meta.strikes, { [pid]: n }) });
    if (!max || n < max || meta.phase === "lobby" || meta.phase === "done") return { ok: true, strikes: n, max };
    if (p.crew != null) await games.release(code, p.crew, pid);
    await games.updateMeta(code, { kickedNames: [...(meta.kickedNames || []), nameKey(p.nick)].slice(-200),
                                   kicks: Object.assign({}, meta.kicks, { [pid]: MAX_KICKS }) });
    await modeRoute({ path: "/game/kick", body: { pid }, code, meta, pid, isHost: true, games });
    return { ok: true, strikes: n, max, out: true };
  }

  // The teacher skips the How to play slides for everyone (Zack 2026-12-12: only the teacher can skip). The start
  // moves up to 4 s from now (the 3, 2, 1), and the end moves by the same amount, so the game is just as long.
  if (path === "/game/skipintro") {
    if (!isHost) fail(403, "host_only");
    const t = nowMs(), soon = t + 4000, f = {};
    if (meta.mode === "draw" && meta.phase === "draw" && meta.qi === 0 && meta.roundStart > t + 5000) {
      const d = meta.roundStart - (t + 5000); f.roundStart = meta.roundStart - d; f.endsAt = meta.endsAt - d;
    } else if (meta.phase === "question" && meta.qStart > soon) f.qStart = soon;
    else if (meta.startAt > soon) { const d = meta.startAt - soon; f.startAt = soon; if (meta.endsAt) f.endsAt = meta.endsAt - d; }
    if (Object.keys(f).length) await games.updateMeta(code, f);
    return { ok: true, skipped: Object.keys(f).length > 0 };
  }
  // The teacher clicks the time to add 1 minute (Zack 2026-12-12, every timed game; in Pixel Pictures and Pin Point
  // it is 1 more minute for this round). Up to 30 extra minutes a game.
  if (path === "/game/addtime") {
    if (!isHost) fail(403, "host_only");
    const t = nowMs(), added = meta.addedMin || 0;
    if (!["live", "draw", "guess"].includes(meta.phase) || !meta.endsAt || t > meta.endsAt || added >= 30) return { ok: true, added: false };
    await games.updateMeta(code, { endsAt: meta.endsAt + 60000, addedMin: added + 1 });
    return { ok: true, added: true, endsAt: meta.endsAt + 60000 };
  }
  const out = await modeRoute({ path, body, code, meta, pid, isHost, games });
  // Pixel Pictures: a second rude guess takes the pupil out of the game, like being removed twice
  if (path === "/game/guess" && out && out.rude === "out" && !isHost) {
    const p = await games.getPlayer(code, pid);
    if (p && p.crew != null) await games.release(code, p.crew, pid);
    if (p) await games.updateMeta(code, { kickedNames: [...(meta.kickedNames || []), nameKey(p.nick)].slice(-200), kicks: Object.assign({}, meta.kicks, { [pid]: MAX_KICKS }),
                                          rudeOut: [...(meta.rudeOut || []), p.nick].slice(-50) });
    await modeRoute({ path: "/game/kick", body: { pid }, code, meta, pid, isHost: true, games });
  }
  // Game over: Brittcoins for signed-in players, by finishing place (see prize below and docs/brittcoins.md)
  if (path === "/game/state" && out && out.phase === "done" && !isHost) out.prize = await prize({ out, meta, code, pid, uid, keys, users, games });
  // The podium at the end (podium.mjs), built once and kept on the game; pupils also get their own places
  if (path === "/game/state" && out && out.phase === "done") {
    try { out.podium = podiumFor(await podiumOf(meta, code, games), isHost ? null : pid); } catch (e) { out.podium = null; }
    if (!isHost) out.endShow = meta.endShow || "podium";
  }
  // Every state says whether this browser is the host, so a host page can drop a saved game that isn't its own
  if (path === "/game/state" && out) { out.amHost = isHost; out.typed = !!meta.typed; if (meta.guard && !isHost) out.guard = meta.guard; }
  // In the lobby everyone also sees which characters are taken, their own pick and the pick timer
  // Lobby check-ins: each pupil's browser says "still here" (at most every 10 s, its own field on the game record so
  // pupils never overwrite each other). The host's lobby screen drops anyone silent for LOBBY_GONE_MS (closed laptop,
  // lost Wi-Fi), as a backup for /game/leave.
  if (path === "/game/state" && meta.phase === "lobby") {
    const t = nowMs();
    if (!isHost && t - (meta["seen_" + pid] || 0) > 10000) await games.updateMeta(code, { ["seen_" + pid]: t });
    if (isHost) {
      const me = "p#" + playerId(keys, code, meta.host);
      for (const p of await games.players(code))
        if (p.sk !== me && t - Math.max(meta["seen_" + p.sk.slice(2)] || 0, p.joined || 0) > LOBBY_GONE_MS) await dropPlayer(games, code, p.sk.slice(2));
    }
  }
  if (path === "/game/state" && out && out.phase === "lobby") {
    const taken = await games.claims(code);
    const mine = Object.keys(taken).find((k) => taken[k] === pid && Number(k) < RIDE_BASE);
    out.crew = { taken: Object.keys(taken).map(Number).filter((k) => k < RIDE_BASE), mine: mine == null ? null : Number(mine),
                 ends: meta.pickEnds || 0, secs: meta.pickSecs || 0, unpicked: isHost ? (out.names || []).filter((n) => !n.look).length : undefined };
  }
  return out;
}

export const LOBBY_GONE_MS = 45000;
async function dropPlayer(games, code, pid) {
  const taken = await games.claims(code);
  for (const k of Object.keys(taken)) if (taken[k] === pid) await games.release(code, k, pid);
  await games.removePlayer(code, pid);
}

async function podiumOf(meta, code, games) {
  if (meta.podium) return meta.podium;
  let rows;
  if (meta.mode === "bughunt") rows = score(meta, await games.players(code)).rows.map((r) => Object.assign({}, r, { v: r.zaps }));
  else {
    const host = await modeRoute({ path: "/game/state", body: {}, code, meta, pid: null, isHost: true, games });
    rows = rowsFromTop(meta.mode, host && host.top, meta.questions && meta.questions.length);
  }
  const gone = new Set(meta.kicked || []);
  const p = buildPodium(meta.mode, rows.filter((r) => !gone.has(r.pid)));
  await games.updateMeta(code, { podium: p });
  meta.podium = p;
  return p;
}

// Brittcoins at the end of a game: 10 + your score as a share of the best (best gets 100), the whole winning team 100 (rewards.mjs prizeFor).
// Only signed-in players get them; guests are told signed-in players earn them. Paid once per game: the player's row
// remembers it (so later checks are cheap) and so does the user's record (rewards.mjs gamePrize).
async function prize({ out, meta, code, pid, uid, keys, users, games }) {
  if (isGuest(uid)) return { guest: true };
  const p = await games.getPlayer(code, pid);
  if (!p) return null;
  if (p.prize) return p.prize;
  const players = await games.players(code), hostRow = "p#" + playerId(keys, code, meta.host);
  const gone = new Set((meta.kicked || []).map((k) => "p#" + k));
  const of = Math.max(1, players.filter((q) => q.sk !== hostRow && !gone.has(q.sk)).length);
  let place = Number(out.rank || (out.me && out.me.place)) || of;
  const won = out.teamWon === true || (meta.mode === "bughunt" && out.win === true);
  // Your main score as a share of the best score in this game (podium.mjs keeps every player's score)
  let score = 0, share = 0;
  try {
    const pod = await podiumOf(meta, code, games); score = (pod.vals || {})[pid] || 0; share = pod.best > 0 ? score / pod.best : 0;
    // The place said with the prize is the podium's place on its first board, so ties match what the podium shows
    // (game test 2026-12-12: everyone tied 1st on the podium, but the banner said "You came 3rd out of 4")
    const k = pod.boards && pod.boards[0] && pod.boards[0].k, mine = pod.places && (pod.places[pid] || pod.places[p.nick]), pp = k && mine && mine[k];
    if (pp) place = Number(pp);
  } catch (e) { share = 0; }
  const rec = await users.get(uid);
  if (!rec) return null;
  const got = R.gamePrize(rec, { code, mode: meta.mode, place, of, won, share, score });
  if (got) { R.checkBadges(rec); await users.put(rec); }
  p.prize = got || { coins: 0, place, of, won, before: true };
  await games.putPlayer(p);
  return p.prize;
}

// Each game's own routes; Bug Hunt (teacher led or the older own-pace version) is below
async function modeRoute({ path, body, code, meta, pid, isHost, games }) {
  if (meta.mode === "draw") return drawRoute({ path, body, code, meta, pid, isHost, games, fail });
  if (meta.mode === "tycoon") return tycoonRoute({ path, body, code, meta, pid, isHost, games, fail });
  if (meta.mode === "bounty") return bountyRoute({ path, body, code, meta, pid, isHost, games, fail });
  if (meta.mode === "climb") return climbRoute({ path, body, code, meta, pid, isHost, games, fail });
  if (meta.mode === "geo") return geoRoute({ path, body, code, meta, pid, isHost, games, fail });
  if (meta.mode === "fort") return fortRoute({ path, body, code, meta, pid, isHost, games, fail });
  if (meta.mode === "fish") return fishRoute({ path, body, code, meta, pid, isHost, games, fail });
  if (meta.mode === "bumper") return bumperRoute({ path, body, code, meta, pid, isHost, games, fail });
  if (meta.mode === "paint") return paintRoute({ path, body, code, meta, pid, isHost, games, fail });
  if (meta.mode === "race") return raceRoute({ path, body, code, meta, pid, isHost, games, fail });
  if (meta.mode === "lesson") return lessonRoute({ path, body, code, meta, pid, isHost, games, fail });

  if (path === "/game/answer" && isSelf(meta)) {
    if (meta.phase !== "live" || nowMs() > meta.endsAt + 2000) fail(409, "too_late");
    const n = Number(body.n);
    const p = await games.getPlayer(code, pid);
    if (!p) fail(403, "not_joined");
    if (n !== Object.keys(p.ans || {}).length) fail(409, "already_answered");
    const qi = selfQi(pid, n, meta.questions.length), q = meta.questions[qi];
    const ch = choiceOf(body, q, fail);
    const ok = await games.setAnswer(code, pid, n, qi * 4 + ch, 0);
    if (!ok) fail(409, "already_answered");
    return { ok: true, right: ch === q.c, c: q.c, why: q.why };
  }

  if (path === "/game/answer") {
    const qi = Number(body.qi);
    if (meta.phase !== "question" || qi !== meta.qi) fail(409, "too_late");
    const ch = choiceOf(body, meta.questions[qi], fail);
    const t = meta.settings.timer;
    if (t && nowMs() > meta.qStart + (t + 2) * 1000) fail(409, "too_late");   // 2 seconds' grace for slow networks
    const p = await games.getPlayer(code, pid);
    if (!p) fail(403, "not_joined");
    const ok = await games.setAnswer(code, pid, qi, ch, nowMs() - meta.qStart);
    if (!ok) fail(409, "already_answered");
    return { ok: true };
  }

  if (path === "/game/state") {
    const players = await games.players(code);
    // At their own pace the game ends when time runs out or the bug is beaten
    if (isSelf(meta) && meta.phase === "live" && (nowMs() > meta.endsAt || score(meta, players).hp <= 0)) {
      await games.updateMeta(code, { phase: "done" }, "live", meta.qi);
      meta.phase = "done";
    }
    return view(meta, players, { isHost, pid });
  }

  if (!isHost) fail(403, "host_only");

  if (path === "/game/next") {
    const players = await games.players(code);
    if (isSelf(meta)) {
      if (meta.phase === "lobby") {
        if (!players.length) fail(409, "no_players");
        const t = nowMs();
        await games.updateMeta(code, { phase: "live", startAt: t + GO_MS, endsAt: t + GO_MS + meta.settings.minutes * 60000,
                                       bossMax: bossMaxSelf(players.length, meta.settings.minutes) }, "lobby", -1);
      } else if (meta.phase === "live") await games.updateMeta(code, { phase: "done" }, "live", meta.qi);
      return { ok: true };
    }
    if (meta.phase === "lobby") {
      if (!players.length) fail(409, "no_players");
      await games.updateMeta(code, { phase: "question", qi: 0, qStart: nowMs() + GO_MS, bossMax: bossMaxFor(players.length, meta.questions.length) }, "lobby", -1);
    } else if (meta.phase === "question") {
      // Show the answer. If fewer than half got it right, the bug heals.
      const s = score({ ...meta, phase: "reveal" }, players);
      const q = s.perQ[meta.qi];
      // It can only heal damage it has taken, and not once it is beaten
      let heal = q.answered && q.right / q.answered < 0.5 ? Math.max(1, Math.round(meta.bossMax * 0.04)) : 0;
      heal = s.hp > 0 ? Math.max(0, Math.min(heal, meta.bossMax - s.hp)) : 0;
      const heals = (meta.heals || []).slice(); heals[meta.qi] = heal;
      await games.updateMeta(code, { phase: "reveal", heals }, "question", meta.qi);
    } else if (meta.phase === "reveal") {
      const s = score(meta, players);
      if (s.hp <= 0 || meta.qi >= meta.questions.length - 1) await games.updateMeta(code, { phase: "done" }, "reveal", meta.qi);
      else await games.updateMeta(code, { phase: "question", qi: meta.qi + 1, qStart: nowMs() }, "reveal", meta.qi);
    }
    return { ok: true };
  }
  if (path === "/game/kick") {
    const who = str(body.pid, 12);
    await games.removePlayer(code, who);
    await games.updateMeta(code, { kicked: [...(meta.kicked || []), who] });
    return { ok: true };
  }
  if (path === "/game/end") {
    if (meta.phase === "question") {
      await games.updateMeta(code, { phase: "reveal" }, "question", meta.qi);
      meta.phase = "reveal";
    }
    await games.updateMeta(code, { phase: "done" });
    return { ok: true };
  }
  fail(404, "not_found");
}

// What each person sees. Students never get the right answer before it is shown.
export function view(meta, players, { isHost, pid }) {
  const nq = meta.questions.length;
  const s = score(meta, players);
  const me = s.rows.find((r) => r.pid === pid);
  const mine = players.find((p) => p.sk === "p#" + pid);
  const out = {
    code: meta.pk.slice(2), phase: meta.phase, qi: meta.qi, nq, settings: meta.settings, isHost,
    joined: !!mine, players: players.length, now: nowMs(),
    boss: { max: meta.bossMax, hp: s.hp, healed: s.healed, zaps: s.zaps },
  };
  if (meta.phase === "lobby" || isHost) out.names = players.map((p) => ({ pid: p.sk.slice(2), nick: p.nick, look: p.look || null, pin: p.pin || null, gold: !!p.gold, want: isHost && p.pending ? p.want : undefined,
    done: meta.phase === "question" && !isSelf(meta) ? !!(p.ans && p.ans[meta.qi] !== undefined) : undefined }));
  if (me) out.me = { right: me.right, zaps: me.zaps, run: me.run, nick: mine.nick, n: me.n, look: mine.look || null, want: mine.pending ? mine.want : undefined };
  if (isSelf(meta)) {
    out.pace = "self";
    if (meta.phase === "live") {
      out.endsAt = meta.endsAt; out.startAt = meta.startAt;
      out.answered = s.rows.reduce((a, r) => a + r.n, 0);
      out.right = s.rows.reduce((a, r) => a + r.right, 0);
      if (mine) { const qi = selfQi(pid, me.n, nq), q = meta.questions[qi]; out.n = me.n; out.q = { q: q.q, a: q.a, t: q.t }; }
      if (isHost) out.top = s.rows.slice().sort((a, b) => b.zaps - a.zaps).map((r) => ({ pid: r.pid, nick: r.nick, look: r.look, gold: r.gold, zaps: r.zaps, right: r.right, n: r.n }));
    }
  }
  if (!isSelf(meta) && (meta.phase === "question" || meta.phase === "reveal")) {
    const q = meta.questions[meta.qi];
    out.q = { q: q.q, a: q.a, t: q.t };
    out.qStart = meta.qStart;
    out.answered = players.filter((p) => p.ans && p.ans[meta.qi] !== undefined).length;
    if (mine && mine.ans) out.myChoice = mine.ans[meta.qi];
    if (meta.phase === "reveal") {
      const pq = s.perQ[meta.qi];
      out.q.c = q.c; out.q.why = q.why;
      out.counts = pq.counts; out.right = pq.right;
      out.heal = (meta.heals || [])[meta.qi] || 0;
    }
  }
  // The teacher's leaderboard during a teacher-led game (only shown if they switch it on)
  if (isHost && !isSelf(meta) && (meta.phase === "question" || meta.phase === "reveal"))
    out.top = s.rows.slice().sort((a, b) => b.zaps - a.zaps).map((r) => ({ pid: r.pid, nick: r.nick, look: r.look, gold: r.gold, zaps: r.zaps, right: r.right }));
  if (meta.phase === "done") {
    out.win = s.hp <= 0;
    if (me) out.rank = 1 + s.rows.filter((r) => r.zaps > me.zaps).length;   // for the Brittcoin prize
    if (isHost) out.perQ = meta.questions.map((q, i) => ({ q: q.q, t: q.t, answered: s.perQ[i].answered, right: s.perQ[i].right }));
    if (isHost || meta.settings.board) out.top = s.rows.slice().sort((a, b) => b.zaps - a.zaps).slice(0, isHost ? 60 : 3)
      .map((r) => ({ nick: r.nick, look: r.look, gold: r.gold, zaps: r.zaps, right: r.right }));
    if (mine && isSelf(meta)) {
      const wrong = new Set(), got = new Set();
      Object.values(mine.ans || {}).forEach((v) => { const qi = Math.floor(v / 4); (v % 4 === meta.questions[qi].c ? got : wrong).add(qi); });
      out.review = [...wrong].filter((qi) => !got.has(qi)).map((qi) => { const q = meta.questions[qi]; return { q: q.q, t: q.t, a: q.a[q.c], ok: false, why: q.why }; });
    } else if (mine) out.review = meta.questions.map((q, i) => ({ q: q.q, t: q.t, a: q.a[q.c], ok: mine.ans[i] === q.c, why: q.why }))
      .filter((r) => !r.ok);
  }
  return out;
}

export { GameProblem };
// Drawing pieces sort in order: d#<round>#<piece number>
export const strokeKey = (r, seq) => `d#${String(r).padStart(3, "0")}#${String(seq).padStart(5, "0")}`;

// In-memory storage with the same behaviour as the DynamoDB one (used by the tests).
export function memoryGames() {
  const m = new Map(), copy = (x) => x && JSON.parse(JSON.stringify(x));
  const key = (code, sk) => `g#${code}|${sk}`;
  return {
    getMeta: async (code) => copy(m.get(key(code, "meta"))),
    createMeta: async (item) => { if (m.has(key(item.pk.slice(2), "meta"))) return false; m.set(key(item.pk.slice(2), "meta"), copy(item)); return true; },
    updateMeta: async (code, fields, ifPhase, ifQi) => {
      const it = m.get(key(code, "meta"));
      if (!it || (ifPhase !== undefined && (it.phase !== ifPhase || it.qi !== ifQi))) return false;
      Object.assign(it, copy(fields)); return true;
    },
    players: async (code) => [...m.entries()].filter(([k]) => k.startsWith(`g#${code}|p#`)).map(([, v]) => copy(v)),
    getPlayer: async (code, pid) => copy(m.get(key(code, "p#" + pid))),
    putPlayer: async (item) => { m.set(key(item.pk.slice(2), item.sk), copy(item)); },
    putConn: async ({ code, id, pid, host }) => { m.set(key(code, "w#" + id), { pid, host }); m.set("ws#" + id, { code, pid, host }); },
    getConn: async (id) => copy(m.get("ws#" + id)) || null,
    delConn: async (code, id) => { m.delete(key(code, "w#" + id)); m.delete("ws#" + id); },
    conns: async (code) => [...m.entries()].filter(([k]) => k.startsWith(`g#${code}|w#`)).map(([k, v]) => ({ id: k.split("|w#")[1], pid: v.pid, host: !!v.host })),
    removePlayer: async (code, pid) => { m.delete(key(code, "p#" + pid)); },
    setAnswer: async (code, pid, qi, choice) => {
      const it = m.get(key(code, "p#" + pid));
      if (!it || it.ans[qi] !== undefined) return false;
      it.ans[qi] = choice; return true;
    },
    setPos: async (code, pid, pos) => { const it = m.get(key(code, "p#" + pid)); if (it) it.pos = copy(pos); },
    claim: async (code, c, pid) => { const k = key(code, "c#" + c), it = m.get(k); if (it && it.owner !== pid) return false; m.set(k, { owner: pid }); return true; },
    release: async (code, c, pid) => { const k = key(code, "c#" + c), it = m.get(k); if (it && it.owner === pid) m.delete(k); },
    claims: async (code) => Object.fromEntries([...m.entries()].filter(([k]) => k.startsWith(`g#${code}|c#`)).map(([k, v]) => [k.split("|c#")[1], v.owner])),
    addStroke: async (code, r, seq, d) => { m.set(key(code, strokeKey(r, seq)), { seq, d }); },
    strokes: async (code, r, since) => [...m.entries()].filter(([k]) => k > key(code, strokeKey(r, since)) || k === key(code, strokeKey(r, since)))
      .filter(([k]) => k <= key(code, strokeKey(r, 99999))).sort(([a], [b]) => (a < b ? -1 : 1)).map(([, v]) => copy(v)),
  };
}
