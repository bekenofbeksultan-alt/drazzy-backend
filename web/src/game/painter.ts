import { Raster, type Rect, type Stroke } from "../../../shared/raster.ts";
/** A raster bound to a <canvas>; touched areas are copied once per frame. */
export class Painter {
  readonly raster: Raster;
  private ctx: CanvasRenderingContext2D;
  private image: ImageData;
  private dirty: Rect | null = null;
  private frame = 0;
  constructor(canvas: HTMLCanvasElement, scale = 2) {
    this.raster = new Raster(scale);
    canvas.width = canvas.height = this.raster.side;
    this.ctx = canvas.getContext("2d")!;
    this.image = new ImageData(
      this.raster.bytes,
      this.raster.side,
      this.raster.side,
    );
    this.all();
  }
  add(line: Stroke) {
    const r = this.raster.add(line),
      d = this.dirty;
    if (!d) this.dirty = r;
    else {
      const x = Math.min(d.x, r.x),
        y = Math.min(d.y, r.y);
      this.dirty = {
        x,
        y,
        w: Math.max(d.x + d.w, r.x + r.w) - x,
        h: Math.max(d.y + d.h, r.y + r.h) - y,
      };
    }
    this.queue();
  }
  reset(lines: Stroke[]) {
    this.raster.clear();
    for (const l of lines) this.raster.add(l);
    this.all();
  }
  private all() {
    this.dirty = { x: 0, y: 0, w: this.raster.side, h: this.raster.side };
    this.queue();
  }
  private queue() {
    this.frame ||= requestAnimationFrame(() => {
      this.frame = 0;
      const d = this.dirty;
      this.dirty = null;
      if (d?.w && d.h)
        this.ctx.putImageData(this.image, 0, 0, d.x, d.y, d.w, d.h);
    });
  }
  dispose() {
    cancelAnimationFrame(this.frame);
  }
}
