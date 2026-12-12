// Admin-only site settings (Zack, 2026-12-12): values Zack can change on /admin/ without a code push.
// Stored in the private backend (games table, pk "settings"), never in the public repo.
//   sk "now"       the current settings
//   sk "h#<time>"  older versions, newest first, so Undo can go back (the last HISTORY are kept)
// If the store can't be read, everything uses DEFAULTS, so the site always works.
//
// Routes:
//   GET  /settings                anyone: the public part (banner, games off, premium games, prices, sign-in switches)
//   GET  /admin/settings          admins: everything, incl. discount codes, plus the undo list
//   POST /admin/settings {settings, what}   admins: save (what = a short note, e.g. "Banner")
//   POST /admin/settings/undo     admins: go back one version
//   POST /admin/settings/reset    admins: back to DEFAULTS (can be undone)
//   GET  /admin/overview          admins: user counts only (no names, no emails)
// Prices, limits, trials and codes are only stored for now: payments and tiers are not built yet.

export const GAMES = ["bughunt", "fort", "tycoon", "paint", "bumper", "climb", "fish", "draw", "geo", "race"];
export const PLANS = ["pro", "teacher"];   // discount codes are for Pro and Teacher only (School gets the opening offer)
export const HISTORY = 20;

export const DEFAULTS = Object.freeze({
  prices: { pro_m: 2.99, pro_y: 19.99, teacher_m: 4.99, teacher_y: 39, school_y: 199 },
  limits: { free_papers: 3, free_players: 10, teacher_classes: 6, teacher_pupils: 200 },
  trial_days: 14,
  school_offer: { on: true, pct: 25, first: 50 },
  banner: { on: false, text: "", link: "" },
  games_off: [],
  premium_games: ["bumper"],
  sign_in: { students: true, nicknames: false },
  codes: [],
  avatar_style: "A",   // characters: "A" soft round, "B" geometric, "pixel" the old pixel ones (Zack, 2026-12-12)
});
export const AVATAR_STYLES = ["A", "B", "pixel"];

export class SettingsProblem extends Error { constructor(status, code) { super(code); this.status = status; this.code = code; } }
const bad = () => { throw new SettingsProblem(400, "bad_request"); };

const num = (v, lo, hi, dp = 0) => {
  const n = Number(v);
  if (!Number.isFinite(n) || n < lo || n > hi) bad();
  const f = 10 ** dp; return Math.round(n * f) / f;
};
const text = (v, n) => String(v == null ? "" : v).replace(/[\u0000-\u001f]/g, " ").trim().slice(0, n);
const list = (v, allowed) => Array.isArray(v) ? allowed.filter((g) => v.includes(g)) : [];

function cleanCode(c) {
  if (!c || typeof c !== "object") bad();
  const code = text(c.code, 20).toUpperCase().replace(/[^A-Z0-9-]/g, "");
  if (code.length < 3) bad();
  const kind = ["pct", "gbp", "months"].includes(c.kind) ? c.kind : bad();
  const amount = kind === "pct" ? num(c.amount, 1, 100) : kind === "gbp" ? num(c.amount, 0.01, 500, 2) : num(c.amount, 1, 24);
  const plans = list(c.plans, PLANS);
  const ends = /^\d{4}-\d{2}-\d{2}$/.test(c.ends || "") ? c.ends : "";
  return { code, kind, amount, plans: plans.length ? plans : [...PLANS], max_uses: num(c.max_uses || 0, 0, 100000),
    ends, months: num(c.months || 0, 0, 24), on: c.on !== false };
}

// Check every value; anything missing falls back to its default.
export function cleanSettings(s) {
  if (!s || typeof s !== "object" || Array.isArray(s)) bad();
  const D = DEFAULTS, p = s.prices || D.prices, l = s.limits || D.limits, o = s.school_offer || D.school_offer,
    b = s.banner || D.banner, si = s.sign_in || D.sign_in;
  const link = text(b.link, 200);
  if (link && !/^(https:\/\/|\/)/.test(link)) bad();
  const codes = Array.isArray(s.codes) ? s.codes.slice(0, 50).map(cleanCode) : [];
  if (new Set(codes.map((c) => c.code)).size !== codes.length) throw new SettingsProblem(400, "same_code");
  return {
    prices: { pro_m: num(p.pro_m, 0, 999, 2), pro_y: num(p.pro_y, 0, 9999, 2), teacher_m: num(p.teacher_m, 0, 999, 2),
      teacher_y: num(p.teacher_y, 0, 9999, 2), school_y: num(p.school_y, 0, 99999, 2) },
    limits: { free_papers: num(l.free_papers, 0, 1000), free_players: num(l.free_players, 0, 1000),
      teacher_classes: num(l.teacher_classes, 0, 1000), teacher_pupils: num(l.teacher_pupils, 0, 100000) },
    trial_days: num(s.trial_days ?? D.trial_days, 0, 365),
    school_offer: { on: o.on !== false, pct: num(o.pct, 0, 100), first: num(o.first, 0, 10000) },
    banner: { on: !!b.on, text: text(b.text, 160), link },
    games_off: list(s.games_off, GAMES),
    premium_games: list(s.premium_games, GAMES),
    sign_in: { students: si.students !== false, nicknames: !!si.nicknames },
    codes,
    avatar_style: AVATAR_STYLES.includes(s.avatar_style) ? s.avatar_style : "A",
  };
}

// What every visitor may see. Discount codes stay private (checked on the server at checkout, later).
export const publicSettings = (s) => ({ prices: s.prices, limits: s.limits, trial_days: s.trial_days, school_offer: s.school_offer,
  banner: s.banner.on && s.banner.text ? s.banner : { on: false, text: "", link: "" },
  games_off: s.games_off, premium_games: s.premium_games, sign_in: s.sign_in, avatar_style: s.avatar_style || "A" });

// The current settings, or DEFAULTS if they were never saved or the store can't be reached.
export async function loadSettings(store) {
  try {
    const now = store && await store.get();
    return now && now.s ? { ...structuredClone(DEFAULTS), ...now.s } : structuredClone(DEFAULTS);
  } catch (e) { return structuredClone(DEFAULTS); }
}

// Is a game switched off by Zack? (used by /game/create)
export const gameOff = (s, mode) => (s.games_off || []).includes(mode);

// User counts for the Admin overview: numbers only. "Last sign-in" comes from "expires", which is set to
// one year after each sign-in.
export function overview(items, nowSec, keepDays = 365) {
  const out = { pupils: 0, teachers: 0, waiting: 0, parents: 0, total: 0, week: 0, month: 0, characters: 0 };
  for (const it of items) {
    out.total++;
    const r = it.role || "student";
    if (r === "teacher") out.teachers++; else if (r === "pending") out.waiting++; else if (r === "parent") out.parents++; else out.pupils++;
    const last = (it.expires || 0) - keepDays * 86400;
    if (last >= nowSec - 7 * 86400) out.week++;
    if (last >= nowSec - 30 * 86400) out.month++;
    if (it.saved) out.characters++;
  }
  return out;
}

// store: {get() -> {s, at, what}|null, put({s, at, what}), history() -> [{s, at, what, sk}] newest first, pushHistory(item), removeHistory(sk)}
export async function settingsRoute({ method, path, body, store }) {
  const view = async () => {
    const now = (await store.get()) || null;
    const hist = await store.history();
    return { settings: now && now.s ? cleanSettings({ ...structuredClone(DEFAULTS), ...now.s }) : structuredClone(DEFAULTS), defaults: DEFAULTS,
      saved: now ? { at: now.at, what: now.what || "" } : null,
      undo: hist.slice(0, 5).map((h) => ({ at: h.at, what: h.what || "" })), canUndo: hist.length > 0 };
  };
  const save = async (s, what) => {
    // Keep the version being replaced (the defaults on the very first save), with what this save changed, to show "Undo: Banner"
    const old = (await store.get()) || { s: structuredClone(DEFAULTS), at: 0, what: "" };
    await store.pushHistory({ s: old.s, at: old.at, prev: old.what || "", what });
    const hist = await store.history();
    for (const h of hist.slice(HISTORY)) await store.removeHistory(h.sk);
    await store.put({ s, at: Date.now(), what });
  };
  if (path === "/admin/settings" && method === "GET") return view();
  if (path === "/admin/settings" && method === "POST") {
    await save(cleanSettings(body.settings), text(body.what, 60) || "Settings");
    return view();
  }
  if (path === "/admin/settings/reset" && method === "POST") {
    await save(structuredClone(DEFAULTS), "Reset to normal");
    return view();
  }
  if (path === "/admin/settings/undo" && method === "POST") {
    const hist = await store.history();
    if (!hist.length) throw new SettingsProblem(409, "nothing_to_undo");
    const back = hist[0];
    await store.put({ s: back.s, at: back.at, what: back.prev || "" });
    await store.removeHistory(back.sk);
    return view();
  }
  throw new SettingsProblem(404, "not_found");
}
