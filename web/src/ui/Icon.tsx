const paths = {
  brush: "M4 20c4 0 6-1 6-4a3 3 0 0 0-5-2c-1 1 0 4-1 6zM10 13L19 4l2 2-9 9",
  erase: "M8 20L3 15 14 4l6 6-10 10zM9 9l6 6M8 20h12",
  fill: "M10 3l9 9-7 7-8-8 7-7M4 12h14M21 15c-1 2-2 3-2 4a2 2 0 0 0 4 0c0-1-1-2-2-4z",
  undo: "M8 5L3 10l5 5M3 10h11a6 5 0 0 1 0 10h-3",
  redo: "M16 5l5 5-5 5M21 10H10a6 5 0 0 0 0 10h3",
  dice: "M4 4h16v16H4zM8 8h.01M16 8h.01M12 12h.01M8 16h.01M16 16h.01",
  lock: "M6 11h12v9H6zM8 11V8a4 4 0 0 1 8 0v3",
  snow: "M12 2v20M3 7l18 10M21 7L3 17M9 3l3 3 3-3M9 21l3-3 3 3",
  bolt: "M13 2L5 14h6l-1 8 9-13h-7l1-7z",
  close: "M5 5l14 14M19 5L5 19",
  zoom: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16 16l5 5",
  check: "M4 12l6 6L20 6",
  left: "M15 4l-8 8 8 8",
  right: "M9 4l8 8-8 8",
};
export function Icon({ name }: { name: keyof typeof paths }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d={paths[name]} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="square" />
    </svg>
  );
}
