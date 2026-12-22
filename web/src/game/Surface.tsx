import { useRef, type PointerEvent, type ReactNode, type Ref } from "react";
import { SIDE } from "../../../shared/raster.ts";
type Props = {
  ref: Ref<HTMLCanvasElement>;
  label: string;
  disabled?: boolean;
  onDown: (x: number, y: number) => void;
  onMove: (x: number, y: number) => void;
  onUp: () => void;
  onCancel: () => void;
  children?: ReactNode;
};
/** One finger draws, two fingers zoom and pan. */
export function Surface(p: Props) {
  const box = useRef<HTMLDivElement>(null),
    layer = useRef<HTMLDivElement>(null);
  const touches = useRef(new Map<number, { x: number; y: number }>());
  const view = useRef({ k: 1, x: 0, y: 0 });
  const pinch = useRef<{ d: number; cx: number; cy: number } | null>(null);
  const drawing = useRef<number | null>(null);
  function point(e: { clientX: number; clientY: number }) {
    const r = layer.current!.getBoundingClientRect();
    const at = (v: number, from: number, size: number) =>
      Math.max(0, Math.min(SIDE - 1, Math.round(((v - from) / size) * SIDE)));
    return [at(e.clientX, r.left, r.width), at(e.clientY, r.top, r.height)] as const;
  }
  function measure() {
    const [a, b] = [...touches.current.values()];
    const r = box.current!.getBoundingClientRect();
    return {
      d: Math.hypot(a.x - b.x, a.y - b.y) || 1,
      cx: (a.x + b.x) / 2 - r.left,
      cy: (a.y + b.y) / 2 - r.top,
    };
  }
  function down(e: PointerEvent) {
    if (e.button) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    touches.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (touches.current.size === 2) {
      if (drawing.current !== null) p.onCancel();
      drawing.current = null;
      pinch.current = measure();
    } else if (touches.current.size === 1 && !p.disabled) {
      drawing.current = e.pointerId;
      p.onDown(...point(e));
    }
  }
  function move(e: PointerEvent) {
    if (!touches.current.has(e.pointerId)) return;
    touches.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (drawing.current === e.pointerId) {
      const parts = e.nativeEvent.getCoalescedEvents?.() || [];
      for (const c of parts.length ? parts : [e.nativeEvent])
        p.onMove(...point(c));
    } else if (pinch.current && touches.current.size === 2) {
      const was = pinch.current,
        now = measure(),
        v = view.current;
      const k = Math.max(1, Math.min(5, (v.k * now.d) / was.d));
      const size = box.current!.clientWidth,
        keep = (t: number) => Math.min(0, Math.max(size * (1 - k), t));
      view.current = {
        k,
        x: keep(now.cx - ((was.cx - v.x) * k) / v.k),
        y: keep(now.cy - ((was.cy - v.y) * k) / v.k),
      };
      pinch.current = now;
      const n = view.current;
      layer.current!.style.transform = `translate(${n.x}px,${n.y}px) scale(${n.k})`;
    }
  }
  function up(e: PointerEvent) {
    touches.current.delete(e.pointerId);
    if (drawing.current === e.pointerId) {
      drawing.current = null;
      p.onUp();
    }
    if (touches.current.size < 2) pinch.current = null;
  }
  return (
    <div
      ref={box}
      className="surface"
      data-disabled={p.disabled || undefined}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      onContextMenu={(e) => e.preventDefault()}
    >
      <div ref={layer} className="surface-layer">
        <canvas ref={p.ref} role="img" aria-label={p.label} />
        {p.children}
      </div>
    </div>
  );
}
