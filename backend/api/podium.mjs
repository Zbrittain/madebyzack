// The end-of-game podium (Zack, 2026-12-09), the same for every game. Up to three boards:
//   points  each game's own main score (zaps, coins, height, sales, bytes, squares, points)
//   right   most questions right (games with questions)
//   acc     best accuracy: right / answered, only for players who answered enough (10, or fewer in a short game)
// Built once when the game ends and kept on the game (meta.podium), so the teacher and every pupil see the same.
// Each board keeps its top 6 (podium + "next up"); places keeps every player's place on each board.

// Which field holds the main score in each game's host list (out.top)
export const SCORE = { bughunt: "zaps", bounty: "coins", climb: "best", fish: "sold", tycoon: "bytes", paint: "painted", bumper: "points",
                       fort: "points", geo: "points", draw: "points", race: "wpm", lesson: "gems" };

const MIN_ACC = 10;

// rows: [{pid, nick, look, gold, v, right?, n?}]
export function buildPodium(mode, rows) {
  rows = (rows || []).filter((r) => r && r.nick);
  const pub = (r) => ({ pid: r.pid, nick: r.nick, look: r.look || null, gold: !!r.gold, v: Number(r.v) || 0,
                        right: r.right == null ? undefined : r.right, n: r.n == null ? undefined : r.n });
  const places = {};
  const board = (k, list, better) => {
    list.forEach((r) => { const p = 1 + list.filter((o) => better(o, r)).length; (places[r.pid || r.nick] = places[r.pid || r.nick] || {})[k] = p; });
    return { k, rows: list.slice(0, 6).map((r) => Object.assign(pub(r), { place: places[r.pid || r.nick][k] })) };
  };
  const boards = [];
  const pts = rows.slice().sort((a, b) => (b.v || 0) - (a.v || 0));
  boards.push(board("points", pts, (o, r) => (o.v || 0) > (r.v || 0)));
  const hasQ = rows.some((r) => r.right != null && r.n != null);
  if (hasQ) {
    const withQ = rows.filter((r) => r.n > 0);
    const right = withQ.slice().sort((a, b) => b.right - a.right || a.n - b.n);
    if (right.length) boards.push(board("right", right, (o, r) => o.right > r.right || (o.right === r.right && o.n < r.n)));
    const most = withQ.reduce((m, r) => Math.max(m, r.n), 0), min = Math.min(MIN_ACC, most);
    const acc = (r) => r.right / r.n;
    const ok = withQ.filter((r) => r.n >= min).sort((a, b) => acc(b) - acc(a) || b.right - a.right);
    if (ok.length) {
      const b = board("acc", ok, (o, r) => acc(o) > acc(r) || (acc(o) === acc(r) && o.right > r.right));
      b.min = min; boards.push(b);
    }
  }
  // Every player's main score (kept on the game only, never sent): the Brittcoin prize is your score as a share of the best
  const vals = {}; rows.forEach((r) => { vals[r.pid || r.nick] = Number(r.v) || 0; });
  return { mode, boards, places, vals, best: pts.length ? Number(pts[0].v) || 0 : 0 };
}

// What one browser is sent: the boards, plus (for a pupil) their own places
export function podiumFor(p, key) {
  if (!p) return null;
  return { mode: p.mode, boards: p.boards, mine: key ? (p.places || {})[key] || null : null };
}

// Rows from a game's host list (out.top). Bug Hunt's teacher-led list has no n: every question shown counts.
export function rowsFromTop(mode, top, nq) {
  const f = SCORE[mode] || "points";
  return (top || []).map((t) => ({ pid: t.pid, nick: t.nick, look: t.look, gold: t.gold, v: t[f],
                                    right: t.right, n: t.n != null ? t.n : t.right != null && nq ? nq : undefined }));
}
