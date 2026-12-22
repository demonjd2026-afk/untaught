"use client";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { Component, useEffect, useRef, useState, type ReactNode } from "react";
import type { DemoCentre } from "@/lib/demo";
import { explain, HEADLINE, range } from "@/lib/words";
import { GapChart } from "./GapChart";
import { useDark } from "./theme";
import { riseAt } from "@/lib/rise";

const Stage = dynamic(() => import("./Stage"), { ssr: false });
const LESSONS = 8;

/** If the 3D view fails for any reason, the flat bars take over. */
class Guard extends Component<{ flat: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.flat : this.props.children;
  }
}

const hasWebGL = () => {
  try {
    return !!document.createElement("canvas").getContext("webgl2");
  } catch {
    return false;
  }
};

/** Average rise on taught skills minus average rise on untaught ones, at any lesson. */
function leadAt(c: DemoCentre, lesson: number): number {
  const mean = (slots: number[]) => slots.reduce((a, s) => a + riseAt(c.rise, s, lesson), 0) / slots.length;
  const slots = c.lessons.map((_, i) => i);
  return mean(slots.filter((s) => s < lesson)) - mean(slots.filter((s) => s >= lesson));
}

function story(centres: DemoCentre[], lesson: number): string {
  if (lesson === 0) return "Before lesson 1, no skill has been taught.";
  if (lesson < LESSONS) {
    const lead = centres.filter((c) => leadAt(c, lesson) >= 10).map((c) => c.name);
    const rest = centres.filter((c) => leadAt(c, lesson) < 10).map((c) => c.name);
    const list = (n: string[]) => n.join(n.length > 2 ? ", " : " and ");
    const when = `After ${lesson} lesson${lesson === 1 ? "" : "s"}, `;
    if (!lead.length) return `${when}taught skills are not clearly ahead anywhere.`;
    return `${when}taught skills are clearly ahead at ${list(lead)}${rest.length ? `, but not at ${list(rest)}` : ""}.`;
  }
  return "After the last lesson, every skill has been taught and the three look alike again.";
}

export function Puzzle({ centres }: { centres: DemoCentre[] }) {
  const still = useReducedMotion() ?? false;
  const dark = useDark();
  const [gl, setGl] = useState<boolean | null>(null);
  const [guess, setGuess] = useState<number | null>(null);
  const [view, setView] = useState(0);
  const [lesson, setLesson] = useState(0);
  const [ready, setReady] = useState(false);
  const [hover, setHover] = useState<number | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const empty = centres.findIndex((c) => !c.teaches);
  const open = guess !== null;

  useEffect(() => setGl(hasWebGL()), []);
  const stop = () => {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
  };
  useEffect(() => stop, []);

  /** Plays the first half, then hands the slider over. */
  const play = (to: number) => {
    stop();
    if (still) return setLesson(to);
    setLesson(0);
    let at = 0;
    timer.current = setInterval(() => {
      at += 1;
      setLesson(at);
      if (at >= to) stop();
    }, 620);
  };
  const pick = (i: number) => {
    setView(i);
    if (open) return;
    setGuess(i);
    play(4);
  };
  const again = () => {
    stop();
    setGuess(null);
    setLesson(0);
  };

  const shown = centres[view];
  const flat = <Flat centres={centres} open={open} lesson={lesson} />;
  return (
    <>
      <section className="stage">
        <div className="stage-text">
          <h1>{["Three tutoring centres.", "Equal grades.", "One teaches nothing."].map((l) => <span key={l}><i>{l}</i> </span>)}</h1>
          <AnimatePresence mode="wait" initial={false}>
            <motion.p key={String(open)} initial={still ? false : { opacity: 0 }} animate={{ opacity: 1 }} exit={still ? undefined : { opacity: 0 }} transition={{ duration: 0.25 }}>
              {!open
                ? "Children also improve at school and with age. Which centre added nothing?"
                : guess === empty
                  ? `Right, it was ${centres[empty].name}. The grades could not have told you.`
                  : `It was ${centres[empty].name}, not ${centres[guess].name}. The grades could not have told you.`}
            </motion.p>
          </AnimatePresence>
        </div>

        <div className="scene">
          {gl === false && flat}
          {gl !== false && <p className={`wait ${ready ? "gone" : ""}`} aria-hidden="true"><i /><i /><i /></p>}
          {gl && (
            <Guard flat={flat}>
              <div className={`view ${ready ? "in" : ""} ${hover !== null ? "point" : ""}`}>
                <Stage centres={centres} open={open} lesson={lesson} dark={dark} still={still} hover={hover} onHover={setHover} onReady={() => setReady(true)} onPick={pick} />
              </div>
            </Guard>
          )}
        </div>

        <div className="picks" role="group" aria-label={open ? "Centres" : "Pick the centre that teaches nothing"}>
          {centres.map((c, i) => (
            <button key={c.name} onClick={() => pick(i)} onPointerEnter={() => setHover(i)} onPointerLeave={() => setHover(null)} aria-pressed={open ? view === i : undefined} className={open ? (c.teaches ? "worked" : "empty") : ""}>
              <b>{c.name}</b>
              <span>{open ? (c.teaches ? "Teaching worked" : "Taught nothing") : <>Quiz average {c.first} to {c.last}</>}</span>
            </button>
          ))}
        </div>

        <div className="deck">
        {!open && <p className="hint">Pick a centre to lift all three boxes.</p>}
        <div className={`scrub ${open ? "on" : ""}`} inert={!open}>
          <button className="play" onClick={() => play(LESSONS)} aria-label="Play all the lessons">
            <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path d="M5 3l12 7-12 7z" fill="currentColor" /></svg>
          </button>
          <label>
            <span aria-live="polite">{story(centres, lesson)}</span>
            <input type="range" min={0} max={LESSONS} step={1} value={lesson} onChange={(e) => { stop(); setLesson(Number(e.target.value)); }} style={{ "--at": `${(100 * lesson) / LESSONS}%` } as React.CSSProperties} aria-valuetext={`Lesson ${lesson} of ${LESSONS}`} />
          </label>
          <ul className="key">
            <li><i className="dot taught" />Taught</li>
            <li><i className="dot untaught" />Not yet taught</li>
          </ul>
        </div>
        </div>
        <p className="fine">Three simulated classes of 20, chosen so their averages match and their results are clear.{open && " Height shows points gained since the first quiz."}</p>
      </section>

      <AnimatePresence initial={false}>
        {open && (
          <motion.section className="proof" initial={still ? false : { opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.5, delay: still ? 0 : 0.5 }}>
            <div className="evidence">
              <GapChart key={view} gaps={shown.gaps} title={`${shown.name}: taught against not yet taught`} />
              <div className="finding">
                <h2>{HEADLINE.en[shown.verdict.kind]}</h2>
                <p>{explain(shown.verdict)}</p>
                <p className="quiet">95% range: {range(shown.verdict)}.</p>
                <div className="acts">
                  <Link href="/class" className="main">Run a class yourself</Link>
                  <button className="plain" onClick={again}>Play again</button>
                </div>
              </div>
            </div>
          </motion.section>
        )}
      </AnimatePresence>
    </>
  );
}

/** The same data without 3D. */
function Flat({ centres, open, lesson }: { centres: DemoCentre[]; open: boolean; lesson: number }) {
  return (
    <div className="flat">
      {centres.map((c) => (
        <div key={c.name}>
          {open ? c.lessons.map((name, slot) => {
            const rise = riseAt(c.rise, slot, lesson);
            return <i key={name} className={slot < lesson ? "taught" : "untaught"} style={{ height: `${Math.max(2, rise * 1.7)}%` }} />;
          }) : <p><b>{c.first}</b> to <b>{c.last}</b></p>}
        </div>
      ))}
    </div>
  );
}
