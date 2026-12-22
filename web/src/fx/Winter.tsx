import { useEffect, useRef, useSyncExternalStore } from "react";
import { useLocation } from "react-router";
import { useI18n } from "../i18n/index.tsx";
import { IconButton } from "../ui/index.tsx";
import { calm } from "./motion.tsx";
const KEY = "drazzy.winter";
let winter = localStorage.getItem(KEY) !== "off";
const listeners = new Set<() => void>();
const apply = () => document.documentElement.toggleAttribute("data-winter", winter);
apply();
const useWinter = () =>
  useSyncExternalStore((f) => (listeners.add(f), () => listeners.delete(f)), () => winter);
export function WinterSwitch() {
  const { t } = useI18n();
  const on = useWinter();
  return (
    <IconButton
      icon="snow"
      className="winter-switch"
      label={t(on ? "winterOff" : "winterOn")}
      onClick={() => {
        winter = !winter;
        localStorage.setItem(KEY, winter ? "on" : "off");
        apply();
        listeners.forEach((f) => f());
      }}
    />
  );
}
type Flake = { x: number; y: number; z: number; sway: number; kind: number };
const rnd = Math.random;
/** Night sky behind every page: pixel stars, and snow while winter is on. */
export function Sky() {
  const ref = useRef<HTMLCanvasElement>(null);
  const on = useWinter();
  const { pathname } = useLocation();
  // Somebody is concentrating there: thinner, slower snow.
  const quiet = /^\/room\/\d+\/(play|vote)/.test(pathname);
  const goal = useRef(0);
  goal.current = !on ? 0 : quiet ? 0.3 : 1;
  const wake = useRef(() => {});
  useEffect(() => wake.current(), [on, quiet]);
  useEffect(() => {
    const canvas = ref.current!,
      c = canvas.getContext("2d")!,
      still = calm();
    let W = 0,
      H = 0,
      flakes: Flake[] = [],
      frame = 0,
      then = 0,
      amount = still ? goal.current : 0,
      wind = 0,
      gust = 0,
      lastY = scrollY,
      mouse = 0;
    const stars = Array.from({ length: 70 }, () => ({ x: rnd(), y: rnd(), s: rnd() < 0.2 ? 3 : 2, t: rnd() * 6 }));
    const make = (y = rnd()): Flake => ({ x: rnd(), y, z: 0.35 + rnd() ** 2 * 0.9, sway: rnd() * 6, kind: rnd() });
    function size() {
      const d = Math.min(devicePixelRatio, 1.5);
      W = innerWidth;
      H = innerHeight;
      canvas.width = W * d;
      canvas.height = H * d;
      c.setTransform(d, 0, 0, d, 0, 0);
      const n = Math.round(Math.min(190, (W * H) / 7500));
      flakes = Array.from({ length: n }, (_, i) => flakes[i] || make());
      if (still) draw(0, 0);
    }
    function draw(dt: number, now: number) {
      c.clearRect(0, 0, W, H);
      const shift = scrollY * 0.06;
      for (const s of stars) {
        c.globalAlpha = still ? 0.4 : 0.2 + 0.35 * Math.abs(Math.sin(now / 1800 + s.t));
        c.fillStyle = "#a38af2";
        c.fillRect(Math.round(s.x * W), Math.round((((s.y * H - shift) % H) + H) % H), s.s, s.s);
      }
      c.fillStyle = "#f1eef7";
      const shown = Math.ceil(flakes.length * amount);
      for (let i = 0; i < shown; i++) {
        const f = flakes[i];
        f.y += (dt * (26 + 60 * f.z) + gust * f.z * 0.5) / H;
        f.x += (dt * (Math.sin(now / 1400 + f.sway) * 14 + wind * f.z)) / W;
        if (f.y > 1.03) Object.assign(f, make(-0.03));
        if (f.y < -0.05) f.y = 1.02;
        f.x = f.x > 1.02 ? -0.02 : f.x < -0.02 ? 1.02 : f.x;
        const x = Math.round(f.x * W),
          y = Math.round(f.y * H),
          u = f.z > 0.85 ? 3 : 2;
        c.globalAlpha = Math.min(0.85, 0.25 + f.z * 0.5) * Math.min(1, shown - i);
        if (f.kind < 0.14 && f.z > 0.6) {
          // A pixel snowflake.
          c.fillRect(x - 2 * u, y, 5 * u, u);
          c.fillRect(x, y - 2 * u, u, 5 * u);
          c.fillRect(x - u, y - u, u, u);
          c.fillRect(x + u, y - u, u, u);
          c.fillRect(x - u, y + u, u, u);
          c.fillRect(x + u, y + u, u, u);
        } else {
          const s = Math.max(2, Math.round(f.z * 4));
          c.fillRect(x, y, s, s);
        }
      }
      c.globalAlpha = 1;
    }
    function step(now: number) {
      frame = requestAnimationFrame(step);
      if (goal.current < 1 && now - then < 32) return;
      const dt = Math.min(0.05, (now - then) / 1000);
      then = now;
      amount += (goal.current - amount) * Math.min(1, dt * 1.6);
      if (amount < 0.004) amount = 0;
      // Scrolling stirs the snow, the pointer pushes it sideways.
      gust = gust * 0.88 - (scrollY - lastY) * 0.12;
      lastY = scrollY;
      wind += ((mouse - 0.5) * 70 - wind) * 0.03;
      draw(dt, now);
    }
    const start = () => {
      cancelAnimationFrame(frame);
      if (still) {
        amount = goal.current;
        draw(0, 0);
      } else if (!document.hidden) {
        then = performance.now();
        frame = requestAnimationFrame(step);
      }
    };
    wake.current = start;
    const move = (e: PointerEvent) => void (mouse = e.clientX / W);
    size();
    start();
    addEventListener("resize", size);
    addEventListener("pointermove", move, { passive: true });
    document.addEventListener("visibilitychange", start);
    return () => {
      cancelAnimationFrame(frame);
      removeEventListener("resize", size);
      removeEventListener("pointermove", move);
      document.removeEventListener("visibilitychange", start);
    };
  }, []);
  return <canvas ref={ref} className="sky" aria-hidden="true" />;
}
