import { useNavigate } from "react-router";
import { useI18n } from "../i18n/index.tsx";
import { Replay } from "../game/Replay.tsx";
import { demo } from "../game/demo.ts";
import { useSession } from "../net/session.ts";
import { AButton, Page, PinInput, Voice } from "../ui/index.tsx";
import { quest } from "../../../texts.ts";
export function Landing() {
  const { t, lang } = useI18n();
  const go = useNavigate();
  const session = useSession();
  const how = [
    ["CREATE", "howCreate"],
    ["SWAP", "howSwap"],
    ["CHAOS", "howChaos"],
    ["REVEAL", "howReveal"],
  ] as const;
  return (
    <Page
      className="landing"
      footer={
        <footer className="foot">
          <span>GDG AI Winter Hackathon</span>
          <a href="https://github.com/bekenofbeksultan-alt/drazzy-backend">GitHub</a>
        </footer>
      }
    >
      <section className="hero">
        <div className="hero-text">
          <h1 className="display">{t("heroTitle")}</h1>
          <p className="lead">{t("heroText")}</p>
          <div className="hero-actions">
            <AButton onClick={() => go(session ? "/play" : "/room/new")}>
              {t(session ? "toHub" : "createGame")}
            </AButton>
            <div>
              <p className="caps">{t("havePin")}</p>
              <PinInput onDone={(pin) => go("/join/" + pin)} />
            </div>
          </div>
        </div>
        <Replay id="demo" mode="chaos" board={demo} label={t("canvas")} loop caption={false} />
      </section>
      <section>
        <h2 className="headline">{t("howTitle")}</h2>
        <ol className="how">
          {how.map(([name, key], i) => (
            <li key={name}>
              <span className="pixel">0{i + 1}</span>
              <div>
                <h3 className="caps">{name}</h3>
                <p>{t(key)}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>
      <section className="split">
        <div>
          <h2 className="headline">{t("examplesTitle")}</h2>
          <div className="stack examples">
            {[21, 10, 17, 14].map((n) => (
              <Voice key={n}>{quest(n, lang)}</Voice>
            ))}
          </div>
        </div>
        <div>
          <h2 className="headline">{t("whyTitle")}</h2>
          <div className="stack">
            <p>{t("why1")}</p>
            <p>{t("why2")}</p>
            <p>{t("why3")}</p>
          </div>
        </div>
      </section>
    </Page>
  );
}
