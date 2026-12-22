import { createContext, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import type { Lang } from "../../../shared/protocol.ts";
import { strings, type Key } from "./strings.ts";
const order: Lang[] = ["ru", "kk", "en"];
export type T = (key: Key, vars?: Record<string, string | number>) => string;
type Value = { lang: Lang; setLang: (l: Lang) => void; t: T };
const Context = createContext<Value>(null!);
function initial(): Lang {
  const saved = localStorage.getItem("drazzy.lang");
  const wanted = [saved, ...navigator.languages.map((l) => l.slice(0, 2))];
  return order.find((l) => l === wanted.find((w) => order.includes(w as Lang))) || "ru";
}
export function I18n({ children }: { children: ReactNode }) {
  const [lang, setLang] = useState(initial);
  useEffect(() => {
    document.documentElement.lang = lang;
    localStorage.setItem("drazzy.lang", lang);
  }, [lang]);
  const value = useMemo<Value>(
    () => ({
      lang,
      setLang,
      t: (key, vars = {}) =>
        strings[key][order.indexOf(lang)].replace(/\{(\w+)\}/g, (_, k) =>
          String(vars[k] ?? ""),
        ),
    }),
    [lang],
  );
  return <Context value={value}>{children}</Context>;
}
/** Language mark for text written by players or the AI, see tokens.css. */
export const tongue = (text?: string) =>
  text && /[әғқңөұүһ]/i.test(text) ? "kk" : undefined;
export const useI18n = () => useContext(Context);
