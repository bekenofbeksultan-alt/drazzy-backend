import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router";
import { steps, type Board, type Feedback, type Results as Data } from "../../../shared/protocol.ts";
import { Count, Rise, calm } from "../fx/motion.tsx";
import { Mark, Typed } from "../fx/Mark.tsx";
import { Drawing } from "../game/Drawing.tsx";
import { share } from "../game/share.ts";
import { useI18n } from "../i18n/index.tsx";
import { on, quit, room, send, useRoom } from "../net/room.ts";
import { api, useSession } from "../net/session.ts";
import { IdeaCard } from "../ui/Idea.tsx";
import { Postcard } from "../ui/Postcard.tsx";
import { Reactions } from "../ui/Reactions.tsx";
import { Confetti } from "../ui/Confetti.tsx";
import { useAccount } from "../ui/Account.tsx";
import { AButton, Button, Loading, Page, People, Voice, Xp } from "../ui/index.tsx";
export const authors = (r: Data, b: Board) => {
  // In the order they worked on it.
  const ids = [...new Set(steps(r.mode, b).flatMap((s) => s.uids))];
  return ids.flatMap((id) => r.players.find((p) => p.id === id) || []);
};
export function Awards({ results, only }: { results: Data; only?: number }) {
  const { t } = useI18n();
  const list =
    only === undefined
      ? // One card per drawing, however many awards it got.
        [...new Set(results.nominations.map((n) => n.board))].map((board) => ({
          board,
          keys: results.nominations.filter((n) => n.board === board).map((n) => n.key),
        }))
      : results.nominations.slice(only, only + 1).map((n) => ({ board: n.board, keys: [n.key] }));
  return (
    <ul className="awards">
      {list.map(({ keys, board }) => {
        const b = results.boards.find((x) => x.id === board)!;
        return (
          <li key={board} className="panel">
            <Drawing lines={b.lines} label={results.theme?.text || ""} scale={2} />
            <div className="stack">
              {b.idea && <p className="lead">{b.idea}</p>}
              {keys.map((key) => <h2 key={key} className="headline">{t(key)}</h2>)}
              <p className="meta">{t(authors(results, b).length > 1 ? "coCreated" : "createdBy")}</p>
              <People list={authors(results, b)} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
export function RecapView({ results: { recap } }: { results: Data }) {
  const { t } = useI18n();
  if (!recap?.totalStrokes) return null;
  const list: [number | null, string][] = [
    [recap.playersWithStrokes, t("recapPeople")],
    [recap.jointWorks, t("recapJoint")],
    [recap.totalStrokes, t("recapStrokes")],
    [recap.continued, t("recapContinued")],
  ];
  return (
    <ul className="recap">
      {list.map(([n, text]) => n !== null && <li key={text}><span className="pixel">{n}</span> {text}</li>)}
    </ul>
  );
}
export function FeedbackView({ f, idea }: { f: Feedback; idea?: boolean }) {
  const { t } = useI18n();
  return (
    <section className="feedback">
      <h2 className="headline ai">{t(f.source === "local" ? "aiQuestions" : "aiFeedback")}</h2>
      {f.seen && <h3 className="caps">{t("ideaSeen")}</h3>}
      {f.seen && <p className="lead idea-seen"><Typed text={f.seen} /></p>}
      {f.seen && <p className="meta">{t("ideaSeenHint")}</p>}
      <h3 className="caps">{t(idea ? "ideaEssence" : "fbInteresting")}</h3>
      <p className="lead">{f.parts.interesting}</p>
      <h3 className="caps">{t(idea ? "ideaGrowth" : "fbAdapted")}</h3>
      <p className="lead">{f.parts.adapted}</p>
      <h3 className="caps">{t(idea ? "ideaCheck" : "fbImprove")}</h3>
      <p className="lead">{f.parts.improve}</p>
      <h3 className="caps">{t(idea ? "ideaStep" : "fbNext")}</h3>
      <Voice>{idea ? <Mark type="underline" delay={1200}>{f.parts.next}</Mark> : f.parts.next}</Voice>
    </section>
  );
}
function useFeedback(board?: Board) {
  const { lang } = useI18n();
  const [f, setF] = useState<Feedback | "late">();
  useEffect(() => {
    if (!board) return;
    let live = true;
    const off = on("feedback", (v) => live && setF(v));
    // After a reload the answer is already stored with the drawing.
    api<{ feedback?: Feedback }>("/art/" + board.id)
      .then((a) => a.feedback)
      .catch(() => undefined)
      .then((saved) => {
        if (!live) return;
        if (saved) setF(saved);
        else send("feedback", { id: board.id, lang });
      });
    const timer = setTimeout(() => live && setF((v) => v || "late"), 20000);
    return () => {
      live = false;
      off();
      clearTimeout(timer);
    };
  }, [board?.id]);
  return f;
}
export function Results({ results: r, pin }: { results: Data; pin: string }) {
  const { t } = useI18n();
  const go = useNavigate();
  const account = useAccount();
  const user = useSession()?.user;
  const { state } = useRoom();
  const [asked, setAsked] = useState(false);
  const [gift, setGift] = useState(false);
  const works = r.boards.filter((b) => b.lines.length && !b.hidden);
  const mine = works.filter((b) => b.lines.some((l) => l.uid === user?.id));
  // The drawing where this player met the twist tells the most.
  // With ideas every board belongs to the player with the same number.
  const own = r.boards[r.players.findIndex((p) => p.id === user?.id)];
  const best =
    (own?.idea && works.includes(own) && own) ||
    mine.find((b) => steps(r.mode, b).some((s) => s.kind === "twist" && s.uids.includes(user!.id))) || mine[0];
  const feedback = useFeedback(best);
  const solo = r.mode === "solo";
  // Postcards and reactions live as long as the finished room.
  const open = state?.code === pin && state.phase === "done";
  const inLobby = state?.code === pin && state.phase === "lobby";
  useEffect(() => {
    if (asked && inLobby) go("/room/" + pin, { replace: true });
  }, [asked, inLobby]);
  function again() {
    if (solo) return void quit().then(() => go(best?.idea ? "/" : "/solo"));
    // The room lives ten minutes after the game; later a new one is needed.
    if (room().state?.code !== pin) return go("/room/new?mode=" + r.mode);
    setAsked(true);
    send("again");
  }
  const xp = r.xp[user?.id || ""] || 0;
  return (
    <Page className="results">
      {!!r.nominations.length && !calm() && <Confetti />}
      <Rise as="h1" className="display" text={t("resultsTitle")} />
      {best?.idea ? <IdeaCard mode={r.mode} board={best} feedback={feedback} /> : r.theme && <Voice>{r.theme.text}</Voice>}
      {!works.length && <p className="lead">{t("nothingDrawn")}</p>}
      {!!r.nominations.length && <Awards results={r} />}
      {!solo && <RecapView results={r} />}
      {open && !solo && <Reactions bar />}
      {gift && open && <Postcard works={works} first={(best || works[0]).id} onClose={() => setGift(false)} />}
      <div className="split">
        <section className="stack">
          {xp > 0 && (
            <div>
              <p className="pixel gain">+<Count to={xp} /> XP</p>
              <Xp xp={user?.xp || 0} />
            </div>
          )}
          <div className="row">
            <AButton onClick={again}>{t(solo ? (best?.idea ? "ideaNew" : "nextQuest") : "playAgain")}</AButton>
            {best && <Button onClick={() => share(r.mode, best, best.idea || r.theme?.text || "", t)}>{t("share")}</Button>}
            {open && !!works.length && <Button onClick={() => setGift(true)}>{t("postcardGet")}</Button>}
          </div>
          {!solo && (
            <div>
              <button type="button" className="link" onClick={() => quit().then(() => go("/play"))}>{t("leave")}</button>
            </div>
          )}
          {user?.guest && !!mine.length && (
            <div className="panel stack">
              <h2 className="title">{t("keepWork")}</h2>
              <p>{t("keepWorkText")}</p>
              <div><Button onClick={() => account("register")}>{t("signUp")}</Button></div>
            </div>
          )}
        </section>
        {best && !best.idea &&
          (feedback === "late" ? (
            <p className="lead">{t("fbLate")}</p>
          ) : feedback ? (
            <div className="stack">
              <FeedbackView f={feedback} />
              {!solo && <div><Button onClick={() => quit().then(() => go("/solo"))}>{t("toSolo")}</Button></div>}
            </div>
          ) : (
            <Loading label={t("fbWait")} />
          ))}
      </div>
      {!!works.length && (
        <section>
          <h2 className="headline">{t("allWorksTitle")}</h2>
          <div className="thumbs">
            {works.map((b) => (
              <Link key={b.id} to={"/art/" + b.id} className="card">
                <Drawing lines={b.lines} label={r.theme?.text || ""} />
                <span className="meta">{t(authors(r, b).length > 1 ? "coCreated" : "createdBy")}</span>
                <People size={24} list={authors(r, b)} />
              </Link>
            ))}
          </div>
        </section>
      )}
    </Page>
  );
}
