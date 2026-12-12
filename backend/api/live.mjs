// The live link for fast games (Bumper Ball class matches, 2026-12-12): API Gateway WebSockets, set up in api.yaml
// (LiveApi). Each browser keeps one connection open and this passes messages along:
//   pupil -> {a:"p", d:[...]}  where my kart is            -> sent on to the teacher's board as {a:"p", p:pid, d}
//   board -> {a:"s", d:{...}}  the ball, the Bobs, everyone -> sent on to every pupil in the game as {a:"s", d}
//   anyone -> {a:"ping", n}                                  -> {a:"pong", n} straight back (so a browser can tell how
//                                                              quick its connection is, and send less when it's slow)
// Connecting needs the game code and the same sign-in token as the rest of the API (?code=123456&t=<token>).
// Each connection is kept in the games table: pk "g#<code>", sk "w#<connection id>" {pid, host}, and a reverse note
// pk "ws#<connection id>", sk "c" {code}, so a dropped connection can tidy up. Both expire with the game.
// Nothing about the match itself is stored here: the board keeps the score and reports it to /game/goal.
import { playerId } from "./games.mjs";

const CACHE_MS = 2500;   // how long this Lambda remembers a game's connections before looking again
const conns = new Map(), who = new Map();   // code -> {at, list:[{id, pid, host}]}, connection id -> {code, pid, host}

export function isLive(event) { return !!(event && event.requestContext && event.requestContext.connectionId && event.requestContext.routeKey); }

// deps: {keys, readSession(keys, header), games (getMeta, getPlayer, putConn, getConn, delConn, conns), post(endpoint, id, data) -> false when gone}
export async function liveRoute(event, deps) {
  const rc = event.requestContext, id = rc.connectionId, route = rc.routeKey;
  const endpoint = "https://" + rc.domainName + "/" + rc.stage;
  const ok = { statusCode: 200, body: "" }, no = (s) => ({ statusCode: s, body: "" });
  if (route === "$connect") {
    const q = event.queryStringParameters || {}, code = String(q.code || "");
    if (!/^\d{6}$/.test(code)) return no(400);
    let uid; try { uid = deps.readSession(deps.keys, "Bearer " + String(q.t || "")); } catch (e) { return no(401); }
    const meta = await deps.games.getMeta(code);
    if (!meta || meta.mode !== "bumper" || meta.phase === "done") return no(404);
    const host = meta.host === uid, pid = playerId(deps.keys, code, uid);
    if (!host && !(await deps.games.getPlayer(code, pid))) return no(403);
    await deps.games.putConn({ code, id, pid, host, expires: meta.expires });
    conns.delete(code);
    who.set(id, { code, pid, host });
    return ok;
  }
  if (route === "$disconnect") {
    const c = who.get(id) || (await deps.games.getConn(id));
    if (c) { await deps.games.delConn(c.code, id); conns.delete(c.code); }
    who.delete(id);
    return ok;
  }
  let msg; try { msg = JSON.parse(event.body || "{}"); } catch (e) { return no(400); }
  if (!msg || typeof msg !== "object") return no(400);
  if (msg.a === "ping") { await deps.post(endpoint, id, JSON.stringify({ a: "pong", n: msg.n })); return ok; }
  let me = who.get(id);
  if (!me) { const c = await deps.games.getConn(id); if (!c) return no(410); me = c; who.set(id, c); }
  const list = await listOf(me.code, deps);
  const send = async (targets, text) => {
    const gone = [];
    await Promise.all(targets.map(async (t) => { if (!(await deps.post(endpoint, t.id, text))) gone.push(t.id); }));
    for (const g of gone) { await deps.games.delConn(me.code, g); who.delete(g); }
    if (gone.length) conns.delete(me.code);
  };
  if (msg.a === "p" && !me.host) {
    if (!Array.isArray(msg.d) || msg.d.length > 12) return no(400);
    await send(list.filter((t) => t.host), JSON.stringify({ a: "p", p: me.pid, d: msg.d }));
    return ok;
  }
  if (msg.a === "s" && me.host) {
    const text = JSON.stringify({ a: "s", d: msg.d });
    if (text.length > 30000) return no(413);
    await send(list.filter((t) => !t.host), text);
    return ok;
  }
  return no(400);
}

async function listOf(code, deps) {
  const c = conns.get(code), t = Date.now();
  if (c && t - c.at < CACHE_MS) return c.list;
  const list = await deps.games.conns(code);
  conns.set(code, { at: t, list });
  return list;
}
export function forgetAll() { conns.clear(); who.clear(); }   // tests
