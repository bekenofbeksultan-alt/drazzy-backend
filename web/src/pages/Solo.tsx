import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { useI18n } from "../i18n/index.tsx";
import { enter, send } from "../net/room.ts";
import { api, getSession, useSession } from "../net/session.ts";
import { Identity } from "../ui/Identity.tsx";
import { AButton, Button, Dialog, Icon, Loading, Page, explain } from "../ui/index.tsx";
import { picture } from "./Hub.tsx";
type Start = { quest?: number; daily?: boolean; idea?: string };
/** Starts a solo game, asking for a nickname first when there is none. */
export function useSolo() {
  const { t, lang } = useI18n();
  const go = useNavigate();
  const [asked, setAsked] = useState<Start | null>(null);
  const [error, setError] = useState("");
  async function run(start: Start) {
    const { code } = await enter("create", {
      mode: "solo",
      ...start,
      ideas: !!start.idea,
      level: start.quest ? Math.min(2, Math.floor((start.quest - 1) / 5)) : 1,
      rounds: { create: 120, swap: 120, twist: 120 },
      lang,
    });
    send("start");
    go(`/room/${code}/play`);
  }
  return {
    play: (start: Start) =>
      getSession() ? run(start).catch((e) => setError(explain(e, t))) : setAsked(start),
    dialog: (
      <>
        {error && <p className="banner" role="alert">{error}</p>}
        {asked && (
          <Dialog title={asked.idea || "Solo Quest"} onClose={() => setAsked(null)}>
            <Identity action={t("start")} onDone={() => run(asked)} />
          </Dialog>
        )}
      </>
    ),
  };
}
type Quest = { n: number; text: string; art?: string };
export function Solo() {
  const { t, lang } = useI18n();
  const user = useSession()?.user;
  const { play, dialog } = useSolo();
  const [data, setData] = useState<{ passed: number; quests: Quest[] }>();
  useEffect(() => {
    api<typeof data>("/solo?lang=" + lang).then(setData, () => {});
  }, [lang, user?.id]);
  return (
    <Page className="narrow stack">
      {dialog}
      <h1 className="headline">{t("soloTitle")}</h1>
      <p>{t("soloIntro")}</p>
      {!data ? (
        <Loading />
      ) : (
        <ol className="ladder">
          {data.quests.map((q) => {
            const now = q.n === data.passed + 1,
              locked = q.n > data.passed + 1;
            return (
              <li key={q.n} data-now={now} data-locked={locked}>
                <span className="pixel">{String(q.n).padStart(2, "0")}</span>
                <div>
                  <p className="title">{q.text}</p>
                  {locked && <p className="meta"><Icon name="lock" /> {t("locked")}</p>}
                  {q.n <= data.passed && <p className="meta">{t("passed")}</p>}
                </div>
                {q.art && <img className="drawing" src={picture(q.art)} alt="" />}
                {now && <AButton onClick={() => play({ quest: q.n })}>{t("start")}</AButton>}
                {q.n <= data.passed && <Button onClick={() => play({ quest: q.n })}>{t("repeat")}</Button>}
              </li>
            );
          })}
        </ol>
      )}
    </Page>
  );
}
