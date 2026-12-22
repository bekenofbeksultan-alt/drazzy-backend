import { useEffect, useState } from "react";
import { Link, Navigate, useNavigate, useParams } from "react-router";
import { judged, modes, type Results, type State } from "../../../shared/protocol.ts";
import { tongue, useI18n } from "../i18n/index.tsx";
import { randomName } from "../i18n/strings.ts";
import { useOrigin } from "../net/link.ts";
import { connect, enter, quit, send, useRoom } from "../net/room.ts";
import { getSession, identify } from "../net/session.ts";
import { AButton, Avatar, Button, Icon, LinkBanner, Loading, Page, Pin, RoundLabel, Timer, calm, explain } from "../ui/index.tsx";
import { Rise } from "../fx/motion.tsx";
import { Valley } from "../fx/Valley.tsx";
import { WinterSwitch } from "../fx/Winter.tsx";
import { Live } from "../game/Live.tsx";
import { Reactions } from "../ui/Reactions.tsx";
import { Confetti } from "../ui/Confetti.tsx";
import { JudgeLink, PlayerList, Qr, StartButton } from "./Lobby.tsx";
import { Statuses } from "./Play.tsx";
import { Awards, RecapView } from "./Results.tsx";
import { Reveal } from "./Reveal.tsx";
export function Screen() {
  const { pin = "" } = useParams();
  const { t, lang } = useI18n();
  const go = useNavigate();
  const { state, known, closed } = useRoom();
  const [error, setError] = useState("");
  useEffect(() => {
    let live = true;
    (async () => {
      if (!getSession()) await identify(randomName(lang), 0);
      connect();
      await enter("watch", pin);
    })().catch((e) => live && setError(explain(e, t)));
    return () => void (live = false);
  }, [pin]);
  const here = state?.code === pin ? state : undefined;
  if (here?.role === "player") return <Navigate to={"/room/" + pin} replace />;
  if (here?.role === "judge" && here.phase === "vote" && judged(here.mode)) return <Navigate to={`/room/${pin}/vote`} replace />;
  if (!here)
    return (
      <Page className="narrow stack">
        {error || (known && closed) ? (
          <>
            <h1 className="headline">{error || t("roomClosed")}</h1>
            <div className="row">
              <AButton onClick={() => go("/room/new")}>{t("createRoom")}</AButton>
              <Link className="button" to="/">{t("home")}</Link>
            </div>
          </>
        ) : (
          <Loading />
        )}
      </Page>
    );
  return (
    <div className="stage big">
      <header className="stage-top">
        <span className="logo">DRAZZY</span>
        <RoundLabel state={here} />
        <Timer state={here} />
        <WinterSwitch />
      </header>
      <LinkBanner />
      <Phase state={here} />
      <Reactions bar={here.role === "judge" && here.phase !== "lobby"} />
      <Controls state={here} />
      {!["reveal", "done"].includes(here.phase) && !here.spectator?.length && <Valley />}
    </div>
  );
}
function Controls({ state }: { state: State }) {
  const { t } = useI18n();
  const go = useNavigate();
  const running = !["lobby", "thinking", "done"].includes(state.phase);
  return (
    <footer className="controls">
      {state.host === state.you && running && (
        <>
          <Button onClick={() => send("pause")}>{t(state.paused ? "resume" : "pause")}</Button>
          <Button disabled={!!state.paused} onClick={() => send("skip")}>{t("skip")}</Button>
        </>
      )}
      <Button onClick={() => quit().then(() => go("/"))}>{t("leave")}</Button>
    </footer>
  );
}
function Phase({ state }: { state: State }) {
  const { t } = useI18n();
  const origin = useOrigin();
  switch (state.phase) {
    case "lobby":
      return (
        <main className="big-lobby">
          <div className="stack">
            <h1 className="caps">{t("enterPin")}</h1>
            <Pin code={state.code} />
            <p className="lead wrap">{origin.replace(/^https?:\/\//, "")}/join</p>
          </div>
          <Qr text={`${origin}/join/${state.code}`} />
          <div className="stack big-players">
            <h2 className="title">
              {t("players")} <span className="pixel">{state.players.length}/{modes[state.mode][1]}</span>
            </h2>
            <PlayerList state={state} />
            {state.host === state.you ? <StartButton state={state} /> : <p className="meta">{t("waitHost")}</p>}
            <div className="row"><JudgeLink state={state} /></div>
          </div>
        </main>
      );
    case "thinking":
      return <Loading label={t(state.theme ? "thinkingTwist" : "thinking")} />;
    case "create":
    case "swap":
    case "twist":
      return (
        <main className="big-round">
          <div className="stack">
            <Rise as="h1" className="display" text={state.theme?.text || ""} />
            {state.phase === "swap" && <Passing state={state} />}
            {state.twists && <Twists state={state} />}
            {!!state.spectator?.length && (
              <div className="thumbs">
                {state.spectator.map((b, i) => (
                  <div key={b.id} className="card">
                    <Live board={b} label={t("watchLive", { n: i + 1 })} />
                    <span className="meta">{t("watchLive", { n: i + 1 })}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
          <Statuses state={state} />
        </main>
      );
    case "reveal":
      return <Reveal state={state} />;
    case "vote":
      return (
        <main className="stack">
          <Rise as="h1" className="display" text={t("voteOnPhones")} />
          <p className="lead">{t("votedOf", { n: state.votedCount, m: state.voters })}</p>
        </main>
      );
    case "done":
      return state.results ? <Finale results={state.results} host={state.host === state.you} /> : null;
  }
}
function Passing({ state }: { state: State }) {
  const { t } = useI18n();
  return (
    <div>
      <p className="lead">{t("passing")}</p>
      <div className="passing" aria-hidden="true">
        {state.players.map((p) => (
          <span key={p.id}>
            <Avatar n={p.avatar} size={56} />
            <i className="chip-cart" />
          </span>
        ))}
      </div>
    </div>
  );
}
function Twists({ state }: { state: State }) {
  const list = state.twists!;
  const [i, setI] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setI((n) => n + 1), 4000);
    return () => clearInterval(timer);
  }, []);
  const now = list[i % list.length];
  const who = state.players.find((p) => p.id === now.uid);
  return (
    <div className="twist" key={i % list.length}>
      <p className="pixel"><Icon name="bolt" /> PLOT TWIST</p>
      <p className="twist-text" lang={tongue(now.text)}>{now.text}</p>
      {who && <p className="row"><Avatar n={who.avatar} /> {who.name}</p>}
    </div>
  );
}
function Finale({ results, host }: { results: Results; host: boolean }) {
  const { t } = useI18n();
  const total = results.nominations.length;
  const [i, setI] = useState(0);
  useEffect(() => {
    if (i >= total) return;
    const timer = setTimeout(() => setI(i + 1), 5000);
    return () => clearTimeout(timer);
  }, [i, total]);
  return (
    <main className="finale">
      {!!total && !calm() && <Confetti />}
      {!total && <h1 className="display">{t(results.scores.some((s) => s.authors.length) ? "resultsTitle" : "nothingDrawn")}</h1>}
      {i < total ? <Awards key={i} results={results} only={i} /> : <Awards results={results} />}
      {i >= total && <RecapView results={results} />}
      {host && i >= total && <AButton onClick={() => send("again")}>{t("playAgain")}</AButton>}
    </main>
  );
}
