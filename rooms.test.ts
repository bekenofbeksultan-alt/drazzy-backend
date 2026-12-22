import test, { type TestContext } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { io, type Socket } from "socket.io-client";
import { app } from "./server.ts";
import { Raster, type Stroke } from "./shared/raster.ts";
import { steps } from "./shared/protocol.ts";

/** A client that remembers the last state, so tests never miss an event. */
class Client {
  s: Socket;
  state: any;
  log: [string, any][] = [];
  private wake = new Set<() => void>();
  token: string;
  id: string;
  constructor(url: string, token: string, id: string) {
    this.token = token;
    this.id = id;
    this.s = io(url, { auth: { token }, forceNew: true, reconnection: false });
    this.s.onAny((e, v) => {
      if (e === "state") this.state = v;
      if (e === "patch") this.state = { ...this.state, ...v };
      this.log.push([e, v]);
      this.wake.forEach((f) => f());
    });
  }
  until<T>(fn: () => T, what = String(fn)): Promise<NonNullable<T>> {
    return new Promise((resolve, reject) => {
      const t = setTimeout(() => reject(Error("timeout: " + what)), 4000);
      const look = () => {
        const v = fn();
        if (!v) return;
        clearTimeout(t);
        this.wake.delete(look);
        resolve(v);
      };
      this.wake.add(look);
      look();
    });
  }
  phase = (p: string) => this.until(() => this.state?.phase === p, p);
  /** Sends an event and waits for the named answer. */
  async ask(event: string, value: unknown, answer: string) {
    const from = this.log.length;
    this.s.emit(event, value);
    return (await this.until(
      () => this.log.slice(from).find(([e]) => e === answer),
      event + " → " + answer,
    ))[1];
  }
  draw(extra: object = {}) {
    const { phase, board } = this.state;
    return this.ask(
      "stroke",
      {
        phase,
        board: board.id,
        color: "#1144aa",
        size: 4,
        points: [10, 10, 60, 60],
        ...extra,
      },
      "stroke",
    );
  }
  submit() {
    this.s.emit("submit", {
      phase: this.state.phase,
      board: this.state.board.id,
    });
  }
}
async function boot(t: TestContext, path = ":memory:") {
  const a = app(path, false);
  a.io.httpServer.listen(0);
  await once(a.io.httpServer, "listening");
  const url =
    "http://127.0.0.1:" + (a.io.httpServer.address() as { port: number }).port;
  const clients: Client[] = [];
  let open = true;
  const close = async () => {
    if (!open) return;
    open = false;
    clients.forEach((c) => c.s.close());
    await a.close();
  };
  if (path === ":memory:") t.after(close);
  const call = (path: string, token = "", method = "GET", body?: unknown) =>
    fetch(url + path, {
      method,
      headers: {
        Authorization: "Bearer " + token,
        "Content-Type": "application/json",
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  async function connect(token: string, id: string) {
    const c = new Client(url, token, id);
    clients.push(c);
    await c.until(() => c.log.length, "connect");
    return c;
  }
  async function guest(name: string) {
    const res = await call("/api/auth/guest", "", "POST", { name });
    const { token, user } = (await res.json()) as any;
    return connect(token, user.id);
  }
  return { url, call, connect, guest, close };
}
async function chaos(t: TestContext, n: number, opts: object = {}) {
  const srv = await boot(t);
  const screen = await srv.guest("Screen");
  screen.s.emit("create", { mode: "chaos", seconds: 60, watch: true, ...opts });
  await screen.phase("lobby");
  const players: Client[] = [];
  for (let i = 0; i < n; i++) {
    const p = await srv.guest("P" + i);
    p.s.emit("join", screen.state.code);
    await p.phase("lobby");
    players.push(p);
  }
  return { ...srv, screen, players };
}
const all = (list: Client[], p: string) =>
  Promise.all(list.map((c) => c.phase(p)));
async function play(players: Client[]) {
  for (const [p, next] of [
    ["create", "swap"],
    ["swap", "twist"],
    ["twist", "reveal"],
  ]) {
    await all(players, p);
    await Promise.all(players.map((c) => c.draw()));
    players.forEach((c) => c.submit());
    await all(players, next);
  }
}

test("2.2: a watching judge, undo, postcard with fill and eraser", async (t) => {
  const { screen, players, guest } = await chaos(t, 3, { demo: true });
  const judge = await guest("Jury");
  judge.s.emit("judge", {
    code: screen.state.code,
    ticket: screen.state.judgeTicket,
  });
  await judge.phase("lobby");
  screen.s.emit("start");
  await all([judge, screen, ...players], "create");
  assert.equal(judge.state.role, "judge");
  assert.match(judge.state.theme.text, /2050/);
  assert.equal(judge.state.spectator.length, 3);
  assert.equal(screen.state.spectator, undefined);
  assert.equal(players[0].state.spectator, undefined);
  const board = players[0].state.board.id;
  await players[0].draw({ tool: "fill", points: [300, 300] });
  const [, seen] = await judge.until(() =>
    judge.log.find(([e]) => e === "watch:stroke"),
  );
  assert.deepEqual([seen.board, seen.index, seen.tool], [board, 0, "fill"]);
  assert.equal(seen.uid, undefined);
  await players[0].ask("undo", { phase: "create", board }, "undone");
  const [, undone] = await judge.until(() =>
    judge.log.find(([e]) => e === "watch:board"),
  );
  assert.deepEqual(undone, { id: board, lines: [] });
  await players[0].draw({ tool: "fill", points: [300, 300] });
  await players[0].draw({ tool: "erase", size: 24 });
  await play(players);
  screen.s.emit("skip");
  await all([judge, ...players], "vote");
  assert.equal(judge.state.voters, 3);
  await judge.ask("vote", { nomination: "original", board }, "invalid");
  const bad = judge.state.gallery.find((b: any) => b.id !== board).id;
  players[0].s.emit("report", bad);
  await judge.until(() => judge.state.gallery.some((b: any) => b.hidden));
  screen.s.emit("skip");
  await all([judge, ...players], "done");
  assert.equal(judge.state.results.recap.playersWithStrokes, 3);
  await players[0].ask("replay", bad, "invalid");
  const { svg } = await players[0].ask("replay", board, "replay");
  assert.match(svg, /<image [^>]*data:image\/png/);
  assert.equal(await players[0].ask("replay", board, "invalid"), "replay");
});

test("ideas: everyone starts with their own, others continue it", async (t) => {
  const { screen, players } = await chaos(t, 3, { ideas: true });
  assert.equal(await players[0].ask("idea", "ab", "invalid"), "idea");
  assert.equal(await players[0].ask("idea", "x".repeat(101), "invalid"), "idea");
  await screen.ask("idea", "Not a player", "invalid");
  for (const i of [0, 1]) {
    players[i].s.emit("idea", `  Idea\n number  ${i} `);
    await players[i].until(() => players[i].state.myIdea);
  }
  assert.equal(players[0].state.myIdea, "Idea number 0");
  assert.equal(players[2].state.myIdea, undefined);
  assert.equal(players[2].state.players[0].ready, true);
  screen.s.emit("start");
  await all(players, "create");
  assert.equal(players[0].state.board.idea, "Idea number 0");
  assert.ok(players[0].state.board.question.text);
  // No idea written: the AI gives a theme.
  assert.ok(players[2].state.board.idea);
  await Promise.all(players.map((c) => c.draw()));
  players.forEach((c) => c.submit());
  await all(players, "swap");
  assert.equal(players[0].state.board.idea, "Idea number 1");
  for (const next of ["twist", "reveal"]) {
    await Promise.all(players.map((c) => c.draw()));
    players.forEach((c) => c.submit());
    await all(players, next);
  }
  const hidden = players[0].state.gallery.find((b: any) => b.idea === "Idea number 1").id;
  players[0].s.emit("report", hidden);
  await players[0].until(() => players[0].state.gallery.some((b: any) => b.hidden));
  assert.ok(!JSON.stringify(players[0].state.gallery).includes("Idea number 1"));
  screen.s.emit("skip");
  await all(players, "vote");
  screen.s.emit("skip");
  await all(players, "done");
  const card = await players[0].ask("feedback", { id: players[0].state.results.boards[0].id, lang: "en" }, "feedback");
  assert.match(card.parts.interesting, /Idea number 0/);
  const { svg } = await players[0].ask("replay", players[0].state.results.boards[0].id, "replay");
  assert.match(svg, /Idea number 0/);
  players[0].s.emit("again");
  await all(players, "lobby");
  assert.equal(players[0].state.myIdea, undefined);
});

test("ideas: solo goes from the idea to a twist and is saved under its name", async (t) => {
  const { guest, call } = await boot(t);
  const a = await guest("Solo");
  await a.ask("create", { mode: "solo", ideas: true }, "invalid");
  await a.ask("create", { mode: "battle", ideas: true }, "invalid");
  a.s.emit("create", { mode: "solo", ideas: true, idea: "Yurt <café>", seconds: 60 });
  await a.phase("lobby");
  a.s.emit("start");
  await a.phase("create");
  assert.equal(a.state.theme.text, "Yurt <café>");
  await a.draw();
  a.submit();
  await a.phase("twist");
  assert.ok(a.state.board.twist.text);
  await a.draw();
  a.submit();
  await a.phase("done");
  const id = a.state.results.boards[0].id;
  assert.equal(((await (await call("/api/art/" + id)).json()) as any).theme, "Yurt <café>");
  assert.match((await a.ask("replay", id, "replay")).svg, /Yurt &lt;café&gt;/);
});

test("raster: eraser restores what was there before the stage", () => {
  const r = new Raster();
  const at = (x: number, y: number) => [...r.bytes.slice((y * 512 + x) * 4, (y * 512 + x) * 4 + 3)];
  const pen = (color: string, more: Partial<Stroke> = {}): Stroke => ({
    color,
    size: 10,
    points: [50, 50, 100, 50],
    ...more,
  });
  r.add(pen("#ff0000"));
  r.add(pen("#0000ff", { stage: 1 }));
  assert.deepEqual(at(70, 50), [0, 0, 255]);
  r.add(pen("#000000", { stage: 1, tool: "erase", size: 24 }));
  assert.deepEqual(at(70, 50), [255, 0, 0]);
  r.add(pen("#00ff00", { stage: 1, tool: "fill", points: [300, 300] }));
  assert.deepEqual(at(0, 511), [0, 255, 0]);
  assert.deepEqual(at(70, 50), [255, 0, 0]);
});

test("chaos: three authors, screen sees nothing until the reveal", async (t) => {
  const { screen, players } = await chaos(t, 5);
  assert.equal(screen.state.role, "watcher");
  screen.s.emit("start");
  const seen = players.map(() => new Set<string>());
  for (const p of ["create", "swap", "twist"]) {
    await all([...players, screen], p);
    assert.equal(screen.state.board, undefined);
    assert.equal(screen.state.gallery, undefined);
    players.forEach((c, i) => {
      assert.ok(!seen[i].has(c.state.board.id), "nobody gets a board twice");
      assert.ok(c.state.board.lines.every((l: Stroke) => !l.uid));
      seen[i].add(c.state.board.id);
    });
    if (p === "twist") {
      assert.ok(players[0].state.board.twist.text);
      assert.equal(screen.state.twists.length, 5);
      assert.equal(players[0].state.twists, undefined);
    }
    await Promise.all(players.map((c) => c.draw()));
    players.forEach((c) => c.submit());
  }
  await all([screen, ...players], "reveal");
  assert.equal(screen.state.gallery.length, 5);
  assert.ok(!JSON.stringify(screen.state.gallery).includes("uid"));
  screen.s.emit("slide", 1);
  await players[0].until(() => players[0].state.reveal === 1);
  screen.s.emit("skip");
  await all(players, "vote");
  for (const c of players) {
    const open = c.state.gallery.filter((b: any) => b.can);
    assert.equal(open.length, 2);
    assert.ok(open.every((b: any) => !b.own));
    const own = c.state.gallery.find((b: any) => b.own);
    assert.equal(
      await c.ask("vote", { nomination: "original", board: own.id }, "invalid"),
      "vote",
    );
    for (const nomination of ["original", "transform", "improv"])
      c.s.emit("vote", { nomination, board: open[0].id });
  }
  await all([screen, ...players], "done");
  const { results } = screen.state;
  for (const b of results.boards)
    assert.equal(new Set(steps("chaos", b).flatMap((s) => s.uids)).size, 3);
  assert.deepEqual(
    results.nominations.map((x: any) => x.key),
    ["original", "transform", "improv", "team", "audience"],
  );
});

test("drawing: undo, repeats and pause", async (t) => {
  const { screen, players } = await chaos(t, 3);
  screen.s.emit("start");
  await all(players, "create");
  const [a, b] = players;
  await a.draw({ g: 1, cid: 1 });
  await a.draw({ g: 2, cid: 2 });
  await a.draw({ g: 2, cid: 3 });
  assert.equal((await a.draw({ g: 2, cid: 3 })).index, 2);
  const move = { phase: "create", board: a.state.board.id };
  assert.equal((await a.ask("undo", move, "undone")).length, 2);
  assert.equal((await a.ask("undo", move, "undone")).length, 1);
  await a.draw();
  a.submit();
  await a.until(() => a.state.players[0].ready);
  screen.s.emit("pause");
  await b.until(() => b.state.paused > 0);
  assert.equal(
    await b.ask("stroke", { phase: "create", board: b.state.board.id }, "invalid"),
    "stroke",
  );
  screen.s.emit("pause");
  await b.until(() => b.state.paused === 0);
  screen.s.emit("skip");
  await all(players, "swap");
  // The next author cannot undo what came before.
  const heir = players.find((c) => c.state.board.id === move.board)!;
  assert.notEqual(heir, a);
  heir.s.emit("undo", { phase: "swap", board: move.board });
  await heir.draw();
  screen.s.emit("skip");
  await screen.phase("twist");
  screen.s.emit("skip");
  await screen.phase("reveal");
  assert.equal(screen.state.gallery.length, 1, "empty sheets are not shown");
});

test("lobby: codes, names, kick, ready, leaving, playing again", async (t) => {
  const { screen, players, guest, call } = await chaos(t, 4);
  const { code } = screen.state;
  const info = (await (await call("/api/rooms/" + code)).json()) as any;
  assert.deepEqual(info, { mode: "chaos", phase: "lobby", players: 4, max: 8 });
  assert.equal((await call("/api/rooms/000000")).status, 404);
  const twin = await guest("p0");
  assert.equal(await twin.ask("join", code, "invalid"), "name");
  assert.equal(await twin.ask("join", "000000", "invalid"), "room");
  players[1].s.emit("ready", true);
  await screen.until(() => screen.state.players[1].ready);
  screen.s.emit("kick", players[3].id);
  await players[3].until(() => players[3].log.some(([e]) => e === "closed"));
  screen.s.emit("start");
  const three = players.slice(0, 3);
  await all(three, "create");
  assert.equal(await twin.ask("join", code, "invalid"), "started");
  twin.s.emit("watch", code);
  await twin.phase("create");
  await three[0].draw();
  three[0].submit();
  three[1].submit();
  // The last one walks away, the game does not wait.
  three[2].s.emit("leave");
  await all(three.slice(0, 2), "swap");
  await screen.until(() => screen.state.players[2].gone);
  three[2].s.emit("back");
  await screen.until(() => !screen.state.players[2].gone);
  for (const p of ["twist", "reveal", "vote", "done"]) {
    screen.s.emit("skip");
    await all([screen, ...three], p);
  }
  three[0].s.emit("again");
  await all([screen, ...three], "lobby");
  assert.equal(screen.state.code, code);
  assert.equal(screen.state.results, undefined);
  screen.s.emit("start");
  await all(three, "create");
});

test("walking out of a game does not block the next one", async (t) => {
  const { screen, players } = await chaos(t, 3);
  screen.s.emit("start");
  await all(players, "create");
  const [quitter, ...rest] = players;
  await quitter.draw();
  await quitter.ask("leave", undefined, "closed");
  quitter.s.emit("create", { mode: "solo", seconds: 60 });
  await quitter.until(() => quitter.state.mode === "solo");
  for (const p of ["swap", "twist", "reveal", "vote", "done"]) {
    screen.s.emit("skip");
    await all([screen, ...rest], p);
  }
  assert.equal(quitter.state.mode, "solo");
  assert.equal(screen.state.results.players[0].name, "P0");
  assert.equal(screen.state.results.xp[quitter.id], 10);
});

test("small room: only the drawing you started is off limits", async (t) => {
  const { screen, players } = await chaos(t, 3);
  screen.s.emit("start");
  await play(players);
  screen.s.emit("skip");
  await all(players, "vote");
  for (const c of players)
    assert.equal(c.state.gallery.filter((b: any) => b.can).length, 2);
  // Reported drawings vanish for everyone.
  players[0].s.emit("report", players[0].state.gallery[0].id);
  await screen.until(() => screen.state.gallery[0].hidden);
  assert.equal(screen.state.gallery[0].lines.length, 0);
});

test("account: guest becomes a member and keeps progress", async (t) => {
  const { guest, call } = await boot(t);
  const a = await guest("Тихий Кит"),
    b = await guest("Соня");
  assert.equal(
    (await call("/api/auth/guest", "", "POST", { name: "fuck you" })).status,
    422,
  );
  assert.equal(
    (await call("/api/me", b.token, "PATCH", { country: "JP", avatar: 3 })).status,
    200,
  );
  a.s.emit("create", { mode: "duo", seconds: 60 });
  await a.phase("lobby");
  b.s.emit("join", a.state.code);
  await b.phase("lobby");
  assert.equal(b.state.players[1].avatar, 3);
  a.s.emit("start");
  await all([a, b], "create");
  await a.draw();
  await b.draw();
  a.submit();
  b.submit();
  await a.phase("done");
  const board = a.state.results.boards[0].id;
  assert.ok((await a.ask("feedback", { id: board, lang: "en" }, "feedback")).parts.next);
  const res = await call("/api/auth/register", a.token, "POST", {
    name: "Тихий Кит",
    password: "correct horse",
  });
  const { token, user } = (await res.json()) as any;
  assert.equal(user.id, a.id);
  assert.equal(user.guest, false);
  assert.equal(user.xp, 10);
  const pass = (await (await call("/api/passport/" + a.id)).json()) as any;
  assert.deepEqual(pass.stats, {
    games: 1,
    arts: 1,
    shared: 1,
    directions: 1,
    countries: 1,
    achievements: 2,
  });
  const art = (await (await call("/api/art/" + board, token)).json()) as any;
  assert.equal(Object.keys(art.people).length, 2);
  assert.ok(art.feedback.parts);
  assert.equal((await call(`/api/art/${board}/png`)).status, 200);
  assert.equal((await call(`/api/art/${board}/report`, b.token, "POST")).status, 204);
  assert.equal((await call("/api/art/" + board)).status, 410);
  assert.equal((await call(`/api/art/${board}/png`)).status, 404);
  await call("/api/me", token, "PATCH", { private: true });
  assert.equal((await call("/api/passport/" + a.id)).status, 403);
  assert.equal((await call("/api/passport/" + a.id, token)).status, 200);
});

test("solo: quests unlock in order, daily bonus is paid once", async (t) => {
  const { guest, call } = await boot(t);
  const a = await guest("Aru");
  const run = async (opts: object) => {
    a.s.emit("create", { mode: "solo", seconds: 60, ...opts });
    await a.phase("lobby");
    a.s.emit("start");
    await a.phase("create");
    await a.draw();
    a.submit();
    await a.phase("twist");
    const before = a.state.deadline;
    a.s.emit("extend");
    await a.until(() => a.state.deadline > before + 50000);
    a.submit();
    await a.phase("done");
    const xp = a.state.results.xp[a.id];
    await a.ask("leave", undefined, "closed");
    return xp;
  };
  assert.equal(
    await a.ask("create", { mode: "solo", quest: 2 }, "invalid"),
    "invalid",
  );
  assert.equal(await run({ quest: 1 }), 10);
  const solo = (await (await call("/api/solo", a.token)).json()) as any;
  assert.equal(solo.passed, 1);
  assert.ok(solo.quests[0].art);
  assert.equal(await run({ quest: 2 }), 10);
  assert.equal(await run({ daily: true }), 25);
  assert.equal(await run({ daily: true }), 10);
});

test("restart in the middle of the vote, and an old database", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "drazzy-"));
  const path = join(dir, "test.sqlite");
  const old = new DatabaseSync(path);
  old.exec(`CREATE TABLE users(id TEXT PRIMARY KEY,name TEXT,login TEXT UNIQUE,salt TEXT,pw BLOB,xp INTEGER DEFAULT 0);
   CREATE TABLE games(id TEXT PRIMARY KEY,stamp INTEGER,result TEXT);
   INSERT INTO users(id,name,xp) VALUES('veteran','Old',40);`);
  old
    .prepare("INSERT INTO games VALUES('g',5,?)")
    .run(
      JSON.stringify({
        id: "g",
        mode: "solo",
        theme: { source: "local", text: "X" },
        players: [],
        winners: ["b"],
        boards: [
          {
            id: "b",
            cuts: [1],
            lines: [{ uid: "veteran", color: "#000000", size: 2, points: [1, 1] }],
          },
        ],
      }),
    );
  old.close();
  let srv = await boot(t, path);
  t.after(async () => {
    await srv.close();
    rmSync(dir, { recursive: true, force: true });
  });
  const pass = (await (await srv.call("/api/passport/veteran")).json()) as any;
  assert.equal(pass.stats.arts, 1);
  const list = [];
  for (const n of ["A1", "A2"]) list.push(await srv.guest(n));
  list[0].s.emit("create", { mode: "gift", seconds: 60 });
  await list[0].phase("lobby");
  list[1].s.emit("join", list[0].state.code);
  await list[1].phase("lobby");
  list[0].s.emit("start");
  for (const p of ["create", "swap"]) {
    await all(list, p);
    await Promise.all(list.map((c) => c.draw()));
    list.forEach((c) => c.submit());
  }
  await all(list, "reveal");
  list[0].s.emit("skip");
  await all(list, "vote");
  const pick = list[0].state.gallery.find((b: any) => b.can).id;
  list[0].s.emit("vote", { nomination: "original", board: pick });
  await new Promise((r) => setTimeout(r, 100));
  await srv.close();
  srv = await boot(t, path);
  const back = await srv.connect(list[0].token, list[0].id);
  await back.phase("vote");
  assert.equal(back.state.votes.original, pick);
});
