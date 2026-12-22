import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { hasIdeas, topics, type Mode, type Topic } from "../../../shared/protocol.ts";
import { useI18n } from "../i18n/index.tsx";
import { randomName } from "../i18n/strings.ts";
import { enter } from "../net/room.ts";
import { getSession, identify } from "../net/session.ts";
import { Identity } from "../ui/Identity.tsx";
import { AButton, Choice, Page, explain } from "../ui/index.tsx";
const modes: [Mode, string][] = [
  ["chaos", "Creative Chaos"],
  ["gift", "Surprise Gift"],
  ["duo", "Duo"],
  ["battle", "Battle"],
  ["team", "Team Battle"],
];
const lengths = {
  standard: { create: 180, swap: 120, twist: 120 },
  quick: { create: 120, swap: 60, twist: 60 },
};
const parts = { chaos: 3, gift: 2, duo: 1, battle: 1, team: 1, solo: 1 };
export function NewRoom() {
  const { t, lang } = useI18n();
  const go = useNavigate();
  const [query] = useSearchParams();
  const [mode, setMode] = useState<Mode>(
    modes.find(([m]) => m === query.get("mode"))?.[0] || "chaos",
  );
  const [picked, setPicked] = useState<Topic[]>([]);
  const [own, setOwn] = useState(true);
  const ideas = own && hasIdeas(mode);
  const [level, setLevel] = useState(1);
  const [length, setLength] = useState<keyof typeof lengths | "demo">("standard");
  const [anonymous, setAnonymous] = useState(true);
  const [screen, setScreen] = useState(() => matchMedia("(min-width: 900px)").matches);
  const [naming, setNaming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function create() {
    if (screen && !getSession()) await identify(randomName(lang), 0);
    const { code } = await enter("create", {
      mode,
      ideas,
      topics: ideas ? [] : picked,
      level,
      ...(length === "demo" ? { demo: true } : { rounds: lengths[length] }),
      anonymous,
      lang,
      watch: screen,
    });
    go(screen ? "/screen/" + code : "/room/" + code);
  }
  async function submit() {
    if (!screen && !getSession()) return setNaming(true);
    setBusy(true);
    try {
      await create();
    } catch (e) {
      setError(explain(e, t));
      setBusy(false);
    }
  }
  if (naming)
    return (
      <Page className="narrow">
        <Identity action={t("createRoom")} onDone={create} />
      </Page>
    );
  const minutes = (l: keyof typeof lengths) =>
    Object.values(lengths[l]).slice(0, parts[mode]).map((s) => s / 60).join("–") + " " + t("minutes");
  return (
    <Page className="narrow stack loose">
      <h1 className="headline">{t("createRoom")}</h1>
      <Choice label={t("mode")} options={modes} value={[mode]} onChange={setMode} hint={t(`${mode as Exclude<Mode, "solo">}Text`)} />
      {hasIdeas(mode) && (
        <Choice label={t("subject")} options={[[true, t("subjectIdeas")], [false, t("subjectAi")]]} value={[own]} onChange={setOwn} hint={own && t("subjectHint")} />
      )}
      {!ideas && <Choice
        label={t("topic")}
        options={[["any", t("any")], ...topics.map((x): [Topic, string] => [x, t(x)])]}
        value={picked.length ? picked : ["any"]}
        onChange={(v: Topic | "any") =>
          setPicked((p) => (v === "any" ? [] : p.includes(v) ? p.filter((x) => x !== v) : [...p, v]))
        }
      />}
      {!ideas && <Choice label={t("difficulty")} options={[[0, t("level0")], [1, t("level1")], [2, t("level2")]]} value={[level]} onChange={setLevel} />}
      <Choice
        label={t("duration")}
        options={[
          ["standard", `${t("standard")} ${minutes("standard")}`],
          ["quick", `${t("quick")} ${minutes("quick")}`],
          ["demo", t("demo")],
        ]}
        value={[length]}
        onChange={(v: keyof typeof lengths | "demo") => setLength(v)}
        hint={length === "demo" && !ideas && t("demoHint")}
      />
      {mode !== "duo" && (
        <Choice label={t("anonymous")} options={[[true, t("on")], [false, t("off")]]} value={[anonymous]} onChange={setAnonymous} hint={t("anonymousHint")} />
      )}
      <Choice label={t("device")} options={[[true, t("bigScreen")], [false, t("iPlay")]]} value={[screen]} onChange={setScreen} hint={t(screen ? "bigScreenHint" : "iPlayHint")} />
      <div>
        <AButton onClick={submit} disabled={busy}>{t("createRoom")}</AButton>
        <p className="error" role="alert">{error}</p>
      </div>
    </Page>
  );
}
