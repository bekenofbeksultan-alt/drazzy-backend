import { useEffect, useState, type FormEvent } from "react";
import { IDEA_MAX, steps, type Board, type Feedback, type Mode, type State } from "../../../shared/protocol.ts";
import { Drawing } from "../game/Drawing.tsx";
import { Replay, stepKey } from "../game/Replay.tsx";
import { tongue, useI18n } from "../i18n/index.tsx";
import { on, send } from "../net/room.ts";
import { useSolo } from "../pages/Solo.tsx";
import { Mark } from "../fx/Mark.tsx";
import { FeedbackView } from "../pages/Results.tsx";
import { AButton, Button, Loading } from "./index.tsx";
function Field({ id, value, onChange }: { id: string; value: string; onChange: (v: string) => void }) {
  const { t } = useI18n();
  return (
    <>
      <label htmlFor={id} className="title">{t("ideaAsk")}</label>
      <input id={id} value={value} maxLength={IDEA_MAX} placeholder={t("ideaPlaceholder")} autoComplete="off" onChange={(e) => onChange(e.target.value)} />
    </>
  );
}
/** The shortest way in: write an idea and start drawing it. */
export function IdeaStart() {
  const { t } = useI18n();
  const { play, dialog } = useSolo();
  const [idea, setIdea] = useState("");
  function submit(e: FormEvent) {
    e.preventDefault();
    void play({ idea: idea.trim() });
  }
  return (
    <>
      {dialog}
      <form className="idea-start" onSubmit={submit}>
        <Field id="idea" value={idea} onChange={setIdea} />
        <div className="row">
          <AButton type="submit" disabled={idea.trim().length < 3}>{t("ideaStart")}</AButton>
          <span className="meta">{t("ideaSolo")}</span>
        </div>
      </form>
    </>
  );
}
/** The same question in the lobby, before a game with others. */
export function IdeaLobby({ state }: { state: State }) {
  const { t } = useI18n();
  const [idea, setIdea] = useState(state.myIdea || "");
  const [bad, setBad] = useState(false);
  useEffect(() => on("invalid", (why) => why === "idea" && setBad(true)), []);
  const saved = !!state.myIdea && state.myIdea === idea.trim();
  return (
    <form
      className="panel idea-start"
      onSubmit={(e) => {
        e.preventDefault();
        setBad(false);
        send("idea", idea);
      }}
    >
      <Field id="lobby-idea" value={idea} onChange={setIdea} />
      <div className="row">
        <Button type="submit" disabled={saved || idea.trim().length < 3}>{t("ideaSave")}</Button>
        {saved && <span className="meta" role="status">{t("ideaSaved")}</span>}
      </div>
      {bad && !saved && <p className="error" role="alert">{t("ideaBad")}</p>}
    </form>
  );
}
/** What a player leaves with: the idea growing from its first line, and what to do next. */
export function IdeaCard({ mode, board, feedback }: { mode: Mode; board: Board; feedback?: Feedback | "late" }) {
  const { t } = useI18n();
  const [now, setNow] = useState(0);
  const said = { create: board.question?.text, swap: undefined, twist: board.twist?.text };
  return (
    <section className="panel idea-card">
      <header>
        <p className="caps">{t("ideaCard")}</p>
        <h2 className="display" lang={tongue(board.idea)}><Mark type="underline">{board.idea}</Mark></h2>
      </header>
      <div className="idea-grow" data-looking={!feedback}>
        <Replay id={board.id} mode={mode} board={board} label={t("ideaGrows")} caption={false} loop onStep={setNow} />
        <ol className="idea-steps">
          {steps(mode, board).map((s, i) => {
            const name = t(s.kind === "create" ? "ideaFirst" : stepKey[s.kind]);
            const text = said[s.kind];
            return (
              <li key={i} data-now={i === now} data-past={i < now}>
                <Drawing lines={board.lines.slice(0, s.to)} label={`${board.idea}, ${name}`} />
                <div>
                  <h3 className="title">{i + 1}. {name}</h3>
                  {text && <p lang={tongue(text)}>{text}</p>}
                </div>
              </li>
            );
          })}
        </ol>
      </div>
      {feedback === "late" ? <p className="lead">{t("fbLate")}</p> : feedback ? <FeedbackView f={feedback} idea /> : <Loading label={t("fbWait")} />}
    </section>
  );
}
