import type { Board } from "../../../shared/protocol.ts";
import type { Stroke, Tool } from "../../../shared/raster.ts";
// A sample for the landing page: a night city, someone adds life, then it floods.
const lines: Stroke[] = [];
const cuts: number[] = [];
let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5) * 2;
/** A slightly shaky polyline, the way a hand draws it. */
function draw(color: string, size: number, path: number[], tool?: Tool) {
  const points: number[] = [];
  const put = (x: number, y: number) =>
    points.push(...[x, y].map((v) => Math.max(0, Math.min(511, Math.round(v)))));
  put(path[0], path[1]);
  for (let i = 2; i < path.length; i += 2) {
    const [x0, y0, x1, y1] = path.slice(i - 2, i + 2);
    const n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / 22));
    for (let k = 1; k <= n; k++)
      put(x0 + ((x1 - x0) * k) / n + rnd() * 1.6, y0 + ((y1 - y0) * k) / n + rnd() * 1.6);
  }
  for (let i = 0; i < points.length - 2 || !i; i += 6)
    lines.push({ color, size, points: points.slice(i, i + 8), tool, stage: cuts.length });
}
const fill = (color: string, x: number, y: number) =>
  lines.push({ color, size: 1, points: [x, y], tool: "fill", stage: cuts.length });
function loop(cx: number, cy: number, rx: number, ry = rx) {
  const p: number[] = [];
  for (let a = 0; a <= 16; a++)
    p.push(cx + rx * Math.cos((a * Math.PI) / 8), cy + ry * Math.sin((a * Math.PI) / 8));
  return p;
}
const ink = "#1d1b26";
draw(ink, 6, [0, 420, 512, 412]);
draw(ink, 6, [50, 418, 50, 250, 130, 250, 130, 418]);
draw(ink, 6, [160, 416, 160, 170, 205, 125, 250, 170, 250, 416]);
draw(ink, 6, [285, 415, 285, 290, 370, 290, 370, 415]);
draw(ink, 6, [400, 414, 400, 215, 465, 215, 465, 413]);
draw(ink, 6, loop(400, 95, 42));
fill("#f4c430", 400, 95);
cuts.push(lines.length);
fill("#7cc4ee", 90, 330);
fill("#7a4fc4", 205, 300);
fill("#8fd6b5", 330, 350);
fill("#f08fb4", 430, 320);
for (const [x, y] of [[72, 280], [102, 280], [72, 325], [102, 325], [190, 210], [222, 210], [190, 260], [222, 260], [190, 310], [310, 320], [345, 320], [420, 250], [445, 250], [420, 300], [445, 300]])
  draw("#ffffff", 12, [x, y, x, y + 14]);
draw(ink, 4, [130, 262, 158, 280, 160, 280]);
draw(ink, 4, [250, 225, 325, 255, 400, 235]);
for (const x of [275, 305, 340, 372]) draw("#d93a4a", 8, [x, 246, x, 260]);
cuts.push(lines.length);
for (const y of [60, 150])
  draw("#2b62c9", 8, Array.from({ length: 18 }, (_, i) => [i * 30, y + (i % 2 ? 9 : -9)]).flat());
draw("#2b62c9", 6, loop(80, 190, 34, 18));
draw("#2b62c9", 6, [112, 190, 138, 172, 138, 208, 112, 190]);
fill("#2b62c9", 80, 190);
draw("#ffffff", 6, [62, 185, 63, 186]);
draw("#d93a4a", 5, loop(315, 195, 28, 15));
draw("#d93a4a", 5, [288, 195, 266, 180, 266, 210, 288, 195]);
fill("#d93a4a", 315, 195);
draw("#ffffff", 6, [330, 191, 331, 192]);
for (const [x, h] of [[25, 90], [145, 70], [268, 110], [385, 80], [490, 120]])
  draw("#3e9b4f", 8, [x, 415, x - 8, 415 - h / 3, x + 8, 415 - (2 * h) / 3, x - 4, 415 - h]);
for (const [x, y, r] of [[110, 110, 9], [128, 85, 6], [350, 130, 8], [362, 105, 5], [470, 180, 8]])
  draw("#7cc4ee", 4, loop(x, y, r));
cuts.push(lines.length);
export const demo: Board = { id: "demo", lines, cuts };
