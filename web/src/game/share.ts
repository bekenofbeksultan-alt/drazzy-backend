import { steps, type Board, type Mode } from "../../../shared/protocol.ts";
import { Raster } from "../../../shared/raster.ts";
import { tongue, type T } from "../i18n/index.tsx";
import { stepKey } from "./Replay.tsx";
function wrap(c: CanvasRenderingContext2D, text: string, width: number) {
  const out = [""];
  for (const word of text.split(" ")) {
    const next = (out.at(-1) + " " + word).trim();
    if (c.measureText(next).width > width && out.at(-1)) out.push(word);
    else out[out.length - 1] = next;
  }
  return out;
}
/** A 1080×1920 picture for stories: the theme and how the drawing changed. */
async function story(mode: Mode, board: Board, theme: string, t: T) {
  const voice = tongue(theme) ? "Onest" : "Unbounded";
  await Promise.all([`700 56px ${voice}`, "700 30px Onest", '32px "Press Start 2P"'].map((f) => document.fonts.load(f, theme + "DRAZZY")));
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1920;
  const c = canvas.getContext("2d")!;
  c.fillStyle = "#0D0714";
  c.fillRect(0, 0, 1080, 1920);
  c.fillStyle = "#F1EEF7";
  c.font = `700 56px ${voice}, sans-serif`;
  c.textBaseline = "top";
  const title = wrap(c, theme, 940).slice(0, 4);
  title.forEach((l, i) => c.fillText(l, 70, 90 + i * 68));
  const top = 90 + title.length * 68 + 50;
  const list = steps(mode, board);
  const raster = new Raster(2),
    sheet = document.createElement("canvas");
  sheet.width = sheet.height = raster.side;
  const small = list.length > 1 ? 300 : 0;
  const big = Math.min(940, 1920 - top - 220 - (small ? small + 90 : 0));
  let drawn = 0;
  list.forEach((s, i) => {
    while (drawn < s.to) raster.add(board.lines[drawn++]);
    sheet.getContext("2d")!.putImageData(new ImageData(raster.bytes, raster.side, raster.side), 0, 0);
    if (small) {
      const x = 70 + i * (small + 20),
        y = top + big + 70;
      c.drawImage(sheet, x, y, small, small);
      c.fillStyle = "#A38AF2";
      c.font = "700 26px Onest, sans-serif";
      c.fillText(`${i + 1} · ${t(stepKey[s.kind])}`, x, y - 42);
    }
    if (i === list.length - 1) c.drawImage(sheet, 70, top, big, big);
  });
  c.fillStyle = "#B3ADC2";
  c.font = '32px "Press Start 2P", monospace';
  c.fillText("DRAZZY", 70, 1920 - 100);
  return new Promise<Blob>((ok) => canvas.toBlob((b) => ok(b!), "image/png"));
}
export function save(blob: Blob, name: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
export async function share(mode: Mode, board: Board, theme: string, t: T) {
  const file = new File([await story(mode, board, theme, t)], "drazzy.png", { type: "image/png" });
  if (navigator.canShare?.({ files: [file] }))
    await navigator.share({ files: [file], title: "DRAZZY" }).catch(() => {});
  else save(file, "drazzy-story.png");
}
export function download(board: Board) {
  const raster = new Raster(2),
    canvas = document.createElement("canvas");
  for (const l of board.lines) raster.add(l);
  canvas.width = canvas.height = raster.side;
  canvas.getContext("2d")!.putImageData(new ImageData(raster.bytes, raster.side, raster.side), 0, 0);
  canvas.toBlob((b) => b && save(b, "drazzy.png"));
}
