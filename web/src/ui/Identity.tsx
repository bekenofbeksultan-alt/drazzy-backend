import { useState, type FormEvent } from "react";
import { useI18n } from "../i18n/index.tsx";
import { randomName } from "../i18n/strings.ts";
import { identify, useSession } from "../net/session.ts";
import { AButton, IconButton, explain } from "./index.tsx";
import { avatars, Avatar } from "./Avatar.tsx";
/** Nickname and avatar, then whatever comes next. */
export function Identity({ action, onDone }: { action: string; onDone: () => Promise<unknown> }) {
  const { t, lang } = useI18n();
  const user = useSession()?.user;
  const [name, setName] = useState(user?.name || "");
  const [avatar, setAvatar] = useState(() => user?.avatar ?? Math.floor(Math.random() * avatars.length));
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await identify(name.trim().replace(/\s+/g, " "), avatar);
      await onDone();
    } catch (x) {
      setError(explain(x, t));
      setBusy(false);
    }
  }
  return (
    <form onSubmit={submit} className="stack identity">
      <h1 className="headline">{t("whoAreYou")}</h1>
      <div className="field">
        <label htmlFor="nick">{t("nickname")}</label>
        <div className="with-button">
          <input id="nick" value={name} maxLength={16} onChange={(e) => setName(e.target.value)} autoComplete="nickname" required aria-describedby="nick-error" />
          <IconButton icon="dice" label={t("randomName")} onClick={() => setName(randomName(lang))} />
        </div>
        <p id="nick-error" className="error" role="alert">{error}</p>
      </div>
      <fieldset className="choice">
        <legend>{t("avatar")}</legend>
        <div className="avatars">
          {avatars.map((_, i) => (
            <button key={i} type="button" aria-pressed={i === avatar} aria-label={`${t("avatar")} ${i + 1}`} onClick={() => setAvatar(i)}>
              <Avatar n={i} size={48} />
            </button>
          ))}
        </div>
      </fieldset>
      <div>
        <AButton type="submit" disabled={busy || name.trim().length < 2}>{action}</AButton>
      </div>
    </form>
  );
}
