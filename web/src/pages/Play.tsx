import { useEffect, useReducer, useRef, useState } from "react";
import type { Prompt, State } from "../../../shared/protocol.ts";
import { SIDE } from "../../../shared/raster.ts";
import { Easel, inks, sizes, type Pen } from "../game/easel.ts";
import { Surface } from "../game/Surface.tsx";
import { tongue, useI18n } from "../i18n/index.tsx";
import { on, send, useClock } from "../net/room.ts";
import { AButton, Avatar, Bezel, Button, Dialog, Icon, IconButton, Led, Loading, Voice } from "../ui/index.tsx";
import { Reveal } from "./Reveal.tsx";
import { Stage } from "./Room.tsx";
export function Play({ state }: { state: State }) {
  const { t } = useI18n();
  const { handover } = useClock(state);
  if (state.phase === "reveal") return <Stage state={state}><Reveal state={state} /></Stage>;
  if (state.phase === "thinking" || !state.board)
    return (
      <Stage state={state}>
        <Loading label={t(state.theme ? "thinkingTwist" : "thinking")} />
      </Stage>
    );
  if (state.players.find((p) => p.id === state.you)?.ready)
    return <Stage state={state}><Waiting state={state} /></Stage>;
  return (
    <Stage state={state} className="stage-game">
      {/* The canvas stays mounted below, so it is ready when the cover lifts. */}
      {handover && state.phase === "swap" && <Handover />}
      <Game state={state} />
    </Stage>
  );
}
function Handover() {
  const { t } = useI18n();
  return (
    <div className="handover" role="status">
      <div className="cartridge" aria-hidden="true"><span /></div>
      <h1 className="headline">{t("passing")}</h1>
      <p className="lead">{t("gotWork")}</p>
    </div>
  );
}
export function Statuses({ state }: { state: State }) {
  const { t } = useI18n();
  return (
    <ul className="players statuses">
      {state.players.map((p) => (
        <li key={p.id} data-offline={p.gone || !p.online}>
          <Led on={p.ready} />
          <Avatar n={p.avatar} />
          <span>{p.name}</span>
          <span className="meta">{t(p.ready ? "submitted" : p.gone ? "away" : "drawing")}</span>
        </li>
      ))}
    </ul>
  );
}
function Waiting({ state }: { state: State }) {
  const { t } = useI18n();
  return (
    <main className="narrow stack">
      <h1 className="headline">{t("submitted")}</h1>
      <p>{t("waitOthers")}</p>
      <Statuses state={state} />
    </main>
  );
}
function Twist({ text, id }: { text: string; id: string }) {
  const [open, setOpen] = useState(true);
  useEffect(() => {
    setOpen(true);
    const timer = setTimeout(setOpen, 4000, false);
    return () => clearTimeout(timer);
  }, [id]);
  return open ? (
    <div className="twist" role="alert">
      <p className="pixel"><Icon name="bolt" /> PLOT TWIST</p>
      <p className="twist-text" lang={tongue(text)}>{text}</p>
    </div>
  ) : (
    <Voice>{text}</Voice>
  );
}
/** The hand of another player: follows their strokes and fades when they stop. */
function Peer({ name, avatar, x, y, n }: { name: string; avatar: number; x: number; y: number; n: number }) {
  const [idle, setIdle] = useState(false);
  useEffect(() => {
    setIdle(false);
    const timer = setTimeout(setIdle, 1800, true);
    return () => clearTimeout(timer);
  }, [n]);
  return (
    <div className="peer" data-idle={idle} aria-hidden="true" style={{ left: (x / SIDE) * 100 + "%", top: (y / SIDE) * 100 + "%" }}>
      <svg width="20" height="22" viewBox="0 0 20 22"><path d="M2 2L18 10L10.500 12.500L7 20Z" /></svg>
      <span><Avatar n={avatar} size={20} />{name}</span>
    </div>
  );
}
function Game({ state }: { state: State }) {
  const { t, lang } = useI18n();
  const { board, phase } = state;
  const canvas = useRef<HTMLCanvasElement>(null);
  const [easel, setEasel] = useState<Easel>();
  const [, redraw] = useReducer((n: number) => n + 1, 0);
  const [pen, setPen] = useState<Pen>({ tool: "pen", color: inks[0], size: sizes[1] });
  const [picking, setPicking] = useState<"color" | "size" | null>(null);
  const [full, setFull] = useState(false);
  const [hints, setHints] = useState<Prompt[]>([]);
  const [hinting, setHinting] = useState(false);
  const [asked, setAsked] = useState(0);
  const [peers, setPeers] = useState<Record<string, { x: number; y: number; n: number }>>({});
  const solo = state.mode === "solo";
  useEffect(() => {
    const e = new Easel(canvas.current!, redraw);
    e.onLimit = () => setFull(true);
    e.onPeer = (uid, x, y) => setPeers((l) => ({ ...l, [uid]: { x, y, n: (l[uid]?.n || 0) + 1 } }));
    setEasel(e);
    return () => e.dispose();
  }, []);
  useEffect(() => easel?.load(board!, phase, solo), [easel, board, phase, solo]);
  useEffect(() => {
    setHints([]);
    setAsked(0);
    setFull(false);
    setPeers({});
  }, [phase, board!.id]);
  useEffect(() => on("hint", (h: Prompt) => setHints((l) => [...l, h])), []);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.code !== "KeyZ") return;
      e.preventDefault();
      if (e.shiftKey) easel?.redo();
      else easel?.undo();
    };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, [easel]);
  const left = state.hints - asked;
  function ask() {
    if (left > 0 && send("hint", lang)) setAsked((n) => n + 1);
  }
  function hint() {
    setHinting(true);
    if (!hints.length && !asked) ask();
  }
  const waiting = hints.length < asked;
  const from = board!.cuts.at(-1) || 0;
  const about = board!.idea || state.theme?.text;
  return (
    <main className="game">
      <div className="game-prompt">
        {phase === "twist" && board!.twist ? (
          <Twist text={board!.twist.text} id={board!.id} />
        ) : null}
        <h1 className={phase === "create" ? "headline" : "title"} lang={tongue(about)}>{about}</h1>
        {phase === "create" && board!.question && <Voice>{board!.question.text}</Voice>}
        {phase === "swap" && <p className="meta">{t("startedLike")}</p>}
        {full && <p className="error" role="alert">{t("limit")}</p>}
      </div>
      <div className="game-canvas">
        <Bezel>
          <Surface
            ref={canvas}
            label={t("canvas")}
            disabled={!!state.paused || full}
            onDown={(x, y) => {
              setPicking(null);
              easel?.down(x, y, pen);
            }}
            onMove={(x, y) => easel?.move(x, y)}
            onUp={() => easel?.up()}
            onCancel={() => easel?.cancel()}
          >
            {Object.entries(peers).map(([uid, p]) => {
              const who = state.players.find((x) => x.id === uid);
              return who && uid !== state.you && <Peer key={uid} name={who.name} avatar={who.avatar} {...p} />;
            })}
          </Surface>
        </Bezel>
        {!!state.paused && (
          <div className="cover" role="status">
            <p className="title">{t("paused")}</p>
            <p>{t("pausedText")}</p>
          </div>
        )}
      </div>
      <div className="tools" role="toolbar" aria-label={t("brush")}>
        <Button
          className="icon-button only-small"
          aria-label={t("color")}
          aria-expanded={picking === "color"}
          onClick={() => setPicking((p) => (p === "color" ? null : "color"))}
        >
          <span className="ink" style={{ background: pen.color }} />
        </Button>
        <Button
          className="icon-button only-small"
          aria-label={t("brush")}
          aria-pressed={pen.tool === "pen"}
          aria-expanded={picking === "size"}
          onClick={() => {
            setPicking((p) => (p === "size" ? null : "size"));
            setPen((p) => ({ ...p, tool: "pen" }));
          }}
        >
          <span className="dot" style={{ width: 4 + pen.size, height: 4 + pen.size }} />
        </Button>
        <div className="palette" data-open={picking === "color"}>
          {inks.map((c) => (
            <button
              key={c}
              type="button"
              aria-label={`${t("color")} ${c}`}
              aria-pressed={pen.color === c}
              onClick={() => {
                setPen((p) => ({ ...p, color: c, tool: p.tool === "erase" ? "pen" : p.tool }));
                setPicking(null);
              }}
            >
              <span className="ink" style={{ background: c }} />
            </button>
          ))}
        </div>
        <div className="sizes" data-open={picking === "size"}>
          {sizes.map((s, i) => (
            <Button
              key={s}
              className="icon-button"
              aria-label={t(`size${i as 0}`)}
              aria-pressed={pen.tool !== "fill" && pen.size === s}
              onClick={() => {
                setPen((p) => ({ ...p, size: s, tool: p.tool === "fill" ? "pen" : p.tool }));
                setPicking(null);
              }}
            >
              <span className="dot" style={{ width: 4 + s, height: 4 + s }} />
            </Button>
          ))}
        </div>
        <IconButton icon="erase" label={t("eraser")} aria-pressed={pen.tool === "erase"} onClick={() => setPen((p) => ({ ...p, tool: p.tool === "erase" ? "pen" : "erase" }))} />
        <IconButton icon="fill" label={t("fill")} aria-pressed={pen.tool === "fill"} onClick={() => setPen((p) => ({ ...p, tool: p.tool === "fill" ? "pen" : "fill" }))} />
        <IconButton icon="undo" label={t("undo")} disabled={!easel?.touched(from)} onClick={() => easel?.undo()} />
        <IconButton icon="redo" label={t("redo")} disabled={!easel?.canRedo} onClick={() => easel?.redo()} />
      </div>
      <div className="actions">
        <Button onClick={hint}><span className="voice-dot" aria-hidden="true" />{t("inspiration")}</Button>
        {state.extends > 0 && <Button onClick={() => send("extend")}>{t("extend")}</Button>}
        <AButton disabled={!easel || easel.empty || !!state.paused} onClick={() => easel?.submit()}>{t("done")}</AButton>
      </div>
      {hinting && (
        <Dialog title={t("inspiration")} onClose={() => setHinting(false)}>
          <div className="stack">
            {hints.map((h, i) => <Voice key={i}>{h.text}</Voice>)}
            {waiting && <Loading />}
            <p className="meta">{t("hintsLeft", { n: Math.max(0, left) })}</p>
            {left > 0 && !waiting && <div><Button onClick={ask}>{t("hintAsk")}</Button></div>}
          </div>
        </Dialog>
      )}
    </main>
  );
}
