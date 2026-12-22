import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import { steps, type Board, type Feedback, type Mode, type Person } from "../../../shared/protocol.ts";
import { Drawing } from "../game/Drawing.tsx";
import { Replay, stepKey } from "../game/Replay.tsx";
import { download, share } from "../game/share.ts";
import { tongue, useI18n } from "../i18n/index.tsx";
import type { Key } from "../i18n/strings.ts";
import { ApiError, api, useSession } from "../net/session.ts";
import { AButton, Avatar, Bezel, Button, Loading, Page, Voice } from "../ui/index.tsx";
import { FeedbackView } from "./Results.tsx";
import { useCountry } from "./Passport.tsx";
type Data = {
  id: string;
  hidden: boolean;
  mode: Mode;
  theme?: string;
  twist?: string;
  nominations: string[];
  board: Board;
  people: Record<string, Person>;
  feedback?: Feedback;
};
export function Art() {
  const { id = "" } = useParams();
  const { t } = useI18n();
  const country = useCountry();
  const session = useSession();
  const [a, setA] = useState<Data | Key>();
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    setA(undefined);
    api<Data>("/art/" + id).then(setA, (e) =>
      setA(e instanceof ApiError && e.status === 410 ? "hiddenWork" : e instanceof ApiError && e.status === 404 ? "notFound" : "failed"),
    );
  }, [id, session?.token]);
  if (!a) return <Page><Loading /></Page>;
  if (typeof a === "string")
    return <Page className="narrow"><h1 className="headline">{t(a)}</h1></Page>;
  const list = steps(a.mode, a.board);
  return (
    <Page className="art">
      <div className="art-canvas">
        {playing ? (
          <Replay id={a.id} mode={a.mode} board={a.board} theme={a.theme} label={a.theme || t("canvas")} />
        ) : (
          <>
            <Bezel><Drawing lines={a.board.lines} label={a.theme || t("canvas")} scale={2} /></Bezel>
            <div className="row"><Button onClick={() => setPlaying(true)}>{t("revealTitle")}</Button></div>
          </>
        )}
      </div>
      <div className="stack">
        <h1 className="headline" lang={tongue(a.theme)}>{a.theme}</h1>
        {a.twist && <><h2 className="caps">{t("stepTwist")}</h2><Voice>{a.twist}</Voice></>}
        {a.hidden && <p className="banner">{t("hiddenWork")}</p>}
        <h2 className="caps">{t(Object.keys(a.people).length > 1 ? "coauthors" : "createdBy")}</h2>
        <ol className="credits">
          {list.flatMap((s, i) =>
            s.uids.map((uid) => {
              const p = a.people[uid];
              return (
                p && (
                  <li key={i + uid}>
                    <Avatar n={p.avatar} />
                    <span>
                      <Link to={"/passport/" + p.id}>{p.name}</Link>
                      <span className="meta"> {[t(stepKey[s.kind]), p.country && country(p.country)].filter(Boolean).join(" · ")}</span>
                    </span>
                  </li>
                )
              );
            }),
          )}
        </ol>
        {!!a.nominations.length && (
          <>
            <h2 className="caps">{t("nominationsTitle")}</h2>
            <ul className="row">{a.nominations.map((n) => <li key={n} className="tag">{t(n as "original")}</li>)}</ul>
          </>
        )}
        <div className="row">
          <AButton onClick={() => share(a.mode, a.board, a.theme || "", t)}>{t("share")}</AButton>
          <Button onClick={() => download(a.board)}>{t("download")}</Button>
        </div>
        {a.feedback && <FeedbackView f={a.feedback} idea={!!a.board.idea} />}
        {session && !a.hidden && (
          <div>
            <button
              type="button"
              className="link quiet"
              onClick={() => confirm(t("reportAsk")) && api(`/art/${id}/report`, "POST").then(() => setA("reported"))}
            >
              {t("report")}
            </button>
          </div>
        )}
      </div>
    </Page>
  );
}
