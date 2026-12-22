import { DatabaseSync } from "node:sqlite";
import { randomBytes, createHash, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { createSocket } from "node:dgram";
import { networkInterfaces } from "node:os";
import { existsSync } from "node:fs";
import { join } from "node:path";
import express from "express";
import { png } from "./art.ts";
import { daily, day, quest } from "./texts.ts";
import {
  langs,
  steps,
  type Feedback,
  type Lang,
  type Me,
  type Results,
} from "./shared/protocol.ts";
export type User = Me;
type Meta = {
  mode: Results["mode"];
  theme?: string;
  twist?: string;
  steps: { kind: string; uids: string[] }[];
  authors: string[];
  nominations: string[];
  quest?: number;
};
type Art = {
  id: string;
  gid: string;
  idx: number;
  stamp: number;
  hidden: number;
  meta: string;
};
const hash = (s: string) => createHash("sha256").update(s).digest("hex");
const secret = () => randomBytes(32).toString("hex");
const derive = promisify(scrypt);
const nameRule = /^(?=.{2,24}$)[\p{L}\p{N}_-]+(?: [\p{L}\p{N}_-]+)*$/u;
const rude =
  /ху[йеяё]|пизд|бляд|бля$|еба[нлт]|ебуч|мудак|пидор|қотақ|котак|сігейін|fuck|shit|cunt|nigg|bitch/iu;
export const dailyReward = 15;
export const isRude = (text: string) => rude.test(text);
/** null when the name is fine, otherwise the HTTP status to answer with. */
export const badName = (name: unknown) =>
  typeof name !== "string" || !nameRule.test(name)
    ? 400
    : rude.test(name.replace(/[\s_-]/g, ""))
      ? 422
      : null;
/** Address of this computer on the network its default route goes through.
 *  A list of interfaces is not enough: VirtualBox and WSL adapters look real.
 *  Connecting a UDP socket only picks a route, nothing is sent. */
function lan() {
  return new Promise<string | null>((resolve) => {
    const s = createSocket("udp4");
    const done = (ip?: string) => {
      s.close();
      resolve(ip && ip !== "0.0.0.0" ? ip : guess());
    };
    s.once("error", () => done());
    s.connect(53, "192.0.2.1", () => done(s.address().address));
  });
}
const guess = () =>
  Object.values(networkInterfaces())
    .flatMap((list) => list || [])
    .find((a) => a.family === "IPv4" && !a.internal)?.address || null;
function describe(r: Results, i: number): Meta {
  const b = r.boards[i],
    s = steps(r.mode, b);
  return {
    mode: r.mode,
    theme: b.idea || r.theme?.text,
    twist: b.twist?.text,
    steps: s.map(({ kind, uids }) => ({ kind, uids })),
    authors: [...new Set(s.flatMap((x) => x.uids))],
    nominations: r.nominations
      ? r.nominations.filter((n) => n.board === b.id).map((n) => n.key)
      : r.winners.includes(b.id)
        ? ["audience"]
        : [],
    quest: r.quest,
  };
}
export function accounts(
  path: string,
  room: (code: string) => unknown = () => undefined,
) {
  const db = new DatabaseSync(path);
  db.exec(`PRAGMA journal_mode=WAL;
 CREATE TABLE IF NOT EXISTS matches(code TEXT PRIMARY KEY, snapshot BLOB);
 CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY,name TEXT,login TEXT UNIQUE,salt TEXT,pw BLOB,xp INTEGER DEFAULT 0);
 CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,uid TEXT,expires INTEGER);
 CREATE TABLE IF NOT EXISTS games(id TEXT PRIMARY KEY,stamp INTEGER,result TEXT);
 CREATE TABLE IF NOT EXISTS members(uid TEXT,gid TEXT,PRIMARY KEY(uid,gid));
 CREATE TABLE IF NOT EXISTS arts(id TEXT PRIMARY KEY,gid TEXT,idx INTEGER,stamp INTEGER,hidden INTEGER DEFAULT 0,meta TEXT);
 CREATE TABLE IF NOT EXISTS authors(uid TEXT,aid TEXT,PRIMARY KEY(uid,aid));
 CREATE TABLE IF NOT EXISTS feedback(uid TEXT,aid TEXT,data TEXT,PRIMARY KEY(uid,aid));
 CREATE TABLE IF NOT EXISTS reports(uid TEXT,aid TEXT,stamp INTEGER,PRIMARY KEY(uid,aid));`);
  const have = new Set(
    db
      .prepare("PRAGMA table_info(users)")
      .all()
      .map((c) => c.name),
  );
  for (const [name, type] of [
    ["avatar", "INTEGER DEFAULT 0"],
    ["country", "TEXT DEFAULT ''"],
    ["private", "INTEGER DEFAULT 0"],
    ["created", "INTEGER DEFAULT 0"],
    ["quest", "INTEGER DEFAULT 0"],
    ["daily", "TEXT DEFAULT ''"],
  ])
    if (!have.has(name)) db.exec(`ALTER TABLE users ADD COLUMN ${name} ${type}`);
  function index(r: Results, stamp: number) {
    r.boards.forEach((b, i) => {
      if (!b.lines.length) return;
      const meta = describe(r, i);
      db.prepare("INSERT OR IGNORE INTO arts VALUES(?,?,?,?,?,?)").run(
        b.id,
        r.id,
        i,
        stamp,
        b.hidden ? 1 : 0,
        JSON.stringify(meta),
      );
      for (const uid of meta.authors)
        db.prepare("INSERT OR IGNORE INTO authors VALUES(?,?)").run(uid, b.id);
    });
  }
  function atomic(fn: () => void) {
    db.exec("BEGIN");
    try {
      fn();
      db.exec("COMMIT");
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
  }
  // Games saved before the gallery existed. user_version makes it run once.
  if (!db.prepare("PRAGMA user_version").get()!.user_version)
    atomic(() => {
      for (const g of db.prepare("SELECT stamp,result FROM games").all())
        index(JSON.parse(g.result as string), g.stamp as number);
      db.exec("PRAGMA user_version=1");
    });
  const api = express();
  const rates = new Map<string, number>();
  const timer = setInterval(() => {
    rates.clear();
    db.prepare("DELETE FROM sessions WHERE expires<?").run(Date.now());
  }, 60000).unref();
  function shape(row: any): User {
    return {
      id: row.id,
      name: row.name,
      xp: row.xp,
      avatar: row.avatar,
      country: row.country,
      quest: row.quest,
      private: !!row.private,
      guest: !row.login,
    };
  }
  const byId = (id: string) => {
    const row = db.prepare("SELECT * FROM users WHERE id=?").get(id);
    return row && shape(row);
  };
  const user = (token: unknown) => {
    if (typeof token !== "string" || token.length !== 64) return;
    const row = db
      .prepare(
        "SELECT users.* FROM users JOIN sessions ON users.id=uid WHERE token=? AND expires>?",
      )
      .get(hash(token), Date.now());
    return row && shape(row);
  };
  const bearer = (r: express.Request) =>
    r.headers.authorization?.replace(/^Bearer /, "") || "";
  const langOf = (r: express.Request): Lang =>
    langs.find((l) => l === r.query.lang) || "ru";
  const people = (ids: string[]) =>
    Object.fromEntries(
      ids.flatMap((id) => {
        const u = byId(id);
        return u
          ? [[id, { id, name: u.name, avatar: u.avatar, country: u.country }]]
          : [];
      }),
    );
  function allow(key: string, max: number) {
    const n = (rates.get(key) || 0) + 1;
    rates.set(key, n);
    return n <= max;
  }
  const dist = join(import.meta.dirname, "web", "dist");
  if (existsSync(dist)) api.use(express.static(dist));
  api.use((r, res, next) => {
    const origin = r.headers.origin;
    if (
      origin === process.env.ORIGIN ||
      (origin === "http://localhost:5173" && !process.env.ORIGIN)
    )
      res.set("Access-Control-Allow-Origin", origin);
    res.set("Access-Control-Allow-Headers", "Content-Type, Authorization");
    res.set("Access-Control-Allow-Methods", "GET, POST, PATCH");
    if (r.method === "OPTIONS") {
      res.sendStatus(204);
      return;
    }
    const ip = r.ip || "?";
    // A whole class can share one address, so only sign-ins stay strict.
    if (
      !allow(ip, 900) ||
      (r.path.startsWith("/api/auth/") && !allow("auth " + ip, 120))
    ) {
      res.sendStatus(429);
      return;
    }
    next();
  });
  api.get("/health", (_, res) => {
    res.send("ok");
  });
  api.use(express.json({ limit: "8kb" }));
  api.post("/api/auth/:action", async (r, res) => {
    const { action } = r.params;
    const { name, password } = r.body || {};
    if (action === "logout") {
      const token = bearer(r);
      db.prepare("DELETE FROM sessions WHERE token=?").run(hash(token));
      res.sendStatus(204);
      return;
    }
    const bad = ["register", "login", "guest"].includes(action)
      ? badName(name)
      : 400;
    if (bad) {
      res.sendStatus(bad);
      return;
    }
    let id = secret().slice(0, 24);
    if (action === "guest")
      db.prepare("INSERT INTO users(id,name,created) VALUES(?,?,?)").run(
        id,
        name,
        Date.now(),
      );
    else {
      if (
        typeof password !== "string" ||
        password.length < 10 ||
        password.length > 128
      ) {
        res.sendStatus(400);
        return;
      }
      const login = name.toLowerCase();
      const row = db.prepare("SELECT * FROM users WHERE login=?").get(login) as
        { salt: string; pw: Uint8Array; id: string } | undefined;
      const salt = row?.salt || secret();
      const pw = (await derive(password, salt, 64)) as Buffer;
      if (action === "login") {
        if (!row || !timingSafeEqual(row.pw, pw)) {
          res.sendStatus(401);
          return;
        }
        id = row.id;
      } else {
        if (row) {
          res.sendStatus(409);
          return;
        }
        // A guest who registers keeps the same id, XP and drawings.
        const guest = user(bearer(r));
        const done = guest?.guest
          ? db
              .prepare(
                "UPDATE OR IGNORE users SET name=?,login=?,salt=?,pw=? WHERE id=? AND login IS NULL",
              )
              .run(name, login, salt, pw, (id = guest.id))
          : db
              .prepare(
                "INSERT OR IGNORE INTO users(id,name,login,salt,pw,created) VALUES(?,?,?,?,?,?)",
              )
              .run(id, name, login, salt, pw, Date.now());
        if (!done.changes) {
          res.sendStatus(409);
          return;
        }
      }
    }
    const token = secret();
    db.prepare("INSERT INTO sessions VALUES(?,?,?)").run(
      hash(token),
      id,
      Date.now() + 86400000,
    );
    res.json({ token, user: user(token) });
  });
  api.get("/api/me", (r, res) => {
    const u = user(bearer(r));
    if (!u) {
      res.sendStatus(401);
      return;
    }
    res.json({
      ...u,
      games: db
        .prepare(
          "SELECT gid,stamp FROM members JOIN games ON games.id=gid WHERE uid=? ORDER BY stamp DESC LIMIT 30",
        )
        .all(u.id),
    });
  });
  api.patch("/api/me", (r, res) => {
    const u = user(bearer(r));
    if (!u) {
      res.sendStatus(401);
      return;
    }
    const v = { ...u, ...r.body };
    const bad = badName(v.name);
    if (
      bad ||
      !Number.isInteger(v.avatar) ||
      v.avatar < 0 ||
      v.avatar > 11 ||
      typeof v.country !== "string" ||
      !/^([A-Z]{2})?$/.test(v.country) ||
      typeof v.private !== "boolean"
    ) {
      res.sendStatus(bad || 400);
      return;
    }
    db.prepare(
      "UPDATE users SET name=?,avatar=?,country=?,private=? WHERE id=?",
    ).run(v.name, v.avatar, v.country, v.private ? 1 : 0, u.id);
    res.json(byId(u.id));
  });
  api.get("/api/games/:id", (r, res) => {
    const u = user(bearer(r));
    const g =
      u &&
      db
        .prepare(
          "SELECT result FROM games JOIN members ON games.id=gid WHERE uid=? AND gid=?",
        )
        .get(u.id, r.params.id);
    if (!g) {
      res.sendStatus(404);
      return;
    }
    res.type("json").send(g.result);
  });
  api.get("/api/rooms/:pin", (r, res) => {
    const info = room(r.params.pin);
    if (info) res.json(info);
    else res.sendStatus(404);
  });
  api.get("/api/config", async (_, res) => {
    res.json({ publicUrl: process.env.PUBLIC_URL || null, lan: await lan() });
  });
  api.get("/api/daily", (r, res) => {
    const u = user(bearer(r));
    const row =
      u && db.prepare("SELECT daily FROM users WHERE id=?").get(u.id);
    res.json({
      text: daily(langOf(r)),
      reward: dailyReward,
      done: row?.daily === day(),
    });
  });
  const artsOf = (uid: string) =>
    (
      db
        .prepare(
          "SELECT arts.* FROM authors JOIN arts ON arts.id=aid WHERE uid=? ORDER BY stamp DESC",
        )
        .all(uid) as Art[]
    ).map((a) => ({ ...a, meta: JSON.parse(a.meta) as Meta }));
  api.get("/api/solo", (r, res) => {
    const u = user(bearer(r));
    const passed = u?.quest || 0;
    const mine = u ? artsOf(u.id) : [];
    res.json({
      passed,
      quests: Array.from({ length: passed + 4 }, (_, i) => ({
        n: i + 1,
        text: quest(i + 1, langOf(r)),
        art: mine.find((a) => a.meta.quest === i + 1 && !a.hidden)?.id,
      })),
    });
  });
  api.get("/api/passport/:id", (r, res) => {
    const me = user(bearer(r)),
      u = byId(r.params.id);
    if (!u) {
      res.sendStatus(404);
      return;
    }
    const own = me?.id === u.id;
    if (u.private && !own) {
      res.sendStatus(403);
      return;
    }
    const all = artsOf(u.id),
      arts = all.filter((a) => own || !a.hidden),
      shared = all.filter((a) => a.meta.authors.length > 1);
    const others = new Set(shared.flatMap((a) => a.meta.authors));
    others.delete(u.id);
    const countries = new Set(
      [...others].flatMap((id) => byId(id)?.country || []),
    );
    const started = (a: (typeof all)[number]) =>
      !!a.meta.steps[0]?.uids.includes(u.id);
    const twists = all.filter((a) =>
      a.meta.steps.some((s) => s.kind === "twist" && s.uids.includes(u.id)),
    ).length;
    const count = (n: number, of: number) => ({ n: Math.min(n, of), of });
    const achievements = {
      first: count(all.length, 1),
      coauthor: count(shared.length, 1),
      giver: count(shared.filter(started).length, 3),
      twists: count(twists, 10),
      nominee: count(all.filter((a) => a.meta.nominations.length).length, 1),
      world: count(countries.size, 2),
    };
    const { created } = db
      .prepare("SELECT created FROM users WHERE id=?")
      .get(u.id) as { created: number };
    res.json({
      user: {
        id: u.id,
        name: u.name,
        avatar: u.avatar,
        country: u.country,
        xp: u.xp,
        private: u.private,
        guest: u.guest,
      },
      own,
      since: created || all.at(-1)?.stamp || null,
      stats: {
        games: db
          .prepare("SELECT count(*) AS n FROM members WHERE uid=?")
          .get(u.id)!.n,
        arts: all.length,
        shared: shared.length,
        directions: all.length ? 1 : 0,
        countries: countries.size,
        achievements: Object.values(achievements).filter((a) => a.n === a.of)
          .length,
      },
      achievements,
      arts: arts.slice(0, 120).map((a) => ({
        id: a.id,
        stamp: a.stamp,
        hidden: !!a.hidden,
        theme: a.meta.theme,
        started: started(a),
        shared: a.meta.authors.length > 1,
        nominations: a.meta.nominations,
      })),
    });
  });
  function art(id: string) {
    const a = db.prepare("SELECT * FROM arts WHERE id=?").get(id) as
      Art | undefined;
    if (!a) return;
    const g = db.prepare("SELECT result FROM games WHERE id=?").get(a.gid)!;
    const result = JSON.parse(g.result as string) as Results;
    return { ...a, meta: JSON.parse(a.meta) as Meta, board: result.boards[a.idx] };
  }
  const pictures = new Map<string, Buffer>();
  api.get("/api/art/:id/png", (r, res) => {
    const { id } = r.params;
    const row = db.prepare("SELECT hidden FROM arts WHERE id=?").get(id);
    if (!row || row.hidden) {
      res.sendStatus(404);
      return;
    }
    let data = pictures.get(id);
    if (!data) {
      data = png(art(id)!.board.lines);
      if (pictures.size >= 300) pictures.delete(pictures.keys().next().value!);
      pictures.set(id, data);
    }
    res.set("Cache-Control", "private, max-age=600").type("png").send(data);
  });
  const authored = (aid: string, uid?: string) =>
    !!uid &&
    !!db.prepare("SELECT 1 FROM authors WHERE uid=? AND aid=?").get(uid, aid);
  api.get("/api/art/:id", (r, res) => {
    const me = user(bearer(r)),
      a = art(r.params.id);
    if (!a || (a.hidden && !authored(a.id, me?.id))) {
      res.sendStatus(a ? 410 : 404);
      return;
    }
    const f =
      me &&
      db
        .prepare("SELECT data FROM feedback WHERE uid=? AND aid=?")
        .get(me.id, a.id);
    res.json({
      id: a.id,
      stamp: a.stamp,
      hidden: !!a.hidden,
      mode: a.meta.mode,
      theme: a.meta.theme,
      twist: a.meta.twist,
      nominations: a.meta.nominations,
      board: a.board,
      people: people(a.meta.authors),
      feedback: f && JSON.parse(f.data as string),
    });
  });
  api.post("/api/art/:id/report", (r, res) => {
    const u = user(bearer(r));
    if (!u) {
      res.sendStatus(401);
      return;
    }
    const known = db
      .prepare("SELECT 1 FROM arts WHERE id=?")
      .get(r.params.id);
    if (!known) {
      res.sendStatus(404);
      return;
    }
    report(u.id, r.params.id);
    db.prepare("UPDATE arts SET hidden=1 WHERE id=?").run(r.params.id);
    res.sendStatus(204);
  });
  if (existsSync(dist))
    api.get(/^\/(?!api\/|socket\.io\/)[^.]*$/, (_, res) => {
      res.sendFile(join(dist, "index.html"));
    });
  function report(uid: string, aid: string) {
    db.prepare("INSERT OR IGNORE INTO reports VALUES(?,?,?)").run(
      uid,
      aid,
      Date.now(),
    );
  }
  function save(code: string, data: Results, points: Map<string, number>) {
    atomic(() => {
      const stamp = Date.now();
      db.prepare("INSERT INTO games VALUES(?,?,?)").run(
        data.id,
        stamp,
        JSON.stringify(data),
      );
      for (const [uid, xp] of points) {
        db.prepare("INSERT INTO members VALUES(?,?)").run(uid, data.id);
        db.prepare("UPDATE users SET xp=xp+? WHERE id=?").run(xp, uid);
        if (xp && data.quest)
          db.prepare("UPDATE users SET quest=max(quest,?) WHERE id=?").run(
            data.quest,
            uid,
          );
        if (xp && data.daily)
          db.prepare("UPDATE users SET daily=? WHERE id=?").run(day(), uid);
      }
      index(data, stamp);
      db.prepare("DELETE FROM matches WHERE code=?").run(code);
    });
  }
  return {
    api,
    user,
    save,
    report,
    dailyDone: (uid: string) =>
      db.prepare("SELECT daily FROM users WHERE id=?").get(uid)?.daily ===
      day(),
    feedback: (uid: string, aid: string, data: Feedback) =>
      db
        .prepare("INSERT OR REPLACE INTO feedback VALUES(?,?,?)")
        .run(uid, aid, JSON.stringify(data)),
    drop: (code: string) =>
      db.prepare("DELETE FROM matches WHERE code=?").run(code),
    checkpoint: (code: string, data: Uint8Array) =>
      db.prepare("INSERT OR REPLACE INTO matches VALUES(?,?)").run(code, data),
    matches: () =>
      db
        .prepare("SELECT snapshot FROM matches")
        .all()
        .map((x) => x.snapshot as Uint8Array),
    close: () => {
      clearInterval(timer);
      db.close();
    },
  };
}
