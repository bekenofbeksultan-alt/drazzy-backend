import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Link, useNavigate } from "react-router";
import { quest } from "../../../texts.ts";
import { Console } from "../fx/Console.tsx";
import { PencilLine, Wordmark } from "../fx/Ink.tsx";
import { Count, Reveal, Rise, useParallax, useProgress } from "../fx/motion.tsx";
import { PixelArt } from "../fx/PixelArt.tsx";
import { Mark } from "../fx/Mark.tsx";
import { Tablet } from "../fx/Tablet.tsx";
import { Valley } from "../fx/Valley.tsx";
import { demo } from "../game/demo.ts";
import { samples } from "../game/doodles.ts";
import { Drawing } from "../game/Drawing.tsx";
import { Painter } from "../game/painter.ts";
import { useI18n } from "../i18n/index.tsx";
import { useSession } from "../net/session.ts";
import { IdeaStart } from "../ui/Idea.tsx";
import { AButton, Avatar, Button, Icon, Page, PinInput } from "../ui/index.tsx";
import { modeCards } from "./Hub.tsx";
export function Landing() {
  const { t } = useI18n();
  const go = useNavigate();
  const session = useSession();
  const start = () => go(session ? "/play" : "/room/new");
  const [who, ...does] = t("heroLine2").split(" ");
  const startText = t(session ? "toHub" : "createGame");
  return (
    <Page className="landing" footer={<Footer />}>
      <section className="hero">
        <div className="hero-text">
          <Wordmark />
          <div className="hero-title">
            <Rise as="p" text={t("heroLine")} delay={450} />
            <p className="ai">
              <Mark type="circle" delay={1900}><Rise as="span" text={who} delay={700} /></Mark>{" "}
              <Rise as="span" text={does.join(" ")} delay={850} />
            </p>
          </div>
          <Reveal as="p" className="lead" i={9}>{t("heroText")}</Reveal>
        </div>
        <div className="hero-console">
          <div className="arrive">
            <Tablet />
          </div>
        </div>
        <div className="hero-actions">
          <Reveal i={6} className="hero-idea"><IdeaStart /></Reveal>
          <Reveal i={8}><Button onClick={start}>{startText}</Button></Reveal>
          <Reveal i={9} className="hero-pin">
            <p className="caps">{t("havePin")}</p>
            <PinInput onDone={(pin) => go("/join/" + pin)} />
          </Reveal>
        </div>
      </section>
      <Problem />
      <Theme />
      <Story />
      <Facts />
      <Gallery />
      <section className="modes-show">
        <Rise className="big-title" text={t("modesTitle")} />
        <div className="mode-grid">
          {modeCards.map(({ mode, name, text }, i) => (
            <Reveal key={mode} i={i % 3} className={"slot slot-" + mode}>
              <Link className="mode-card" data-tilt="5" to={mode === "solo" ? "/solo" : "/room/new?mode=" + mode}>
                <PixelArt name={mode} />
                <h3>{name}</h3>
                <p>{t(text)}</p>
              </Link>
            </Reveal>
          ))}
        </div>
      </section>
      <Why />
      <PencilLine />
      <section className="final">
        <div>
          <Rise className="big-title" text={t("readyTitle")} />
          <Rise as="p" className="big-title ai" text={t("readyTitle2")} delay={250} />
        </div>
        <Reveal i={4}><AButton onClick={start}>{startText}</AButton></Reveal>
      </section>
    </Page>
  );
}
/** What stops people from starting, and how the game answers it. */
function Problem() {
  const { t } = useI18n();
  return (
    <section className="problem">
      <Rise className="big-title" text={t("problemTitle")} />
      <ul>
        {([["problem1", "answer1"], ["problem2", "answer2"], ["problem3", "answer3"]] as const).map(([p, a], i) => (
          <Reveal as="li" key={p} i={i * 2}>
            <Drawing lines={samples[[0, 3, 5][i]].lines} label="" />
            <h3><Mark type="strike-through" delay={1300 + i * 500}>{t(p)}</Mark></h3>
            <p>{t(a)}</p>
          </Reveal>
        ))}
      </ul>
    </section>
  );
}
/** The hackathon theme in its own words, and what the game does about each of them. */
function Theme() {
  const { t } = useI18n();
  return (
    <section className="theme">
      <p className="caps">{t("themeLabel")}</p>
      <Rise className="big-title" text={t("themeTitle")} />
      <dl>
        {([["theme1", "themeDo1"], ["theme2", "themeDo2"], ["theme3", "themeDo3"]] as const).map(([word, how], i) => (
          <div key={word}>
            <dt><Mark type="underline" delay={700 + i * 400}>{t(word)}</Mark></dt>
            <dd>{t(how)}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
const acts = [
  ["CREATE", "howCreate"],
  ["SWAP", "howSwap"],
  ["CHAOS", "howChaos"],
  ["REVEAL", "howReveal"],
] as const;
// Where each round ends on the way through the section, and what the clock says.
const ends = [0.27, 0.52, 0.78, 1];
const clock = [420, 240, 120, 0];
/** Scrolling draws the picture: four rounds of a real game in one sticky scene. */
function Story() {
  const { t } = useI18n();
  const ref = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const time = useRef<HTMLSpanElement>(null);
  const easel = useRef<{ painter: Painter; drawn: number }>(null);
  const [act, setAct] = useState(0);
  function show(p: number) {
    const e = easel.current;
    if (!e) return;
    const i = Math.min(3, ends.findIndex((x) => p <= x));
    const from = i ? ends[i - 1] : 0;
    // The last tenth of each round is a pause to look at the result.
    const part = Math.min(1, (p - from) / (ends[i] - from) / 0.9);
    const a = i ? demo.cuts[i - 1] : 0,
      b = demo.cuts[Math.min(i, 2)];
    const want = i === 3 ? b : Math.round(a + (b - a) * part);
    if (want < e.drawn) {
      e.painter.reset(demo.lines.slice(0, want));
      e.drawn = want;
    }
    while (e.drawn < want) e.painter.add(demo.lines[e.drawn++]);
    const left = i === 3 ? 0 : Math.round(clock[i] + (clock[i + 1] - clock[i]) * part);
    if (time.current)
      time.current.textContent = `0${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;
    ref.current!.style.setProperty("--part", part.toFixed(3));
    setAct(i);
  }
  useEffect(() => {
    const painter = new Painter(canvas.current!);
    easel.current = { painter, drawn: 0 };
    // Rebuilt from the current position by the next scroll tick.
    dispatchEvent(new Event("resize"));
    return () => {
      easel.current = null;
      painter.dispose();
    };
  }, []);
  useProgress(ref, "pin", show);
  return (
    <section className="story" ref={ref} data-act={act}>
      <div className="story-pin">
        <div className="story-text">
          <Rise className="big-title" text={t("howTitle")} />
          <p className="meta story-hint">{t("scrollDraw")}</p>
          <ol>
            {acts.map(([name, key], i) => (
              <li key={name} data-now={i === act} data-past={i < act}>
                <span className="pixel">0{i + 1}</span>
                <div>
                  <h3>{name}</h3>
                  <div className="story-more"><p>{t(key)}</p></div>
                </div>
                <i className="story-bar" />
              </li>
            ))}
          </ol>
        </div>
        <div className="story-scene">
          <p className="timer" aria-hidden="true"><span ref={time}>07:00</span></p>
          <Console>
            <canvas ref={canvas} className="drawing" role="img" aria-label={t("canvas")} />
            <div className="story-twist" data-on={act === 2} aria-hidden={act !== 2}>
              <p className="pixel"><Icon name="bolt" /> PLOT TWIST</p>
              <p>{t("demoTwist")}</p>
            </div>
          </Console>
          <div className="story-authors" data-on={act === 3}>
            {[1, 5, 9].map((n, i) => <span key={n} style={{ "--i": i } as CSSProperties}><Avatar n={n} size={48} /></span>)}
            <p>{t("threeAuthors")}</p>
          </div>
        </div>
      </div>
    </section>
  );
}
function Facts() {
  const { t } = useI18n();
  const list = [
    [7, 0, "factMinutes"],
    [3, 0, "factAuthors"],
    [modeCards.length, 0, "factModes"],
    [0, 99, "factAi"],
  ] as const;
  return (
    <ul className="facts">
      {list.map(([to, from, key], i) => (
        <Reveal as="li" key={key} i={i * 2}>
          <b><Count to={to} from={from} ms={1500} /></b>
          <span>{t(key)}</span>
        </Reveal>
      ))}
    </ul>
  );
}
/** Drawings pegged to two washing lines with a garland; scrolling sets them swinging. */
function Gallery() {
  const { t, lang } = useI18n();
  const ref = useParallax<HTMLElement>();
  const rows = [samples.slice(0, 4), samples.slice(4)];
  return (
    <section className="gallery" ref={ref}>
      <Rise className="big-title" text={t("examplesTitle")} />
      {rows.map((row, r) => (
        <ul key={r} className="rope">
          {/* The second copy keeps the line longer than any window. */}
          {[...row, ...row].map(({ n, lines }, i) => (
            <li key={i} aria-hidden={i >= row.length || undefined}>
              <figure style={{ "--k": (i * 5 + r * 2) % 7 - 3 } as CSSProperties}>
                <i className="peg" />
                <Drawing lines={lines} label={quest(n, lang)} />
                <figcaption>{quest(n, lang)}</figcaption>
              </figure>
            </li>
          ))}
        </ul>
      ))}
    </section>
  );
}
/** Words light up one by one as they are scrolled past. */
function Why() {
  const { t } = useI18n();
  const ref = useParallax<HTMLElement>();
  const words = [t("why1"), t("why2"), t("why3")].join(" ").split(" ");
  return (
    <section className="why" ref={ref} style={{ "--n": words.length } as CSSProperties}>
      <Rise className="caps" text={t("whyTitle")} />
      <p>
        {words.map((w, i) => <span key={i} style={{ "--w": i } as CSSProperties}>{w} </span>)}
      </p>
    </section>
  );
}
function Footer() {
  const { t } = useI18n();
  return (
    <footer className="foot">
      <div className="foot-row">
        <span>GDG AI Winter Hackathon</span>
        <a href="https://github.com/bekenofbeksultan-alt/drazzy-backend">GitHub</a>
        <button type="button" className="link" onClick={() => scrollTo({ top: 0, behavior: "smooth" })}>{t("toTop")}</button>
      </div>
      <div className="foot-scene">
        <Valley />
      </div>
    </footer>
  );
}
