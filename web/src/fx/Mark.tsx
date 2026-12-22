import { useEffect, useRef, useState, type ReactNode } from "react";
import { annotate } from "rough-notation";
import { calm, useSeen } from "./motion.tsx";
type Props = {
  type: "circle" | "underline" | "strike-through" | "box";
  color?: "orange" | "violet";
  /** When to start, counted from the moment the text comes into view. */
  delay?: number;
  children: ReactNode;
};
const colors = { orange: "#ff9138", violet: "#a38af2" };
/** A pen mark over the text, drawn by hand once it is on the screen. */
export function Mark({ type, color = "orange", delay = 900, children }: Props) {
  const ref = useRef<HTMLSpanElement>(null);
  const seen = useSeen(ref);
  useEffect(() => {
    if (!seen) return;
    const mark = annotate(ref.current!, {
      type,
      color: colors[color],
      strokeWidth: type === "strike-through" ? 3.5 : 3,
      padding: type === "circle" ? [2, 12] : type === "box" ? 8 : 2,
      iterations: type === "strike-through" ? 1 : 2,
      multiline: type !== "circle" && type !== "box",
      animate: !calm(),
      animationDuration: 900,
    });
    let live = true;
    // The place of the text is known only when its font has arrived.
    const timer = setTimeout(() => void document.fonts.ready.then(() => live && mark.show()), calm() ? 0 : delay);
    return () => {
      live = false;
      clearTimeout(timer);
      mark.remove();
    };
  }, [seen, type, color, children]);
  return <span className="mark"><span ref={ref}>{children}</span></span>;
}
/** Text that appears letter by letter. Screen readers get it at once. */
export function Typed({ text }: { text: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const seen = useSeen(ref);
  const [n, setN] = useState(calm() ? text.length : 0);
  useEffect(() => {
    if (!seen || n >= text.length) return;
    const timer = setTimeout(setN, 28, n + 1);
    return () => clearTimeout(timer);
  }, [seen, n, text]);
  return (
    <span ref={ref} className="typed">
      <span className="sr">{text}</span>
      <span aria-hidden="true">{text.slice(0, n)}<span className="typed-rest">{text.slice(n)}</span></span>
    </span>
  );
}
const sketches = [
  // A bulb, a yurt, a rocket.
  "M48 82H72M50 90H70M50 74C50 62 34 56 34 40C34 24 46 14 60 14S86 24 86 40C86 56 70 62 70 74ZM54 72V50L60 56L66 50V72",
  "M16 88V56L60 22L104 56V88ZM16 56H104M50 88V66H70V88M54 22L60 12L66 22",
  "M60 10C76 26 78 50 72 74H48C42 50 44 26 60 10ZM60 34A7 7 0 1 0 60.1 34M47 56L32 76L48 72M73 56L88 76L72 72M54 80L52 94M60 80V98M66 80L68 94",
];
/** Waiting for the AI: little ideas draw themselves one after another. */
export const Sketching = () => (
  <svg className="sketching" viewBox="0 0 120 104" aria-hidden="true">
    {sketches.map((d, i) => <path key={i} d={d} pathLength="1" style={{ animationDelay: i * 1.8 + "s" }} />)}
  </svg>
);
