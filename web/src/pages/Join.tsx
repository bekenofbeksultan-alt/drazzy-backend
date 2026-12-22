import { useEffect, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import type { Phase } from "../../../shared/protocol.ts";
import { useI18n } from "../i18n/index.tsx";
import { enter, room } from "../net/room.ts";
import { api, ApiError, useSession } from "../net/session.ts";
import { AButton, Button, Led, Loading, Page, PinInput, explain } from "../ui/index.tsx";
import { Identity } from "../ui/Identity.tsx";
import { identify } from "../net/session.ts";
import { randomName } from "../i18n/strings.ts";
import type { Key } from "../i18n/strings.ts";
type Info = { phase: Phase; players: number; max: number };
export function Join() {
  const { pin } = useParams();
  return pin ? <Enter key={pin} pin={pin} /> : <Ask />;
}
function Ask({ error }: { error?: Key }) {
  const { t } = useI18n();
  const go = useNavigate();
  return (
    <Page className="narrow stack">
      <h1 className="headline">{t("enterPin")}</h1>
      <PinInput autoFocus error={!!error} onDone={(pin) => go("/join/" + pin)} />
      {error && (
        <p className="error" role="alert">
          <Led on={false} /> {t(error)}
        </p>
      )}
    </Page>
  );
}
function Enter({ pin }: { pin: string }) {
  const { t, lang } = useI18n();
  const go = useNavigate();
  const session = useSession();
  const [info, setInfo] = useState<Info | Key | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    // Kicked or closed: say so once instead of a plain form.
    api<Info>("/rooms/" + pin)
      .then(setInfo)
      .catch((e) => setInfo(e instanceof ApiError && e.status === 404 ? "roomNotFound" : "failed"));
  }, [pin]);
  if (!info) return <Page><Loading /></Page>;
  if (typeof info === "string") return <Ask error={info} />;
  if (info.phase !== "lobby" || info.players >= info.max) {
    const watch = async () => {
      try {
        if (!session) await identify(randomName(lang), 0);
        await enter("watch", pin);
        go("/screen/" + pin);
      } catch (e) {
        setError(explain(e, t));
      }
    };
    return (
      <Page className="narrow stack">
        <h1 className="headline">{t(info.phase === "lobby" ? "roomFull" : "roomStarted")}</h1>
        <div className="row">
          <AButton onClick={watch}>{t("watch")}</AButton>
          <Link className="button" to="/room/new">{t("createOwn")}</Link>
        </div>
        <p className="error" role="alert">{error}</p>
      </Page>
    );
  }
  return (
    <Page className="narrow stack">
      {room().closed === "kicked" && <p className="banner">{t("kicked")}</p>}
      <p className="caps">{t("room")} <span className="pixel">{pin}</span></p>
      <Identity
        action={t("enterGame")}
        onDone={async () => {
          await enter("join", pin);
          go("/room/" + pin, { replace: true });
        }}
      />
    </Page>
  );
}
export function Judge() {
  const { pin = "" } = useParams();
  const [query] = useSearchParams();
  const { t } = useI18n();
  const go = useNavigate();
  const [failed, setFailed] = useState(false);
  if (failed)
    return (
      <Page className="narrow stack">
        <h1 className="headline">{t("judgeFail")}</h1>
        <div className="row">
          <Button onClick={() => go("/join/" + pin)}>{t("back")}</Button>
        </div>
      </Page>
    );
  return (
    <Page className="narrow stack">
      <p>{t("judgeRole")}</p>
      <Identity
        action={t("goOn")}
        onDone={() =>
          enter("judge", { code: pin, ticket: query.get("ticket") }).then(
            () => go("/screen/" + pin, { replace: true }),
            () => setFailed(true),
          )
        }
      />
    </Page>
  );
}
