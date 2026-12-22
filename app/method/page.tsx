import type { Metadata } from "next";
import results from "@/eval/results.json";

export const metadata: Metadata = { title: "How it decides" };

export default function Method() {
  const none = results.nothing[0];
  const sizes = [10, 20, 30];
  const gains = [10, 15, 20, 25];
  const at = (s: number, g: number) => results.power.find((r) => r.students === s && r.teaching === g)!;
  return (
    <article className="prose">
      <h1>How it decides</h1>
      <p className="lede">Fixed, tested code makes every decision. No AI model takes part in the verdict.</p>

      <h2>The test</h2>
      <p>If the lessons did nothing, the scores would be the same whatever order had been drawn. So the scores are held fixed, and the gap between taught and untaught skills is worked out again for every order that could have been drawn. The verdict is “worked” only if the real gap is among the largest 2.5%.</p>
      <p>The sample plan has 10,080 possible orders and all of them are checked. Plans with more than 40,320 use a random sample of 20,000.</p>

      <h2>How often it is wrong</h2>
      <p>These figures come from simulated classes, so they describe the method and not any real centre.</p>
      <div className="versus">
        <div><b>{none.beforeAfterClaims}%</b><span>of centres that teach nothing look successful in a before-and-after report</span></div>
        <div><b>{none.worked}%</b><span>of the same centres get “worked” from Untaught, against a design limit of 2.5%</span></div>
      </div>
      <p className="quiet">{none.runs.toLocaleString("en")} classes of {none.students}, where children gain about {Math.round(none.beforeAfterGain)} points from school and age alone.</p>

      <h2>How often it finds a real gain</h2>
      <div className="scroll">
        <table>
          <thead><tr><th>Class size</th>{gains.map((g) => <th key={g}>{g}-point gain</th>)}</tr></thead>
          <tbody>
            {sizes.map((s) => (
              <tr key={s}><td>{s} students</td>{gains.map((g) => <td key={g}>{Math.round(at(s, g).worked)}%</td>)}</tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>Small gains in small classes are usually missed. The result is then “not proven”, which does not mean the teaching failed.</p>

      <h2>What happens in messier classes</h2>
      <p>The main simulation is tidy, so these runs break its assumptions one at a time. Each uses 2,000 classes of 20 for each figure.</p>
      <div className="scroll">
        <table>
          <thead><tr><th>Change</th><th>Wrongly says “worked”</th><th>Finds a 20-point gain</th></tr></thead>
          <tbody>
            {results.messy.map((m) => <tr key={m.label}><td>{m.label}</td><td>{m.falseClaims.toFixed(1)}%</td><td>{Math.round(m.finds20)}%</td></tr>)}
          </tbody>
        </table>
      </div>
      <p>Mess makes real gains harder to find. It did not make false claims more common. Leaks, forgetting and patchy lessons can only matter when lessons teach something, so their first figure repeats the main test on new classes.</p>

      <h2>Where it stops</h2>
      <ul>
        <li>It refuses a plan before teaching starts if prerequisites leave fewer than 40 possible orders.</li>
        <li>It says “not proven” when luck could explain the gap.</li>
        <li>In a live class it keeps every score back until the last quiz closes, so nobody can stop early on a good result.</li>
        <li>It never says the lessons caused one child’s progress. One child gives too little data.</li>
        <li>Every parent report is marked as a draft until a teacher approves it.</li>
      </ul>

      <h2>What it cannot see</h2>
      <ul>
        <li>If learning one skill also lifts an untaught one, the gap looks smaller than the real effect.</li>
        <li>If the centre ignores the drawn order, or leaks quiz questions, the result means nothing.</li>
        <li>It has not been tried with real students yet.</li>
      </ul>

      <h2>Where the method comes from</h2>
      <p>None of the statistics is new. Staggered starts come from the multiple-baseline design (Baer, Wolf and Risley, 1968). The test is a randomisation test, as developed for single-case studies by Edgington and by Levin, Ferron and Gafurov (2014). Untaught applies both to a tutoring class, with skills in place of patients. The new part is the product: a check a parent can read, on a plan nobody can quietly change.</p>
    </article>
  );
}
