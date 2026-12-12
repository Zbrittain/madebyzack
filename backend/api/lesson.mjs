// Live lessons (mode "lesson", Zack 2026-12-11): a full lesson (/teach/lessons/<sub>/<n>/) hosted like a game.
// Pupils join with the game code and a nickname (the shared lobby in game.js), then their browser opens the lesson page
// in live mode (assets/livelesson.js). Nothing is saved after the lesson; the teacher can download the marks.
//
// Teacher led (settings.pace "teacher"): pupils' screens show the slide the teacher is on. Pupil pace ("self"): pupils
// move through the slides the teacher has unlocked (up to meta.slide). Either way the teacher's stage timer shows on
// every screen (meta.ends, or meta.left while paused). Model answers stay hidden until the teacher reveals that slide.
// The teacher can switch on help for each pupil: s sentence starters, w word bank, e EAL key words, r read aloud,
// t hide the timer. Pupils earn Gems for activities that mark themselves (shop money only, cashed into Brittcoins at
// the end by the usual game prize, games.mjs prize()).
//
// Routes (games.mjs passes these on when the game's mode is "lesson"):
//   /game/state {code}
//   /game/next {code}                     host: start the lesson (lobby to live)
//   /game/lesson/go {code, slide, st, mins}   host: the slide on the board (and the stage it starts, with its minutes)
//   /game/lesson/time {code, add|sub|pause|play}  host: +1 min, -1 min, pause, play
//   /game/lesson/reveal {code, slide}     host: show the model answers on that slide
//   /game/lesson/help {code, pid, help}   host: help switches for one pupil ("swert" letters)
//   /game/lesson/done {code, slide, right, n, miss}  pupil: finished an activity (marks itself), earns Gems once per slide;
//                                         miss = the items they got wrong (host state.res adds them up per slide, no names)
//   /game/lesson/at {code, slide, stuck}  pupil: where they are, and "I'm stuck"
//   /game/lesson/left {code}              pupil: left full screen or the page (the teacher is told)
//   /game/lesson/ans {code, key, text}    pupil: a written answer ("<slide>.<question>"), saved as they type
//   /game/lesson/answers {code}           host: every pupil's written answers and marks (the marking screen)
//   /game/lesson/mark {code, pid, key, m, c}  host: a mark (0-10) and a short comment for one answer
//   /game/end {code}                      host
const HELP = /^[swert]{0,5}$/, KEY = /^\d{1,2}\.\d{1,2}$/;
export const GEMS_ACT = 10, GEMS_RIGHT = 2;   // per activity: 10 for doing it, 2 more for each one right first time

export function cleanLessonSettings(s) {
  s = s || {};
  const url = String(s.url || "");
  return {
    url: /^\/teach\/lessons\/[\w.]+\/\d+\/$/.test(url) ? url : "/teach/lessons/",
    title: String(s.title || "Lesson").slice(0, 80),
    pace: s.pace === "self" ? "self" : "teacher",
    tier: [1, 2, 3].includes(Number(s.tier)) ? Number(s.tier) : 2,
    full: s.full !== false, timer: s.timer !== false, gems: s.gems !== false,
    slides: Math.max(1, Math.min(80, Math.round(Number(s.slides)) || 20)),
    board: true, theme: "circuit", calm: true,
  };
}

const t2 = (n) => Math.max(0, Math.round(Number(n) || 0));

export async function lessonRoute({ path, body, code, meta, pid, isHost, games, fail }) {
  const now = Date.now(), S = meta.settings;
  const host = () => { if (!isHost) fail(403, "host_only"); };
  const live = () => { if (meta.phase !== "live") fail(409, "not_live"); };
  const me = async () => { const p = await games.getPlayer(code, pid); if (!p) fail(403, "not_joined"); p.lp = p.lp || {}; return p; };

  if (path === "/game/next") {
    host();
    if (meta.phase === "lobby") await games.updateMeta(code, { phase: "live", slide: 0, st: -1, ends: 0, left: 0, paused: true, shown: [], startAt: now }, "lobby", meta.qi);
    return { ok: true };
  }
  if (path === "/game/lesson/go") {
    host(); live();
    const slide = Math.min(S.slides - 1, t2(body.slide)), f = { slide };
    if (body.st != null && Number(body.st) !== meta.st) {   // a new stage starts its countdown
      const secs = Math.min(3600, t2(body.mins) * 60);
      Object.assign(f, { st: t2(body.st), ends: now + secs * 1000, left: secs, paused: false });
    }
    await games.updateMeta(code, f);
    return { ok: true };
  }
  if (path === "/game/lesson/time") {
    host(); live();
    const left = meta.paused ? meta.left : Math.max(0, Math.round((meta.ends - now) / 1000));
    let f;
    if (body.add) f = meta.paused ? { left: left + 60 } : { ends: Math.max(meta.ends, now) + 60000 };
    else if (body.sub) f = meta.paused ? { left: Math.max(0, left - 60) } : { ends: Math.max(now, meta.ends - 60000) };
    else if (body.pause) f = { paused: true, left };
    else f = { paused: false, ends: now + left * 1000 };
    await games.updateMeta(code, f);
    return { ok: true };
  }
  if (path === "/game/lesson/reveal") {
    host(); live();
    const s = t2(body.slide);
    if (!(meta.shown || []).includes(s)) await games.updateMeta(code, { shown: [...(meta.shown || []), s].slice(-80) });
    return { ok: true };
  }
  if (path === "/game/lesson/help") {
    host();
    const help = String(body.help || "");
    if (!HELP.test(help)) fail(400, "bad_help");
    const p = await games.getPlayer(code, String(body.pid || "").slice(0, 12));
    if (!p) fail(404, "no_player");
    p.lp = Object.assign(p.lp || {}, { help });
    await games.putPlayer(p);
    return { ok: true };
  }
  if (path === "/game/lesson/done") {
    live();
    const p = await me(), slide = t2(body.slide), n = Math.min(20, t2(body.n)), right = Math.min(n, t2(body.right));
    p.lp.done = p.lp.done || {};
    if (p.lp.done[slide]) return { ok: true, gems: 0, total: p.lp.gems || 0 };   // Gems once per activity
    const got = S.gems ? GEMS_ACT + GEMS_RIGHT * right : 0;
    // the items this pupil got wrong (short text, up to 8), so the board can show the most missed one; never names
    const miss = (Array.isArray(body.miss) ? body.miss : []).slice(0, 8).map((x) => String(x || "").replace(/\s+/g, " ").trim().slice(0, 40)).filter((x, i, a) => x && a.indexOf(x) === i);
    p.lp.done[slide] = miss.length ? [right, n, miss] : [right, n];
    p.lp.gems = (p.lp.gems || 0) + got;
    p.lp.stuck = false;
    await games.putPlayer(p);
    return { ok: true, gems: got, total: p.lp.gems };
  }
  if (path === "/game/lesson/at") {
    const p = await me();
    p.lp.at = t2(body.slide); p.lp.stuck = !!body.stuck; p.lp.seen = now;
    await games.putPlayer(p);
    return { ok: true };
  }
  if (path === "/game/lesson/left") {
    const p = await me();
    p.lp.left = (p.lp.left || 0) + 1;
    if (S.gems) p.lp.gems = Math.max(0, (p.lp.gems || 0) - 5);   // leaving the lesson costs 5 Gems (never saved Brittcoins)
    await games.putPlayer(p);
    return { ok: true };
  }
  if (path === "/game/lesson/ans") {
    live();
    const key = String(body.key || "");
    if (!KEY.test(key)) fail(400, "bad_key");
    const p = await me();
    p.lp.ans = p.lp.ans || {};
    if (!(key in p.lp.ans) && Object.keys(p.lp.ans).length >= 60) fail(409, "too_many");
    p.lp.ans[key] = String(body.text || "").replace(/\r/g, "").slice(0, 800);
    await games.putPlayer(p);
    return { ok: true };
  }
  if (path === "/game/lesson/answers") {
    host();
    return { pupils: (await games.players(code)).map((p) => ({ pid: p.sk.slice(2), nick: p.nick, look: p.look || null, ans: (p.lp || {}).ans || {}, marks: (p.lp || {}).marks || {} })) };
  }
  if (path === "/game/lesson/mark") {
    host();
    const key = String(body.key || ""), m = Math.round(Number(body.m));
    if (!KEY.test(key) || !(m >= 0 && m <= 10)) fail(400, "bad_mark");
    const p = await games.getPlayer(code, String(body.pid || "").slice(0, 12));
    if (!p) fail(404, "no_player");
    p.lp = p.lp || {}; p.lp.marks = p.lp.marks || {};
    p.lp.marks[key] = [m, String(body.c || "").slice(0, 80)];
    await games.putPlayer(p);
    return { ok: true };
  }
  if (path === "/game/kick") { host(); return { ok: true }; }   // games.mjs has already removed them
  if (path === "/game/end") { host(); await games.updateMeta(code, { phase: "done" }); return { ok: true }; }

  if (path === "/game/state") {
    const players = await games.players(code);
    const kids = players;
    const out = { code: meta.pk.slice(2), mode: "lesson", phase: meta.phase, settings: S, isHost, joined: kids.some((p) => p.sk === "p#" + pid),
                  players: kids.length, now, slide: meta.slide || 0, st: meta.st == null ? -1 : meta.st,
                  ends: meta.ends || 0, left: meta.left || 0, paused: !!meta.paused, shown: meta.shown || [] };
    const mine = kids.find((p) => p.sk === "p#" + pid);
    if (mine) out.me = { nick: mine.nick, look: mine.look || null, help: (mine.lp || {}).help || "", gems: (mine.lp || {}).gems || 0, done: Object.keys((mine.lp || {}).done || {}).map(Number), marks: (mine.lp || {}).marks || {},
      right: Object.values((mine.lp || {}).done || {}).reduce((a, x) => a + x[0], 0), n: Object.values((mine.lp || {}).done || {}).reduce((a, x) => a + x[1], 0) };
    const row = (p) => { const lp = p.lp || {}, d = Object.values(lp.done || {});
      return { pid: p.sk.slice(2), nick: p.nick, look: p.look || null, gold: !!p.gold, at: lp.at || 0, stuck: !!lp.stuck, help: lp.help || "", left: lp.left || 0,
               gems: lp.gems || 0, acts: d.length, wrote: Object.keys(lp.ans || {}).length, marked: Object.values(lp.marks || {}).reduce((a, x) => a + x[0], 0), right: d.reduce((a, x) => a + x[0], 0), n: d.reduce((a, x) => a + x[1], 0), seen: lp.seen || 0 }; };
    if (meta.phase === "lobby" || isHost) out.names = kids.map((p) => ({ pid: p.sk.slice(2), nick: p.nick, look: p.look || null, gold: !!p.gold }));
    if (isHost) {
      out.board = kids.map(row);
      // per slide, for the board (Zack 2026-12-12): how many have done it, right out of total, and the most missed item
      const res = {};
      for (const p of kids) for (const [k, d] of Object.entries((p.lp || {}).done || {})) {
        const r = res[k] = res[k] || { d: 0, r: 0, n: 0, m: {} };
        r.d++; r.r += d[0]; r.n += d[1];
        for (const x of d[2] || []) r.m[x] = (r.m[x] || 0) + 1;
      }
      for (const r of Object.values(res)) { const top = Object.entries(r.m).sort((a, b) => b[1] - a[1])[0]; r.m = top ? top : null; }
      out.res = res;
    }
    // the Brittcoin prize ranks by Gems (podium.mjs SCORE.lesson). No podium in lessons (Zack 2026-12-12, site check 33):
    // only the teacher gets the list (for Download marks); each pupil sees only their own result.
    if (isHost) out.top = kids.map(row).sort((a, b) => b.gems - a.gems).map((r) => ({ pid: r.pid, nick: r.nick, look: r.look, gold: r.gold, gems: r.gems, right: r.right, n: r.n, marked: r.marked }));
    if (meta.phase === "done" && mine) out.rank = 1 + kids.filter((p) => ((p.lp || {}).gems || 0) > ((mine.lp || {}).gems || 0)).length;
    return out;
  }
  fail(404, "not_found");
}
