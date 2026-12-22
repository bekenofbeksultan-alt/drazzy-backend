import { createContext, useContext, useState, type FormEvent, type ReactNode } from "react";
import type { Me } from "../../../shared/protocol.ts";
import { useI18n } from "../i18n/index.tsx";
import { disconnect } from "../net/room.ts";
import { ApiError, api, setSession, useSession } from "../net/session.ts";
import { AButton, Button, Dialog, explain } from "./index.tsx";
type Tab = "login" | "register";
const Context = createContext<(tab: Tab) => void>(() => {});
export const useAccount = () => useContext(Context);
export function Account({ children }: { children: ReactNode }) {
  const [tab, setTab] = useState<Tab | null>(null);
  return (
    <Context value={setTab}>
      {children}
      {tab && <Form tab={tab} setTab={setTab} />}
    </Context>
  );
}
function Form({ tab, setTab }: { tab: Tab; setTab: (t: Tab | null) => void }) {
  const { t } = useI18n();
  const session = useSession();
  const guest = session?.user.guest;
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const name = String(f.get("name")).trim(),
      password = String(f.get("password"));
    if (password.length < 10) return setError(t("passwordHint"));
    setBusy(true);
    try {
      const next = await api<{ token: string; user: Me }>("/auth/" + tab, "POST", { name, password });
      // The room socket carries the old token, a new one is opened on demand.
      if (next.user.id !== session?.user.id) disconnect();
      setSession(next);
      setTab(null);
    } catch (x) {
      setError(x instanceof ApiError && x.status === 401 ? t("wrongPassword") : explain(x, t));
      setBusy(false);
    }
  }
  return (
    <Dialog title={t(tab === "login" ? "signIn" : "signUp")} onClose={() => setTab(null)}>
      <form onSubmit={submit} className="stack">
        {tab === "register" && guest && <p>{t("keepWorkText")}</p>}
        <label className="field">
          {t("nickname")}
          <input name="name" defaultValue={tab === "register" ? session?.user.name : ""} maxLength={24} autoComplete="username" required />
        </label>
        <label className="field">
          {t("password")}
          <input name="password" type="password" maxLength={128} autoComplete={tab === "login" ? "current-password" : "new-password"} required />
        </label>
        {tab === "register" && <p className="meta">{t("passwordHint")}</p>}
        {tab === "login" && guest && <p className="meta">{t("guestLoss")}</p>}
        {error && <p className="error" role="alert">{error}</p>}
        <div className="row">
          <AButton type="submit" disabled={busy}>{t(tab === "login" ? "signIn" : "signUp")}</AButton>
          <Button onClick={() => { setError(""); setTab(tab === "login" ? "register" : "login"); }}>
            {t(tab === "login" ? "signUp" : "haveAccount")}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
