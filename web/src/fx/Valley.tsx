import { useParallax } from "./motion.tsx";
/** Night mountains with a yurt; the layers part as the page scrolls. */
export function Valley() {
  const ref = useParallax<HTMLDivElement>();
  return (
    <div className="valley" ref={ref} aria-hidden="true">
      <svg viewBox="0 0 1440 420" preserveAspectRatio="xMidYMax slice">
        <g className="valley-far">
          <path d="M0 420V250L120 170L210 220L360 80L470 180L560 130L700 40L840 170L930 120L1080 200L1210 90L1330 190L1440 140V420Z" fill="#261f32" />
          <path className="snow-only" d="M360 80L310 127L338 138L356 122L378 148L396 130L414 129ZM700 40L642 78L664 96L690 76L716 106L738 90L758 94ZM1210 90L1168 128L1192 140L1212 122L1236 144L1256 128ZM120 170L88 191L112 200L130 186L150 187Z" fill="#b3adc2" />
        </g>
        <g className="valley-mid">
          <path d="M0 420V320L160 240L300 320L450 230L620 330L800 220L960 320L1120 240L1290 330L1440 260V420Z" fill="#1f1530" stroke="#4c3489" strokeWidth="2" />
          <path className="snow-only" d="M450 230L404 258L434 268L452 252L480 272L500 260ZM800 220L748 252L780 264L804 244L832 268L858 257ZM1120 240L1076 262L1106 272L1124 258L1150 274L1170 266ZM160 240L118 261L146 270L164 256L190 272L206 266Z" fill="#f1eef7" />
        </g>
        <g className="valley-near">
          <path d="M0 420V372C160 330 300 350 460 366S800 330 980 352S1300 380 1440 346V420Z" fill="#120b1c" />
          <path className="snow-only" d="M0 420V372C160 330 300 350 460 366S800 330 980 352S1300 380 1440 346V420Z" fill="#e4def2" />
          <g transform="translate(760 258)">
            <path d="M0 88V48C10 24 40 8 70 0C100 8 130 24 140 48V88Z" fill="#4c3489" />
            <path d="M0 48H140V58H0Z" fill="#a38af2" />
            <path d="M14 53l8-4 8 4-8 4zM46 53l8-4 8 4-8 4zM78 53l8-4 8 4-8 4zM110 53l8-4 8 4-8 4z" fill="#f1eef7" />
            <path className="yurt-light" d="M56 88V62H84V88Z" fill="#f9af61" />
            <path className="snow-only" d="M12 36C26 18 48 6 70 0C92 6 114 18 128 36C118 42 112 32 102 36S86 28 76 34S56 28 46 36S24 32 12 36Z" fill="#f1eef7" />
            <path className="smoke" d="M66 -4h8v-8h8v-8h-8v-8" fill="none" stroke="#b3adc2" strokeWidth="6" />
          </g>
          <g fill="#0d0714">
            {[[150, 326], [205, 336], [620, 330], [1240, 336], [1310, 326]].map(([x, y]) => (
              <g key={x} transform={`translate(${x} ${y})`}>
                <path d="M0 40L22 0L44 40ZM4 24L22 -18L40 24ZM8 8L22 -32L36 8Z" />
                <path className="snow-only" d="M22 -32L12 -6L20 -12L26 -4L32 -6ZM10 12L4 24L16 18L24 26L32 18L40 24L34 12Z" fill="#f1eef7" />
              </g>
            ))}
          </g>
        </g>
      </svg>
    </div>
  );
}
