import { useEffect, useRef, useState } from "react";
import { reactions } from "../../../shared/protocol.ts";
import { useI18n } from "../i18n/index.tsx";
import { on, send } from "../net/room.ts";
/** Reactions of the whole room; with `bar` also the buttons to send one. */
export function Reactions({ bar }: { bar?: boolean }) {
  const { t } = useI18n();
  const [list, setList] = useState<{ n: number; emoji: string; x: number }[]>([]);
  const [rest, setRest] = useState(false);
  const n = useRef(0);
  useEffect(() => {
    const timers = new Set<ReturnType<typeof setTimeout>>();
    const off = on("reaction", ({ emoji }) => {
      const item = { n: n.current++, emoji, x: 10 + Math.random() * 80 };
      setList((l) => [...l.slice(-19), item]);
      timers.add(setTimeout(() => setList((l) => l.filter((x) => x !== item)), 2500));
    });
    return () => {
      off();
      timers.forEach(clearTimeout);
    };
  }, []);
  useEffect(() => {
    if (!rest) return;
    // The server takes one every 1.5 seconds.
    const timer = setTimeout(setRest, 1600, false);
    return () => clearTimeout(timer);
  }, [rest]);
  return (
    <>
      <div className="reactions" aria-hidden="true">
        {list.map((r) => <span key={r.n} style={{ left: r.x + "%" }}>{r.emoji}</span>)}
      </div>
      {bar && (
        <div className="row react" role="group" aria-label={t("react")}>
          {reactions.map((e) => (
            <button key={e} type="button" className="chip" disabled={rest} onClick={() => send("reaction", e) && setRest(true)}>{e}</button>
          ))}
        </div>
      )}
    </>
  );
}
