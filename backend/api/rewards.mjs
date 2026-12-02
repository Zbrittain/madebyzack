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
  const n = (CAT.xp.daily || 0) + (rec.streak % 3 === 0 ? CAT.xp.streak3 : 0);
  rec.xp = (rec.xp || 0) + n;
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
  if (!rec.daily || rec.daily.d !== d) rec.daily = { d, exam: 0, game: 0 };
  return rec.daily;
}

// Something the student did on the site. Returns the XP it earned.
export function award(rec, body, ms = Date.now()) {
  const X = CAT.xp;
  const add = (n) => { rec.xp = (rec.xp || 0) + n; return n; };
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
    case "game": {
      const right = Math.max(0, Math.min(60, Math.floor(Number(body.right) || 0)));
      const total = Math.max(0, Math.min(60, Math.floor(Number(body.total) || 0)));
      if (total < 3) return 0;   // too short a game to count
      rec.games = (rec.games || 0) + 1;
      if (right === total && total >= 5) rec.perfect = 1;
      if (body.win === true && body.practice !== true) rec.teamwin = 1;
      if (rec.games > 1 && right > (rec.bestScore || 0)) rec.bestBeat = 1;
      rec.bestScore = Math.max(rec.bestScore || 0, right);
      const dl = daily(rec, ms);
      const n = Math.max(0, Math.min(X.gameBase + X.gameRight * right, X.gameMax, X.gameDay - dl.game));
      dl.game += n;
      return add(n);
    }
    case "code": {   // Code Bot: Brittcoins for each new star on a level (assets/codebot.js)
      const ref = String(body.ref || ""), stars = Math.floor(Number(body.stars) || 0);
      if (!/^[a-z]\d{1,3}$/.test(ref) || stars < 1 || stars > 3) throw new RewardProblem(400, "bad_request");
      rec.code = rec.code && typeof rec.code === "object" ? rec.code : {};
      const old = rec.code[ref] || 0;
      if (stars <= old || (Object.keys(rec.code).length >= 500 && !old)) return 0;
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

// Checks a whole character: every part must exist and be owned.
export function cleanLook(rec, look) {
  if (!look || typeof look !== "object") throw new RewardProblem(400, "bad_request");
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
  for (const b of opened) { rec.badges[b] = rec.badges[b] || Math.floor(ms / 1000); rec.xp = (rec.xp || 0) + GIFT_XP; }
  rec.gifts = [];
  return opened;
}

// What the student's browser is told.
export function profile(rec) {
  return {
    xp: rec.xp || 0, coins: (rec.xp || 0) - (rec.spent || 0),
    look: rec.look || null, owned: arr(rec.owned), badges: Object.keys(rec.badges || {}), pin: rec.pin || null,
    gifts: arr(rec.gifts), streak: rec.streak || 0,
    progress: { pages: arr(rec.pages), exams: arr(rec.exams).length, games: rec.games || 0, code: rec.code || {} },
  };
}

export const badgeName = (id) => (BADGE.get(id) || {}).name || id;
