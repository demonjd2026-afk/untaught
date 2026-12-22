import Link from "next/link";
import { Field } from "@/components/Field";
import { Fluted } from "@/components/Fluted";
import { Puzzle } from "@/components/Puzzle";
import { StepArt } from "@/components/Steps";
import results from "@/eval/results.json";
import { demoCentres } from "@/lib/demo";

const STEPS = [
  ["Shuffle the lessons", "The centre lists its skills. Untaught draws the teaching order at random and keeps any skill that must come first."],
  ["Quiz every skill", "Short quizzes, without help, cover all the skills, including the ones still to come."],
  ["Compare the two groups", "School and age lift both. If only the taught skills pull ahead, the lessons are the likely cause."],
  ["Tell the parent", "A teacher approves each report. When the evidence is thin, the report says so."],
];

export default function Home() {
  const none = results.nothing[0];
  const centres = demoCentres();
  return (
    <>
      <Puzzle centres={centres} />

      <section className="band">
        <h2>Skills nobody has taught yet are the comparison</h2>
        <ol className="how">
          {STEPS.map(([title, text], i) => (
            <li key={title}><StepArt step={i} /><h3>{i + 1}. {title}</h3><p>{text}</p></li>
          ))}
        </ol>
      </section>

      <section className="band fields">
        <h2>Four hundred centres that teach nothing</h2>
        <p className="lede">Each dot is one. It lights up when the method calls the centre a success, so every lit dot is a mistake.</p>
        <div className="pair">
          <Field share={none.beforeAfterClaims} tone="untaught">fooled a before-and-after report</Field>
          <Field share={none.worked} tone="taught">fooled Untaught</Field>
        </div>
        <p className="quiet">Rates measured on {none.runs.toLocaleString("en")} simulated classes of {none.students}. <Link href="/method">See how it decides</Link></p>
      </section>

      <section className="band last">
        <div className="glass">
          <Fluted rise={centres[1].rise[2]} />
          <div>
            <h2>A grade blurs what is behind it</h2>
            <p className="lede">Run a real class on students’ phones, or simulate one and try to fool the verdict.</p>
            <div className="acts"><Link href="/live" className="main">Start a live class</Link><Link href="/class" className="plain">Try to fool it</Link></div>
          </div>
        </div>
      </section>
    </>
  );
}
