import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
// A stand-in for Google: records requests, and answers like the real API.
test("gemini: low thinking, a blind look, a model without the setting", async () => {
  const seen: any[] = [];
  let picky = false;
  const server = createServer(async (req, res) => {
    let raw = "";
    for await (const part of req) raw += part;
    const body = JSON.parse(raw);
    seen.push(body);
    res.setHeader("content-type", "application/json");
    if (picky && body.generationConfig.thinkingConfig) {
      res.statusCode = 400;
      return res.end('{"error":{"code":400,"message":"no thinking","status":"INVALID_ARGUMENT"}}');
    }
    res.end(JSON.stringify({ candidates: [{ content: { role: "model", parts: [{ text: "Вижу дом с дверью" }] } }] }));
  }).listen(0, "127.0.0.1");
  await once(server, "listening");
  process.env.GOOGLE_GEMINI_BASE_URL = "http://127.0.0.1:" + (server.address() as AddressInfo).port;
  process.env.GEMINI_API_KEY = "test";
  process.env.GEMINI_MODEL = "gemini-3.8-flash";
  try {
    const { director } = await import("./art.ts");
    const ask = director(true);
    const look = await ask("look", { image: "AAAA", lang: "ru" });
    assert.deepEqual(look, { source: "gemini", text: "Вижу дом с дверью" });
    assert.equal(seen[0].generationConfig.thinkingConfig.thinkingLevel, "LOW");
    assert.ok(seen[0].generationConfig.maxOutputTokens >= 2048);
    assert.ok(seen[0].contents[0].parts.some((p: any) => p.inlineData));
    assert.doesNotMatch(JSON.stringify(seen[0].contents), /Тема рисунка/);
    picky = true;
    assert.equal((await ask("question", { idea: true, theme: "Кафе в юрте" })).source, "gemini");
    assert.equal(seen.length, 3);
    assert.equal((await ask("question", {})).source, "gemini");
    assert.equal(seen.length, 4);
  } finally {
    server.close();
    server.closeAllConnections();
    delete process.env.GOOGLE_GEMINI_BASE_URL;
    delete process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_MODEL;
  }
});
