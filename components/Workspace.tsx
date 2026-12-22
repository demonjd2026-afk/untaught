"use client";
import { motion, useReducedMotion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import { orderSet } from "@/engine/order";
import { fingerprint, makePlan, needsOf, readiness, type Plan, type Readiness, type Skill } from "@/engine/plan";
import { rngFromSeed } from "@/engine/rng";
import { simulate, TYPICAL } from "@/engine/simulate";
import { describeStudent } from "@/engine/student";
import { classAverage, gapByQuiz, judge, type Scores, type Study } from "@/engine/verdict";
import { parse, template } from "@/lib/csv";
import { SAMPLE_SKILLS } from "@/lib/skills";
import { explain, HEADLINE, range, STATE, summary, type Lang } from "@/lib/words";
import { GapChart } from "./GapChart";

interface Saved {
  skills: Skill[];
  students: number;
  draws: number;
  plan: Plan | null;
  print: string | null;
  data: { names: string[]; scores: Scores; source: "simulated" | "file" } | null;
  approved: Record<string, string>;
}
const FRESH: Saved = { skills: SAMPLE_SKILLS, students: 20, draws: 0, plan: null, print: null, data: null, approved: {} };
const KEY = "untaught.class.v1";
const STEPS = ["Plan", "Scores", "Verdict", "Parent reports"] as const;

const newSeed = () => [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, "0")).join("");

export function Workspace() {
  const [s, setS] = useState<Saved>(FRESH);
  const [step, setStep] = useState(0);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    try {
      const old = JSON.parse(localStorage.getItem(KEY) ?? "null") as Saved | null;
      if (old?.skills && old.approved) {
        if (old.plan) needsOf(old.plan.skills);
        setS(old);
        setStep(old.data ? 2 : old.plan ? 1 : 0);
      }
    } catch {
      // Unreadable or blocked storage: start fresh.
    }
    setLoaded(true);
  }, []);
  useEffect(() => {
    if (!loaded) return;
    try {
      localStorage.setItem(KEY, JSON.stringify(s));
    } catch {
      // The class still works until the page closes.
    }
  }, [s, loaded]);

  const study = useMemo<Study | null>(
    () => (s.plan && s.data ? { ...s.plan, scores: s.data.scores } : null),
    [s.plan, s.data],
  );
  const reach = s.data ? 3 : s.plan ? 1 : 0;

  return (
    <div className="work">
      <div className="work-head">
        <h1>Run a class</h1>
        <button className="plain" onClick={() => { setS(FRESH); setStep(0); }}>Start again</button>
      </div>
      <ol className="steps">
        {STEPS.map((name, i) => (
          <li key={name}>
            <button disabled={i > reach} aria-current={i === step ? "step" : undefined} onClick={() => setStep(i)}>
              {i === step && <motion.i layoutId="step" className="here" transition={{ type: "spring", stiffness: 420, damping: 36 }} />}
              <span>{i + 1}</span><em>{name}</em>
            </button>
          </li>
        ))}
      </ol>
      {!loaded ? <p className="quiet">Opening your class…</p>
        : step === 0 ? <PlanStep s={s} setS={setS} next={() => setStep(1)} />
        : step === 1 && s.plan ? <ScoreStep s={s} plan={s.plan} setS={setS} next={() => setStep(2)} />
        : step === 2 && study ? <VerdictStep s={s} study={study} next={() => setStep(3)} />
        : study ? <ReportStep s={s} study={study} setS={setS} /> : null}
    </div>
  );
}

type Set = (f: (s: Saved) => Saved) => void;

function PlanStep({ s, setS, next }: { s: Saved; setS: Set; next: () => void }) {
  const [ready, setReady] = useState<Readiness | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const still = useReducedMotion();
  const locked = s.plan !== null;

  useEffect(() => {
    setReady(null);
    const t = setTimeout(() => {
      try {
        if (s.skills.some((k) => !k.name.trim())) throw new Error("Give every skill a name.");
        setReady(readiness(s.skills, s.students));
        setProblem(null);
      } catch (e) {
        setProblem(e instanceof Error ? e.message : "This plan cannot be checked.");
      }
    }, 250);
    return () => clearTimeout(t);
  }, [s.skills, s.students]);

  const edit = (i: number, change: Partial<Skill>) =>
    setS((o) => ({ ...o, skills: o.skills.map((k, j) => (j === i ? { ...k, ...change } : k)) }));
  const remove = (id: string) =>
    setS((o) => ({ ...o, skills: o.skills.filter((k) => k.id !== id).map((k) => ({ ...k, needs: k.needs.filter((n) => n !== id) })) }));

  const draw = async () => {
    const plan = makePlan(s.skills, s.students, newSeed());
    const print = await fingerprint(plan);
    setS((o) => ({ ...o, plan, print, draws: o.draws + 1, data: null, approved: {} }));
  };

  if (locked && s.plan) {
    return (
      <section>
        <h2>Teach the skills in this order</h2>
        <ol className="order">
          {s.plan.order.map((k, i) => (
            <motion.li key={k} initial={still ? false : { opacity: 0, rotateX: -80 }} animate={{ opacity: 1, rotateX: 0 }} transition={{ delay: 0.09 * i, duration: 0.45, ease: [0.2, 0.8, 0.2, 1] }}>
              <span>Lesson {i + 1}</span><b>{s.plan!.skills[k].name}</b>
              {s.plan!.lessonsBefore.includes(i + 1) && <em>then a quiz</em>}
            </motion.li>
          ))}
        </ol>
        <p className="quiet">The first quiz comes before lesson 1. Each quiz has {s.plan.itemsPerSkill} questions on every skill.</p>
        <p className="quiet">Plan fingerprint <code>{s.print?.slice(0, 16)}</code>. Order drawn {s.draws === 1 ? "once" : `${s.draws} times, and parents will see that`}.</p>
        <div className="acts">
          <button className="main" onClick={next}>Add scores</button>
          <button className="plain" onClick={() => setS((o) => ({ ...o, plan: null, print: null, data: null, approved: {} }))}>Change the plan</button>
        </div>
      </section>
    );
  }

  return (
    <section>
      <h2>What will this class learn?</h2>
      <div className="skills">
        {s.skills.map((k, i) => (
          <div className="skill" key={k.id}>
            <label><span className="sr">Skill {i + 1}</span>
              <input value={k.name} maxLength={60} onChange={(e) => edit(i, { name: e.target.value })} />
            </label>
            <label className="after"><span>comes after</span>
              <select value={k.needs[0] ?? ""} onChange={(e) => edit(i, { needs: e.target.value ? [e.target.value] : [] })}>
                <option value="">any skill</option>
                {s.skills.filter((o) => o.id !== k.id).map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
              </select>
            </label>
            <button className="plain" disabled={s.skills.length <= 4} onClick={() => remove(k.id)} aria-label={`Remove ${k.name}`}>Remove</button>
          </div>
        ))}
      </div>
      <div className="row-acts">
        <button className="plain" disabled={s.skills.length >= 10} onClick={() => setS((o) => ({ ...o, skills: [...o.skills, { id: newSeed().slice(0, 8), name: "New skill", needs: [] }] }))}>Add a skill</button>
        <label className="count">Students
          <input type="number" min={5} max={200} value={s.students} onChange={(e) => setS((o) => ({ ...o, students: Math.min(200, Math.max(5, Math.round(Number(e.target.value)) || 5)) }))} />
        </label>
      </div>
      <div className={`check ${problem || ready?.ok === false ? "bad" : ""}`} aria-live="polite">
        {problem ? <p>{problem}</p>
          : !ready ? <p>Checking whether this plan can prove anything…</p>
          : <>
              <p>{ready.ok
                ? `This plan can give a clear answer. In simulated classes it finds a real 20-point gain ${Math.round(ready.detects * 100)}% of the time.`
                : ready.reason}</p>
              <p className="quiet">{ready.orders.toLocaleString("en")} possible teaching orders</p>
            </>}
      </div>
      <div className="acts"><button className="main" disabled={!ready?.ok || !!problem} onClick={draw}>Draw the teaching order</button></div>
    </section>
  );
}

function ScoreStep({ s, plan, setS, next }: { s: Saved; plan: Plan; setS: Set; next: () => void }) {
  const [error, setError] = useState<string | null>(null);
  const fill = (teaching: number) => {
    const { scores } = simulate({ ...TYPICAL, students: plan.students, teaching }, plan, rngFromSeed(newSeed()));
    setS((o) => ({ ...o, approved: {}, data: { names: scores.map((_, i) => `Student ${i + 1}`), scores, source: "simulated" } }));
    next();
  };
  const upload = async (file: File | undefined) => {
    if (!file) return;
    try {
      const got = parse(await file.text(), plan);
      judge({ ...plan, scores: got.scores }, orderSet(needsOf(plan.skills), rngFromSeed(plan.seed)));
      setError(null);
      setS((o) => ({ ...o, approved: {}, data: { ...got, source: "file" } }));
      next();
    } catch (e) {
      setError(e instanceof Error ? e.message : "The file could not be read.");
    }
  };
  const download = () => {
    const url = URL.createObjectURL(new Blob([template(plan)], { type: "text/csv" }));
    Object.assign(document.createElement("a"), { href: url, download: "untaught-scores.csv" }).click();
    URL.revokeObjectURL(url);
  };
  return (
    <section>
      <h2>Add the quiz scores</h2>
      <div className="two">
        <div>
          <h3>Try it with a simulated class</h3>
          <p>In both, children also improve at school. See whether the verdict can tell them apart.</p>
          <div className="acts">
            <button className="main" onClick={() => fill(25)}>Lessons add 25 points</button>
            <button className="main" onClick={() => fill(0)}>Lessons add nothing</button>
          </div>
        </div>
        <div>
          <h3>Use your own scores</h3>
          <p>One row per student per quiz. The file is read here and never uploaded to a server.</p>
          <div className="acts">
            <button className="plain" onClick={download}>Download the template</button>
            <label className="plain file">Choose a CSV file<input type="file" accept=".csv,text/csv" onChange={(e) => { void upload(e.target.files?.[0]); e.target.value = ""; }} /></label>
          </div>
          {error && <p className="error" role="alert">{error}</p>}
        </div>
      </div>
      {s.data && <div className="acts"><button className="plain" onClick={next}>Keep the current scores</button></div>}
    </section>
  );
}

function useVerdict(study: Study, plan: Plan) {
  return useMemo(() => judge(study, orderSet(needsOf(plan.skills), rngFromSeed(plan.seed))), [study, plan]);
}

function VerdictStep({ s, study, next }: { s: Saved; study: Study; next: () => void }) {
  const v = useVerdict(study, s.plan!);
  const last = study.lessonsBefore.length - 1;
  return (
    <section>
      <div className="evidence">
        <GapChart gaps={gapByQuiz(study)} title="Taught against not yet taught" />
        <div className="finding">
          <h2>{HEADLINE.en[v.kind]}</h2>
          <p>{explain(v)}</p>
          <dl>
            <div><dt>95% range</dt><dd>{range(v)}</dd></div>
            <div><dt>Orders with a gap this large</dt><dd>{(100 * v.p).toFixed(1)}% of {v.orders.toLocaleString("en")}{v.exact ? "" : ", from a sample"}</dd></div>
            <div><dt>An ordinary report would say</dt><dd>{Math.round(classAverage(study, 0))} to {Math.round(classAverage(study, last))}</dd></div>
          </dl>
          {s.data?.source === "simulated" && <p className="quiet">Simulated class.</p>}
          <button className="main" onClick={next}>Write the parent reports</button>
        </div>
      </div>
    </section>
  );
}

function ReportStep({ s, study, setS }: { s: Saved; study: Study; setS: Set }) {
  const [who, setWho] = useState(0);
  const [lang, setLang] = useState<Lang>("en");
  const [teacher, setTeacher] = useState("");
  const v = useVerdict(study, s.plan!);
  const names = s.data!.names;
  const name = names[who];
  const reports = describeStudent(study, who);
  const by = s.approved[name];
  const vi = lang === "vi";
  return (
    <section className="reports">
      <div className="picker noprint">
        <label>Student
          <select value={who} onChange={(e) => setWho(Number(e.target.value))}>
            {names.map((n, i) => <option key={n} value={i}>{n}{s.approved[n] ? " (approved)" : ""}</option>)}
          </select>
        </label>
        <label>Language
          <select value={lang} onChange={(e) => setLang(e.target.value as Lang)}>
            <option value="en">English</option><option value="vi">Tiếng Việt</option>
          </select>
        </label>
      </div>
      <article className="sheet" lang={lang}>
        <h2>{name}</h2>
        <p>{summary(reports, name, lang)}</p>
        <table>
          <thead><tr><th>{vi ? "Kỹ năng" : "Skill"}</th><th>{vi ? "Trước bài học" : "Before"}</th><th>{vi ? "Sau bài học" : "After"}</th><th>{vi ? "Kết quả" : "Result"}</th></tr></thead>
          <tbody>
            {reports.map((r) => (
              <tr key={r.skill}>
                <td>{s.plan!.skills[r.skill].name}</td>
                <td>{r.before.right}/{r.before.asked}</td>
                <td>{r.after.right}/{r.after.asked}</td>
                <td className={r.state}>{STATE[lang][r.state]}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <h3>{vi ? "Cả lớp" : "The whole class"}: {HEADLINE[lang][v.kind].toLowerCase()}</h3>
        <p>{explain(v, lang)}</p>
        <p className="quiet">
          {vi ? "Kết luận này nói về cả lớp, không phải riêng một học sinh." : "This finding is about the class. It does not say what caused one child’s progress."}
          {s.draws > 1 && (vi ? ` Thứ tự dạy đã được rút ${s.draws} lần.` : ` The teaching order was drawn ${s.draws} times.`)}
          {s.data!.source === "simulated" && (vi ? " Dữ liệu mô phỏng." : " Simulated data.")}
        </p>
        <p className="sign">{by ? `${vi ? "Giáo viên duyệt" : "Approved by"} ${by}` : vi ? "Bản nháp, chưa được duyệt" : "Draft, not approved"}</p>
      </article>
      <div className="acts noprint">
        {by ? (
          <>
            <button className="main" onClick={() => window.print()}>Print this report</button>
            <button className="plain" onClick={() => setS((o) => { const { [name]: _, ...rest } = o.approved; return { ...o, approved: rest }; })}>Withdraw approval</button>
          </>
        ) : (
          <form onSubmit={(e) => { e.preventDefault(); const t = teacher.trim(); if (t) setS((o) => ({ ...o, approved: { ...o.approved, [name]: t } })); }}>
            <label>Teacher’s name<input value={teacher} maxLength={60} onChange={(e) => setTeacher(e.target.value)} /></label>
            <button className="main" disabled={!teacher.trim()}>Approve this report</button>
          </form>
        )}
      </div>
    </section>
  );
}
