import type { Board, Phase } from "../../../shared/protocol.ts";
import type { Stroke, Tool } from "../../../shared/raster.ts";
import { on, send } from "../net/room.ts";
import { Painter } from "./painter.ts";
/** Colours for players. Spice orange belongs to the interface, not here. */
export const inks = [
  "#1d1b26", "#8a8794", "#ffffff", "#d93a4a", "#f08fb4", "#f4c430",
  "#3e9b4f", "#8fd6b5", "#2b62c9", "#7cc4ee", "#7a4fc4", "#8a5a3b",
];
export const sizes = [4, 10, 22];
export type Pen = { tool: Tool; color: string; size: number };
type Pending = Stroke & { sent: number };
const GAP = 26,
  CHUNK = 50,
  RETRY = 3000;
let counter = (Date.now() % 1e9) * 1000;
/** The live canvas: draws at once, sends in small pieces, repeats what got lost. */
export class Easel {
  private painter: Painter;
  private lines: Stroke[] = [];
  private pending: Pending[] = [];
  private redoable: Stroke[][] = [];
  private board = "";
  private phase: Phase = "create";
  private stage = 0;
  private live: { points: number[]; pen: Pen; g: number; cid: number; since: number; length: number } | null = null;
  private diverged = false;
  private timer: ReturnType<typeof setInterval>;
  private offs: (() => void)[];
  private notify: () => void;
  onLimit = () => {};
  /** Somebody else has just drawn here. */
  onPeer = (_uid: string, _x: number, _y: number) => {};
  constructor(canvas: HTMLCanvasElement, notify: () => void) {
    this.painter = new Painter(canvas);
    this.notify = notify;
    this.timer = setInterval(() => this.pump(), GAP);
    this.offs = [
      on("stroke", (v) => this.receive(v)),
      on("board", (v) => {
        if (v.id !== this.board) return;
        this.lines = v.lines;
        this.settle();
        this.redraw();
      }),
      on("undone", (lines: Stroke[]) => {
        this.redoable.push(lines);
        this.notify();
      }),
      on("invalid", (why) => {
        if (why !== "stroke" && why !== "limit") return;
        this.pending = [];
        this.live = null;
        this.redraw();
        if (why === "limit") this.onLimit();
      }),
      on("disconnect", () => this.pending.forEach((p) => (p.sent = 0))),
    ];
  }
  get empty() {
    return !this.lines.length && !this.pending.length && !this.live;
  }
  /** Whether this round has anything of its own on the canvas. */
  touched(from: number) {
    return this.lines.length > from || !!this.pending.length || !!this.live;
  }
  get canRedo() {
    return !!this.redoable.length;
  }
  load(board: Board, phase: Phase, solo: boolean) {
    if (board.id !== this.board || phase !== this.phase) {
      // Unsent strokes belong to a round that is over.
      if (board.id !== this.board || !solo) this.live = null;
      this.pending = [];
      this.redoable = [];
    }
    this.board = board.id;
    this.phase = phase;
    this.stage = solo ? 0 : board.cuts.length;
    this.lines = [...board.lines];
    this.settle();
    this.redraw();
  }
  private settle() {
    const known = new Set(this.lines.slice(-400).map((l) => l.cid));
    this.pending = this.pending.filter((p) => !known.has(p.cid));
  }
  private redraw() {
    this.diverged = false;
    this.painter.reset([...this.lines, ...this.pending]);
    const l = this.live;
    if (l) this.painter.add(this.make(l.pen, l.points, l.g, l.cid));
    this.notify();
  }
  private receive(v: Stroke & { board: string; index: number }) {
    if (v.board !== this.board) return;
    const { board, index, uid, ...line } = v;
    const mine = this.pending.findIndex((p) => p.cid === v.cid);
    if (mine >= 0) this.pending.splice(mine, 1);
    const repeat = this.lines[index]?.cid === v.cid && !!this.lines[index];
    this.lines[index] = line;
    if (mine < 0 && !repeat) {
      if (uid) this.onPeer(uid, ...(line.points.slice(-2) as [number, number]));
      this.painter.add(line);
      if (this.pending.length || this.live) this.diverged = true;
    }
    // Somebody else drew in between: put the strokes in the server's order.
    if (this.diverged && !this.pending.length && !this.live) this.redraw();
    else this.notify();
  }
  private make(pen: Pen, points: number[], g: number, cid: number): Stroke {
    return {
      ...pen,
      size: pen.tool === "erase" ? Math.min(24, pen.size + 2) : pen.size,
      points,
      g,
      cid,
      stage: this.stage,
    };
  }
  down(x: number, y: number, pen: Pen) {
    this.redoable = [];
    const g = counter++;
    if (pen.tool === "fill") {
      this.commit(this.make(pen, [x, y], g, g));
      return;
    }
    this.live = { points: [x, y], pen, g, cid: g, since: performance.now(), length: 0 };
    this.painter.add(this.make(pen, [x, y], g, g));
    this.notify();
  }
  move(x: number, y: number) {
    const l = this.live;
    if (!l) return;
    const [px, py] = l.points.slice(-2);
    if (px === x && py === y) return;
    const far = Math.hypot(x - px, y - py);
    if (l.length + far > 1100 || l.points.length >= 64) this.cut();
    l.points.push(x, y);
    l.length += far;
    this.painter.add(this.make(l.pen, [px, py, x, y], l.g, l.cid));
  }
  /** Sends what is drawn so far and goes on from the last point. */
  private cut() {
    const l = this.live!;
    this.pending.push({ ...this.make(l.pen, l.points, l.g, l.cid), sent: 0 });
    l.points = l.points.slice(-2);
    l.cid = counter++;
    l.length = 0;
    l.since = performance.now();
  }
  up() {
    const l = this.live;
    if (!l) return;
    this.live = null;
    this.pending.push({ ...this.make(l.pen, l.points, l.g, l.cid), sent: 0 });
    this.notify();
  }
  /** Drops a stroke that turned out to be the start of a pinch. */
  cancel() {
    const l = this.live;
    if (!l) return;
    if (l.cid !== l.g) return this.up();
    this.live = null;
    this.redraw();
  }
  private commit(line: Stroke) {
    this.pending.push({ ...line, sent: 0 });
    this.painter.add(line);
    this.notify();
  }
  private pump() {
    const l = this.live,
      now = performance.now();
    if (l && l.points.length > 2 && now - l.since > CHUNK) this.cut();
    const next = this.pending.find((p) => !p.sent || now - p.sent > RETRY);
    if (!next) return;
    const { sent, stage, ...line } = next;
    if (send("stroke", { ...line, board: this.board, phase: this.phase }))
      next.sent = now;
  }
  /** Sends the rest right away, before "done" or "undo". */
  private flush() {
    for (const p of this.pending.filter((p) => !p.sent).slice(0, 40)) {
      const { sent, stage, ...line } = p;
      if (send("stroke", { ...line, board: this.board, phase: this.phase }))
        p.sent = performance.now();
    }
  }
  undo() {
    this.up();
    this.flush();
    send("undo", { board: this.board, phase: this.phase });
  }
  redo() {
    const lines = this.redoable.pop();
    if (!lines) return;
    const g = counter++;
    lines.forEach((l, i) =>
      this.commit({ ...l, stage: this.stage, g, cid: i ? counter++ : g }),
    );
  }
  submit() {
    this.up();
    this.flush();
    send("submit", { board: this.board, phase: this.phase });
  }
  dispose() {
    clearInterval(this.timer);
    this.offs.forEach((f) => f());
    this.painter.dispose();
  }
}
