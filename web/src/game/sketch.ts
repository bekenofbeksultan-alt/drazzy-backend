import type { Stroke, Tool } from "../../../shared/raster.ts";
/** Draws sample pictures in code, with the slight shake of a hand. */
export function sketch() {
  const lines: Stroke[] = [];
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5) * 2;
  const s = {
    lines,
    stage: 0,
    draw(color: string, size: number, path: number[], tool?: Tool) {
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
        lines.push({ color, size, points: points.slice(i, i + 8), tool, stage: s.stage });
    },
    fill(color: string, x: number, y: number) {
      lines.push({ color, size: 1, points: [x, y], tool: "fill", stage: s.stage });
    },
    loop(cx: number, cy: number, rx: number, ry = rx, from = 0, to = 2) {
      const p: number[] = [];
      for (let a = 0; a <= 16; a++) {
        const w = (from + ((to - from) * a) / 16) * Math.PI;
        p.push(cx + rx * Math.cos(w), cy + ry * Math.sin(w));
      }
      return p;
    },
  };
  return s;
}
