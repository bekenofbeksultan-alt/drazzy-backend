import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router";
import { levelOf } from "../../../shared/protocol.ts";
import { useI18n } from "../i18n/index.tsx";
import { api, useSession } from "../net/session.ts";
import { useAccount } from "../ui/Account.tsx";
import { AButton, Avatar, Button, Icon, Page, PinInput, Voice, Xp } from "../ui/index.tsx";
import type { PassportData } from "./Passport.tsx";
import { useSolo } from "./Solo.tsx";
export const picture = (id: string) => `/api/art/${id}/png`;
export function Hub() {
  const { t, lang } = useI18n();
  const go = useNavigate();
  const account = useAccount();
  const user = useSession()?.user;
  const { play, dialog } = useSolo();
  const [daily, setDaily] = useState<{ text: string; reward: number; done: boolean }>();
  const [recent, setRecent] = useState<PassportData["arts"]>([]);
  useEffect(() => {
    api<typeof daily>("/daily?lang=" + lang).then(setDaily, () => {});
    if (user)
      api<PassportData>("/passport/" + user.id).then(
        (p) => setRecent(p.arts.filter((a) => !a.hidden).slice(0, 3)),
        () => {},
      );
  }, [lang, user?.id]);
  const modes = [
    ["gift", "Surprise Gift", "giftText"],
    ["duo", "Duo", "duoText"],
    ["battle", "Battle", "battleText"],
    ["team", "Team Battle", "teamText"],
  ] as const;
  return (
    <Page className="hub">
      {dialog}
      <section className="hub-me">
        {user && <Avatar n={user.avatar} size={64} />}
        <div>
          <p className="title">{user?.name || t("guest")}</p>
          {user && (
            <p className="caps">
              {t("level")} <span className="pixel">{levelOf(user.xp)}</span>
            </p>
          )}
          <Xp xp={user?.xp || 0} />
        </div>
        {user?.guest && (
          <div>
            <p className="meta">{t("guest")}</p>
            <button type="button" className="link" onClick={() => account("register")}>{t("keepProgress")}</button>
          </div>
        )}
      </section>
      {daily && (
        <section className="panel daily">
          <div>
            <h2 className="caps">{t("dailyMission")}</h2>
            <Voice>{daily.text}</Voice>
            <p className="meta">{daily.done ? t("dailyDone") : <><span className="pixel">+{daily.reward}</span> XP</>}</p>
          </div>
          {!daily.done && <Button onClick={() => play({ daily: true })}>{t("start")}</Button>}
        </section>
      )}
      <section>
        <h1 className="headline">{t("modesTitle")}</h1>
        <ul className="modes">
          <li className="modes-main">
            <div>
              <h2>Creative Chaos</h2>
              <p>{t("chaosText")}</p>
            </div>
            <AButton onClick={() => go("/room/new")}>{t("createRoom")}</AButton>
          </li>
          <li>
            <div>
              <h2>Solo Quest</h2>
              <p>{t("soloText")}</p>
            </div>
            <Link className="button" to="/solo">{t("open")}</Link>
          </li>
          {modes.map(([mode, name, text]) => (
            <li key={mode}>
              <div>
                <h2>{name}</h2>
                <p>{t(text)}</p>
              </div>
              <Link className="button" to={"/room/new?mode=" + mode}>{t("createRoom")}</Link>
            </li>
          ))}
          <li className="modes-soon">
            <div>
              <h2>Creative Mix</h2>
              <p>{t("mixText")}</p>
            </div>
            <span className="caps"><Icon name="lock" /> {t("soon")}</span>
          </li>
        </ul>
      </section>
      <section>
        <p className="caps">{t("havePin")}</p>
        <PinInput onDone={(pin) => go("/join/" + pin)} />
      </section>
      <section>
        <h2 className="headline">{t("recent")}</h2>
        {recent.length ? (
          <>
            <div className="thumbs three">
              {recent.map((a) => (
                <Link key={a.id} to={"/art/" + a.id}>
                  <img className="drawing" src={picture(a.id)} alt={a.theme || ""} />
                </Link>
              ))}
            </div>
            <Link to={"/passport/" + user!.id}>{t("allWorks")}</Link>
          </>
        ) : (
          <p className="meta">{t("noRecent")}</p>
        )}
      </section>
    </Page>
  );
}
