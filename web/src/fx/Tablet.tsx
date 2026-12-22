import { useEffect, useRef, useState, type PointerEvent } from "react";
import { SIDE } from "../../../shared/raster.ts";
import { demo } from "../game/demo.ts";
import { Painter } from "../game/painter.ts";
import { Replay } from "../game/Replay.tsx";
import { useI18n } from "../i18n/index.tsx";
import { Button } from "../ui/index.tsx";
import { Console, paints } from "./Console.tsx";
/** The tablet on the first screen really works: take a colour and draw. */
export function Tablet() {
  const { t } = useI18n();
  const canvas = useRef<HTMLCanvasElement>(null);
  const painter = useRef<Painter>(null);
  const last = useRef<[number, number]>(null);
  const [mine, setMine] = useState(false);
  const [ink, setInk] = useState(2);
  // On a phone a finger over the tablet has to scroll the page.
  const [able] = useState(() => matchMedia("(hover: hover) and (pointer: fine)").matches);
  useEffect(() => {
    if (!mine) return;
    const p = new Painter(canvas.current!);
    p.reset([]);
    painter.current = p;
    return () => {
      painter.current = null;
      p.dispose();
    };
  }, [mine]);
  function at(e: PointerEvent): [number, number] {
    const r = e.currentTarget.getBoundingClientRect();
    const k = (v: number) => Math.max(0, Math.min(SIDE - 1, Math.round(v * SIDE)));
    return [k((e.clientX - r.left) / r.width), k((e.clientY - r.top) / r.height)];
  }
  const line = (points: number[]) => painter.current?.add({ color: inkOf(ink), size: 10, points });
  return (
    <div className="tablet" data-mine={mine}>
      <Console ink={able ? ink : undefined} onInk={able ? (i) => (setInk(i), setMine(true)) : undefined}>
        {mine ? <canvas ref={canvas} className="drawing" role="img" aria-label={t("canvas")} /> : <Replay bare id="demo" mode="chaos" board={demo} label={t("canvas")} loop />}
        {able && (
          <div
            className="tablet-touch"
            onPointerEnter={() => (last.current = null)}
            onPointerDown={(e) => {
              if (e.button) return;
              e.currentTarget.setPointerCapture(e.pointerId);
              last.current = at(e);
              if (mine) line(last.current);
              else setMine(true);
            }}
            onPointerMove={(e) => {
              if (!last.current) return;
              const now = at(e);
              if (!painter.current) return;
              line([...last.current, ...now]);
              last.current = now;
            }}
            onPointerUp={() => (last.current = null)}
            onPointerCancel={() => (last.current = null)}
          />
        )}
      </Console>
      {able && (
        <p className="tablet-hint">
          {mine ? <Button onClick={() => setMine(false)}>{t("tabletClear")}</Button> : <span>{t("tabletTry")}</span>}
        </p>
      )}
    </div>
  );
}
// White paint would not show on paper.
const inkOf = (i: number) => (i ? paints[i] : "#1d1b26");
