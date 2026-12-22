import type { ReactNode } from "react";
/** The DRAZZY handheld: a see-through indigo shell around whatever is on screen. */
export function Console({ children, className = "" }: { children: ReactNode; className?: string }) {
  const body = "M70 62C120 30 220 34 250 26H550C580 34 680 30 730 62C782 96 794 180 790 270C786 372 760 452 700 474C660 488 620 470 580 472H220C180 470 140 488 100 474C40 452 14 372 10 270C6 180 18 96 70 62Z";
  return (
    <div className={"console " + className} data-tilt="7">
      <div className="console-body">
        <svg className="console-shell" viewBox="0 0 800 500" aria-hidden="true">
          <defs>
            <linearGradient id="shell" x1="0" y1="0" x2="0.3" y2="1">
              <stop offset="0" stopColor="#a38af2" stopOpacity="0.62" />
              <stop offset="0.45" stopColor="#6a4bc0" stopOpacity="0.66" />
              <stop offset="1" stopColor="#4c3489" stopOpacity="0.8" />
            </linearGradient>
            <clipPath id="shell-clip"><path d={body} /></clipPath>
          </defs>
          <path d={body} fill="#1a1034" />
          {/* the board and chips showing through the plastic */}
          <g clipPath="url(#shell-clip)">
            <g className="traces" fill="none" stroke="#a38af2" strokeWidth="3" opacity="0.5">
              <path d="M20 130H120L150 160V340L120 370H30M40 400H140L170 430H300M780 130H690L650 170V330L690 370H770M760 410H660L630 440H500M60 90H200M600 90H740M300 455H470" />
              <path d="M60 180V250M80 180V240M720 300V400M740 310V390" />
            </g>
            <g className="signal" fill="none" stroke="#f1eef7" strokeWidth="3">
              <path d="M20 130H120L150 160V340L120 370H30" pathLength="100" />
              <path d="M780 130H690L650 170V330L690 370H770" pathLength="100" />
            </g>
            <g fill="#0d0714" stroke="#a38af2" strokeOpacity="0.5" strokeWidth="2">
              <rect x="40" y="395" width="56" height="34" /><rect x="118" y="398" width="28" height="28" />
              <rect x="640" y="84" width="60" height="30" /><rect x="96" y="84" width="40" height="26" />
            </g>
          </g>
          <path d={body} fill="url(#shell)" stroke="#a38af2" strokeWidth="3" />
          <path d="M82 80C130 52 220 56 256 46H544C580 56 670 52 718 80" fill="none" stroke="#f1eef7" strokeOpacity="0.55" strokeWidth="5" strokeLinecap="round" />
          <path d="M30 250C28 190 40 130 78 104" fill="none" stroke="#f1eef7" strokeOpacity="0.3" strokeWidth="5" strokeLinecap="round" />
          <rect x="182" y="42" width="436" height="424" rx="20" fill="#0d0714" stroke="#a38af2" strokeOpacity="0.5" strokeWidth="2" />
          <g className="dpad">
            <path d="M78 178h36v32h32v36h-32v32H78v-32H46v-36h32z" fill="#261f32" stroke="#0d0714" strokeWidth="4" />
            <circle cx="96" cy="228" r="9" fill="#1a1324" />
          </g>
          <g stroke="#0d0714" strokeWidth="4">
            <circle cx="672" cy="262" r="27" fill="#383148" />
            <g className="key-a"><circle cx="736" cy="206" r="30" fill="#ff9138" /><path d="M716 197a22 22 0 0 1 26-13" stroke="#f9af61" strokeWidth="5" strokeLinecap="round" fill="none" /></g>
          </g>
          <g fill="#261f32"><rect x="54" y="326" width="38" height="12" rx="6" /><rect x="104" y="326" width="38" height="12" rx="6" /></g>
          <g stroke="#0d0714" strokeWidth="6" strokeLinecap="round"><path d="M668 350l22 22M688 340l30 30M710 332l30 30" /></g>
          <circle className="console-led" cx="204" cy="56" r="5" fill="#6fda75" />
          <text x="400" y="460" textAnchor="middle" className="console-name">DRAZZY</text>
          <path className="snow-only" d="M66 66C110 34 214 38 250 26H550C586 38 690 34 734 66C728 82 712 74 700 80C684 88 676 70 656 70C640 70 632 82 616 74C596 64 584 56 560 52C520 46 500 58 470 50C430 40 410 54 370 50C330 46 300 58 262 50C236 46 224 66 200 66C184 66 176 82 156 76C138 70 128 84 110 80C94 78 76 86 66 66Z" fill="#f1eef7" />
        </svg>
        <div className="console-screen">{children}</div>
      </div>
    </div>
  );
}
