import { useEffect, useRef, useState } from "react";
import { steps, type Board, type Mode } from "../../../shared/protocol.ts";
import { useI18n } from "../i18n/index.tsx";
import { Bezel, Voice, calm } from "../ui/index.tsx";
import { Painter } from "./painter.ts";
export const stepKey = { create: "stepCreate", swap: "stepSwap", twist: "stepTwist" } as const;
type Props = {
  id: string;
  mode: Mode;
  board: Board;
  theme?: string;
  label: string;
  loop?: boolean;
  /** Only the canvas, for a frame of its own. */
  bare?: boolean;
  /** What each step means, shown under the canvas. */
  caption?: boolean;
  /** Told which round is being drawn. */
  onStep?: (step: number) => void;

};
/** Plays a drawing back stroke by stroke, round by round. */
export function Replay({ mode, board, theme, label, loop, caption = true, bare, id, onStep }: Props) {
  const { t } = useI18n();
  const ref = useRef<HTMLCanvasElement>(null);
  const list = steps(mode, board);
  const [step, setStep] = useState(0);
  useEffect(() => onStep?.(step), [step]);
  const [run, setRun] = useState({ from: 0, single: false, n: 0 });
  useEffect(() => setRun((r) => ({ from: 0, single: false, n: r.n + 1 })), [id]);
  useEffect(() => {
    const painter = new Painter(ref.current!);
    const { lines } = board;
    const last = run.single ? run.from : list.length - 1;
    let timer: ReturnType<typeof setTimeout>;
    if (calm()) {
      // Reduced motion: whole steps instead of strokes.
      const show = (s: number) => {
        setStep(s);
        painter.reset(lines.slice(0, list[s].to));
        if (s < last) timer = setTimeout(show, 2500, s + 1);
      };
      show(run.from);
    } else {
      let s = run.from,
        i = list[s].from;
      setStep(s);
      painter.reset(lines.slice(0, i));
      // Three seconds a step, whatever its size.
      const tick = () => {
        const { from, to } = list[s];
        const end = Math.min(to, i + Math.max(1, Math.ceil((to - from) / 75)));
        while (i < end) painter.add(lines[i++]);
        if (i < to) timer = setTimeout(tick, Math.max(40, Math.min(300, 3000 / (to - from))));
        else if (s < last) {
          timer = setTimeout(() => {
            setStep(++s);
            tick();
          }, 700);
        } else if (loop)
          timer = setTimeout(() => setRun((r) => ({ from: 0, single: false, n: r.n + 1 })), 3000);
      };
      timer = setTimeout(tick, 250);
    }
    return () => {
      clearTimeout(timer);
      painter.dispose();
    };
  }, [run, id]);
  const now = list[Math.min(step, list.length - 1)];
  const said = now.kind === "create" ? board.idea || theme : now.kind === "twist" ? board.twist?.text : undefined;
  if (bare) return <canvas ref={ref} className="drawing" role="img" aria-label={label} />;
  return (
    <div className="replay">
      <Bezel>
        <canvas ref={ref} className="drawing" role="img" aria-label={label} />
      </Bezel>
      {caption && (
        <>
          <div className="row" role="group">
            {list.length > 1 &&
              list.map((s, i) => (
                <button
                  key={i}
                  type="button"
                  className="chip"
                  aria-pressed={i === step}
                  onClick={() => setRun((r) => ({ from: i, single: true, n: r.n + 1 }))}
                >
                  {i + 1} · {t(stepKey[s.kind])}
                </button>
              ))}
            <button
              type="button"
              className="chip"
              onClick={() => setRun((r) => ({ from: 0, single: false, n: r.n + 1 }))}
            >
              {t("replay")}
            </button>
          </div>
          <div className="replay-said">{said && <Voice>{said}</Voice>}</div>
        </>
      )}
    </div>
  );
}
