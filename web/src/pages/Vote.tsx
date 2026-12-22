import { useState } from "react";
import { nominations, type State } from "../../../shared/protocol.ts";
import { Drawing } from "../game/Drawing.tsx";
import { Replay } from "../game/Replay.tsx";
import { useI18n } from "../i18n/index.tsx";
import { send } from "../net/room.ts";
import { AButton, Dialog, IconButton, People } from "../ui/index.tsx";
import { report } from "./Reveal.tsx";
import { Stage } from "./Room.tsx";
export function Vote({ state }: { state: State }) {
  const { t } = useI18n();
  const nominated = state.mode === "chaos" || state.mode === "gift";
  const [sent, setSent] = useState<string[]>(Object.keys(state.votes));
  const [pick, setPick] = useState("");
  const [zoom, setZoom] = useState("");
  const gallery = state.gallery || [];
  const key = nominated ? nominations.find((n) => !sent.includes(n)) : sent.length || state.voted ? undefined : "best";
  const open = gallery.some((b) => b.can);
  const seen = gallery.find((b) => b.id === zoom);
  if (!key || !open)
    return (
      <Stage state={state}>
        <main className="narrow stack">
          <h1 className="headline">{t(open ? "voteThanks" : "voteNone")}</h1>
          <p>{t("votedOf", { n: state.votedCount, m: state.voters })}</p>
        </main>
      </Stage>
    );
  const chosen = gallery.some((b) => b.id === pick && b.can);
  const last = key === "best" || key === nominations.at(-1);
  return (
    <Stage state={state}>
      <main className="vote">
        <h1 className="headline">{t(key === "best" ? "voteBest" : (key as "original"))}</h1>
        <div className="thumbs">
          {gallery.map((b, i) => {
            const label = t("workOf", { n: i + 1, m: gallery.length });
            return (
              <div key={b.id} className="card" data-off={!b.can}>
                {b.hidden ? (
                  <p className="meta">{t("hiddenWork")}</p>
                ) : (
                  <button type="button" className="card-pick" aria-pressed={pick === b.id} disabled={!b.can} onClick={() => setPick(b.id)}>
                    <Drawing lines={b.lines} label={label} />
                  </button>
                )}
                {!b.hidden && (
                  <div className="card-foot">
                    <span className="meta">{b.own ? t("yourWork") : ""}</span>
                    <IconButton icon="zoom" label={`${t("zoom")}: ${label}`} onClick={() => setZoom(b.id)} />
                  </div>
                )}
                {b.authors && <People size={24} list={state.players.filter((p) => b.authors!.includes(p.id))} />}
              </div>
            );
          })}
        </div>
        <div className="sticky">
          <AButton
            disabled={!chosen}
            onClick={() => {
              if (!send("vote", key === "best" ? pick : { nomination: key, board: pick })) return;
              setSent((s) => [...s, key]);
              setPick("");
            }}
          >
            {t(last ? "castVote" : "next")}
          </AButton>
        </div>
      </main>
      {seen && !seen.hidden && (
        <Dialog title={t("revealTitle")} onClose={() => setZoom("")}>
          <Replay id={seen.id} mode={state.mode} board={seen} theme={state.theme?.text} label={t("canvas")} />
          <button type="button" className="link quiet" onClick={() => report(seen.id, t("reportAsk"))}>{t("report")}</button>
        </Dialog>
      )}
    </Stage>
  );
}
