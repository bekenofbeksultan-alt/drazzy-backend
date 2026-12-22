import test from "node:test";
import assert from "node:assert/strict";
import { io, type Socket } from "socket.io-client";
import { app } from "./server.ts";
import { once } from "node:events";
import { render } from "./art.ts";
import { PNG } from "pngjs";
function wait(s: Socket, key: string, fn = (v: any) => true) {
  return new Promise<any>((resolve, reject) => {
    const t = setTimeout(() => reject(Error(key + " timeout")), 8000);
    function cb(v: any) {
      if (fn(v)) {
        clearTimeout(t);
        s.off(key, cb);
        resolve(v);
      }
    }
    s.on(key, cb);
  });
}
test("image", () => {
  const p = PNG.sync.read(
    Buffer.from(
      render([{ uid: "x", color: "#ff0000", size: 2, points: [0, 0, 50, 50] }]),
      "base64",
    ),
  );
  assert.equal(p.data[1], 0);
});
for (const [mode, n] of Object.entries({
  solo: 1,
  duo: 2,
  gift: 2,
  battle: 3,
  team: 6,
  chaos: 3,
})) {
  test(mode, async (t) => {
    const server = app(":memory:", false);
    const http = server.io.httpServer;
    http.listen(0);
    await once(http, "listening");
    const addr = http.address();
    if (!addr || typeof addr === "string") throw Error();
    const url = "http://localhost:" + addr.port;
    const post = (
      a: string,
      name: string,
      password = "test-example-password",
    ) =>
      fetch(url + "/api/auth/" + a, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, password }),
      });
    const get = (path: string, token: string) =>
      fetch(url + path, { headers: { Authorization: "Bearer " + token } });
    const clients: Socket[] = [],
      tokens: string[] = [];
    t.after(async () => {
      clients.forEach((s) => s.close());
      await server.close();
    });
    assert.equal((await fetch(url + "/health")).status, 200);
    if (n === 1) {
      assert.equal((await post("register", "test")).status, 200);
      assert.equal((await post("login", "test", "wrong-password")).status, 401);
      assert.equal((await post("login", "test")).status, 200);
    }
    function connect(token: string) {
      return io(url, { auth: { token }, forceNew: true, reconnection: false });
    }
    for (let i = 0; i < n; i++) {
      const { token } = (await (await post("guest", "User" + i)).json()) as any;
      tokens.push(token);
      clients.push(connect(token));
      await wait(clients[i], "connect");
    }
    const host = clients[0];
    host.emit("create", { mode, seconds: 5, demo: mode === "chaos" });
    const { code, judgeTicket } = await wait(host, "state");
    for (const s of clients.slice(1)) {
      s.emit("join", code);
      await wait(s, "state");
    }
    let judge: Socket | undefined;
    if (mode === "team" || mode === "chaos") {
      const guest = (await (await post("guest", "judge")).json()) as any;
      judge = connect(guest.token);
      t.after(() => {
        judge?.close();
      });
      await wait(judge, "connect");
      judge.emit("judge", { code, ticket: judgeTicket });
      await wait(judge, "state");
    }
    if (n > 1) {
      clients[1].emit("start");
      await wait(clients[1], "invalid");
    }
    const phase = (p: string) =>
      Promise.all(clients.map((s) => wait(s, "state", (x) => x.phase === p)));
    const first = phase("create");
    host.emit("start");
    let states = await first;
    const origin = states[0].board.id;
    const watching =
      mode === "chaos" && judge ? wait(judge, "watch:stroke") : null;
    if (mode === "chaos") {
      assert.equal(states[0].demo, true);
      judge!.emit("submit", { board: origin, phase: "create" });
      await wait(judge!, "invalid");
      host.emit("reaction", "🔥");
      assert.equal((await wait(judge!, "reaction")).emoji, "🔥");
      host.emit("reaction", "unexpected");
      await wait(host, "invalid");
    }
    for (const p of [
      "create",
      ...(["chaos", "gift"].includes(mode) ? ["swap"] : []),
      ...(mode === "chaos" ? ["twist"] : []),
    ]) {
      if (p === "swap") assert.notEqual(origin, states[0].board.id);
      for (const [i, s] of clients.entries()) {
        const board = states[i].board.id;
        s.emit("stroke", {
          phase: p,
          board,
          color: "#12ff00",
          size: 3,
          points: [4, 5, 20, 30],
        });
        await wait(s, "stroke", (v) => v.uid === states[i].players[i].id);
      }
      if (mode === "duo") {
        clients[1].close();
        clients[1] = connect(tokens[1]);
        assert.equal((await wait(clients[1], "state")).board.lines.length, 2);
      }
      if (mode === "solo") {
        host.emit("hint");
        assert.equal((await wait(host, "hint")).source, "local");
      }
      const next = phase(
        p === "create" && ["gift", "chaos"].includes(mode)
          ? "swap"
          : p === "swap" && mode === "chaos"
            ? "twist"
            : ["team", "battle"].includes(mode)
              ? "vote"
              : ["gift", "chaos"].includes(mode)
                ? "reveal"
                : "done",
      );
      if (mode !== "solo")
        clients.forEach((s, i) =>
          s.emit("submit", { phase: p, board: states[i].board.id }),
        );
      states = await next;
    }
    if (states[0].phase === "reveal") {
      const vote = phase("vote");
      host.emit("skip");
      states = await vote;
      const done = phase("done");
      clients.forEach((s, i) => {
        const pick = states[i].gallery.find((b: any) => b.can).id;
        for (const nomination of ["original", "transform", "improv"])
          s.emit("vote", { nomination, board: pick });
      });
      states = await done;
      assert.ok(states[0].results.nominations.length >= 3);
    } else if (states[0].phase === "vote") {
      const gallery = states[0].gallery;
      host.emit("vote", gallery[0].id);
      await wait(host, "invalid");
      const done = phase("done");
      judge?.emit("vote", gallery[0].id);
      clients.forEach((s, i) =>
        s.emit("vote", gallery[(i + 1) % gallery.length].id),
      );
      states = await done;
    }
    const result = states[0].results;
    if (mode === "team")
      assert.deepEqual(result.winners, [result.boards[0].id]);
    assert.ok(result.boards[0].lines.length);
    assert.equal((await get("/api/games/" + result.id, tokens[0])).status, 200);
    const outsider = (await (await post("guest", "outsider")).json()) as any;
    assert.equal(
      (await get("/api/games/" + result.id, outsider.token)).status,
      404,
    );
    host.emit("feedback", result.boards[0].id);
    await wait(host, "feedback");
    if (watching) assert.equal((await watching).board, origin);
    if (mode === "chaos") assert.equal(result.recap.continued, n);
    host.emit("replay", origin);
    const replay = await wait(host, "replay");
    assert.match(replay.svg, /<animate /);
    assert.match(replay.svg, /User0/);
    if (n > 1) {
      clients[1].emit("rematch");
      await wait(clients[1], "invalid");
    }
    const lobby = phase("lobby");
    host.emit("rematch");
    assert.equal((await lobby)[0].code, code);
    const again = phase("create");
    host.emit("start");
    assert.notEqual((await again)[0].board.id, origin);
    assert.equal((await get("/api/games/" + result.id, tokens[0])).status, 200);
  });
}

import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
test("SQLite: duo survives restart and awards XP once", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "drazzy-"));
  async function boot() {
    const a = app(join(dir, "test.sqlite"), false);
    const h = a.io.httpServer;
    h.listen(0);
    await once(h, "listening");
    const addr = h.address();
    if (!addr || typeof addr === "string") throw Error();
    return { a, url: "http://127.0.0.1:" + addr.port };
  }
  let server = await boot();
  const sockets: Socket[] = [];
  t.after(async () => {
    sockets.forEach((s) => s.close());
    await server.a.close();
    rmSync(dir, { recursive: true, force: true });
  });
  const tokens: string[] = [];
  for (const name of ["Dara", "Kira"]) {
    const res = await fetch(server.url + "/api/auth/guest", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    });
    tokens.push(((await res.json()) as any).token);
  }
  function connect(i: number) {
    const s = io(server.url, {
      auth: { token: tokens[i] },
      reconnection: false,
      forceNew: true,
    });
    sockets.push(s);
    return s;
  }
  const a = connect(0),
    b = connect(1);
  a.emit("create", { mode: "duo", seconds: 60 });
  const { code } = await wait(a, "state");
  b.emit("join", code);
  await wait(b, "state");
  a.emit("start");
  const { board } = await wait(a, "state", (x) => x.phase === "create");
  const move = { board: board.id, phase: "create" };
  a.emit("stroke", {
    ...move,
    color: "#123456",
    size: 3,
    points: [0, 1, 2, 3],
  });
  await wait(a, "stroke");
  await server.a.close();
  server = await boot();
  const x = connect(0);
  const restored = await wait(x, "state");
  assert.equal(restored.code, code);
  assert.equal(restored.board.lines.length, 1);
  const y = connect(1);
  await wait(y, "state");
  const done = wait(x, "state", (s) => s.phase === "done");
  x.emit("submit", move);
  y.emit("submit", move);
  const match = (await done).results.id;
  await server.a.close();
  server = await boot();
  const me = (await (
    await fetch(server.url + "/api/me", {
      headers: { authorization: "Bearer " + tokens[0] },
    })
  ).json()) as any;
  assert.equal(me.xp, 10);
  assert.deepEqual(
    me.games.map((g: any) => g.gid),
    [match],
  );
});
