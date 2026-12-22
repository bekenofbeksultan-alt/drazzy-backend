// One rasteriser for the server (scale 1, sent to Gemini) and the browser (scale 2).
// Every stage draws over a frozen copy of the previous one, so the eraser can
// only bring back what was there when the stage began.
export type Tool = "pen" | "erase" | "fill";
export type Stroke = {
  color: string;
  size: number;
  points: number[];
  tool?: Tool;
  stage?: number;
  g?: number;
  cid?: number;
  uid?: string;
};
export type Rect = { x: number; y: number; w: number; h: number };
export const SIDE = 512;
/** Warm paper #F9F6F0 as little-endian RGBA. */
const PAPER = 0xfff0f6f9;

export class Raster {
  readonly side: number;
  readonly pixels: Uint32Array<ArrayBuffer>;
  readonly bytes: Uint8ClampedArray<ArrayBuffer>;
  private base: Uint32Array<ArrayBuffer>;
  private stage = 0;
  private scale: number;
  constructor(scale = 1) {
    this.scale = scale;
    this.side = SIDE * scale;
    this.pixels = new Uint32Array(this.side * this.side).fill(PAPER);
    this.bytes = new Uint8ClampedArray(this.pixels.buffer);
    this.base = this.pixels.slice();
  }
  clear() {
    this.pixels.fill(PAPER);
    this.base.fill(PAPER);
    this.stage = 0;
  }
  add(line: Stroke): Rect {
    const stage = line.stage || 0;
    if (stage > this.stage) {
      this.stage = stage;
      this.base.set(this.pixels);
    }
    const rgb = parseInt(line.color.slice(1), 16);
    // little-endian RGBA
    const ink =
      (0xff000000 |
        ((rgb & 255) << 16) |
        (rgb & 0xff00) |
        ((rgb >> 16) & 255)) >>>
      0;
    const p = line.points.map((v) => v * this.scale);
    if (line.tool === "fill") return this.fill(p[0], p[1], ink);
    const radius = Math.floor((line.size * this.scale) / 2);
    const spans: number[] = [];
    for (let j = -radius; j <= radius; j++)
      spans.push(Math.floor(Math.sqrt(radius * radius - j * j)));
    const { side, pixels, base } = this;
    const erase = line.tool === "erase";
    const dot = (x: number, y: number) => {
      for (let j = -radius; j <= radius; j++) {
        const row = y + j;
        if (row < 0 || row >= side) continue;
        const w = spans[j + radius];
        const from = row * side + Math.max(0, x - w);
        const to = row * side + Math.min(side - 1, x + w);
        if (erase) for (let k = from; k <= to; k++) pixels[k] = base[k];
        else for (let k = from; k <= to; k++) pixels[k] = ink;
      }
    };
    let x0 = p[0],
      y0 = p[1],
      x1 = p[0],
      y1 = p[1];
    dot(p[0], p[1]);
    for (let i = 2; i < p.length; i += 2) {
      const dx = p[i] - p[i - 2],
        dy = p[i + 1] - p[i - 1],
        n = Math.max(Math.abs(dx), Math.abs(dy));
      for (let t = 1; t <= n; t++)
        dot(
          Math.round(p[i - 2] + (dx * t) / n),
          Math.round(p[i - 1] + (dy * t) / n),
        );
      x0 = Math.min(x0, p[i]);
      x1 = Math.max(x1, p[i]);
      y0 = Math.min(y0, p[i + 1]);
      y1 = Math.max(y1, p[i + 1]);
    }
    const x = Math.max(0, x0 - radius),
      y = Math.max(0, y0 - radius);
    return {
      x,
      y,
      w: Math.min(side, x1 + radius + 1) - x,
      h: Math.min(side, y1 + radius + 1) - y,
    };
  }
  private fill(x: number, y: number, ink: number): Rect {
    const { side, pixels } = this;
    const target = pixels[y * side + x];
    if (target === ink) return { x: 0, y: 0, w: 0, h: 0 };
    const stack = [x, y];
    while (stack.length) {
      const cy = stack.pop()!,
        cx = stack.pop()!;
      const row = cy * side;
      if (pixels[row + cx] !== target) continue;
      let l = cx,
        r = cx;
      while (l > 0 && pixels[row + l - 1] === target) l--;
      while (r < side - 1 && pixels[row + r + 1] === target) r++;
      pixels.fill(ink, row + l, row + r + 1);
      for (const ny of [cy - 1, cy + 1]) {
        if (ny < 0 || ny >= side) continue;
        let open = false;
        for (let k = l; k <= r; k++) {
          const same = pixels[ny * side + k] === target;
          if (same && !open) stack.push(k, ny);
          open = same;
        }
      }
    }
    return { x: 0, y: 0, w: side, h: side };
  }
}
