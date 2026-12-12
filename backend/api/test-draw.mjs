// Local test for Draw the term: node backend/api/test-draw.mjs  (no AWS needed)
import assert from "node:assert/strict";
process.env.TEACHER_EMAILS = "zack@school.org";
const api = await import("./index.mjs");
const { memoryGames } = await import("./games.mjs");
const { checkGuess, mask, guessPoints, drawerPoints, READY_MS, REVEAL_MS, INTRO_MS } = await import("./draw.mjs");

// Guess checking: exact, other names, plurals, small slips, close
const T = { w: "bubble sort", alt: ["bubblesort"] }, R = { w: "RAM", alt: ["random access memory"] };
assert.equal(checkGuess(T, "Bubble Sort"), "right");
assert.equal(checkGuess(T, "bubble-sort!"), "right");
assert.equal(checkGuess(T, "buble sort"), "right", "one letter out is fine");
assert.equal(checkGuess(T, "bubbel sorrt"), "right", "two slips in a long word are fine");
assert.equal(checkGuess(T, "bubbel sorrrt"), "close");
// A different keyword spelt nearly the same never counts, even inside the slips allowed
const E = { w: "encryption", alt: [], no: ["decryption"] };
assert.equal(checkGuess(E, "encrytpion"), "right", "letters swapped round count as one slip");
assert.equal(checkGuess(E, "decryption"), "no");
assert.equal(checkGuess(E, "encrypton"), "right");
assert.equal(checkGuess(E, "dencryption"), "close", "as near to another keyword: not right");
assert.equal(checkGuess({ w: "port", alt: [] }, "prot"), "right", "four letter words allow one slip");
assert.equal(checkGuess(T, "merge sort"), "no");
assert.equal(checkGuess(R, "rams"), "right");
assert.equal(checkGuess(R, "rom"), "no", "short words must be exact");
assert.equal(checkGuess(R, "random acess memory"), "right");
assert.equal(checkGuess(R, ""), "no");
assert.equal(mask("SQL injection", 0, true), "___ _________");
assert.equal(mask("SQL injection", 0.6, true).replace(/[_ ]/g, "").length, 1);
assert.equal(mask("SQL injection", 0.8, true).replace(/[_ ]/g, "").length, 2);
assert.equal(mask("SQL injection", 0.8, false), "___ _________");
assert.equal(guessPoints(0, 80, 0), 200); assert.equal(guessPoints(0, 80, 5), 150); assert.equal(guessPoints(80000, 80, 9), 10);
assert.equal(guessPoints(40000, 80, 1), 75, "half way, second to get it");
assert.equal(mask("SQL injection", 0, true, [0, 4]), "S__ I________", "letters the teacher shows");

let now = 1_000_000_000_000; Date.now = () => now;
const keys = api.deriveKeys("test-secret");
const users = new Map([["T", { uid: "T", nick: "Logic Owl 11", role: "teacher" }]]);
for (let i = 0; i < 4; i++) users.set("S" + i, { uid: "S" + i, nick: "Pixel Fox " + (20 + i) });
const handler = api.makeHandler({
  keys: async () => keys, fetchJson: async () => ({ keys: [] }),
  db: { get: async (u) => users.get(u) && { ...users.get(u) }, put: async (i) => users.set(i.uid, i), remove: async (u) => users.delete(u) },
  games: memoryGames(),
});
const call = async (who, path, body) => {
  const r = await handler({ requestContext: { http: { method: "POST" } }, rawPath: path, body: JSON.stringify(body || {}), headers: { authorization: "Bearer " + api.makeSession(keys, who) } });
  return { status: r.statusCode, ...JSON.parse(r.body) };
};
const words = [{ w: "router", alt: ["routers"], tip: "A box with antennas", why: "Sends packets between networks", hint: "Sends packets between networks", t: "1.3.1" },
               { w: "firewall", alt: [], tip: "A wall", why: "Blocks traffic", hint: "Blocks traffic", t: "1.4.2" },
               { w: "binary", alt: [], tip: "0s and 1s", why: "Base 2", hint: "Base 2", t: "1.2.4" }];

let r;   // anyone can host now (ANYONE_HOSTS), so no teacher-only check here
r = await call("T", "/game/create", { mode: "draw", words: [] }); assert.equal(r.status, 400);
r = await call("T", "/game/create", { mode: "draw", words, settings: { rounds: 5, secs: 60 } });
assert.equal(r.status, 200); const code = r.code;
for (let i = 0; i < 3; i++) assert.equal((await call("S" + i, "/game/join", { code })).status, 200);
let st = await call("S0", "/game/state", { code });
assert.equal(st.mode, "draw"); assert.equal(st.phase, "lobby"); assert.equal(st.settings.theme, "sketch"); assert.equal(st.rounds, 5);

// Start: one drawer, who alone sees the word
assert.equal((await call("S0", "/game/next", { code })).status, 403);
assert.equal((await call("T", "/game/next", { code })).status, 200);
const states = {}; for (let i = 0; i < 3; i++) states["S" + i] = await call("S" + i, "/game/state", { code });
const drawer = Object.keys(states).find((k) => states[k].amDrawer);
const guessers = Object.keys(states).filter((k) => k !== drawer);
assert.ok(drawer); assert.equal(guessers.length, 2);
const word = states[drawer].word; assert.ok(word && states[drawer].tip);
guessers.forEach((g) => { assert.equal(states[g].word, undefined, "guessers can't see the word"); assert.ok(!JSON.stringify(states[g], (k, v) => (k === "look" || k === "nick" ? undefined : v)).toLowerCase().includes(word.toLowerCase()), "no word in the state (random names and character looks aside)"); });
assert.equal(states[guessers[0]].mask, word.replace(/[a-z]/gi, "_"));
const hostSt = await call("T", "/game/state", { code }); assert.equal(hostSt.word, word, "teacher can peek");

// Drawing: only the drawer, only good data, and guessers get the new pieces
assert.equal((await call(guessers[0], "/game/stroke", { code, r: 0, seq: 0, d: "[[0,1,10,10,20,20]]" })).status, 409);
assert.equal((await call(drawer, "/game/stroke", { code, r: 0, seq: 0, d: "<script>" })).status, 400);
assert.equal((await call(drawer, "/game/stroke", { code, r: 0, seq: 0, d: "[[0,1,10,10,20,20]]" })).status, 200);
assert.equal((await call(drawer, "/game/stroke", { code, r: 0, seq: 1, d: "[[2,0,30,30,40,40]]" })).status, 200);
assert.equal((await call(drawer, "/game/stroke", { code, r: 0, seq: 2, d: "C" })).status, 200);
st = await call(guessers[0], "/game/state", { code, since: 0 }); assert.equal(st.pieces.length, 3);
st = await call(guessers[0], "/game/state", { code, since: 2 }); assert.deepEqual(st.pieces.map((p) => p.seq), [2]);

// Guessing
assert.equal((await call(drawer, "/game/guess", { code, text: word })).status, 409, "drawer can't guess");
r = await call(guessers[0], "/game/guess", { code, text: "printer" }); assert.equal(r.right, false);
now += INTRO_MS + READY_MS + 30000;   // half way through the drawing time
r = await call(guessers[0], "/game/guess", { code, text: word.toUpperCase() }); assert.equal(r.right, true); assert.equal(r.points, 95);
r = await call(guessers[0], "/game/guess", { code, text: word }); assert.equal(r.already, true);
st = await call(guessers[0], "/game/state", { code }); assert.equal(st.word, undefined, "the word stays hidden once you have got it, so nobody nearby can copy it"); assert.equal(st.me.points, 95);
st = await call(guessers[1], "/game/state", { code }); assert.equal(st.word, undefined); assert.equal(st.gotIt.length, 1);
assert.equal(st.mask.replace(/[_ ]/g, "").length, word.length > 2 ? 1 : 0, "a letter hint at half time");
st = await call(drawer, "/game/state", { code }); assert.equal(st.me.points, drawerPoints(1, guessers.length), "the drawer scores by the share who got it");
assert.equal(drawerPoints(30, 30), 100); assert.equal(drawerPoints(10, 30), 33); assert.equal(drawerPoints(0, 0), 0);
// The teacher clicks a blank to show a letter
const before = (await call(guessers[1], "/game/state", { code })).mask;
const blank = [...before].findIndex((c) => c === "_");
assert.equal((await call(guessers[1], "/game/letter", { code, i: blank })).status, 403);
assert.equal((await call("T", "/game/letter", { code, i: blank })).status, 200);
st = await call(guessers[1], "/game/state", { code }); assert.equal(st.mask[blank], word[blank].toUpperCase());
// The teacher shows the hint to everyone
assert.equal(st.hint, undefined, "no hint until the teacher shows it");
assert.equal((await call(guessers[1], "/game/hint", { code })).status, 403);
assert.equal((await call("T", "/game/hint", { code })).status, 200);
st = await call(guessers[1], "/game/state", { code }); assert.ok(st.hint, "everyone sees the hint");

// Everyone has it, so the round ends and shows the word
await call(guessers[1], "/game/guess", { code, text: word });
st = await call(guessers[1], "/game/state", { code });
assert.equal(st.phase, "reveal"); assert.equal(st.word, word); assert.ok(st.why);
assert.equal((await call(guessers[1], "/game/guess", { code, text: word })).status, 409);

// After the reveal the next round starts by itself with a different drawer and word
now += REVEAL_MS + 100;
st = await call("S0", "/game/state", { code });
assert.equal(st.phase, "draw"); assert.equal(st.round, 2); assert.notEqual(st.drawer.pid, states[drawer].drawer.pid);
const host2 = await call("T", "/game/state", { code }); assert.notEqual(host2.word, word, "a new word");
// The drawer can swap the word once
const who2 = (await Promise.all(["S0", "S1", "S2"].map((k) => call(k, "/game/state", { code })))).findIndex((s) => s.amDrawer);
assert.equal((await call("S" + who2, "/game/pass", { code })).status, 200);
assert.equal((await call("S" + who2, "/game/pass", { code })).error, "passed");
// Time runs out
now += READY_MS + 61000;
st = await call("S0", "/game/state", { code }); assert.equal(st.phase, "reveal");
// Teacher can skip, move on and end
now += 1000;
assert.equal((await call("T", "/game/next", { code })).status, 200);
st = await call("S0", "/game/state", { code }); assert.equal(st.phase, "draw"); assert.equal(st.round, 3);
assert.equal((await call("T", "/game/skip", { code })).status, 200);
st = await call("S0", "/game/state", { code }); assert.equal(st.phase, "reveal"); assert.equal(st.skipped, true);
await call("T", "/game/next", { code }); await call("T", "/game/next", { code });   // round 4
await call("T", "/game/next", { code }); await call("T", "/game/next", { code });   // round 5
st = await call("S0", "/game/state", { code }); assert.equal(st.round, 5);
await call("T", "/game/next", { code }); await call("T", "/game/next", { code });
st = await call("S0", "/game/state", { code });
assert.equal(st.phase, "done"); assert.equal(st.words.length, 5); assert.equal(st.top, undefined, "no leaderboard unless switched on");
st = await call("T", "/game/state", { code }); assert.equal(st.top.length, 3); assert.ok(st.top[0].points >= st.top[1].points && st.top[1].points >= st.top[2].points, "sorted");
assert.equal((await call("S3", "/game/join", { code })).error, "game_over");

// Bug Hunt still needs questions
assert.equal((await call("T", "/game/create", { words })).status, 400);
console.log("Draw the term tests passed");

// Choosing who draws: pupils can opt out, the teacher can too, and the host sees who has drawn
{
  const r2 = await call("T", "/game/create", { mode: "draw", words, settings: { rounds: 5 } }); const c2 = r2.code;
  for (let i = 0; i < 3; i++) await call("S" + i, "/game/join", { code: c2 });
  // Pupils get random names, so look each one up
  const NK = {}; for (const w of ["S0", "S1", "S2"]) NK[w] = (await call(w, "/game/state", { code: c2 })).me.nick;
  assert.equal((await call("S0", "/game/nodraw", { code: c2, on: true })).status, 200);
  let h = await call("T", "/game/state", { code: c2 });
  const s1 = h.names.find((n) => n.nick === NK.S1).pid;
  assert.equal(h.names.find((n) => n.nick === NK.S0).nodraw, true);
  await call("T", "/game/nodraw", { code: c2, pid: s1, on: true });
  await call("T", "/game/nodraw", { code: c2, pid: h.names.find((n) => n.nick === NK.S2).pid, on: true });
  assert.equal((await call("T", "/game/next", { code: c2 })).error, "no_drawers");
  await call("T", "/game/nodraw", { code: c2, pid: h.names.find((n) => n.nick === NK.S2).pid, on: false });
  for (let round = 0; round < 3; round++) {
    if (round === 0) await call("T", "/game/next", { code: c2 }); else { await call("T", "/game/next", { code: c2 }); await call("T", "/game/next", { code: c2 }); }
    h = await call("T", "/game/state", { code: c2 });
    assert.equal(h.drawer.nick, NK.S2, "only the willing pupil draws");
  }
  assert.equal(h.names.find((n) => n.nick === NK.S2).drew, 3);
  assert.equal(h.names.find((n) => n.nick === NK.S0).drew, 0);
  console.log("Choosing drawers tests passed");
}
// The teacher sees and changes who draws next
{
  const r3 = await call("T", "/game/create", { mode: "draw", words, settings: { rounds: 5 } }); const c3 = r3.code;
  for (let i = 0; i < 4; i++) await call("S" + i, "/game/join", { code: c3 });
  let h = await call("T", "/game/state", { code: c3 });
  assert.equal(h.order.length, 4, "everyone is in the order");
  const want = h.order.slice().reverse();
  assert.equal((await call("S0", "/game/order", { code: c3, order: want })).status, 403);
  await call("T", "/game/order", { code: c3, order: want });
  h = await call("T", "/game/state", { code: c3 }); assert.deepEqual(h.order, want);
  for (let round = 0; round < 4; round++) {
    if (round) { await call("T", "/game/next", { code: c3 }); }
    await call("T", "/game/next", { code: c3 });
    h = await call("T", "/game/state", { code: c3 });
    assert.equal(h.drawer.pid, want[round], "drawers go in the teacher's order");
  }
  console.log("Drawing order tests passed");
}
// Start timer and boing (Zack 2026-12-07)
{
  const { START_MS, COUNT_MS, IDLE_REVEAL_MS } = await import("./draw.mjs");
  const r4 = await call("T", "/game/create", { mode: "draw", words, settings: { rounds: 5 } }); const c4 = r4.code;
  for (let i = 0; i < 3; i++) await call("S" + i, "/game/join", { code: c4 });
  let h = await call("T", "/game/state", { code: c4 });
  assert.equal(h.settings.startTimer, true, "start timer on unless switched off"); assert.equal(h.settings.boing, false, "boing off unless switched on");
  assert.equal((await call("S0", "/game/opts", { code: c4, boing: true })).status, 403, "only the teacher switches it");
  await call("T", "/game/opts", { code: c4, boing: true });
  h = await call("T", "/game/state", { code: c4 }); assert.equal(h.settings.boing, true);
  await call("T", "/game/next", { code: c4 });
  h = await call("T", "/game/state", { code: c4 });
  const d1 = h.drawer.pid; assert.equal(h.startBy, h.roundStart + START_MS + COUNT_MS, "everyone is told when the countdown ends");
  // Nothing drawn: 15 s, then 5 to 1, then the turn is skipped (by the server, whoever checks)
  now = h.roundStart + START_MS + COUNT_MS - 100;
  let s = await call("S1", "/game/state", { code: c4 }); assert.equal(s.phase, "draw");
  now += 200;
  s = await call("S1", "/game/state", { code: c4 }); assert.equal(s.phase, "reveal"); assert.equal(s.idle, true, "skipped for not starting");
  now += IDLE_REVEAL_MS + 100;
  h = await call("T", "/game/state", { code: c4 }); assert.equal(h.phase, "draw"); assert.equal(h.round, 2); assert.notEqual(h.drawer.pid, d1, "the next drawer goes");
  // Drawing a line stops the timer
  const sts = await Promise.all(["S0", "S1", "S2"].map((k) => call(k, "/game/state", { code: c4 })));
  const dk = "S" + sts.findIndex((x) => x.amDrawer);
  now = h.roundStart + 3000;
  assert.equal((await call(dk, "/game/stroke", { code: c4, r: 1, seq: 0, d: "C" })).status, 200);
  assert.ok((await call("T", "/game/state", { code: c4 })).startBy, "wiping the board isn't starting");
  assert.equal((await call(dk, "/game/stroke", { code: c4, r: 1, seq: 1, d: "[[0,1,10,10,20,20]]" })).status, 200);
  h = await call("T", "/game/state", { code: c4 }); assert.equal(h.startBy, undefined, "started, so no countdown");
  now = h.roundStart + START_MS + COUNT_MS + 1000;
  h = await call("T", "/game/state", { code: c4 }); assert.equal(h.phase, "draw", "keeps drawing");
  // Round 3: a different word gives the full time again; the teacher can switch the timer off mid-game
  await call("T", "/game/next", { code: c4 }); await call("T", "/game/next", { code: c4 });
  h = await call("T", "/game/state", { code: c4 }); assert.equal(h.round, 3);
  const dk3 = "S" + (await Promise.all(["S0", "S1", "S2"].map((k) => call(k, "/game/state", { code: c4 })))).findIndex((x) => x.amDrawer);
  now = h.roundStart + 10000;
  await call(dk3, "/game/pass", { code: c4 });
  h = await call("T", "/game/state", { code: c4 }); assert.equal(h.startBy, now + START_MS + COUNT_MS);
  await call("T", "/game/opts", { code: c4, startTimer: false });
  now += START_MS + COUNT_MS + 1000;
  h = await call("T", "/game/state", { code: c4 }); assert.equal(h.phase, "draw", "timer off: no skip"); assert.equal(h.startBy, undefined);
  assert.equal(h.settings.boing, true, "other settings kept");
  console.log("Start timer and boing tests passed");
}
// The guess feed: safe wrong guesses only, one per pupil every 3 s, no repeats, last 6
{
  const { feedText, feedAdd, cleanDrawSettings } = await import("./draw.mjs");
  const F = { w: "firewall", alt: [] };
  assert.equal(feedText(F, "printer"), "printer");
  assert.equal(feedText(F, "my firewall thing"), "", "contains the word");
  assert.equal(feedText(F, "fire"), "", "part of the word");
  assert.equal(feedText(F, "firewal"), "", "near miss");
  assert.equal(feedText(F, "<b>hi</b>"), "bhib");
  assert.equal(feedText({ w: "CPU", alt: [] }, "RAM"), "RAM", "short words still show other guesses");
  assert.equal(cleanDrawSettings({}).feed, false); assert.equal(cleanDrawSettings({ feed: 1 }).feed, true);
  let f = feedAdd([], 0, "a", "Ann", "printer", 1000);
  assert.equal(feedAdd(f, 0, "a", "Ann", "router", 2000), null, "3 s gap");
  assert.equal(feedAdd(f, 0, "b", "Bob", "Printer", 2000), null, "already shown");
  f = feedAdd(f, 0, "a", "Ann", "router", 4100); assert.equal(f.length, 2);
  for (let i = 0; i < 8; i++) f = feedAdd(f, 0, "p" + i, "P", "word" + i, 5000);
  assert.equal(f.length, 6); assert.equal(feedAdd(f, 1, "a", "Ann", "router", 5000).length, 1, "new round starts fresh");
  console.log("Guess feed tests passed");
}

// Rude guesses: a warning first, then out of the game (and the teacher sees who)
{
  for (let i = 0; i < 3; i++) users.set("R" + i, { uid: "R" + i, nick: "Byte Owl " + (30 + i) });
  let r = await call("T", "/game/create", { mode: "draw", words, settings: { rounds: 5, secs: 60, feed: true } }); const code = r.code;
  for (let i = 0; i < 3; i++) assert.equal((await call("R" + i, "/game/join", { code })).status, 200);
  assert.equal((await call("T", "/game/next", { code })).status, 200);
  let g = null; for (let i = 0; i < 3; i++) { const st = await call("R" + i, "/game/state", { code }); if (!st.amDrawer && !g) g = "R" + i; }
  r = await call(g, "/game/guess", { code, text: "printer" }); assert.equal(r.rude, undefined);
  r = await call(g, "/game/guess", { code, text: "sh1t" }); assert.equal(r.status, 200); assert.equal(r.rude, "warn"); assert.equal(r.right, false);
  let st = await call(g, "/game/state", { code }); assert.equal(st.joined, true, "still in after the warning");
  r = await call(g, "/game/guess", { code, text: "s h i t" }); assert.equal(r.rude, "out");
  st = await call(g, "/game/state", { code }); assert.ok(st.status !== 200 || !st.joined, "out of the game");
  const hs = await call("T", "/game/state", { code }); assert.equal((hs.rudeOut || []).length, 1); assert.equal(hs.players, 2);
  assert.ok((hs.feed || []).every((f) => "look" in f), "feed rows carry the face");
  console.log("Rude guess tests passed");
}
