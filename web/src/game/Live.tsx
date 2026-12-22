import { useEffect, useRef } from "react";
import type { Board } from "../../../shared/protocol.ts";
import { on } from "../net/room.ts";
import { Painter } from "./painter.ts";
/** A board that is being drawn right now, for the judge. */
export function Live({ board, label }: { board: Board; label: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const p = new Painter(ref.current!, 1);
    p.reset(board.lines);
    // net/room.ts has already put the change into the board.
    let done = board.lines.length;
    const offStroke = on("watch:stroke", (v) => {
      if (v.board !== board.id) return;
      while (done < board.lines.length) p.add(board.lines[done++]);
    });
    const offBoard = on("watch:board", (v) => {
      if (v.id !== board.id) return;
      p.reset(board.lines);
      done = board.lines.length;
    });
    return () => {
      offStroke();
      offBoard();
      p.dispose();
    };
  }, [board]);
  return <canvas ref={ref} className="drawing" role="img" aria-label={label} />;
}
