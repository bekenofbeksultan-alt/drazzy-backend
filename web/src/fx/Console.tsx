import type { ReactNode } from "react";
export const paints = ["#f1eef7", "#a38af2", "#2b62c9", "#3e9b4f", "#d93a4a"];
/** The DRAZZY slate: an orange toy tablet with paint wells and a pen on a cord. */
export function Console({ children, ink, onInk }: { children: ReactNode; ink?: number; onInk?: (i: number) => void }) {
  return (
    <div className="console" data-tilt={onInk ? undefined : "6"}>
      <div className="console-body">
        <svg className="console-shell" viewBox="0 0 720 600" aria-hidden="true">
          <path d="M226 74V46C226 26 238 16 256 16H424C442 16 454 26 454 46V74" fill="none" stroke="#a54a24" strokeWidth="24" strokeLinejoin="round" />
          <rect x="40" y="72" width="600" height="516" rx="58" fill="#a54a24" />
          <rect x="40" y="58" width="600" height="516" rx="58" fill="#ff9138" />
          <path d="M66 150V118C66 98 80 84 102 84H190" fill="none" stroke="#f9af61" strokeWidth="9" strokeLinecap="round" />
          <rect x="63" y="88" width="444" height="444" rx="22" fill="#1a1324" />
          {paints.map((c, i) => (
            <g key={c} className="paint" data-ink={ink === i || undefined} onClick={onInk && (() => onInk(i))} style={{ animationDelay: i * 0.5 + "s" }}>
              <circle cx="573" cy={136 + i * 76} r="29" fill="#a54a24" />
              <circle cx="573" cy={140 + i * 76} r="23" fill={c} />
            </g>
          ))}
          <path d="M545 508H601M545 524H601" stroke="#a54a24" strokeWidth="6" strokeLinecap="round" />
          <text x="285" y="560" textAnchor="middle" className="console-name">DRAZZY</text>
          <path d="M636 500C690 520 712 480 684 466S650 494 682 496S716 450 690 424" fill="none" stroke="#a54a24" strokeWidth="6" strokeLinecap="round" />
          <g className="pen">
            <path d="M676 176H704V420H676Z" fill="#f1eef7" />
            <path d="M676 176H685V420H676Z" fill="#b3adc2" />
            <path d="M676 176L690 132L704 176Z" fill="#ff9138" />
            <path d="M676 372H704V392H676Z" fill="#a38af2" />
          </g>
          <path className="snow-only" d="M42 112C42 76 66 54 100 54H214C216 44 232 46 244 52H436C448 44 464 46 466 54H580C614 54 638 76 638 112C630 122 622 104 610 98C598 92 590 108 576 100C556 88 540 78 516 82C496 86 486 96 468 86C444 74 420 78 396 82C370 86 356 76 330 78C302 80 290 92 268 86C240 78 220 80 196 86C172 92 160 78 136 86C116 92 112 108 96 104C80 100 74 112 66 122C58 130 46 126 42 112Z" fill="#f1eef7" />
        </svg>
        <div className="console-screen">{children}</div>
      </div>
    </div>
  );
}
