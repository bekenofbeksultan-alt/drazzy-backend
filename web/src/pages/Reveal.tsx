import type { State } from "../../../shared/protocol.ts";
import { Replay } from "../game/Replay.tsx";
import { useI18n } from "../i18n/index.tsx";
import { send } from "../net/room.ts";
import { IconButton, People } from "../ui/index.tsx";
export function report(id: string, ask: string) {
  if (confirm(ask)) send("report", id);
}
/** One drawing at a time, everyone sees the same one. */
export function Reveal({ state, controls = true }: { state: State; controls?: boolean }) {
  const { t } = useI18n();
  const i = state.reveal || 0,
    all = state.gallery || [];
  const work = all[i];
  if (!work) return null;
  const label = t("workOf", { n: i + 1, m: all.length });
  return (
    <main className="reveal">
      <div className="row spread">
        <h1 className="title">{label}</h1>
        {controls && state.host === state.you && (
          <div className="row">
            <IconButton icon="left" label={t("prevWork")} disabled={!i} onClick={() => send("slide", -1)} />
            <IconButton icon="right" label={t("nextWork")} onClick={() => send("slide", 1)} />
          </div>
        )}
      </div>
      {work.hidden ? (
        <p className="panel">{t("hiddenWork")}</p>
      ) : (
        <Replay id={work.id} mode={state.mode} board={work} theme={state.theme?.text} label={label} />
      )}
      {work.authors && <People list={state.players.filter((p) => work.authors!.includes(p.id))} />}
      {!work.hidden && (
        <button type="button" className="link quiet" onClick={() => report(work.id, t("reportAsk"))}>{t("report")}</button>
      )}
    </main>
  );
}
