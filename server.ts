import { serialize, deserialize } from "node:v8";
import { createServer } from "node:http";
import { randomInt, randomUUID } from "node:crypto";
import { Server, type Socket } from "socket.io";
import { accounts, type User } from "./account.ts";
import { director, line, render, souvenir, type Line } from "./art.ts";
type Prompt = { source: string; text: string };
type Board = { id: string; lines: Line[]; cuts: number[]; twist?: Prompt };
const modes = {
  solo: [1, 1],
  duo: [2, 2],
  battle: [2, 8],
  team: [6, 6],
  gift: [2, 6],
  chaos: [2, 6],
};
type Mode = keyof typeof modes;
type Room = {
  demo?: boolean;
  ticket: string;
  judge?: string;
  code: string;
  mode: Mode;
  players: string[];
  phase: string;
  deadline: number;
  seconds: number;
  boards: Board[];
  ready: Set<string>;
  votes: Map<string, string>;
  theme?: Prompt;
  results?: unknown;
  assign: Map<string, Board>;
  hint: Set<string>;
  timer?: NodeJS.Timeout;
};
export function app(
  path = process.env.DB_PATH || "drazzy.sqlite",
  enabled = true,
) {
  const db = accounts(path),
    ai = director(enabled);
  const io = new Server(createServer(db.api), {
    cors: { origin: process.env.ORIGIN || "http://localhost:5173" },
    maxHttpBufferSize: 16000,
  });
  const rooms = new Map<string, Room>(),
    users = new Map<string, User>(),
    active = new Map<string, Socket>(),
    membership = new Map<string, Room>();
  const send = (id: string, event: string, value: unknown) =>
    active.get(id)?.emit(event, value);
  const dirty = new Set<Room>();
  function checkpoint(r: Room) {
    dirty.delete(r);
    if (!["create", "swap", "twist", "vote"].includes(r.phase)) return;
    const { timer, ...value } = r;
    const names = [...r.players, ...(r.judge ? [r.judge] : [])].map((id) => ({
      id,
      name: users.get(id)?.name,
    }));
    db.checkpoint(r.code, serialize({ value, names }));
  }
  const flush = setInterval(() => {
    for (const r of dirty) checkpoint(r);
  }, 500).unref();
  for (const snapshot of db.matches()) {
    const { value: r, names } = deserialize(snapshot) as {
      value: Room;
      names: User[];
    };
    rooms.set(r.code, r);
    for (const u of names) {
      users.set(u.id, u);
      membership.set(u.id, r);
    }
    clock(r, Math.max(0, r.deadline - Date.now()), () => void advance(r));
  }
  function state(r: Room, id: string) {
    const board = r.assign.get(id);
    return {
      demo: !!r.demo,
      judgeTicket: id === r.players[0] ? r.ticket : undefined,
      judge: r.judge,
      code: r.code,
      mode: r.mode,
      phase: r.phase,
      seconds: r.seconds,
      deadline: r.deadline,
      now: Date.now(),
      host: r.players[0],
      players: r.players.map((uid, i) => ({
        id: uid,
        name: users.get(uid)?.name,
        online: active.has(uid),
        ready: r.ready.has(uid),
        team: r.mode === "team" ? i % 2 : null,
      })),
      theme: r.theme,
      board: board
        ? { ...board, lines: board.lines.map(({ uid, ...rest }) => rest) }
        : undefined,
      spectator:
        r.judge === id &&
        !["battle", "team"].includes(r.mode) &&
        r.phase !== "done"
          ? r.boards.map((b) => ({
              id: b.id,
              lines: b.lines.map(({ uid, ...rest }) => rest),
              twist: b.twist,
            }))
          : undefined,
      voted: r.votes.has(id),
      gallery:
        r.phase === "vote"
          ? r.boards.map((b) => ({
              id: b.id,
              lines: b.lines.map(({ uid, ...rest }) => rest),
            }))
          : undefined,
      results: r.results,
    };
  }
  const sync = (r: Room) =>
    [...r.players, ...(r.judge ? [r.judge] : [])].forEach((id) =>
      send(id, "state", state(r, id)),
    );
  function remove(r: Room) {
    clearTimeout(r.timer);
    rooms.delete(r.code);
    for (const id of [...r.players, ...(r.judge ? [r.judge] : [])]) {
      membership.delete(id);
      send(id, "closed", r.code);
      if (!active.has(id)) users.delete(id);
    }
  }
  function clock(r: Room, ms: number, fn: () => void) {
    clearTimeout(r.timer);
    r.deadline = Date.now() + ms;
    r.timer = setTimeout(fn, ms).unref();
  }
  function finish(r: Room) {
    if (r.phase === "done") return;
    r.phase = "done";
    r.assign.clear();
    r.ready.clear();
    const scores = r.boards.map((b) => ({
      id: b.id,
      authors: [...new Set(b.lines.map((l) => l.uid))],
      votes: [...r.votes.values()].filter((x) => x === b.id).length,
    }));
    const max = Math.max(...scores.map((x) => x.votes));
    const winners = scores
      .filter((x) => max && x.votes === max)
      .map((x) => x.id);
    const xp = new Map(
      r.players.map((id) => [
        id,
        scores.some((x) => x.authors.includes(id))
          ? 10 +
            5 *
              scores.filter(
                (x) => winners.includes(x.id) && x.authors.includes(id),
              ).length
          : 0,
      ]),
    );
    const id = randomUUID();
    r.results = {
      id,
      mode: r.mode,
      theme: r.theme,
      players: r.players.map((uid) => ({
        id: uid,
        name: users.get(uid)?.name,
      })),
      boards: r.boards,
      scores,
      winners,
      recap: {
        playersWithStrokes: new Set(
          r.boards.flatMap((b) => b.lines.map((l) => l.uid)),
        ).size,
        jointWorks: scores.filter((s) => s.authors.length >= 2).length,
        totalStrokes: r.boards.reduce((n, b) => n + b.lines.length, 0),
        continued: ["gift", "chaos"].includes(r.mode)
          ? r.boards.filter((b) => b.cuts[0] > 0 && b.lines.length > b.cuts[0])
              .length
          : null,
      },
      xp: Object.fromEntries(xp),
    };
    try {
      db.save(r.code, id, r.results, xp);
    } catch {
      io.to(r.code).emit("invalid", "storage");
    }
    clock(r, 600000, () => remove(r));
    sync(r);
  }
  function phase(r: Room, name: string, offset = 0) {
    r.phase = name;
    r.ready.clear();
    r.hint.clear();
    r.assign.clear();
    if (name !== "vote")
      r.players.forEach((id, i) =>
        r.assign.set(id, r.boards[(i + offset) % r.boards.length]),
      );
    clock(
      r,
      1000 * (name === "vote" ? Math.min(30, r.seconds) : r.seconds),
      () => void advance(r),
    );
    checkpoint(r);
    sync(r);
  }
  async function advance(r: Room) {
    clearTimeout(r.timer);
    if (r.phase === "vote") return finish(r);
    checkpoint(r);
    r.boards.forEach((b) => b.cuts.push(b.lines.length));
    if (r.phase === "create" && ["gift", "chaos"].includes(r.mode))
      return phase(r, "swap", 1);
    if (r.phase === "swap" && r.mode === "chaos") {
      r.phase = "thinking";
      r.deadline = 0;
      r.assign.clear();
      sync(r);
      await Promise.all(
        r.boards.map(async (b) => {
          b.twist = await ai("twist", render(b.lines));
        }),
      );
      if (rooms.get(r.code) === r) phase(r, "twist", 1);
      return;
    }
    if (
      ["battle", "team"].includes(r.mode) &&
      r.boards.some((b) => b.lines.length)
    )
      return phase(r, "vote");
    finish(r);
  }
  function leave(r: Room, id: string) {
    if (!["lobby", "done"].includes(r.phase)) return false;
    if (r.judge === id) r.judge = undefined;
    r.players = r.players.filter((x) => x !== id);
    membership.delete(id);
    active.get(id)?.leave(r.code);
    if (!r.players.length) remove(r);
    else sync(r);
    return true;
  }
  io.use((s, next) => {
    const u = db.user(s.handshake.auth?.token);
    if (!u) return next(Error("unauthorized"));
    s.data.user = u;
    next();
  });
  io.on("connection", (s) => {
    const u: User = s.data.user,
      id = u.id;
    const old = active.get(id);
    active.set(id, s);
    old?.disconnect(true);
    users.set(id, u);
    const current = () => membership.get(id);
    const prior = current();
    if (prior) {
      s.join(prior.code);
      sync(prior);
    }
    const fail = (reason = "invalid") => s.emit("invalid", reason);
    let n = 0,
      start = Date.now();
    s.use((_, next) => {
      if (Date.now() - start > 1000) {
        start = Date.now();
        n = 0;
      }
      if (++n > 80 || active.get(id) !== s) return;
      if (!db.user(s.handshake.auth.token)) {
        s.disconnect();
        return;
      }
      next();
    });
    function enter(r: Room) {
      r.players.push(id);
      membership.set(id, r);
      s.join(r.code);
      sync(r);
    }
    s.on("create", (v) => {
      const mode = v?.mode,
        seconds = v?.seconds ?? (v?.demo === true ? 20 : 120);
      if (
        current() ||
        typeof mode !== "string" ||
        !Object.hasOwn(modes, mode) ||
        !Number.isInteger(seconds) ||
        seconds < 5 ||
        seconds > 300 ||
        rooms.size >= 100
      )
        return fail();
      let code = "";
      do {
        code = String(randomInt(100000, 1000000));
      } while (rooms.has(code));
      const r: Room = {
        demo: v?.demo === true,
        ticket: randomUUID(),
        code,
        mode: mode as Mode,
        seconds,
        phase: "lobby",
        players: [],
        deadline: 0,
        boards: [],
        assign: new Map(),
        ready: new Set(),
        hint: new Set(),
        votes: new Map(),
      };
      rooms.set(code, r);
      clock(r, 1800000, () => remove(r));
      enter(r);
    });
    s.on("join", (code) => {
      const r = rooms.get(code);
      if (
        current() ||
        !r ||
        r.phase !== "lobby" ||
        r.players.length >= modes[r.mode][1]
      )
        return fail();
      enter(r);
    });
    s.on("leave", () => {
      const r = current();
      if (!r || !leave(r, id)) return fail();
      s.emit("closed", r.code);
    });
    s.on("judge", (v) => {
      const r = rooms.get(v?.code);
      if (
        !r ||
        current() ||
        r.judge ||
        v.ticket !== r.ticket ||
        r.phase !== "lobby" ||
        !["battle", "team", "chaos", "gift", "duo"].includes(r.mode)
      )
        return fail();
      r.judge = id;
      membership.set(id, r);
      s.join(r.code);
      sync(r);
    });
    let lastReaction = 0,
      lastReplay = 0;
    s.on("reaction", (emoji) => {
      const r = current();
      if (
        !r ||
        !["👏", "💡", "🔥", "❤️", "😂"].includes(emoji) ||
        Date.now() - lastReaction < 1500
      )
        return fail("reaction");
      lastReaction = Date.now();
      io.to(r.code).emit("reaction", { emoji, at: lastReaction });
    });
    s.on("replay", (bid) => {
      const r = current(),
        b = r?.boards.find((b) => b.id === bid);
      if (
        !r ||
        r.phase !== "done" ||
        !b?.lines.length ||
        Date.now() - lastReplay < 1000
      )
        return fail("replay");
      lastReplay = Date.now();
      const names = new Map(
        (r.results as { players: User[] }).players.map((u) => [u.id, u.name]),
      );
      s.emit("replay", {
        board: bid,
        svg: souvenir(b.lines, names, r.theme?.text || "DRAZZY"),
      });
    });
    s.on("rematch", () => {
      const r = current();
      if (!r || r.players[0] !== id || r.phase !== "done")
        return fail("rematch");
      r.phase = "lobby";
      r.boards = [];
      r.results = undefined;
      r.theme = undefined;
      r.votes.clear();
      r.hint.clear();
      r.ready.clear();
      r.assign.clear();
      r.ticket = randomUUID();
      clock(r, 1800000, () => remove(r));
      sync(r);
    });
    s.on("start", async () => {
      const r = current();
      if (
        !r ||
        r.players[0] !== id ||
        r.phase !== "lobby" ||
        r.players.length < modes[r.mode][0] ||
        r.players.some((x) => !active.has(x))
      )
        return fail();
      clearTimeout(r.timer);
      r.phase = "thinking";
      r.deadline = 0;
      sync(r);
      r.theme = r.demo
        ? { text: "Талдықорған 2050 • Город над облаками", source: "local" }
        : await ai("theme");
      if (rooms.get(r.code) !== r) return;
      r.boards = Array.from(
        {
          length:
            r.mode === "team" ? 2 : r.mode === "duo" ? 1 : r.players.length,
        },
        () => ({ id: randomUUID(), lines: [], cuts: [] }),
      );
      phase(r, "create");
    });
    s.on("stroke", (v) => {
      const r = current(),
        b = r?.assign.get(id),
        l = line(v, id);
      if (
        !r ||
        !b ||
        !l ||
        r.ready.has(id) ||
        v.phase !== r.phase ||
        v.board !== b.id ||
        b.lines.length - (b.cuts.at(-1) || 0) >= 400 ||
        Date.now() >= r.deadline
      )
        return fail("stroke");
      b.lines.push(l);
      if (r.judge && !["battle", "team"].includes(r.mode))
        send(r.judge, "watch:stroke", {
          board: b.id,
          index: b.lines.length - 1,
          points: l.points,
          color: l.color,
          size: l.size,
        });
      dirty.add(r);
      for (const [who, board] of r.assign)
        if (board === b)
          send(who, "stroke", { board: b.id, index: b.lines.length - 1, ...l });
    });
    s.on("submit", (v) => {
      const r = current();
      if (
        !r ||
        !r.assign.has(id) ||
        r.ready.has(id) ||
        v?.phase !== r.phase ||
        v?.board !== r.assign.get(id)?.id
      )
        return fail();
      r.ready.add(id);
      checkpoint(r);
      if (r.ready.size === r.players.length) void advance(r);
      else sync(r);
    });
    s.on("vote", (v) => {
      const r = current(),
        b = r?.boards.find((x) => x.id === v);
      if (
        !r ||
        r.phase !== "vote" ||
        Date.now() >= r.deadline ||
        !b?.lines.length ||
        r.votes.has(id) ||
        r.players.indexOf(id) % r.boards.length === r.boards.indexOf(b)
      )
        return fail("vote");
      r.votes.set(id, b.id);
      checkpoint(r);
      if (r.votes.size === r.players.length + (r.judge ? 1 : 0)) finish(r);
      else s.emit("voted", true);
    });
    s.on("hint", async () => {
      const r = current(),
        b = r?.assign.get(id);
      if (!r || !b || r.hint.has(id)) return fail();
      r.hint.add(id);
      const p = r.phase,
        answer = await ai("hint", render(b.lines));
      if (current() === r && r.phase === p) s.emit("hint", answer);
    });
    s.on("feedback", async (bid) => {
      const r = current(),
        b = r?.boards.find((x) => x.id === bid);
      if (!r || r.phase !== "done" || !b || r.hint.has("feedback:" + id))
        return fail();
      r.hint.add("feedback:" + id);
      s.emit("feedback", await ai("feedback", render(b.lines)));
    });
    s.on("disconnect", () => {
      if (active.get(id) !== s) return;
      active.delete(id);
      const r = current();
      if (!r) {
        users.delete(id);
        return;
      }
      sync(r);
      setTimeout(() => {
        if (!active.has(id) && current() === r && leave(r, id))
          users.delete(id);
      }, 30000).unref();
    });
  });
  return {
    io,
    close: async () => {
      clearInterval(flush);
      for (const r of rooms.values()) {
        checkpoint(r);
        remove(r);
      }
      await io.close();
      db.close();
    },
  };
}
if (import.meta.main)
  app().io.httpServer.listen(Number(process.env.PORT || 3000));
