"use client";
import { useMemo, useState } from "react";
import { orderSet } from "@/engine/order";
import { needsOf, type Plan } from "@/engine/plan";
import { rngFromSeed } from "@/engine/rng";
import { describeStudent } from "@/engine/student";
import { classAverage, gapByQuiz, judge, type Study } from "@/engine/verdict";
import { explain, HEADLINE, range, skillName, STATE, summary, type Lang } from "@/lib/words";
import { GapChart } from "./GapChart";

function useVerdict(study: Study, plan: Plan) {
  return useMemo(() => judge(study, orderSet(needsOf(plan.skills), rngFromSeed(plan.seed))), [study, plan]);
}

export function VerdictView({ study, plan, note, next }: { study: Study; plan: Plan; note: string | null; next?: () => void }) {
  const v = useVerdict(study, plan);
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
          {note && <p className="quiet">{note}</p>}
          {next && <button className="main" onClick={next}>Write the parent reports</button>}
        </div>
      </div>
    </section>
  );
}

const share = (x: { right: number; asked: number }) => (x.asked ? `${x.right}/${x.asked}` : "\u2013");

interface ReportProps {
  study: Study;
  plan: Plan;
  names: string[];
  draws: number;
  simulated: boolean;
  approved: Record<string, string>;
  recordUrl?: string;
  onApprove: (name: string, teacher: string) => void;
  onWithdraw: (name: string) => void;
}

export function ReportView({ study, plan, names, draws, simulated, approved, recordUrl, onApprove, onWithdraw }: ReportProps) {
  // Open on the first student who has answers after a lesson.
  const [who, setWho] = useState(() => Math.max(0, study.scores.findIndex((rounds) => rounds.slice(1).some((r) => r[0] !== null))));
  const [lang, setLang] = useState<Lang>("en");
  const [teacher, setTeacher] = useState("");
  const v = useVerdict(study, plan);
  const name = names[who];
  const reports = describeStudent(study, who);
  const by = approved[name];
  const vi = lang === "vi";
  return (
    <section className="reports">
      <div className="picker noprint">
        <label>Student
          <select value={who} onChange={(e) => setWho(Number(e.target.value))}>
            {names.map((n, i) => <option key={n} value={i}>{n}{approved[n] ? " (approved)" : ""}</option>)}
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
                <td>{skillName(plan.skills[r.skill].name, lang)}</td>
                <td>{share(r.before)}</td>
                <td>{share(r.after)}</td>
                <td className={r.state}>{STATE[lang][r.state]}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <h3>{vi ? "Cả lớp" : "The whole class"}: {HEADLINE[lang][v.kind].toLowerCase()}</h3>
        <p>{explain(v, lang)}</p>
        <p className="quiet">
          {vi ? "Kết luận này nói về cả lớp, không phải riêng một học sinh." : "This finding is about the class. It does not say what caused one child’s progress."}
          {draws > 1 && (vi ? ` Thứ tự dạy đã được rút ${draws} lần.` : ` The teaching order was drawn ${draws} times.`)}
          {simulated && (vi ? " Có dữ liệu mô phỏng." : " Includes simulated data.")}
        </p>
        {recordUrl && <p className="quiet">{vi ? "Kiểm tra kế hoạch tại" : "Check the plan at"} <a href={`https://${recordUrl}${vi ? "?lang=vi" : ""}`}>{recordUrl}{vi && "?lang=vi"}</a></p>}
        <p className="sign">{by ? `${vi ? "Giáo viên duyệt" : "Approved by"} ${by}` : vi ? "Bản nháp, chưa được duyệt" : "Draft, not approved"}</p>
      </article>
      <div className="acts noprint">
        {by ? (
          <>
            <button className="main" onClick={() => window.print()}>Print this report</button>
            <button className="plain" onClick={() => onWithdraw(name)}>Withdraw approval</button>
          </>
        ) : (
          <form onSubmit={(e) => { e.preventDefault(); if (teacher.trim()) onApprove(name, teacher.trim()); }}>
            <label>Teacher’s name<input value={teacher} maxLength={40} onChange={(e) => setTeacher(e.target.value)} /></label>
            <button className="main" disabled={!teacher.trim()}>Approve this report</button>
          </form>
        )}
      </div>
    </section>
  );
}
