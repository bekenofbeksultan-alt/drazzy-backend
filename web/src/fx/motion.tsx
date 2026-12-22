import { createElement, useEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from "react";
import { tongue } from "../i18n/index.tsx";
export const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
/** True once the element has come into view. */
export function useSeen(ref: RefObject<Element | null>, margin = "0px") {
  const [seen, setSeen] = useState(calm);
  useEffect(() => {
    if (seen || !ref.current) return;
    const o = new IntersectionObserver(([e]) => e.isIntersecting && setSeen(true), { rootMargin: margin });
    o.observe(ref.current);
    return () => o.disconnect();
  }, [seen]);
  return seen;
}
type Tag = "div" | "section" | "p" | "li" | "h1" | "h2" | "h3" | "span";
/** Fades in from a side when scrolled to; `i` is the place in a cascade. */
export function Reveal({ as = "div", from = "up", i = 0, className = "", children }: {
  as?: Tag;
  from?: "up" | "left" | "right" | "blur" | "line";
  i?: number;
  className?: string;
  children?: ReactNode;
}) {
  const ref = useRef<HTMLElement>(null);
  const seen = useSeen(ref);
  return createElement(
    as,
    { ref, className: `reveal-in from-${from} ${className}`, "data-seen": seen, style: { "--i": i } as CSSProperties },
    children,
  );
}
/** Letters climb out from behind an edge, one after another. */
export function Rise({ as = "h2", text, className = "", delay = 0 }: { as?: Tag; text: string; className?: string; delay?: number }) {
  const ref = useRef<HTMLElement>(null);
  const seen = useSeen(ref, "0px 0px -6% 0px");
  let n = 0;
  // Long prompts would take forever letter by letter at a fixed pace.
  const pace = Math.min(38, 900 / text.length);
  return createElement(
    as,
    { ref, className: "rise " + className, "data-seen": seen, lang: tongue(text) },
    <span className="sr">{text}</span>,
    <span aria-hidden="true">
      {text.split(" ").map((word, w) => (
        <span key={w}>
          {w > 0 && " "}
          <span className="rise-word">
            {[...word].map((c, k) => (
              <i key={k} style={{ transitionDelay: delay + n++ * pace + "ms" }}>{c}</i>
            ))}
          </span>
        </span>
      ))}
    </span>,
  );
}
/** Runs from one number to another when scrolled to. */
export function Count({ to, from = 0, ms = 1100 }: { to: number; from?: number; ms?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const seen = useSeen(ref);
  const [n, setN] = useState(calm() ? to : from);
  useEffect(() => {
    if (!seen || calm()) return setN(seen ? to : from);
    let frame = 0;
    const start = performance.now();
    const step = (now: number) => {
      const p = Math.min(1, (now - start) / ms);
      setN(Math.round(from + (to - from) * (1 - (1 - p) ** 3)));
      if (p < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [seen, to]);
  return (
    <span ref={ref}>
      <span className="sr">{to}</span>
      <span aria-hidden="true">{n}</span>
    </span>
  );
}
/** Calls back with how far the page has scrolled through an element, 0..1.
 *  "through": from entering at the bottom to leaving at the top.
 *  "pin": while a tall section holds its sticky content.
 *  The value trails the scroll a little, which is what makes it feel smooth. */
export function useProgress(ref: RefObject<HTMLElement | null>, mode: "through" | "pin", fn: (p: number, el: HTMLElement) => void) {
  const call = useRef(fn);
  call.current = fn;
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let frame = 0,
      now = -1;
    const read = () => {
      const r = el.getBoundingClientRect(),
        h = innerHeight;
      const p = mode === "pin" ? -r.top / Math.max(1, r.height - h) : (h - r.top) / (h + r.height);
      return Math.max(0, Math.min(1, p));
    };
    const step = () => {
      const goal = read();
      now = now < 0 || calm() || Math.abs(goal - now) < 0.0005 ? goal : now + (goal - now) * 0.16;
      call.current(now, el);
      frame = now === goal ? 0 : requestAnimationFrame(step);
    };
    const wake = () => void (frame ||= requestAnimationFrame(step));
    wake();
    addEventListener("scroll", wake, { passive: true });
    addEventListener("resize", wake);
    return () => {
      cancelAnimationFrame(frame);
      removeEventListener("scroll", wake);
      removeEventListener("resize", wake);
    };
  }, [mode]);
}
/** Writes the progress into --p, the rest is CSS. */
export function useParallax<E extends HTMLElement>() {
  const ref = useRef<E>(null);
  useProgress(ref, "through", (p, el) => el.style.setProperty("--p", calm() ? "0.5" : p.toFixed(4)));
  return ref;
}
/** One listener makes every [data-tilt] element lean towards the pointer. */
export function startTilt() {
  if (calm() || !matchMedia("(hover: hover)").matches) return;
  let last: HTMLElement | null = null;
  const reset = () => {
    last?.style.removeProperty("--rx");
    last?.style.removeProperty("--ry");
    last = null;
  };
  document.addEventListener("pointermove", (e) => {
    const el = (e.target as Element).closest?.<HTMLElement>("[data-tilt]") || null;
    if (el !== last) reset();
    if (!el) return;
    last = el;
    const r = el.getBoundingClientRect(),
      k = Number(el.dataset.tilt) || 6;
    el.style.setProperty("--ry", (((e.clientX - r.left) / r.width - 0.5) * 2 * k).toFixed(2) + "deg");
    el.style.setProperty("--rx", ((0.5 - (e.clientY - r.top) / r.height) * 2 * k).toFixed(2) + "deg");
  }, { passive: true });
  document.documentElement.addEventListener("pointerleave", reset);
}
