import { serialize, deserialize } from "node:v8";
import { createServer } from "node:http";
import { randomInt, randomUUID } from "node:crypto";
import { Server, type Socket } from "socket.io";
import { accounts, dailyReward, isRude, type User } from "./account.ts";
import { director, line, render, souvenir, type Line } from "./art.ts";
import { daily, ideaTheme, quest } from "./texts.ts";
import {
  IDEA_MAX,
  hasIdeas,
  judged,
  langs,
  modes,
  nominations,
  reactions,
  topics as allTopics,
  type Board as SharedBoard,
  type GalleryItem,
  type Lang,
  type Mode,
  type Phase,
  type Prompt,
  type Results,
  type Rounds,
  type State,
  type Topic,
} from "./shared/protocol.ts";
type Board = Omit<SharedBoard, "lines"> & { lines: Line[] };
type Room = {
  ticket: string;
  judge?: string;
  code: string;
  mode: Mode;
  host: string;
  players: string[];
  watchers: string[];
  phase: Phase;
  deadline: number;
  /** Milliseconds left on the clock while the game is paused, otherwise 0. */
  paused: number;
  /** Players see a hand-over screen until this moment. */
  opens: number;
  seconds: number;
  rounds: Rounds;
  topics: Topic[];
  level: number;
  anonymous: boolean;
  lang: Lang;
  quest?: number;
  daily?: boolean;
  demo?: boolean;
  /** uid → idea, present when players bring their own. */
  ideas?: Map<string, string>;
  boards: Board[];
  /** Board order in the reveal, shuffled so position does not give away authors. */
  order: number[];
  reveal: number;
  touched: Map<string, string[]>;
  ready: Set<string>;
  gone: Set<string>;
  /** "uid|nomination" → board id */
  votes: Map<string, string>;
  theme?: Prompt;
  results?: Results;
  assign: Map<string, Board>;
  hint: Map<string, number>;
  extends: number;
  timer?: NodeJS.Timeout;
};
const live = ["create", "swap", "twist"];
const demoTheme = "Талдықорған 2050 • Город над облаками";
const LINES = 900,
  HINTS = 2,
  EXTENDS = 3,
  AWAY = 30000,
  SLIDE = 14000,
  HANDOVER = 4000,
  VOTE = 60000,
  LOBBY = 1800000,
  DONE = 600000,
  WATCHERS = 10;
/** A clean one-line idea, or nothing when it cannot be used. */
function cleanIdea(v: unknown) {
  if (typeof v !== "string" || v.length > 1000) return;
  const text = v.replace(/[\p{C}\s]+/gu, " ").trim();
  if (text.length >= 3 && text.length <= IDEA_MAX && !isRude(text)) return text;
}
const isSeconds = (v: unknown): v is number =>
  Number.isInteger(v) && (v as number) >= 5 && (v as number) <= 300;
export function app(
  path = process.env.DB_PATH || "drazzy.sqlite",
  enabled = true,
) {
  const rooms = new Map<string, Room>(),
    users = new Map<string, User>(),
    active = new Map<string, Socket>(),
    membership = new Map<string, Room>();
  const db = accounts(path, (code) => {
      const r = rooms.get(code);
      return (
        r && {
          mode: r.mode,
          phase: r.phase,
          players: r.players.length,
          max: modes[r.mode][1],
        }
      );
    }),
    ai = director(enabled);
  const io = new Server(createServer(db.api), {
    cors: { origin: process.env.ORIGIN || "http://localhost:5173" },
    maxHttpBufferSize: 16000,
  });
  const send = (id: string, event: string, value: unknown, extra?: unknown) =>
    active.get(id)?.emit(event, value, extra);
  const everyone = (r: Room) => [
    ...new Set([
      ...r.players,
      ...r.watchers,
      r.host,
      ...(r.judge ? [r.judge] : []),
    ]),
  ];
  /** Those still in the room, without players who left for another game. */
  const present = (r: Room) =>
    everyone(r).filter((id) => membership.get(id) === r);
  const playing = (id: string) =>
    [...rooms.values()].some((r) => r.players.includes(id));
  const nominated = (r: Room) => r.mode === "chaos" || r.mode === "gift";
  /** Finished boards do not change, so every postcard is made once. */
  const postcards = new WeakMap<Board, string>();
  const dirty = new Set<Room>();
  function checkpoint(r: Room) {
    dirty.delete(r);
    if (![...live, "thinking", "reveal", "vote"].includes(r.phase)) return;
    // The first "thinking" has no boards yet, there is nothing to restore.
    if (!r.boards.length) return;
    const { timer, ...value } = r;
    const names = everyone(r).flatMap((id) => users.get(id) || []);
    db.checkpoint(r.code, serialize({ value, names }));
  }
  const flush = setInterval(() => {
    for (const r of dirty) checkpoint(r);
  }, 500).unref();
  function candidates(r: Room, id: string) {
    const i = r.players.indexOf(id);
    let pool: Board[];
    if (!nominated(r))
      pool = r.boards.filter((_, k) => i < 0 || i % r.boards.length !== k);
    else {
      const mine = r.touched.get(id) || [];
      const clean = r.boards.filter((b) => !mine.includes(b.id));
      // In small rooms everyone has touched nearly everything.
      pool = clean.length >= 2 ? clean : r.boards.filter((_, k) => k !== i);
    }
    return pool.filter((b) => b.lines.length && !b.hidden);
  }
  const ballot = (r: Room) => (nominated(r) ? [...nominations] : ["best"]);
  const hasVoted = (r: Room, id: string) =>
    ballot(r).every((n) => r.votes.has(id + "|" + n));
  const voters = (r: Room) =>
    [...r.players, ...(r.judge && judged(r.mode) ? [r.judge] : [])].filter(
      (id) => !r.gone.has(id) && candidates(r, id).length,
    );
  const publicBoard = (b: Board) => ({
    ...b,
    lines: b.lines.map(({ uid, ...rest }) => rest),
  });
  function state(r: Room, id: string): State {
    const board = r.assign.get(id);
    const player = r.players.includes(id);
    const show = r.phase === "reveal" || r.phase === "vote";
    const mine = r.touched.get(id) || [];
    const can = show ? candidates(r, id) : [];
    const pollers = r.phase === "vote" ? voters(r) : [];
    return {
      you: id,
      role: player ? "player" : r.judge === id ? "judge" : "watcher",
      judgeTicket: id === r.host ? r.ticket : undefined,
      judge: r.judge,
      code: r.code,
      mode: r.mode,
      phase: r.phase,
      seconds: r.seconds,
      rounds: r.rounds,
      topics: r.topics,
      level: r.level,
      anonymous: r.anonymous,
      lang: r.lang,
      deadline: r.deadline,
      opens: r.opens,
      paused: r.paused,
      now: Date.now(),
      host: r.host,
      players: r.players.map((uid, i) => {
        const u = users.get(uid);
        return {
          id: uid,
          name: u?.name || "?",
          avatar: u?.avatar || 0,
          country: u?.country || "",
          online: active.has(uid),
          ready: r.ready.has(uid),
          gone: r.gone.has(uid),
          team: r.mode === "team" ? i % 2 : null,
        };
      }),
      theme: r.theme,
      board: board ? publicBoard(board) : undefined,
      spectator:
        r.judge === id &&
        !judged(r.mode) &&
        [...live, "thinking"].includes(r.phase)
          ? r.boards.map(publicBoard)
          : undefined,
      demo: r.demo,
      ideas: !!r.ideas,
      myIdea: r.ideas?.get(id),
      hints: HINTS - (r.hint.get(id) || 0),
      extends: r.mode === "solo" ? EXTENDS - r.extends : 0,
      twists:
        r.phase === "twist" && !player
          ? [...r.assign].map(([uid, b]) => ({
              uid,
              text: b.twist?.text || "",
            }))
          : undefined,
      reveal: r.phase === "reveal" ? r.reveal : undefined,
      gallery: show
        ? r.order.map((k): GalleryItem => {
            const b = r.boards[k];
            return {
              ...publicBoard(
                b.hidden ? { id: b.id, hidden: true, lines: [], cuts: [] } : b,
              ),
              own: nominated(r)
                ? mine.includes(b.id)
                : player && r.players.indexOf(id) % r.boards.length === k,
              can: can.includes(b),
              authors: r.anonymous
                ? undefined
                : [...new Set(b.lines.map((l) => l.uid))],
            };
          })
        : undefined,
      voted: hasVoted(r, id),
      votes: Object.fromEntries(
        ballot(r).flatMap((n) => {
          const v = r.votes.get(id + "|" + n);
          return v ? [[n, v]] : [];
        }),
      ),
      votedCount: pollers.filter((x) => hasVoted(r, x)).length,
      voters: pollers.length,
      results: r.results,
      quest: r.quest,
      daily: r.daily,
    };
  }
  const sync = (r: Room) =>
    present(r).forEach((id) => send(id, "state", state(r, id)));
  /** Small update without drawings, for things that change often. */
  const patch = (r: Room, value: Partial<State>) =>
    present(r).forEach((id) =>
      send(id, "patch", { ...value, now: Date.now() }),
    );
  function remove(r: Room, drop = false) {
    clearTimeout(r.timer);
    dirty.delete(r);
    rooms.delete(r.code);
    if (drop) db.drop(r.code);
    for (const id of everyone(r)) {
      if (membership.get(id) === r) {
        membership.delete(id);
        send(id, "closed", r.code);
      }
      if (!active.has(id) && !membership.has(id) && !playing(id))
        users.delete(id);
    }
  }
  function clock(r: Room, ms: number, fn: () => void) {
    clearTimeout(r.timer);
    r.deadline = Date.now() + ms;
    r.timer = setTimeout(fn, ms).unref();
  }
  const resume = (r: Room, ms: number) =>
    clock(r, ms, () => (r.phase === "reveal" ? slide(r, 1) : void advance(r)));
  function award(r: Room) {
    const count = (b: Board, n?: string) =>
      [...r.votes].filter(([k, v]) => v === b.id && (!n || k.endsWith("|" + n)))
        .length;
    const shown = r.boards.filter((b) => b.lines.length && !b.hidden);
    const authors = (b: Board) => [...new Set(b.lines.map((l) => l.uid))];
    const won: Results["nominations"] = [];
    const wins = (b: Board) => won.filter((w) => w.board === b.id).length;
    function best(list: Board[], score: (b: Board) => number) {
      // On a tie the drawing with fewer awards goes first.
      const [top] = [...list].sort(
        (a, b) => score(b) - score(a) || wins(a) - wins(b),
      );
      return top && score(top) > 0 ? top : undefined;
    }
    if (nominated(r)) {
      for (const key of nominations) {
        const b = best(shown, (x) => count(x, key));
        if (b) won.push({ key, board: b.id });
      }
      const named = won.flatMap((w) =>
        authors(r.boards.find((b) => b.id === w.board)!),
      );
      const team = best(
        shown.filter((b) => authors(b).length > 1),
        (b) => authors(b).filter((a) => named.includes(a)).length,
      );
      if (team) won.push({ key: "team", board: team.id });
      const loved = best(shown, (b) => count(b));
      if (loved) won.push({ key: "audience", board: loved.id });
    }
    const scores = r.boards.map((b) => ({
      id: b.id,
      authors: authors(b),
      votes: count(b),
    }));
    const max = Math.max(...scores.map((x) => x.votes));
    const winners = nominated(r)
      ? [...new Set(won.map((w) => w.board))]
      : scores.filter((x) => max && x.votes === max).map((x) => x.id);
    if (!nominated(r))
      winners.forEach((board) => won.push({ key: "audience", board }));
    return { scores, winners, nominations: won };
  }
  function finish(r: Room) {
    if (r.phase === "done") return;
    r.phase = "done";
    r.opens = 0;
    r.assign.clear();
    r.ready.clear();
    r.hint.clear();
    const { scores, winners, nominations } = award(r);
    // Checked again here: two daily games could have been started at once.
    const bonus = r.daily && !db.dailyDone(r.players[0]) ? dailyReward : 0;
    const xp = new Map(
      r.players.map((id) => [
        id,
        scores.some((x) => x.authors.includes(id))
          ? 10 +
            bonus +
            5 *
              scores.filter(
                (x) => winners.includes(x.id) && x.authors.includes(id),
              ).length
          : 0,
      ]),
    );
    const results: Results = {
      id: randomUUID(),
      mode: r.mode,
      theme: r.theme,
      players: r.players.map((id) => {
        const u = users.get(id);
        return {
          id,
          name: u?.name || "?",
          avatar: u?.avatar || 0,
          country: u?.country || "",
        };
      }),
      boards: r.boards,
      scores,
      winners,
      nominations,
      xp: Object.fromEntries(xp),
      recap: {
        playersWithStrokes: new Set(scores.flatMap((x) => x.authors)).size,
        jointWorks: scores.filter((x) => x.authors.length > 1).length,
        totalStrokes: r.boards.reduce((n, b) => n + b.lines.length, 0),
        continued: nominated(r)
          ? r.boards.filter((b) => b.cuts[0] > 0 && b.lines.length > b.cuts[0])
              .length
          : null,
      },
      quest: r.quest,
      daily: r.daily,
    };
    r.results = results;
    try {
      db.save(r.code, results, xp);
    } catch (e) {
      console.error("Game was not saved", e);
      io.to(r.code).emit("invalid", "storage");
    }
    clock(r, DONE, () => remove(r));
    sync(r);
  }
  function phase(r: Room, name: "create" | "swap" | "twist", offset = 0) {
    r.phase = name;
    r.ready.clear();
    r.hint.clear();
    r.assign.clear();
    r.players.forEach((id, i) => {
      const b = r.boards[(i + offset) % r.boards.length];
      r.assign.set(id, b);
      const mine = r.touched.get(id) || [];
      if (!mine.includes(b.id)) r.touched.set(id, [...mine, b.id]);
    });
    const pause = name === "create" || r.mode === "solo" ? 0 : HANDOVER;
    r.opens = pause && Date.now() + pause;
    clock(r, 1000 * r.rounds[name] + pause, () => void advance(r));
    checkpoint(r);
    sync(r);
  }
  function reveal(r: Room) {
    if (!r.boards.some((b) => b.lines.length)) return finish(r);
    r.phase = "reveal";
    r.assign.clear();
    r.ready.clear();
    r.opens = 0;
    // Empty sheets have no story to tell.
    r.order = r.boards.flatMap((b, i) => (b.lines.length ? [i] : []));
    for (let i = r.order.length - 1; i > 0; i--) {
      const j = randomInt(i + 1);
      [r.order[i], r.order[j]] = [r.order[j], r.order[i]];
    }
    r.reveal = 0;
    clock(r, SLIDE, () => slide(r, 1));
    checkpoint(r);
    sync(r);
  }
  function slide(r: Room, by: number) {
    const next = r.reveal + by;
    if (next >= r.order.length) return poll(r);
    r.reveal = Math.max(0, next);
    clock(r, SLIDE, () => slide(r, 1));
    checkpoint(r);
    patch(r, { reveal: r.reveal, deadline: r.deadline });
  }
  function poll(r: Room) {
    r.phase = "vote";
    r.assign.clear();
    r.ready.clear();
    r.opens = 0;
    if (!nominated(r)) r.order = r.boards.map((_, i) => i);
    if (!voters(r).length) return finish(r);
    clock(r, nominated(r) ? VOTE : 1000 * Math.min(30, r.seconds), () =>
      finish(r),
    );
    checkpoint(r);
    sync(r);
  }
  async function twist(r: Room) {
    clearTimeout(r.timer);
    r.phase = "thinking";
    r.deadline = 0;
    r.opens = 0;
    r.assign.clear();
    checkpoint(r);
    sync(r);
    await Promise.all(
      r.boards.map(async (b) => {
        b.twist ||= await ai("twist", {
          image: render(b.lines),
          theme: b.idea || r.theme?.text,
          idea: !!b.idea,
          level: r.level,
          lang: r.lang,
        });
      }),
    );
    if (rooms.get(r.code) !== r) return;
    // A third author takes over. From seven players on, a shift of three
    // also guarantees that no two people meet on two drawings.
    phase(r, "twist", r.mode === "solo" ? 0 : r.players.length >= 7 ? 3 : 2);
  }
  async function advance(r: Room) {
    clearTimeout(r.timer);
    if (r.phase === "vote") return finish(r);
    if (!live.includes(r.phase)) return;
    checkpoint(r);
    r.boards.forEach((b) => b.cuts.push(b.lines.length));
    if (r.phase === "create" && nominated(r)) return phase(r, "swap", 1);
    if (
      (r.phase === "swap" && r.mode === "chaos") ||
      (r.phase === "create" &&
        (r.quest || r.daily || (r.mode === "solo" && r.ideas)))
    )
      return twist(r);
    if (nominated(r)) return reveal(r);
    if (
      ["battle", "team"].includes(r.mode) &&
      r.boards.some((b) => b.lines.length)
    )
      return poll(r);
    finish(r);
  }
  /** Moves on as soon as nobody is left to wait for. */
  function settle(r: Room) {
    if (r.paused) return;
    if (r.phase === "vote") {
      const left = voters(r);
      if (left.length && left.every((id) => hasVoted(r, id))) finish(r);
    } else if (
      live.includes(r.phase) &&
      r.ready.size &&
      r.players.every((id) => r.ready.has(id) || r.gone.has(id))
    )
      void advance(r);
  }
  function rehost(r: Room, id: string) {
    if (r.host === id)
      r.host =
        r.players.find((x) => x !== id && active.has(x)) ||
        r.players.find((x) => x !== id) ||
        id;
  }
  /** The player is not coming back soon: the game goes on without them. */
  function away(r: Room, id: string) {
    if (leave(r, id)) return;
    r.gone.add(id);
    rehost(r, id);
    checkpoint(r);
    sync(r);
    settle(r);
  }
  function leave(r: Room, id: string) {
    const player = r.players.includes(id);
    if (player && !["lobby", "done"].includes(r.phase) && r.mode !== "solo")
      return false;
    if (r.judge === id) r.judge = undefined;
    r.watchers = r.watchers.filter((x) => x !== id);
    r.players = r.players.filter((x) => x !== id);
    r.ready.delete(id);
    r.gone.delete(id);
    membership.delete(id);
    active.get(id)?.leave(r.code);
    rehost(r, id);
    if (!r.players.length && !(r.phase === "lobby" && r.watchers.length))
      remove(r, true);
    else {
      if (r.host === id) r.host = r.watchers[0];
      sync(r);
      settle(r);
    }
    return true;
  }
  for (const snapshot of db.matches()) {
    const { value: r, names } = deserialize(snapshot) as {
      value: Room;
      names: User[];
    };
    if (!r.rounds) {
      // Snapshot of the previous server version, its rules no longer apply.
      db.drop(r.code);
      continue;
    }
    rooms.set(r.code, r);
    for (const u of names) {
      users.set(u.id, u);
      membership.set(u.id, r);
    }
    if (r.phase === "thinking") {
      // Interrupted while waiting for twists: ask again.
      setTimeout(() => void twist(r), 0).unref();
    } else if (r.paused)
      r.timer = setTimeout(() => remove(r, true), LOBBY).unref();
    else resume(r, Math.max(0, r.deadline - Date.now()));
    setTimeout(() => {
      if (rooms.get(r.code) === r)
        everyone(r).forEach((id) => active.has(id) || away(r, id));
    }, AWAY).unref();
  }
  io.use((s, next) => {
    const u = db.user(s.handshake.auth?.token);
    if (!u) return next(Error("unauthorized"));
    s.data.user = u;
    next();
  });
  io.on("connection", (s) => {
    const id: string = s.data.user.id;
    const old = active.get(id);
    active.set(id, s);
    old?.disconnect(true);
    users.set(id, s.data.user);
    const current = () => membership.get(id);
    const prior = current();
    if (prior) {
      prior.gone.delete(id);
      s.join(prior.code);
      sync(prior);
    } else s.emit("idle");
    const fail = (reason = "invalid") => {
      s.emit("invalid", reason);
    };
    let n = 0,
      start = Date.now();
    s.use((_, next) => {
      if (Date.now() - start > 1000) {
        start = Date.now();
        n = 0;
      }
      if (++n > 80 || active.get(id) !== s) return;
      const fresh = db.user(s.handshake.auth.token);
      if (!fresh) {
        s.disconnect();
        return;
      }
      users.set(id, fresh);
      next();
    });
    /** Registers a handler only the host may call. */
    const hosted = (event: string, fn: (r: Room, v: any) => unknown) =>
      s.on(event, (v) => {
        const r = current();
        if (!r || r.host !== id) return fail();
        fn(r, v);
      });
    const taken = (r: Room) =>
      r.players.some(
        (x) =>
          x !== id &&
          users.get(x)?.name.toLowerCase() ===
            users.get(id)!.name.toLowerCase(),
      );
    /** Room the player has to leave first. A game they walked out of is no
     *  obstacle: their drawings stay there, the seat stays marked as gone. */
    function busy() {
      const r = current();
      if (r?.gone.has(id)) membership.delete(id);
      return current();
    }
    function enter(r: Room, as: "players" | "watchers") {
      r[as].push(id);
      membership.set(id, r);
      s.join(r.code);
      sync(r);
    }
    s.on("create", (v) => {
      const mode = v?.mode as Mode,
        demo = v?.demo === true,
        seconds = v?.seconds ?? (demo ? 20 : 120),
        rounds = v?.rounds ?? {
          create: seconds,
          swap: seconds,
          twist: seconds,
        },
        topics = v?.topics ?? [],
        level = v?.level ?? 1,
        lang = v?.lang ?? "ru",
        solo = mode === "solo";
      if (
        busy() ||
        typeof mode !== "string" ||
        !Object.hasOwn(modes, mode) ||
        !isSeconds(seconds) ||
        !isSeconds(rounds?.create) ||
        !isSeconds(rounds.swap) ||
        !isSeconds(rounds.twist) ||
        !Array.isArray(topics) ||
        topics.length > allTopics.length ||
        !topics.every((t) => allTopics.includes(t)) ||
        ![0, 1, 2].includes(level) ||
        !langs.includes(lang) ||
        (v.quest !== undefined &&
          (!solo ||
            !Number.isInteger(v.quest) ||
            v.quest < 1 ||
            v.quest > users.get(id)!.quest + 1)) ||
        (v.daily && !solo) ||
        (v.ideas && (!hasIdeas(mode) || v.quest || v.daily)) ||
        // Alone there is no lobby to write the idea in.
        (v.ideas && solo && !cleanIdea(v.idea)) ||
        rooms.size >= 100
      )
        return fail();
      let code = "";
      do {
        code = String(randomInt(100000, 1000000));
      } while (rooms.has(code));
      const r: Room = {
        ticket: randomUUID(),
        code,
        mode,
        host: id,
        seconds: rounds.create,
        rounds: {
          create: rounds.create,
          swap: rounds.swap,
          twist: rounds.twist,
        },
        topics: [...new Set(topics)] as Topic[],
        level,
        anonymous: v.anonymous !== false,
        lang,
        quest: v.quest,
        daily: v.daily ? true : undefined,
        demo: demo || undefined,
        ideas: v.ideas
          ? new Map(solo ? [[id, cleanIdea(v.idea)!]] : [])
          : undefined,
        phase: "lobby",
        players: [],
        watchers: [],
        deadline: 0,
        paused: 0,
        opens: 0,
        boards: [],
        order: [],
        reveal: 0,
        touched: new Map(),
        assign: new Map(),
        ready: new Set(),
        gone: new Set(),
        hint: new Map(),
        extends: 0,
        votes: new Map(),
      };
      rooms.set(code, r);
      clock(r, LOBBY, () => remove(r));
      enter(r, v.watch && !solo ? "watchers" : "players");
    });
    s.on("join", (code) => {
      const r = rooms.get(code);
      if (!r || r.mode === "solo") return fail("room");
      if (busy()) return fail();
      if (r.phase !== "lobby") return fail("started");
      if (r.players.length >= modes[r.mode][1]) return fail("full");
      if (taken(r)) return fail("name");
      enter(r, "players");
    });
    s.on("watch", (code) => {
      const r = rooms.get(code);
      if (!r || r.mode === "solo") return fail("room");
      if (busy()) return fail();
      if (r.watchers.length >= WATCHERS) return fail("full");
      enter(r, "watchers");
    });
    s.on("leave", () => {
      const r = current();
      if (!r) return fail();
      if (leave(r, id)) {
        s.emit("closed", r.code);
        return;
      }
      // Mid-game the drawing stays as it is and the chain goes on.
      away(r, id);
      s.emit("closed", r.code);
    });
    s.on("back", () => {
      const r = current();
      if (!r) return fail("room");
      r.gone.delete(id);
      sync(r);
    });
    s.on("judge", (v) => {
      const r = rooms.get(v?.code);
      if (
        !r ||
        busy() ||
        r.judge ||
        v.ticket !== r.ticket ||
        r.phase !== "lobby" ||
        r.mode === "solo"
      )
        return fail();
      r.judge = id;
      membership.set(id, r);
      s.join(r.code);
      sync(r);
    });
    s.on("ready", (v) => {
      const r = current();
      if (!r || r.phase !== "lobby" || !r.players.includes(id)) return fail();
      if (v === false) r.ready.delete(id);
      else r.ready.add(id);
      sync(r);
    });
    s.on("idea", (v) => {
      const r = current();
      if (!r?.ideas || r.phase !== "lobby" || !r.players.includes(id))
        return fail();
      const text = cleanIdea(v);
      if (!text) return fail("idea");
      r.ideas.set(id, text);
      r.ready.add(id);
      sync(r);
    });
    hosted("kick", (r, who) => {
      if (r.phase !== "lobby" || who === id || !r.players.includes(who))
        return fail();
      leave(r, who);
      send(who, "closed", r.code, "kicked");
    });
    hosted("start", async (r) => {
      if (r.phase !== "lobby") return fail();
      if (r.players.length < modes[r.mode][0]) return fail("few");
      if (r.players.some((x) => !active.has(x))) return fail("offline");
      clearTimeout(r.timer);
      r.phase = "thinking";
      r.deadline = 0;
      sync(r);
      const own = r.ideas;
      const text = own
        ? (r.mode === "solo" && own.get(id)) || ideaTheme[r.lang]
        : r.quest
          ? quest(r.quest, r.lang)
          : r.daily
            ? daily(r.lang)
            : r.demo
              ? demoTheme
              : undefined;
      r.theme = text
        ? { source: "local", text }
        : await ai("theme", {
            topics: r.topics,
            level: r.level,
            lang: r.lang,
          });
      // Somebody without an idea of their own gets a theme from the AI.
      const starts =
        own &&
        (await Promise.all(
          r.players.map(async (x) => {
            const ask = { level: r.level, lang: r.lang, topics: r.topics };
            const idea = own.get(x) || (await ai("theme", ask)).text;
            return {
              idea,
              question: await ai("question", { ...ask, theme: idea }),
            };
          }),
        ));
      if (rooms.get(r.code) !== r) return;
      r.boards = Array.from(
        {
          length:
            r.mode === "team" ? 2 : r.mode === "duo" ? 1 : r.players.length,
        },
        (_, i) => ({ id: randomUUID(), lines: [], cuts: [], ...starts?.[i] }),
      );
      phase(r, "create");
    });
    hosted("pause", (r) => {
      if (r.paused) {
        const left = r.paused;
        r.paused = 0;
        if (r.opens) r.opens = Date.now();
        resume(r, left);
        settle(r);
      } else if ([...live, "reveal", "vote"].includes(r.phase)) {
        r.paused = Math.max(1, r.deadline - Date.now());
        clearTimeout(r.timer);
        r.timer = setTimeout(() => remove(r, true), LOBBY).unref();
      } else return fail();
      checkpoint(r);
      patch(r, { paused: r.paused, deadline: r.deadline, opens: r.opens });
    });
    hosted("skip", (r) => {
      if (r.paused) return fail();
      if (r.phase === "reveal") poll(r);
      else if (live.includes(r.phase) || r.phase === "vote") void advance(r);
      else fail();
    });
    hosted("slide", (r, v) => {
      if (r.phase !== "reveal" || r.paused || ![1, -1].includes(v))
        return fail();
      slide(r, v);
    });
    s.on("extend", () => {
      const r = current();
      if (
        !r ||
        r.mode !== "solo" ||
        !live.includes(r.phase) ||
        r.paused ||
        r.extends >= EXTENDS
      )
        return fail();
      r.extends++;
      resume(r, r.deadline - Date.now() + 60000);
      checkpoint(r);
      patch(r, { deadline: r.deadline, extends: EXTENDS - r.extends });
    });
    function reopen(r: Room) {
      for (const x of r.players.filter(
        (x) => !active.has(x) || membership.get(x) !== r,
      )) {
        r.players = r.players.filter((y) => y !== x);
        if (membership.get(x) === r) membership.delete(x);
        rehost(r, x);
      }
      Object.assign(r, {
        phase: "lobby",
        boards: [],
        order: [],
        reveal: 0,
        extends: 0,
        theme: undefined,
        results: undefined,
        ticket: randomUUID(),
      });
      r.ideas?.clear();
      for (const c of [r.touched, r.assign, r.ready, r.gone, r.hint, r.votes])
        c.clear();
      clock(r, LOBBY, () => remove(r));
      sync(r);
    }
    s.on("again", () => {
      const r = current();
      if (!r) return fail("room");
      // Somebody else has already reopened the lobby.
      if (r.phase === "lobby") return sync(r);
      if (r.phase !== "done" || r.mode === "solo") return fail();
      reopen(r);
    });
    hosted("rematch", (r) => {
      if (r.phase !== "done") return fail("rematch");
      reopen(r);
    });
    let lastReaction = 0,
      lastReplay = 0;
    s.on("reaction", (emoji) => {
      const r = current();
      if (!r || !reactions.includes(emoji) || Date.now() - lastReaction < 1500)
        return fail("reaction");
      lastReaction = Date.now();
      present(r).forEach((x) =>
        send(x, "reaction", { emoji, at: lastReaction }),
      );
    });
    s.on("replay", (bid) => {
      const r = current(),
        b = r?.boards.find((x) => x.id === bid);
      if (
        !r?.results ||
        r.phase !== "done" ||
        !b?.lines.length ||
        b.hidden ||
        Date.now() - lastReplay < 1000
      )
        return fail("replay");
      lastReplay = Date.now();
      let svg = postcards.get(b);
      if (!svg) {
        const names = new Map(r.results.players.map((p) => [p.id, p.name]));
        svg = souvenir(b.lines, names, b.idea || r.theme?.text || "DRAZZY");
        postcards.set(b, svg);
      }
      s.emit("replay", { board: b.id, svg });
    });
    /** The board this player may draw on right now. */
    function drawing(v: any) {
      const r = current(),
        b = r?.assign.get(id);
      return r &&
        b &&
        !r.paused &&
        !r.ready.has(id) &&
        v?.phase === r.phase &&
        v.board === b.id &&
        Date.now() < r.deadline
        ? { r, b }
        : null;
    }
    s.on("stroke", (v) => {
      const d = drawing(v),
        l = line(v, id);
      if (!d || !l) return fail("stroke");
      const { r, b } = d;
      // The client repeats a stroke when it is not sure it arrived.
      const known =
        l.cid === undefined
          ? -1
          : b.lines.findLastIndex((x) => x.uid === id && x.cid === l.cid);
      if (known >= 0) {
        s.emit("stroke", { board: b.id, index: known, ...b.lines[known] });
        return;
      }
      if (b.lines.length - (b.cuts.at(-1) || 0) >= LINES) return fail("limit");
      const stage = r.mode === "solo" ? 0 : b.cuts.length;
      if (stage) l.stage = stage;
      b.lines.push(l);
      dirty.add(r);
      if (r.judge && !judged(r.mode)) {
        const { uid, ...open } = l;
        send(r.judge, "watch:stroke", {
          board: b.id,
          index: b.lines.length - 1,
          ...open,
        });
      }
      for (const [who, board] of r.assign)
        if (board === b)
          send(who, "stroke", { board: b.id, index: b.lines.length - 1, ...l });
    });
    s.on("undo", (v) => {
      const d = drawing(v);
      if (!d) return fail("stroke");
      const { r, b } = d,
        from = b.cuts.at(-1) || 0;
      const last = b.lines.findLastIndex((l) => l.uid === id);
      if (last < from) return;
      const g = b.lines[last].g;
      const undone = b.lines.filter(
        (l, i) =>
          i >= from &&
          l.uid === id &&
          (g === undefined ? i === last : l.g === g),
      );
      b.lines = b.lines.filter((l) => !undone.includes(l));
      dirty.add(r);
      for (const [who, board] of r.assign)
        if (board === b)
          send(who, "board", { id: b.id, lines: publicBoard(b).lines });
      if (r.judge && !judged(r.mode))
        send(r.judge, "watch:board", {
          id: b.id,
          lines: publicBoard(b).lines,
        });
      s.emit("undone", undone);
    });
    s.on("submit", (v) => {
      const r = current();
      if (
        !r ||
        r.paused ||
        !r.assign.has(id) ||
        r.ready.has(id) ||
        v?.phase !== r.phase ||
        v?.board !== r.assign.get(id)?.id
      )
        return fail();
      r.ready.add(id);
      checkpoint(r);
      const before = r.phase;
      settle(r);
      if (r.phase === before) sync(r);
    });
    s.on("vote", (v) => {
      const r = current();
      const key = typeof v === "string" ? "best" : v?.nomination,
        bid = typeof v === "string" ? v : v?.board;
      const b =
        r?.phase === "vote" && candidates(r, id).find((x) => x.id === bid);
      if (
        !r ||
        !b ||
        r.paused ||
        !(r.players.includes(id) || (r.judge === id && judged(r.mode))) ||
        !ballot(r).includes(key) ||
        Date.now() >= r.deadline ||
        r.votes.has(id + "|" + key)
      )
        return fail("vote");
      r.votes.set(id + "|" + key, b.id);
      checkpoint(r);
      if (hasVoted(r, id)) s.emit("voted", true);
      settle(r);
      if (r.phase === "vote")
        patch(r, {
          votedCount: voters(r).filter((x) => hasVoted(r, x)).length,
        });
    });
    s.on("report", (bid) => {
      const r = current(),
        b = r?.boards.find((x) => x.id === bid);
      if (!r || !b || !["reveal", "vote"].includes(r.phase)) return fail();
      b.hidden = true;
      db.report(id, b.id);
      for (const [k, x] of r.votes) if (x === b.id) r.votes.delete(k);
      checkpoint(r);
      if (r.phase === "vote" && !voters(r).length) return finish(r);
      sync(r);
    });
    s.on("hint", async (lang) => {
      const r = current(),
        b = r?.assign.get(id),
        used = r?.hint.get(id) || 0;
      if (!r || !b || used >= HINTS) return fail("hint");
      r.hint.set(id, used + 1);
      const p = r.phase,
        answer = await ai("hint", {
          image: render(b.lines),
          theme: b.idea || r.theme?.text,
          idea: !!b.idea,
          twist: b.twist?.text,
          lang: langs.includes(lang) ? lang : r.lang,
        });
      if (current() === r && r.phase === p) s.emit("hint", answer);
    });
    s.on("feedback", async (v) => {
      const r = current(),
        bid = typeof v === "string" ? v : v?.id,
        key = "feedback:" + id,
        b = r?.boards.find((x) => x.id === bid);
      if (!r || r.phase !== "done" || !b || r.hint.has(key))
        return fail("feedback");
      r.hint.set(key, 1);
      const image = render(b.lines),
        lang = langs.includes(v?.lang) ? v.lang : r.lang;
      const [answer, look] = await Promise.all([
        ai("feedback", {
          image,
          theme: b.idea || r.theme?.text,
          idea: !!b.idea,
          twist: b.twist?.text,
          lang,
        }),
        // Gets the picture alone: the idea has to be readable without words.
        b.idea ? ai("look", { image, lang }) : undefined,
      ]);
      if (look?.source === "gemini") answer.seen = look.text;
      if (b.lines.some((l) => l.uid === id)) db.feedback(id, b.id, answer);
      s.emit("feedback", answer);
    });
    s.on("disconnect", () => {
      if (active.get(id) !== s) return;
      active.delete(id);
      const r = current();
      if (!r) {
        if (!playing(id)) users.delete(id);
        return;
      }
      sync(r);
      setTimeout(() => {
        if (active.has(id) || current() !== r) return;
        away(r, id);
        if (!current() && !playing(id)) users.delete(id);
      }, AWAY).unref();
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
if (import.meta.main) {
  app().io.httpServer.listen(Number(process.env.PORT || 3000));
  console.log(
    process.env.GEMINI_API_KEY && process.env.GEMINI_MODEL
      ? `Gemini: ${process.env.GEMINI_MODEL}. Check it with: npm run ai`
      : "Gemini: off, prompts come from texts.ts. Fill in .env to turn it on.",
  );
}
