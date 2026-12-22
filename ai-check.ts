// Run before the show: does the key work, does the model see pictures, how fast is it?
import { director, render } from "./art.ts";
if (!process.env.GEMINI_API_KEY || !process.env.GEMINI_MODEL) {
  console.log("Нет GEMINI_API_KEY или GEMINI_MODEL в .env. Игра возьмёт готовые тексты.");
  process.exit(1);
}
const ask = director(true);
const house = [
  [120, 400, 120, 220, 256, 100, 392, 220, 392, 400, 120, 400],
  [220, 400, 220, 300, 290, 300, 290, 400],
].map((points) => ({ color: "#1d1b26", size: 8, points }));
const image = render(house);
const idea = { idea: true, theme: "Кафе в юрте", lang: "ru" as const };
const results = await Promise.all(
  (["question", "twist", "look", "feedback"] as const).map(async (kind) => {
    const from = Date.now();
    const a = await ask(kind as "twist", kind === "look" ? { image, lang: "ru" } : { ...idea, image });
    console.log(`${a.source === "gemini" ? "OK    " : "ОШИБКА"} ${kind}, ${((Date.now() - from) / 1000).toFixed(1)} с: ${a.text}`);
    return a.source === "gemini";
  }),
);
const ok = results.every(Boolean);
console.log(ok ? "Gemini работает." : "Gemini ответил не на всё. Причина в строках выше: 400 или 403 ключ, 404 имя модели, 429 лимит.");
process.exit(ok ? 0 : 1);
