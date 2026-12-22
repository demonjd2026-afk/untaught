import { drawOrder, orderSet } from "@/engine/order";
import { needsOf, quizTimes } from "@/engine/plan";
import { rngFromSeed } from "@/engine/rng";
import { simulate, TYPICAL, type World } from "@/engine/simulate";
import { classAverage, gapByQuiz, judge, riseBySlot, type QuizGap, type Verdict } from "@/engine/verdict";
import { SAMPLE_SKILLS } from "./skills";

export interface DemoCentre {
  name: string;
  first: number;
  last: number;
  gaps: QuizGap[];
  /** Points gained since the first quiz, [quiz][lesson slot]. */
  rise: number[][];
  /** Skill names in teaching order. */
  lessons: string[];
  verdict: Verdict;
  teaches: boolean;
}

/**
 * Three simulated centres. The seeds were chosen so all three show the same
 * first and last average, which is the point of the puzzle; the page says so.
 */
const CENTRES: { name: string; seed: string; world: Partial<World> }[] = [
  { name: "Lotus", seed: "a-91", world: { teaching: 27, growth: 6, schoolChance: 0.1 } },
  { name: "Banyan", seed: "c-995", world: { teaching: 0, growth: 33, schoolChance: 0.15 } },
  { name: "Harbour", seed: "b-195", world: { teaching: 20, growth: 12, schoolChance: 0.15 } },
];

export function demoCentres(): DemoCentre[] {
  const needs = needsOf(SAMPLE_SKILLS);
  const orders = orderSet(needs, rngFromSeed("orders"));
  return CENTRES.map(({ name, seed, world }) => {
    const rng = rngFromSeed(seed);
    const order = drawOrder(needs, rng);
    const w = { ...TYPICAL, absence: 0, ...world };
    const study = simulate(w, { order, lessonsBefore: quizTimes(order.length), itemsPerSkill: 3 }, rng);
    return {
      name,
      first: Math.round(classAverage(study, 0)),
      last: Math.round(classAverage(study, study.lessonsBefore.length - 1)),
      gaps: gapByQuiz(study),
      rise: riseBySlot(study),
      lessons: order.map((k) => SAMPLE_SKILLS[k].name),
      verdict: judge(study, orders),
      teaches: w.teaching > 0,
    };
  });
}
