"use client";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { renderSVG } from "uqr";
import { MIN_STUDENTS } from "@/engine/verdict";
import type { TeacherView } from "@/lib/live";
import { call, keep, teacherKey, useLive } from "./api";
import { ReportView, VerdictView } from "./Results";

export function LiveConsole({ code }: { code: string }) {
  const go = useRouter();
  const [key, setKey] = useState<string | null>(null);
  const [host, setHost] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [tab, setTab] = useState<"verdict" | "reports">("verdict");
  const [sure, setSure] = useState(false);
  useEffect(() => {
    // A teacher link carries the key after the #, which browsers never send to a server.
    const given = /^#key=([\w-]{20,64})$/.exec(location.hash)?.[1];
    if (given) {
      keep.set(teacherKey(code), given);
      history.replaceState(null, "", location.pathname);
    }
    setKey(given ?? keep.get(teacherKey(code)));
    setHost(location.host);
  }, [code]);
  const { view, error, load } = useLive<TeacherView>(`/api/live/${code}`, key, 3000);
  const qr = useMemo(() => (host ? renderSVG(`${location.protocol}//${host}/join/${code}`, { border: 2 }) : ""), [host, code]);
  const study = useMemo(() => (view?.results ? { ...view.plan, scores: view.results.scores } : null), [view?.results, view?.plan]);

  const act = async (send: object) => {
    setBusy(true);
    setProblem(null);
    try {
      await call(`/api/live/${code}`, key ?? "", send);
      await load();
    } catch (e) {
      setProblem(e instanceof Error ? e.message : "That did not work. Try again.");
    }
    setBusy(false);
  };
  const remove = async () => {
    await act({ type: "delete" });
    keep.drop(teacherKey(code));
    go.push("/live");
  };

  if (key === "" || (!view && error))
    return (
      <div className="work">
        <h1>Class {code}</h1>
        <p className="lede">{key === "" ? "This browser does not hold the key to that class. Open your teacher link, or use the device that started it." : error}</p>
        <div className="acts"><Link className="main" href={`/join/${code}`}>Join as a student</Link><Link className="plain" href="/live">Start a new class</Link></div>
      </div>
    );
  if (!view) return <div className="work"><h1>Class {code}</h1><p className="quiet">Opening the class…</p></div>;

  const { phase, quiz, plan } = view;
  const real = view.students.filter((s) => !s.simulated);
  const answered = real.filter((s) => s.answered).length;
  const from = plan.lessonsBefore[quiz];
  const upcoming = plan.order.slice(from, plan.lessonsBefore[quiz + 1]).map((k) => plan.skills[k].name);

  if (phase === "done" && study)
    return (
      <div className="work">
        <div className="work-head">
          <h1>Class {code}</h1>
          <div className="switch" role="group" aria-label="View">
            {(["verdict", "reports"] as const).map((t) => <button key={t} aria-pressed={tab === t} onClick={() => setTab(t)}>{t === "verdict" ? "Verdict" : "Parent reports"}</button>)}
          </div>
        </div>
        {study.scores.length < MIN_STUDENTS ? (
          <p className="check bad">Only {study.scores.length} students took part. At least {MIN_STUDENTS} are needed for a verdict.</p>
        ) : tab === "verdict" ? (
          <VerdictView study={study} plan={plan} note={view.results!.simulated ? `${view.results!.simulated} of ${study.scores.length} students are simulated.` : null} next={() => setTab("reports")} />
        ) : (
          <ReportView
            study={study} plan={plan} names={view.results!.names} draws={view.draws} simulated={view.results!.simulated > 0} approved={view.approved} recordUrl={`${host}/record/${code}`}
            onApprove={(name, teacher) => void act({ type: "approve", name, teacher })}
            onWithdraw={(name) => void act({ type: "withdraw", name })}
          />
        )}
        {problem && <p className="error noprint" role="alert">{problem}</p>}
        <div className="acts noprint">
          <Link className="plain" href={`/record/${code}`}>See the public record</Link>
          <TeacherLink code={code} token={key!} />
          <Delete sure={sure} setSure={setSure} busy={busy} remove={remove} />
        </div>
      </div>
    );

  return (
    <div className="work">
      <div className="console">
        <section className="invite">
          <p>Go to <b>{host}/live</b> and enter</p>
          <strong className="code">{code}</strong>
          <div className="qr" role="img" aria-label={`QR code to join class ${code}`} dangerouslySetInnerHTML={{ __html: qr }} />
        </section>

        <section className="now">
          <h1>
            {phase === "ready" && `Quiz ${quiz + 1} is ready`}
            {phase === "open" && `Quiz ${quiz + 1} is open`}
            {phase === "teach" && "Time to teach"}
          </h1>
          <p className="lede">
            {phase === "ready" && (quiz === 0 ? "Wait for everyone to join. Students cannot join after this quiz closes." : "It covers all eight skills again, with new numbers.")}
            {phase === "open" && `${answered} of ${real.length} have answered.`}
            {phase === "teach" && `Teach ${upcoming.join(", then ")}.`}
          </p>
          <div className="acts">
            <button className="main" disabled={busy} onClick={() => void act({ type: "next", step: view.step })}>
              {phase === "ready" ? `Open quiz ${quiz + 1}` : phase === "open" ? `Close quiz ${quiz + 1}` : upcoming.length > 1 ? "Both lessons are taught" : "The lesson is taught"}
            </button>
            {view.step === 0 && <button className="plain" disabled={busy} onClick={() => void act({ type: "redraw" })}>Redraw the order</button>}
          </div>
          {view.step === 0 && <p className="quiet">Every redraw is recorded where parents can see it. Order drawn {view.draws === 1 ? "once" : `${view.draws} times`}.</p>}
          {problem && <p className="error" role="alert">{problem}</p>}

          <ul className="crowd" aria-label="Students">
            <AnimatePresence>
              {real.map((s) => (
                <motion.li key={s.id} layout initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className={phase === "open" && s.answered ? "in" : ""}>
                  {s.name}{phase === "open" && s.answered && <span className="sr"> has answered</span>}
                </motion.li>
              ))}
            </AnimatePresence>
            {!real.length && <li className="none">No students yet</li>}
          </ul>

          <details className="demo" open={real.length < 2}>
            <summary>Trying this alone?</summary>
            <p>Add simulated classmates and jump to the verdict. They are labelled as simulated everywhere. Luck can hide a real gain, so “not proven” sometimes appears.</p>
            <div className="acts">
              <button className="plain" disabled={busy} onClick={() => void act({ type: "fill", teaching: true })}>Lessons add 25 points</button>
              <button className="plain" disabled={busy} onClick={() => void act({ type: "fill", teaching: false })}>Lessons add nothing</button>
            </div>
          </details>
        </section>

        <ol className="track" aria-label="Plan">
          {plan.lessonsBefore.map((n, q) => {
            const lessons = plan.order.slice(n, plan.lessonsBefore[q + 1]);
            const state = q < quiz || (q === quiz && phase === "teach") ? "past" : q === quiz ? "here" : "";
            return [
              <li key={`q${q}`} className={`quiz ${state}`} aria-current={state === "here" ? "step" : undefined}>Quiz {q + 1}</li>,
              ...lessons.map((k) => <li key={k} className={`lesson ${q < quiz ? "taught" : ""} ${q === quiz && phase === "teach" ? "here" : ""}`}>{plan.skills[k].name}</li>),
            ];
          })}
        </ol>
      </div>
      <div className="acts"><Link className="plain" href={`/record/${code}`}>See the public record</Link><TeacherLink code={code} token={key!} /><Delete sure={sure} setSure={setSure} busy={busy} remove={remove} /></div>
    </div>
  );
}

/** The only way back in if this browser is cleared, so it is offered on every view. */
function TeacherLink({ code, token }: { code: string; token: string }) {
  const [state, setState] = useState<"idle" | "copied" | "shown">("idle");
  const link = typeof location === "undefined" ? "" : `${location.origin}/live/${code}#key=${token}`;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setState("copied");
    } catch {
      setState("shown");
    }
  };
  return (
    <>
      <button className="plain" onClick={() => void copy()}>{state === "copied" ? "Teacher link copied" : "Copy teacher link"}</button>
      {state === "copied" && <p className="quiet keynote" role="status">Keep it private. Anyone with this link can run the class.</p>}
      {state === "shown" && <label className="keynote">Copy this private link<input readOnly value={link} onFocus={(e) => e.target.select()} /></label>}
    </>
  );
}

function Delete({ sure, setSure, busy, remove }: { sure: boolean; setSure: (v: boolean) => void; busy: boolean; remove: () => void }) {
  return sure ? (
    <>
      <button className="plain danger" disabled={busy} onClick={remove}>Delete all names and answers</button>
      <button className="plain" onClick={() => setSure(false)}>Keep the class</button>
    </>
  ) : (
    <button className="plain" onClick={() => setSure(true)}>Delete this class</button>
  );
}
