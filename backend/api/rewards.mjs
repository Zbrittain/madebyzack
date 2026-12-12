// XP, characters and badges. Everything sits on the student's own record
// (scrambled ID + nickname), so it adds no personal data.
//
// The rules (what is free, prices, badges, XP amounts) live in catalog.json,
// which the website also uses to draw the character creator.
import fs from "node:fs";

export const CAT = JSON.parse(fs.readFileSync(new URL("./catalog.json", import.meta.url), "utf8"));
const ALL_PAGES = new Set(Object.values(CAT.topics).flat());
const BADGE = new Map(CAT.badges.map((b) => [b.id, b]));
export const TEACHER_BADGES = CAT.badges.filter((b) => b.rule[0] === "teacher").map((b) => b.id);
export const GIFT_XP = 25;

export class RewardProblem extends Error { constructor(status, code) { super(code); this.status = status; this.code = code; } }

// Days are counted in UK time, so a streak follows the school day.
export const ukDay = (ms = Date.now()) => new Date(ms).toLocaleDateString("en-CA", { timeZone: "Europe/London" });
const dayNum = (d) => Math.round(Date.parse(d + "T12:00:00Z") / 864e5);

const arr = (v) => (Array.isArray(v) ? v : []);
function itemDef(key, id) { return (CAT.items[key] || []).find((x) => x[0] === id); }

export function owns(rec, key, id) {
  const it = itemDef(key, id);
  if (!it) return false;
  const [, , price, badge] = it;
  if (badge === "staff") return rec.role === "teacher";
  if (badge && rec.badges && rec.badges[badge]) return true;
  if (!price && !badge) return true;
  return arr(rec.owned).includes(key + ":" + id);
}

// A new day of learning: keeps the streak going (or starts it again).
export function touchDay(rec, ms = Date.now()) {
  const d = ukDay(ms);
  if (rec.day === d) return 0;
  if (rec.day) {
    const gap = dayNum(d) - dayNum(rec.day);
    if (gap === 1) rec.streak = (rec.streak || 0) + 1;
    else { rec.streak = 1; if (gap >= 7) rec.reboot = 1; }
  } else rec.streak = 1;
  rec.day = d;
  // XP for coming back each day, plus a bonus every third day in a row
  return credit(rec, "daily", CAT.xp.daily || 0, ms) + (rec.streak % 3 === 0 ? credit(rec, "streak", CAT.xp.streak3 || 0, ms) : 0);
}

// ---- The Brittcoin log (docs/brittcoins.md) ---------------------------------
// Every Brittcoin given out goes through credit() and every one spent through buy(). Each record keeps
// running totals by source (earned, spentOn) and its last LOG_KEEP entries (log: [unix seconds, source, amount, ref]).
// Teachers can see everything added up at /coins/ (coinSummary below), to keep prices and rewards balanced.
export const LOG_KEEP = 40;
const SOURCE_RE = /^[a-z]{2,10}(:[a-z0-9]{1,12})?$/;
function logLine(rec, ms, source, n, ref) {
  const line = [Math.floor(ms / 1000), source, n];
  if (ref) line.push(String(ref).slice(0, 24));
  rec.log = arr(rec.log).concat([line]).slice(-LOG_KEEP);
}
export function credit(rec, source, n, ms = Date.now(), ref) {
  n = Math.floor(n);
  if (!(n > 0)) return 0;
  rec.xp = (rec.xp || 0) + n;
  if (rec.role === "teacher") return n;   // teachers have near-unlimited Brittcoins: keep them out of the log
  rec.earned = rec.earned && typeof rec.earned === "object" ? rec.earned : {};
  rec.earned[source] = (rec.earned[source] || 0) + n;
  logLine(rec, ms, source, n, ref);
  return n;
}

// Teachers get near-unlimited XP so they can try everything. Their spendable
// XP is topped back up to TEACHER_XP whenever it drops below half.
export const TEACHER_XP = 999999;
export function teacherTopUp(rec) {
  if (rec.role !== "teacher") return;
  if ((rec.xp || 0) - (rec.spent || 0) < TEACHER_XP / 2) rec.xp = (rec.spent || 0) + TEACHER_XP;
}

function daily(rec, ms) {
  const d = ukDay(ms);
  if (!rec.daily || rec.daily.d !== d) rec.daily = { d, exam: 0, game: 0, prize: 0 };
  return rec.daily;
}

// Something the student did on the site. Returns the XP it earned.
export function award(rec, body, ms = Date.now()) {
  const X = CAT.xp;
  const add = (n) => credit(rec, body.kind, n, ms, body.ref);
  switch (body.kind) {
    case "page": {
      const code = String(body.ref || "");
      if (!ALL_PAGES.has(code)) throw new RewardProblem(400, "bad_request");
      rec.pages = arr(rec.pages);
      if (rec.pages.includes(code)) return 0;
      rec.pages.push(code);
      return add(X.page);
    }
    case "exam": {
      const ref = String(body.ref || "");
      if (!/^[\w.#-]{1,40}$/.test(ref)) throw new RewardProblem(400, "bad_request");
      rec.exams = arr(rec.exams);
      if (rec.exams.includes(ref) || rec.exams.length >= 1000) return 0;
      rec.exams.push(ref);
      const dl = daily(rec, ms), n = Math.max(0, Math.min(X.exam, X.examDay - dl.exam));
      dl.exam += n;
      return add(n);
    }
    case "game": {   // the browser says a game finished: counts for badges only (the Brittcoins come from gamePrize)
      const right = Math.max(0, Math.min(60, Math.floor(Number(body.right) || 0)));
      const total = Math.max(0, Math.min(60, Math.floor(Number(body.total) || 0)));
      if (total < 3) return 0;   // too short a game to count
      rec.games = (rec.games || 0) + 1;
      if (right === total && total >= 5) rec.perfect = 1;
      if (body.win === true && body.practice !== true) rec.teamwin = 1;
      if (rec.games > 1 && right > (rec.bestScore || 0)) rec.bestBeat = 1;
      rec.bestScore = Math.max(rec.bestScore || 0, right);
      return 0;
    }
    case "code": {   // Code Bot: Brittcoins for each new star on a level (assets/codebot.js)
      const ref = String(body.ref || ""), stars = Math.floor(Number(body.stars) || 0);
      if (!LEVEL_RE.test(ref) || stars < 1 || stars > 3) throw new RewardProblem(400, "bad_request");
      rec.code = rec.code && typeof rec.code === "object" ? rec.code : {};
      const old = rec.code[ref] || 0;
      if (stars <= old || (Object.keys(rec.code).filter((k) => LEVEL_RE.test(k)).length >= 500 && !old)) return 0;
      rec.code[ref] = stars;
      const dl = daily(rec, ms), n = Math.max(0, Math.min((stars - old) * (X.codeStar || 0), (X.codeDay || 0) - (dl.code || 0)));
      dl.code = (dl.code || 0) + n;
      return add(n);
    }
    case "secret": {
      const k = String(body.ref || "");
      if (!CAT.badges.some((b) => b.rule[0] === "secret" && b.rule[1] === k)) throw new RewardProblem(400, "bad_request");
      rec.secrets = arr(rec.secrets);
      if (!rec.secrets.includes(k)) rec.secrets.push(k);
      return 0;
    }
  }
  throw new RewardProblem(400, "bad_request");
}

function ruleMet(rec, [type, n]) {
  switch (type) {
    case "xp": return (rec.xp || 0) >= n;
    case "streak": return (rec.streak || 0) >= n;
    case "reboot": return !!rec.reboot;
    case "signin": return true;
    case "saved": return !!rec.saved;
    case "pages": return arr(rec.pages).length >= n;
    case "exams": return arr(rec.exams).length >= n;
    case "topic": return (CAT.topics[n] || [null]).every((c) => arr(rec.pages).includes(c));
    case "games": return (rec.games || 0) >= n;
    case "perfect": return !!rec.perfect;
    case "teamwin": return !!rec.teamwin;
    case "best": return !!rec.bestBeat;
    case "secret": return arr(rec.secrets).includes(n);
    default: return false;   // teacher badges are given, not earned
  }
}

// Adds any badges the student has now earned. Returns the new ones.
export function checkBadges(rec, ms = Date.now()) {
  rec.badges = rec.badges || {};
  const fresh = [];
  for (const b of CAT.badges) {
    if (!rec.badges[b.id] && ruleMet(rec, b.rule)) { rec.badges[b.id] = Math.floor(ms / 1000); fresh.push(b.id); }
  }
  return fresh;
}

// Look version 2 (the stage 3 maker, 2026-12-12). Every choice here is free for everyone, including the
// inclusive ones (head coverings, hearing tech, wheelchair...). Keep in step with V2 in assets/avatar.js.
export const LOOK2 = {
  counts: { s: 11, hc: 8, ec: 6, cc: 8, tc: 12, lc: 6, fc: 5 },
  one: {
    hair: ["afro", "puffs", "braids", "locs", "cornrows", "bantu", "twists", "fade", "curly", "sidepart", "long", "bob", "pony", "bun", "short", "bald"],
    eyes: ["round", "almond", "mono", "big", "hooded", "sleepy", "lashes"], brow: ["soft", "thin", "thick", "straight", "arched"],
    nose: ["none", "dot", "curve", "wide"], mouth: ["smile", "small", "grin", "open", "flat", "braces"],
    legs: ["trousers", "jeans", "joggers", "shorts", "skirt", "longskirt"], feet: ["trainers", "school", "boots", "flats", "hightops", "wellies"],
    cover: ["", "hijab", "longhijab", "headwrap", "turban", "patka", "kufi", "kippah"], glasses: ["", "glasses", "thick", "square", "patch"],
    ears: ["", "hearing", "cochlear", "defenders"], move: ["", "wheelchair", "crutches", "cane"],
  },
  many: { marks: ["freckles", "vitiligo", "spot", "rosy"], health: ["cgm", "sunflower", "prosthetic"] },
  tops: ["tee", "hoodie", "jumper", "polo", "shirttie", "blouse", "cardigan", "dress", "abaya"],
  teacherTops: ["suit", "blazer", "smartdress"],
};
function cleanLook2(rec, look) {
  const out = { v: 2 }, bad = () => { throw new RewardProblem(400, "bad_request"); };
  for (const [k, n] of Object.entries(LOOK2.counts)) {
    const v = look[k] === undefined ? 0 : look[k];
    if (!Number.isInteger(v) || v < 0 || v >= n) bad();
    out[k] = v;
  }
  for (const [k, list] of Object.entries(LOOK2.one)) {
    const v = look[k] === undefined ? list[0] : look[k];
    if (!list.includes(v)) bad();
    out[k] = v;
  }
  for (const [k, list] of Object.entries(LOOK2.many)) {
    if (look[k] !== undefined && !Array.isArray(look[k])) bad();
    out[k] = arr(look[k]).filter((x, i, a) => list.includes(x) && a.indexOf(x) === i);
  }
  // Tops: a free style, a teacher outfit (teachers only), or "x:<id>" for a shop or badge top you own
  const top = look.top === undefined ? "tee" : look.top;
  if (typeof top !== "string") bad();
  if (top.startsWith("x:")) {
    const id = top.slice(2);
    if (!itemDef("top", id)) bad();
    if (!owns(rec, "top", id)) throw new RewardProblem(403, "not_owned");
  } else if (LOOK2.teacherTops.includes(top)) {
    if (rec.role !== "teacher") throw new RewardProblem(403, "not_owned");
  } else if (!LOOK2.tops.includes(top)) bad();
  out.top = top;
  // Hats and gadgets from the shop (or badges): must be owned. Head coverings are under "cover" instead.
  for (const key of ["hat", "gadget"]) {
    const v = look[key] === undefined ? "none" : look[key];
    if (typeof v !== "string" || !itemDef(key, v) || (key === "hat" && v.startsWith("hijab"))) bad();
    if (!owns(rec, key, v)) throw new RewardProblem(403, "not_owned");
    out[key] = v;
  }
  return out;
}

// Checks a whole character: every part must exist and be owned.
export function cleanLook(rec, look) {
  if (!look || typeof look !== "object") throw new RewardProblem(400, "bad_request");
  if (look.v === 2) return cleanLook2(rec, look);
  const out = {};
  if (look.hair === "hijab") { look = { ...look, hair: "short", hat: "hijab" }; }   // older looks: the hijab moved from hair to head coverings
  for (const key of Object.keys(CAT.items)) {
    const v = look[key] === undefined ? CAT.start[key] : look[key];
    if (typeof v !== "string" || !itemDef(key, v)) throw new RewardProblem(400, "bad_request");
    if (!owns(rec, key, v)) throw new RewardProblem(403, "not_owned");
    out[key] = v;
  }
  for (const [key, n] of Object.entries(CAT.colours)) {
    const v = look[key] === undefined ? CAT.start[key] : look[key];
    if (!Number.isInteger(v) || v < 0 || v >= n) throw new RewardProblem(400, "bad_request");
    out[key] = v;
  }
  out.feat = arr(look.feat).filter((f, i, a) => CAT.feats.includes(f) && a.indexOf(f) === i);
  return out;
}

export function buy(rec, key, id) {
  const it = itemDef(key, id);
  if (!it || !it[2]) throw new RewardProblem(400, "bad_request");
  if (owns(rec, key, id)) return;
  const left = (rec.xp || 0) - (rec.spent || 0);
  if (left < it[2]) throw new RewardProblem(403, "not_enough_xp");
  rec.owned = arr(rec.owned).concat(key + ":" + id);
  rec.spent = (rec.spent || 0) + it[2];
  if (rec.role !== "teacher") {
    rec.spentOn = rec.spentOn && typeof rec.spentOn === "object" ? rec.spentOn : {};
    rec.spentOn[key] = (rec.spentOn[key] || 0) + it[2];
    logLine(rec, Date.now(), "buy:" + key, -it[2], id);
  }
}

// ---- Prizes for finishing a live game (games.mjs gives them out) -------------
// 1st place gets prizeTop, last gets prizeLow, everyone in between is spread evenly (rounded to 5).
// In team games (and when the class beats the bug in Bug Hunt) every winner gets prizeTop.
// A game on your own (1 player) only gets prizeLow. At most prizeDay a day from game prizes.
// Brittcoins for a game (Zack, 2026-12-11): your score as a share of the best score in that game, so every game pays
// the same however big its numbers are. 10 for taking part, up to 100 for the best. Whole winning team: 100.
// Playing on your own: 10. Beating your own best in that game: +10 more (the "personal best" bonus).
export function prizeFor(share, of, won) {
  const X = CAT.xp, top = X.prizeTop, low = X.prizeLow;
  if (won && of > 1) return top;
  if (!(of > 1)) return low;
  const s = Math.max(0, Math.min(1, Number(share) || 0));
  return Math.max(low, Math.min(top, Math.round((low + s * (top - low)) / 5) * 5));
}
// Pays one game's prize onto a signed-in player's record. Each game code only pays once.
// Returns what they got: {coins, place, of, won, share, pb, capped}.
export function gamePrize(rec, { code, mode, place, of, won, share, score }, ms = Date.now()) {
  rec.prized = arr(rec.prized);
  if (rec.prized.includes(code)) return null;
  rec.prized = rec.prized.concat(code).slice(-30);
  const m = String(mode || "game").replace(/[^a-z]/g, "").slice(0, 12);
  rec.gbest = rec.gbest && typeof rec.gbest === "object" ? rec.gbest : {};
  const v = Number(score) || 0, old = rec.gbest[m];
  const pb = old != null && v > old ? (CAT.xp.prizePB || 0) : 0;
  if (old == null || v > old) rec.gbest[m] = v;
  const want = prizeFor(share, of, won) + pb, dl = daily(rec, ms);
  const n = Math.max(0, Math.min(want, (CAT.xp.prizeDay || 0) - (dl.prize || 0)));
  dl.prize = (dl.prize || 0) + n;
  touchDay(rec, ms);
  credit(rec, "prize:" + m, n, ms, code);
  return { coins: n, place, of, won: !!won, share: Math.round((Number(share) || 0) * 100), pb: pb > 0, capped: n < want };
}

// ---- Adding up the log over every student (teachers only, /coins/) ----------
export function coinSummary(recs) {
  const out = { students: 0, active30: 0, earned: {}, spentOn: {}, before: 0, unspent: 0, recent: [] };
  const since = Date.now() / 1000 - 30 * 86400;
  for (const r of recs) {
    if (!r || r.role === "teacher") continue;
    out.students++;
    let logged = 0;
    for (const [k, v] of Object.entries(r.earned || {})) if (SOURCE_RE.test(k) && v > 0) { out.earned[k] = (out.earned[k] || 0) + v; logged += v; }
    for (const [k, v] of Object.entries(r.spentOn || {})) if (/^[a-z]{1,10}$/.test(k) && v > 0) out.spentOn[k] = (out.spentOn[k] || 0) + v;
    out.before += Math.max(0, (r.xp || 0) - logged);    // earned before the log started (2026-12-09)
    out.unspent += Math.max(0, (r.xp || 0) - (r.spent || 0));
    const log = arr(r.log);
    if (log.some((l) => l[0] >= since)) out.active30++;
    out.recent.push(...log.filter((l) => Array.isArray(l) && l[0] >= since).map((l) => [l[0], l[1], l[2]]));
  }
  out.recent.sort((a, b) => b[0] - a[0]);
  out.recent = out.recent.slice(0, 200);
  return out;
}

export function pin(rec, badge) {
  if (badge === null || badge === "") { delete rec.pin; return; }
  if (!rec.badges || !rec.badges[badge]) throw new RewardProblem(400, "bad_request");
  rec.pin = badge;
}

// A teacher gift waits on the student's record until they open it.
export function addGift(rec, badge) {
  if (!TEACHER_BADGES.includes(badge)) throw new RewardProblem(400, "bad_request");
  rec.gifts = arr(rec.gifts);
  if (rec.gifts.length >= 20) throw new RewardProblem(429, "too_many_gifts");
  rec.gifts.push(badge);
}
export function openGifts(rec, ms = Date.now()) {
  const opened = arr(rec.gifts);
  rec.badges = rec.badges || {};
  for (const b of opened) { rec.badges[b] = rec.badges[b] || Math.floor(ms / 1000); credit(rec, "gift", GIFT_XP, ms, b); }
  rec.gifts = [];
  return opened;
}

// Code Bot stars only (level id -> stars); older records also had code editor work in rec.code (moved to rec.src by index.mjs)
const LEVEL_RE = /^[a-z]\d{1,3}$/;
const codeStars = (rec) => Object.fromEntries(Object.entries(rec.code && typeof rec.code === "object" ? rec.code : {}).filter(([k, v]) => LEVEL_RE.test(k) && Number.isInteger(v)));

// What the student's browser is told.
export function profile(rec) {
  return {
    xp: rec.xp || 0, coins: (rec.xp || 0) - (rec.spent || 0),
    look: rec.look || null, owned: arr(rec.owned), badges: Object.keys(rec.badges || {}), pin: rec.pin || null,
    gifts: arr(rec.gifts), streak: rec.streak || 0,
    progress: { pages: arr(rec.pages), exams: arr(rec.exams).length, games: rec.games || 0, code: codeStars(rec) },
  };
}

export const badgeName = (id) => (BADGE.get(id) || {}).name || id;
