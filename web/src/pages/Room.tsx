import { useEffect, useState, type ReactNode } from "react";
import { Navigate, useNavigate, useParams } from "react-router";
import { judged, type State } from "../../../shared/protocol.ts";
import { useI18n } from "../i18n/index.tsx";
import { connect, quit, useRoom } from "../net/room.ts";
import { useSession } from "../net/session.ts";
import { AButton, Button, Dialog, IconButton, LinkBanner, Loading, Page, RoundLabel, Timer } from "../ui/index.tsx";
import { WinterSwitch } from "../fx/Winter.tsx";
import { Reactions } from "../ui/Reactions.tsx";
import { Lobby } from "./Lobby.tsx";
import { Play } from "./Play.tsx";
import { Results } from "./Results.tsx";
import { Vote } from "./Vote.tsx";
const place = {
  lobby: "",
  thinking: "play",
  create: "play",
  swap: "play",
  twist: "play",
  reveal: "play",
  vote: "vote",
  done: "results",
};
/** Keeps the address in step with the phase, whatever link was opened. */
export function RoomPages() {
  const { pin = "", view = "" } = useParams();
  const { t } = useI18n();
  const go = useNavigate();
  const session = useSession();
  const { state, known, last } = useRoom();
  useEffect(() => void connect(), [session?.token]);
  const here = state?.code === pin ? state : undefined;
  const kept = last?.code === pin && (!here || here.phase === "lobby" || here.phase === "done");
  if (!session) return <Navigate to={"/join/" + pin} replace />;
  if (view === "results" && kept) return <Results results={last.results} pin={pin} />;
  if (!known) return <Page><Loading /></Page>;
  if (!here) {
    if (state)
      return (
        <Page className="narrow stack">
          <h1 className="headline">{t("otherGame")}</h1>
          <div className="row">
            <AButton onClick={() => go("/room/" + state.code)}>{t("returnGame")}</AButton>
            <Button onClick={() => quit().then(() => go("/join/" + pin))}>{t("leave")}</Button>
          </div>
        </Page>
      );
    return <Navigate to={"/join/" + pin} replace />;
  }
  if (here.role === "watcher" || (here.role === "judge" && !(here.phase === "vote" && judged(here.mode))))
    return <Navigate to={"/screen/" + pin} replace />;
  const want = place[here.phase];
  if (want !== view)
    return <Navigate to={`/room/${pin}${want && "/" + want}`} replace />;
  if (here.phase === "lobby") return here.mode === "solo" ? <Page><Loading /></Page> : <Lobby state={here} />;
  if (here.phase === "vote") return <Vote state={here} />;
  if (here.phase === "done") return <Page><Loading /></Page>;
  return <Play state={here} />;
}
/** Bare frame for the game itself: nothing but the round, the clock and the exit. */
export function Stage({ state, children, className = "" }: { state: State; children: ReactNode; className?: string }) {
  const { t } = useI18n();
  const go = useNavigate();
  const [asking, setAsking] = useState(false);
  return (
    <div className={"stage " + className}>
      <header className="stage-top">
        <RoundLabel state={state} />
        <Timer state={state} />
        <WinterSwitch />
        <IconButton icon="close" label={t("leave")} onClick={() => setAsking(true)} />
      </header>
      <LinkBanner />
      {children}
      {state.phase === "reveal" && <Reactions bar />}
      {asking && (
        <Dialog title={t("leave")} onClose={() => setAsking(false)}>
          <div className="stack">
            <p>{t("leaveAsk")}</p>
            <div className="row">
              <Button onClick={() => quit().then(() => go(state.mode === "solo" ? "/solo" : "/play"))}>{t("leave")}</Button>
              <Button onClick={() => setAsking(false)}>{t("cancel")}</Button>
            </div>
          </div>
        </Dialog>
      )}
    </div>
  );
}
