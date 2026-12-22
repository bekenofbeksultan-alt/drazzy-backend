import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { levelOf, type Me } from "../../../shared/protocol.ts";
import { tongue, useI18n } from "../i18n/index.tsx";
import { Count } from "../fx/motion.tsx";
import type { Key } from "../i18n/strings.ts";
import { disconnect } from "../net/room.ts";
import { ApiError, api, getSession, setSession, useSession } from "../net/session.ts";
import { useAccount } from "../ui/Account.tsx";
import { avatars } from "../ui/Avatar.tsx";
import { AButton, Avatar, Button, Choice, Dialog, Loading, Page, Xp, explain } from "../ui/index.tsx";
import { picture } from "./Hub.tsx";
type Ach = "first" | "coauthor" | "giver" | "twists" | "nominee" | "world";
export type PassportData = {
  user: Me;
  own: boolean;
  since: number | null;
  stats: Record<"games" | "arts" | "shared" | "directions" | "countries" | "achievements", number>;
  achievements: Record<Ach, { n: number; of: number }>;
  arts: { id: string; stamp: number; hidden: boolean; theme?: string; started: boolean; shared: boolean; nominations: string[] }[];
};
const countries = "KZ KG UZ TJ TM RU BY UA AZ AM GE TR MN CN JP KR IN PK ID MY TH VN AE SA IL EG NG ZA DE FR GB ES IT NL PL SE FI US CA MX BR AR AU".split(" ");
export function useCountry() {
  const { lang } = useI18n();
  const names = new Intl.DisplayNames([lang, "ru"], { type: "region" });
  return (code: string) => names.of(code) || code;
}
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
export function Passport() {
  const { id = "" } = useParams();
  const { t, lang } = useI18n();
  const go = useNavigate();
  const account = useAccount();
  const country = useCountry();
  const session = useSession();
  const [data, setData] = useState<PassportData | Key>();
  const [filter, setFilter] = useState<"all" | "started" | "shared">("all");
  const [editing, setEditing] = useState(false);
  useEffect(() => {
    api<PassportData>("/passport/" + id).then(setData, (e) =>
      setData(e instanceof ApiError && e.status === 403 ? "privatePassport" : e instanceof ApiError && e.status === 404 ? "notFound" : "failed"),
    );
  }, [id, session?.user]);
  if (!data) return <Page><Loading /></Page>;
  if (typeof data === "string")
    return <Page className="narrow"><h1 className="headline">{t(data)}</h1></Page>;
  const { user, own, stats } = data;
  const arts = data.arts.filter((a) => filter === "all" || a[filter]);
  return (
    <Page className="passport">
      <section className="id-card" data-tilt="3">
        <Avatar n={user.avatar} size={96} />
        <div className="stack tight">
          <p className="caps">{t("passport")}</p>
          <h1 className="headline" lang={tongue(user.name)}>{user.name}</h1>
          <p className="meta">
            {[user.country && country(user.country), data.since && t("since", { date: new Date(data.since).toLocaleDateString(lang, { day: "numeric", month: "long", year: "numeric" }) })].filter(Boolean).join(" · ")}
          </p>
          <Xp xp={user.xp} />
        </div>
        {own && (
          <div className="row">
            {user.guest && <AButton onClick={() => account("register")}>{t("keepProgress")}</AButton>}
            <Button onClick={() => setEditing(true)}>{t("edit")}</Button>
          </div>
        )}
      </section>
      <dl className="stats">
        <div><dt>{t("level")}</dt><dd className="pixel"><Count to={levelOf(user.xp)} /></dd></div>
        {(["games", "arts", "shared", "directions", "countries", "achievements"] as const).map((k) => (
          <div key={k}>
            <dt>{t(("stat" + cap(k)) as Key)}</dt>
            <dd className="pixel"><Count to={stats[k]} /></dd>
          </div>
        ))}
      </dl>
      <section>
        <h2 className="headline">{t("statAchievements")}</h2>
        <ul className="achievements">
          {(Object.keys(data.achievements) as Ach[]).map((k) => {
            const { n, of } = data.achievements[k];
            return (
              <li key={k} data-on={n === of}>
                <span className="pixel">{n}/{of}</span>
                {t(("ach" + cap(k)) as Key)}
              </li>
            );
          })}
        </ul>
      </section>
      <section>
        <h2 className="headline">{t("gallery")}</h2>
        <Choice label="" options={[["all", t("fAll")], ["started", t("fStarted")], ["shared", t("fShared")]]} value={[filter]} onChange={(v: typeof filter) => setFilter(v)} />
        {arts.length ? (
          <div className="thumbs">
            {arts.map((a) => (
              <Link key={a.id} to={"/art/" + a.id} className="card">
                {a.hidden ? <p className="meta">{t("hiddenWork")}</p> : <img className="drawing" src={picture(a.id)} alt="" loading="lazy" />}
                <span>{a.theme}</span>
              </Link>
            ))}
          </div>
        ) : (
          <p className="meta">{t("emptyGallery")}</p>
        )}
      </section>
      {own && (
        <div>
          <button
            type="button"
            className="link"
            onClick={async () => {
              await api("/auth/logout", "POST").catch(() => {});
              disconnect();
              setSession(null);
              go("/");
            }}
          >
            {t("signOut")}
          </button>
        </div>
      )}
      {editing && <Edit onClose={() => setEditing(false)} />}
    </Page>
  );
}
function Edit({ onClose }: { onClose: () => void }) {
  const { t } = useI18n();
  const country = useCountry();
  const user = getSession()!.user;
  const [v, setV] = useState({ name: user.name, avatar: user.avatar, country: user.country, private: user.private });
  const [error, setError] = useState("");
  async function submit(e: FormEvent) {
    e.preventDefault();
    try {
      const next = await api<Me>("/me", "PATCH", { ...v, name: v.name.trim() });
      setSession({ token: getSession()!.token, user: next });
      onClose();
    } catch (x) {
      setError(explain(x, t));
    }
  }
  return (
    <Dialog title={t("edit")} onClose={onClose}>
      <form className="stack" onSubmit={submit}>
        <label className="field">
          {t("nickname")}
          <input value={v.name} maxLength={16} required onChange={(e) => setV({ ...v, name: e.target.value })} />
        </label>
        <fieldset className="choice">
          <legend>{t("avatar")}</legend>
          <div className="avatars">
            {avatars.map((_, i) => (
              <button key={i} type="button" aria-pressed={i === v.avatar} aria-label={`${t("avatar")} ${i + 1}`} onClick={() => setV({ ...v, avatar: i })}>
                <Avatar n={i} size={48} />
              </button>
            ))}
          </div>
        </fieldset>
        <label className="field">
          {t("country")}
          <select value={v.country} onChange={(e) => setV({ ...v, country: e.target.value })}>
            <option value="">{t("noCountry")}</option>
            {countries.map((c) => <option key={c} value={c}>{country(c)}</option>)}
          </select>
        </label>
        <Choice label={t("privacy")} options={[[false, t("everyone")], [true, t("onlyMe")]]} value={[v.private]} onChange={(p: boolean) => setV({ ...v, private: p })} />
        {error && <p className="error" role="alert">{error}</p>}
        <div className="row">
          <AButton type="submit">{t("save")}</AButton>
          <Button onClick={onClose}>{t("cancel")}</Button>
        </div>
      </form>
    </Dialog>
  );
}
