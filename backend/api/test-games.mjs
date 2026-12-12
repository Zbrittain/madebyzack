// Local test for live quiz games: node backend/api/test-games.mjs  (no AWS needed)
import assert from "node:assert/strict";
process.env.TEACHER_EMAILS = "zack@school.org";
const api = await import("./index.mjs");
const { memoryGames, bossMaxFor } = await import("./games.mjs");

const keys = api.deriveKeys("test-secret");
const users = new Map([["T", { uid: "T", nick: "Logic Owl 11", role: "teacher" }]]);
for (let i = 0; i < 5; i++) users.set("S" + i, { uid: "S" + i, nick: "Pixel Fox " + (20 + i) });
const handler = api.makeHandler({
  keys: async () => keys, fetchJson: async () => ({ keys: [] }),
  db: { get: async (u) => users.get(u) && { ...users.get(u) }, put: async (i) => users.set(i.uid, i), remove: async (u) => users.delete(u) },
  games: memoryGames(),
});
const tok = (u) => api.makeSession(keys, u);
const call = async (who, path, body) => {
  const r = await handler({ requestContext: { http: { method: "POST" } }, rawPath: path, body: JSON.stringify(body || {}), headers: who ? { authorization: "Bearer " + tok(who) } : {} });
  return { status: r.statusCode, ...JSON.parse(r.body) };
};
const Q = (n) => Array.from({ length: n }, (_, i) => ({ q: "Question " + i, a: ["A", "B", "C", "D"], c: i % 4, why: "Because " + i, t: "1.1.1" }));

// Only teachers can host; questions are checked
let r;   // anyone can host now (ANYONE_HOSTS), so no teacher-only check here
r = await call(null, "/game/create", { questions: Q(3) }); assert.equal(r.status, 401);
r = await call("T", "/game/create", { questions: [{ q: "x", a: ["a", "b"], c: 0 }] }); assert.equal(r.status, 400);
r = await call("T", "/game/create", { questions: Q(3), settings: { timer: 0, theme: "space", board: true } });
assert.equal(r.status, 200); assert.match(r.code, /^\d{6}$/);
const code = r.code;

// Students join; bad codes are refused
r = await call("S0", "/game/join", { code: "12" }); assert.equal(r.status, 400);
r = await call("S0", "/game/join", { code: code === "999999" ? "999998" : "999999" }); assert.equal(r.status, 404);
const pids = [];
for (let i = 0; i < 4; i++) { r = await call("S" + i, "/game/join", { code }); assert.equal(r.status, 200); pids.push(r.pid); }
r = await call("S0", "/game/join", { code }); assert.equal(r.status, 200);   // joining twice is fine
let st = await call("S0", "/game/state", { code });
assert.equal(st.phase, "lobby"); assert.equal(st.players, 4); assert.equal(st.names.length, 4); assert.equal(st.settings.theme, "circuit");
assert.ok(!JSON.stringify(st).includes('"S1"'), "no scrambled IDs shown to players");

// Host removes one player, who can't rejoin
const host = await call("T", "/game/state", { code });
const kickPid = pids[3];
r = await call("S0", "/game/kick", { code, pid: kickPid }); assert.equal(r.status, 403);
r = await call("T", "/game/kick", { code, pid: kickPid }); assert.equal(r.status, 200);
r = await call("S3", "/game/join", { code }); assert.equal(r.error, "removed");

// Start: 3 players, 3 questions
r = await call("S0", "/game/next", { code }); assert.equal(r.status, 403);
r = await call("T", "/game/next", { code }); assert.equal(r.status, 200);
st = await call("S0", "/game/state", { code });
assert.equal(st.phase, "question"); assert.equal(st.qi, 0); assert.equal(st.q.c, undefined, "answer hidden during the question");
assert.equal(st.boss.max, bossMaxFor(3, 3)); assert.equal(st.boss.hp, st.boss.max);
// Q0 (right answer 0): S0, S1 right, S2 wrong
await call("S0", "/game/answer", { code, qi: 0, choice: 0 });
await call("S1", "/game/answer", { code, qi: 0, choice: 0 });
await call("S2", "/game/answer", { code, qi: 0, choice: 3 });
r = await call("S0", "/game/answer", { code, qi: 0, choice: 1 }); assert.equal(r.error, "already_answered");
r = await call("S3", "/game/answer", { code, qi: 0, choice: 1 }); assert.equal(r.status, 410);   // removed
r = await call("S0", "/game/answer", { code, qi: 1, choice: 1 }); assert.equal(r.error, "too_late");
st = await call("T", "/game/state", { code }); assert.equal(st.answered, 3); assert.equal(st.boss.hp, st.boss.max, "no damage until shown");
await call("T", "/game/next", { code });   // show answer
st = await call("S2", "/game/state", { code });
assert.equal(st.phase, "reveal"); assert.equal(st.q.c, 0); assert.deepEqual(st.counts, [2, 0, 0, 1]); assert.equal(st.myChoice, 3);
assert.equal(st.boss.zaps, 2); assert.equal(st.heal, 0); assert.equal(st.me.right, 0);
// Q1 (right answer 1): nobody right, so the bug heals
await call("T", "/game/next", { code });
st = await call("S0", "/game/state", { code }); assert.equal(st.qi, 1); assert.equal(st.myChoice, undefined);
await call("S0", "/game/answer", { code, qi: 1, choice: 0 });
await call("S1", "/game/answer", { code, qi: 1, choice: 2 });
await call("T", "/game/next", { code });
st = await call("T", "/game/state", { code }); assert.ok(st.heal >= 1); assert.equal(st.boss.healed, st.heal);
// Q2, then results
await call("T", "/game/next", { code });
for (const s of ["S0", "S1", "S2"]) await call(s, "/game/answer", { code, qi: 2, choice: 2 });
await call("T", "/game/next", { code });
await call("T", "/game/next", { code });
st = await call("T", "/game/state", { code });
assert.equal(st.phase, "done"); assert.equal(st.perQ.length, 3); assert.equal(st.perQ[0].right, 2); assert.equal(st.perQ[1].right, 0);
assert.equal(st.top[0].right, 2);
const s0 = await call("S0", "/game/state", { code });
assert.equal(s0.me.right, 2); assert.equal(s0.review.length, 1); assert.equal(s0.review[0].a, "B"); assert.ok(s0.top.length <= 3); assert.equal(s0.perQ, undefined);
r = await call("S4", "/game/join", { code }); assert.equal(r.error, "game_over");
// Brittcoin prizes: signed-in players get them once, by place (Bug Hunt not beaten here)
{
  const xp0 = users.get("S0").xp || 0;
  assert.ok(s0.prize && s0.prize.coins > 0 && s0.prize.place >= 1 && s0.prize.of === 3, JSON.stringify(s0.prize));
  assert.equal((users.get("S0").xp || 0), xp0);   // already paid by the first done state
  const again = await call("S0", "/game/state", { code }); assert.deepEqual(again.prize, s0.prize);
  assert.equal(users.get("S0").xp || 0, xp0);      // not paid twice
  assert.ok(users.get("S0").log.some((l) => l[1] === "prize:bughunt"));
  assert.equal(st.prize, undefined);               // the host gets nothing
  console.log("Game prize tests passed");
}

// Calm mode: no timer, no leaderboard for students, calm theme
r = await call("T", "/game/create", { questions: Q(2), settings: { calm: true, timer: 30, board: true } });
st = await call("T", "/game/state", { code: r.code });
assert.deepEqual([st.settings.timer, st.settings.board, st.settings.theme], [0, false, "calm"]);

// Timer: answers after time (plus grace) are refused
r = await call("T", "/game/create", { questions: Q(2), settings: { timer: 20 } });
const c2 = r.code;
await call("S0", "/game/join", { code: c2 }); await call("T", "/game/next", { code: c2 });
const realNow = Date.now; Date.now = () => realNow() + 39000;   // 20 s timer + 16 s slides and countdown + grace
r = await call("S0", "/game/answer", { code: c2, qi: 0, choice: 0 }); assert.equal(r.error, "too_late");
Date.now = realNow;

// Winning early ends the game: one player, enough right answers
r = await call("T", "/game/create", { questions: Q(40) });
const c3 = r.code;
await call("S0", "/game/join", { code: c3 }); await call("T", "/game/next", { code: c3 });
let rounds = 0;
for (;;) {
  st = await call("T", "/game/state", { code: c3 });
  if (st.phase === "done") break;
  if (st.phase === "question") await call("S0", "/game/answer", { code: c3, qi: st.qi, choice: st.qi % 4 });
  await call("T", "/game/next", { code: c3 }); rounds++;
}
assert.equal(st.win, true); assert.ok(st.perQ.filter((q) => q.answered).length < 40, "stopped once the bug was beaten");

// End early from a question
r = await call("T", "/game/create", { questions: Q(5) });
await call("S0", "/game/join", { code: r.code }); await call("T", "/game/next", { code: r.code });
await call("T", "/game/end", { code: r.code });
st = await call("S0", "/game/state", { code: r.code }); assert.equal(st.phase, "done"); assert.equal(st.win, false);
console.log("All game API tests passed");
// The bug never goes above full health
{
  const r1 = await call("T", "/game/create", { questions: Q(4) });
  await call("S0", "/game/join", { code: r1.code }); await call("T", "/game/next", { code: r1.code });
  for (let i = 0; i < 3; i++) {
    await call("S0", "/game/answer", { code: r1.code, qi: i, choice: (i + 1) % 4 });   // always wrong
    await call("T", "/game/next", { code: r1.code });
    const v = await call("T", "/game/state", { code: r1.code });
    assert.equal(v.boss.hp, v.boss.max); assert.equal(v.heal, 0);
    await call("T", "/game/next", { code: r1.code });
  }
  console.log("Health stays at most full: ok");
}
// Students at their own pace
{
  const { selfQi } = await import("./games.mjs");
  const r1 = await call("T", "/game/create", { questions: Q(6), settings: { pace: "self", minutes: 5, timer: 30 } });
  const c = r1.code;
  let v = await call("T", "/game/state", { code: c });
  assert.deepEqual([v.settings.pace, v.settings.minutes, v.settings.timer], ["self", 5, 0]);
  await call("S0", "/game/join", { code: c }); await call("S1", "/game/join", { code: c });
  r = await call("S0", "/game/answer", { code: c, n: 0, choice: 0 }); assert.equal(r.error, "too_late");   // not started
  await call("T", "/game/next", { code: c });
  v = await call("S0", "/game/state", { code: c });
  assert.equal(v.phase, "live"); assert.equal(v.n, 0); assert.ok(v.q && v.q.c === undefined); assert.ok(v.endsAt > Date.now());
  // Answer 4 in a row correctly (each player gets their own question order)
  for (let n = 0; n < 4; n++) {
    const st2 = await call("S0", "/game/state", { code: c });
    const qi = Q(6).findIndex((q) => q.q === st2.q.q);
    r = await call("S0", "/game/answer", { code: c, n, choice: qi % 4 });
    assert.equal(r.right, true); assert.equal(r.c, qi % 4);
  }
  r = await call("S0", "/game/answer", { code: c, n: 1, choice: 0 }); assert.equal(r.error, "already_answered");
  const s1q = await call("S1", "/game/state", { code: c });
  const s1qi = Q(6).findIndex((q) => q.q === s1q.q.q);
  r = await call("S1", "/game/answer", { code: c, n: 0, choice: (s1qi + 1) % 4 });   // always wrong
  v = await call("T", "/game/state", { code: c });
  assert.equal(v.answered, 5); assert.equal(v.boss.zaps, 5); assert.equal(v.top[0].zaps, 5);   // 1+1+2+1
  v = await call("S1", "/game/state", { code: c }); assert.equal(v.top, undefined, "students don't see others while playing");
  // Time runs out: the game ends by itself
  const realNow = Date.now; Date.now = () => realNow() + 6 * 60000;
  r = await call("S0", "/game/answer", { code: c, n: 4, choice: 0 }); assert.equal(r.error, "too_late");
  v = await call("S0", "/game/state", { code: c }); assert.equal(v.phase, "done"); assert.equal(v.me.zaps, 5);
  Date.now = realNow;
  v = await call("T", "/game/state", { code: c }); assert.equal(v.phase, "done"); assert.ok(v.perQ.some((q) => q.answered));
  const s1 = await call("S1", "/game/state", { code: c }); assert.equal(s1.review.length <= 1, true);
  // The podium: the same boards for everyone, each pupil gets their own places, the teacher gets none
  assert.equal(v.podium.boards[0].k, "points"); assert.equal(v.podium.boards[0].rows[0].v, 5); assert.equal(v.podium.mine, null);
  assert.equal(s1.podium.mine.points, 2); assert.equal(s1.endShow, "podium"); assert.equal(v.endShow, undefined);
  assert.ok(s1.podium.boards.some((b) => b.k === "right"));
  console.log("Own pace games: ok");
}

// Guests: anyone can get a guest token, join and answer, but only teachers host (ANYONE_HOSTS false)
{
  const g = await handler({ requestContext: { http: { method: "POST" } }, rawPath: "/game/guest", body: "{}", headers: {} });
  const gj = JSON.parse(g.body); assert.equal(g.statusCode, 200); assert.ok(gj.token && gj.nick);
  const gcall = async (path, body) => { const r = await handler({ requestContext: { http: { method: "POST" } }, rawPath: path, body: JSON.stringify(body || {}), headers: { authorization: "Bearer " + gj.token } }); return { status: r.statusCode, ...JSON.parse(r.body) }; };
  { const r = await gcall("/game/create", { questions: Q(3) }); assert.equal(r.status, 403, "guests can't host"); assert.equal(r.error, "teacher_only"); }
  const made = await call("T", "/game/create", { questions: Q(3), settings: { pace: "self", minutes: 3 } });
  assert.equal((await gcall("/game/join", { code: made.code })).status, 200);
  const gs = await call("T", "/game/state", { code: made.code }); assert.equal(gs.names.length, 1); assert.ok(gs.names[0].nick);
  const me = await handler({ requestContext: { http: { method: "GET" } }, rawPath: "/me", headers: { authorization: "Bearer " + gj.token } });
  assert.equal(me.statusCode, 401, "a guest token isn't a sign-in");
  // Guests pick robots, signed-in pupils pick people (2026-12-12)
  { const lob = await call("T", "/game/create", { questions: Q(3) });
    const gn = await gcall("/game/names", { code: lob.code }); assert.equal(gn.kind, "robots");
    const first = gn.crew.findIndex((c) => c.bot); assert.equal(first, 81); assert.equal(gn.crew.length - first, 36);
    assert.equal((await call("T", "/game/names", { code: lob.code })).kind, "people");
    await gcall("/game/join", { code: lob.code });
    assert.equal((await gcall("/game/pick", { code: lob.code, c: 3 })).error, "wrong_kind");
    assert.equal((await gcall("/game/pick", { code: lob.code, c: first + 2 })).status, 200);
    users.set("RB", { uid: "RB", nick: "Acct RB" }); await call("RB", "/game/join", { code: lob.code });
    assert.equal((await call("RB", "/game/pick", { code: lob.code, c: first + 5 })).error, "wrong_kind");
    const g2 = await handler({ requestContext: { http: { method: "POST" } }, rawPath: "/game/guest", body: "{}", headers: {} });
    const t2 = JSON.parse(g2.body).token;
    await handler({ requestContext: { http: { method: "POST" } }, rawPath: "/game/join", body: JSON.stringify({ code: lob.code }), headers: { authorization: "Bearer " + t2 } });
    await call("T", "/game/next", { code: lob.code });
    const ls = await call("T", "/game/state", { code: lob.code });
    const kinds = ls.names.map((n) => !!(n.look && n.look.bot)).sort(); assert.deepEqual(kinds, [false, true, true], "unpicked guest got a robot, pupil a person"); }
  await call("T", "/game/end", { code: made.code });
  assert.deepEqual((await gcall("/game/state", { code: made.code })).prize, { guest: true });   // guests: no Brittcoins
  console.log("Guest play tests passed");
}

// Names and characters: random names; one of each character per game; the pick timer; late joiners and starting fill the gaps
{
  const users2 = ["N1", "N2", "N3", "N4"]; users2.forEach((u) => users.set(u, { uid: u, nick: "Acct " + u }));
  const g = await call("T", "/game/create", { questions: Q(3), pickSecs: 45 });
  const nm = await call("N1", "/game/names", { code: g.code });
  assert.ok(nm.crew.length >= 60, "60 characters to pick from");
  assert.equal(new Set(nm.crew.map((c) => JSON.stringify(c))).size, nm.crew.length, "every character is different");
  let s = await call("T", "/game/state", { code: g.code });
  assert.equal(s.crew.ends, 0, "the pick timer waits for the first pupil"); assert.equal(s.crew.secs, 45);
  const j1 = await call("N1", "/game/join", { code: g.code, name: [0, 1], typed: "Sam" });
  assert.equal(j1.status, 200);
  await call("N2", "/game/join", { code: g.code }); await call("N3", "/game/join", { code: g.code });
  s = await call("T", "/game/state", { code: g.code });
  const nicks = s.names.map((n) => n.nick);
  assert.equal(new Set(nicks).size, 3, "names are all different"); assert.ok(nicks.every((n) => /^[A-Z][a-z]+ [A-Z][a-z]+$/.test(n)), "random two-word names");
  assert.ok(!nicks.includes("Sam") && !nicks.includes("Acct N1"), "typed and account names aren't used");
  assert.ok(s.crew.ends > Date.now() + 40000 && s.crew.ends <= Date.now() + 45000, "timer started at the first join");
  assert.equal(s.crew.unpicked, 3); assert.ok(s.names.every((n) => !n.look));
  // Picking: one of each
  assert.equal((await call("N1", "/game/pick", { code: g.code, c: 5 })).status, 200);
  assert.equal((await call("N2", "/game/pick", { code: g.code, c: 5 })).error, "taken");
  assert.equal((await call("N2", "/game/pick", { code: g.code, c: 999 })).error, "bad_pick");
  assert.equal((await call("N2", "/game/pick", { code: g.code, c: 6 })).status, 200);
  let n2 = await call("N2", "/game/state", { code: g.code });
  assert.equal(n2.crew.mine, 6); assert.deepEqual(n2.crew.taken.sort(), [5, 6]); assert.deepEqual(n2.me.look, nm.crew[6]);
  // Changing your mind frees the old one
  assert.equal((await call("N2", "/game/pick", { code: g.code, c: 7 })).status, 200);
  assert.equal((await call("N3", "/game/pick", { code: g.code, c: 6 })).status, 200, "the old one is free again");
  assert.equal((await call("N1", "/game/pick", { code: g.code, c: 6 })).error, "taken");
  // Teacher adds time; only the teacher can
  const before = (await call("T", "/game/state", { code: g.code })).crew.ends;
  assert.equal((await call("N1", "/game/picktime", { code: g.code, add: 30 })).status, 403);
  await call("T", "/game/picktime", { code: g.code, add: 30 });
  assert.equal((await call("T", "/game/state", { code: g.code })).crew.ends, before + 30000);
  // Removing a player frees their character
  await call("N4", "/game/join", { code: g.code });
  const p4 = (await call("N4", "/game/state", { code: g.code }));
  await call("N4", "/game/pick", { code: g.code, c: 9 });
  s = await call("T", "/game/state", { code: g.code });
  await call("T", "/game/kick", { code: g.code, pid: s.names.find((n) => n.nick === p4.me.nick).pid });
  assert.ok(!(await call("T", "/game/state", { code: g.code })).crew.taken.includes(9));
  // Starting gives anyone without a character a free one (here everyone has one, so add someone who hasn't)
  users.set("N5", { uid: "N5", nick: "Acct N5" }); await call("N5", "/game/join", { code: g.code });
  await call("T", "/game/next", { code: g.code });
  s = await call("T", "/game/state", { code: g.code });
  assert.equal(s.phase, "question"); assert.equal(s.crew, undefined, "no pick info once playing");
  assert.ok(s.names.every((n) => n.look && typeof n.look === "object"), "everyone has a character when the game starts");
  const looks = s.names.map((n) => JSON.stringify(n.look)); assert.equal(new Set(looks).size, looks.length, "all different");
  assert.equal((await call("N1", "/game/pick", { code: g.code, c: 20 })).error, "too_late");
  // Joining late: a random free character straight away
  users.set("N6", { uid: "N6", nick: "Acct N6" });
  await call("N6", "/game/join", { code: g.code });
  const late = await call("N6", "/game/state", { code: g.code });
  assert.ok(late.me.look && !looks.includes(JSON.stringify(late.me.look)), "late joiner gets a free character");
  // No timer: off when the teacher says so
  const g2 = await call("T", "/game/create", { questions: Q(3), pickSecs: 0 });
  await call("N1", "/game/join", { code: g2.code });
  assert.equal((await call("T", "/game/state", { code: g2.code })).crew.ends, 0);
  console.log("names and characters ok");
}

// The live database could hand back an OLD copy of a player just after it changed (now fixed with ConsistentRead).
// As a second guard, picks let go of old characters using the claims, not the player's copy: pretend the
// player's character is always one write behind and check picks still come out right.
{
  const base = memoryGames(), before = new Map();
  const stale = { ...base,
    putPlayer: async (item) => { const k = item.pk + "|" + item.sk; before.set(k, structuredClone((await base.getPlayer(item.pk.slice(2), item.sk.slice(2))) || null)); return base.putPlayer(item); },
    // The player is there (live reads are now ConsistentRead) but their character is the one from before
    getPlayer: async (code, pid) => { const now = await base.getPlayer(code, pid), old = before.get("g#" + code + "|p#" + pid);
      return now && old ? { ...structuredClone(now), crew: old.crew, look: old.look } : now && structuredClone(now); },
  };
  const h2 = api.makeHandler({ keys: async () => keys, fetchJson: async () => ({ keys: [] }),
    db: { get: async (u) => users.get(u) && { ...users.get(u) }, put: async (i) => users.set(i.uid, i), remove: async (u) => users.delete(u) }, games: stale });
  const c2 = async (who, path, body) => { const r = await h2({ requestContext: { http: { method: "POST" } }, rawPath: path, body: JSON.stringify(body || {}), headers: { authorization: "Bearer " + tok(who) } }); return { status: r.statusCode, ...JSON.parse(r.body) }; };
  const g = await c2("T", "/game/create", { questions: Q(3) });
  await c2("S0", "/game/join", { code: g.code }); await c2("S1", "/game/join", { code: g.code });
  for (const c of [3, 4, 5, 6]) assert.equal((await c2("S0", "/game/pick", { code: g.code, c })).status, 200);   // quick swaps
  let st = await c2("S1", "/game/state", { code: g.code });
  assert.deepEqual(st.crew.taken, [6], "old picks are all let go, even with stale reads");
  for (const c of [3, 4, 5]) assert.equal((await c2("S1", "/game/pick", { code: g.code, c })).status, 200, "a let-go character can be picked");
  st = await c2("S0", "/game/state", { code: g.code });
  assert.equal(st.crew.mine, 6); assert.deepEqual(st.crew.taken.sort(), [5, 6]);
  await c2("T", "/game/next", { code: g.code });
  const hs = await c2("T", "/game/state", { code: g.code });
  const looks = hs.names.map((n) => JSON.stringify(n.look));
  assert.equal(new Set(looks).size, 2, "nobody shares a character");
  console.log("character picks with stale reads ok");
}

// Typed names (teacher switch): checked on the server; a removed name can't come back; removed twice = out
{
  const g = await call("T", "/game/create", { questions: Q(3), names: "typed" });
  let n = await call("S0", "/game/names", { code: g.code }); assert.equal(n.typed, true);
  r = await call("S0", "/game/join", { code: g.code }); assert.equal(r.error, "name_short");
  r = await call("S0", "/game/join", { code: g.code, name: "f u c k" }); assert.equal(r.error, "name_rude");
  r = await call("S0", "/game/join", { code: g.code, name: "Sh1t" }); assert.equal(r.error, "name_letters");
  r = await call("S0", "/game/join", { code: g.code, name: "  amy  b " }); assert.equal(r.status, 200);
  r = await call("S1", "/game/join", { code: g.code, name: "Aaamy-B" }); assert.equal(r.error, "name_taken");
  r = await call("S1", "/game/join", { code: g.code, random: true }); assert.equal(r.status, 200);
  let st = await call("T", "/game/state", { code: g.code });
  assert.ok(st.names.some((x) => x.nick === "Amy B"));
  const amy = st.names.find((x) => x.nick === "Amy B").pid;
  await call("T", "/game/kick", { code: g.code, pid: amy });
  r = await call("S0", "/game/state", { code: g.code }); assert.equal(r.status, 410); assert.equal(r.error, "removed_rename");
  r = await call("S0", "/game/join", { code: g.code, name: "Amy B" }); assert.equal(r.error, "name_blocked");
  r = await call("S2", "/game/join", { code: g.code, name: "amyyy b" }); assert.equal(r.error, "name_blocked", "look-alike of a removed name");
  r = await call("S0", "/game/join", { code: g.code, name: "Amy Brown" }); assert.equal(r.status, 200);
  st = await call("S0", "/game/state", { code: g.code }); assert.equal(st.status, 200); assert.equal(st.me.nick, "Amy Brown");
  await call("T", "/game/kick", { code: g.code, pid: amy });
  r = await call("S0", "/game/state", { code: g.code }); assert.equal(r.error, "removed");
  r = await call("S0", "/game/join", { code: g.code, name: "Amy Green" }); assert.equal(r.error, "removed");
  // Without the switch, names are random and anything typed is ignored
  const g2 = await call("T", "/game/create", { questions: Q(3) });
  n = await call("S0", "/game/names", { code: g2.code }); assert.equal(n.typed, false);
  r = await call("S0", "/game/join", { code: g2.code, name: "Amy" }); assert.equal(r.status, 200);
  st = await call("S0", "/game/state", { code: g2.code }); assert.notEqual(st.me.nick, "Amy");
  console.log("typed names ok");
}

// Stop looking up answers: the teacher's switches reach pupils, not the board; odd values are tidied
{
  const g = await call("T", "/game/create", { mode: "tycoon", questions: Q(3), guard: { pen: 10, blur: false, hover: true, copy: true, zero: true, qsecs: 20, full: true } });
  await call("S0", "/game/join", { code: g.code });
  let st = await call("S0", "/game/state", { code: g.code });
  assert.deepEqual(st.guard, { pen: 10, blur: false, hover: true, copy: true, zero: true, qsecs: 20, full: true, kick: 0 });
  st = await call("T", "/game/state", { code: g.code }); assert.equal(st.guard, undefined, "never on the board");
  const g2 = await call("T", "/game/create", { questions: Q(3), guard: { pen: 999, qsecs: 2 } });
  await call("S0", "/game/join", { code: g2.code });
  st = await call("S0", "/game/state", { code: g2.code }); assert.deepEqual(st.guard, { pen: 5, blur: true, hover: false, copy: true, zero: false, qsecs: 0, full: false, kick: 0 });
  // Remove after leaving the game 3 times
  const g3 = await call("T", "/game/create", { mode: "tycoon", questions: Q(3), guard: { kick: 3 } });
  await call("S1", "/game/join", { code: g3.code });
  let r = await call("S1", "/game/strike", { code: g3.code }); assert.equal(r.out, undefined, "lobby never removes");
  await call("T", "/game/next", { code: g3.code });
  r = await call("S1", "/game/strike", { code: g3.code }); assert.equal(r.strikes, 2); assert.equal(r.out, undefined);
  r = await call("S1", "/game/strike", { code: g3.code }); assert.equal(r.out, true);
  r = await call("S1", "/game/state", { code: g3.code }); assert.equal(r.status, 410);
  r = await call("S1", "/game/join", { code: g3.code }); assert.notEqual(r.status, 200, "out for good");
  const g4 = await call("T", "/game/create", { mode: "geo", places: [], guard: { kick: 99, full: true } });
  if (g4.code) { await call("S2", "/game/join", { code: g4.code }); st = await call("S2", "/game/state", { code: g4.code }); assert.equal(st.guard.kick, 0); }
  console.log("look-up guard ok");
}

// Leaving the lobby (closing the tab) takes a pupil off the list; once the game runs it does nothing
{
  const g = await call("T", "/game/create", { questions: Q(3) });
  await call("S0", "/game/join", { code: g.code }); await call("S1", "/game/join", { code: g.code });
  let s = await call("T", "/game/state", { code: g.code }); assert.equal(s.players, 2);
  const r1 = await call("S1", "/game/leave", { code: g.code }); assert.equal(r1.left, true);
  s = await call("T", "/game/state", { code: g.code }); assert.equal(s.players, 1);
  r = await call("S1", "/game/join", { code: g.code }); assert.equal(r.status, 200, "can come back");
  await call("T", "/game/next", { code: g.code });
  const r2 = await call("S1", "/game/leave", { code: g.code }); assert.ok(!r2.left);
  console.log("lobby leave ok");
}
