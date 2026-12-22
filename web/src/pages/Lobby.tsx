import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import QRCode from "qrcode";
import { modes, type State } from "../../../shared/protocol.ts";
import { useI18n } from "../i18n/index.tsx";
import { inks } from "../game/easel.ts";
import { Painter } from "../game/painter.ts";
import { Surface } from "../game/Surface.tsx";
import { useOrigin } from "../net/link.ts";
import { on, quit, send } from "../net/room.ts";
import { IdeaLobby } from "../ui/Idea.tsx";
import { AButton, Avatar, Button, Dialog, IconButton, Led, Page, Pin, explain } from "../ui/index.tsx";
export function Qr({ text }: { text: string }) {
  const [svg, setSvg] = useState("");
  useEffect(() => {
    void QRCode.toString(text, { type: "svg", margin: 2, color: { dark: "#0D0714", light: "#F9F6F0" } }).then(setSvg);
  }, [text]);
  return <div className="qr" role="img" aria-label={"QR: " + text} dangerouslySetInnerHTML={{ __html: svg }} />;
}
/** Start button with the reason it is not ready yet. */
export function StartButton({ state }: { state: State }) {
  const { t } = useI18n();
  const [error, setError] = useState("");
  useEffect(() => on("invalid", (why) => setError(explain(Error(why), t))), [t]);
  useEffect(() => setError(""), [state.players.length]);
  const missing = modes[state.mode][0] - state.players.length;
  return (
    <div>
      <AButton disabled={missing > 0} onClick={() => send("start")}>{t("startGame")}</AButton>
      <p className="meta" role="status">
        {missing > 0 ? t("waitMore", { n: missing }) : error || (state.players.every((p) => p.ready) ? t("allReady") : "")}
      </p>
    </div>
  );
}
export function PlayerList({ state }: { state: State }) {
  const { t } = useI18n();
  const host = state.you === state.host;
  return (
    <ul className="players">
      {state.players.map((p) => (
        <li key={p.id} data-offline={!p.online}>
          <Led on={p.ready} label={t(p.ready ? "ready" : "notReady")} />
          <Avatar n={p.avatar} />
          <span>{p.name}</span>
          {p.team !== null && <span className="caps">{p.team ? "B" : "A"}</span>}
          {p.id === state.host && <span className="caps">{t("host")}</span>}
          {host && p.id !== state.you && (
            <IconButton icon="close" label={t("kick", { name: p.name })} onClick={() => send("kick", p.id)} />
          )}
        </li>
      ))}
    </ul>
  );
}
export function JudgeLink({ state }: { state: State }) {
  const { t } = useI18n();
  const origin = useOrigin();
  const [copied, setCopied] = useState(false);
  if (!state.judgeTicket || state.mode === "solo") return null;
  if (state.judge) return <p className="meta">{t("judgeJoined")}</p>;
  return (
    <Button onClick={() => copy(`${origin}/judge/${state.code}?ticket=${state.judgeTicket}`).then(() => setCopied(true))}>
      {t(copied ? "copied" : "judgeLink")}
    </Button>
  );
}
/** The clipboard API needs HTTPS, a phone on the local network has none. */
export async function copy(text: string) {
  if (navigator.clipboard) return navigator.clipboard.writeText(text);
  const area = document.createElement("textarea");
  area.value = text;
  document.body.append(area);
  area.select();
  document.execCommand("copy");
  area.remove();
}
function WarmUp() {
  const { t } = useI18n();
  const ref = useRef<HTMLCanvasElement>(null);
  const painter = useRef<Painter>(null);
  const last = useRef<[number, number]>([0, 0]);
  useEffect(() => {
    const p = (painter.current = new Painter(ref.current!));
    return () => p.dispose();
  }, []);
  const line = (points: number[]) => painter.current?.add({ color: inks[0], size: 5, points });
  return (
    <section className="warm-up">
      <div className="row spread">
        <p>{t("warmUp")}</p>
        <Button onClick={() => painter.current?.reset([])}>{t("clear")}</Button>
      </div>
      <Surface
        ref={ref}
        label={t("canvas")}
        onDown={(x, y) => line((last.current = [x, y]))}
        onMove={(x, y) => {
          line([...last.current, x, y]);
          last.current = [x, y];
        }}
        onUp={() => {}}
        onCancel={() => {}}
      />
    </section>
  );
}
export function Lobby({ state }: { state: State }) {
  const { t } = useI18n();
  const go = useNavigate();
  const origin = useOrigin();
  const [inviting, setInviting] = useState(false);
  const [copied, setCopied] = useState(false);
  const me = state.players.find((p) => p.id === state.you)!;
  const host = state.host === state.you;
  const url = `${origin}/join/${state.code}`;
  const ready = (
    <Button onClick={() => send("ready", !me.ready)}>{t(me.ready ? "notReady" : "ready")}</Button>
  );
  return (
    <Page className="lobby">
      <section className="stack">
        <h1 className="caps">{t("room")}</h1>
        <Pin code={state.code} />
        <div className="row spread">
          <h2 className="title">
            {t("players")} <span className="pixel">{state.players.length}/{modes[state.mode][1]}</span>
          </h2>
          <Button onClick={() => setInviting(true)}>{t("invite")}</Button>
        </div>
        {state.ideas && <IdeaLobby state={state} />}
        <PlayerList state={state} />
        {host ? (
          <>
            <StartButton state={state} />
            <div className="row">{ready}<JudgeLink state={state} /></div>
          </>
        ) : (
          <>
            <div>{me.ready ? ready : <AButton onClick={() => send("ready", true)}>{t("ready")}</AButton>}</div>
            <p className="meta">{t("waitHost")}</p>
          </>
        )}
        <div>
          <button type="button" className="link" onClick={() => quit().then(() => go("/play"))}>{t("leave")}</button>
        </div>
      </section>
      <WarmUp />
      {inviting && (
        <Dialog title={t("invite")} onClose={() => setInviting(false)}>
          <div className="stack">
            <Qr text={url} />
            <p className="wrap">{t("scan")} {url}</p>
            <div className="row">
              <Button onClick={() => copy(url).then(() => setCopied(true))}>{t(copied ? "copied" : "copyLink")}</Button>
            </div>
            <p className="wrap meta">{t("bigScreen")}: {origin}/screen/{state.code}</p>
          </div>
        </Dialog>
      )}
    </Page>
  );
}
