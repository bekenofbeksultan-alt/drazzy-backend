import { DatabaseSync } from "node:sqlite";
import { randomBytes, createHash, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import express from "express";
export type User = { id: string; name: string };
const hash = (s: string) => createHash("sha256").update(s).digest("hex");
const secret = () => randomBytes(32).toString("hex");
const derive = promisify(scrypt);
export function accounts(path: string) {
  const db = new DatabaseSync(path);
  db.exec(`PRAGMA journal_mode=WAL;
 CREATE TABLE IF NOT EXISTS matches(code TEXT PRIMARY KEY, snapshot BLOB);
 CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY,name TEXT,login TEXT UNIQUE,salt TEXT,pw BLOB,xp INTEGER DEFAULT 0);
 CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,uid TEXT,expires INTEGER);
 CREATE TABLE IF NOT EXISTS games(id TEXT PRIMARY KEY,stamp INTEGER,result TEXT);
 CREATE TABLE IF NOT EXISTS members(uid TEXT,gid TEXT,PRIMARY KEY(uid,gid));`);
  const api = express();
  const rates = new Map<string, number>();
  const timer = setInterval(() => {
    rates.clear();
    db.prepare("DELETE FROM sessions WHERE expires<?").run(Date.now());
  }, 60000).unref();
  const user = (token: unknown) =>
    typeof token === "string" && token.length === 64
      ? (db
          .prepare(
            "SELECT id,name,xp FROM users JOIN sessions ON users.id=uid WHERE token=? AND expires>?",
          )
          .get(hash(token), Date.now()) as User | undefined)
      : undefined;
  const bearer = (r: express.Request) =>
    r.headers.authorization?.replace(/^Bearer /, "") || "";
  api.use((r, res, next) => {
    const origin = r.headers.origin;
    if (
      origin === process.env.ORIGIN ||
      (origin === "http://localhost:5173" && !process.env.ORIGIN)
    )
      res.set("Access-Control-Allow-Origin", origin);
    res.set("Access-Control-Allow-Headers", "Content-Type, Authorization");
    if (r.method === "OPTIONS") {
      res.sendStatus(204);
      return;
    }
    const ip = r.ip || "?";
    rates.set(ip, (rates.get(ip) || 0) + 1);
    if (rates.get(ip)! > 120) {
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
    if (
      !["register", "login", "guest"].includes(action) ||
      typeof name !== "string" ||
      !/^[\p{L}\p{N}_-]{2,24}$/u.test(name)
    ) {
      res.sendStatus(400);
      return;
    }
    let id = secret().slice(0, 24);
    if (action === "guest")
      db.prepare("INSERT INTO users(id,name) VALUES(?,?)").run(id, name);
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
      } else if (
        !db
          .prepare(
            "INSERT OR IGNORE INTO users(id,name,login,salt,pw) VALUES(?,?,?,?,?)",
          )
          .run(id, name, login, salt, pw).changes
      ) {
        res.sendStatus(409);
        return;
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
  function save(
    code: string,
    id: string,
    data: unknown,
    points: Map<string, number>,
  ) {
    db.exec("BEGIN");
    try {
      db.prepare("INSERT INTO games VALUES(?,?,?)").run(
        id,
        Date.now(),
        JSON.stringify(data),
      );
      for (const [uid, xp] of points) {
        db.prepare("INSERT INTO members VALUES(?,?)").run(uid, id);
        db.prepare("UPDATE users SET xp=xp+? WHERE id=?").run(xp, uid);
      }
      db.prepare("DELETE FROM matches WHERE code=?").run(code);
      db.exec("COMMIT");
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
  }
  return {
    api,
    user,
    save,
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
