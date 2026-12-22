import { useEffect, useRef } from "react";
import type { Stroke } from "../../../shared/raster.ts";
import { Painter } from "./painter.ts";
/** A finished drawing, still. */
export function Drawing({ lines, label, scale = 1 }: { lines: Stroke[]; label: string; scale?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  // The same drawing arrives as a new array with every state update.
  const key = lines.length + ":" + (lines.at(-1)?.cid ?? "");
  useEffect(() => {
    const p = new Painter(ref.current!, scale);
    p.reset(lines);
    return () => p.dispose();
  }, [key, scale]);
  return <canvas ref={ref} className="drawing" role="img" aria-label={label} />;
}
