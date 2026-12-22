import {
  useEffect,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type ReactNode,
} from "react";
import { Link as To } from "react-router";
import {
  levelOf,
  levelProgress,
  type Lang,
  type Person,
  type State,
} from "../../../shared/protocol.ts";
import { useI18n, type T } from "../i18n/index.tsx";
import type { Key } from "../i18n/strings.ts";
import { takeOver, useClock, useRoom } from "../net/room.ts";
import { ApiError, useSession } from "../net/session.ts";
import { useAccount } from "./Account.tsx";
import { Avatar } from "./Avatar.tsx";
import { Icon } from "./Icon.tsx";
import { calm } from "../fx/motion.tsx";
import { Sketching } from "../fx/Mark.tsx";
import { WinterSwitch } from "../fx/Winter.tsx";
export { Avatar, Icon };
export { calm };

type Btn = ButtonHTMLAttributes<HTMLButtonElement>;
/** The one orange button on a screen: it commits. */
export const AButton = (p: Btn) => (
  <button type="button" {...p} className={"a-button " + (p.className || "")} />
);
export const Button = (p: Btn) => (
  <button type="button" {...p} className={"button " + (p.className || "")} />
);
export const IconButton = ({ icon, label, ...p }: Btn & { icon: Parameters<typeof Icon>[0]["name"]; label: string }) => (
  <Button {...p} aria-label={label} title={label} className={"icon-button " + (p.className || "")}>
    <Icon name={icon} />
  </Button>
);
export function Choice<V extends string | number | boolean>({ label, options, value, onChange, hint }: {
  label: string;
  options: [V, string][];
  value: V[];
  onChange: (v: V) => void;
  hint?: ReactNode;
}) {
  return (
    <fieldset className="choice">
      <legend>{label}</legend>
      <div className="row">
        {options.map(([v, text]) => (
          <button key={String(v)} type="button" className="chip" aria-pressed={value.includes(v)} onClick={() => onChange(v)}>
            {text}
          </button>
        ))}
      </div>
      {hint && <p className="meta">{hint}</p>}
    </fieldset>
  );
}
/** Anything the AI says. */
export const Voice = ({ children }: { children: ReactNode }) => (
  <p className="voice">
    <span className="voice-dot" aria-hidden="true" />
    <span>{children}</span>
  </p>
);
export const Led = ({ on, label }: { on: boolean; label?: string }) => (
  <span className="led" data-on={on} role={label ? "img" : undefined} aria-label={label} />
);
export function Bezel({ children }: { children: ReactNode }) {
  const { link } = useRoom();
  return (
    <div className="bezel">
      <Led on={link !== "lost"} />
      <div className="screen">{children}</div>
      <span className="engraving" aria-hidden="true">DRAZZY</span>
    </div>
  );
}
const mmss = (s: number) =>
  String(Math.floor(s / 60)).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0");
export function Timer({ state }: { state: State }) {
  const { left } = useClock(state);
  const { t } = useI18n();
  // Elsewhere the clock only tidies up, nobody has to hurry.
  if (!["create", "swap", "twist", "vote"].includes(state.phase)) return null;
  return (
    <div className="timer" role="timer" data-critical={left <= 10 && !state.paused}>
      {mmss(left)}
      {!!state.paused && <span className="caps">{t("paused")}</span>}
    </div>
  );
}
const names = { create: "CREATE", swap: "SWAP", twist: "CHAOS" };
export function RoundLabel({ state }: { state: State }) {
  const list =
    state.mode === "chaos"
      ? ["create", "swap", "twist"]
      : state.mode === "gift"
        ? ["create", "swap"]
        : state.quest || state.daily || (state.mode === "solo" && state.ideas)
          ? ["create", "twist"]
          : ["create"];
  const i = list.indexOf(state.phase);
  if (i < 0) return null;
  return (
    <p className="round">
      <span>ROUND {i + 1}/{list.length}</span>
      <span className="caps"> · {names[state.phase as "create"]}</span>
    </p>
  );
}
export const Pin = ({ code }: { code: string }) => (
  <div className="pin" role="img" aria-label={"PIN " + code}>
    {[...code].map((d, i) => (
      <span key={i}>{d}</span>
    ))}
  </div>
);
export function PinInput({ onDone, error, autoFocus }: { onDone: (pin: string) => void; error?: boolean; autoFocus?: boolean }) {
  const { t } = useI18n();
  const [v, setV] = useState("");
  return (
    <div className="pin-input" data-error={error}>
      <input
        value={v}
        inputMode="numeric"
        autoComplete="off"
        autoFocus={autoFocus}
        aria-label={t("enterPin")}
        aria-invalid={error}
        onChange={(e) => {
          const next = e.target.value.replace(/\D/g, "").slice(0, 6);
          setV(next);
          if (next.length === 6 && next !== v) onDone(next);
        }}
      />
      <div aria-hidden="true">
        {Array.from({ length: 6 }, (_, i) => (
          <span key={i} data-now={i === v.length}>{v[i]}</span>
        ))}
      </div>
    </div>
  );
}
export function Xp({ xp }: { xp: number }) {
  const { t } = useI18n();
  const part = Math.floor(levelProgress(xp) * 10);
  return (
    <div className="xp" role="img" aria-label={`${t("level")} ${levelOf(xp)}, ${xp} XP`}>
      {Array.from({ length: 10 }, (_, i) => (
        <span key={i} data-on={i < part} style={{ animationDelay: 300 + i * 70 + "ms" }} />
      ))}
    </div>
  );
}
export const People = ({ list, size = 32 }: { list: Person[]; size?: number }) => (
  <ul className="people">
    {list.map((p) => (
      <li key={p.id}>
        <Avatar n={p.avatar} size={size} />
        <span>{p.name}</span>
      </li>
    ))}
  </ul>
);
export function Loading({ label }: { label?: string }) {
  const { t } = useI18n();
  return (
    <div className="loading" role="status" aria-label={label || t("loading")}>
      <Sketching />
      <p className="pixel" aria-hidden="true">LOADING<span className="dots">...</span></p>
      {label && <p>{label}</p>}
    </div>
  );
}
export function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const { t } = useI18n();
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog ref={ref} className="dialog" onClose={onClose} onClick={(e) => e.target === ref.current && onClose()} aria-label={title}>
      <div className="dialog-body">
        <header>
          <h2>{title}</h2>
          <IconButton icon="close" label={t("close")} onClick={onClose} />
        </header>
        {children}
      </div>
    </dialog>
  );
}
export function LinkBanner() {
  const { link } = useRoom();
  const { t } = useI18n();
  if (link === "lost")
    return (
      <div className="banner" role="alert">
        <Led on={false} /> {t("reconnecting")}
      </div>
    );
  if (link === "replaced")
    return (
      <div className="banner" role="alert">
        <Led on={false} /> {t("replaced")}
        <Button onClick={takeOver}>{t("playHere")}</Button>
      </div>
    );
  return null;
}
const codes: [Lang, string][] = [["kk", "ҚАЗ"], ["ru", "РУС"], ["en", "ENG"]];
export function LangSwitch() {
  const { lang, setLang, t } = useI18n();
  return (
    <div className="langs" role="group" aria-label={t("language")}>
      {codes.map(([l, text]) => (
        <button key={l} type="button" lang={l} aria-pressed={l === lang} onClick={() => setLang(l)}>
          {text}
        </button>
      ))}
    </div>
  );
}
export function Page({ children, className = "", footer }: { children: ReactNode; className?: string; footer?: ReactNode }) {
  const session = useSession();
  const { t } = useI18n();
  const account = useAccount();
  return (
    <div className="page">
      <header className="top">
        <To to="/" className="logo">DRAZZY</To>
        <WinterSwitch />
        <LangSwitch />
        {session ? (
          <To to={"/passport/" + session.user.id} className="who">
            <Avatar n={session.user.avatar} size={40} />
            <span className="who-name">{session.user.name}</span>
            <span className="pixel" aria-label={t("level")}>{levelOf(session.user.xp)}</span>
          </To>
        ) : (
          <Button onClick={() => account("login")}>{t("signIn")}</Button>
        )}
      </header>
      <LinkBanner />
      <main className={className}>{children}</main>
      {footer}
    </div>
  );
}
const reasons: Record<string, Key> = {
  room: "roomNotFound",
  full: "roomFull",
  started: "roomStarted",
  name: "nameTaken",
  few: "waitMore",
  offline: "offlineStart",
};
export function explain(e: unknown, t: T) {
  if (e instanceof ApiError)
    return t(
      ({ 400: "nameBad", 401: "wrongPassword", 409: "loginTaken", 422: "nameRude", 429: "tooMany" } as Record<number, Key>)[e.status] || "failed",
    );
  return t(reasons[(e as Error).message] || "failed");
}
