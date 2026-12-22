import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { When } from "@/components/When";
import { db, hasStorage } from "@/lib/server/db";
import { addressOf } from "@/lib/server/http";
import { limit, recordView, Refusal } from "@/lib/server/live";
import type { RecordView } from "@/lib/live";
import { skillName, type Lang } from "@/lib/words";

export const metadata: Metadata = { title: "Plan record" };
export const dynamic = "force-dynamic";

const T = {
  en: {
    title: "Plan record", titleFor: "Plan record, class", other: "Tiếng Việt",
    lede: "This page lets a parent check that the teaching order was fixed before any scores existed. It holds no names and no scores.",
    simulated: (n: number, of: number) => `${n} of ${of} students in this class are simulated.`,
    log: "What happened, and when", drawn: "Teaching order drawn", redrawn: (n: number) => `Order redrawn (draw ${n})`,
    jumped: "Class finished with simulated students", last: "Last quiz closed",
    opened: (q: number) => `Quiz ${q} opened${q === 1 ? ", so the order locked" : ""}`, closed: (q: number) => `Quiz ${q} closed`,
    taught: (a: number, b: number) => (a === b ? `Lesson ${a} marked as taught` : `Lessons ${a} to ${b} marked as taught`),
    order: "The locked order", fixed: "This order can no longer change.", open: "The order can still be redrawn until the first quiz opens. Each redraw appears above.",
    items: (n: number) => `${n} ${n === 1 ? "question" : "questions"} on each skill in every quiz.`,
    limits: "What this does not prove", limitsText: "A centre could start several classes and share only one. Ask whether this is the only class it ran for your child’s group.",
  },
  vi: {
    title: "Hồ sơ kế hoạch", titleFor: "Hồ sơ kế hoạch, lớp", other: "English",
    lede: "Trang này giúp phụ huynh kiểm tra rằng thứ tự dạy đã được cố định trước khi có điểm. Trang không chứa tên và không chứa điểm.",
    simulated: (n: number, of: number) => `${n} trong ${of} học sinh của lớp này là mô phỏng.`,
    log: "Diễn biến và thời gian", drawn: "Đã rút thứ tự dạy", redrawn: (n: number) => `Đã rút lại thứ tự (lần ${n})`,
    jumped: "Lớp kết thúc với học sinh mô phỏng", last: "Đã đóng bài kiểm tra cuối",
    opened: (q: number) => `Đã mở bài kiểm tra ${q}${q === 1 ? ", thứ tự được khoá" : ""}`, closed: (q: number) => `Đã đóng bài kiểm tra ${q}`,
    taught: (a: number, b: number) => (a === b ? `Đã dạy bài ${a}` : `Đã dạy bài ${a} đến ${b}`),
    order: "Thứ tự đã khoá", fixed: "Thứ tự này không thể thay đổi nữa.", open: "Thứ tự vẫn có thể được rút lại cho đến khi mở bài kiểm tra đầu tiên. Mỗi lần rút lại đều được ghi ở trên.",
    items: (n: number) => `${n} câu hỏi cho mỗi kỹ năng trong mỗi bài kiểm tra.`,
    limits: "Điều trang này không chứng minh", limitsText: "Một trung tâm có thể mở nhiều lớp và chỉ chia sẻ một lớp. Hãy hỏi xem đây có phải là lớp duy nhất dành cho nhóm của con bạn không.",
  },
} as const;

export default async function Page({ params, searchParams }: { params: Promise<{ code: string }>; searchParams: Promise<{ lang?: string | string[] }> }) {
  const code = (await params).code.toUpperCase().slice(0, 6);
  const lang: Lang = (await searchParams).lang === "vi" ? "vi" : "en";
  const t = T[lang];
  let r: RecordView | null = null;
  let problem = "Live classes are not switched on for this site.";
  if (hasStorage()) {
    try {
      const d = await db();
      await limit(d, `record:${addressOf(await headers())}`, 120, 600);
      r = await recordView(d, code);
    } catch (e) {
      if (!(e instanceof Refusal)) console.error("record failed", e instanceof Error ? e.message : "unknown");
      problem = e instanceof Refusal ? e.message : "The record could not be opened. Try again.";
    }
  }
  if (!r) return <article className="prose"><h1>{t.title}</h1><p className="lede">{problem}</p></article>;

  const locked = r.steps.find((s) => s.step === 1);
  const jumped = r.simulated > 0;
  return (
    <article className="prose" lang={lang}>
      <h1>{t.titleFor} {r.code}</h1>
      <p className="lede">{t.lede}</p>
      <p><Link className="plain" href={lang === "vi" ? `/record/${r.code}` : `/record/${r.code}?lang=vi`} hrefLang={lang === "vi" ? "en" : "vi"}>{t.other}</Link></p>
      {jumped && <p className="check">{t.simulated(r.simulated, r.students)}</p>}

      <h2>{t.log}</h2>
      <ol className="log">
        {r.draws.map((d) => (
          <li key={d.n}><When at={d.at} lang={lang === "vi" ? "vi" : undefined} /><div><b>{d.n === 1 ? t.drawn : t.redrawn(d.n)}</b><code>{d.print.slice(0, 24)}</code></div></li>
        ))}
        {r.steps.map((s) => {
          const quiz = Math.floor(s.step / 3) + 1;
          const last = s.step === 3 * r.lessonsBefore.length - 1;
          const text = last ? (jumped ? t.jumped : t.last) : s.step % 3 === 1 ? t.opened(quiz) : s.step % 3 === 2 ? t.closed(quiz) : t.taught(r.lessonsBefore[quiz - 2] + 1, r.lessonsBefore[quiz - 1]);
          return <li key={s.step}><When at={s.at} lang={lang === "vi" ? "vi" : undefined} /><div><b>{text}</b></div></li>;
        })}
      </ol>

      <h2>{t.order}</h2>
      <ol className="plainlist">{r.skills.map((s) => <li key={s}>{skillName(s, lang)}</li>)}</ol>
      <p className="quiet">{locked || jumped ? t.fixed : t.open} {t.items(r.itemsPerSkill)}</p>

      <h2>{t.limits}</h2>
      <p>{t.limitsText}</p>
    </article>
  );
}
