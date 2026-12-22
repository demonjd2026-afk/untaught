/**
 * Measures the engine on simulated classes. Run with `npm run eval`.
 * Everything here is simulated: it shows how the method behaves, not how any real centre performs.
 */
import { writeFileSync } from "node:fs";
import { drawOrder, orderSet, type Needs } from "../engine/order";
import { quizTimes } from "../engine/plan";
import { rngFromSeed } from "../engine/rng";
import { beforeAfter, simulate, TYPICAL, type World } from "../engine/simulate";
import { judge } from "../engine/verdict";

const FREE: Needs = Array.from({ length: 8 }, () => []);
/** The sample maths plan: two skills wait for an earlier one. */
const LINKED: Needs = [[], [], [1], [], [], [], [5], []];

function run(name: string, runs: number, world: Partial<World>, needs: Needs = FREE, itemsPerSkill = 3) {
  const rng = rngFromSeed(`eval:${name}`);
  const set = orderSet(needs, rng);
  const w = { ...TYPICAL, ...world };
  const plan = { lessonsBefore: quizTimes(needs.length), itemsPerSkill };
  const n = { worked: 0, "no-real-gain": 0, "not-proven": 0 };
  let covered = 0;
  let naive = 0;
  let gain = 0;
  for (let i = 0; i < runs; i++) {
    const study = simulate(w, { ...plan, order: drawOrder(needs, rng) }, rng);
    const v = judge(study, set);
    n[v.kind]++;
    if (v.low <= w.teaching && w.teaching <= v.high) covered++;
    const b = beforeAfter(study);
    if (b.claimsSuccess) naive++;
    gain += b.gain;
  }
  const pct = (x: number) => Math.round((1000 * x) / runs) / 10;
  const row = {
    name,
    runs,
    students: w.students,
    teaching: w.teaching,
    worked: pct(n.worked),
    noRealGain: pct(n["no-real-gain"]),
    notProven: pct(n["not-proven"]),
    rangeHoldsTruth: pct(covered),
    beforeAfterClaims: pct(naive),
    beforeAfterGain: Math.round((10 * gain) / runs) / 10,
  };
  console.log(row);
  return row;
}

const start = Date.now();
const nothing = [
  run("teaches nothing, 20 students", 4000, { teaching: 0 }),
  run("teaches nothing, 10 students", 4000, { teaching: 0, students: 10 }),
  run("teaches nothing, linked skills", 4000, { teaching: 0 }, LINKED),
  run("teaches nothing, busy school", 4000, { teaching: 0, schoolChance: 0.8, schoolGain: 35 }),
];
const power = [10, 20, 30].flatMap((students) =>
  [10, 15, 20, 25].map((teaching) => run(`${teaching} points, ${students} students`, 1000, { teaching, students })),
);
/** The same linked plan the live class uses, with 1, 2 or 3 questions on each skill. */
const live = [1, 2, 3].map((n) => ({
  itemsPerSkill: n,
  falseClaims: run(`live, ${n} per skill, teaches nothing`, 2000, { teaching: 0 }, LINKED, n).worked,
  finds20: run(`live, ${n} per skill, 20 points`, 2000, { teaching: 20 }, LINKED, n).worked,
}));
/** What happens when children learn less neatly than the main simulation assumes. */
const messy = [
  { label: "As in the main test", world: {} },
  { label: "A third of the learning leaks into untaught skills", world: { spill: 0.33 } },
  { label: "Children lose 10% of what they learned with each later lesson", world: { fade: 0.1 } },
  { label: "Half the lessons work twice as well and half do nothing", world: { patchy: true } },
  { label: "One child in five misses each quiz", world: { absence: 0.2 } },
  { label: "School teaches most of the same skills", world: { schoolChance: 0.8, schoolGain: 35 } },
].map(({ label, world }) => ({
  label,
  falseClaims: run(`messy, ${label}, teaches nothing`, 2000, { ...world, teaching: 0 }, LINKED).worked,
  finds20: run(`messy, ${label}, 20 points`, 2000, { ...world, teaching: 20 }, LINKED).worked,
}));
writeFileSync(
  new URL("./results.json", import.meta.url),
  JSON.stringify({ simulated: true, nothing, power, live, messy }, null, 2) + "\n",
);
console.log(`done in ${Math.round((Date.now() - start) / 1000)}s`);
