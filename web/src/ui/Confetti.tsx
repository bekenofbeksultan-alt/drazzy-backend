import { useState } from "react";
export function Confetti() {
  const [bits] = useState(() =>
    Array.from({ length: 48 }, (_, k) => ({
      left: Math.random() * 100 + "%",
      background: ["#A38AF2", "#F1EEF7", "#B3ADC2"][k % 3],
      animationDelay: Math.random() * 1.5 + "s",
    })),
  );
  return <div className="confetti" aria-hidden="true">{bits.map((style, k) => <i key={k} style={style} />)}</div>;
}
