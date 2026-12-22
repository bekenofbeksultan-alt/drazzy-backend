import { useEffect, useRef, useState } from "react";
import type { Board } from "../../../shared/protocol.ts";
import { save } from "../game/share.ts";
import { useI18n } from "../i18n/index.tsx";
import { on, send } from "../net/room.ts";
import { AButton, Dialog, Loading } from "./index.tsx";
/** The animated postcard the server makes of a finished drawing. */
export function Postcard({ works, first, onClose }: { works: Board[]; first: string; onClose: () => void }) {
  const { t } = useI18n();
  const [id, setId] = useState(first);
  const [cards, setCards] = useState<Record<string, { blob: Blob; url: string }>>({});
  const [failed, setFailed] = useState(false);
  const asked = useRef(0);
  const urls = useRef<string[]>([]);
  useEffect(() => {
    const offReplay = on("replay", ({ board, svg }) => {
      const blob = new Blob([svg], { type: "image/svg+xml" });
      const url = URL.createObjectURL(blob);
      urls.current.push(url);
      setCards((c) => ({ ...c, [board]: { blob, url } }));
    });
    const offInvalid = on("invalid", (why) => why === "replay" && setFailed(true));
    return () => {
      offReplay();
      offInvalid();
      urls.current.forEach((u) => URL.revokeObjectURL(u));
    };
  }, []);
  const card = cards[id];
  useEffect(() => {
    setFailed(false);
    if (card) return;
    // The server answers once a second.
    const timer = setTimeout(() => {
      asked.current = Date.now();
      if (!send("replay", id)) setFailed(true);
    }, Math.max(0, asked.current + 1100 - Date.now()));
    return () => clearTimeout(timer);
  }, [id, !card]);
  return (
    <Dialog title={t("postcard")} onClose={onClose}>
      <div className="stack">
        {works.length > 1 && (
          <div className="row" role="group">
            {works.map((b, i) => (
              <button key={b.id} type="button" className="chip" aria-pressed={b.id === id} aria-label={t("workOf", { n: i + 1, m: works.length })} onClick={() => setId(b.id)}>
                {i + 1}
              </button>
            ))}
          </div>
        )}
        {card ? (
          <>
            <img className="postcard" src={card.url} alt={t("postcard")} />
            <div><AButton onClick={() => save(card.blob, "drazzy.svg")}>{t("postcardSave")}</AButton></div>
          </>
        ) : failed ? (
          <p className="error" role="alert">{t("failed")}</p>
        ) : (
          <Loading />
        )}
      </div>
    </Dialog>
  );
}
