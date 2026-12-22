import { useRef, type CSSProperties } from "react";
import { useParallax, useSeen } from "./motion.tsx";
const letters = [
  "M28 22C26 60 30 100 26 130", "M22 24C80 14 112 44 108 78C104 114 70 134 24 129",
  "M142 22C145 60 140 100 144 132", "M140 26C188 10 216 34 206 58C198 76 170 80 146 78C170 90 192 112 214 132",
  "M238 133C252 96 264 56 280 20C294 56 306 96 322 130", "M252 92C270 88 292 88 310 90",
  "M346 26C374 22 402 26 428 22C402 60 372 96 346 130C374 126 404 132 434 127",
  "M460 23C488 28 514 22 542 25C518 58 484 98 458 128C488 132 518 126 546 131",
  "M568 22C578 44 590 60 606 76", "M648 18C634 56 612 98 596 134",
];
/** The name, written by hand while you watch. */
export function Wordmark() {
  const ref = useRef<HTMLHeadingElement>(null);
  const seen = useSeen(ref);
  return (
    <h1 ref={ref} className="wordmark" data-seen={seen}>
      <span className="sr">DRAZZY</span>
      <svg viewBox="0 0 670 178" aria-hidden="true">
        {[...letters, "M24 162C160 150 330 168 470 156C540 150 600 156 648 150"].map((d, i) => (
          <path key={d} d={d} pathLength="1" style={{ "--i": i } as CSSProperties} />
        ))}
      </svg>
    </h1>
  );
}
const line = "M-20 150C120 40 220 40 260 120S180 230 170 130S380 20 500 110S600 220 690 120S800 30 850 110S790 210 770 120S960 20 1080 110S1290 190 1460 70";
/** A pencil that runs across the page as it scrolls. */
export function PencilLine() {
  const ref = useParallax<HTMLDivElement>();
  return (
    <div className="pencil-line" ref={ref} aria-hidden="true">
      <svg viewBox="0 0 1440 240">
        <path className="trail" d={line} pathLength="1" />
        <g className="pencil" style={{ offsetPath: `path("${line}")` }}>
          <path d="M0 0L10 -26L26 -14Z" fill="#f1eef7" />
          <path d="M10 -26L70 -106L86 -94L26 -14Z" fill="#ff9138" />
          <path d="M70 -106L78 -117L94 -105L86 -94Z" fill="#a38af2" />
          <path d="M0 0L4 -10L10 -5.500Z" fill="#0d0714" />
        </g>
      </svg>
    </div>
  );
}
