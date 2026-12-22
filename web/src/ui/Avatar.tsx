// Twelve hand-made characters on a 24×24 grid.
const L = "#A38AF2",
  C = "#F1EEF7",
  D = "#0D0714",
  G = "#B3ADC2";
const eyes = (y = 12, a = 9, b = 15) => (
  <>
    <circle cx={a} cy={y} r="1.3" fill={D} />
    <circle cx={b} cy={y} r="1.3" fill={D} />
  </>
);
export const avatars = [
  // cat
  <><path d="M5 5l4 3h6l4-3v10a7 5 0 0 1-14 0z" fill={L} />{eyes()}<path d="M11 15h2l-1 1z" fill={D} /></>,
  // whale
  <><path d="M3 13c0-5 4-7 8-7s7 3 7 6l3-3v7c-2 3-6 4-10 4s-8-2-8-7z" fill={C} /><circle cx="7.5" cy="12" r="1.3" fill={D} /><path d="M4 15c3 2 7 2 10 0" stroke={G} fill="none" /></>,
  // ghost
  <><path d="M5 19V11a7 7 0 0 1 14 0v8l-2.3-2-2.4 2-2.3-2-2.3 2-2.4-2z" fill={G} />{eyes(11)}</>,
  // cactus
  <><path d="M9 20V7a3 3 0 0 1 6 0v13zM4 9v3a3 3 0 0 0 5 2v-2.5a1 1 0 0 1-2 0V9a1.5 1.5 0 0 0-3 0zM20 7v4a3 3 0 0 1-5 2.500V11a1 1 0 0 0 2 0V7a1.500 1.500 0 0 1 3 0z" fill={L} />{eyes(9, 10.700, 13.300)}</>,
  // mushroom
  <><path d="M3 12a9 7 0 0 1 18 0z" fill={C} /><path d="M8 12h8v5a4 3 0 0 1-8 0z" fill={G} /><circle cx="9" cy="8.500" r="1.500" fill={L} /><circle cx="15" cy="9.500" r="1.200" fill={L} />{eyes(14.500, 10.300, 13.700)}</>,
  // robot
  <><path d="M5 8h14v11H5zM11 4h2v4h-2z" fill={L} /><path d="M7.500 11h3v3h-3zM13.500 11h3v3h-3z" fill={C} /><path d="M9 16h6v1H9z" fill={D} /></>,
  // owl
  <><path d="M5 5l4 1.500h6L19 5v9a7 6 0 0 1-14 0z" fill={G} /><circle cx="9" cy="11" r="3" fill={C} /><circle cx="15" cy="11" r="3" fill={C} />{eyes(11)}<path d="M11 14h2l-1 2z" fill={L} /></>,
  // fish
  <><path d="M3 12c3-5 9-6 13-1l5-4v10l-5-4c-4 5-10 4-13-1z" fill={L} /><circle cx="7.500" cy="11.500" r="1.300" fill={D} /></>,
  // sun
  <><path d="M12 2l2 4 4.500-1.500L18 9l4 3-4 3 .500 4.500L14 18l-2 4-2-4-4.500 1.500L6 15l-4-3 4-3-.500-4.500L10 6z" fill={C} />{eyes(11.500, 10, 14)}<path d="M10 14c1 1 3 1 4 0" stroke={D} fill="none" /></>,
  // snail
  <><path d="M3 18h15a3 3 0 0 0 3-3V8h-2v5h-3v3H5z" fill={G} /><circle cx="10" cy="11.500" r="5.500" fill={L} /><circle cx="10" cy="11.500" r="2.500" fill="none" stroke={D} /><circle cx="19" cy="10.500" r=".9" fill={D} /></>,
  // moon
  <><path d="M15 3a9.500 9.500 0 1 0 5 14A8.500 8.500 0 0 1 15 3z" fill={C} />{eyes(12, 7, 11)}</>,
  // kettle
  <><path d="M7 9h10l2 10H5zM10 6h4v3h-4zM18 11l3-2 1 1-3 5z" fill={L} /><path d="M5 11c-3 0-3 5 0 5" stroke={L} strokeWidth="1.500" fill="none" />{eyes(13, 10, 14)}</>,
];
export function Avatar({ n, size = 40, label }: { n: number; size?: number; label?: string }) {
  return (
    <span className="avatar" style={{ width: size, height: size }}>
      <svg viewBox="0 0 24 24" role={label ? "img" : undefined} aria-label={label} aria-hidden={!label}>
        {avatars[n] || avatars[0]}
      </svg>
    </span>
  );
}
