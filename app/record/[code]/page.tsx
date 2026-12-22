import type { Metadata } from "next";
import { headers } from "next/headers";
import { When } from "@/components/When";
import { db, hasStorage } from "@/lib/server/db";
import { addressOf } from "@/lib/server/http";
import { limit, recordView, Refusal } from "@/lib/server/live";
import type { RecordView } from "@/lib/live";

export const metadata: Metadata = { title: "Plan record" };
export const dynamic = "force-dynamic";

export default async function Page({ params }: { params: Promise<{ code: string }> }) {
  const code = (await params).code.toUpperCase().slice(0, 6);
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
  if (!r) return <article className="prose"><h1>Plan record</h1><p className="lede">{problem}</p></article>;

  const locked = r.steps.find((s) => s.step === 1);
  const jumped = r.simulated > 0;
  return (
    <article className="prose">
      <h1>Plan record, class {r.code}</h1>
      <p className="lede">This page lets a parent check that the teaching order was fixed before any scores existed. It holds no names and no scores.</p>
      {jumped && <p className="check">{r.simulated} of {r.students} students in this class are simulated.</p>}

      <h2>What happened, and when</h2>
      <ol className="log">
        {r.draws.map((d) => (
          <li key={d.n}><When at={d.at} /><div><b>{d.n === 1 ? "Teaching order drawn" : `Order redrawn (draw ${d.n})`}</b><code>{d.print.slice(0, 24)}</code></div></li>
        ))}
        {r.steps.map((s) => {
          const quiz = Math.floor(s.step / 3) + 1;
          const last = s.step === 3 * r.lessonsBefore.length - 1;
          const text = last ? (jumped ? "Class finished with simulated students" : "Last quiz closed") : s.step % 3 === 1 ? `Quiz ${quiz} opened${s.step === 1 ? ", so the order locked" : ""}` : s.step % 3 === 2 ? `Quiz ${quiz} closed` : `Lessons ${r.lessonsBefore[quiz - 2] + 1} to ${r.lessonsBefore[quiz - 1]} marked as taught`;
          return <li key={s.step}><When at={s.at} /><div><b>{text}</b></div></li>;
        })}
      </ol>

      <h2>The locked order</h2>
      <ol className="plainlist">{r.skills.map((s) => <li key={s}>{s}</li>)}</ol>
      <p className="quiet">{locked || jumped ? "This order can no longer change." : "The order can still be redrawn until the first quiz opens. Each redraw appears above."} {r.itemsPerSkill} {r.itemsPerSkill === 1 ? "question" : "questions"} on each skill in every quiz.</p>

      <h2>What this does not prove</h2>
      <p>A centre could start several classes and share only one. Ask whether this is the only class it ran for your child’s group.</p>
    </article>
  );
}
